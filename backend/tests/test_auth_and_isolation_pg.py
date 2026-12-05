import concurrent.futures
import hashlib
import uuid
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from pathlib import Path
from typing import Any

import psycopg
import pytest
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import sessionmaker

from alembic import command
from app.api.deps import get_gemini_provider
from app.core.config import Settings, get_settings
from app.core.rate_limit import rate_limiter
from app.core.security import hash_token
from app.db.session import SessionLocal, get_db
from app.demo.fixtures import resolve_samples_dir
from app.demo.seed import seed_demo_data
from app.main import create_app
from app.models import (
    Invoice,
    InvoiceDocument,
    PasswordResetToken,
    RefreshToken,
    User,
)
from app.schemas.extraction import ExtractedInvoiceData, ExtractedLineItem
from app.services.extraction_provider import ExtractionProvider, ProviderExtractionOutput
from app.services.password_reset_notifier import dev_password_reset_outbox

_TEST_AUTH_SECRET = "pg-test-secret-0123456789abcdef0123456789abcdef"


class _ConfigurableGeminiProvider(ExtractionProvider):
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


def _extracted_fixture(
    *,
    vendor_name: str = "Northstar Cloud Hosting LLC",
    invoice_number: str = "INV-PG-100",
    total_amount: Decimal = Decimal("1100.00"),
) -> ExtractedInvoiceData:
    return ExtractedInvoiceData(
        vendor_name=vendor_name,
        vendor_tax_id="00-9911223",
        invoice_number=invoice_number,
        invoice_date=date(2026, 11, 15),
        due_date=date(2026, 12, 15),
        currency="USD",
        subtotal_amount=Decimal("1000.00"),
        tax_amount=Decimal("100.00"),
        discount_amount=Decimal("0.00"),
        total_amount=total_amount,
        ai_confidence=Decimal("0.975"),
        line_items=[
            ExtractedLineItem(
                line_order=1,
                description="Cloud Infrastructure Retainer",
                quantity=Decimal("1.0000"),
                unit_price=Decimal("1000.0000"),
                line_total=Decimal("1000.00"),
            )
        ],
    )


@pytest.fixture()
def pg_app_harness():
    """Spin up FastAPI TestClient helper backed by real PostgreSQL sessions & cleanup."""
    rate_limiter.reset()
    dev_password_reset_outbox.clear()
    provider = _ConfigurableGeminiProvider()
    settings = Settings(
        APP_ENV="test",
        AUTH_SECRET=_TEST_AUTH_SECRET,
        JWT_ISSUER="invoiceflow-api",
        JWT_AUDIENCE="invoiceflow-spa",
        ACCESS_TOKEN_TTL_SECONDS=900,
        REFRESH_TOKEN_TTL_SECONDS=604800,
        PASSWORD_RESET_TOKEN_TTL_SECONDS=1800,
        CORS_ORIGINS="https://app.invoiceflow.test,http://localhost:5173",
        TRUSTED_ORIGINS="https://app.invoiceflow.test,http://localhost:5173",
        TRUSTED_FRONTEND_BASE_URL="https://app.invoiceflow.test",
        COOKIE_SAMESITE="lax",
        COOKIE_SECURE=False,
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

    def _register_user(
        client: TestClient, *, label: str, password: str = "StrongPass2026!"
    ) -> dict[str, Any]:
        suffix = uuid.uuid4().hex[:8]
        email = f"{label}-{suffix}@workspace.example"
        resp = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": f"User {label.upper()} {suffix}",
                "email": email,
                "password": password,
            },
        )
        assert resp.status_code == 201, resp.text
        data = resp.json()
        created_user_ids.append(uuid.UUID(data["user"]["id"]))
        return {
            "email": email,
            "password": password,
            "access_token": data["access_token"],
            "user_id": uuid.UUID(data["user"]["id"]),
            "headers": {"Authorization": f"Bearer {data['access_token']}"},
        }

    try:
        yield _new_client, _register_user, settings, provider, created_user_ids
    finally:
        rate_limiter.reset()
        dev_password_reset_outbox.clear()
        with SessionLocal() as cleanup_db:
            for uid in reversed(created_user_ids):
                user = cleanup_db.get(User, uid)
                if user is not None:
                    cleanup_db.delete(user)
            cleanup_db.commit()


def _csrf_headers(
    client: TestClient,
    settings: Settings,
    *,
    origin: str = "https://app.invoiceflow.test",
) -> dict[str, str]:
    csrf_val = client.cookies.get(settings.CSRF_COOKIE_NAME)
    assert csrf_val is not None
    return {"Origin": origin, "X-CSRF-Token": csrf_val}


def test_pg_registration_duplicate_login_disabled_and_tampered_tokens(pg_app_harness) -> None:
    new_client, register_user, settings, _, _ = pg_app_harness
    client = new_client()
    user = register_user(client, label="reg")

    # Refresh token must stay strictly in HttpOnly cookie, never in response JSON
    assert settings.REFRESH_COOKIE_NAME in client.cookies
    assert settings.CSRF_COOKIE_NAME in client.cookies

    # Duplicate email (mixed case + whitespace) rejected cleanly with 409
    dup = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Duplicate User",
            "email": f"  {user['email'].upper()} ",
            "password": "AnotherStrongPass2026!",
        },
    )
    assert dup.status_code == 409
    assert dup.json()["error"]["code"] == "EMAIL_ALREADY_REGISTERED"

    # Wrong password and unknown account return uniform 401 INVALID_CREDENTIALS
    wrong_pw = client.post(
        "/api/v1/auth/login",
        json={"email": user["email"], "password": "WrongPassword99"},
    )
    unknown = client.post(
        "/api/v1/auth/login",
        json={"email": "nobody-here@workspace.example", "password": "WrongPassword99"},
    )
    assert wrong_pw.status_code == 401
    assert unknown.status_code == 401
    assert wrong_pw.json()["error"] == unknown.json()["error"]

    # Tampered & garbage tokens rejected cleanly
    assert (
        client.get(
            "/api/v1/auth/profile",
            headers={"Authorization": "Bearer not-a-jwt"},
        ).status_code
        == 401
    )
    parts = user["access_token"].split(".")
    tampered = f"{parts[0]}.{parts[1]}.tamperedsig"
    assert (
        client.get(
            "/api/v1/auth/profile",
            headers={"Authorization": f"Bearer {tampered}"},
        ).status_code
        == 401
    )

    # Disabling user immediately blocks API access and login
    with SessionLocal() as db:
        db_user = db.get(User, user["user_id"])
        assert db_user is not None
        db_user.is_active = False
        db.commit()

    assert client.get("/api/v1/auth/profile", headers=user["headers"]).status_code == 401
    disabled_login = client.post(
        "/api/v1/auth/login",
        json={"email": user["email"], "password": user["password"]},
    )
    assert disabled_login.status_code == 401
    assert disabled_login.json()["error"]["code"] == "INVALID_CREDENTIALS"


def test_pg_refresh_rotation_csrf_concurrent_requests_and_durable_replay_revocation(
    pg_app_harness,
) -> None:
    new_client, register_user, settings, _, _ = pg_app_harness
    client = new_client()
    user = register_user(client, label="refresh")

    initial_refresh_cookie = client.cookies.get(settings.REFRESH_COOKIE_NAME)
    initial_csrf_cookie = client.cookies.get(settings.CSRF_COOKIE_NAME)
    assert initial_refresh_cookie is not None
    assert initial_csrf_cookie is not None

    # CSRF defense rejects missing header & untrusted origin
    assert client.post("/api/v1/auth/refresh").status_code == 403
    assert (
        client.post(
            "/api/v1/auth/refresh",
            headers={"Origin": "https://evil.example", "X-CSRF-Token": initial_csrf_cookie},
        ).status_code
        == 403
    )

    # Valid refresh rotates refresh token atomically
    ref1 = client.post(
        "/api/v1/auth/refresh",
        headers=_csrf_headers(client, settings),
    )
    assert ref1.status_code == 200
    assert "refresh_token" not in ref1.json()
    rotated_refresh_cookie = client.cookies.get(settings.REFRESH_COOKIE_NAME)
    rotated_csrf_cookie = client.cookies.get(settings.CSRF_COOKIE_NAME)
    assert rotated_refresh_cookie is not None
    assert rotated_refresh_cookie != initial_refresh_cookie

    # Concurrent refresh race: 2 parallel callers using the SAME current refresh token.
    # PostgreSQL FOR UPDATE serializes both: strictly 1 succeeds, the racer hits replay detection
    # and durably revokes the entire token family before returning 401!
    c1 = new_client()
    c2 = new_client()
    for c in (c1, c2):
        c.cookies.set(
            settings.REFRESH_COOKIE_NAME,
            rotated_refresh_cookie,
            domain="testserver.local",
            path="/api/v1/auth",
        )
        c.cookies.set(
            settings.CSRF_COOKIE_NAME,
            rotated_csrf_cookie or "",
            domain="testserver.local",
            path="/",
        )

    def _call_refresh(c: TestClient) -> tuple[int, str | None, str | None, str | None]:
        r = c.post(
            "/api/v1/auth/refresh",
            headers={
                "Origin": "https://app.invoiceflow.test",
                "X-CSRF-Token": rotated_csrf_cookie or "",
            },
        )
        code = None if r.status_code == 200 else r.json().get("error", {}).get("code")
        return (
            r.status_code,
            code,
            r.cookies.get(settings.REFRESH_COOKIE_NAME),
            r.cookies.get(settings.CSRF_COOKIE_NAME),
        )

    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(_call_refresh, [c1, c2]))

    statuses = sorted(res[0] for res in results)
    assert statuses == [200, 401]
    err_result = [res for res in results if res[0] == 401][0]
    assert err_result[1] == "AUTH_REFRESH_REUSE_DETECTED"

    # Durable family revocation check: even the race winner's new token is NOW revoked
    # because the losing concurrent replay durably revoked the whole family_id in PostgreSQL!
    winner = [res for res in results if res[0] == 200][0]
    winner_tok = winner[2]
    winner_csrf = winner[3]
    assert winner_tok is not None
    verify_client = new_client()
    verify_client.cookies.set(
        settings.REFRESH_COOKIE_NAME,
        winner_tok,
        domain="testserver.local",
        path="/api/v1/auth",
    )
    verify_client.cookies.set(
        settings.CSRF_COOKIE_NAME,
        winner_csrf or "",
        domain="testserver.local",
        path="/",
    )
    after_race = verify_client.post(
        "/api/v1/auth/refresh",
        headers={"Origin": "https://app.invoiceflow.test", "X-CSRF-Token": winner_csrf or ""},
    )
    assert after_race.status_code == 401
    assert after_race.json()["error"]["code"] == "AUTH_REFRESH_REUSE_DETECTED"

    # Explicitly test replay on a clean sequential chain + verify DB rows durably revoked
    login_c = new_client()
    lresp = login_c.post(
        "/api/v1/auth/login",
        json={"email": user["email"], "password": user["password"]},
    )
    assert lresp.status_code == 200
    tok_a = login_c.cookies.get(settings.REFRESH_COOKIE_NAME)
    csrf_a = login_c.cookies.get(settings.CSRF_COOKIE_NAME)
    assert tok_a and csrf_a

    rresp = login_c.post(
        "/api/v1/auth/refresh",
        headers={"Origin": "https://app.invoiceflow.test", "X-CSRF-Token": csrf_a},
    )
    assert rresp.status_code == 200
    tok_b = login_c.cookies.get(settings.REFRESH_COOKIE_NAME)
    csrf_b = login_c.cookies.get(settings.CSRF_COOKIE_NAME)
    assert tok_b and csrf_b and tok_b != tok_a

    replay_client = new_client()
    replay_client.cookies.set(settings.REFRESH_COOKIE_NAME, tok_a, path="/api/v1/auth")
    replay_client.cookies.set(settings.CSRF_COOKIE_NAME, csrf_a, path="/")
    replay_hit = replay_client.post(
        "/api/v1/auth/refresh",
        headers={"Origin": "https://app.invoiceflow.test", "X-CSRF-Token": csrf_a},
    )
    assert replay_hit.status_code == 401
    assert replay_hit.json()["error"]["code"] == "AUTH_REFRESH_REUSE_DETECTED"

    with SessionLocal() as db:
        row_b = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_token(tok_b)))
        assert row_b is not None
        assert row_b.revoked_at is not None  # durably persisted despite 401 response!


def test_pg_profile_change_password_reset_and_logout_invalidation(pg_app_harness) -> None:
    new_client, register_user, settings, _, _ = pg_app_harness
    client_1 = new_client()
    user = register_user(client_1, label="pwflow", password="InitialPass2026!")

    # Profile GET & PATCH
    prof = client_1.get("/api/v1/auth/profile", headers=user["headers"])
    assert prof.status_code == 200
    assert prof.json()["email"] == user["email"]

    patched = client_1.patch(
        "/api/v1/auth/profile",
        headers=user["headers"],
        json={"full_name": "Alex M. Rivera"},
    )
    assert patched.status_code == 200
    assert patched.json()["full_name"] == "Alex M. Rivera"

    # Second concurrent session simulates another browser device
    client_2 = new_client()
    l2 = client_2.post(
        "/api/v1/auth/login",
        json={"email": user["email"], "password": "InitialPass2026!"},
    )
    assert l2.status_code == 200
    tok_session_2 = l2.json()["access_token"]

    # Change password on session 1 rejects wrong current or identical password
    assert (
        client_1.post(
            "/api/v1/auth/change-password",
            headers=user["headers"],
            json={"current_password": "WrongPassword1", "new_password": "RotatedPass2026!"},
        ).status_code
        == 401
    )
    assert (
        client_1.post(
            "/api/v1/auth/change-password",
            headers=user["headers"],
            json={"current_password": "InitialPass2026!", "new_password": "InitialPass2026!"},
        ).status_code
        == 422
    )

    # Valid password change increments token_version -> session 2 tokens immediately die!
    ch = client_1.post(
        "/api/v1/auth/change-password",
        headers=user["headers"],
        json={"current_password": "InitialPass2026!", "new_password": "RotatedPass2026!"},
    )
    assert ch.status_code == 200
    new_access_1 = ch.json()["access_token"]
    assert new_access_1 != user["access_token"]

    assert (
        client_2.get(
            "/api/v1/auth/profile",
            headers={"Authorization": f"Bearer {tok_session_2}"},
        ).status_code
        == 401
    )
    assert (
        client_2.post("/api/v1/auth/refresh", headers=_csrf_headers(client_2, settings)).status_code
        == 401
    )
    # Old access token on session 1 also rejected due to token_version bump
    assert client_1.get("/api/v1/auth/profile", headers=user["headers"]).status_code == 401
    assert (
        client_1.get(
            "/api/v1/auth/profile",
            headers={"Authorization": f"Bearer {new_access_1}"},
        ).status_code
        == 200
    )

    # Forgot password: uniform anti-enumeration 200 response + trusted base URL (ignores Host!)
    dev_password_reset_outbox.clear()
    forgot_unknown = client_1.post(
        "/api/v1/auth/forgot-password",
        json={"email": "missing-user@workspace.example"},
    )
    forgot_known = client_1.post(
        "/api/v1/auth/forgot-password",
        headers={"Host": "evil-phish.example.com"},
        json={"email": user["email"]},
    )
    assert forgot_unknown.status_code == 200
    assert forgot_known.status_code == 200
    assert forgot_unknown.json() == forgot_known.json()

    reset_msg = dev_password_reset_outbox.latest_for(user["email"])
    assert reset_msg is not None
    assert reset_msg.reset_url.startswith("https://app.invoiceflow.test/reset-password?token=")
    assert reset_msg.token not in forgot_known.text

    # Single-use reset password succeeds once, bumps token_version, and rejects reuse
    reset_ok = client_1.post(
        "/api/v1/auth/reset-password",
        json={"token": reset_msg.token, "new_password": "ResetFinalPass2026!"},
    )
    assert reset_ok.status_code == 200
    reset_reuse = client_1.post(
        "/api/v1/auth/reset-password",
        json={"token": reset_msg.token, "new_password": "ResetAgainPass2026!"},
    )
    assert reset_reuse.status_code == 400
    assert reset_reuse.json()["error"]["code"] == "INVALID_OR_EXPIRED_RESET_TOKEN"

    # Expired reset token check
    dev_password_reset_outbox.clear()
    client_1.post("/api/v1/auth/forgot-password", json={"email": user["email"]})
    exp_msg = dev_password_reset_outbox.latest_for(user["email"])
    assert exp_msg is not None
    with SessionLocal() as db:
        rt_row = db.scalar(
            select(PasswordResetToken).where(
                PasswordResetToken.token_hash == hash_token(exp_msg.token)
            )
        )
        assert rt_row is not None
        rt_row.expires_at = datetime.now(UTC) - timedelta(minutes=5)
        db.commit()
    expired_resp = client_1.post(
        "/api/v1/auth/reset-password",
        json={"token": exp_msg.token, "new_password": "ExpiredTryPass2026!"},
    )
    assert expired_resp.status_code == 400
    assert expired_resp.json()["error"]["code"] == "INVALID_OR_EXPIRED_RESET_TOKEN"

    # Sign in with final reset password -> logout with revoke_all=true invalidates access token
    final_login = client_1.post(
        "/api/v1/auth/login",
        json={"email": user["email"], "password": "ResetFinalPass2026!"},
    )
    assert final_login.status_code == 200
    final_access = final_login.json()["access_token"]

    out_resp = client_1.post(
        "/api/v1/auth/logout",
        headers={
            "Authorization": f"Bearer {final_access}",
            **_csrf_headers(client_1, settings),
        },
        json={"revoke_all": True},
    )
    assert out_resp.status_code == 200
    assert (
        client_1.get(
            "/api/v1/auth/profile",
            headers={"Authorization": f"Bearer {final_access}"},
        ).status_code
        == 401
    )


def test_pg_full_workspace_and_demo_isolation_across_users(pg_app_harness) -> None:
    new_client, register_user, _, provider, _ = pg_app_harness
    client_a = new_client()
    client_b = new_client()
    client_anon = new_client()

    user_a = register_user(client_a, label="iso_a")
    user_b = register_user(client_b, label="iso_b")

    pdf_bytes = (resolve_samples_dir() / "northstar_clean.pdf").read_bytes()

    # Seed demo rows cleanly in PostgreSQL to ensure User A & B remain isolated from demo rows
    with SessionLocal() as db:
        seed_demo_data(db)
        demo_inv = db.scalar(select(Invoice).where(Invoice.is_demo.is_(True)))
        assert demo_inv is not None
        demo_inv_id = demo_inv.id

    # User A uploads an invoice to test workspace & export partitioning
    provider.payload = _extracted_fixture(
        vendor_name="Northstar Cloud Hosting LLC",
        invoice_number="INV-SHARED-999",
        total_amount=Decimal("1100.00"),
    )
    up_a = client_a.post(
        "/api/v1/invoices/upload",
        headers=user_a["headers"],
        files={"file": ("shared.pdf", pdf_bytes, "application/pdf")},
    )
    assert up_a.status_code == 201
    inv_a_id = uuid.UUID(up_a.json()["invoice_id"])

    # Approve User A invoice so dashboard metrics & CSV reflect User A's spend
    app_a = client_a.post(
        f"/api/v1/invoices/{inv_a_id}/approve",
        headers=user_a["headers"],
        json={},
    )
    assert app_a.status_code == 200
    vendor_a_id = uuid.UUID(app_a.json()["vendor"]["id"])

    # Attach synthetic binary bytes strictly on User A's invoice to test document isolation
    with SessionLocal() as db:
        db.add(
            InvoiceDocument(
                invoice_id=inv_a_id,
                mime_type="application/pdf",
                file_size_bytes=len(pdf_bytes),
                content_bytes=pdf_bytes,
            )
        )
        db.commit()

    # Owner A reads document cleanly; User B gets 404 (not 501 or 200!)
    doc_a = client_a.get(f"/api/v1/invoices/{inv_a_id}/document", headers=user_a["headers"])
    assert doc_a.status_code == 200
    assert doc_a.headers["x-content-type-options"] == "nosniff"
    doc_b = client_b.get(f"/api/v1/invoices/{inv_a_id}/document", headers=user_b["headers"])
    assert doc_b.status_code == 404

    # User B uploading identical PDF bytes & vendor/invoice# succeeds cleanly without leaks!
    provider.payload = _extracted_fixture(
        vendor_name="Northstar Cloud Hosting LLC",
        invoice_number="INV-SHARED-999",
        total_amount=Decimal("1100.00"),
    )
    up_b = client_b.post(
        "/api/v1/invoices/upload",
        headers=user_b["headers"],
        files={"file": ("shared_b.pdf", pdf_bytes, "application/pdf")},
    )
    assert up_b.status_code == 201
    assert up_b.json()["duplicate_status"] == "none"
    inv_b_id = uuid.UUID(up_b.json()["invoice_id"])
    det_b = client_b.get(f"/api/v1/invoices/{inv_b_id}", headers=user_b["headers"])
    assert det_b.status_code == 200
    vendor_b_id = uuid.UUID(det_b.json()["vendor"]["id"])
    assert vendor_b_id != vendor_a_id  # strictly distinct per-user canonical vendor records!

    # Cross-user invoice/document/audit/workflow endpoints strictly block User B with 404
    for method, path in (
        ("GET", f"/api/v1/invoices/{inv_a_id}"),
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
                {"rejection_reason": "Trying foreign access"} if "reject" in path else {}
            )
        resp = client_b.request(method, path, **kwargs)
        assert resp.status_code == 404, f"{method} {path} returned {resp.status_code}"

    # List, Dashboard, Audit, CSV export strictly partitioned between User A, User B, and Demo
    list_a = client_a.get("/api/v1/invoices", headers=user_a["headers"])
    list_b = client_b.get("/api/v1/invoices", headers=user_b["headers"])
    assert [row["id"] for row in list_a.json()["items"]] == [str(inv_a_id)]
    assert [row["id"] for row in list_b.json()["items"]] == [str(inv_b_id)]

    dash_a = client_a.get("/api/v1/dashboard/summary", headers=user_a["headers"]).json()
    dash_b = client_b.get("/api/v1/dashboard/summary", headers=user_b["headers"]).json()
    assert dash_a["kpis"]["approved_count"] == 1
    assert dash_a["kpis"]["approved_spend_amount"] == "1100.00"
    assert dash_b["kpis"]["approved_count"] == 0
    assert dash_b["kpis"]["needs_review_count"] == 1

    audit_a = client_a.get("/api/v1/audit-events", headers=user_a["headers"]).json()["items"]
    audit_b = client_b.get("/api/v1/audit-events", headers=user_b["headers"]).json()["items"]
    assert all(ev["invoice_id"] in (None, str(inv_a_id)) for ev in audit_a)
    assert all(ev["invoice_id"] in (None, str(inv_b_id)) for ev in audit_b)
    assert str(inv_a_id) not in str(audit_b)

    # User B updates vendor name with formula payload -> CSV escapes CWE-1236 & excludes User A
    client_b.patch(
        f"/api/v1/invoices/{inv_b_id}",
        headers=user_b["headers"],
        json={"vendor_name": "=CMD|'/C calc'!A0"},
    )
    csv_a = client_a.get("/api/v1/invoices/export.csv", headers=user_a["headers"]).text
    csv_b = client_b.get("/api/v1/invoices/export.csv", headers=user_b["headers"]).text
    assert str(inv_a_id) in csv_a and str(inv_b_id) not in csv_a
    assert str(inv_b_id) in csv_b and str(inv_a_id) not in csv_b
    assert "'=CMD|'/C calc'!A0" in csv_b

    # Public demo isolation & unauthenticated access protection
    assert client_anon.get("/api/v1/dashboard/summary").status_code == 401
    assert client_anon.get("/api/v1/invoices").status_code == 401
    assert client_anon.get("/api/v1/invoices/export.csv").status_code == 401
    assert client_anon.get("/api/v1/audit-events").status_code == 401

    demo_dash = client_anon.get("/api/v1/demo/dashboard/summary")
    demo_list = client_anon.get("/api/v1/demo/invoices")
    demo_audit = client_anon.get("/api/v1/demo/audit-events")
    assert demo_dash.status_code == 200 and demo_dash.json()["mode"] == "demo"
    assert demo_list.status_code == 200 and demo_list.json()["pagination"]["total_items"] == 8
    assert demo_audit.status_code == 200
    assert str(inv_a_id) not in demo_list.text
    assert str(inv_b_id) not in demo_list.text
    assert client_anon.get(f"/api/v1/demo/invoices/{inv_a_id}").status_code == 404
    assert (
        client_a.get(
            f"/api/v1/invoices/{demo_inv_id}",
            headers=user_a["headers"],
        ).status_code
        == 404
    )


def test_pg_migrations_fresh_and_legacy_preservation() -> None:
    """Test real Alembic 0001->0003 on a fresh DB and a legacy 0002 DB with pre-existing rows."""
    base_url = make_url(get_settings().DATABASE_URL)
    admin_url = base_url.set(database="postgres")
    backend_dir = Path(__file__).resolve().parents[1]

    fresh_db = f"invoiceflow_fresh_{uuid.uuid4().hex[:8]}"
    legacy_db = f"invoiceflow_legacy_{uuid.uuid4().hex[:8]}"

    def _run_alembic(db_url_str: str, target_rev: str) -> None:
        cfg = Config(str(backend_dir / "alembic.ini"))
        cfg.set_main_option("script_location", str(backend_dir / "alembic"))
        cfg.set_main_option("sqlalchemy.url", db_url_str)
        command.upgrade(cfg, target_rev, sql=False)

    # Convert SQLAlchemy psycopg URL to plain libpq URI for psycopg.connect DDL commands
    admin_dsn = admin_url.render_as_string(hide_password=False).replace("postgresql+psycopg://", "postgresql://")

    with psycopg.connect(admin_dsn, autocommit=True) as admin_conn:
        admin_conn.execute(f'CREATE DATABASE "{fresh_db}"')
        admin_conn.execute(f'CREATE DATABASE "{legacy_db}"')

    try:
        # 1. Fresh DB: upgrade all the way to head (0003) and seed demo rows
        fresh_url = base_url.set(database=fresh_db).render_as_string(hide_password=False)
        _run_alembic(fresh_url, "head")

        fresh_engine = create_engine(fresh_url)
        try:
            with fresh_engine.connect() as conn:
                tables = {
                    row[0]
                    for row in conn.execute(
                        text(
                            "SELECT tablename FROM pg_tables "
                            "WHERE schemaname = 'public'"
                        )
                    ).fetchall()
                }
                assert {
                    "users",
                    "refresh_tokens",
                    "password_reset_tokens",
                    "vendors",
                    "invoices",
                    "audit_events",
                } <= tables
                # Fresh DB has zero synthetic legacy archive user rows
                assert conn.execute(text("SELECT COUNT(*) FROM users")).scalar() == 0
        finally:
            fresh_engine.dispose()

        # 2. Existing 0002 DB: populate live & demo rows BEFORE upgrading to 0003
        legacy_url = base_url.set(database=legacy_db).render_as_string(hide_password=False)
        _run_alembic(legacy_url, "0002_nullable_line_total")

        legacy_vendor_id = uuid.uuid4()
        legacy_invoice_id = uuid.uuid4()
        demo_vendor_id = uuid.uuid4()
        demo_invoice_id = uuid.uuid4()

        legacy_engine = create_engine(legacy_url)
        try:
            with legacy_engine.begin() as conn:
                conn.execute(
                    text(
                        "INSERT INTO vendors (id, is_demo, name, normalized_name) "
                        "VALUES (:vid, false, 'Legacy Live Vendor', 'legacy live vendor'), "
                        "(:dvid, true, 'Legacy Demo Vendor', 'legacy demo vendor')"
                    ),
                    {"vid": legacy_vendor_id, "dvid": demo_vendor_id},
                )
                conn.execute(
                    text(
                        "INSERT INTO invoices ("
                        "id, is_demo, vendor_id, status, source_type, original_filename, "
                        "mime_type, file_size_bytes, file_sha256, "
                        "invoice_number, invoice_number_normalized"
                        ") VALUES "
                        "(:iid, false, :vid, 'approved', 'upload', 'old.pdf', "
                        "'application/pdf', 1200, :sha1, 'OLD-1', 'OLD1'), "
                        "(:diid, true, :dvid, 'needs_review', 'demo_seed', 'demo.pdf', "
                        "'application/pdf', 1200, :sha2, 'DEMO-1', 'DEMO1')"
                    ),
                    {
                        "iid": legacy_invoice_id,
                        "vid": legacy_vendor_id,
                        "sha1": hashlib.sha256(b"legacy-1").hexdigest(),
                        "diid": demo_invoice_id,
                        "dvid": demo_vendor_id,
                        "sha2": hashlib.sha256(b"demo-legacy-1").hexdigest(),
                    },
                )
                conn.execute(
                    text(
                        "INSERT INTO audit_events ("
                        "id, invoice_id, is_demo, event_type, actor_type, actor_label, summary"
                        ") VALUES (:aid, :iid, false, 'invoice.approved', 'operator', "
                        "'Legacy Operator', 'Approved pre-auth')"
                    ),
                    {"aid": uuid.uuid4(), "iid": legacy_invoice_id},
                )
        finally:
            legacy_engine.dispose()

        # Run 0003 upgrade against populated 0002 database
        _run_alembic(legacy_url, "head")

        verify_engine = create_engine(legacy_url)
        TestingSession = sessionmaker(bind=verify_engine)
        try:
            with verify_engine.connect() as conn:
                legacy_owner = conn.execute(
                    text(
                        "SELECT id, email, is_active, password_hash "
                        "FROM users WHERE email = 'legacy-owner@migration.invalid'"
                    )
                ).fetchone()
                assert legacy_owner is not None
                assert legacy_owner[2] is False  # inactive
                assert legacy_owner[3] == "!LEGACY_LOCKED_UNUSABLE!"

                live_inv_owner = conn.execute(
                    text("SELECT user_id FROM invoices WHERE id = :iid"),
                    {"iid": legacy_invoice_id},
                ).scalar()
                demo_inv_owner = conn.execute(
                    text("SELECT user_id FROM invoices WHERE id = :diid"),
                    {"diid": demo_invoice_id},
                ).scalar()
                assert live_inv_owner == legacy_owner[0]
                assert demo_inv_owner is None

            # Confirm HTTP login & forgot-password never allow inactive legacy owner authentication
            app = create_app()
            mig_settings = Settings(APP_ENV="test", AUTH_SECRET=_TEST_AUTH_SECRET)
            app.dependency_overrides[get_settings] = lambda: mig_settings

            def _mig_db_dep():
                s = TestingSession()
                try:
                    yield s
                finally:
                    s.close()

            app.dependency_overrides[get_db] = _mig_db_dep
            mig_client = TestClient(app, raise_server_exceptions=False)
            assert (
                mig_client.post(
                    "/api/v1/auth/login",
                    json={
                        "email": "legacy-owner@migration.invalid",
                        "password": "!LEGACY_LOCKED_UNUSABLE!",
                    },
                ).status_code
                == 401
            )
            dev_password_reset_outbox.clear()
            assert (
                mig_client.post(
                    "/api/v1/auth/forgot-password",
                    json={"email": "legacy-owner@migration.invalid"},
                ).status_code
                == 200
            )
            assert dev_password_reset_outbox.latest_for("legacy-owner@migration.invalid") is None
        finally:
            verify_engine.dispose()
    finally:
        with psycopg.connect(admin_dsn, autocommit=True) as admin_conn:
            admin_conn.execute(f'DROP DATABASE IF EXISTS "{fresh_db}" WITH (FORCE)')
            admin_conn.execute(f'DROP DATABASE IF EXISTS "{legacy_db}" WITH (FORCE)')
