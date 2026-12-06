from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, File, Query, Request, Response, UploadFile, status
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.orm import Session

from app.api.deps import (
    AuthContext,
    get_gemini_provider,
    require_authenticated_user,
    require_live_extraction_access,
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
    InvoiceListResponse,
    InvoiceRejectRequest,
    InvoiceUpdateRequest,
    PaginationMeta,
)
from app.services.csv_export import render_invoices_csv
from app.services.extraction_persistence import persist_extracted_invoice
from app.services.extraction_provider import ExtractionProvider
from app.services.file_validation import read_upload_bytes, validate_upload_bytes
from app.services.invoice_approval import approve_invoice_transaction
from app.services.invoice_workflow import (
    InvoiceListFilters,
    delete_invoice_transaction,
    list_invoice_audit_events,
    list_invoices_for_workspace,
    load_invoice_document_for_workspace,
    load_invoice_for_workspace,
    reject_invoice_transaction,
    revalidate_invoice_transaction,
    to_invoice_detail_response,
    to_invoice_summary_item,
    update_invoice_transaction,
)

router = APIRouter(prefix="/invoices", tags=["invoices"])


def _build_filters(
    *,
    q: str | None,
    status_filter: str | None,
    validation_status: str | None,
    duplicate_status: str | None,
    currency: str | None,
    date_from: date | None,
    date_to: date | None,
    min_amount: Decimal | None,
    max_amount: Decimal | None,
    sort_by: str,
    sort_dir: str,
) -> InvoiceListFilters:
    return InvoiceListFilters(
        q=q,
        status_filter=status_filter,
        validation_status=validation_status,
        duplicate_status=duplicate_status,
        currency=currency,
        date_from=date_from,
        date_to=date_to,
        min_amount=min_amount,
        max_amount=max_amount,
        sort_by=sort_by,
        sort_dir=sort_dir,
    )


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
    and persist metadata strictly within the authenticated user's isolated workspace.
    """
    user_id = auth.require_user_id()
    rate_key = f"user:{user_id}" if auth.authenticated else get_client_ip(request)
    rate_limiter.check(scope="live_upload", key=rate_key, limit=10, window_seconds=60)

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
        user_id=user_id,
        actor_type=auth.actor_type,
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


@router.get("", response_model=InvoiceListResponse)
def list_invoices(
    auth: Annotated[AuthContext, Depends(require_authenticated_user)],
    db: Annotated[Session, Depends(get_db)],
    q: str | None = None,
    status_param: Annotated[
        Literal["uploaded", "extracting", "needs_review", "approved", "rejected", "failed"] | None,
        Query(alias="status"),
    ] = None,
    validation_status: Literal["pending", "passed", "warning", "failed"] | None = None,
    duplicate_status: Literal["none", "potential_duplicate"] | None = None,
    currency: Annotated[str | None, Query(min_length=3, max_length=3)] = None,
    date_from: date | None = None,
    date_to: date | None = None,
    min_amount: Decimal | None = None,
    max_amount: Decimal | None = None,
    sort_by: Literal[
        "created_at", "invoice_date", "total_amount", "vendor_name", "invoice_number"
    ] = "created_at",
    sort_dir: Literal["desc", "asc"] = "desc",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> InvoiceListResponse:
    """List invoices belonging exclusively to the authenticated user's workspace."""
    user_id = auth.require_user_id()
    filters = _build_filters(
        q=q,
        status_filter=status_param,
        validation_status=validation_status,
        duplicate_status=duplicate_status,
        currency=currency,
        date_from=date_from,
        date_to=date_to,
        min_amount=min_amount,
        max_amount=max_amount,
        sort_by=sort_by,
        sort_dir=sort_dir,
    )
    items, total_items = list_invoices_for_workspace(
        db,
        is_demo=False,
        user_id=user_id,
        filters=filters,
        page=page,
        page_size=page_size,
    )
    total_pages = max(1, (total_items + page_size - 1) // page_size) if total_items else 1
    return InvoiceListResponse(
        items=[to_invoice_summary_item(inv) for inv in items],
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total_items=total_items,
            total_pages=total_pages,
        ),
    )


@router.get("/export.csv")
def export_invoices_csv(
    auth: Annotated[AuthContext, Depends(require_authenticated_user)],
    db: Annotated[Session, Depends(get_db)],
    export_mode: Literal["summary", "line_items"] = "summary",
    q: str | None = None,
    status_param: Annotated[
        Literal["uploaded", "extracting", "needs_review", "approved", "rejected", "failed"] | None,
        Query(alias="status"),
    ] = None,
    validation_status: Literal["pending", "passed", "warning", "failed"] | None = None,
    duplicate_status: Literal["none", "potential_duplicate"] | None = None,
    currency: Annotated[str | None, Query(min_length=3, max_length=3)] = None,
    date_from: date | None = None,
    date_to: date | None = None,
    min_amount: Decimal | None = None,
    max_amount: Decimal | None = None,
    sort_by: Literal[
        "created_at", "invoice_date", "total_amount", "vendor_name", "invoice_number"
    ] = "created_at",
    sort_dir: Literal["desc", "asc"] = "desc",
) -> Response:
    """Export CWE-1236 safe CSV scoped strictly to the authenticated user's workspace."""
    user_id = auth.require_user_id()
    filters = _build_filters(
        q=q,
        status_filter=status_param,
        validation_status=validation_status,
        duplicate_status=duplicate_status,
        currency=currency,
        date_from=date_from,
        date_to=date_to,
        min_amount=min_amount,
        max_amount=max_amount,
        sort_by=sort_by,
        sort_dir=sort_dir,
    )
    items, _ = list_invoices_for_workspace(
        db,
        is_demo=False,
        user_id=user_id,
        filters=filters,
        include_line_items=(export_mode == "line_items"),
        paginate=False,
    )
    csv_body = render_invoices_csv(items, export_mode=export_mode)
    date_stamp = datetime.now(UTC).strftime("%Y%m%d")
    return Response(
        content=csv_body,
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="invoiceflow-export-{date_stamp}.csv"',
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
        },
    )


@router.get("/{invoice_id}", response_model=InvoiceDetailResponse)
def get_invoice_detail(
    invoice_id: UUID,
    auth: Annotated[AuthContext, Depends(require_authenticated_user)],
    db: Annotated[Session, Depends(get_db)],
) -> InvoiceDetailResponse:
    """Fetch full invoice detail scoped strictly to the caller's user workspace."""
    invoice = load_invoice_for_workspace(
        db,
        invoice_id=invoice_id,
        is_demo=False,
        user_id=auth.require_user_id(),
    )
    return to_invoice_detail_response(invoice)


@router.get("/{invoice_id}/document")
def get_invoice_document(
    invoice_id: UUID,
    auth: Annotated[AuthContext, Depends(require_authenticated_user)],
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    """Stream stored invoice document bytes strictly after verifying user_id ownership."""
    doc = load_invoice_document_for_workspace(
        db,
        invoice_id=invoice_id,
        is_demo=False,
        user_id=auth.require_user_id(),
    )
    return Response(
        content=doc.content_bytes,
        media_type=doc.mime_type,
        headers={
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": "default-src 'none'; sandbox",
            "Cache-Control": "private, no-store",
        },
    )


@router.patch("/{invoice_id}", response_model=InvoiceDetailResponse)
def update_invoice(
    invoice_id: UUID,
    payload: InvoiceUpdateRequest,
    auth: Annotated[AuthContext, Depends(require_authenticated_user)],
    db: Annotated[Session, Depends(get_db)],
) -> InvoiceDetailResponse:
    """Update editable fields/line items, revalidate deterministically, and log audit diff."""
    invoice = update_invoice_transaction(
        db,
        invoice_id=invoice_id,
        is_demo=False,
        user_id=auth.require_user_id(),
        payload=payload,
        actor_type=auth.actor_type,
        actor_label=auth.actor_label,
    )
    return to_invoice_detail_response(invoice)


@router.post("/{invoice_id}/validate", response_model=InvoiceDetailResponse)
def validate_invoice_endpoint(
    invoice_id: UUID,
    auth: Annotated[AuthContext, Depends(require_authenticated_user)],
    db: Annotated[Session, Depends(get_db)],
) -> InvoiceDetailResponse:
    """Re-run deterministic calculation validation and duplicate checks on stored invoice."""
    invoice = revalidate_invoice_transaction(
        db,
        invoice_id=invoice_id,
        is_demo=False,
        user_id=auth.require_user_id(),
        actor_type=auth.actor_type,
        actor_label=auth.actor_label,
    )
    return to_invoice_detail_response(invoice)


@router.post("/{invoice_id}/approve", response_model=InvoiceDetailResponse)
def approve_invoice_endpoint(
    invoice_id: UUID,
    payload: InvoiceApproveRequest,
    auth: Annotated[AuthContext, Depends(require_authenticated_user)],
    db: Annotated[Session, Depends(get_db)],
) -> InvoiceDetailResponse:
    """Revalidate and atomically approve an invoice, handling repeated approvals idempotently."""
    invoice = approve_invoice_transaction(
        db,
        invoice_id=invoice_id,
        is_demo=False,
        user_id=auth.require_user_id(),
        actor_type=auth.actor_type,
        actor_label=auth.actor_label,
        notes=payload.notes,
        confirm_duplicate_override=payload.confirm_duplicate_override,
        duplicate_override_reason=payload.duplicate_override_reason,
        expected_updated_at=payload.expected_updated_at,
    )
    return to_invoice_detail_response(invoice)


@router.post("/{invoice_id}/reject", response_model=InvoiceDetailResponse)
def reject_invoice_endpoint(
    invoice_id: UUID,
    payload: InvoiceRejectRequest,
    auth: Annotated[AuthContext, Depends(require_authenticated_user)],
    db: Annotated[Session, Depends(get_db)],
) -> InvoiceDetailResponse:
    """Atomically reject a pending or failed invoice with mandatory rejection reason."""
    invoice = reject_invoice_transaction(
        db,
        invoice_id=invoice_id,
        is_demo=False,
        user_id=auth.require_user_id(),
        rejection_reason=payload.rejection_reason,
        actor_type=auth.actor_type,
        actor_label=auth.actor_label,
        expected_updated_at=payload.expected_updated_at,
    )
    return to_invoice_detail_response(invoice)


@router.delete("/{invoice_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_invoice_endpoint(
    invoice_id: UUID,
    auth: Annotated[AuthContext, Depends(require_authenticated_user)],
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    """Delete a non-finalized invoice in the caller's workspace and record deletion audit."""
    delete_invoice_transaction(
        db,
        invoice_id=invoice_id,
        is_demo=False,
        user_id=auth.require_user_id(),
        actor_type=auth.actor_type,
        actor_label=auth.actor_label,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{invoice_id}/audit-events", response_model=AuditEventListResponse)
def get_invoice_audit_events(
    invoice_id: UUID,
    auth: Annotated[AuthContext, Depends(require_authenticated_user)],
    db: Annotated[Session, Depends(get_db)],
) -> AuditEventListResponse:
    """Return append-only audit trail for an invoice owned by the authenticated user."""
    events = list_invoice_audit_events(
        db,
        invoice_id=invoice_id,
        is_demo=False,
        user_id=auth.require_user_id(),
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
