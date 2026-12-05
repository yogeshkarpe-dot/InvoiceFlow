import concurrent.futures
import io
import logging
import uuid
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import httpx
import jwt
import pytest
import yaml
from fastapi.testclient import TestClient
from pypdf import PdfWriter
from sqlalchemy import func, select

from app.api.deps import get_gemini_provider
from app.core.config import Settings, get_settings
from app.core.rate_limit import rate_limiter
from app.core.security import hash_token
from app.db.session import SessionLocal, get_db
from app.demo.fixtures import resolve_samples_dir
from app.demo.seed import seed_demo_data
from app.main import create_app
from app.models import AuditEvent, Invoice, PasswordResetToken, RefreshToken, User, Vendor
from app.schemas.extraction import ExtractedInvoiceData, ExtractedLineItem
from app.services.csv_export import sanitize_csv_cell
from app.services.extraction_provider import ExtractionProvider, ProviderExtractionOutput
from app.services.gemini_extractor import GeminiExtractionProvider
from app.services.password_reset_notifier import dev_password_reset_outbox

_TEST_SECRET = "step64-pg-verification-secret-0123456789abcdef0123456789"


class _DynamicGeminiProvider(ExtractionProvider):
    provider_name = "gemini"

    def __init__(self) -> None:
        self.handler: Any = None

    def extract(self, target: Any) -> ProviderExtractionOutput:
        assert self.handler is not None
        return self.handler(target)


def _make_clean_output(
    *,
    vendor_name: str = "Horizon Meridian Logistics",
    invoice_number: str = "INV-HML-100",
    invoice_date: date = date(2026, 11, 20),
    due_date: date | None = date(2026, 12, 20),
    currency: str | None = "USD",
    subtotal_amount: Decimal = Decimal("500.00"),
    tax_amount: Decimal | None = Decimal("50.00"),
    discount_amount: Decimal | None = Decimal("0.00"),
    total_amount: Decimal = Decimal("550.00"),
    description: str = "Freight Forwarding Lot A",
    po_number: str | None = "PO-881",
) -> ProviderExtractionOutput:
    extracted = ExtractedInvoiceData(
        vendor_name=vendor_name,
        vendor_tax_id="94-5551200",
        vendor_email="ap@horizon.example",
        invoice_number=invoice_number,
        invoice_date=invoice_date,
        due_date=due_date,
        currency=currency,
        po_number=po_number,
        subtotal_amount=subtotal_amount,
        tax_amount=tax_amount,
        discount_amount=discount_amount,
        total_amount=total_amount,
        ai_confidence=Decimal("0.965"),
        line_items=[
            ExtractedLineItem(
                line_order=1,
                description=description,
                quantity=Decimal("2.0000"),
                unit_price=(subtotal_amount / Decimal("2")).quantize(Decimal("0.0001")),
                line_total=subtotal_amount,
            )
        ],
    )
    return ProviderExtractionOutput(
        provider_name="gemini",
        model="gemini-2.5-flash",
        prompt_version="v1",
        extracted=extracted,
        raw_payload=extracted.model_dump(mode="json"),
    )


def _build_pdf_bytes(marker: str, *, page_count: int = 1) -> bytes:
    writer = PdfWriter()
    for _ in range(page_count):
        writer.add_blank_page(width=200, height=200)
    writer.add_metadata({"/Title": marker})
    buf = io.BytesIO()
    writer.write(buf)
    return buf.getvalue()


@pytest.fixture()
def pg_security_env():
    """Provision real PostgreSQL app test harness with automatic user & rate-limit cleanup."""
    rate_limiter.reset()
    dev_password_reset_outbox.clear()
    provider = _DynamicGeminiProvider()
    settings = Settings(
        APP_ENV="test",
        AUTH_SECRET=_TEST_SECRET,
        JWT_ISSUER="invoiceflow-api",
        JWT_AUDIENCE="invoiceflow-spa",
        CORS_ORIGINS="https://app.invoiceflow.test,http://localhost:5173",
        TRUSTED_ORIGINS="https://app.invoiceflow.test,http://localhost:5173",
        TRUSTED_FRONTEND_BASE_URL="https://app.invoiceflow.test",
        COOKIE_SAMESITE="lax",
        COOKIE_SECURE=False,
    )
    app = create_app()
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[get_gemini_provider] = lambda: provider

    def _pg_db():
        db = SessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _pg_db

    with SessionLocal() as db:
        seed_demo_data(db)

    created_user_ids: list[uuid.UUID] = []

    def _new_client() -> TestClient:
        return TestClient(app, raise_server_exceptions=False)

    def _register(client: TestClient, *, label: str) -> dict[str, Any]:
        suffix = uuid.uuid4().hex[:8]
        email = f"{label}-{suffix}@sec.example"
        password = f"StrongPass!{suffix}"
        resp = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": f"Sec {label.upper()} {suffix}",
                "email": email,
                "password": password,
            },
        )
        assert resp.status_code == 201, resp.text
        body = resp.json()
        uid = uuid.UUID(body["user"]["id"])
        created_user_ids.append(uid)
        return {
            "user_id": uid,
            "email": email,
            "password": password,
            "access_token": body["access_token"],
            "headers": {"Authorization": f"Bearer {body['access_token']}"},
        }

    try:
        yield _new_client, _register, settings, provider, app, created_user_ids
    finally:
        rate_limiter.reset()
        dev_password_reset_outbox.clear()
        with SessionLocal() as db:
            for uid in reversed(created_user_ids):
                row = db.get(User, uid)
                if row is not None:
                    db.delete(row)
            db.commit()


def test_pg_infrastructure_openapi_docs_and_ci_config(pg_security_env) -> None:
    new_client, _, _, _, _, _ = pg_security_env
    client = new_client()

    health = client.get("/api/v1/health")
    assert health.status_code == 200
    h_body = health.json()
    assert h_body["status"] == "ok"
    assert h_body["database"] == "ok"
    assert h_body["demo_seeded"] is True
    assert "timestamp" in h_body

    openapi = client.get("/openapi.json")
    assert openapi.status_code == 200
    spec = openapi.json()
    expected_paths = {
        "/api/v1/health",
        "/api/v1/auth/register",
        "/api/v1/auth/login",
        "/api/v1/auth/refresh",
        "/api/v1/auth/logout",
        "/api/v1/auth/session",
        "/api/v1/auth/profile",
        "/api/v1/auth/change-password",
        "/api/v1/auth/forgot-password",
        "/api/v1/auth/reset-password",
        "/api/v1/dashboard/summary",
        "/api/v1/invoices/upload",
        "/api/v1/invoices",
        "/api/v1/invoices/export.csv",
        "/api/v1/invoices/{invoice_id}",
        "/api/v1/invoices/{invoice_id}/document",
        "/api/v1/invoices/{invoice_id}/validate",
        "/api/v1/invoices/{invoice_id}/approve",
        "/api/v1/invoices/{invoice_id}/reject",
        "/api/v1/audit-events",
        "/api/v1/demo/samples",
        "/api/v1/demo/extract-sample",
        "/api/v1/demo/validate-sandbox",
        "/api/v1/demo/dashboard/summary",
        "/api/v1/demo/invoices",
        "/api/v1/demo/audit-events",
        "/api/v1/demo/assets/{asset_key}",
    }
    assert expected_paths <= set(spec["paths"].keys())
    assert _TEST_SECRET not in openapi.text

    docs_page = client.get("/docs")
    assert docs_page.status_code == 200
    assert "swagger" in docs_page.text.lower()

    ci_path = Path(__file__).resolve().parents[2] / ".github" / "workflows" / "ci.yml"
    assert ci_path.is_file()
    ci_yaml = yaml.safe_load(ci_path.read_text(encoding="utf-8"))
    assert "backend" in ci_yaml["jobs"]
    backend_cmds = "\n".join(
        step.get("run", "") for step in ci_yaml["jobs"]["backend"]["steps"] if "run" in step
    )
    for required_cmd in (
        "ruff check .",
        "alembic upgrade head",
        "python -m app.demo.seed",
        "pytest",
    ):
        assert required_cmd in backend_cmds


def test_pg_auth_cookies_csrf_rate_limits_and_zero_secret_logs(
    pg_security_env,
    caplog: pytest.LogCaptureFixture,
) -> None:
    new_client, register, settings, _, app, created_user_ids = pg_security_env
    caplog.set_level(logging.INFO)

    # 1. Production mode must enforce Secure cookies and reject default AUTH_SECRET
    bad_prod = Settings(APP_ENV="production", AUTH_SECRET="dev-only-secret-change-in-production")
    app.dependency_overrides[get_settings] = lambda: bad_prod
    bad_prod_client = new_client()
    assert (
        bad_prod_client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Prod Fail",
                "email": f"pf-{uuid.uuid4().hex[:6]}@sec.example",
                "password": "StrongPass2026!",
            },
        ).status_code
        == 503
    )

    prod_settings = Settings(
        APP_ENV="production",
        AUTH_SECRET=_TEST_SECRET,
        TRUSTED_FRONTEND_BASE_URL="https://app.invoiceflow.test",
        CORS_ORIGINS="https://app.invoiceflow.test",
    )
    app.dependency_overrides[get_settings] = lambda: prod_settings
    prod_client = new_client()
    prod_email = f"prod-{uuid.uuid4().hex[:8]}@sec.example"
    prod_pw = "ProdStrong2026!"
    prod_reg = prod_client.post(
        "/api/v1/auth/register",
        json={"full_name": "Prod User", "email": prod_email, "password": prod_pw},
    )
    assert prod_reg.status_code == 201
    created_user_ids.append(uuid.UUID(prod_reg.json()["user"]["id"]))
    assert "refresh_token" not in prod_reg.json()

    set_cookies = prod_reg.headers.get_list("set-cookie")
    refresh_hdr = [
        c for c in set_cookies if c.startswith(f"{prod_settings.REFRESH_COOKIE_NAME}=")
    ][0]
    csrf_hdr = [c for c in set_cookies if c.startswith(f"{prod_settings.CSRF_COOKIE_NAME}=")][0]
    assert "httponly" in refresh_hdr.lower()
    assert "secure" in refresh_hdr.lower()
    assert "samesite=lax" in refresh_hdr.lower()
    assert "path=/api/v1/auth" in refresh_hdr.lower()
    assert "httponly" not in csrf_hdr.lower()
    assert "secure" in csrf_hdr.lower()
    assert "samesite=lax" in csrf_hdr.lower()

    # Restore test settings for remaining checks
    app.dependency_overrides[get_settings] = lambda: settings
    rate_limiter.reset()

    client = new_client()
    # Registration field & password policy validation
    for bad_payload in (
        {"full_name": "A", "email": "ok@sec.example", "password": "StrongPass2026!"},
        {"full_name": "Valid Name", "email": "not-an-email", "password": "StrongPass2026!"},
        {"full_name": "Valid Name", "email": "weak1@sec.example", "password": "Short1!"},
        {"full_name": "Valid Name", "email": "weak2@sec.example", "password": "OnlyLettersHere"},
        {"full_name": "Valid Name", "email": "weak3@sec.example", "password": "1234567890"},
    ):
        assert client.post("/api/v1/auth/register", json=bad_payload).status_code == 422

    # Register & inspect invalid/expired JWT claims matrix
    user = register(client, label="jwt")
    now = datetime.now(UTC)
    expired_tok = jwt.encode(
        {
            "typ": "access",
            "iss": settings.JWT_ISSUER,
            "aud": settings.JWT_AUDIENCE,
            "sub": str(user["user_id"]),
            "tv": 1,
            "jti": str(uuid.uuid4()),
            "iat": int((now - timedelta(minutes=20)).timestamp()),
            "nbf": int((now - timedelta(minutes=20)).timestamp()),
            "exp": int((now - timedelta(minutes=5)).timestamp()),
        },
        _TEST_SECRET,
        algorithm="HS256",
    )
    wrong_aud_tok = jwt.encode(
        {
            "typ": "access",
            "iss": settings.JWT_ISSUER,
            "aud": "wrong-audience",
            "sub": str(user["user_id"]),
            "tv": 1,
            "jti": str(uuid.uuid4()),
            "iat": int(now.timestamp()),
            "nbf": int(now.timestamp()),
            "exp": int((now + timedelta(minutes=10)).timestamp()),
        },
        _TEST_SECRET,
        algorithm="HS256",
    )
    alg_none_tok = jwt.encode(
        {"typ": "access", "sub": str(user["user_id"]), "tv": 1},
        "",
        algorithm="none",
    )
    for bad_auth in (
        None,
        "Basic Zm9vOmJhcg==",
        "Bearer ",
        f"Bearer {expired_tok}",
        f"Bearer {wrong_aud_tok}",
        f"Bearer {alg_none_tok}",
    ):
        hdrs = {"Authorization": bad_auth} if bad_auth is not None else {}
        assert client.get("/api/v1/auth/profile", headers=hdrs).status_code == 401

    # Logout CSRF check + revoke_all across multiple sessions
    second_client = new_client()
    l2 = second_client.post(
        "/api/v1/auth/login",
        json={"email": user["email"], "password": user["password"]},
    )
    assert l2.status_code == 200
    tok2 = l2.json()["access_token"]
    csrf_cookie = client.cookies.get(settings.CSRF_COOKIE_NAME)
    assert csrf_cookie is not None

    # Logout with refresh cookie must reject missing/bad CSRF token or untrusted origin
    assert client.post("/api/v1/auth/logout").status_code == 403
    assert (
        client.post(
            "/api/v1/auth/logout",
            headers={"Origin": "https://evil.example", "X-CSRF-Token": csrf_cookie},
        ).status_code
        == 403
    )

    logout_all = client.post(
        "/api/v1/auth/logout",
        headers={
            "Authorization": f"Bearer {user['access_token']}",
            "Origin": "https://app.invoiceflow.test",
            "X-CSRF-Token": csrf_cookie,
        },
        json={"revoke_all": True},
    )
    assert logout_all.status_code == 200
    assert (
        second_client.get(
            "/api/v1/auth/profile",
            headers={"Authorization": f"Bearer {tok2}"},
        ).status_code
        == 401
    )

    # Reset-password invalidates all active sessions
    l3 = second_client.post(
        "/api/v1/auth/login",
        json={"email": user["email"], "password": user["password"]},
    )
    assert l3.status_code == 200
    tok3 = l3.json()["access_token"]
    dev_password_reset_outbox.clear()
    fp = client.post("/api/v1/auth/forgot-password", json={"email": user["email"]})
    assert fp.status_code == 200
    reset_msg = dev_password_reset_outbox.latest_for(user["email"])
    assert reset_msg is not None
    new_pw = "AfterReset2026!"
    rp = client.post(
        "/api/v1/auth/reset-password",
        json={"token": reset_msg.token, "new_password": new_pw},
    )
    assert rp.status_code == 200
    with SessionLocal() as db:
        rt_used = db.scalar(
            select(PasswordResetToken).where(
                PasswordResetToken.token_hash == hash_token(reset_msg.token)
            )
        )
        assert rt_used is not None and rt_used.used_at is not None
        active_refresh_left = db.scalar(
            select(func.count(RefreshToken.id)).where(
                RefreshToken.user_id == user["user_id"],
                RefreshToken.revoked_at.is_(None),
            )
        )
        assert active_refresh_left == 0
    assert (
        second_client.get(
            "/api/v1/auth/profile",
            headers={"Authorization": f"Bearer {tok3}"},
        ).status_code
        == 401
    )
    csrf3 = second_client.cookies.get(settings.CSRF_COOKIE_NAME) or ""
    assert (
        second_client.post(
            "/api/v1/auth/refresh",
            headers={"Origin": "https://app.invoiceflow.test", "X-CSRF-Token": csrf3},
        ).status_code
        == 401
    )

    # Rate limits enforced on register & forgot-password email buckets
    rate_limiter.reset()
    for idx in range(5):
        client.post(
            "/api/v1/auth/register",
            json={
                "full_name": f"Rate Test {idx}",
                "email": f"rl-{idx}-{uuid.uuid4().hex[:6]}@sec.example",
                "password": "RateLimit2026!",
            },
        )
    rl_reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Rate Blocked",
            "email": f"rl-blocked-{uuid.uuid4().hex[:6]}@sec.example",
            "password": "RateLimit2026!",
        },
    )
    assert rl_reg.status_code == 429
    assert rl_reg.json()["error"]["code"] == "RATE_LIMITED"

    rate_limiter.reset()
    for _ in range(3):
        client.post("/api/v1/auth/forgot-password", json={"email": user["email"]})
    rl_fp = client.post("/api/v1/auth/forgot-password", json={"email": user["email"]})
    assert rl_fp.status_code == 429

    # Zero sensitive auth secrets in captured application logs
    joined_logs = "\n".join(rec.getMessage() for rec in caplog.records)
    for secret_str in (
        _TEST_SECRET,
        prod_pw,
        user["password"],
        new_pw,
        reset_msg.token,
        tok2,
        tok3,
    ):
        assert secret_str not in joined_logs


def test_pg_adversarial_workspace_isolation_and_demo_immutability(pg_security_env) -> None:
    new_client, register, _, provider, _, _ = pg_security_env
    client_a = new_client()
    client_b = new_client()
    client_anon = new_client()

    user_a = register(client_a, label="iso-a")
    user_b = register(client_b, label="iso-b")

    pdf_a = _build_pdf_bytes("secret-a-doc")
    pdf_b = _build_pdf_bytes("secret-b-doc")

    provider.handler = lambda _: _make_clean_output(
        vendor_name="Confidential Alpha Vendor",
        invoice_number="ALPHA-901",
        description="Proprietary Quantum SKU-772",
    )
    up_a = client_a.post(
        "/api/v1/invoices/upload",
        headers=user_a["headers"],
        files={"file": ("alpha.pdf", pdf_a, "application/pdf")},
    )
    assert up_a.status_code == 201
    inv_a_id = uuid.UUID(up_a.json()["invoice_id"])
    det_a = client_a.get(f"/api/v1/invoices/{inv_a_id}", headers=user_a["headers"]).json()
    vendor_a_id = det_a["vendor"]["id"]

    provider.handler = lambda _: _make_clean_output(
        vendor_name="Beta Workspace Vendor",
        invoice_number="BETA-101",
        description="Beta Regular Consulting",
    )
    up_b = client_b.post(
        "/api/v1/invoices/upload",
        headers=user_b["headers"],
        files={"file": ("beta.pdf", pdf_b, "application/pdf")},
    )
    assert up_b.status_code == 201
    inv_b_id = uuid.UUID(up_b.json()["invoice_id"])

    # Manipulated payload on B's PATCH cannot override user_id, is_demo, status, or vendor_id
    tampered_patch = client_b.patch(
        f"/api/v1/invoices/{inv_b_id}",
        headers=user_b["headers"],
        json={
            "vendor_id": vendor_a_id,
            "user_id": str(user_a["user_id"]),
            "is_demo": True,
            "status": "approved",
            "review_notes": "Clean note",
        },
    )
    assert tampered_patch.status_code == 200
    b_after = tampered_patch.json()
    assert b_after["is_demo"] is False
    assert b_after["status"] == "needs_review"
    assert b_after["vendor"]["id"] != vendor_a_id

    # User B searching for User A's vendor, invoice number, or line description sees 0 results
    for q_term in ("Confidential Alpha Vendor", "ALPHA-901", "Quantum SKU-772"):
        res = client_b.get("/api/v1/invoices", params={"q": q_term}, headers=user_b["headers"])
        assert res.status_code == 200
        assert res.json()["pagination"]["total_items"] == 0

    # Cross-workspace attempts against User A's invoice return 404 across every endpoint
    for method, path in (
        ("GET", f"/api/v1/invoices/{inv_a_id}"),
        ("GET", f"/api/v1/invoices/{inv_a_id}/document"),
        ("GET", f"/api/v1/invoices/{inv_a_id}/audit-events"),
        ("PATCH", f"/api/v1/invoices/{inv_a_id}"),
        ("POST", f"/api/v1/invoices/{inv_a_id}/validate"),
        ("POST", f"/api/v1/invoices/{inv_a_id}/approve"),
        ("POST", f"/api/v1/invoices/{inv_a_id}/reject"),
        ("DELETE", f"/api/v1/invoices/{inv_a_id}"),
    ):
        kwargs: dict[str, Any] = {"headers": user_b["headers"]}
        if method in ("PATCH", "POST"):
            kwargs["json"] = (
                {"rejection_reason": "Attempt cross access"} if "reject" in path else {}
            )
        assert client_b.request(method, path, **kwargs).status_code == 404

    # Public Demo operations cannot mutate shared seeded demo rows
    with SessionLocal() as db:
        before_demo_count = db.scalar(
            select(func.count(Invoice.id)).where(Invoice.is_demo.is_(True))
        )
        before_demo_audit = db.scalar(
            select(func.count(AuditEvent.id)).where(AuditEvent.is_demo.is_(True))
        )

    assert (
        client_anon.post(
            "/api/v1/demo/extract-sample",
            json={"sample_key": "apex-missing-tax"},
        ).status_code
        == 200
    )
    assert (
        client_anon.post(
            "/api/v1/demo/validate-sandbox",
            json={"vendor_name": "Mutated Name", "total_amount": "1300.00"},
        ).status_code
        == 200
    )

    with SessionLocal() as db:
        after_demo_count = db.scalar(
            select(func.count(Invoice.id)).where(Invoice.is_demo.is_(True))
        )
        after_demo_audit = db.scalar(
            select(func.count(AuditEvent.id)).where(AuditEvent.is_demo.is_(True))
        )
    assert after_demo_count == before_demo_count
    assert after_demo_audit == before_demo_audit


def test_pg_full_authenticated_lifecycle_concurrency_and_rollback(pg_security_env) -> None:
    new_client, register, _, provider, _, _ = pg_security_env
    client = new_client()
    user = register(client, label="life")

    # 1. Concurrent brand-new vendor uploads verify savepoint retry in resolve_or_create_vendor
    c_threads = [new_client(), new_client(), new_client()]
    pdf_set = [_build_pdf_bytes(f"race-v-{i}") for i in range(3)]
    shared_vendor = f"Concurrent Race Vendor {uuid.uuid4().hex[:6]}"
    provider.handler = lambda target: _make_clean_output(
        vendor_name=shared_vendor,
        invoice_number=f"CRV-{hash(target.file_sha256) % 100000}",
        subtotal_amount=Decimal("500.00"),
        tax_amount=Decimal("50.00"),
        total_amount=Decimal("550.00"),
    )

    def _upload_one(pair: tuple[TestClient, bytes, int]) -> int:
        cli, pbytes, i = pair
        r = cli.post(
            "/api/v1/invoices/upload",
            headers=user["headers"],
            files={"file": (f"cv-{i}.pdf", pbytes, "application/pdf")},
        )
        return r.status_code

    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        up_statuses = list(
            pool.map(_upload_one, [(c_threads[i], pdf_set[i], i) for i in range(3)])
        )
    assert up_statuses == [201, 201, 201]

    with SessionLocal() as db:
        vendor_matches = db.scalars(
            select(Vendor).where(
                Vendor.user_id == user["user_id"],
                Vendor.name == shared_vendor,
            )
        ).all()
        assert len(vendor_matches) == 1

    # 2. Simultaneous approval race on one invoice -> all return 200 & strictly 1 audit event
    provider.handler = lambda _: _make_clean_output(
        vendor_name="Parallel Approval Vendor",
        invoice_number="PAR-2026-1",
    )
    race_up = client.post(
        "/api/v1/invoices/upload",
        headers=user["headers"],
        files={"file": ("par.pdf", _build_pdf_bytes("par-doc"), "application/pdf")},
    )
    assert race_up.status_code == 201
    race_inv_id = uuid.UUID(race_up.json()["invoice_id"])

    def _approve_parallel(i: int) -> tuple[int, str]:
        c = new_client()
        r = c.post(
            f"/api/v1/invoices/{race_inv_id}/approve",
            headers=user["headers"],
            json={"notes": f"Parallel worker {i}"},
        )
        return r.status_code, r.json()["reviewed_at"]

    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        app_results = list(pool.map(_approve_parallel, range(4)))
    assert all(code == 200 for code, _ in app_results)
    assert len({ts for _, ts in app_results}) == 1

    with SessionLocal() as db:
        approved_events = db.scalars(
            select(AuditEvent).where(
                AuditEvent.invoice_id == race_inv_id,
                AuditEvent.event_type == "invoice.approved",
            )
        ).all()
        assert len(approved_events) == 1

    # Finalized invoice rejects PATCH, POST /validate, and DELETE with 409 CONFLICT
    assert (
        client.patch(
            f"/api/v1/invoices/{race_inv_id}",
            headers=user["headers"],
            json={"review_notes": "Late tamper"},
        ).status_code
        == 409
    )
    assert (
        client.post(f"/api/v1/invoices/{race_inv_id}/validate", headers=user["headers"]).status_code
        == 409
    )
    assert (
        client.delete(f"/api/v1/invoices/{race_inv_id}", headers=user["headers"]).status_code == 409
    )

    # 3. Draft lifecycle: failed math -> block approve -> fix -> duplicate -> override -> delete
    dup_pdf = _build_pdf_bytes("dup-draft-bytes")
    provider.handler = lambda _: _make_clean_output(
        vendor_name="Lifecycle Vendor Co",
        invoice_number="LC-001",
        subtotal_amount=Decimal("500.00"),
        tax_amount=Decimal("50.00"),
        total_amount=Decimal("999.99"),  # intentional mismatch
    )
    bad_up = client.post(
        "/api/v1/invoices/upload",
        headers=user["headers"],
        files={"file": ("lc1.pdf", dup_pdf, "application/pdf")},
    )
    assert bad_up.status_code == 201
    lc1_id = bad_up.json()["invoice_id"]
    assert bad_up.json()["validation_status"] == "failed"

    gate = client.post(f"/api/v1/invoices/{lc1_id}/approve", headers=user["headers"], json={})
    assert gate.status_code == 409
    assert gate.json()["error"]["code"] == "VALIDATION_GATE_FAILED"

    fix = client.patch(
        f"/api/v1/invoices/{lc1_id}",
        headers=user["headers"],
        json={"total_amount": "550.00"},
    )
    assert fix.status_code == 200
    assert fix.json()["validation_status"] == "passed"
    assert fix.json()["total_amount"] == "550.00"

    reval = client.post(f"/api/v1/invoices/{lc1_id}/validate", headers=user["headers"])
    assert reval.status_code == 200

    # Upload duplicate SHA-256 bytes under a different invoice number -> potential_duplicate
    provider.handler = lambda _: _make_clean_output(
        vendor_name="Lifecycle Vendor Co",
        invoice_number="LC-002",
        subtotal_amount=Decimal("500.00"),
        tax_amount=Decimal("50.00"),
        total_amount=Decimal("550.00"),
    )
    dup_up = client.post(
        "/api/v1/invoices/upload",
        headers=user["headers"],
        files={"file": ("lc2.pdf", dup_pdf, "application/pdf")},
    )
    assert dup_up.status_code == 201
    assert dup_up.json()["duplicate_status"] == "potential_duplicate"
    lc2_id = dup_up.json()["invoice_id"]

    # Reject deletion test on a fresh draft
    provider.handler = lambda _: _make_clean_output(
        vendor_name="Delete Draft Co",
        invoice_number="DEL-1",
    )
    del_up = client.post(
        "/api/v1/invoices/upload",
        headers=user["headers"],
        files={"file": ("del.pdf", _build_pdf_bytes("del-doc"), "application/pdf")},
    )
    assert del_up.status_code == 201
    del_id = del_up.json()["invoice_id"]
    assert client.delete(f"/api/v1/invoices/{del_id}", headers=user["headers"]).status_code == 204
    assert client.get(f"/api/v1/invoices/{del_id}", headers=user["headers"]).status_code == 404

    audit_global = client.get(
        "/api/v1/audit-events",
        params={"event_type": "invoice.deleted"},
        headers=user["headers"],
    )
    assert audit_global.status_code == 200
    assert audit_global.json()["pagination"]["total_items"] == 1

    # Duplicate invoice override & reject check
    dup_block = client.post(
        f"/api/v1/invoices/{lc2_id}/approve",
        headers=user["headers"],
        json={"confirm_duplicate_override": False},
    )
    assert dup_block.status_code == 409
    assert dup_block.json()["error"]["code"] == "DUPLICATE_OVERRIDE_REQUIRED"
    assert (
        client.post(
            f"/api/v1/invoices/{lc2_id}/approve",
            headers=user["headers"],
            json={"confirm_duplicate_override": True, "duplicate_override_reason": "Distinct PO"},
        ).status_code
        == 200
    )


def test_pg_api_robustness_sqli_malformed_inputs_and_csv_cwe1236(pg_security_env) -> None:
    new_client, register, _, provider, app, _ = pg_security_env
    client = new_client()
    user = register(client, label="robust")

    # Invalid JSON & text/plain payloads -> 422 without leaking raw input
    bad_json = client.post(
        "/api/v1/auth/login",
        content=b"{broken-json",
        headers={"Content-Type": "application/json"},
    )
    assert bad_json.status_code == 422
    assert bad_json.json()["error"]["code"] == "VALIDATION_ERROR"

    # Invalid UUID paths -> 422
    for bad_path in (
        "/api/v1/invoices/not-a-uuid",
        "/api/v1/invoices/1'%20OR%201=1;--",
    ):
        assert client.get(bad_path, headers=user["headers"]).status_code == 422

    # Invalid filter enums -> 422
    assert (
        client.get(
            "/api/v1/invoices",
            params={"status": "bogus_status"},
            headers=user["headers"],
        ).status_code
        == 422
    )
    assert (
        client.get(
            "/api/v1/invoices",
            params={"currency": "DOLLARS"},
            headers=user["headers"],
        ).status_code
        == 422
    )

    # SQL injection probes on search, export, and audit endpoints -> safe 200 OK empty
    for sqli in ("' OR '1'='1", "'; DROP TABLE invoices; --", "%_\\"):
        r_list = client.get("/api/v1/invoices", params={"q": sqli}, headers=user["headers"])
        assert r_list.status_code == 200
        assert r_list.json()["pagination"]["total_items"] == 0

        r_audit = client.get(
            "/api/v1/audit-events",
            params={"event_type": sqli},
            headers=user["headers"],
        )
        assert r_audit.status_code == 200
        assert r_audit.json()["pagination"]["total_items"] == 0

    # Oversized, empty, SVG, spoofed EXE, >5 page PDF, encrypted PDF
    assert (
        client.post(
            "/api/v1/invoices/upload",
            headers=user["headers"],
            files={"file": ("big.pdf", b"%PDF-" + (b"0" * 5_242_885), "application/pdf")},
        ).status_code
        == 413
    )
    assert (
        client.post(
            "/api/v1/invoices/upload",
            headers=user["headers"],
            files={"file": ("empty.pdf", b"", "application/pdf")},
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/v1/invoices/upload",
            headers=user["headers"],
            files={"file": ("xss.svg", b"<svg onload=alert(1)></svg>", "image/svg+xml")},
        ).status_code
        == 415
    )
    assert (
        client.post(
            "/api/v1/invoices/upload",
            headers=user["headers"],
            files={
                "file": ("sixpages.pdf", _build_pdf_bytes("6p", page_count=6), "application/pdf")
            },
        ).status_code
        == 422
    )

    # Spoofed EXE-as-PDF and encrypted PDF
    assert (
        client.post(
            "/api/v1/invoices/upload",
            headers=user["headers"],
            files={"file": ("spoof.pdf", b"MZ\x90\x00not-a-pdf", "application/pdf")},
        ).status_code
        == 415
    )
    enc_writer = PdfWriter()
    enc_writer.add_blank_page(width=200, height=200)
    enc_writer.encrypt("secretpw")
    enc_buf = io.BytesIO()
    enc_writer.write(enc_buf)
    assert (
        client.post(
            "/api/v1/invoices/upload",
            headers=user["headers"],
            files={"file": ("locked.pdf", enc_buf.getvalue(), "application/pdf")},
        ).status_code
        == 422
    )

    # Real GeminiExtractionProvider failure paths (timeout / malformed JSON) leave 0 orphans
    sample_pdf = (resolve_samples_dir() / "northstar_clean.pdf").read_bytes()

    class _FakeTimeoutClient:
        class _Models:
            @staticmethod
            def generate_content(**_kwargs):
                raise httpx.ReadTimeout("Simulated AI gateway timeout")

        models = _Models()

    class _FakeBadJsonClient:
        class _Models:
            @staticmethod
            def generate_content(**_kwargs):
                return SimpleNamespace(parsed=None, text="{not valid json")

        models = _Models()

    ai_settings = Settings(
        APP_ENV="test",
        AUTH_SECRET=_TEST_SECRET,
        GEMINI_API_KEY="AIza-FAKE-NEVER-LEAK-IN-RESPONSES",
        GEMINI_MAX_RETRIES=0,
    )
    app.dependency_overrides[get_gemini_provider] = lambda: GeminiExtractionProvider(
        ai_settings, client=_FakeTimeoutClient()
    )
    t_resp = client.post(
        "/api/v1/invoices/upload",
        headers=user["headers"],
        files={"file": ("timeout.pdf", sample_pdf, "application/pdf")},
    )
    assert t_resp.status_code == 504
    assert t_resp.json()["error"]["code"] == "EXTRACTION_TIMEOUT"
    assert ai_settings.GEMINI_API_KEY not in t_resp.text

    app.dependency_overrides[get_gemini_provider] = lambda: GeminiExtractionProvider(
        ai_settings, client=_FakeBadJsonClient()
    )
    bad_ai = client.post(
        "/api/v1/invoices/upload",
        headers=user["headers"],
        files={"file": ("badai.pdf", sample_pdf, "application/pdf")},
    )
    assert bad_ai.status_code == 422
    assert bad_ai.json()["error"]["code"] == "EXTRACTION_INVALID_RESPONSE"
    assert ai_settings.GEMINI_API_KEY not in bad_ai.text

    app.dependency_overrides[get_gemini_provider] = lambda: provider
    with SessionLocal() as db:
        assert (
            db.scalar(select(func.count(Invoice.id)).where(Invoice.user_id == user["user_id"])) == 0
        )

    # CWE-1236 CSV formula neutralization across newline / tab / whitespace / operator prefixes
    provider.handler = lambda _: _make_clean_output(
        vendor_name="\n=CMD|' /C calc'!A0",
        invoice_number="-2+3",
        description=" \t=SUM(1,1)",
        po_number="+1+1",
    )
    evil_up = client.post(
        "/api/v1/invoices/upload",
        headers=user["headers"],
        files={"file": ("evilcsv.pdf", sample_pdf, "application/pdf")},
    )
    assert evil_up.status_code == 201
    evil_id = evil_up.json()["invoice_id"]

    # Reject with @ formula payload too
    rej = client.post(
        f"/api/v1/invoices/{evil_id}/reject",
        headers=user["headers"],
        json={"rejection_reason": "@HYPERLINK(\"http://evil.example\")"},
    )
    assert rej.status_code == 200

    csv_summary = client.get("/api/v1/invoices/export.csv", headers=user["headers"])
    assert csv_summary.status_code == 200
    assert csv_summary.headers["x-content-type-options"] == "nosniff"
    assert "'=CMD|' /C calc'!A0" in csv_summary.text
    assert "'-2+3" in csv_summary.text
    assert "'+1+1" in csv_summary.text
    assert "'@HYPERLINK" in csv_summary.text

    csv_lines = client.get(
        "/api/v1/invoices/export.csv",
        params={"export_mode": "line_items"},
        headers=user["headers"],
    )
    assert csv_lines.status_code == 200
    assert "'=SUM(1,1)" in csv_lines.text

    # Direct sanitizer defense-in-depth on unstripped whitespace/newline control prefixes
    assert sanitize_csv_cell("\n=CMD()") == "'\n=CMD()"
    assert sanitize_csv_cell(" \t=1+1") == "' \t=1+1"
    assert sanitize_csv_cell("\x0b+1") == "'\x0b+1"
