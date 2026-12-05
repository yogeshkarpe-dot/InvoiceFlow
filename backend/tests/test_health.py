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
