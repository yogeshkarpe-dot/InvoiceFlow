from collections import Counter, defaultdict
from decimal import Decimal
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.enums import DuplicateStatus, InvoiceStatus, ValidationStatus
from app.models.invoice import Invoice
from app.schemas.dashboard import (
    AttentionInvoiceItem,
    DashboardKpisResponse,
    DashboardSummaryResponse,
    MonthlySpendItem,
    StatusBreakdownItem,
    TopVendorItem,
)
from app.services.workspace import workspace_conditions

ZERO = Decimal("0.00")


def get_dashboard_summary(
    db: Session,
    *,
    is_demo: bool,
    user_id: UUID | None = None,
    currency: str | None = None,
) -> DashboardSummaryResponse:
    """Compute strict single-currency KPIs and chart summaries scoped to one workspace."""
    rows = list(
        db.scalars(
            select(Invoice)
            .options(selectinload(Invoice.vendor))
            .where(*workspace_conditions(Invoice, is_demo=is_demo, user_id=user_id))
            .order_by(Invoice.created_at.desc())
        ).all()
    )

    currency_counts: Counter[str] = Counter(inv.currency for inv in rows if inv.currency)
    available_currencies = [cur for cur, _ in currency_counts.most_common()]

    if currency and currency.strip():
        active_currency = currency.strip().upper()
    elif "USD" in currency_counts or not available_currencies:
        active_currency = "USD"
    else:
        active_currency = available_currencies[0]

    needs_review_count = 0
    needs_review_amount = ZERO
    approved_count = 0
    approved_spend_amount = ZERO
    rejected_count = 0
    failed_count = 0
    flagged_issues_count = 0

    conf_values: list[Decimal] = []
    status_counts: Counter[str] = Counter()
    monthly_totals: defaultdict[str, tuple[Decimal, int]] = defaultdict(lambda: (ZERO, 0))
    vendor_totals: defaultdict[str, tuple[Decimal, int]] = defaultdict(lambda: (ZERO, 0))
    attention_items: list[AttentionInvoiceItem] = []

    for inv in rows:
        status_counts[inv.status] += 1
        if inv.ai_confidence is not None:
            conf_values.append(inv.ai_confidence)

        if (
            inv.validation_status == ValidationStatus.FAILED.value
            or inv.duplicate_status == DuplicateStatus.POTENTIAL_DUPLICATE.value
        ):
            flagged_issues_count += 1

        if inv.status == InvoiceStatus.NEEDS_REVIEW.value:
            needs_review_count += 1
            if inv.currency == active_currency and inv.total_amount is not None:
                needs_review_amount += inv.total_amount
        elif inv.status == InvoiceStatus.APPROVED.value:
            approved_count += 1
            if inv.currency == active_currency and inv.total_amount is not None:
                approved_spend_amount += inv.total_amount
                if inv.invoice_date is not None:
                    month_key = inv.invoice_date.strftime("%Y-%m")
                    prev_amt, prev_cnt = monthly_totals[month_key]
                    monthly_totals[month_key] = (prev_amt + inv.total_amount, prev_cnt + 1)

                v_name = (
                    inv.vendor.name
                    if inv.vendor
                    else (inv.vendor_name_extracted or "Unknown Vendor")
                )
                v_amt, v_cnt = vendor_totals[v_name]
                vendor_totals[v_name] = (v_amt + inv.total_amount, v_cnt + 1)
        elif inv.status == InvoiceStatus.REJECTED.value:
            rejected_count += 1
        elif inv.status == InvoiceStatus.FAILED.value:
            failed_count += 1

        is_attention = inv.status in (
            InvoiceStatus.NEEDS_REVIEW.value,
            InvoiceStatus.FAILED.value,
        ) or inv.duplicate_status == DuplicateStatus.POTENTIAL_DUPLICATE.value
        if is_attention and len(attention_items) < 6:
            v_disp = inv.vendor.name if inv.vendor else inv.vendor_name_extracted
            attention_items.append(
                AttentionInvoiceItem(
                    id=inv.id,
                    invoice_number=inv.invoice_number,
                    vendor_name=v_disp,
                    total_amount=inv.total_amount,
                    currency=inv.currency,
                    status=inv.status,
                    validation_status=inv.validation_status,
                    duplicate_status=inv.duplicate_status,
                    invoice_date=inv.invoice_date,
                )
            )

    avg_conf: Decimal | None = None
    if conf_values:
        avg_conf = (sum(conf_values) / Decimal(len(conf_values))).quantize(Decimal("0.001"))

    monthly_spend = [
        MonthlySpendItem(month=m, approved_amount=vals[0], invoice_count=vals[1])
        for m, vals in sorted(monthly_totals.items())
    ]
    status_breakdown = [
        StatusBreakdownItem(status=st, count=cnt)
        for st, cnt in sorted(status_counts.items())
    ]
    top_vendors = [
        TopVendorItem(vendor_name=vn, approved_amount=vals[0], invoice_count=vals[1])
        for vn, vals in sorted(vendor_totals.items(), key=lambda kv: kv[1][0], reverse=True)[:5]
    ]

    return DashboardSummaryResponse(
        mode="demo" if is_demo else "user",
        active_currency=active_currency,
        available_currencies=available_currencies or ["USD"],
        kpis=DashboardKpisResponse(
            total_invoices=len(rows),
            needs_review_count=needs_review_count,
            needs_review_amount=needs_review_amount,
            approved_count=approved_count,
            approved_spend_amount=approved_spend_amount,
            rejected_count=rejected_count,
            failed_count=failed_count,
            flagged_issues_count=flagged_issues_count,
            avg_ai_confidence=avg_conf,
        ),
        monthly_spend=monthly_spend,
        status_breakdown=status_breakdown,
        top_vendors=top_vendors,
        attention_invoices=attention_items,
    )
