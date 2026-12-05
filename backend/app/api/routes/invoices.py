from typing import Annotated

from fastapi import APIRouter, Depends, File, Request, UploadFile, status
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.orm import Session

from app.api.deps import AuthContext, get_gemini_provider, require_live_extraction_access
from app.core.config import Settings, get_settings
from app.core.rate_limit import get_client_ip, rate_limiter
from app.db.session import get_db
from app.schemas.extraction import ExtractionMetadataResponse, ExtractionResponse
from app.services.extraction_persistence import persist_extracted_invoice
from app.services.extraction_provider import ExtractionProvider
from app.services.file_validation import read_upload_bytes, validate_upload_bytes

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
    and persist extracted metadata without storing original uploaded file bytes.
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
