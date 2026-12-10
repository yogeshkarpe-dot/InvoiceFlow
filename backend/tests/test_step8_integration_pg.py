"""Step 8: real PostgreSQL + production SDK parsing; live AI explicitly opt-in."""

import concurrent.futures
import csv
import io
import json
import os
import uuid
from copy import deepcopy
from decimal import Decimal
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, inspect, select, text
from sqlalchemy.orm import Session

from app.api.deps import get_gemini_provider
from app.core.config import get_settings
from app.core.rate_limit import rate_limiter
from app.db.base import Base
from app.db.session import SessionLocal, engine, get_db
from app.demo.assets import build_synthetic_pdf_bytes, build_synthetic_png_bytes
from app.demo.fixtures import DEMO_FIXTURES, resolve_samples_dir
from app.main import create_app
from app.models import AuditEvent, Invoice, InvoiceDocument, User
from tests import e2e_support
from tests.e2e_support import FixtureGeminiProvider


@pytest.fixture()
def integration():
    rate_limiter.reset()
    app = create_app()
    app.dependency_overrides[get_gemini_provider] = FixtureGeminiProvider
    users = []

    def account():
        client = TestClient(app, raise_server_exceptions=False)
        response = client.post("/api/v1/auth/register", json={
            "full_name": "Step Eight Synthetic", "email": f"s8-{uuid.uuid4().hex}@test.example",
            "password": "SyntheticPass2026!",
        })
        assert response.status_code == 201
        bundle = response.json()
        users.append(uuid.UUID(bundle["user"]["id"]))
        client.headers["Authorization"] = f"Bearer {bundle['access_token']}"
        return client

    try:
        yield app, account
    finally:
        with SessionLocal() as db:
            for uid in reversed(users):
                user = db.get(User, uid)
                if user:
                    db.delete(user)
            db.commit()
        rate_limiter.reset()


def upload(client, name="valid", *, document="northstar_clean.pdf"):
    mime = "image/png" if document.endswith(".png") else "application/pdf"
    extension = ".png" if mime == "image/png" else ".pdf"
    content = build_synthetic_png_bytes(["SYNTHETIC TEST INVOICE"]) if mime == (
        "image/png") else (resolve_samples_dir() / document).read_bytes()
    return client.post("/api/v1/invoices/upload", files={
        "file": (name + extension, content, mime),
    })


def test_migrated_postgres_schema_matches_model_contract():
    inspector = inspect(engine)
    assert set(Base.metadata.tables) <= set(inspector.get_table_names())
    with engine.connect() as connection:
        assert connection.scalar(text("SELECT version_num FROM alembic_version")) == (
            "0003_user_auth_workspaces")
    for name, model in Base.metadata.tables.items():
        actual = {column["name"]: column for column in inspector.get_columns(name)}
        for column in model.columns:
            assert actual[column.name]["nullable"] == column.nullable
            if hasattr(column.type, "precision"):
                assert actual[column.name]["type"].precision == column.type.precision
                assert actual[column.name]["type"].scale == column.type.scale
            if column.server_default is not None:
                assert actual[column.name]["default"] is not None
        indexes = {index["name"]: index for index in inspector.get_indexes(name)}
        for index in model.indexes:
            assert index.name in indexes
            assert indexes[index.name]["unique"] == index.unique
        actual_fks = inspector.get_foreign_keys(name)
        for fk in model.foreign_key_constraints:
            assert any(tuple(item["constrained_columns"]) == tuple(fk.column_keys)
                       and item["referred_table"] == fk.referred_table.name for item in actual_fks)
        actual_unique = inspector.get_unique_constraints(name)
        for constraint in model.constraints:
            if constraint.__class__.__name__ == "UniqueConstraint":
                assert any(tuple(item["column_names"]) == tuple(constraint.columns.keys())
                           for item in actual_unique)


def test_sdk_parsing_correction_audit_csv_and_postgres(integration):
    _, account = integration
    client = account()
    response = upload(client, "mismatch")
    assert response.status_code == 201
    body = response.json()
    assert body["validation_status"] == "failed"
    issue = next(i for i in body["validation_issues"] if i["code"] == "TOTAL_MISMATCH")
    assert Decimal(issue["expected"]) == Decimal("29500.00")
    invoice_id = body["invoice_id"]
    path = f"/api/v1/invoices/{invoice_id}"
    assert client.post(path + "/approve", json={}).status_code == 409
    assert client.get(path + "/document").status_code == 501
    corrected = client.patch(path, json={"total_amount": "29500.00", "po_number": '=SUM(1,2)',
                                         "payment_terms": 'Café, "synthetic"'} )
    assert corrected.status_code == 200
    assert corrected.json()["validation_status"] == "passed"
    assert client.post(path + "/approve", json={}).status_code == 200
    assert client.post(path + "/approve", json={}).status_code == 200
    assert client.patch(path, json={"total_amount": "1.00"}).status_code == 409
    with SessionLocal() as db:
        invoice = db.get(Invoice, uuid.UUID(invoice_id))
        assert invoice.status == "approved"
        assert invoice.total_amount == Decimal("29500.00")
        assert Decimal(str(invoice.raw_extraction_json["total_amount"])) == Decimal("30000.00")
        assert len(invoice.line_items) == 2
        assert db.get(InvoiceDocument, invoice.id) is None
        events = db.scalars(select(AuditEvent).where(AuditEvent.invoice_id == invoice.id)).all()
        assert len([ev for ev in events if ev.event_type == "invoice.approved"]) == 1
        displayed = client.get(path + "/audit-events").json()["items"]
        assert {str(ev.id) for ev in events} == {ev["id"] for ev in displayed}
        assert all(ev["actor_label"] for ev in displayed)
        assert displayed == sorted(displayed, key=lambda ev: (ev["created_at"], ev["id"]),
                                   reverse=True)
        for mode in ("summary", "line_items"):
            exported = client.get("/api/v1/invoices/export.csv", params={
                "export_mode": mode, "status": "approved", "currency": "INR"})
            assert exported.status_code == 200
            assert "text/csv" in exported.headers["content-type"]
            assert "attachment" in exported.headers["content-disposition"]
            rows = list(csv.DictReader(io.StringIO(exported.text)))
            assert len(rows) == (1 if mode == "summary" else 2)
            assert all(row["invoice_id"] == invoice_id and row["currency"] == "INR"
                       for row in rows)
            if mode == "summary":
                assert rows[0]["total_amount"] == str(invoice.total_amount)
                assert rows[0]["po_number"] == "'=SUM(1,2)"
            else:
                assert rows[0]["unit_price"] == "10000.0000"


@pytest.mark.parametrize("name,status,code", [
    ("timeout", 504, "EXTRACTION_TIMEOUT"),
    ("quota", 429, "RATE_LIMITED"),
    ("malformed", 422, "EXTRACTION_INVALID_RESPONSE"),
])
def test_sdk_failures_leave_no_partial_invoice(integration, name, status, code):
    _, account = integration
    client = account()
    response = upload(client, name)
    assert response.status_code == status
    assert response.json()["error"]["code"] == code
    assert client.get("/api/v1/invoices").json()["pagination"]["total_items"] == 0
    assert upload(client).status_code == 201


@pytest.mark.parametrize("name,document", [
    ("valid", "northstar_clean.pdf"),
    ("eur", "cascade_supply_eur.pdf"),
    ("multipage", "metro_electrical_multipage.pdf"),
    ("image", "apex_missing_tax.png"),
    ("missing", "northstar_clean.pdf"),
])
def test_supported_documents_and_nulls_through_sdk(integration, name, document):
    _, account = integration
    client = account()
    response = upload(client, name, document=document)
    assert response.status_code == 201
    body = response.json()
    if name == "missing":
        assert body["extracted_data"]["currency"] is None
        assert body["validation_status"] == "failed"
    with SessionLocal() as db:
        invoice = db.get(Invoice, uuid.UUID(body["invoice_id"]))
        assert invoice.user_id is not None and not invoice.is_demo
        assert invoice.file_sha256 == body["metadata"]["file_sha256"]
        assert invoice.raw_extraction_json is not None


def test_concurrent_correction_and_approval_preserve_invariants(integration):
    app, account = integration
    client = account()
    response = upload(client)
    assert response.status_code == 201
    path = f"/api/v1/invoices/{response.json()['invoice_id']}"
    stamp = client.get(path).json()["updated_at"]

    def operation(action):
        with TestClient(app, raise_server_exceptions=False) as other:
            other.headers["Authorization"] = client.headers["Authorization"]
            if action == "patch":
                return other.patch(path, json={"total_amount": "999.00",
                                               "expected_updated_at": stamp}).status_code
            return other.post(path + "/approve", json={"expected_updated_at": stamp}).status_code

    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        statuses = list(pool.map(operation, ["patch", "approve"]))
    assert sorted(statuses) == [200, 409]
    final = client.get(path).json()
    assert (final["status"], final["total_amount"]) in [
        ("approved", "1540.00"), ("needs_review", "999.00")]


def test_database_unavailable_isolated_connection_returns_safe_envelope(integration):
    app, account = integration
    client = account()
    unavailable = create_engine(
        "postgresql+psycopg://synthetic@127.0.0.1:1/unavailable_e2e?connect_timeout=1")

    def disconnected():
        with Session(unavailable) as db:
            yield db

    app.dependency_overrides[get_db] = disconnected
    try:
        response = client.get("/api/v1/invoices")
        assert response.status_code == 503
        assert response.json()["error"]["code"] == "DATABASE_UNAVAILABLE"
        assert "Traceback" not in response.text
        assert "postgresql+psycopg" not in response.text
    finally:
        app.dependency_overrides.pop(get_db)
        unavailable.dispose()
    assert client.get("/api/v1/invoices").status_code == 200


def test_business_duplicates_near_distinct_and_corrections_in_postgres(integration, monkeypatch):
    _, account = integration
    client = account()
    payload = e2e_support.fixture_payload("valid")
    monkeypatch.setattr(e2e_support, "fixture_payload", lambda _: deepcopy(payload))

    def process(tag):
        return client.post("/api/v1/invoices/upload", files={"file": (
            "valid.pdf", build_synthetic_pdf_bytes([[f"SYNTHETIC {tag}"]]), "application/pdf")})

    first = process("first")
    assert first.status_code == 201
    # Unique business identity is a 409; it cannot enter an override workflow.
    assert process("same business fields, different document").status_code == 409
    payload["invoice_number"] = "STEP8-NEAR"
    near = process("near document")
    assert near.status_code == 201
    assert near.json()["duplicate_status"] == "potential_duplicate"
    assert any(item["signal_type"] == "near_duplicate" for item in near.json()["duplicate_details"])
    payload["invoice_number"] = "STEP8-DISTINCT"
    payload["invoice_date"] = "2026-11-25"
    distinct = process("distinct document")
    assert distinct.status_code == 201
    assert distinct.json()["duplicate_status"] == "none"
    path = f"/api/v1/invoices/{distinct.json()['invoice_id']}"
    updated = client.patch(path, json={"invoice_date": "2026-11-16"})
    assert updated.status_code == 200
    assert updated.json()["duplicate_status"] == "potential_duplicate"
    assert client.post(path + "/approve", json={}).status_code == 409
    override = client.post(path + "/approve", json={"confirm_duplicate_override": True,
                         "duplicate_override_reason": "Verified distinct synthetic invoice"})
    assert override.status_code == 200


@pytest.mark.parametrize("field,value", [
    ("invoice_date", "2026-13-40"), ("currency", "US"), ("total_amount", "not-money"),
])
def test_invalid_sdk_domain_fields_are_not_persisted(integration, monkeypatch, field, value):
    _, account = integration
    client = account()
    payload = e2e_support.fixture_payload("valid")
    payload[field] = value
    monkeypatch.setattr(e2e_support, "fixture_payload", lambda _: deepcopy(payload))
    response = upload(client)
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "EXTRACTION_INVALID_RESPONSE"
    assert client.get("/api/v1/invoices").json()["pagination"]["total_items"] == 0


@pytest.mark.parametrize("stage", ["extraction", "correction", "approval"])
def test_required_audit_failure_rolls_back_business_transaction(integration, monkeypatch, stage):
    from app.services import extraction_persistence, invoice_approval, invoice_workflow

    _, account = integration
    client = account()

    def fail_audit(*args, **kwargs):
        raise RuntimeError("Synthetic audit write failure")

    if stage == "extraction":
        monkeypatch.setattr(extraction_persistence, "record_audit_event", fail_audit)
        assert upload(client).status_code == 500
        assert client.get("/api/v1/invoices").json()["pagination"]["total_items"] == 0
        return
    response = upload(client)
    assert response.status_code == 201
    path = f"/api/v1/invoices/{response.json()['invoice_id']}"
    original = client.get(path).json()
    if stage == "correction":
        monkeypatch.setattr(invoice_workflow, "record_audit_event", fail_audit)
        response = client.patch(path, json={"total_amount": "999.00"})
    else:
        monkeypatch.setattr(invoice_approval, "record_audit_event", fail_audit)
        response = client.post(path + "/approve", json={})
    assert response.status_code == 500
    after = client.get(path).json()
    assert after["total_amount"] == original["total_amount"]
    assert after["status"] == original["status"]
    assert after["audit_events"] == original["audit_events"]


def test_simultaneous_approvals_are_idempotent_in_postgres(integration):
    app, account = integration
    client = account()
    response = upload(client)
    assert response.status_code == 201
    path = f"/api/v1/invoices/{response.json()['invoice_id']}"

    def approve(_):
        with TestClient(app, raise_server_exceptions=False) as other:
            return other.post(path + "/approve", headers={
                "Authorization": client.headers["Authorization"]}, json={}).status_code

    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        assert list(pool.map(approve, range(2))) == [200, 200]
    final = client.get(path).json()
    assert final["status"] == "approved"
    assert len([event for event in final["audit_events"]
                if event["event_type"] == "invoice.approved"]) == 1


def test_openapi_upload_and_frontend_contract(integration):
    app, _ = integration
    schema = app.openapi()
    paths = schema["paths"]
    upload_schema = paths["/api/v1/invoices/upload"]["post"]
    assert "multipart/form-data" in upload_schema["requestBody"]["content"]
    assert "201" in upload_schema["responses"]
    assert "patch" in paths["/api/v1/invoices/{invoice_id}"]
    assert "post" in paths["/api/v1/invoices/{invoice_id}/approve"]
    assert "get" in paths["/api/v1/invoices/export.csv"]


@pytest.mark.skipif(os.environ.get("RUN_LIVE_GEMINI") != "1",
                    reason="Opt-in only: set RUN_LIVE_GEMINI=1; consumes one real request")
def test_live_gemini_smoke_schema_persistence_validation(integration):
    if not get_settings().GEMINI_API_KEY.strip():
        pytest.skip("GEMINI_API_KEY is not configured")
    app, account = integration
    app.dependency_overrides.pop(get_gemini_provider)
    client = account()
    response = upload(client)
    observation = {
        "http_status": response.status_code,
        "model": get_settings().GEMINI_MODEL,
        "fixture": "samples/northstar_clean.pdf",
    }
    if response.status_code == 201:
        observation["extracted_data"] = response.json()["extracted_data"]
        observation["validation_status"] = response.json()["validation_status"]
        observation["validation_issues"] = response.json()["validation_issues"]
    else:
        observation["error_code"] = response.json().get("error", {}).get("code")
    evidence = (
        Path(__file__).resolve().parents[2] / ".integration" / "gemini-smoke-observation.json"
    )
    evidence.parent.mkdir(parents=True, exist_ok=True)
    evidence.write_text(json.dumps(observation, indent=2), encoding="utf-8")
    assert response.status_code == 201, "Live provider request failed (inspect sanitized API error)"
    extracted = response.json()["extracted_data"]
    expected = DEMO_FIXTURES["northstar-clean"].extracted_data
    assert extracted["invoice_number"] == expected.invoice_number
    assert extracted["vendor_name"] == expected.vendor_name
    assert extracted["invoice_date"] == expected.invoice_date.isoformat()
    assert extracted["currency"] == expected.currency
    for field in ("subtotal_amount", "tax_amount", "total_amount"):
        assert Decimal(extracted[field]) == getattr(expected, field)
    assert len(extracted["line_items"]) == len(expected.line_items)
    for actual, wanted in zip(extracted["line_items"], expected.line_items, strict=True):
        for field in ("quantity", "unit_price", "line_total"):
            assert Decimal(actual[field]) == getattr(wanted, field)
    assert response.json()["validation_status"] == "passed"
    with SessionLocal() as db:
        stored = db.get(Invoice, uuid.UUID(response.json()["invoice_id"]))
        assert stored.total_amount == expected.total_amount
        assert len(stored.line_items) == len(expected.line_items)
        assert stored.validation_status == "passed"
        assert stored.raw_extraction_json is not None
        observation["postgres_verified"] = True
    evidence.write_text(json.dumps(observation, indent=2), encoding="utf-8")
