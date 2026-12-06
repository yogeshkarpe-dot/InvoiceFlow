from datetime import date
from typing import Literal
from uuid import UUID

from pydantic import BaseModel

from app.schemas.invoice import ConfDecimal, MoneyDecimal


class DashboardKpisResponse(BaseModel):
    total_invoices: int
    needs_review_count: int
    needs_review_amount: MoneyDecimal
    approved_count: int
    approved_spend_amount: MoneyDecimal
    rejected_count: int
    failed_count: int
    flagged_issues_count: int
    avg_ai_confidence: ConfDecimal | None = None


class MonthlySpendItem(BaseModel):
    month: str
    approved_amount: MoneyDecimal
    invoice_count: int


class StatusBreakdownItem(BaseModel):
    status: str
    count: int


class TopVendorItem(BaseModel):
    vendor_name: str
    approved_amount: MoneyDecimal
    invoice_count: int


class AttentionInvoiceItem(BaseModel):
    id: UUID
    invoice_number: str | None = None
    vendor_name: str | None = None
    total_amount: MoneyDecimal | None = None
    currency: str | None = None
    status: str
    validation_status: str
    duplicate_status: str
    invoice_date: date | None = None


class DashboardSummaryResponse(BaseModel):
    mode: Literal["demo", "user"]
    active_currency: str
    available_currencies: list[str]
    date_from: date | None = None
    date_to: date | None = None
    kpis: DashboardKpisResponse
    monthly_spend: list[MonthlySpendItem]
    status_breakdown: list[StatusBreakdownItem]
    top_vendors: list[TopVendorItem]
    attention_invoices: list[AttentionInvoiceItem]
