from fastapi import APIRouter
from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError

from app.core.errors import AppError
from app.db import session as db_session
from app.main import create_app


def test_health_endpoint_ok(client: TestClient, monkeypatch) -> None:
    monkeypatch.setattr("app.api.routes.health.check_db_health", lambda: "ok")
    monkeypatch.setattr("app.api.routes.health.check_demo_seeded", lambda: False)
    response = client.get("/api/v1/health")

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["database"] == "ok"
    assert payload["demo_seeded"] is False
    assert isinstance(payload["gemini_configured"], bool)
    assert payload["timestamp"]


def test_health_endpoint_degrades_gracefully_when_db_unavailable(
    client: TestClient,
    monkeypatch,
) -> None:
    class FailingEngine:
        def connect(self):
            raise OperationalError("SELECT 1", {}, Exception("connection refused"))

    monkeypatch.setattr(db_session, "engine", FailingEngine())
    response = client.get("/api/v1/health")

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["database"] == "unavailable"


def test_cors_allows_configured_origin_and_blocks_unknown(client: TestClient, monkeypatch) -> None:
    monkeypatch.setattr("app.api.routes.health.check_db_health", lambda: "ok")

    allowed = client.get(
        "/api/v1/health",
        headers={"Origin": "http://localhost:5173"},
    )
    assert allowed.status_code == 200
    assert allowed.headers.get("access-control-allow-origin") == "http://localhost:5173"

    blocked = client.get(
        "/api/v1/health",
        headers={"Origin": "https://evil.example.com"},
    )
    assert blocked.status_code == 200
    assert "access-control-allow-origin" not in blocked.headers


def test_not_found_returns_standard_error_envelope(client: TestClient) -> None:
    response = client.get("/api/v1/nonexistent")

    assert response.status_code == 404
    assert response.json() == {
        "error": {
            "code": "NOT_FOUND",
            "message": "Not Found",
            "details": None,
        }
    }


def test_app_error_and_unhandled_error_return_standard_envelope() -> None:
    app = create_app()
    test_router = APIRouter()

    @test_router.get("/boom-app")
    def boom_app() -> None:
        raise AppError(
            status_code=409,
            code="CONFLICT",
            message="State conflict",
            details={"reason": "test"},
        )

    @test_router.get("/boom-unhandled")
    def boom_unhandled() -> None:
        raise RuntimeError("secret connection string should never leak")

    app.include_router(test_router, prefix="/api/v1")
    client = TestClient(app, raise_server_exceptions=False)

    app_resp = client.get("/api/v1/boom-app")
    assert app_resp.status_code == 409
    assert app_resp.json() == {
        "error": {
            "code": "CONFLICT",
            "message": "State conflict",
            "details": {"reason": "test"},
        }
    }

    unhandled_resp = client.get("/api/v1/boom-unhandled")
    assert unhandled_resp.status_code == 500
    assert unhandled_resp.json() == {
        "error": {
            "code": "INTERNAL_ERROR",
            "message": "An unexpected internal error occurred.",
            "details": None,
        }
    }
    assert "secret connection string" not in unhandled_resp.text


def test_health_reports_safe_db_issue_without_leaking_credentials(
    client: TestClient,
    monkeypatch,
) -> None:
    class AuthFailingEngine:
        def connect(self):
            raise OperationalError(
                "SELECT 1",
                {},
                Exception(
                    'FATAL: password authentication failed for user "postgres" '
                    "with SuperSecret@123"
                ),
            )

    monkeypatch.setattr(db_session, "engine", AuthFailingEngine())
    response = client.get("/api/v1/health")

    assert response.status_code == 200
    payload = response.json()
    assert payload["database"] == "unavailable"
    assert payload["database_issue"] == "authentication_failed"
    assert "SuperSecret" not in response.text


def test_operational_error_returns_503_database_unavailable_without_secrets() -> None:
    app = create_app()
    test_router = APIRouter()

    @test_router.get("/boom-db")
    def boom_db() -> None:
        raise OperationalError(
            "SELECT * FROM users",
            {},
            Exception(
                'connection to server at "127.0.0.1", port 5432 failed: '
                'FATAL: password authentication failed for user "postgres"'
            ),
        )

    app.include_router(test_router, prefix="/api/v1")
    client = TestClient(app, raise_server_exceptions=False)

    resp = client.get("/api/v1/boom-db")
    assert resp.status_code == 503
    body = resp.json()
    assert body["error"]["code"] == "DATABASE_UNAVAILABLE"
    assert body["error"]["details"]["reason"] == "authentication_failed"
    assert "backend/.env" in body["error"]["details"]["hint"]
    assert "FATAL:" not in resp.text


def test_safe_db_target_redaction_and_env_resolution(monkeypatch, capsys) -> None:
    from pathlib import Path

    from alembic.config import Config

    from alembic import command
    from app.core.config import BACKEND_DIR, Settings, get_settings

    masked = db_session.format_safe_db_target(
        "postgresql+psycopg://postgres:VerySecret%40Pass@localhost:5432/invoiceflow"
    )
    assert masked == "postgresql+psycopg://postgres:***@localhost:5432/invoiceflow"
    assert "VerySecret" not in masked

    assert Path(BACKEND_DIR / "app" / "core" / "config.py").exists()
    monkeypatch.chdir(BACKEND_DIR.parent)
    settings = Settings(
        DATABASE_URL="postgresql://postgres:p%40ss%23word@localhost:5432/invoiceflow"
    )
    assert (
        settings.DATABASE_URL
        == "postgresql+psycopg://postgres:p%40ss%23word@localhost:5432/invoiceflow"
    )
    assert (
        settings.safe_database_target
        == "postgresql+psycopg://postgres:***@localhost:5432/invoiceflow"
    )

    legacy_scheme = Settings(
        DATABASE_URL="postgres://postgres:p%40ss@localhost:5432/invoiceflow"
    )
    assert (
        legacy_scheme.DATABASE_URL
        == "postgresql+psycopg://postgres:p%40ss@localhost:5432/invoiceflow"
    )

    # Empty string COOKIE_SECURE= in .env must parse cleanly to None instead of crashing Settings()
    env_like = Settings(COOKIE_SECURE="")  # type: ignore[arg-type]
    assert env_like.COOKIE_SECURE is None
    assert env_like.refresh_cookie_secure is False

    # Verify alembic/env.py resolves percent-encoded passwords cleanly without ConfigParser errors
    encoded_url = "postgresql+psycopg://postgres:p%40ss%23word@localhost:5432/invoiceflow"
    monkeypatch.setenv("DATABASE_URL", encoded_url)
    get_settings.cache_clear()
    try:
        cfg = Config(str(BACKEND_DIR / "alembic.ini"))
        cfg.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
        command.upgrade(cfg, "head", sql=True)
        sql_output = capsys.readouterr().out
        assert "CREATE TABLE users" in sql_output
    finally:
        get_settings.cache_clear()

