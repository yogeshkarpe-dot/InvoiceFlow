from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Any
from uuid import UUID

from pydantic import (
    BaseModel,
    Field,
    PlainSerializer,
    ValidationInfo,
    computed_field,
    field_validator,
)

from app.schemas.extraction import (
    _parse_optional_date,
    _parse_optional_decimal,
    _sanitize_optional_str,
    quantize_decimal,
)

STATUS_LABELS: dict[str, str] = {
    "uploaded": "Uploaded",
    "extracting": "Extracting",
    "needs_review": "Pending Review",
    "approved": "Approved",
    "rejected": "Rejected",
    "failed": "Failed",
}


def _ser_money(value: Decimal | None) -> str | None:
    return f"{value:.2f}" if value is not None else None


def _ser_qty(value: Decimal | None) -> str | None:
    return f"{value:.4f}" if value is not None else None


def _ser_conf(value: Decimal | None) -> str | None:
    return f"{value:.3f}" if value is not None else None


MoneyDecimal = Annotated[Decimal, PlainSerializer(_ser_money, return_type=str)]
QtyDecimal = Annotated[Decimal, PlainSerializer(_ser_qty, return_type=str)]
ConfDecimal = Annotated[Decimal, PlainSerializer(_ser_conf, return_type=str)]


class ValidationIssueResponse(BaseModel):
    code: str
    severity: str
    field: str
    message: str
    expected: str | None = None
    actual: str | None = None
    difference: str | None = None


class DuplicateMatchResponse(BaseModel):
    matched_invoice_id: UUID
    matched_invoice_number: str | None = None
    matched_vendor_name: str | None = None
    signal_type: str
    severity: str
    reason: str


class VendorSummaryResponse(BaseModel):
    id: UUID
    name: str
    tax_id: str | None = None
    email: str | None = None
    address: str | None = None


class InvoiceLineItemInput(BaseModel):
    line_order: int = Field(ge=1)
    description: str = Field(min_length=1, max_length=2000)
    quantity: Decimal | None = None
    unit_price: Decimal | None = None
    tax_amount: Decimal | None = None
    line_total: Decimal | None = None

    @field_validator("description", mode="before")
    @classmethod
    def clean_description(cls, value: Any) -> str:
        cleaned = _sanitize_optional_str(value, max_length=2000)
        if not cleaned:
            raise ValueError("Line item description cannot be empty.")
        return cleaned

    @field_validator("quantity", "unit_price", "tax_amount", "line_total", mode="before")
    @classmethod
    def parse_decimals(cls, value: Any) -> Decimal | None:
        return _parse_optional_decimal(value)

    @field_validator("quantity", "unit_price")
    @classmethod
    def quantize_4dp(cls, value: Decimal | None, info: ValidationInfo) -> Decimal | None:
        precision = 12 if info.field_name == "quantity" else 14
        return quantize_decimal(value, precision=precision, scale=4)

    @field_validator("tax_amount", "line_total")
    @classmethod
    def quantize_2dp(cls, value: Decimal | None) -> Decimal | None:
        return quantize_decimal(value)


class InvoiceLineItemResponse(BaseModel):
    id: UUID
    line_order: int
    description: str
    quantity: QtyDecimal | None = None
    unit_price: QtyDecimal | None = None
    tax_amount: MoneyDecimal | None = None
    line_total: MoneyDecimal | None = None


class AuditEventResponse(BaseModel):
    id: UUID
    invoice_id: UUID | None = None
    invoice_number: str | None = None
    vendor_name: str | None = None
    event_type: str
    actor_type: str
    actor_label: str
    summary: str
    metadata_json: dict[str, Any]
    created_at: datetime


class AuditEventListResponse(BaseModel):
    items: list[AuditEventResponse]


class InvoiceUpdateRequest(BaseModel):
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
    review_notes: str | None = None
    line_items: list[InvoiceLineItemInput] | None = Field(default=None, max_length=200)
    expected_updated_at: datetime | None = None

    @field_validator("vendor_name", "vendor_email", mode="before")
    @classmethod
    def clean_255(cls, value: Any) -> str | None:
        return _sanitize_optional_str(value, max_length=255)

    @field_validator("vendor_tax_id", mode="before")
    @classmethod
    def clean_100(cls, value: Any) -> str | None:
        return _sanitize_optional_str(value, max_length=100)

    @field_validator("vendor_address", "review_notes", mode="before")
    @classmethod
    def clean_text(cls, value: Any) -> str | None:
        return _sanitize_optional_str(value, max_length=2000)

    @field_validator("invoice_number", "po_number", "payment_terms", mode="before")
    @classmethod
    def clean_128(cls, value: Any) -> str | None:
        return _sanitize_optional_str(value, max_length=128)

    @field_validator("currency", mode="before")
    @classmethod
    def clean_currency(cls, value: Any) -> str | None:
        cleaned = _sanitize_optional_str(value, max_length=16)
        if cleaned is None:
            return None
        upper = cleaned.upper()
        if len(upper) != 3 or not upper.isalpha():
            raise ValueError("currency must be a 3-letter ISO 4217 code.")
        return upper

    @field_validator("invoice_date", "due_date", mode="before")
    @classmethod
    def parse_dates(cls, value: Any) -> date | None:
        return _parse_optional_date(value)

    @field_validator(
        "subtotal_amount",
        "tax_amount",
        "discount_amount",
        "total_amount",
        mode="before",
    )
    @classmethod
    def parse_amounts(cls, value: Any) -> Decimal | None:
        return _parse_optional_decimal(value)

    @field_validator("subtotal_amount", "tax_amount", "discount_amount", "total_amount")
    @classmethod
    def quantize_amounts(cls, value: Decimal | None) -> Decimal | None:
        return quantize_decimal(value)


class InvoiceApproveRequest(BaseModel):
    notes: str | None = Field(default=None, max_length=2000)
    confirm_duplicate_override: bool = False
    duplicate_override_reason: str | None = Field(default=None, max_length=2000)
    expected_updated_at: datetime | None = None


class InvoiceRejectRequest(BaseModel):
    rejection_reason: str = Field(min_length=5, max_length=2000)
    expected_updated_at: datetime | None = None

    @field_validator("rejection_reason", mode="before")
    @classmethod
    def strip_reason(cls, value: Any) -> str:
        cleaned = _sanitize_optional_str(value, max_length=2000)
        if not cleaned or len(cleaned) < 5:
            raise ValueError("rejection_reason must contain at least 5 characters.")
        return cleaned


class InvoiceDetailResponse(BaseModel):
    id: UUID
    is_demo: bool
    status: str
    source_type: str
    original_filename: str
    mime_type: str
    file_size_bytes: int
    file_sha256: str
    demo_asset_key: str | None = None
    vendor: VendorSummaryResponse | None = None
    vendor_name_extracted: str | None = None
    vendor_tax_id_extracted: str | None = None
    vendor_email_extracted: str | None = None
    vendor_address_extracted: str | None = None
    invoice_number: str | None = None
    invoice_date: date | None = None
    due_date: date | None = None
    currency: str | None = None
    po_number: str | None = None
    payment_terms: str | None = None
    subtotal_amount: MoneyDecimal | None = None
    tax_amount: MoneyDecimal | None = None
    discount_amount: MoneyDecimal | None = None
    total_amount: MoneyDecimal | None = None
    ai_confidence: ConfDecimal | None = None
    ai_model: str | None = None
    ai_prompt_version: str | None = None
    raw_extraction_json: dict[str, Any] | None = None
    extraction_error: str | None = None
    validation_status: str
    validation_issues: list[ValidationIssueResponse]
    duplicate_status: str
    duplicate_of_invoice_id: UUID | None = None
    duplicate_details: list[DuplicateMatchResponse]
    review_notes: str | None = None
    rejection_reason: str | None = None
    reviewed_by: str | None = None
    reviewed_at: datetime | None = None
    line_items: list[InvoiceLineItemResponse]
    audit_events: list[AuditEventResponse]
    created_at: datetime
    updated_at: datetime

    @computed_field
    @property
    def status_label(self) -> str:
        return STATUS_LABELS.get(self.status, self.status)


class SandboxValidateRequest(InvoiceUpdateRequest):
    pass


class SandboxComputedResponse(BaseModel):
    line_items_sum: MoneyDecimal | None = None
    expected_total: MoneyDecimal | None = None


class SandboxValidateResponse(BaseModel):
    validation_status: str
    validation_issues: list[ValidationIssueResponse]
    computed: SandboxComputedResponse


class PaginationMeta(BaseModel):
    page: int
    page_size: int
    total_items: int
    total_pages: int


class InvoiceSummaryItem(BaseModel):
    id: UUID
    status: str
    source_type: str
    vendor_name: str | None = None
    invoice_number: str | None = None
    invoice_date: date | None = None
    due_date: date | None = None
    currency: str | None = None
    total_amount: MoneyDecimal | None = None
    ai_confidence: ConfDecimal | None = None
    validation_status: str
    duplicate_status: str
    created_at: datetime

    @computed_field
    @property
    def status_label(self) -> str:
        return STATUS_LABELS.get(self.status, self.status)


class InvoiceListResponse(BaseModel):
    items: list[InvoiceSummaryItem]
    pagination: PaginationMeta


class GlobalAuditEventListResponse(BaseModel):
    items: list[AuditEventResponse]
    pagination: PaginationMeta
