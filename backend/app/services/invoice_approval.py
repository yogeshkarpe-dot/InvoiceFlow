from typing import Any
from uuid import UUID

from fastapi import status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models.enums import (
    AuditActorType,
    DuplicateStatus,
    InvoiceStatus,
    ValidationStatus,
    utc_now,
)
from app.models.invoice import Invoice
from app.services.audit_service import record_audit_event


def find_exact_file_duplicates(
    db: Session,
    *,
    is_demo: bool,
    file_sha256: str,
    exclude_invoice_id: UUID | None = None,
) -> list[Invoice]:
    """Return non-rejected invoices sharing an identical SHA-256 hash inside the workspace."""
    stmt = (
        select(Invoice)
        .where(
            Invoice.is_demo == is_demo,
            Invoice.file_sha256 == file_sha256,
            Invoice.status != InvoiceStatus.REJECTED.value,
        )
        .order_by(Invoice.created_at.asc())
    )
    if exclude_invoice_id is not None:
        stmt = stmt.where(Invoice.id != exclude_invoice_id)
    return list(db.scalars(stmt).all())


def _apply_approval_transition(
    db: Session,
    *,
    invoice_id: UUID,
    is_demo: bool,
    actor_label: str,
    notes: str | None = None,
    confirm_duplicate_override: bool = False,
    duplicate_override_reason: str | None = None,
) -> Invoice:
    stmt = (
        select(Invoice)
        .where(Invoice.id == invoice_id, Invoice.is_demo == is_demo)
        .with_for_update()
    )
    invoice = db.scalar(stmt)
    if invoice is None:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            code="NOT_FOUND",
            message="Invoice not found.",
        )

    if invoice.status != InvoiceStatus.NEEDS_REVIEW.value:
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            code="CONFLICT",
            message=f"Cannot approve invoice in status '{invoice.status}'.",
            details={"current_status": invoice.status},
        )

    if invoice.validation_status == ValidationStatus.FAILED.value:
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            code="VALIDATION_GATE_FAILED",
            message="Cannot approve invoice while deterministic validation has errors.",
            details={
                "validation_status": invoice.validation_status,
                "issue_count": len(invoice.validation_issues_json or []),
            },
        )

    missing_fields = [
        field
        for field, value in (
            ("vendor_name", invoice.vendor_id or invoice.vendor_name_extracted),
            ("invoice_number", invoice.invoice_number_normalized),
            ("invoice_date", invoice.invoice_date),
            ("currency", invoice.currency),
            ("total_amount", invoice.total_amount),
        )
        if not value and value != 0
    ]
    if missing_fields:
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            code="VALIDATION_GATE_FAILED",
            message="Cannot approve invoice with missing required accounting fields.",
            details={"missing_fields": missing_fields},
        )

    cleaned_override_reason = (duplicate_override_reason or "").strip()
    if invoice.duplicate_status == DuplicateStatus.POTENTIAL_DUPLICATE.value and (
        not confirm_duplicate_override or len(cleaned_override_reason) < 5
    ):
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            code="DUPLICATE_OVERRIDE_REQUIRED",
            message=(
                "Potential duplicate invoice requires explicit confirmation "
                "and an override reason of at least 5 characters."
            ),
            details={"duplicate_status": invoice.duplicate_status},
        )

    now = utc_now()
    note_parts = [
        part.strip() for part in (notes, cleaned_override_reason) if part and part.strip()
    ]
    merged_notes = " | ".join(note_parts) if note_parts else invoice.review_notes

    invoice.status = InvoiceStatus.APPROVED.value
    invoice.reviewed_by = actor_label
    invoice.reviewed_at = now
    invoice.review_notes = merged_notes
    invoice.updated_at = now

    metadata: dict[str, Any] = {
        "previous_status": InvoiceStatus.NEEDS_REVIEW.value,
        "new_status": InvoiceStatus.APPROVED.value,
        "validation_status": invoice.validation_status,
        "duplicate_status": invoice.duplicate_status,
    }
    if cleaned_override_reason:
        metadata["duplicate_override_reason"] = cleaned_override_reason
    if notes and notes.strip():
        metadata["notes"] = notes.strip()

    record_audit_event(
        db,
        is_demo=invoice.is_demo,
        invoice_id=invoice.id,
        event_type="invoice.approved",
        actor_type=AuditActorType.OPERATOR,
        actor_label=actor_label,
        summary=(
            f"Approved invoice {invoice.invoice_number or invoice.id}"
            + (" with duplicate override." if cleaned_override_reason else ".")
        ),
        metadata_json=metadata,
    )
    db.flush()
    return invoice


def approve_invoice_transaction(
    db: Session,
    *,
    invoice_id: UUID,
    is_demo: bool,
    actor_label: str = "Operator",
    notes: str | None = None,
    confirm_duplicate_override: bool = False,
    duplicate_override_reason: str | None = None,
) -> Invoice:
    """Atomically approve an invoice and persist its audit event in a single DB transaction."""
    if db.in_transaction():
        with db.begin_nested():
            invoice = _apply_approval_transition(
                db,
                invoice_id=invoice_id,
                is_demo=is_demo,
                actor_label=actor_label,
                notes=notes,
                confirm_duplicate_override=confirm_duplicate_override,
                duplicate_override_reason=duplicate_override_reason,
            )
        db.commit()
    else:
        with db.begin():
            invoice = _apply_approval_transition(
                db,
                invoice_id=invoice_id,
                is_demo=is_demo,
                actor_label=actor_label,
                notes=notes,
                confirm_duplicate_override=confirm_duplicate_override,
                duplicate_override_reason=duplicate_override_reason,
            )

    db.refresh(invoice)
    return invoice
