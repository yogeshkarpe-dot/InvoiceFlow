from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, File, Request, UploadFile, status
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.orm import Session

from app.api.deps import (
    AuthContext,
    get_gemini_provider,
    get_optional_auth,
    require_live_extraction_access,
    require_operator_access,
)
from app.core.config import Settings, get_settings
from app.core.rate_limit import get_client_ip, rate_limiter
from app.db.session import get_db
from app.schemas.extraction import ExtractionMetadataResponse, ExtractionResponse
from app.schemas.invoice import (
    AuditEventListResponse,
    AuditEventResponse,
    InvoiceApproveRequest,
    InvoiceDetailResponse,
    InvoiceRejectRequest,
    InvoiceUpdateRequest,
)
from app.services.extraction_persistence import persist_extracted_invoice
from app.services.extraction_provider import ExtractionProvider
from app.services.file_validation import read_upload_bytes, validate_upload_bytes
from app.services.invoice_approval import approve_invoice_transaction
from app.services.invoice_workflow import (
    list_invoice_audit_events,
    load_invoice_for_workspace,
    reject_invoice_transaction,
    revalidate_invoice_transaction,
    to_invoice_detail_response,
    update_invoice_transaction,
)

router = APIRouter(prefix="/invoices", tags=["invoices"])


@router.post(
    "/upload",
    response_model=ExtractionResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_and_extract_invoice(
    request: Request,
    auth: Annotated[AuthContext, Depends(require_live_extraction_access)],
    settings: Annotated[Settings, Depends(get_settings)],
    db: Annotated[Session, Depends(get_db)],
    provider: Annotated[ExtractionProvider, Depends(get_gemini_provider)],
    file: Annotated[UploadFile, File()],
) -> ExtractionResponse:
    """Validate an uploaded PDF/PNG/JPEG, extract structured invoice JSON via Gemini,
    run deterministic validation and duplicate checks, and persist metadata without storing
    the original uploaded file bytes.
    """
    rate_limiter.check(scope="live_upload", key=get_client_ip(request), limit=10, window_seconds=60)

    raw_bytes = await read_upload_bytes(file, max_bytes=settings.MAX_UPLOAD_BYTES)
    validated = validate_upload_bytes(
        raw_bytes,
        filename=file.filename,
        declared_content_type=file.content_type,
        max_bytes=settings.MAX_UPLOAD_BYTES,
        max_pdf_pages=settings.MAX_PDF_PAGES,
    )

    extraction = await run_in_threadpool(provider.extract, validated)
    invoice = persist_extracted_invoice(
        db,
        upload=validated,
        extraction=extraction,
        actor_label=auth.actor_label,
    )

    return ExtractionResponse(
        invoice_id=invoice.id,
        is_demo=False,
        status=invoice.status,
        source_type=invoice.source_type,
        demo_asset_key=None,
        validation_status=invoice.validation_status,
        validation_issues=list(invoice.validation_issues_json or []),
        duplicate_status=invoice.duplicate_status,
        duplicate_details=list(invoice.duplicate_details_json or []),
        metadata=ExtractionMetadataResponse(
            provider=extraction.provider_name,
            model=extraction.model,
            prompt_version=extraction.prompt_version,
            original_filename=validated.original_filename,
            mime_type=validated.mime_type,
            file_size_bytes=validated.file_size_bytes,
            file_sha256=validated.file_sha256,
            page_count=validated.page_count,
            persisted_original_file=False,
        ),
        extracted_data=extraction.extracted,
    )


@router.get("/{invoice_id}", response_model=InvoiceDetailResponse)
def get_invoice_detail(
    invoice_id: UUID,
    auth: Annotated[AuthContext, Depends(get_optional_auth)],
    db: Annotated[Session, Depends(get_db)],
) -> InvoiceDetailResponse:
    """Fetch full invoice detail scoped strictly to the caller's workspace mode."""
    invoice = load_invoice_for_workspace(db, invoice_id=invoice_id, is_demo=not auth.authenticated)
    return to_invoice_detail_response(invoice)


@router.patch("/{invoice_id}", response_model=InvoiceDetailResponse)
def update_invoice(
    invoice_id: UUID,
    payload: InvoiceUpdateRequest,
    auth: Annotated[AuthContext, Depends(require_operator_access)],
    db: Annotated[Session, Depends(get_db)],
) -> InvoiceDetailResponse:
    """Update editable fields/line items, revalidate deterministically, and log audit diff."""
    invoice = update_invoice_transaction(
        db,
        invoice_id=invoice_id,
        is_demo=False,
        payload=payload,
        actor_label=auth.actor_label,
    )
    return to_invoice_detail_response(invoice)


@router.post("/{invoice_id}/validate", response_model=InvoiceDetailResponse)
def validate_invoice_endpoint(
    invoice_id: UUID,
    auth: Annotated[AuthContext, Depends(require_operator_access)],
    db: Annotated[Session, Depends(get_db)],
) -> InvoiceDetailResponse:
    """Re-run deterministic calculation validation and duplicate checks on stored invoice."""
    invoice = revalidate_invoice_transaction(
        db,
        invoice_id=invoice_id,
        is_demo=False,
        actor_label=auth.actor_label,
    )
    return to_invoice_detail_response(invoice)


@router.post("/{invoice_id}/approve", response_model=InvoiceDetailResponse)
def approve_invoice_endpoint(
    invoice_id: UUID,
    payload: InvoiceApproveRequest,
    auth: Annotated[AuthContext, Depends(require_operator_access)],
    db: Annotated[Session, Depends(get_db)],
) -> InvoiceDetailResponse:
    """Revalidate and atomically approve an invoice, handling repeated approvals idempotently."""
    invoice = approve_invoice_transaction(
        db,
        invoice_id=invoice_id,
        is_demo=False,
        actor_label=auth.actor_label,
        notes=payload.notes,
        confirm_duplicate_override=payload.confirm_duplicate_override,
        duplicate_override_reason=payload.duplicate_override_reason,
    )
    return to_invoice_detail_response(invoice)


@router.post("/{invoice_id}/reject", response_model=InvoiceDetailResponse)
def reject_invoice_endpoint(
    invoice_id: UUID,
    payload: InvoiceRejectRequest,
    auth: Annotated[AuthContext, Depends(require_operator_access)],
    db: Annotated[Session, Depends(get_db)],
) -> InvoiceDetailResponse:
    """Atomically reject a pending or failed invoice with mandatory rejection reason."""
    invoice = reject_invoice_transaction(
        db,
        invoice_id=invoice_id,
        is_demo=False,
        rejection_reason=payload.rejection_reason,
        actor_label=auth.actor_label,
    )
    return to_invoice_detail_response(invoice)


@router.get("/{invoice_id}/audit-events", response_model=AuditEventListResponse)
def get_invoice_audit_events(
    invoice_id: UUID,
    auth: Annotated[AuthContext, Depends(get_optional_auth)],
    db: Annotated[Session, Depends(get_db)],
) -> AuditEventListResponse:
    """Return append-only audit trail for an invoice scoped to the active workspace."""
    events = list_invoice_audit_events(
        db,
        invoice_id=invoice_id,
        is_demo=not auth.authenticated,
    )
    return AuditEventListResponse(
        items=[
            AuditEventResponse(
                id=ev.id,
                invoice_id=ev.invoice_id,
                event_type=ev.event_type,
                actor_type=ev.actor_type,
                actor_label=ev.actor_label,
                summary=ev.summary,
                metadata_json=ev.metadata_json,
                created_at=ev.created_at,
            )
            for ev in events
        ]
    )
