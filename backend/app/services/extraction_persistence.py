import uuid

from fastapi import status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db.normalization import normalize_invoice_number, normalize_vendor_name
from app.models.enums import (
    AuditActorType,
    DuplicateStatus,
    InvoiceStatus,
    SourceType,
    ValidationStatus,
)
from app.models.invoice import Invoice, InvoiceLineItem
from app.models.vendor import Vendor
from app.services.audit_service import record_audit_event
from app.services.extraction_provider import ProviderExtractionOutput
from app.services.file_validation import ValidatedUpload


def _resolve_or_create_vendor(
    db: Session,
    *,
    is_demo: bool,
    extraction: ProviderExtractionOutput,
) -> Vendor | None:
    vendor_name = extraction.extracted.vendor_name
    if not vendor_name:
        return None

    normalized = normalize_vendor_name(vendor_name)
    if not normalized:
        return None

    vendor = db.scalar(
        select(Vendor).where(Vendor.is_demo == is_demo, Vendor.normalized_name == normalized)
    )
    if vendor is None:
        vendor = Vendor(
            is_demo=is_demo,
            name=vendor_name,
            normalized_name=normalized,
            tax_id=extraction.extracted.vendor_tax_id,
            email=extraction.extracted.vendor_email,
            address=extraction.extracted.vendor_address,
        )
        db.add(vendor)
        db.flush()
    return vendor


def persist_extracted_invoice(
    db: Session,
    *,
    upload: ValidatedUpload,
    extraction: ProviderExtractionOutput,
    actor_label: str,
) -> Invoice:
    """Persist extracted invoice metadata, line items, and audit event without saving raw file.

    Note: Per MVP privacy/storage rules, original uploaded file bytes are NEVER written
    to disk or `invoice_documents`.
    """
    from app.core.errors import AppError

    data = extraction.extracted
    vendor = _resolve_or_create_vendor(db, is_demo=False, extraction=extraction)
    inv_num_norm = normalize_invoice_number(data.invoice_number) if data.invoice_number else None

    invoice = Invoice(
        id=uuid.uuid4(),
        is_demo=False,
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
        db.add(
            InvoiceLineItem(
                invoice_id=invoice.id,
                line_order=item.line_order,
                description=item.description or "",
                quantity=item.quantity,
                unit_price=item.unit_price,
                tax_amount=item.tax_amount,
                line_total=item.line_total,
            )
        )

    record_audit_event(
        db,
        is_demo=False,
        invoice_id=invoice.id,
        event_type="invoice.extracted",
        actor_type=AuditActorType.OPERATOR,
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
    db.commit()
    db.refresh(invoice)
    return invoice
