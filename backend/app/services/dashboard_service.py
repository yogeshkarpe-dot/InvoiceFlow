from datetime import date
from decimal import ROUND_HALF_UP, Decimal
from uuid import UUID

from fastapi import status
from sqlalchemy import and_, case, desc, func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.core.errors import AppError
from app.models.enums import DuplicateStatus, InvoiceStatus, ValidationStatus
from app.models.invoice import Invoice
from app.models.vendor import Vendor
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


def _to_money_decimal(value: object) -> Decimal:
    if value is None:
        return ZERO
    if isinstance(value, Decimal):
        return value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return Decimal(str(value)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def get_dashboard_summary(
    db: Session,
    *,
    is_demo: bool,
    user_id: UUID | None = None,
    currency: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
) -> DashboardSummaryResponse:
    """Compute single-currency KPIs and chart summaries via scoped PostgreSQL aggregations."""
    if date_from is not None and date_to is not None and date_from > date_to:
        raise AppError(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="VALIDATION_ERROR",
            message="date_from must be on or before date_to.",
            details={"date_from": date_from.isoformat(), "date_to": date_to.isoformat()},
        )

    scope_conds = list(workspace_conditions(Invoice, is_demo=is_demo, user_id=user_id))
    date_conds = []
    if date_from is not None:
        date_conds.append(Invoice.invoice_date >= date_from)
    if date_to is not None:
        date_conds.append(Invoice.invoice_date <= date_to)
    filtered_conds = [*scope_conds, *date_conds]

    # 1. Discover available currencies across the active workspace (ordered by volume).
    currency_rows = db.execute(
        select(Invoice.currency, func.count(Invoice.id).label("cnt"))
        .where(*scope_conds, Invoice.currency.is_not(None))
        .group_by(Invoice.currency)
        .order_by(desc("cnt"), Invoice.currency.asc())
    ).all()
    available_currencies = [str(row[0]) for row in currency_rows if row[0]]

    if currency and currency.strip():
        active_currency = currency.strip().upper()
    elif "USD" in available_currencies or not available_currencies:
        active_currency = "USD"
    else:
        active_currency = available_currencies[0]

    # 2. Aggregate workspace KPIs in one SQL query without loading full rows.
    needs_review_cond = Invoice.status == InvoiceStatus.NEEDS_REVIEW.value
    approved_cond = Invoice.status == InvoiceStatus.APPROVED.value
    rejected_cond = Invoice.status == InvoiceStatus.REJECTED.value
    failed_cond = Invoice.status == InvoiceStatus.FAILED.value
    flagged_cond = or_(
        Invoice.validation_status == ValidationStatus.FAILED.value,
        Invoice.duplicate_status == DuplicateStatus.POTENTIAL_DUPLICATE.value,
    )
    active_currency_cond = Invoice.currency == active_currency

    kpi_row = db.execute(
        select(
            func.count(Invoice.id).label("total_invoices"),
            func.coalesce(func.sum(case((needs_review_cond, 1), else_=0)), 0).label(
                "needs_review_count"
            ),
            func.coalesce(
                func.sum(
                    case(
                        (
                            and_(
                                needs_review_cond,
                                active_currency_cond,
                                Invoice.total_amount.is_not(None),
                            ),
                            Invoice.total_amount,
                        ),
                        else_=ZERO,
                    )
                ),
                ZERO,
            ).label("needs_review_amount"),
            func.coalesce(func.sum(case((approved_cond, 1), else_=0)), 0).label("approved_count"),
            func.coalesce(
                func.sum(
                    case(
                        (
                            and_(
                                approved_cond,
                                active_currency_cond,
                                Invoice.total_amount.is_not(None),
                            ),
                            Invoice.total_amount,
                        ),
                        else_=ZERO,
                    )
                ),
                ZERO,
            ).label("approved_spend_amount"),
            func.coalesce(func.sum(case((rejected_cond, 1), else_=0)), 0).label("rejected_count"),
            func.coalesce(func.sum(case((failed_cond, 1), else_=0)), 0).label("failed_count"),
            func.coalesce(func.sum(case((flagged_cond, 1), else_=0)), 0).label(
                "flagged_issues_count"
            ),
            func.sum(Invoice.ai_confidence).label("conf_sum"),
            func.count(Invoice.ai_confidence).label("conf_count"),
        ).where(*filtered_conds)
    ).one()

    avg_conf: Decimal | None = None
    conf_count = int(kpi_row.conf_count or 0)
    if conf_count > 0 and kpi_row.conf_sum is not None:
        conf_sum = (
            kpi_row.conf_sum
            if isinstance(kpi_row.conf_sum, Decimal)
            else Decimal(str(kpi_row.conf_sum))
        )
        avg_conf = (conf_sum / Decimal(conf_count)).quantize(Decimal("0.001"))

    # 3. Aggregate invoice status breakdown counts cleanly in SQL.
    status_rows = db.execute(
        select(Invoice.status, func.count(Invoice.id))
        .where(*filtered_conds)
        .group_by(Invoice.status)
        .order_by(Invoice.status.asc())
    ).all()
    status_breakdown = [
        StatusBreakdownItem(status=str(row[0]), count=int(row[1])) for row in status_rows
    ]

    # 4. Aggregate monthly approved spend strictly within active_currency.
    dialect_name = db.bind.dialect.name if db.bind is not None else "postgresql"
    month_expr = (
        func.strftime("%Y-%m", Invoice.invoice_date)
        if dialect_name == "sqlite"
        else func.to_char(Invoice.invoice_date, "YYYY-MM")
    )
    monthly_rows = db.execute(
        select(
            month_expr.label("month"),
            func.coalesce(func.sum(Invoice.total_amount), ZERO).label("approved_amount"),
            func.count(Invoice.id).label("invoice_count"),
        )
        .where(
            *filtered_conds,
            approved_cond,
            active_currency_cond,
            Invoice.total_amount.is_not(None),
            Invoice.invoice_date.is_not(None),
        )
        .group_by(month_expr)
        .order_by(month_expr.asc())
    ).all()
    monthly_spend = [
        MonthlySpendItem(
            month=str(row.month),
            approved_amount=_to_money_decimal(row.approved_amount),
            invoice_count=int(row.invoice_count),
        )
        for row in monthly_rows
    ]

    # 5. Aggregate top 5 canonical vendors by approved spend in SQL (single JOIN).
    vendor_name_expr = func.coalesce(Vendor.name, Invoice.vendor_name_extracted, "Unknown Vendor")
    vendor_total_expr = func.coalesce(func.sum(Invoice.total_amount), ZERO)
    vendor_rows = db.execute(
        select(
            vendor_name_expr.label("vendor_name"),
            vendor_total_expr.label("approved_amount"),
            func.count(Invoice.id).label("invoice_count"),
        )
        .outerjoin(Vendor, Invoice.vendor_id == Vendor.id)
        .where(
            *filtered_conds,
            approved_cond,
            active_currency_cond,
            Invoice.total_amount.is_not(None),
        )
        .group_by(vendor_name_expr)
        .order_by(vendor_total_expr.desc(), vendor_name_expr.asc())
        .limit(5)
    ).all()
    top_vendors = [
        TopVendorItem(
            vendor_name=str(row.vendor_name),
            approved_amount=_to_money_decimal(row.approved_amount),
            invoice_count=int(row.invoice_count),
        )
        for row in vendor_rows
    ]

    # 6. Load at most 6 priority attention rows with vendor preloaded (zero N+1).
    attention_rows = db.scalars(
        select(Invoice)
        .options(selectinload(Invoice.vendor))
        .where(
            *filtered_conds,
            or_(
                Invoice.status.in_(
                    [InvoiceStatus.NEEDS_REVIEW.value, InvoiceStatus.FAILED.value]
                ),
                Invoice.duplicate_status == DuplicateStatus.POTENTIAL_DUPLICATE.value,
            ),
        )
        .order_by(Invoice.created_at.desc())
        .limit(6)
    ).all()
    attention_items = [
        AttentionInvoiceItem(
            id=inv.id,
            invoice_number=inv.invoice_number,
            vendor_name=inv.vendor.name if inv.vendor else inv.vendor_name_extracted,
            total_amount=inv.total_amount,
            currency=inv.currency,
            status=inv.status,
            validation_status=inv.validation_status,
            duplicate_status=inv.duplicate_status,
            invoice_date=inv.invoice_date,
        )
        for inv in attention_rows
    ]

    return DashboardSummaryResponse(
        mode="demo" if is_demo else "user",
        active_currency=active_currency,
        available_currencies=available_currencies or ["USD"],
        date_from=date_from,
        date_to=date_to,
        kpis=DashboardKpisResponse(
            total_invoices=int(kpi_row.total_invoices or 0),
            needs_review_count=int(kpi_row.needs_review_count or 0),
            needs_review_amount=_to_money_decimal(kpi_row.needs_review_amount),
            approved_count=int(kpi_row.approved_count or 0),
            approved_spend_amount=_to_money_decimal(kpi_row.approved_spend_amount),
            rejected_count=int(kpi_row.rejected_count or 0),
            failed_count=int(kpi_row.failed_count or 0),
            flagged_issues_count=int(kpi_row.flagged_issues_count or 0),
            avg_ai_confidence=avg_conf,
        ),
        monthly_spend=monthly_spend,
        status_breakdown=status_breakdown,
        top_vendors=top_vendors,
        attention_invoices=attention_items,
    )
