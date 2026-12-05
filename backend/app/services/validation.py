import re
from dataclasses import dataclass
from datetime import date
from decimal import ROUND_HALF_UP, Decimal
from typing import Any

from app.models.enums import ValidationStatus

# Documented rounding tolerances (BRD BR-02, BR-03, BR-04)
LINE_MATH_TOLERANCE = Decimal("0.02")
AGGREGATE_MATH_TOLERANCE = Decimal("0.05")
MONEY_QUANT = Decimal("0.01")
MIN_VALID_INVOICE_DATE = date(1970, 1, 1)
MAX_VALID_INVOICE_DATE = date(2100, 1, 1)

_CURRENCY_RE = re.compile(r"^[A-Z]{3}$")


def _q2(value: Decimal) -> Decimal:
    return value.quantize(MONEY_QUANT, rounding=ROUND_HALF_UP)


def _fmt_money(value: Decimal) -> str:
    return f"{_q2(value):.2f}"


@dataclass(frozen=True, slots=True)
class ValidationLineInput:
    line_order: int
    description: str | None
    quantity: Decimal | None
    unit_price: Decimal | None
    tax_amount: Decimal | None
    line_total: Decimal | None


@dataclass(frozen=True, slots=True)
class ValidationInvoiceInput:
    vendor_name: str | None
    invoice_number: str | None
    invoice_date: date | None
    due_date: date | None
    currency: str | None
    subtotal_amount: Decimal | None
    tax_amount: Decimal | None
    discount_amount: Decimal | None
    total_amount: Decimal | None
    line_items: tuple[ValidationLineInput, ...]


@dataclass(frozen=True, slots=True)
class ValidationIssue:
    code: str
    severity: str  # "error" (blocking) | "warning" (non-blocking)
    field: str
    message: str
    expected: str | None = None
    actual: str | None = None
    difference: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return {
            "code": self.code,
            "severity": self.severity,
            "field": self.field,
            "message": self.message,
            "expected": self.expected,
            "actual": self.actual,
            "difference": self.difference,
        }


@dataclass(frozen=True, slots=True)
class ValidationOutcome:
    validation_status: str
    issues: tuple[ValidationIssue, ...]
    line_items_sum: Decimal | None
    expected_total: Decimal | None

    @property
    def has_blocking_errors(self) -> bool:
        return any(issue.severity == "error" for issue in self.issues)

    def issues_as_dicts(self) -> list[dict[str, Any]]:
        return [issue.to_dict() for issue in self.issues]


def _require_decimal_or_none(value: Any, field_name: str) -> Decimal | None:
    if value is None:
        return None
    if not isinstance(value, Decimal):
        raise TypeError(
            f"Financial field '{field_name}' must be Decimal, got {type(value).__name__}"
        )
    if not value.is_finite():
        raise ValueError(f"Financial field '{field_name}' must be a finite Decimal.")
    return value


def validate_invoice(data: ValidationInvoiceInput) -> ValidationOutcome:
    """Run pure-Python deterministic Decimal accounting checks on invoice data."""
    issues: list[ValidationIssue] = []

    subtotal = _require_decimal_or_none(data.subtotal_amount, "subtotal_amount")
    tax = _require_decimal_or_none(data.tax_amount, "tax_amount")
    discount = _require_decimal_or_none(data.discount_amount, "discount_amount")
    total = _require_decimal_or_none(data.total_amount, "total_amount")

    # 1. Required fields (blocking errors)
    if not (data.vendor_name and data.vendor_name.strip()):
        issues.append(
            ValidationIssue(
                code="MISSING_REQUIRED_FIELD",
                severity="error",
                field="vendor_name",
                message="Vendor name is required before approval.",
            )
        )
    if not (data.invoice_number and data.invoice_number.strip()):
        issues.append(
            ValidationIssue(
                code="MISSING_REQUIRED_FIELD",
                severity="error",
                field="invoice_number",
                message="Invoice number is required before approval.",
            )
        )
    if data.invoice_date is None:
        issues.append(
            ValidationIssue(
                code="MISSING_REQUIRED_FIELD",
                severity="error",
                field="invoice_date",
                message="Invoice date is required before approval.",
            )
        )
    if not (data.currency and _CURRENCY_RE.match(data.currency.strip().upper())):
        issues.append(
            ValidationIssue(
                code="MISSING_REQUIRED_FIELD",
                severity="error",
                field="currency",
                message="Valid 3-letter ISO currency code is required before approval.",
            )
        )
    if total is None:
        issues.append(
            ValidationIssue(
                code="MISSING_REQUIRED_FIELD",
                severity="error",
                field="total_amount",
                message="Grand total amount is required before approval.",
            )
        )

    # 2. Invoice date sanity checks
    if data.invoice_date is not None and (
        data.invoice_date < MIN_VALID_INVOICE_DATE or data.invoice_date > MAX_VALID_INVOICE_DATE
    ):
        issues.append(
            ValidationIssue(
                code="INVALID_DATE_RANGE",
                severity="error",
                field="invoice_date",
                message="Invoice date is outside valid accounting date bounds (1970–2100).",
                actual=data.invoice_date.isoformat(),
            )
        )
    if data.due_date is not None and (
        data.due_date < MIN_VALID_INVOICE_DATE or data.due_date > MAX_VALID_INVOICE_DATE
    ):
        issues.append(
            ValidationIssue(
                code="INVALID_DATE_RANGE",
                severity="error",
                field="due_date",
                message="Due date is outside valid accounting date bounds (1970–2100).",
                actual=data.due_date.isoformat(),
            )
        )
    if (
        data.invoice_date is not None
        and data.due_date is not None
        and data.due_date < data.invoice_date
    ):
        issues.append(
            ValidationIssue(
                code="DUE_BEFORE_INVOICE_DATE",
                severity="warning",
                field="due_date",
                message="Due date precedes invoice date.",
                expected=f">= {data.invoice_date.isoformat()}",
                actual=data.due_date.isoformat(),
            )
        )

    # 3. Non-negative header monetary sanity checks
    for field_name, amount in (
        ("subtotal_amount", subtotal),
        ("tax_amount", tax),
        ("discount_amount", discount),
        ("total_amount", total),
    ):
        if amount is not None and amount < Decimal("0"):
            issues.append(
                ValidationIssue(
                    code="NEGATIVE_AMOUNT",
                    severity="error",
                    field=field_name,
                    message=f"{field_name} cannot be negative in MVP.",
                    expected=">= 0.00",
                    actual=_fmt_money(amount),
                )
            )

    # 4. Line-item math & non-negative checks
    line_items_sum: Decimal | None = None
    has_missing_line_total = False
    line_tax_present = False
    line_tax_sum = Decimal("0.00")

    if len(data.line_items) == 0:
        issues.append(
            ValidationIssue(
                code="NO_LINE_ITEMS",
                severity="warning",
                field="line_items",
                message="No individual line items extracted; verify invoice against source.",
            )
        )
    else:
        running_sum = Decimal("0.00")
        for idx, item in enumerate(data.line_items):
            qty = _require_decimal_or_none(item.quantity, f"line_items[{idx}].quantity")
            unit_price = _require_decimal_or_none(item.unit_price, f"line_items[{idx}].unit_price")
            line_tax = _require_decimal_or_none(item.tax_amount, f"line_items[{idx}].tax_amount")
            line_total = _require_decimal_or_none(item.line_total, f"line_items[{idx}].line_total")

            for sub_field, val in (
                ("quantity", qty),
                ("unit_price", unit_price),
                ("tax_amount", line_tax),
                ("line_total", line_total),
            ):
                if val is not None and val < Decimal("0"):
                    issues.append(
                        ValidationIssue(
                            code="NEGATIVE_AMOUNT",
                            severity="error",
                            field=f"line_items[{idx}].{sub_field}",
                            message=f"Line item {item.line_order} {sub_field} cannot be negative.",
                            expected=">= 0",
                            actual=str(val),
                        )
                    )

            if line_tax is not None:
                line_tax_present = True
                line_tax_sum += line_tax

            if line_total is None:
                has_missing_line_total = True
                issues.append(
                    ValidationIssue(
                        code="MISSING_LINE_TOTAL",
                        severity="error",
                        field=f"line_items[{idx}].line_total",
                        message=f"Line item {item.line_order} is missing line_total.",
                    )
                )
                continue

            running_sum += line_total

            if qty is not None and unit_price is not None:
                expected_line = qty * unit_price
                diff = abs(expected_line - line_total)
                if diff > LINE_MATH_TOLERANCE:
                    issues.append(
                        ValidationIssue(
                            code="LINE_MATH_MISMATCH",
                            severity="error",
                            field=f"line_items[{idx}].line_total",
                            message=(
                                f"Line item {item.line_order} quantity * unit_price differs from "
                                f"line_total by more than {LINE_MATH_TOLERANCE}."
                            ),
                            expected=_fmt_money(expected_line),
                            actual=_fmt_money(line_total),
                            difference=_fmt_money(diff),
                        )
                    )

        if not has_missing_line_total:
            line_items_sum = _q2(running_sum)

    # 5. Subtotal vs. line-items reconciliation
    if line_items_sum is not None:
        if subtotal is not None:
            sub_diff = abs(line_items_sum - subtotal)
            if sub_diff > AGGREGATE_MATH_TOLERANCE:
                issues.append(
                    ValidationIssue(
                        code="SUBTOTAL_MISMATCH",
                        severity="error",
                        field="subtotal_amount",
                        message=(
                            f"Sum of line_total differs from subtotal_amount by more than "
                            f"{AGGREGATE_MATH_TOLERANCE}."
                        ),
                        expected=_fmt_money(line_items_sum),
                        actual=_fmt_money(subtotal),
                        difference=_fmt_money(sub_diff),
                    )
                )
        else:
            issues.append(
                ValidationIssue(
                    code="MISSING_SUBTOTAL",
                    severity="warning",
                    field="subtotal_amount",
                    message="Subtotal was omitted; line-item sum will be used for total check.",
                    expected=_fmt_money(line_items_sum),
                )
            )

    # 6. Tax and discount consistency checks
    if line_tax_present:
        effective_header_tax = tax if tax is not None else Decimal("0.00")
        tax_diff = abs(line_tax_sum - effective_header_tax)
        if tax_diff > AGGREGATE_MATH_TOLERANCE:
            issues.append(
                ValidationIssue(
                    code="TAX_MISMATCH",
                    severity="error",
                    field="tax_amount",
                    message=(
                        f"Sum of line item taxes differs from invoice tax_amount by more than "
                        f"{AGGREGATE_MATH_TOLERANCE}."
                    ),
                    expected=_fmt_money(line_tax_sum),
                    actual=_fmt_money(effective_header_tax),
                    difference=_fmt_money(tax_diff),
                )
            )

    effective_subtotal = subtotal if subtotal is not None else line_items_sum
    if (
        discount is not None
        and effective_subtotal is not None
        and effective_subtotal >= Decimal("0")
        and discount > effective_subtotal + AGGREGATE_MATH_TOLERANCE
    ):
        issues.append(
            ValidationIssue(
                code="DISCOUNT_EXCEEDS_SUBTOTAL",
                severity="error",
                field="discount_amount",
                message="Discount amount cannot exceed invoice subtotal.",
                expected=f"<= {_fmt_money(effective_subtotal)}",
                actual=_fmt_money(discount),
                difference=_fmt_money(discount - effective_subtotal),
            )
        )

    # 7. Grand total reconciliation: subtotal + tax - discount == total_amount
    expected_total: Decimal | None = None
    if effective_subtotal is not None:
        effective_tax = tax if tax is not None else Decimal("0.00")
        effective_discount = discount if discount is not None else Decimal("0.00")
        expected_total = _q2(effective_subtotal + effective_tax - effective_discount)

        if total is not None:
            total_diff = abs(expected_total - total)
            if total_diff > AGGREGATE_MATH_TOLERANCE:
                issues.append(
                    ValidationIssue(
                        code="TOTAL_MISMATCH",
                        severity="error",
                        field="total_amount",
                        message=(
                            f"subtotal_amount + tax_amount - discount_amount differs from "
                            f"total_amount by more than {AGGREGATE_MATH_TOLERANCE}."
                        ),
                        expected=_fmt_money(expected_total),
                        actual=_fmt_money(total),
                        difference=_fmt_money(total_diff),
                    )
                )

    if any(issue.severity == "error" for issue in issues):
        status_value = ValidationStatus.FAILED.value
    elif issues:
        status_value = ValidationStatus.WARNING.value
    else:
        status_value = ValidationStatus.PASSED.value

    return ValidationOutcome(
        validation_status=status_value,
        issues=tuple(issues),
        line_items_sum=line_items_sum,
        expected_total=expected_total,
    )
