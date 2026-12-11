"""Production policy rehearsal over HTTPS ASGI with isolated PostgreSQL and synthetic bytes.

TLS certificates/provider networking are deployment acceptance checks, not simulated here.
"""
import uuid

from fastapi.testclient import TestClient

from app.api.deps import get_gemini_provider
from app.core.config import get_settings
from app.core.rate_limit import rate_limiter
from app.db.session import SessionLocal
from app.main import create_app
from app.models import User
from tests.e2e_support import FixtureGeminiProvider
from tests.test_step9_security import production_settings


def test_production_https_sessions_demo_and_fixture_review(monkeypatch):
    settings = production_settings()
    monkeypatch.setattr("app.main.get_settings", lambda: settings)
    app = create_app()
    app.dependency_overrides[get_settings] = lambda: settings
    rate_limiter.reset()
    email = f"deploy-{uuid.uuid4().hex}@example.com"
    password = "SyntheticPass2026!"
    user_id = None
    with TestClient(app, base_url="https://app.example") as client:
        client.headers["X-Invoiceflow-Proxy-Secret"] = settings.PROXY_SHARED_SECRET
        try:
            health = client.get("/api/v1/health").json()
            assert health["database"] == "ok" and health["demo_seeded"]
            assert health["gemini_configured"] is False
            assert client.get("/api/v1/demo/invoices").json()["items"]
            sample = client.post("/api/v1/demo/extract-sample",
                                 json={"sample_key": "northstar-clean"})
            assert sample.status_code == 200
            assert sample.json()["metadata"]["provider"] == "demo"
            response = client.post("/api/v1/auth/register", json={
                "email": email, "full_name": "Synthetic Deployment", "password": password})
            assert response.status_code == 201
            user_id = uuid.UUID(response.json()["user"]["id"])
            cookies = response.headers.get_list("set-cookie")
            assert len(cookies) == 2
            assert all("Secure" in cookie and "SameSite=lax" in cookie for cookie in cookies)
            assert all("Domain=" not in cookie for cookie in cookies)
            assert "HttpOnly" in cookies[0] and "Path=/api/v1/auth" in cookies[0]
            assert client.get("/api/v1/invoices").status_code == 401
            csrf = client.cookies[settings.CSRF_COOKIE_NAME]
            assert client.post("/api/v1/auth/refresh", headers={
                "X-CSRF-Token": csrf}).status_code == 403
            restored = client.post("/api/v1/auth/refresh", headers={
                "X-CSRF-Token": csrf, "Origin": "https://app.example"})
            assert restored.status_code == 200
            client.headers["Authorization"] = "Bearer " + restored.json()["access_token"]
            assert client.get("/api/v1/auth/session").json()["authenticated"] is True
            from app.demo.fixtures import resolve_samples_dir
            content = (resolve_samples_dir() / "northstar_clean.pdf").read_bytes()
            def upload():
                return client.post("/api/v1/invoices/upload", files={
                    "file": ("valid.pdf", content, "application/pdf")})
            # Actual production adapter must fail closed before SDK/network access.
            assert upload().json()["error"]["code"] == "LIVE_EXTRACTION_DISABLED"
            # Only the test app substitutes deterministic SDK output to rehearse review.
            app.dependency_overrides[get_gemini_provider] = FixtureGeminiProvider
            created = upload()
            assert created.status_code == 201
            path = "/api/v1/invoices/" + created.json()["invoice_id"]
            assert client.get(path).status_code == 200
            assert client.get(path + "/document").status_code == 501
            assert client.post(path + "/approve", json={}).status_code == 200
            assert client.get("/api/v1/invoices/export.csv").headers[
                "content-type"].startswith("text/csv")
            changed = client.post("/api/v1/auth/change-password", json={
                "current_password": password, "new_password": "SyntheticChanged2026!"})
            assert changed.status_code == 200
            client.headers["Authorization"] = "Bearer " + changed.json()["access_token"]
            csrf = client.cookies[settings.CSRF_COOKIE_NAME]
            assert client.post("/api/v1/auth/logout", headers={
                "X-CSRF-Token": csrf, "Origin": "https://app.example"}).status_code == 200
            client.headers.pop("Authorization")
            assert client.post("/api/v1/auth/login", json={
                "email": email, "password": "SyntheticChanged2026!"}).status_code == 200
        finally:
            if user_id:
                with SessionLocal() as db:
                    db.delete(db.get(User, user_id))
                    db.commit()
            rate_limiter.reset()
