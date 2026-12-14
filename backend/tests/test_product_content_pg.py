"""Product capability and attention-list regressions over isolated PostgreSQL."""

from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.db.session import SessionLocal
from app.models import Invoice
from tests.test_step8_integration_pg import integration as integration_fixture
from tests.test_step8_integration_pg import upload

integration = integration_fixture


@pytest.mark.parametrize(
    "environment,smtp,live,recovery",
    [("production", "", False, False), ("production", "mail.example", False, True),
     ("development", "", True, True)],
)
def test_capabilities_describe_policy_without_exposing_configuration(
    monkeypatch, environment, smtp, live, recovery
):
    from app.api.routes.health import get_health

    monkeypatch.setattr("app.api.routes.health.check_db_health", lambda: "ok")
    monkeypatch.setattr("app.api.routes.health.check_demo_seeded", lambda: True)
    result = get_health(SimpleNamespace(
        APP_ENV=environment, SMTP_HOST=smtp, LIVE_EXTRACTION_ENABLED=live,
        GEMINI_API_KEY="synthetic-test-key-not-a-real-credential",
    )).model_dump()
    assert result["password_recovery_available"] is recovery
    assert result["live_extraction_enabled"] is live
    assert "SMTP_HOST" not in result
    assert "GEMINI_API_KEY" not in result


def test_demo_attention_destination_matches_kpi_and_paging(integration):
    app, _ = integration
    public = TestClient(app)
    summary = public.get("/api/v1/demo/dashboard/summary").json()
    all_rows = public.get("/api/v1/demo/invoices?page_size=100").json()["items"]
    expected = {
        r["id"]
        for r in all_rows
        if r["validation_status"] == "failed" or r["duplicate_status"] == "potential_duplicate"
    }
    first = public.get("/api/v1/demo/invoices?flagged=true&page_size=1").json()
    second = public.get("/api/v1/demo/invoices?flagged=true&page_size=1&page=2").json()
    assert (
        first["pagination"]["total_items"]
        == summary["kpis"]["flagged_issues_count"]
        == len(expected)
    )
    assert {r["id"] for r in first["items"] + second["items"]} == expected
    assert any(
        r["duplicate_status"] == "potential_duplicate" for r in first["items"] + second["items"]
    )
    assert (
        public.get("/api/v1/demo/invoices?flagged=true&date_from=2099-01-01").json()["items"] == []
    )


def test_attention_union_counts_each_invoice_once_and_is_owner_scoped(integration):
    _, account = integration
    owner, other = account(), account()
    result = upload(owner)
    assert result.status_code == 201
    invoice_id = result.json()["invoice_id"]
    with SessionLocal() as db:
        invoice = db.scalar(select(Invoice).where(Invoice.id == invoice_id))
        invoice.validation_status = "failed"
        invoice.duplicate_status = "potential_duplicate"
        db.commit()
    assert other.get("/api/v1/invoices?flagged=true").json()["pagination"]["total_items"] == 0
    for status in ["needs_review", "approved", "rejected"]:
        with SessionLocal() as db:
            invoice = db.scalar(select(Invoice).where(Invoice.id == invoice_id))
            invoice.status = status
            db.commit()
        response = owner.get(
            "/api/v1/invoices", params={"flagged": "true", "status": status, "currency": "USD"}
        )
        assert response.status_code == 200
        assert [r["id"] for r in response.json()["items"]] == [invoice_id]
        assert response.json()["pagination"]["total_items"] == 1
    assert owner.get("/api/v1/invoices?flagged=true&currency=EUR").json()["items"] == []
    csv = owner.get("/api/v1/invoices/export.csv?flagged=true")
    assert csv.status_code == 200
    assert invoice_id in csv.text
