import logging
from datetime import date
from decimal import Decimal
from types import SimpleNamespace

import httpx
import pytest
from google.genai.errors import APIError

from app.core.config import Settings
from app.core.errors import AppError
from app.demo.fixtures import resolve_samples_dir
from app.schemas.extraction import GeminiWireInvoiceSchema, GeminiWireLineItem
from app.services.demo_extractor import DemoExtractionProvider
from app.services.file_validation import validate_upload_bytes
from app.services.gemini_extractor import SYSTEM_INSTRUCTION, GeminiExtractionProvider


def _sample_upload():
    pdf_bytes = (resolve_samples_dir() / "northstar_clean.pdf").read_bytes()
    return validate_upload_bytes(
        pdf_bytes,
        filename="northstar_clean.pdf",
        declared_content_type="application/pdf",
    )


def test_default_model_and_environment_override(monkeypatch) -> None:
    monkeypatch.delenv("GEMINI_MODEL", raising=False)
    assert Settings(_env_file=None).GEMINI_MODEL == "gemini-3.5-flash-lite"
    monkeypatch.setenv("GEMINI_MODEL", "configured-model-id")
    assert Settings(_env_file=None).GEMINI_MODEL == "configured-model-id"


class _StubModels:
    def __init__(self, behavior):
        self._behavior = behavior
        self.calls: list[dict] = []

    def generate_content(self, **kwargs):
        self.calls.append(kwargs)
        return self._behavior(**kwargs)


class _StubClient:
    def __init__(self, behavior):
        self.models = _StubModels(behavior)


def test_gemini_provider_validates_response_and_preserves_nulls(caplog) -> None:
    secret_key = "AIzaSyMockedSuperSecretKey999"
    settings = Settings(
        GEMINI_API_KEY=secret_key,
        GEMINI_MODEL="gemini-2.5-flash",
        GEMINI_MAX_RETRIES=0,
    )

    wire_response = GeminiWireInvoiceSchema(
        vendor_name="Cascade Office Supply GmbH",
        vendor_tax_id=None,
        vendor_email="N/A",
        vendor_address="Musterstrasse 18",
        invoice_number="INV-EU-2026-219",
        invoice_date="2026-11-29",
        due_date=None,
        currency="eur",
        po_number=None,
        payment_terms=None,
        subtotal_amount=850.0,
        tax_amount=161.5,
        discount_amount=None,
        total_amount=1011.5,
        ai_confidence=0.955,
        line_items=[
            GeminiWireLineItem(
                description="Ergonomic Monitor Arms",
                quantity=5.0,
                unit_price=110.0,
                tax_amount=None,
                line_total=550.0,
            )
        ],
    )

    stub_client = _StubClient(lambda **_: SimpleNamespace(parsed=wire_response, text=None))
    provider = GeminiExtractionProvider(settings, client=stub_client)

    with caplog.at_level(logging.INFO):
        result = provider.extract(_sample_upload())

    assert result.provider_name == "gemini"
    assert result.model == "gemini-2.5-flash"
    assert result.extracted.vendor_name == "Cascade Office Supply GmbH"
    assert result.extracted.vendor_tax_id is None
    assert result.extracted.vendor_email is None  # "N/A" normalized to null
    assert result.extracted.due_date is None
    assert result.extracted.discount_amount is None  # never invented as 0.00
    assert result.extracted.currency == "EUR"
    assert result.extracted.invoice_date == date(2026, 11, 29)
    assert result.extracted.total_amount == Decimal("1011.50")
    assert result.extracted.line_items[0].unit_price == Decimal("110.0000")

    # Verify prompt injection defense & structured JSON schema passed to SDK
    call = stub_client.models.calls[0]
    assert call["config"].response_mime_type == "application/json"
    assert call["config"].response_schema is GeminiWireInvoiceSchema
    assert "untrusted passive data" in SYSTEM_INSTRUCTION.lower()
    assert "must return null" in SYSTEM_INSTRUCTION.lower()

    # Never log document text/vendor content or API key
    combined_logs = " ".join(rec.getMessage() for rec in caplog.records)
    assert secret_key not in combined_logs
    assert "Cascade Office Supply" not in combined_logs
    assert "Musterstrasse" not in combined_logs


def test_gemini_provider_handles_invalid_json_and_bad_domain_values() -> None:
    settings = Settings(GEMINI_API_KEY="mock-key", GEMINI_MAX_RETRIES=0)

    bad_json_client = _StubClient(lambda **_: SimpleNamespace(parsed=None, text="{broken json"))
    with pytest.raises(AppError) as err_json:
        GeminiExtractionProvider(settings, client=bad_json_client).extract(_sample_upload())
    assert err_json.value.status_code == 422
    assert err_json.value.code == "EXTRACTION_INVALID_RESPONSE"

    bad_fields = GeminiWireInvoiceSchema(
        currency="INVALID_CURRENCY",
        invoice_date="not-a-date",
    )
    bad_domain_client = _StubClient(lambda **_: SimpleNamespace(parsed=bad_fields, text=None))
    with pytest.raises(AppError) as err_domain:
        GeminiExtractionProvider(settings, client=bad_domain_client).extract(_sample_upload())
    assert err_domain.value.status_code == 422
    assert err_domain.value.code == "EXTRACTION_INVALID_RESPONSE"


def test_gemini_provider_handles_timeout_rate_limit_and_missing_key() -> None:
    no_key_settings = Settings(GEMINI_API_KEY="")
    with pytest.raises(AppError) as err_key:
        GeminiExtractionProvider(no_key_settings).extract(_sample_upload())
    assert err_key.value.status_code == 503
    assert err_key.value.code == "AI_NOT_CONFIGURED"

    settings = Settings(GEMINI_API_KEY="mock-key", GEMINI_MAX_RETRIES=1)

    def raise_timeout(**_):
        raise httpx.ReadTimeout("timed out")

    timeout_client = _StubClient(raise_timeout)
    with pytest.raises(AppError) as err_to:
        GeminiExtractionProvider(settings, client=timeout_client).extract(_sample_upload())
    assert err_to.value.status_code == 504
    assert err_to.value.code == "EXTRACTION_TIMEOUT"
    assert len(timeout_client.models.calls) == 2

    def raise_rate_limit(**_):
        raise APIError(429, {"error": {"status": "RESOURCE_EXHAUSTED"}}, None)

    rate_client = _StubClient(raise_rate_limit)
    with pytest.raises(AppError) as err_rate:
        GeminiExtractionProvider(settings, client=rate_client).extract(_sample_upload())
    assert err_rate.value.status_code == 429
    assert err_rate.value.code == "RATE_LIMITED"


def test_demo_provider_returns_synthetic_fixtures_and_rejects_unknown() -> None:
    provider = DemoExtractionProvider()
    output, validated = provider.extract("cascade-supply-eur")

    assert output.provider_name == "demo"
    assert output.model == "demo-fixture-v1"
    assert output.raw_payload["live_ai_executed"] is False
    assert output.extracted.currency == "EUR"
    assert output.extracted.due_date is None
    assert output.extracted.discount_amount is None
    assert validated.mime_type == "application/pdf"

    with pytest.raises(AppError) as err_unknown:
        provider.extract("does-not-exist")
    assert err_unknown.value.status_code == 404
