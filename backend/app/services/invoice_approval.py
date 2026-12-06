from datetime import datetime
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
)
from app.models.invoice import Invoice
from app.services.audit_service import record_audit_event
from app.services.invoice_workflow import (
    advance_monotonic_updated_at,
    apply_validation_and_duplicate_checks,
    assert_expected_updated_at,
    load_invoice_for_workspace,
)
from app.services.workspace import workspace_conditions


def find_exact_file_duplicates(
    db: Session,
    *,
    is_demo: bool,
    user_id: UUID | None = None,
    file_sha256: str,
    exclude_invoice_id: UUID | None = None,
) -> list[Invoice]:
    """Return non-rejected invoices sharing an identical SHA-256 hash inside the workspace."""
    stmt = (
        select(Invoice)
        .where(
            *workspace_conditions(Invoice, is_demo=is_demo, user_id=user_id),
            Invoice.file_sha256 == file_sha256,
            Invoice.status != InvoiceStatus.REJECTED.value,
        )
        .order_by(Invoice.created_at.asc())
    )
    if exclude_invoice_id is not None:
        stmt = stmt.where(Invoice.id != exclude_invoice_id)
    return list(db.scalars(stmt).all())


def approve_invoice_transaction(
    db: Session,
    *,
    invoice_id: UUID,
    is_demo: bool,
    user_id: UUID | None = None,
    actor_type: AuditActorType | str = AuditActorType.USER,
    actor_label: str = "User",
    notes: str | None = None,
    confirm_duplicate_override: bool = False,
    duplicate_override_reason: str | None = None,
    expected_updated_at: datetime | None = None,
) -> Invoice:
    """Atomically revalidate and approve an invoice, handling repeated approvals safely."""
    try:
        invoice = load_invoice_for_workspace(
            db,
            invoice_id=invoice_id,
            is_demo=is_demo,
            user_id=user_id,
            for_update=True,
        )

        # Safe idempotent handling for repeated approval requests on an already-approved invoice.
        if invoice.status == InvoiceStatus.APPROVED.value:
            return invoice

        if invoice.status != InvoiceStatus.NEEDS_REVIEW.value:
            raise AppError(
                status_code=status.HTTP_409_CONFLICT,
                code="CONFLICT",
                message=f"Cannot approve invoice in status '{invoice.status}'.",
                details={"current_status": invoice.status},
            )

        assert_expected_updated_at(
            invoice,
            expected_updated_at,
            action_label="approving",
        )

        # Always revalidate current/edited values deterministically inside the lock before approval.
        val_outcome, _ = apply_validation_and_duplicate_checks(db, invoice)
        if val_outcome.has_blocking_errors:
            raise AppError(
                status_code=status.HTTP_409_CONFLICT,
                code="VALIDATION_GATE_FAILED",
                message="Cannot approve invoice while deterministic validation has errors.",
                details={
                    "validation_status": val_outcome.validation_status,
                    "issue_count": len(val_outcome.issues),
                    "issues": val_outcome.issues_as_dicts(),
                },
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

        now = advance_monotonic_updated_at(invoice)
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
            user_id=invoice.user_id,
            invoice_id=invoice.id,
            event_type="invoice.approved",
            actor_type=actor_type,
            actor_label=actor_label,
            summary=(
                f"Approved invoice {invoice.invoice_number or invoice.id}"
                + (" with duplicate override." if cleaned_override_reason else ".")
            ),
            metadata_json=metadata,
        )
        db.commit()
    except Exception:
        db.rollback()
        raise

    return load_invoice_for_workspace(db, invoice_id=invoice_id, is_demo=is_demo, user_id=user_id)
