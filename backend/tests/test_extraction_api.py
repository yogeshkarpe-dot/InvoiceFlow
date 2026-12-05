import uuid
from datetime import date
from decimal import Decimal
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.deps import get_gemini_provider
from app.core.config import Settings, get_settings
from app.core.rate_limit import rate_limiter
from app.db.base import Base
from app.db.session import get_db
from app.demo.fixtures import resolve_samples_dir
from app.main import create_app
from app.schemas.extraction import ExtractedInvoiceData, ExtractedLineItem
from app.services.extraction_provider import ExtractionProvider, ProviderExtractionOutput


@compiles(PG_UUID, "sqlite")
def _compile_pg_uuid_sqlite(type_, compiler, **kw):  # pragma: no cover - test shim
    return "CHAR(36)"


@compiles(JSONB, "sqlite")
def _compile_jsonb_sqlite(type_, compiler, **kw):  # pragma: no cover - test shim
    return "JSON"


class _MockGeminiProvider(ExtractionProvider):
    provider_name = "gemini"

    def extract(self, target) -> ProviderExtractionOutput:
        return ProviderExtractionOutput(
            provider_name="gemini",
            model="gemini-2.5-flash",
            prompt_version="v1",
            extracted=ExtractedInvoiceData(
                vendor_name="Northstar Cloud Hosting LLC",
                invoice_number="INV-2026-1042",
                invoice_date=date(2026, 11, 15),
                due_date=date(2026, 12, 15),
                currency="USD",
                subtotal_amount=Decimal("1400.00"),
                tax_amount=Decimal("140.00"),
                discount_amount=None,
                total_amount=Decimal("1540.00"),
                ai_confidence=Decimal("0.980"),
                line_items=[
                    ExtractedLineItem(
                        line_order=1,
                        description="Managed Kubernetes Cluster",
                        quantity=Decimal("1.0000"),
                        unit_price=Decimal("1400.0000"),
                        line_total=Decimal("1400.00"),
                    )
                ],
            ),
            raw_payload={"mocked": True},
        )


@pytest.fixture(autouse=True)
def _reset_rate_limiter() -> None:
    rate_limiter.reset()


def _create_sqlite_session():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    @event.listens_for(engine, "connect")
    def _enable_sqlite_fks(dbapi_connection, _):
        dbapi_connection.create_function(
            "char_length",
            1,
            lambda val: len(val) if val is not None else None,
        )
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    saved_defaults = []
    for table in Base.metadata.tables.values():
        for col in table.columns:
            if col.server_default is not None:
                default_sql = str(getattr(col.server_default, "arg", ""))
                if "gen_random_uuid" in default_sql or "::jsonb" in default_sql:
                    saved_defaults.append((col, col.server_default))
                    col.server_default = None
    try:
        Base.metadata.create_all(bind=engine)
    finally:
        for col, srv_def in saved_defaults:
            col.server_default = srv_def

    session_factory = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    return session_factory(), engine


def _build_test_client(settings: Settings, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    db, _engine = _create_sqlite_session()
    app = create_app()
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[get_gemini_provider] = lambda: _MockGeminiProvider()
    app.dependency_overrides[get_db] = lambda: db

    captured_calls: list[dict] = []

    def fake_persist(db, *, upload, extraction, user_id, actor_type, actor_label):
        captured_calls.append(
            {
                "upload": upload,
                "extraction": extraction,
                "user_id": user_id,
                "actor_type": actor_type,
                "actor_label": actor_label,
            }
        )
        return SimpleNamespace(
            id=uuid.uuid4(),
            status="needs_review",
            source_type="upload",
            validation_status="passed",
            validation_issues_json=[],
            duplicate_status="none",
            duplicate_details_json=[],
        )

    monkeypatch.setattr("app.api.routes.invoices.persist_extracted_invoice", fake_persist)
    client = TestClient(app, raise_server_exceptions=False)
    client.captured_persist_calls = captured_calls  # type: ignore[attr-defined]
    return client


def test_public_cannot_trigger_live_gemini_extraction(monkeypatch: pytest.MonkeyPatch) -> None:
    prod_settings = Settings(
        APP_ENV="production",
        AUTH_SECRET="0123456789abcdef0123456789abcdef0123456789abcdef",
        ALLOW_LOCAL_DEV_UNAUTHENTICATED_EXTRACTION=True,  # ignored outside development!
    )
    client = _build_test_client(prod_settings, monkeypatch)
    pdf_bytes = (resolve_samples_dir() / "northstar_clean.pdf").read_bytes()

    resp = client.post(
        "/api/v1/invoices/upload",
        files={"file": ("northstar_clean.pdf", pdf_bytes, "application/pdf")},
    )
    assert resp.status_code == 401
    assert resp.json()["error"]["code"] == "AUTH_REQUIRED"


def test_user_register_login_and_protected_upload_extraction(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    settings = Settings(
        APP_ENV="production",
        AUTH_SECRET="0123456789abcdef0123456789abcdef0123456789abcdef",
        TRUSTED_FRONTEND_BASE_URL="https://invoiceflow.pages.dev",
    )
    client = _build_test_client(settings, monkeypatch)

    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Alex Rivera",
            "email": "Alex.Rivera@Example.com",
            "password": "StrongPassword2026!",
        },
    )
    assert reg.status_code == 201
    assert "refresh_token" not in reg.json()
    assert settings.REFRESH_COOKIE_NAME in reg.cookies

    bad_login = client.post(
        "/api/v1/auth/login",
        json={"email": "alex.rivera@example.com", "password": "wrong-password1"},
    )
    assert bad_login.status_code == 401

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "alex.rivera@example.com", "password": "StrongPassword2026!"},
    )
    assert login.status_code == 200
    assert "refresh_token" not in login.json()
    token = login.json()["access_token"]

    session_resp = client.get(
        "/api/v1/auth/session",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert session_resp.status_code == 200
    assert session_resp.json()["authenticated"] is True
    assert session_resp.json()["mode"] == "user"
    assert session_resp.json()["user"]["email"] == "alex.rivera@example.com"

    pdf_bytes = (resolve_samples_dir() / "northstar_clean.pdf").read_bytes()
    upload_resp = client.post(
        "/api/v1/invoices/upload",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": ("northstar_clean.pdf", pdf_bytes, "application/pdf")},
    )
    assert upload_resp.status_code == 201
    body = upload_resp.json()
    assert body["is_demo"] is False
    assert body["status"] == "needs_review"
    assert body["metadata"]["provider"] == "gemini"
    assert body["metadata"]["persisted_original_file"] is False
    assert body["extracted_data"]["discount_amount"] is None
    assert body["extracted_data"]["total_amount"] == "1540.00"
    assert len(client.captured_persist_calls) == 1  # type: ignore[attr-defined]


def test_local_dev_unauthenticated_extraction_when_explicitly_enabled(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    dev_settings = Settings(
        APP_ENV="development",
        ALLOW_LOCAL_DEV_UNAUTHENTICATED_EXTRACTION=True,
    )
    client = _build_test_client(dev_settings, monkeypatch)
    pdf_bytes = (resolve_samples_dir() / "northstar_clean.pdf").read_bytes()

    resp = client.post(
        "/api/v1/invoices/upload",
        files={"file": ("northstar_clean.pdf", pdf_bytes, "application/pdf")},
    )
    assert resp.status_code == 201
    assert resp.json()["metadata"]["provider"] == "gemini"
    assert client.captured_persist_calls[0]["user_id"] is not None  # type: ignore[attr-defined]


def test_demo_sample_endpoints_and_headers(monkeypatch: pytest.MonkeyPatch) -> None:
    client = _build_test_client(Settings(APP_ENV="production"), monkeypatch)

    list_resp = client.get("/api/v1/demo/samples")
    assert list_resp.status_code == 200
    keys = {item["sample_key"] for item in list_resp.json()["items"]}
    assert {"northstar-clean", "cascade-supply-eur", "metro-multipage", "apex-missing-tax"} <= keys

    extract_resp = client.post(
        "/api/v1/demo/extract-sample",
        json={"sample_key": "cascade-supply-eur"},
    )
    assert extract_resp.status_code == 200
    payload = extract_resp.json()
    assert payload["is_demo"] is True
    assert payload["metadata"]["provider"] == "demo"
    assert payload["metadata"]["persisted_original_file"] is False
    assert payload["extracted_data"]["currency"] == "EUR"
    assert payload["extracted_data"]["due_date"] is None

    asset_resp = client.get("/api/v1/demo/assets/cascade-supply-eur")
    assert asset_resp.status_code == 200
    assert asset_resp.headers["x-content-type-options"] == "nosniff"
    assert "sandbox" in asset_resp.headers["content-security-policy"]
    assert asset_resp.content.startswith(b"%PDF-")


def test_rate_limiting_enforced_on_login_and_upload(monkeypatch: pytest.MonkeyPatch) -> None:
    settings = Settings(
        APP_ENV="development",
        ALLOW_LOCAL_DEV_UNAUTHENTICATED_EXTRACTION=True,
    )
    client = _build_test_client(settings, monkeypatch)

    for _ in range(5):
        resp = client.post(
            "/api/v1/auth/login",
            json={"email": "rate@example.com", "password": "wrongpassword1"},
        )
        assert resp.status_code == 401
    sixth_login = client.post(
        "/api/v1/auth/login",
        json={"email": "rate@example.com", "password": "wrongpassword1"},
    )
    assert sixth_login.status_code == 429
    assert sixth_login.json()["error"]["code"] == "RATE_LIMITED"
