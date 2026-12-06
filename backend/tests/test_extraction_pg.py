import io
import uuid
from datetime import date
from decimal import Decimal
from typing import Any

import pytest
from fastapi.testclient import TestClient
from pypdf import PdfWriter
from sqlalchemy import select

from app.api.deps import get_gemini_provider
from app.core.config import Settings, get_settings
from app.core.rate_limit import rate_limiter
from app.db.session import SessionLocal, get_db
from app.demo.fixtures import resolve_samples_dir
from app.main import create_app
from app.models import AuditEvent, Invoice, InvoiceDocument, User
from app.schemas.extraction import ExtractedInvoiceData, ExtractedLineItem
from app.services.extraction_provider import ExtractionProvider, ProviderExtractionOutput

_TEST_AUTH_SECRET = "pg-extraction-secret-0123456789abcdef0123456789"


class _StubGeminiExtractor(ExtractionProvider):
    provider_name = "gemini"

    def __init__(self) -> None:
        self.payload: ExtractedInvoiceData | None = None

    def extract(self, target: Any) -> ProviderExtractionOutput:
        assert self.payload is not None
        return ProviderExtractionOutput(
            provider_name="gemini",
            model="gemini-2.5-flash",
            prompt_version="v1",
            extracted=self.payload,
            raw_payload=self.payload.model_dump(mode="json"),
        )


def _make_blank_pdf(pages: int, *, password: str | None = None) -> bytes:
    writer = PdfWriter()
    for _ in range(pages):
        writer.add_blank_page(width=612, height=792)
    if password:
        writer.encrypt(password)
    buf = io.BytesIO()
    writer.write(buf)
    return buf.getvalue()


@pytest.fixture()
def pg_upload_harness():
    rate_limiter.reset()
    provider = _StubGeminiExtractor()
    settings = Settings(
        APP_ENV="test",
        AUTH_SECRET=_TEST_AUTH_SECRET,
        JWT_ISSUER="invoiceflow-api",
        JWT_AUDIENCE="invoiceflow-spa",
        ACCESS_TOKEN_TTL_SECONDS=900,
        REFRESH_TOKEN_TTL_SECONDS=604800,
        CORS_ORIGINS="https://app.invoiceflow.test,http://localhost:5173",
        TRUSTED_ORIGINS="https://app.invoiceflow.test,http://localhost:5173",
        ALLOW_LOCAL_DEV_UNAUTHENTICATED_EXTRACTION=False,
    )

    app = create_app()
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[get_gemini_provider] = lambda: provider

    def _pg_db_dep():
        db = SessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _pg_db_dep
    created_user_ids: list[uuid.UUID] = []

    def _new_client() -> TestClient:
        return TestClient(app, raise_server_exceptions=False)

    def _register_user(client: TestClient, *, label: str) -> dict[str, Any]:
        suffix = uuid.uuid4().hex[:8]
        email = f"{label}-{suffix}@upload.example"
        resp = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": f"Uploader {label.upper()} {suffix}",
                "email": email,
                "password": "StrongPass2026!",
            },
        )
        assert resp.status_code == 201, resp.text
        data = resp.json()
        created_user_ids.append(uuid.UUID(data["user"]["id"]))
        return {
            "user_id": uuid.UUID(data["user"]["id"]),
            "headers": {"Authorization": f"Bearer {data['access_token']}"},
        }

    try:
        yield app, _new_client, _register_user, provider
    finally:
        rate_limiter.reset()
        with SessionLocal() as cleanup_db:
            for uid in reversed(created_user_ids):
                user = cleanup_db.get(User, uid)
                if user is not None:
                    cleanup_db.delete(user)
            cleanup_db.commit()


def test_pg_upload_validation_mismatch_duplicate_conflict_and_boundaries(
    pg_upload_harness,
) -> None:
    app, new_client, register_user, provider = pg_upload_harness
    client_a = new_client()
    client_b = new_client()

    user_a = register_user(client_a, label="up_a")
    user_b = register_user(client_b, label="up_b")

    sample_pdf = (resolve_samples_dir() / "northstar_clean.pdf").read_bytes()

    # 1. Unauthenticated /upload strictly returns 401
    unauth = new_client().post(
        "/api/v1/invoices/upload",
        files={"file": ("northstar.pdf", sample_pdf, "application/pdf")},
    )
    assert unauth.status_code == 401

    # 2. Server boundary rejections: 415 spoofed magic, 413 oversized, 422 encrypted, 422 >5 pages
    r415 = client_a.post(
        "/api/v1/invoices/upload",
        headers=user_a["headers"],
        files={"file": ("evil.pdf", b"MZ\x90\x00not-a-pdf", "application/pdf")},
    )
    assert r415.status_code == 415
    assert r415.json()["error"]["code"] == "UNSUPPORTED_MEDIA_TYPE"

    oversized = b"%PDF-1.4\n" + b"0" * (5_242_881 - len(b"%PDF-1.4\n"))
    r413 = client_a.post(
        "/api/v1/invoices/upload",
        headers=user_a["headers"],
        files={"file": ("huge.pdf", oversized, "application/pdf")},
    )
    assert r413.status_code == 413
    assert r413.json()["error"]["code"] == "PAYLOAD_TOO_LARGE"

    r_enc = client_a.post(
        "/api/v1/invoices/upload",
        headers=user_a["headers"],
        files={"file": ("locked.pdf", _make_blank_pdf(1, password="secret"), "application/pdf")},
    )
    assert r_enc.status_code == 422
    assert r_enc.json()["error"]["code"] == "PDF_ENCRYPTED"

    r_pages = client_a.post(
        "/api/v1/invoices/upload",
        headers=user_a["headers"],
        files={"file": ("six.pdf", _make_blank_pdf(6), "application/pdf")},
    )
    assert r_pages.status_code == 422
    assert r_pages.json()["error"]["code"] == "PDF_PAGE_LIMIT_EXCEEDED"

    # 3. Valid PDF with deliberate TOTAL_MISMATCH + null optional fields
    # Must persist cleanly in Postgres without binary storage
    inv_num = f"INV-PG-{uuid.uuid4().hex[:6].upper()}"
    provider.payload = ExtractedInvoiceData(
        vendor_name="Apex Freight Logistics Inc.",
        vendor_tax_id=None,
        invoice_number=inv_num,
        invoice_date=date(2026, 12, 1),
        due_date=None,
        currency="USD",
        subtotal_amount=Decimal("1200.00"),
        tax_amount=Decimal("100.00"),
        discount_amount=Decimal("0.00"),
        total_amount=Decimal("1390.00"),  # Deterministic math expected 1300.00 (+90.00 error)
        ai_confidence=Decimal("0.910"),
        line_items=[
            ExtractedLineItem(
                line_order=1,
                description="Freight Linehaul",
                quantity=Decimal("1.0000"),
                unit_price=Decimal("1200.0000"),
                tax_amount=Decimal("100.00"),
                line_total=Decimal("1200.00"),
            )
        ],
    )
    up_ok = client_a.post(
        "/api/v1/invoices/upload",
        headers=user_a["headers"],
        files={"file": ("apex.pdf", sample_pdf, "application/pdf")},
    )
    assert up_ok.status_code == 201, up_ok.text
    body = up_ok.json()
    assert body["is_demo"] is False
    assert body["status"] == "needs_review"
    assert body["validation_status"] == "failed"
    assert any(issue["code"] == "TOTAL_MISMATCH" for issue in body["validation_issues"])
    assert body["metadata"]["persisted_original_file"] is False
    assert body["extracted_data"]["due_date"] is None

    inv_uuid = uuid.UUID(body["invoice_id"])
    with SessionLocal() as db:
        stored_inv = db.get(Invoice, inv_uuid)
        assert stored_inv is not None
        assert stored_inv.user_id == user_a["user_id"]
        assert stored_inv.due_date is None
        doc_row = db.scalar(select(InvoiceDocument).where(InvoiceDocument.invoice_id == inv_uuid))
        assert doc_row is None  # Zero binary persistence in MVP
        events = db.scalars(
            select(AuditEvent).where(AuditEvent.invoice_id == inv_uuid)
        ).all()
        assert len(events) >= 1

    # 4. Repeating same vendor + invoice_number in User A's workspace hits 409 CONFLICT
    up_dup = client_a.post(
        "/api/v1/invoices/upload",
        headers=user_a["headers"],
        files={"file": ("apex-again.pdf", sample_pdf, "application/pdf")},
    )
    assert up_dup.status_code == 409
    assert up_dup.json()["error"]["code"] == "CONFLICT"

    # 5. User B cannot view User A's uploaded invoice or document metadata (strict 404)
    assert (
        client_b.get(f"/api/v1/invoices/{inv_uuid}", headers=user_b["headers"]).status_code
        == 404
    )
    assert (
        client_b.get(
            f"/api/v1/invoices/{inv_uuid}/document", headers=user_b["headers"]
        ).status_code
        == 404
    )

    # 6. Without overridden Gemini provider & empty GEMINI_API_KEY -> 503 AI_NOT_CONFIGURED
    app.dependency_overrides.pop(get_gemini_provider, None)
    unconfigured_settings = Settings(
        APP_ENV="test",
        AUTH_SECRET=_TEST_AUTH_SECRET,
        GEMINI_API_KEY="",
    )
    app.dependency_overrides[get_settings] = lambda: unconfigured_settings
    r503 = client_a.post(
        "/api/v1/invoices/upload",
        headers=user_a["headers"],
        files={"file": ("unconfigured.pdf", sample_pdf, "application/pdf")},
    )
    assert r503.status_code == 503
    assert r503.json()["error"]["code"] == "AI_NOT_CONFIGURED"
