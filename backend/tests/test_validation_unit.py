from datetime import date
from decimal import Decimal

import pytest

from app.models.enums import ValidationStatus
from app.services.validation import (
    AGGREGATE_MATH_TOLERANCE,
    LINE_MATH_TOLERANCE,
    ValidationInvoiceInput,
    ValidationLineInput,
    validate_invoice,
)


def _line(
    order: int = 1,
    description: str = "Service item",
    qty: Decimal | None = Decimal("1.0000"),
    unit: Decimal | None = Decimal("100.0000"),
    tax: Decimal | None = None,
    total: Decimal | None = Decimal("100.00"),
) -> ValidationLineInput:
    return ValidationLineInput(
        line_order=order,
        description=description,
        quantity=qty,
        unit_price=unit,
        tax_amount=tax,
        line_total=total,
    )


def _invoice(**overrides) -> ValidationInvoiceInput:
    defaults = {
        "vendor_name": "Northstar Cloud Hosting LLC",
        "invoice_number": "INV-2026-1001",
        "invoice_date": date(2026, 11, 15),
        "due_date": date(2026, 12, 15),
        "currency": "USD",
        "subtotal_amount": Decimal("100.00"),
        "tax_amount": Decimal("10.00"),
        "discount_amount": Decimal("0.00"),
        "total_amount": Decimal("110.00"),
        "line_items": (_line(),),
    }
    defaults.update(overrides)
    return ValidationInvoiceInput(**defaults)


def test_documented_tolerances() -> None:
    assert LINE_MATH_TOLERANCE == Decimal("0.02")
    assert AGGREGATE_MATH_TOLERANCE == Decimal("0.05")


def test_valid_invoice_passes_with_exact_decimals() -> None:
    outcome = validate_invoice(
        _invoice(
            subtotal_amount=Decimal("59.97"),
            tax_amount=Decimal("5.40"),
            discount_amount=Decimal("0.37"),
            total_amount=Decimal("65.00"),
            line_items=(
                _line(
                    qty=Decimal("3.0000"),
                    unit=Decimal("19.9900"),
                    tax=Decimal("5.40"),
                    total=Decimal("59.97"),
                ),
            ),
        )
    )
    assert outcome.validation_status == ValidationStatus.PASSED.value
    assert outcome.has_blocking_errors is False
    assert outcome.issues == ()
    assert outcome.line_items_sum == Decimal("59.97")
    assert outcome.expected_total == Decimal("65.00")


def test_rejects_float_inputs_to_enforce_decimal_precision() -> None:
    with pytest.raises(TypeError, match="must be Decimal"):
        validate_invoice(_invoice(total_amount=110.0))  # type: ignore[arg-type]


def test_required_fields_and_invalid_date_ranges_produce_blocking_errors() -> None:
    outcome = validate_invoice(
        _invoice(
            vendor_name=" ",
            invoice_number=None,
            invoice_date=None,
            currency="US",
            total_amount=None,
        )
    )
    assert outcome.validation_status == ValidationStatus.FAILED.value
    assert outcome.has_blocking_errors is True
    missing_fields = {
        issue.field for issue in outcome.issues if issue.code == "MISSING_REQUIRED_FIELD"
    }
    assert missing_fields == {
        "vendor_name",
        "invoice_number",
        "invoice_date",
        "currency",
        "total_amount",
    }

    bad_date = validate_invoice(_invoice(invoice_date=date(1950, 1, 1), due_date=date(2150, 1, 1)))
    assert bad_date.has_blocking_errors is True
    assert [i.code for i in bad_date.issues].count("INVALID_DATE_RANGE") == 2


def test_warnings_are_distinguished_from_blocking_errors() -> None:
    outcome = validate_invoice(
        _invoice(
            due_date=date(2026, 11, 1),  # precedes invoice_date -> warning
            subtotal_amount=None,        # omitted -> warning (falls back to line sum)
            line_items=(_line(total=Decimal("100.00")),),
        )
    )
    assert outcome.validation_status == ValidationStatus.WARNING.value
    assert outcome.has_blocking_errors is False
    assert {i.code for i in outcome.issues} == {"DUE_BEFORE_INVOICE_DATE", "MISSING_SUBTOTAL"}

    no_lines = validate_invoice(_invoice(line_items=()))
    assert no_lines.validation_status == ValidationStatus.WARNING.value
    assert no_lines.has_blocking_errors is False
    assert no_lines.issues[0].code == "NO_LINE_ITEMS"


def test_line_item_rounding_tolerance_boundary() -> None:
    # 3 * 33.33 = 99.99; diff 0.01 <= 0.02 -> passes
    ok_1c = validate_invoice(
        _invoice(
            subtotal_amount=Decimal("100.00"),
            tax_amount=Decimal("0.00"),
            total_amount=Decimal("100.00"),
            line_items=(_line(qty=Decimal("3"), unit=Decimal("33.33"), total=Decimal("100.00")),),
        )
    )
    assert ok_1c.validation_status == ValidationStatus.PASSED.value

    # Exact 0.02 boundary passes
    ok_2c = validate_invoice(
        _invoice(
            subtotal_amount=Decimal("100.01"),
            tax_amount=Decimal("0.00"),
            total_amount=Decimal("100.01"),
            line_items=(_line(qty=Decimal("3"), unit=Decimal("33.33"), total=Decimal("100.01")),),
        )
    )
    assert ok_2c.validation_status == ValidationStatus.PASSED.value

    # 0.03 exceeds 0.02 -> LINE_MATH_MISMATCH blocking error
    fail_3c = validate_invoice(
        _invoice(
            subtotal_amount=Decimal("100.02"),
            tax_amount=Decimal("0.00"),
            total_amount=Decimal("100.02"),
            line_items=(_line(qty=Decimal("3"), unit=Decimal("33.33"), total=Decimal("100.02")),),
        )
    )
    assert fail_3c.validation_status == ValidationStatus.FAILED.value
    assert fail_3c.issues[0].code == "LINE_MATH_MISMATCH"
    assert fail_3c.issues[0].expected == "99.99"
    assert fail_3c.issues[0].actual == "100.02"
    assert fail_3c.issues[0].difference == "0.03"


def test_subtotal_tax_discount_and_grand_total_validation() -> None:
    # Subtotal mismatch beyond 0.05 tolerance
    sub_fail = validate_invoice(
        _invoice(
            subtotal_amount=Decimal("100.06"),
            tax_amount=Decimal("0.00"),
            total_amount=Decimal("100.06"),
            line_items=(_line(total=Decimal("100.00")),),
        )
    )
    assert sub_fail.has_blocking_errors is True
    assert any(i.code == "SUBTOTAL_MISMATCH" for i in sub_fail.issues)

    # Line tax sum vs header tax mismatch
    tax_fail = validate_invoice(
        _invoice(
            subtotal_amount=Decimal("200.00"),
            tax_amount=Decimal("20.00"),
            total_amount=Decimal("220.00"),
            line_items=(
                _line(
                    order=1, unit=Decimal("100.00"), tax=Decimal("10.00"), total=Decimal("100.00")
                ),
                _line(
                    order=2, unit=Decimal("100.00"), tax=Decimal("15.00"), total=Decimal("100.00")
                ),
            ),
        )
    )
    assert tax_fail.has_blocking_errors is True
    assert any(i.code == "TAX_MISMATCH" for i in tax_fail.issues)

    # Discount exceeding subtotal
    disc_fail = validate_invoice(
        _invoice(
            subtotal_amount=Decimal("100.00"),
            tax_amount=Decimal("0.00"),
            discount_amount=Decimal("120.00"),
            total_amount=Decimal("0.00"),
        )
    )
    assert disc_fail.has_blocking_errors is True
    assert any(i.code == "DISCOUNT_EXCEEDS_SUBTOTAL" for i in disc_fail.issues)

    # Grand total mismatch beyond 0.05 tolerance
    total_fail = validate_invoice(
        _invoice(
            subtotal_amount=Decimal("100.00"),
            tax_amount=Decimal("10.00"),
            discount_amount=Decimal("5.00"),
            total_amount=Decimal("105.06"),
        )
    )
    assert total_fail.has_blocking_errors is True
    assert any(i.code == "TOTAL_MISMATCH" and i.expected == "105.00" for i in total_fail.issues)


def test_negative_amounts_and_missing_line_total_fail() -> None:
    neg = validate_invoice(
        _invoice(
            total_amount=Decimal("-10.00"),
            line_items=(_line(total=None),),
        )
    )
    assert neg.has_blocking_errors is True
    codes = {i.code for i in neg.issues}
    assert "NEGATIVE_AMOUNT" in codes
    assert "MISSING_LINE_TOTAL" in codes
