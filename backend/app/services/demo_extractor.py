from fastapi import status

from app.core.errors import AppError
from app.demo.fixtures import DEMO_FIXTURES, fixture_raw_payload, load_fixture_bytes
from app.services.extraction_provider import ExtractionProvider, ProviderExtractionOutput
from app.services.file_validation import ValidatedUpload, validate_upload_bytes


class DemoExtractionProvider(ExtractionProvider):
    """Deterministic fixture-backed extractor for Public Demo Mode.

    Never executes live AI calls and never claims to invoke Google Gemini.
    """

    provider_name = "demo"
    model = "demo-fixture-v1"
    prompt_version = "fixture-v1"

    def extract(
        self, target: ValidatedUpload | str
    ) -> tuple[ProviderExtractionOutput, ValidatedUpload]:
        if not isinstance(target, str):
            raise TypeError("DemoExtractionProvider expects a documented sample_key string.")

        if target not in DEMO_FIXTURES:
            raise AppError(
                status_code=status.HTTP_404_NOT_FOUND,
                code="NOT_FOUND",
                message=f"Unknown synthetic sample key '{target}'.",
                details={"available_samples": sorted(DEMO_FIXTURES.keys())},
            )

        fixture, pdf_bytes = load_fixture_bytes(target)
        validated_file = validate_upload_bytes(
            pdf_bytes,
            filename=fixture.filename,
            declared_content_type=fixture.mime_type,
        )
        output = ProviderExtractionOutput(
            provider_name=self.provider_name,
            model=self.model,
            prompt_version=self.prompt_version,
            extracted=fixture.extracted_data,
            raw_payload=fixture_raw_payload(fixture),
            demo_asset_key=fixture.sample_key,
        )
        return output, validated_file
