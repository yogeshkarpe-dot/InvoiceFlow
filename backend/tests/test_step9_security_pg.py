"""Additional real PostgreSQL authorization and release-resource regressions."""

import smtplib
import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select

from app.api.deps import get_password_reset_notifier
from app.core.config import get_settings
from app.core.errors import AppError
from app.core.security import hash_token
from app.db.session import SessionLocal
from app.models import Invoice, RefreshToken
from app.services.invoice_workflow import list_invoices_for_workspace
from app.services.password_reset_notifier import SmtpOrOutboxPasswordResetNotifier
from tests.test_step8_integration_pg import integration as step8_integration_fixture
from tests.test_step8_integration_pg import upload

integration = step8_integration_fixture


def test_private_update_mass_assignment_and_cross_account_profile(integration):
    _, account = integration
    a, b = account(), account()
    aid = a.get("/api/v1/auth/profile").json()["id"]
    bid = b.get("/api/v1/auth/profile").json()["id"]
    original_name = a.get("/api/v1/auth/profile").json()["full_name"]
    response = upload(a)
    assert response.status_code == 201
    invoice_id = response.json()["invoice_id"]
    path = f"/api/v1/invoices/{invoice_id}"
    changed = a.patch(path, json={"user_id": bid, "is_demo": True, "status": "approved",
                                 "raw_extraction_json": {"total_amount": "0.00"}})
    assert changed.status_code == 200
    assert changed.json()["status"] == "needs_review"
    assert changed.json()["is_demo"] is False
    assert b.get(path).status_code == 404
    assert b.patch("/api/v1/auth/profile", json={
        "full_name": "Synthetic B Updated", "user_id": aid, "is_active": False,
        "token_version": 999, "email": "attacker@example.test"}).status_code == 200
    assert a.get("/api/v1/auth/profile").json()["full_name"] == original_name
    assert b.get("/api/v1/auth/profile").json()["full_name"] == "Synthetic B Updated"
    with SessionLocal() as db:
        stored = db.get(Invoice, uuid.UUID(invoice_id))
        assert str(stored.user_id) == aid
        assert str(stored.raw_extraction_json["total_amount"]) != "0.00"


def test_expired_refresh_revoked_and_csrf_origin_required(integration):
    _, account = integration
    client = account()
    settings = get_settings()
    raw = client.cookies.get(settings.REFRESH_COOKIE_NAME)
    csrf = client.cookies.get(settings.CSRF_COOKIE_NAME)
    assert client.post("/api/v1/auth/refresh", headers={"X-CSRF-Token": csrf}).status_code == 403
    with SessionLocal() as db:
        row = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_token(raw)))
        row.expires_at = datetime.now(UTC) - timedelta(seconds=1)
        db.commit()
    expired = client.post("/api/v1/auth/refresh", headers={
        "X-CSRF-Token": csrf, "Origin": settings.trusted_frontend_base_url_clean})
    assert expired.status_code == 401
    with SessionLocal() as db:
        row = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_token(raw)))
        assert row.revoked_at is not None


def test_expanded_csv_limit_is_checked_before_loading_rows(integration):
    _, account = integration
    client = account()
    owner = uuid.UUID(client.get("/api/v1/auth/profile").json()["id"])
    assert upload(client).status_code == 201
    with SessionLocal() as db:
        with pytest.raises(AppError) as limited:
            list_invoices_for_workspace(db, is_demo=False, user_id=owner, paginate=False,
                                        include_line_items=True, max_rows=1)
        assert limited.value.code == "EXPORT_LIMIT_EXCEEDED"
        rows, total = list_invoices_for_workspace(db, is_demo=False, user_id=owner,
                                                  paginate=False, max_rows=1)
        assert len(rows) == total == 1


@pytest.mark.parametrize("token", ["invalid-token", "a.b.c", "Bearer ", "eyJhbGciOiJub25lIn0.e30."])
def test_malformed_or_unsigned_tokens_rejected(integration, token):
    app, _ = integration
    from fastapi.testclient import TestClient
    client = TestClient(app, raise_server_exceptions=False)
    response = client.get("/api/v1/invoices", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 401


def test_smtp_outage_does_not_reveal_registered_account(integration, monkeypatch):
    app, account = integration
    client = account()
    email = client.get("/api/v1/auth/profile").json()["email"]
    notifier = SmtpOrOutboxPasswordResetNotifier(
        get_settings().model_copy(update={"SMTP_HOST": "smtp.invalid"}))
    def unavailable(_message):
        raise smtplib.SMTPException("SYNTHETIC_PRIVATE_SMTP_DIAGNOSTIC")
    monkeypatch.setattr(notifier, "_send_via_smtp", unavailable)
    app.dependency_overrides[get_password_reset_notifier] = lambda: notifier
    known = client.post("/api/v1/auth/forgot-password", json={"email": email})
    unknown = client.post("/api/v1/auth/forgot-password", json={"email": "absent@test.example"})
    assert known.status_code == unknown.status_code == 200
    assert known.json() == unknown.json()
