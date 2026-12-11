import math
import re
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

_NULL_SENTINELS = {"", "null", "none", "n/a", "na", "unknown", "-"}
_CONTROL_CHAR_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")


def _sanitize_optional_str(value: Any, *, max_length: int) -> str | None:
    if value is None:
        return None
    cleaned = _CONTROL_CHAR_RE.sub("", str(value)).strip()
    if cleaned.lower() in _NULL_SENTINELS:
        return None
    return cleaned[:max_length]


def _parse_optional_decimal(value: Any) -> Decimal | None:
    if value is None:
        return None
    if isinstance(value, bool):
        raise ValueError("Boolean is not a valid decimal value.")
    if isinstance(value, Decimal):
        if not value.is_finite():
            raise ValueError("Non-finite decimal value is not allowed.")
        return value
    if isinstance(value, float):
        if not math.isfinite(value):
            raise ValueError("Non-finite float value is not allowed.")
        return Decimal(str(value))
    if isinstance(value, int):
        return Decimal(value)

    text = _CONTROL_CHAR_RE.sub("", str(value)).strip()
    if len(text) > 128:
        raise ValueError("Decimal input exceeds supported precision.")
    if text.lower() in _NULL_SENTINELS:
        return None
    try:
        parsed = Decimal(text)
    except InvalidOperation as exc:
        raise ValueError(f"Invalid decimal value: {text!r}") from exc
    if not parsed.is_finite():
        raise ValueError("Non-finite decimal value is not allowed.")
    return parsed


def quantize_decimal(value: Decimal | None, *, precision: int = 14, scale: int = 2):
    if value is None:
        return None
    bound = Decimal(10) ** (precision - scale)
    if abs(value) >= bound or abs(value.as_tuple().exponent) > 128:
        raise ValueError("Decimal value exceeds database precision.")
    try:
        result = value.quantize(Decimal(1).scaleb(-scale))
    except InvalidOperation as exc:
        raise ValueError("Decimal value exceeds supported precision.") from exc
    if abs(result) >= bound:
        raise ValueError("Rounded decimal value exceeds database precision.")
    return result


def _parse_optional_date(value: Any) -> date | None:
    if value is None:
        return None
    if isinstance(value, date) and not isinstance(value, datetime):
        return value
    text = _CONTROL_CHAR_RE.sub("", str(value)).strip()
    if text.lower() in _NULL_SENTINELS:
        return None
    return date.fromisoformat(text)


class GeminiWireLineItem(BaseModel):
    """Gemini structured output schema for a single invoice line item."""

    description: str | None = Field(
        default=None,
        description="Line item description as printed on the invoice, or null if missing.",
    )
    quantity: float | None = Field(
        default=None,
        description="Numeric quantity as printed, or null if not stated.",
    )
    unit_price: float | None = Field(
        default=None,
        description="Numeric unit price as printed, or null if not stated.",
    )
    tax_amount: float | None = Field(
        default=None,
        description="Line-level tax amount as printed, or null if not stated.",
    )
    line_total: float | None = Field(
        default=None,
        description="Line extended total as printed, or null if not stated.",
    )

    @field_validator("quantity", "unit_price", "tax_amount", "line_total", mode="before")
    @classmethod
    def reject_boolean_numbers(cls, value):
        if isinstance(value, bool):
            raise ValueError("Boolean is not an invoice numeric value.")
        return value


class GeminiWireInvoiceSchema(BaseModel):
    """Gemini-compatible JSON schema passed via GenerateContentConfig.response_schema."""

    vendor_name: str | None = Field(
        default=None,
        description="Issuing vendor legal/company name, or null if missing/illegible.",
    )
    vendor_tax_id: str | None = Field(
        default=None,
        description="Vendor tax ID / EIN / VAT number, or null if omitted.",
    )
    vendor_email: str | None = Field(
        default=None,
        description="Vendor billing email address, or null if omitted.",
    )
    vendor_address: str | None = Field(
        default=None,
        description="Vendor mailing address, or null if omitted.",
    )
    invoice_number: str | None = Field(
        default=None,
        description="Invoice identifier printed on document, or null if omitted.",
    )
    invoice_date: str | None = Field(
        default=None,
        description="Invoice issue date in YYYY-MM-DD format, or null if missing.",
    )
    due_date: str | None = Field(
        default=None,
        description="Payment due date in YYYY-MM-DD format, or null if missing.",
    )
    currency: str | None = Field(
        default=None,
        description=(
            "3-letter ISO 4217 currency code (e.g., USD, EUR) ONLY if unambiguous on the "
            "document, otherwise null."
        ),
    )
    po_number: str | None = Field(
        default=None,
        description="Purchase order reference number, or null if omitted.",
    )
    payment_terms: str | None = Field(
        default=None,
        description="Payment terms text (e.g., Net 30), or null if omitted.",
    )
    subtotal_amount: float | None = Field(
        default=None,
        description="Subtotal before tax/discount as printed, or null if omitted.",
    )
    tax_amount: float | None = Field(
        default=None,
        description="Total tax amount as printed, or null if omitted.",
    )
    discount_amount: float | None = Field(
        default=None,
        description="Total discount amount as printed, or null if omitted.",
    )
    total_amount: float | None = Field(
        default=None,
        description="Grand total amount due as printed, or null if omitted.",
    )
    ai_confidence: float | None = Field(
        default=None,
        description="Extraction confidence score between 0.0 and 1.0.",
    )
    line_items: list[GeminiWireLineItem] = Field(
        default_factory=list,
        description="Ordered individual line items printed on the invoice.",
    )

    @field_validator("subtotal_amount", "tax_amount", "discount_amount", "total_amount",
                     "ai_confidence", mode="before")
    @classmethod
    def reject_boolean_numbers(cls, value):
        if isinstance(value, bool):
            raise ValueError("Boolean is not an invoice numeric value.")
        return value


class ExtractedLineItem(BaseModel):
    """Validated domain line item preserving exact Decimal types and nullable missing values."""

    line_order: int = Field(ge=1)
    description: str | None = None
    quantity: Decimal | None = None
    unit_price: Decimal | None = None
    tax_amount: Decimal | None = None
    line_total: Decimal | None = None

    @field_validator("description", mode="before")
    @classmethod
    def sanitize_description(cls, value: Any) -> str | None:
        return _sanitize_optional_str(value, max_length=2000)

    @field_validator("quantity", "unit_price", "tax_amount", "line_total", mode="before")
    @classmethod
    def parse_decimal_fields(cls, value: Any) -> Decimal | None:
        return _parse_optional_decimal(value)

    @field_validator("quantity")
    @classmethod
    def quantize_quantity(cls, value: Decimal | None) -> Decimal | None:
        return quantize_decimal(value, precision=12, scale=4)

    @field_validator("unit_price")
    @classmethod
    def quantize_unit_price(cls, value: Decimal | None) -> Decimal | None:
        return quantize_decimal(value, scale=4)

    @field_validator("tax_amount", "line_total")
    @classmethod
    def quantize_money(cls, value: Decimal | None) -> Decimal | None:
        return quantize_decimal(value)


class ExtractedInvoiceData(BaseModel):
    """Canonical Pydantic-validated invoice extraction payload using Decimal and ISO dates."""

    vendor_name: str | None = None
    vendor_tax_id: str | None = None
    vendor_email: str | None = None
    vendor_address: str | None = None
    invoice_number: str | None = None
    invoice_date: date | None = None
    due_date: date | None = None
    currency: str | None = None
    po_number: str | None = None
    payment_terms: str | None = None
    subtotal_amount: Decimal | None = None
    tax_amount: Decimal | None = None
    discount_amount: Decimal | None = None
    total_amount: Decimal | None = None
    ai_confidence: Decimal | None = None
    line_items: list[ExtractedLineItem] = Field(default_factory=list, max_length=200)

    @field_validator("vendor_name", "vendor_email", mode="before")
    @classmethod
    def sanitize_255(cls, value: Any) -> str | None:
        return _sanitize_optional_str(value, max_length=255)

    @field_validator("vendor_tax_id", mode="before")
    @classmethod
    def sanitize_100(cls, value: Any) -> str | None:
        return _sanitize_optional_str(value, max_length=100)

    @field_validator("vendor_address", mode="before")
    @classmethod
    def sanitize_address(cls, value: Any) -> str | None:
        return _sanitize_optional_str(value, max_length=1000)

    @field_validator("invoice_number", "po_number", "payment_terms", mode="before")
    @classmethod
    def sanitize_128(cls, value: Any) -> str | None:
        return _sanitize_optional_str(value, max_length=128)

    @field_validator("currency", mode="before")
    @classmethod
    def validate_currency(cls, value: Any) -> str | None:
        cleaned = _sanitize_optional_str(value, max_length=16)
        if cleaned is None:
            return None
        upper = cleaned.upper()
        if not re.fullmatch(r"[A-Z]{3}", upper):
            raise ValueError(f"Currency must be a 3-letter ISO 4217 code, got {cleaned!r}")
        return upper

    @field_validator("invoice_date", "due_date", mode="before")
    @classmethod
    def validate_dates(cls, value: Any) -> date | None:
        return _parse_optional_date(value)

    @field_validator(
        "subtotal_amount",
        "tax_amount",
        "discount_amount",
        "total_amount",
        "ai_confidence",
        mode="before",
    )
    @classmethod
    def parse_decimal_amounts(cls, value: Any) -> Decimal | None:
        return _parse_optional_decimal(value)

    @field_validator("subtotal_amount", "tax_amount", "discount_amount", "total_amount")
    @classmethod
    def quantize_monetary_fields(cls, value: Decimal | None) -> Decimal | None:
        return quantize_decimal(value)

    @field_validator("ai_confidence")
    @classmethod
    def validate_confidence(cls, value: Decimal | None) -> Decimal | None:
        if value is None:
            return None
        if value < Decimal("0") or value > Decimal("1"):
            raise ValueError("ai_confidence must be between 0.000 and 1.000.")
        return value.quantize(Decimal("0.001"))

    @classmethod
    def from_wire_schema(cls, wire: GeminiWireInvoiceSchema) -> "ExtractedInvoiceData":
        """Convert a Gemini wire response into validated Decimal/date domain fields."""
        items = [
            ExtractedLineItem(
                line_order=idx,
                description=item.description,
                quantity=item.quantity,
                unit_price=item.unit_price,
                tax_amount=item.tax_amount,
                line_total=item.line_total,
            )
            for idx, item in enumerate(wire.line_items, start=1)
        ]
        return cls(
            vendor_name=wire.vendor_name,
            vendor_tax_id=wire.vendor_tax_id,
            vendor_email=wire.vendor_email,
            vendor_address=wire.vendor_address,
            invoice_number=wire.invoice_number,
            invoice_date=wire.invoice_date,
            due_date=wire.due_date,
            currency=wire.currency,
            po_number=wire.po_number,
            payment_terms=wire.payment_terms,
            subtotal_amount=wire.subtotal_amount,
            tax_amount=wire.tax_amount,
            discount_amount=wire.discount_amount,
            total_amount=wire.total_amount,
            ai_confidence=wire.ai_confidence,
            line_items=items,
        )


class ExtractionMetadataResponse(BaseModel):
    provider: str
    model: str
    prompt_version: str
    original_filename: str
    mime_type: str
    file_size_bytes: int
    file_sha256: str
    page_count: int | None = None
    persisted_original_file: Literal[False] = False


class ExtractionResponse(BaseModel):
    """Structured response returned by live upload extraction and demo sample extraction."""

    invoice_id: UUID
    is_demo: bool
    status: str
    source_type: str
    demo_asset_key: str | None = None
    validation_status: str = "pending"
    validation_issues: list[dict[str, Any]] = Field(default_factory=list)
    duplicate_status: str = "none"
    duplicate_details: list[dict[str, Any]] = Field(default_factory=list)
    metadata: ExtractionMetadataResponse
    extracted_data: ExtractedInvoiceData


class DemoSampleSummary(BaseModel):
    sample_key: str
    title: str
    filename: str
    mime_type: str
    description: str
    scenario_tag: str
    asset_url: str


class DemoSampleListResponse(BaseModel):
    items: list[DemoSampleSummary]


class ExtractDemoSampleRequest(BaseModel):
    sample_key: str = Field(min_length=1, max_length=64)
