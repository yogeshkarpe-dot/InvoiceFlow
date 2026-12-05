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
from app.services.demo_extractor import DemoExtractionProvider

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
    """Return documented synthetic extraction results without calling live Gemini API."""
    rate_limiter.check(
        scope="demo_extract",
        key=get_client_ip(request),
        limit=20,
        window_seconds=60,
    )
    output, validated_file = provider.extract(payload.sample_key)
    return ExtractionResponse(
        invoice_id=uuid.uuid4(),
        is_demo=True,
        status="needs_review",
        source_type="demo_sample",
        demo_asset_key=output.demo_asset_key,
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
