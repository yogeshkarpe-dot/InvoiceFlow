"""Run live Google Gemini extraction checks against synthetic PDFs when GEMINI_API_KEY is set."""

import sys

from app.core.config import get_settings
from app.demo.fixtures import resolve_samples_dir
from app.services.file_validation import validate_upload_bytes
from app.services.gemini_extractor import GeminiExtractionProvider

LIVE_SAMPLE_FILES = (
    "northstar_clean.pdf",
    "cascade_supply_eur.pdf",
    "metro_electrical_multipage.pdf",
)


def main() -> int:
    settings = get_settings()
    if not settings.GEMINI_API_KEY.strip():
        print("GEMINI_API_KEY is not configured; skipping live Gemini API extraction checks.")
        return 2

    samples_dir = resolve_samples_dir()
    provider = GeminiExtractionProvider(settings)

    for filename in LIVE_SAMPLE_FILES:
        pdf_path = samples_dir / filename
        validated = validate_upload_bytes(
            pdf_path.read_bytes(),
            filename=filename,
            declared_content_type="application/pdf",
            max_bytes=settings.MAX_UPLOAD_BYTES,
            max_pdf_pages=settings.MAX_PDF_PAGES,
        )
        result = provider.extract(validated)
        print(
            f"[OK] {filename}: model={result.model}, vendor={result.extracted.vendor_name}, "
            f"invoice_number={result.extracted.invoice_number}, "
            f"currency={result.extracted.currency}, total={result.extracted.total_amount}, "
            f"lines={len(result.extracted.line_items)}"
        )
    return 0


if __name__ == "__main__":
    sys.exit(main())
