from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from typing import Any
from uuid import UUID

from fastapi import status
from sqlalchemy import delete, exists, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.core.errors import AppError
from app.db.normalization import normalize_invoice_number, normalize_vendor_name
from app.models.audit_event import AuditEvent
from app.models.enums import (
    AuditActorType,
    InvoiceStatus,
    utc_now,
)
from app.models.invoice import Invoice, InvoiceDocument, InvoiceLineItem
from app.models.vendor import Vendor
from app.schemas.invoice import (
    AuditEventListResponse,
    DuplicateMatchResponse,
    InvoiceDetailResponse,
    InvoiceLineItemResponse,
    InvoiceSummaryItem,
    InvoiceUpdateRequest,
    ValidationIssueResponse,
    VendorSummaryResponse,
)
from app.services.audit_service import audit_event_to_response, record_audit_event
from app.services.duplicate import detect_duplicates
from app.services.validation import (
    ValidationInvoiceInput,
    ValidationLineInput,
    ValidationOutcome,
    validate_invoice,
)
from app.services.workspace import validate_workspace_owner, workspace_conditions


@dataclass(frozen=True, slots=True)
class InvoiceListFilters:
    q: str | None = None
    flagged: bool = False
    status_filter: str | None = None
    validation_status: str | None = None
    duplicate_status: str | None = None
    currency: str | None = None
    date_from: date | None = None
    date_to: date | None = None
    min_amount: Decimal | None = None
    max_amount: Decimal | None = None
    sort_by: str = "created_at"
    sort_dir: str = "desc"


def _escape_like(term: str) -> str:
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _serialize_diff_val(value: Any) -> Any:
    if isinstance(value, Decimal):
        return str(value)
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    return value


def build_validation_input_from_invoice(invoice: Invoice) -> ValidationInvoiceInput:
    """Build pure-Decimal deterministic ValidationInvoiceInput from ORM Invoice & line items."""
    line_inputs = tuple(
        ValidationLineInput(
            line_order=item.line_order,
            description=item.description,
            quantity=item.quantity,
            unit_price=item.unit_price,
            tax_amount=item.tax_amount,
            line_total=item.line_total,
        )
        for item in sorted(invoice.line_items, key=lambda li: li.line_order)
    )
    vendor_name = invoice.vendor_name_extracted or (
        invoice.vendor.name if invoice.vendor is not None else None
    )
    return ValidationInvoiceInput(
        vendor_name=vendor_name,
        invoice_number=invoice.invoice_number,
        invoice_date=invoice.invoice_date,
        due_date=invoice.due_date,
        currency=invoice.currency,
        subtotal_amount=invoice.subtotal_amount,
        tax_amount=invoice.tax_amount,
        discount_amount=invoice.discount_amount,
        total_amount=invoice.total_amount,
        line_items=line_inputs,
    )


def apply_validation_and_duplicate_checks(
    db: Session,
    invoice: Invoice,
) -> tuple[ValidationOutcome, list[dict[str, Any]]]:
    """Recompute deterministic validation and workspace-scoped duplicate checks."""
    val_outcome = validate_invoice(build_validation_input_from_invoice(invoice))
    invoice.validation_status = val_outcome.validation_status
    invoice.validation_issues_json = val_outcome.issues_as_dicts()

    dup_result = detect_duplicates(
        db,
        is_demo=invoice.is_demo,
        user_id=invoice.user_id,
        file_sha256=invoice.file_sha256,
        vendor_id=invoice.vendor_id,
        vendor_name=invoice.vendor_name_extracted or (
            invoice.vendor.name if invoice.vendor is not None else None
        ),
        invoice_number=invoice.invoice_number,
        invoice_date=invoice.invoice_date,
        total_amount=invoice.total_amount,
        exclude_invoice_id=invoice.id,
    )
    invoice.duplicate_status = dup_result.duplicate_status
    invoice.duplicate_of_invoice_id = dup_result.duplicate_of_invoice_id
    dup_details = dup_result.details_as_dicts()
    invoice.duplicate_details_json = dup_details
    return val_outcome, dup_details


def resolve_or_create_vendor(
    db: Session,
    *,
    is_demo: bool,
    user_id: UUID | None = None,
    vendor_name: str | None,
    tax_id: str | None = None,
    email: str | None = None,
    address: str | None = None,
) -> Vendor | None:
    validate_workspace_owner(is_demo=is_demo, user_id=user_id)
    if not vendor_name:
        return None
    normalized = normalize_vendor_name(vendor_name)
    if not normalized:
        return None

    vendor = db.scalar(
        select(Vendor).where(
            *workspace_conditions(Vendor, is_demo=is_demo, user_id=user_id),
            Vendor.normalized_name == normalized,
        )
    )
    if vendor is None:
        try:
            with db.begin_nested():
                vendor = Vendor(
                    is_demo=is_demo,
                    user_id=user_id,
                    name=vendor_name,
                    normalized_name=normalized,
                    tax_id=tax_id,
                    email=email,
                    address=address,
                )
                db.add(vendor)
                db.flush()
        except IntegrityError:
            vendor = db.scalar(
                select(Vendor).where(
                    *workspace_conditions(Vendor, is_demo=is_demo, user_id=user_id),
                    Vendor.normalized_name == normalized,
                )
            )
            if vendor is None:
                raise
    return vendor


def load_invoice_for_workspace(
    db: Session,
    *,
    invoice_id: UUID,
    is_demo: bool,
    user_id: UUID | None = None,
    for_update: bool = False,
) -> Invoice:
    stmt = (
        select(Invoice)
        .options(
            selectinload(Invoice.vendor),
            selectinload(Invoice.line_items),
            selectinload(Invoice.audit_events),
        )
        .where(
            Invoice.id == invoice_id,
            *workspace_conditions(Invoice, is_demo=is_demo, user_id=user_id),
        )
    )
    if for_update:
        stmt = stmt.with_for_update()
    invoice = db.scalar(stmt)
    if invoice is None:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            code="INVOICE_NOT_FOUND",
            message="Invoice not found.",
        )
    return invoice


def load_invoice_document_for_workspace(
    db: Session,
    *,
    invoice_id: UUID,
    is_demo: bool,
    user_id: UUID | None = None,
) -> InvoiceDocument:
    """Verify parent invoice ownership BEFORE revealing whether binary bytes exist."""
    invoice = load_invoice_for_workspace(
        db,
        invoice_id=invoice_id,
        is_demo=is_demo,
        user_id=user_id,
    )
    doc = db.scalar(select(InvoiceDocument).where(InvoiceDocument.invoice_id == invoice.id))
    if doc is None:
        raise AppError(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            code="DOCUMENT_PERSISTENCE_DISABLED",
            message="Original uploaded document bytes are not persisted in MVP.",
        )
    return doc


def list_invoices_for_workspace(
    db: Session,
    *,
    is_demo: bool,
    user_id: UUID | None = None,
    filters: InvoiceListFilters | None = None,
    page: int = 1,
    page_size: int = 20,
    include_line_items: bool = False,
    paginate: bool = True,
    max_rows: int | None = None,
) -> tuple[list[Invoice], int]:
    """Query filterable/searchable workspace invoices with strict ownership isolation."""
    f = filters or InvoiceListFilters()
    if f.date_from is not None and f.date_to is not None and f.date_from > f.date_to:
        raise AppError(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="VALIDATION_ERROR",
            message="date_from must be on or before date_to.",
            details={"date_from": f.date_from.isoformat(), "date_to": f.date_to.isoformat()},
        )
    if f.min_amount is not None and f.max_amount is not None and f.min_amount > f.max_amount:
        raise AppError(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="VALIDATION_ERROR",
            message="min_amount must be less than or equal to max_amount.",
            details={"min_amount": str(f.min_amount), "max_amount": str(f.max_amount)},
        )

    conditions = list(workspace_conditions(Invoice, is_demo=is_demo, user_id=user_id))

    if f.flagged:
        conditions.append(or_(
            Invoice.validation_status == "failed",
            Invoice.duplicate_status == "potential_duplicate",
        ))
    if f.status_filter:
        conditions.append(Invoice.status == f.status_filter)
    if f.validation_status:
        conditions.append(Invoice.validation_status == f.validation_status)
    if f.duplicate_status:
        conditions.append(Invoice.duplicate_status == f.duplicate_status)
    if f.currency:
        conditions.append(Invoice.currency == f.currency.upper())
    if f.date_from is not None:
        conditions.append(Invoice.invoice_date >= f.date_from)
    if f.date_to is not None:
        conditions.append(Invoice.invoice_date <= f.date_to)
    if f.min_amount is not None:
        conditions.append(Invoice.total_amount >= f.min_amount)
    if f.max_amount is not None:
        conditions.append(Invoice.total_amount <= f.max_amount)

    if f.q and f.q.strip():
        pattern = f"%{_escape_like(f.q.strip())}%"
        line_match = exists(
            select(1).where(
                InvoiceLineItem.invoice_id == Invoice.id,
                InvoiceLineItem.description.ilike(pattern, escape="\\"),
            ).correlate(Invoice)
        )
        conditions.append(
            or_(
                Invoice.vendor_name_extracted.ilike(pattern, escape="\\"),
                Invoice.invoice_number.ilike(pattern, escape="\\"),
                Invoice.po_number.ilike(pattern, escape="\\"),
                line_match,
            )
        )

    total_items = int(db.scalar(select(func.count(Invoice.id)).where(*conditions)) or 0)
    if not paginate and max_rows is not None and include_line_items:
        expanded_rows = int(db.scalar(select(func.count()).select_from(Invoice).outerjoin(
            InvoiceLineItem, InvoiceLineItem.invoice_id == Invoice.id).where(*conditions)) or 0)
        if expanded_rows > max_rows:
            raise AppError(status_code=422, code="EXPORT_LIMIT_EXCEEDED",
                           message="Expanded CSV exceeds the row limit. Narrow your filters.",
                           details={"total_rows": expanded_rows, "max_rows": max_rows})
    if not paginate and max_rows is not None and total_items > max_rows:
        raise AppError(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="EXPORT_LIMIT_EXCEEDED",
            message=(
                f"Export is limited to {max_rows} matching invoices per download. "
                "Narrow your filters and try again."
            ),
            details={"total_items": total_items, "max_rows": max_rows},
        )

    sort_col_map = {
        "created_at": Invoice.created_at,
        "invoice_date": Invoice.invoice_date,
        "total_amount": Invoice.total_amount,
        "vendor_name": Invoice.vendor_name_extracted,
        "invoice_number": Invoice.invoice_number,
    }
    sort_col = sort_col_map.get(f.sort_by, Invoice.created_at)
    order_expr = sort_col.asc().nullslast() if f.sort_dir == "asc" else sort_col.desc().nullslast()

    options = [selectinload(Invoice.vendor)]
    if include_line_items:
        options.append(selectinload(Invoice.line_items))

    stmt = (
        select(Invoice)
        .options(*options)
        .where(*conditions)
        .order_by(order_expr, Invoice.created_at.desc(), Invoice.id.desc())
    )
    if paginate:
        stmt = stmt.offset((page - 1) * page_size).limit(page_size)

    items = list(db.scalars(stmt).all())
    return items, total_items


def to_invoice_summary_item(invoice: Invoice) -> InvoiceSummaryItem:
    vendor_name = invoice.vendor_name_extracted or (
        invoice.vendor.name if invoice.vendor is not None else None
    )
    return InvoiceSummaryItem(
        id=invoice.id,
        status=invoice.status,
        source_type=invoice.source_type,
        vendor_name=vendor_name,
        invoice_number=invoice.invoice_number,
        invoice_date=invoice.invoice_date,
        due_date=invoice.due_date,
        currency=invoice.currency,
        total_amount=invoice.total_amount,
        ai_confidence=invoice.ai_confidence,
        validation_status=invoice.validation_status,
        duplicate_status=invoice.duplicate_status,
        created_at=invoice.created_at,
    )


def to_invoice_detail_response(invoice: Invoice) -> InvoiceDetailResponse:
    vendor_resp = (
        VendorSummaryResponse(
            id=invoice.vendor.id,
            name=invoice.vendor.name,
            tax_id=invoice.vendor.tax_id,
            email=invoice.vendor.email,
            address=invoice.vendor.address,
        )
        if invoice.vendor is not None
        else None
    )
    sorted_items = sorted(invoice.line_items, key=lambda li: li.line_order)
    sorted_events = sorted(
        invoice.audit_events,
        key=lambda ev: (ev.created_at, ev.id),
        reverse=True,
    )
    resolved_vendor_name = invoice.vendor_name_extracted or (
        invoice.vendor.name if invoice.vendor is not None else None
    )

    return InvoiceDetailResponse(
        id=invoice.id,
        is_demo=invoice.is_demo,
        status=invoice.status,
        source_type=invoice.source_type,
        original_filename=invoice.original_filename,
        mime_type=invoice.mime_type,
        file_size_bytes=invoice.file_size_bytes,
        file_sha256=invoice.file_sha256,
        demo_asset_key=invoice.demo_asset_key,
        vendor=vendor_resp,
        vendor_name_extracted=invoice.vendor_name_extracted,
        vendor_tax_id_extracted=invoice.vendor_tax_id_extracted,
        vendor_email_extracted=invoice.vendor_email_extracted,
        vendor_address_extracted=invoice.vendor_address_extracted,
        invoice_number=invoice.invoice_number,
        invoice_date=invoice.invoice_date,
        due_date=invoice.due_date,
        currency=invoice.currency,
        po_number=invoice.po_number,
        payment_terms=invoice.payment_terms,
        subtotal_amount=invoice.subtotal_amount,
        tax_amount=invoice.tax_amount,
        discount_amount=invoice.discount_amount,
        total_amount=invoice.total_amount,
        ai_confidence=invoice.ai_confidence,
        ai_model=invoice.ai_model,
        ai_prompt_version=invoice.ai_prompt_version,
        raw_extraction_json=invoice.raw_extraction_json,
        extraction_error=invoice.extraction_error,
        validation_status=invoice.validation_status,
        validation_issues=[
            ValidationIssueResponse.model_validate(item)
            for item in (invoice.validation_issues_json or [])
        ],
        duplicate_status=invoice.duplicate_status,
        duplicate_of_invoice_id=invoice.duplicate_of_invoice_id,
        duplicate_details=[
            DuplicateMatchResponse.model_validate(item)
            for item in (invoice.duplicate_details_json or [])
        ],
        review_notes=invoice.review_notes,
        rejection_reason=invoice.rejection_reason,
        reviewed_by=invoice.reviewed_by,
        reviewed_at=invoice.reviewed_at,
        line_items=[
            InvoiceLineItemResponse(
                id=item.id,
                line_order=item.line_order,
                description=item.description,
                quantity=item.quantity,
                unit_price=item.unit_price,
                tax_amount=item.tax_amount,
                line_total=item.line_total,
            )
            for item in sorted_items
        ],
        audit_events=[
            audit_event_to_response(
                ev,
                invoice_number=invoice.invoice_number,
                vendor_name=resolved_vendor_name,
            )
            for ev in sorted_events
        ],
        created_at=invoice.created_at,
        updated_at=invoice.updated_at,
    )


def assert_expected_updated_at(
    invoice: Invoice,
    expected_updated_at: datetime | None,
    *,
    action_label: str = "saving changes",
) -> None:
    """Enforce optimistic concurrency against invoice.updated_at in UTC."""
    if expected_updated_at is None or invoice.updated_at is None:
        return
    expected_utc = (
        expected_updated_at.replace(tzinfo=UTC)
        if expected_updated_at.tzinfo is None
        else expected_updated_at.astimezone(UTC)
    )
    current_utc = (
        invoice.updated_at.replace(tzinfo=UTC)
        if invoice.updated_at.tzinfo is None
        else invoice.updated_at.astimezone(UTC)
    )
    if expected_utc != current_utc:
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            code="STALE_UPDATE",
            message=(
                "This invoice was modified after you opened it. "
                f"Reload the latest server record before {action_label}."
            ),
            details={
                "expected_updated_at": expected_utc.isoformat(),
                "current_updated_at": current_utc.isoformat(),
            },
        )


def advance_monotonic_updated_at(invoice: Invoice) -> datetime:
    """Advance updated_at monotonically even when consecutive writes share a microsecond."""
    next_updated_at = utc_now()
    if invoice.updated_at is not None:
        current_utc = (
            invoice.updated_at.replace(tzinfo=UTC)
            if invoice.updated_at.tzinfo is None
            else invoice.updated_at.astimezone(UTC)
        )
        if next_updated_at <= current_utc:
            next_updated_at = current_utc + timedelta(microseconds=1)
    return next_updated_at


def update_invoice_transaction(
    db: Session,
    *,
    invoice_id: UUID,
    is_demo: bool,
    payload: InvoiceUpdateRequest,
    user_id: UUID | None = None,
    actor_type: AuditActorType | str = AuditActorType.USER,
    actor_label: str = "User",
) -> Invoice:
    """Update editable invoice fields & line items, revalidate, and log audit diff atomically."""
    try:
        invoice = load_invoice_for_workspace(
            db,
            invoice_id=invoice_id,
            is_demo=is_demo,
            user_id=user_id,
            for_update=True,
        )

        if invoice.status in (InvoiceStatus.APPROVED.value, InvoiceStatus.REJECTED.value):
            raise AppError(
                status_code=status.HTTP_409_CONFLICT,
                code="CONFLICT",
                message=f"Cannot edit finalized invoice in status '{invoice.status}'.",
                details={"current_status": invoice.status},
            )

        assert_expected_updated_at(
            invoice,
            payload.expected_updated_at,
            action_label="saving changes",
        )

        changed_fields: dict[str, dict[str, Any]] = {}
        field_mapping = {
            "vendor_name": "vendor_name_extracted",
            "vendor_tax_id": "vendor_tax_id_extracted",
            "vendor_email": "vendor_email_extracted",
            "vendor_address": "vendor_address_extracted",
            "invoice_number": "invoice_number",
            "invoice_date": "invoice_date",
            "due_date": "due_date",
            "currency": "currency",
            "po_number": "po_number",
            "payment_terms": "payment_terms",
            "subtotal_amount": "subtotal_amount",
            "tax_amount": "tax_amount",
            "discount_amount": "discount_amount",
            "total_amount": "total_amount",
            "review_notes": "review_notes",
        }

        for req_field, model_attr in field_mapping.items():
            if req_field in payload.model_fields_set:
                new_val = getattr(payload, req_field)
                old_val = getattr(invoice, model_attr)
                if new_val != old_val:
                    changed_fields[req_field] = {
                        "before": _serialize_diff_val(old_val),
                        "after": _serialize_diff_val(new_val),
                    }
                    setattr(invoice, model_attr, new_val)

        if "vendor_name" in payload.model_fields_set:
            vendor = resolve_or_create_vendor(
                db,
                is_demo=is_demo,
                user_id=user_id,
                vendor_name=invoice.vendor_name_extracted,
                tax_id=invoice.vendor_tax_id_extracted,
                email=invoice.vendor_email_extracted,
                address=invoice.vendor_address_extracted,
            )
            invoice.vendor_id = vendor.id if vendor is not None else None
            invoice.vendor = vendor

        if "invoice_number" in payload.model_fields_set:
            invoice.invoice_number_normalized = (
                normalize_invoice_number(invoice.invoice_number)
                if invoice.invoice_number
                else None
            )

        if "line_items" in payload.model_fields_set and payload.line_items is not None:
            old_line_count = len(invoice.line_items)
            new_line_count = len(payload.line_items)
            changed_fields["line_items"] = {
                "before_count": old_line_count,
                "after_count": new_line_count,
            }
            db.execute(delete(InvoiceLineItem).where(InvoiceLineItem.invoice_id == invoice.id))
            invoice.line_items.clear()
            db.flush()
            for item_in in sorted(payload.line_items, key=lambda li: li.line_order):
                new_item = InvoiceLineItem(
                    invoice_id=invoice.id,
                    line_order=item_in.line_order,
                    description=item_in.description,
                    quantity=item_in.quantity,
                    unit_price=item_in.unit_price,
                    tax_amount=item_in.tax_amount,
                    line_total=item_in.line_total,
                )
                db.add(new_item)
                invoice.line_items.append(new_item)

        if invoice.status == InvoiceStatus.FAILED.value:
            changed_fields["status"] = {
                "before": InvoiceStatus.FAILED.value,
                "after": InvoiceStatus.NEEDS_REVIEW.value,
            }
            invoice.status = InvoiceStatus.NEEDS_REVIEW.value

        invoice.updated_at = advance_monotonic_updated_at(invoice)
        val_outcome, dup_details = apply_validation_and_duplicate_checks(db, invoice)

        try:
            db.flush()
        except IntegrityError as exc:
            raise AppError(
                status_code=status.HTTP_409_CONFLICT,
                code="CONFLICT",
                message=(
                    "An active invoice with this normalized invoice number already exists "
                    "for this vendor."
                ),
                details={"invoice_number": invoice.invoice_number},
            ) from exc

        if changed_fields:
            record_audit_event(
                db,
                is_demo=is_demo,
                user_id=user_id,
                invoice_id=invoice.id,
                event_type="invoice.updated",
                actor_type=actor_type,
                actor_label=actor_label,
                summary=f"Updated {len(changed_fields)} invoice field(s).",
                metadata_json={"changed_fields": changed_fields},
            )

        record_audit_event(
            db,
            is_demo=is_demo,
            user_id=user_id,
            invoice_id=invoice.id,
            event_type="invoice.validated",
            actor_type=AuditActorType.SYSTEM,
            actor_label="Deterministic Validator",
            summary=f"Re-validated invoice after edit ({val_outcome.validation_status}).",
            metadata_json={
                "validation_status": val_outcome.validation_status,
                "issue_count": len(val_outcome.issues),
            },
        )
        if dup_details:
            record_audit_event(
                db,
                is_demo=is_demo,
                user_id=user_id,
                invoice_id=invoice.id,
                event_type="invoice.duplicate_detected",
                actor_type=AuditActorType.SYSTEM,
                actor_label="Duplicate Detector",
                summary=f"Detected {len(dup_details)} potential duplicate match(es).",
                metadata_json={"duplicate_details": dup_details},
            )

        db.commit()
    except Exception:
        db.rollback()
        raise

    return load_invoice_for_workspace(db, invoice_id=invoice_id, is_demo=is_demo, user_id=user_id)


def revalidate_invoice_transaction(
    db: Session,
    *,
    invoice_id: UUID,
    is_demo: bool,
    user_id: UUID | None = None,
    actor_type: AuditActorType | str = AuditActorType.USER,
    actor_label: str = "User",
) -> Invoice:
    """Explicitly re-run deterministic validation and duplicate checks and log audit event."""
    try:
        invoice = load_invoice_for_workspace(
            db,
            invoice_id=invoice_id,
            is_demo=is_demo,
            user_id=user_id,
            for_update=True,
        )
        if invoice.status in (InvoiceStatus.APPROVED.value, InvoiceStatus.REJECTED.value):
            raise AppError(
                status_code=status.HTTP_409_CONFLICT,
                code="CONFLICT",
                message=f"Cannot revalidate finalized invoice in status '{invoice.status}'.",
                details={"current_status": invoice.status},
            )
        val_outcome, dup_details = apply_validation_and_duplicate_checks(db, invoice)
        invoice.updated_at = advance_monotonic_updated_at(invoice)
        db.flush()

        record_audit_event(
            db,
            is_demo=is_demo,
            user_id=user_id,
            invoice_id=invoice.id,
            event_type="invoice.validated",
            actor_type=actor_type,
            actor_label=actor_label,
            summary=f"Executed validation check ({val_outcome.validation_status}).",
            metadata_json={
                "validation_status": val_outcome.validation_status,
                "issue_count": len(val_outcome.issues),
                "duplicate_status": invoice.duplicate_status,
            },
        )
        if dup_details:
            record_audit_event(
                db,
                is_demo=is_demo,
                user_id=user_id,
                invoice_id=invoice.id,
                event_type="invoice.duplicate_detected",
                actor_type=AuditActorType.SYSTEM,
                actor_label="Duplicate Detector",
                summary=f"Detected {len(dup_details)} potential duplicate match(es).",
                metadata_json={"duplicate_details": dup_details},
            )
        db.commit()
    except Exception:
        db.rollback()
        raise

    return load_invoice_for_workspace(db, invoice_id=invoice_id, is_demo=is_demo, user_id=user_id)


def reject_invoice_transaction(
    db: Session,
    *,
    invoice_id: UUID,
    is_demo: bool,
    rejection_reason: str,
    user_id: UUID | None = None,
    actor_type: AuditActorType | str = AuditActorType.USER,
    actor_label: str = "User",
    expected_updated_at: datetime | None = None,
) -> Invoice:
    """Atomically reject a pending/failed invoice with required reason and audit trail."""
    cleaned_reason = rejection_reason.strip()
    if len(cleaned_reason) < 5:
        raise AppError(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="VALIDATION_ERROR",
            message="rejection_reason must contain at least 5 characters.",
        )

    try:
        invoice = load_invoice_for_workspace(
            db,
            invoice_id=invoice_id,
            is_demo=is_demo,
            user_id=user_id,
            for_update=True,
        )
        if invoice.status not in (
            InvoiceStatus.NEEDS_REVIEW.value,
            InvoiceStatus.FAILED.value,
        ):
            raise AppError(
                status_code=status.HTTP_409_CONFLICT,
                code="CONFLICT",
                message=f"Cannot reject invoice in status '{invoice.status}'.",
                details={"current_status": invoice.status},
            )

        assert_expected_updated_at(
            invoice,
            expected_updated_at,
            action_label="rejecting",
        )

        previous_status = invoice.status
        now = advance_monotonic_updated_at(invoice)
        invoice.status = InvoiceStatus.REJECTED.value
        invoice.rejection_reason = cleaned_reason
        invoice.reviewed_by = actor_label
        invoice.reviewed_at = now
        invoice.updated_at = now
        db.flush()

        record_audit_event(
            db,
            is_demo=is_demo,
            user_id=user_id,
            invoice_id=invoice.id,
            event_type="invoice.rejected",
            actor_type=actor_type,
            actor_label=actor_label,
            summary=f"Rejected invoice {invoice.invoice_number or invoice.id}.",
            metadata_json={
                "previous_status": previous_status,
                "new_status": InvoiceStatus.REJECTED.value,
                "rejection_reason": cleaned_reason,
            },
        )
        db.commit()
    except Exception:
        db.rollback()
        raise

    return load_invoice_for_workspace(db, invoice_id=invoice_id, is_demo=is_demo, user_id=user_id)


def delete_invoice_transaction(
    db: Session,
    *,
    invoice_id: UUID,
    is_demo: bool,
    user_id: UUID | None = None,
    actor_type: AuditActorType | str = AuditActorType.USER,
    actor_label: str = "User",
) -> None:
    """Delete a draft/pending/failed invoice inside one workspace and record standalone audit."""
    try:
        invoice = load_invoice_for_workspace(
            db,
            invoice_id=invoice_id,
            is_demo=is_demo,
            user_id=user_id,
            for_update=True,
        )
        if invoice.status in (InvoiceStatus.APPROVED.value, InvoiceStatus.REJECTED.value):
            raise AppError(
                status_code=status.HTTP_409_CONFLICT,
                code="CONFLICT",
                message=f"Cannot delete finalized invoice in status '{invoice.status}'.",
                details={"current_status": invoice.status},
            )

        deleted_id = str(invoice.id)
        inv_num = invoice.invoice_number
        db.delete(invoice)
        db.flush()

        record_audit_event(
            db,
            is_demo=is_demo,
            user_id=user_id,
            invoice_id=None,
            event_type="invoice.deleted",
            actor_type=actor_type,
            actor_label=actor_label,
            summary=f"Deleted draft invoice {inv_num or deleted_id}.",
            metadata_json={"deleted_invoice_id": deleted_id, "invoice_number": inv_num},
        )
        db.commit()
    except Exception:
        db.rollback()
        raise


def list_invoice_audit_events(
    db: Session,
    *,
    invoice_id: UUID,
    is_demo: bool,
    user_id: UUID | None = None,
) -> list[AuditEvent]:
    load_invoice_for_workspace(db, invoice_id=invoice_id, is_demo=is_demo, user_id=user_id)
    stmt = (
        select(AuditEvent)
        .where(
            AuditEvent.invoice_id == invoice_id,
            *workspace_conditions(AuditEvent, is_demo=is_demo, user_id=user_id),
        )
        .order_by(AuditEvent.created_at.desc(), AuditEvent.id.desc())
    )
    return list(db.scalars(stmt).all())


def list_invoice_audit_response(
    db: Session,
    *,
    invoice_id: UUID,
    is_demo: bool,
    user_id: UUID | None = None,
) -> AuditEventListResponse:
    """Return serialized audit timeline for one authorized workspace invoice."""
    invoice = load_invoice_for_workspace(
        db,
        invoice_id=invoice_id,
        is_demo=is_demo,
        user_id=user_id,
    )
    events = list_invoice_audit_events(
        db,
        invoice_id=invoice_id,
        is_demo=is_demo,
        user_id=user_id,
    )
    vendor_name = invoice.vendor_name_extracted or (
        invoice.vendor.name if invoice.vendor is not None else None
    )
    return AuditEventListResponse(
        items=[
            audit_event_to_response(
                ev,
                invoice_number=invoice.invoice_number,
                vendor_name=vendor_name,
            )
            for ev in events
        ]
    )
