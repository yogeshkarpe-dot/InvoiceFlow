import uuid
from datetime import date
from decimal import Decimal
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, Request, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_demo_provider
from app.core.errors import AppError
from app.core.rate_limit import get_client_ip, rate_limiter
from app.db.session import get_db
from app.demo.fixtures import DEMO_FIXTURES, load_fixture_bytes
from app.schemas.dashboard import DashboardSummaryResponse
from app.schemas.extraction import (
    DemoSampleListResponse,
    DemoSampleSummary,
    ExtractDemoSampleRequest,
    ExtractionMetadataResponse,
    ExtractionResponse,
)
from app.schemas.invoice import (
    AuditEventListResponse,
    AuditEventResponse,
    GlobalAuditEventListResponse,
    InvoiceDetailResponse,
    InvoiceListResponse,
    PaginationMeta,
    SandboxComputedResponse,
    SandboxValidateRequest,
    SandboxValidateResponse,
    ValidationIssueResponse,
)
from app.services.audit_service import list_workspace_audit_events
from app.services.dashboard_service import get_dashboard_summary
from app.services.demo_extractor import DemoExtractionProvider
from app.services.invoice_workflow import (
    InvoiceListFilters,
    list_invoice_audit_events,
    list_invoices_for_workspace,
    load_invoice_for_workspace,
    to_invoice_detail_response,
    to_invoice_summary_item,
)
from app.services.validation import (
    ValidationInvoiceInput,
    ValidationLineInput,
    validate_invoice,
)

router = APIRouter(prefix="/demo", tags=["demo"])


@router.get("/samples", response_model=DemoSampleListResponse)
def list_demo_samples() -> DemoSampleListResponse:
    """List documented synthetic invoice fixtures available in Public Demo Mode."""
    items = [
        DemoSampleSummary(
            sample_key=fixture.sample_key,
            title=fixture.title,
            filename=fixture.filename,
            mime_type=fixture.mime_type,
            description=fixture.description,
            scenario_tag=fixture.scenario_tag,
            asset_url=f"/api/v1/demo/assets/{fixture.sample_key}",
        )
        for fixture in DEMO_FIXTURES.values()
    ]
    return DemoSampleListResponse(items=items)


@router.post("/extract-sample", response_model=ExtractionResponse)
def extract_demo_sample(
    payload: ExtractDemoSampleRequest,
    request: Request,
    provider: Annotated[DemoExtractionProvider, Depends(get_demo_provider)],
) -> ExtractionResponse:
    """Return documented synthetic extraction + deterministic validation without calling Gemini."""
    rate_limiter.check(
        scope="demo_extract",
        key=get_client_ip(request),
        limit=20,
        window_seconds=60,
    )
    output, validated_file = provider.extract(payload.sample_key)
    data = output.extracted
    val_outcome = validate_invoice(
        ValidationInvoiceInput(
            vendor_name=data.vendor_name,
            invoice_number=data.invoice_number,
            invoice_date=data.invoice_date,
            due_date=data.due_date,
            currency=data.currency,
            subtotal_amount=data.subtotal_amount,
            tax_amount=data.tax_amount,
            discount_amount=data.discount_amount,
            total_amount=data.total_amount,
            line_items=tuple(
                ValidationLineInput(
                    line_order=item.line_order,
                    description=item.description,
                    quantity=item.quantity,
                    unit_price=item.unit_price,
                    tax_amount=item.tax_amount,
                    line_total=item.line_total,
                )
                for item in data.line_items
            ),
        )
    )
    return ExtractionResponse(
        invoice_id=uuid.uuid4(),
        is_demo=True,
        status="needs_review",
        source_type="demo_sample",
        demo_asset_key=output.demo_asset_key,
        validation_status=val_outcome.validation_status,
        validation_issues=val_outcome.issues_as_dicts(),
        duplicate_status="none",
        duplicate_details=[],
        metadata=ExtractionMetadataResponse(
            provider=output.provider_name,
            model=output.model,
            prompt_version=output.prompt_version,
            original_filename=validated_file.original_filename,
            mime_type=validated_file.mime_type,
            file_size_bytes=validated_file.file_size_bytes,
            file_sha256=validated_file.file_sha256,
            page_count=validated_file.page_count,
            persisted_original_file=False,
        ),
        extracted_data=output.extracted,
    )


@router.post("/validate-sandbox", response_model=SandboxValidateResponse)
def validate_demo_sandbox(
    payload: SandboxValidateRequest,
    request: Request,
) -> SandboxValidateResponse:
    """Run stateless deterministic Decimal validation for Public Demo Sandbox edits."""
    rate_limiter.check(
        scope="demo_validate",
        key=get_client_ip(request),
        limit=60,
        window_seconds=60,
    )
    line_inputs = tuple(
        ValidationLineInput(
            line_order=item.line_order,
            description=item.description,
            quantity=item.quantity,
            unit_price=item.unit_price,
            tax_amount=item.tax_amount,
            line_total=item.line_total,
        )
        for item in (payload.line_items or [])
    )
    outcome = validate_invoice(
        ValidationInvoiceInput(
            vendor_name=payload.vendor_name,
            invoice_number=payload.invoice_number,
            invoice_date=payload.invoice_date,
            due_date=payload.due_date,
            currency=payload.currency,
            subtotal_amount=payload.subtotal_amount,
            tax_amount=payload.tax_amount,
            discount_amount=payload.discount_amount,
            total_amount=payload.total_amount,
            line_items=line_inputs,
        )
    )
    return SandboxValidateResponse(
        validation_status=outcome.validation_status,
        validation_issues=[
            ValidationIssueResponse.model_validate(item) for item in outcome.issues_as_dicts()
        ],
        computed=SandboxComputedResponse(
            line_items_sum=outcome.line_items_sum,
            expected_total=outcome.expected_total,
        ),
    )


@router.get("/dashboard/summary", response_model=DashboardSummaryResponse)
def get_demo_dashboard_summary(
    db: Annotated[Session, Depends(get_db)],
    currency: Annotated[str | None, Query(min_length=3, max_length=3)] = None,
    date_from: date | None = None,
    date_to: date | None = None,
) -> DashboardSummaryResponse:
    """Return read-only synthetic dashboard metrics strictly scoped to is_demo=true rows."""
    return get_dashboard_summary(
        db,
        is_demo=True,
        user_id=None,
        currency=currency,
        date_from=date_from,
        date_to=date_to,
    )


@router.get("/invoices", response_model=InvoiceListResponse)
def list_demo_invoices(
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
    """List read-only seeded synthetic invoices (`is_demo=true, user_id IS NULL`)."""
    items, total_items = list_invoices_for_workspace(
        db,
        is_demo=True,
        user_id=None,
        filters=InvoiceListFilters(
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
        ),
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


@router.get("/invoices/{invoice_id}", response_model=InvoiceDetailResponse)
def get_demo_invoice_detail(
    invoice_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
) -> InvoiceDetailResponse:
    """Fetch read-only synthetic demo invoice detail (never accesses live user workspaces)."""
    invoice = load_invoice_for_workspace(db, invoice_id=invoice_id, is_demo=True, user_id=None)
    return to_invoice_detail_response(invoice)


@router.get("/invoices/{invoice_id}/audit-events", response_model=AuditEventListResponse)
def get_demo_invoice_audit_events(
    invoice_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
) -> AuditEventListResponse:
    """Return read-only audit timeline for a synthetic demo invoice."""
    events = list_invoice_audit_events(db, invoice_id=invoice_id, is_demo=True, user_id=None)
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


@router.get("/audit-events", response_model=GlobalAuditEventListResponse)
def list_demo_audit_events(
    db: Annotated[Session, Depends(get_db)],
    event_type: str | None = None,
    invoice_id: uuid.UUID | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 30,
) -> GlobalAuditEventListResponse:
    """Return paginated chronological audit events strictly for Public Demo synthetic rows."""
    items, total_items = list_workspace_audit_events(
        db,
        is_demo=True,
        user_id=None,
        event_type=event_type,
        invoice_id=invoice_id,
        page=page,
        page_size=page_size,
    )
    total_pages = max(1, (total_items + page_size - 1) // page_size) if total_items else 1
    return GlobalAuditEventListResponse(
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
            for ev in items
        ],
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total_items=total_items,
            total_pages=total_pages,
        ),
    )


@router.get("/assets/{asset_key}")
def get_demo_asset(asset_key: str) -> Response:
    """Serve allowlisted synthetic PDF demo assets with strict safe headers."""
    if asset_key not in DEMO_FIXTURES:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            code="NOT_FOUND",
            message=f"Demo asset '{asset_key}' was not found.",
        )
    fixture, content = load_fixture_bytes(asset_key)
    return Response(
        content=content,
        media_type=fixture.mime_type,
        headers={
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": "default-src 'none'; sandbox",
            "Cache-Control": "public, max-age=3600",
        },
    )
