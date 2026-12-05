import uuid

from fastapi import status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.db.normalization import normalize_invoice_number
from app.models.enums import (
    AuditActorType,
    DuplicateStatus,
    InvoiceStatus,
    SourceType,
    ValidationStatus,
)
from app.models.invoice import Invoice, InvoiceLineItem
from app.services.audit_service import record_audit_event
from app.services.extraction_provider import ProviderExtractionOutput
from app.services.file_validation import ValidatedUpload
from app.services.invoice_workflow import (
    apply_validation_and_duplicate_checks,
    resolve_or_create_vendor,
)


def persist_extracted_invoice(
    db: Session,
    *,
    upload: ValidatedUpload,
    extraction: ProviderExtractionOutput,
    user_id: uuid.UUID,
    actor_type: AuditActorType | str = AuditActorType.USER,
    actor_label: str = "User",
) -> Invoice:
    """Persist extracted metadata scoped strictly to user_id without saving raw upload bytes."""
    data = extraction.extracted
    vendor = resolve_or_create_vendor(
        db,
        is_demo=False,
        user_id=user_id,
        vendor_name=data.vendor_name,
        tax_id=data.vendor_tax_id,
        email=data.vendor_email,
        address=data.vendor_address,
    )
    inv_num_norm = normalize_invoice_number(data.invoice_number) if data.invoice_number else None

    invoice = Invoice(
        id=uuid.uuid4(),
        is_demo=False,
        user_id=user_id,
        vendor_id=vendor.id if vendor is not None else None,
        status=InvoiceStatus.NEEDS_REVIEW.value,
        source_type=SourceType.UPLOAD.value,
        demo_asset_key=None,
        original_filename=upload.original_filename,
        mime_type=upload.mime_type,
        file_size_bytes=upload.file_size_bytes,
        file_sha256=upload.file_sha256,
        vendor_name_extracted=data.vendor_name,
        vendor_tax_id_extracted=data.vendor_tax_id,
        vendor_email_extracted=data.vendor_email,
        vendor_address_extracted=data.vendor_address,
        invoice_number=data.invoice_number,
        invoice_number_normalized=inv_num_norm,
        invoice_date=data.invoice_date,
        due_date=data.due_date,
        currency=data.currency,
        po_number=data.po_number,
        payment_terms=data.payment_terms,
        subtotal_amount=data.subtotal_amount,
        tax_amount=data.tax_amount,
        discount_amount=data.discount_amount,
        total_amount=data.total_amount,
        ai_confidence=data.ai_confidence,
        ai_model=extraction.model,
        ai_prompt_version=extraction.prompt_version,
        raw_extraction_json=extraction.raw_payload,
        extraction_error=None,
        validation_status=ValidationStatus.PENDING.value,
        validation_issues_json=[],
        duplicate_status=DuplicateStatus.NONE.value,
        duplicate_of_invoice_id=None,
        duplicate_details_json=[],
    )
    db.add(invoice)

    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            code="CONFLICT",
            message=(
                "An active invoice with this normalized invoice number already exists "
                "for this vendor."
            ),
            details={"invoice_number": data.invoice_number},
        ) from exc

    for item in data.line_items:
        line_row = InvoiceLineItem(
            invoice_id=invoice.id,
            line_order=item.line_order,
            description=item.description or "",
            quantity=item.quantity,
            unit_price=item.unit_price,
            tax_amount=item.tax_amount,
            line_total=item.line_total,
        )
        db.add(line_row)
        invoice.line_items.append(line_row)

    invoice.vendor = vendor
    val_outcome, dup_details = apply_validation_and_duplicate_checks(db, invoice)

    record_audit_event(
        db,
        is_demo=False,
        user_id=user_id,
        invoice_id=invoice.id,
        event_type="invoice.extracted",
        actor_type=actor_type,
        actor_label=actor_label,
        summary=(
            f"Extracted invoice metadata via {extraction.provider_name} "
            f"({extraction.model}, {len(data.line_items)} line items)."
        ),
        metadata_json={
            "provider": extraction.provider_name,
            "model": extraction.model,
            "prompt_version": extraction.prompt_version,
            "file_sha256": upload.file_sha256,
            "persisted_original_file": False,
        },
    )
    record_audit_event(
        db,
        is_demo=False,
        user_id=user_id,
        invoice_id=invoice.id,
        event_type="invoice.validated",
        actor_type=AuditActorType.SYSTEM,
        actor_label="Deterministic Validator",
        summary=f"Initial deterministic validation: {val_outcome.validation_status}.",
        metadata_json={
            "validation_status": val_outcome.validation_status,
            "issue_count": len(val_outcome.issues),
        },
    )
    if dup_details:
        record_audit_event(
            db,
            is_demo=False,
            user_id=user_id,
            invoice_id=invoice.id,
            event_type="invoice.duplicate_detected",
            actor_type=AuditActorType.SYSTEM,
            actor_label="Duplicate Detector",
            summary=f"Flagged {len(dup_details)} potential duplicate match(es).",
            metadata_json={"duplicate_details": dup_details},
        )

    db.commit()
    db.refresh(invoice)
    return invoice
