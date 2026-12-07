import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, select

from app.core.config import Settings, get_settings
from app.core.rate_limit import rate_limiter
from app.db.session import SessionLocal, get_db
from app.demo.assets import SEEDED_DEMO_ASSET_SPECS
from app.demo.fixtures import DEMO_FIXTURES
from app.demo.seed import seed_demo_data
from app.main import create_app
from app.models import AuditEvent, Invoice, RefreshToken, User, Vendor


@pytest.fixture()
def pg_step710_env():
    """Run Step 7.10 account profile, password security, and demo asset tests against PG18."""
    rate_limiter.reset()
    test_settings = Settings(
        APP_ENV="test",
        AUTH_SECRET="step710-pg-secret-0123456789abcdef0123456789abcdef0123456",
        CORS_ORIGINS="http://localhost:5173",
        TRUSTED_ORIGINS="http://localhost:5173",
        COOKIE_SECURE=False,
    )
    app = create_app()
    app.dependency_overrides[get_settings] = lambda: test_settings

    def _pg_db():
        db = SessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _pg_db

    with SessionLocal() as seed_db:
        seed_demo_data(seed_db)

    created_user_ids: list[uuid.UUID] = []
    client = TestClient(app, raise_server_exceptions=False)
    try:
        yield client, created_user_ids, test_settings
    finally:
        with SessionLocal() as db:
            for uid in created_user_ids:
                db.execute(delete(AuditEvent).where(AuditEvent.user_id == uid))
                db.execute(delete(Invoice).where(Invoice.user_id == uid))
                db.execute(delete(Vendor).where(Vendor.user_id == uid))
                db.execute(delete(RefreshToken).where(RefreshToken.user_id == uid))
                db.execute(delete(User).where(User.id == uid))
            db.commit()


def _register_user(client: TestClient, created_user_ids: list[uuid.UUID], label: str) -> dict:
    suffix = uuid.uuid4().hex[:8]
    email = f"s710-{label}-{suffix}@example.com"
    password = "StartPassword1!"
    resp = client.post(
        "/api/v1/auth/register",
        json={"full_name": f"Original {label}", "email": email, "password": password},
    )
    assert resp.status_code == 201
    data = resp.json()
    uid = uuid.UUID(data["user"]["id"])
    created_user_ids.append(uid)
    return {
        "id": uid,
        "email": email,
        "password": password,
        "token": data["access_token"],
        "headers": {"Authorization": f"Bearer {data['access_token']}"},
    }


def test_profile_get_patch_validation_restricted_fields_and_audit(pg_step710_env) -> None:
    client, created_user_ids, _ = pg_step710_env
    user = _register_user(client, created_user_ids, "prof")

    # Unauthenticated profile access is rejected cleanly
    assert client.get("/api/v1/auth/profile").status_code == 401
    assert (
        client.patch("/api/v1/auth/profile", json={"full_name": "Anon Hack"}).status_code
        == 401
    )

    # Canonical profile fetch
    get_resp = client.get("/api/v1/auth/profile", headers=user["headers"])
    assert get_resp.status_code == 200
    body = get_resp.json()
    assert body["email"] == user["email"]
    assert body["full_name"] == "Original prof"
    assert body["is_active"] is True
    assert body["created_at"] is not None
    assert body["password_updated_at"] is not None

    # Invalid profile updates rejected cleanly with 422
    for bad_name in ("A", "   ", "X" * 121):
        bad_resp = client.patch(
            "/api/v1/auth/profile",
            headers=user["headers"],
            json={"full_name": bad_name},
        )
        assert bad_resp.status_code == 422

    # Attempted modification of restricted fields cannot mutate email/id/is_active/token_version
    with SessionLocal() as db:
        before_row = db.scalar(select(User).where(User.id == user["id"]))
        assert before_row is not None
        before_tv = before_row.token_version
        before_hash = before_row.password_hash

    patch_resp = client.patch(
        "/api/v1/auth/profile",
        headers=user["headers"],
        json={
            "full_name": "  Elena   Vance-Rivera  ",
            "email": "hijack@evil.example",
            "id": str(uuid.uuid4()),
            "is_active": False,
            "token_version": 999,
        },
    )
    assert patch_resp.status_code == 200
    patched = patch_resp.json()
    assert patched["full_name"] == "Elena Vance-Rivera"
    assert patched["email"] == user["email"]
    assert patched["id"] == str(user["id"])
    assert patched["is_active"] is True

    with SessionLocal() as db:
        after_row = db.scalar(select(User).where(User.id == user["id"]))
        assert after_row is not None
        assert after_row.token_version == before_tv
        assert after_row.password_hash == before_hash
        audit_ev = db.scalar(
            select(AuditEvent).where(
                AuditEvent.user_id == user["id"],
                AuditEvent.event_type == "auth.profile_updated",
            )
        )
        assert audit_ev is not None
        assert audit_ev.metadata_json["changed_fields"]["full_name"] == {
            "before": "Original prof",
            "after": "Elena Vance-Rivera",
        }


def test_change_password_policy_session_rotation_and_audit(pg_step710_env) -> None:
    client_1, created_user_ids, settings = pg_step710_env
    user = _register_user(client_1, created_user_ids, "pw")

    # Wrong current password rejected cleanly with 401
    wrong_cur = client_1.post(
        "/api/v1/auth/change-password",
        headers=user["headers"],
        json={"current_password": "WrongPassword9!", "new_password": "NewStrongPass2!"},
    )
    assert wrong_cur.status_code == 401
    assert wrong_cur.json()["error"]["code"] == "INVALID_CREDENTIALS"

    # Weak new passwords rejected cleanly with 422
    for weak in ("short1", "onlyletters", "12345678"):
        weak_resp = client_1.post(
            "/api/v1/auth/change-password",
            headers=user["headers"],
            json={"current_password": user["password"], "new_password": weak},
        )
        assert weak_resp.status_code == 422

    # Same password rejected with PASSWORD_SAME_AS_CURRENT
    same_resp = client_1.post(
        "/api/v1/auth/change-password",
        headers=user["headers"],
        json={"current_password": user["password"], "new_password": user["password"]},
    )
    assert same_resp.status_code == 422
    assert same_resp.json()["error"]["code"] == "PASSWORD_SAME_AS_CURRENT"

    # Second concurrent session simulates another browser device
    client_2 = TestClient(client_1.app, raise_server_exceptions=False)
    l2 = client_2.post(
        "/api/v1/auth/login",
        json={"email": user["email"], "password": user["password"]},
    )
    assert l2.status_code == 200
    tok_2 = l2.json()["access_token"]
    csrf_2 = client_2.cookies.get(settings.CSRF_COOKIE_NAME) or ""

    # Valid password change rotates active session tokens & bumps token_version
    ok_resp = client_1.post(
        "/api/v1/auth/change-password",
        headers=user["headers"],
        json={"current_password": user["password"], "new_password": "NewStrongPass2!"},
    )
    assert ok_resp.status_code == 200
    rotated_bundle = ok_resp.json()
    new_access = rotated_bundle["access_token"]
    assert new_access != user["token"]

    # Other device access token & refresh cookie immediately rejected (401)
    assert (
        client_2.get(
            "/api/v1/auth/profile",
            headers={"Authorization": f"Bearer {tok_2}"},
        ).status_code
        == 401
    )
    assert (
        client_2.post(
            "/api/v1/auth/refresh",
            headers={"Origin": "http://localhost:5173", "X-CSRF-Token": csrf_2},
        ).status_code
        == 401
    )

    # New session refresh & login with new password work; old password fails
    csrf_1 = client_1.cookies.get(settings.CSRF_COOKIE_NAME) or ""
    ref_1 = client_1.post(
        "/api/v1/auth/refresh",
        headers={"Origin": "http://localhost:5173", "X-CSRF-Token": csrf_1},
    )
    assert ref_1.status_code == 200

    assert (
        client_2.post(
            "/api/v1/auth/login",
            json={"email": user["email"], "password": user["password"]},
        ).status_code
        == 401
    )
    assert (
        client_2.post(
            "/api/v1/auth/login",
            json={"email": user["email"], "password": "NewStrongPass2!"},
        ).status_code
        == 200
    )


def test_all_demo_seed_and_sample_assets_render_safely_without_404(pg_step710_env) -> None:
    client, _, _ = pg_step710_env

    # Every seeded demo asset_key & interactive sample_key serves valid PDF/PNG bytes cleanly
    for key, (expected_mime, _, _) in SEEDED_DEMO_ASSET_SPECS.items():
        resp = client.get(f"/api/v1/demo/assets/{key}")
        assert resp.status_code == 200, key
        assert resp.headers["content-type"].startswith(expected_mime)
        assert resp.headers["x-content-type-options"] == "nosniff"
        assert resp.headers["content-security-policy"] == "default-src 'none'; sandbox"
        if expected_mime == "image/png":
            assert resp.content.startswith(b"\x89PNG\r\n\x1a\n")
        else:
            assert resp.content.startswith(b"%PDF-1.")

    for key in DEMO_FIXTURES:
        resp = client.get(f"/api/v1/demo/assets/{key}")
        assert resp.status_code == 200
        assert resp.content.startswith(b"%PDF-1.")

    assert client.get("/api/v1/demo/assets/nonexistent-asset").status_code == 404
