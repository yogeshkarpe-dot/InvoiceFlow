"""Test-only SDK transport. Never imported by the production application."""

import json
from pathlib import Path
from types import SimpleNamespace

from google.genai.errors import APIError

from app.core.config import get_settings
from app.demo.assets import build_synthetic_pdf_bytes, build_synthetic_png_bytes
from app.demo.fixtures import DEMO_FIXTURES
from app.services.extraction_provider import ExtractionProvider
from app.services.gemini_extractor import GeminiExtractionProvider

FIXTURES = Path(__file__).parent / "fixtures" / "integration"


def generate_documents(destination: Path) -> None:
    destination.mkdir(parents=True, exist_ok=True)
    for name in ("mismatch", "missing"):
        payload = fixture_payload(name)
        lines = ["SYNTHETIC TEST INVOICE - NO CUSTOMER DATA"]
        lines.extend(f"{key}: {value}" for key, value in payload.items() if key != "line_items")
        for line in payload["line_items"]:
            lines.append(" | ".join(f"{key}: {value}" for key, value in line.items()))
        (destination / f"{name}.pdf").write_bytes(build_synthetic_pdf_bytes([lines]))
    (destination / "image.png").write_bytes(build_synthetic_png_bytes([
        "SYNTHETIC INVOICE", "APEX FREIGHT LOGISTICS", "TEST FIXTURE ONLY",
    ]))
    (destination / "corrupt.pdf").write_bytes(b"%PDF-1.4\ncorrupt synthetic document")
    (destination / "unsupported.txt").write_text("Synthetic unsupported document", encoding="utf-8")


def fixture_payload(name: str) -> dict:
    custom = FIXTURES / f"{name}.json"
    if custom.is_file():
        return json.loads(custom.read_text(encoding="utf-8"))
    keys = {
        "valid": "northstar-clean",
        "image": "apex-missing-tax",
        "eur": "cascade-supply-eur",
        "multipage": "metro-multipage",
    }
    return DEMO_FIXTURES[keys[name]].extracted_data.model_dump(mode="json")


class FixtureGeminiProvider(ExtractionProvider):
    provider_name = "gemini"

    def extract(self, target):
        name = Path(target.original_filename).stem

        def generate_content(**kwargs):
            assert kwargs["config"].response_mime_type == "application/json"
            assert kwargs["config"].response_schema is not None
            if name == "timeout":
                raise TimeoutError("Synthetic provider timeout")
            if name == "quota":
                raise APIError(429, {"error": {"message": "Synthetic quota exhaustion"}})
            response = "{broken" if name == "malformed" else json.dumps(fixture_payload(name))
            return SimpleNamespace(parsed=None, text=response)

        sdk = SimpleNamespace(models=SimpleNamespace(generate_content=generate_content))
        settings = get_settings().model_copy(update={"GEMINI_MAX_RETRIES": 0})
        return GeminiExtractionProvider(settings, client=sdk).extract(target)
