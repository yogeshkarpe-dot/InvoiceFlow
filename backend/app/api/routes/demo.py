import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response, status

from app.api.deps import get_demo_provider
from app.core.errors import AppError
from app.core.rate_limit import get_client_ip, rate_limiter
from app.demo.fixtures import DEMO_FIXTURES, load_fixture_bytes
from app.schemas.extraction import (
    DemoSampleListResponse,
    DemoSampleSummary,
    ExtractDemoSampleRequest,
    ExtractionMetadataResponse,
    ExtractionResponse,
)
from app.schemas.invoice import (
    SandboxComputedResponse,
    SandboxValidateRequest,
    SandboxValidateResponse,
    ValidationIssueResponse,
)
from app.services.demo_extractor import DemoExtractionProvider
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
            ValidationIssueResponse.model_validate(issue.to_dict()) for issue in outcome.issues
        ],
        computed=SandboxComputedResponse(
            line_items_sum=outcome.line_items_sum,
            expected_total=outcome.expected_total,
        ),
    )


@router.get("/assets/{asset_key}")
def get_demo_asset(asset_key: str) -> Response:
    """Serve static synthetic sample PDFs safely with strict non-executable headers."""
    if asset_key not in DEMO_FIXTURES:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            code="NOT_FOUND",
            message=f"Demo asset '{asset_key}' not found.",
        )

    fixture, content_bytes = load_fixture_bytes(asset_key)
    return Response(
        content=content_bytes,
        media_type=fixture.mime_type,
        headers={
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": "default-src 'none'; sandbox",
            "Content-Disposition": f'inline; filename="{fixture.filename}"',
        },
    )
