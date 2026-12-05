import hashlib
import uuid
from collections.abc import Generator
from datetime import UTC, date, datetime
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.deps import get_gemini_provider
from app.core.config import Settings, get_settings
from app.core.rate_limit import rate_limiter
from app.db.base import Base
from app.db.normalization import normalize_invoice_number, normalize_vendor_name
from app.db.session import get_db
from app.demo.fixtures import resolve_samples_dir
from app.main import create_app
from app.models import (
    AuditActorType,
    AuditEvent,
    DuplicateStatus,
    Invoice,
    InvoiceLineItem,
    InvoiceStatus,
    SourceType,
    ValidationStatus,
    Vendor,
)
from app.schemas.extraction import ExtractedInvoiceData, ExtractedLineItem
from app.services import invoice_approval, invoice_workflow
from app.services.duplicate import detect_duplicates
from app.services.extraction_provider import ExtractionProvider, ProviderExtractionOutput


@compiles(PG_UUID, "sqlite")
def _compile_pg_uuid_sqlite(type_, compiler, **kw):  # pragma: no cover - test dialect shim
    return "CHAR(36)"


@compiles(JSONB, "sqlite")
def _compile_jsonb_sqlite(type_, compiler, **kw):  # pragma: no cover - test dialect shim
    return "JSON"


@pytest.fixture()
def sqlite_db() -> Generator[Session, None, None]:
    """Spin up an isolated in-memory SQLite DB mirroring ORM constraints & relationships."""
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

    # Strip PostgreSQL-only server_defaults (gen_random_uuid, ::jsonb) on test DDL only
    saved_defaults: list[tuple[object, object]] = []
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

    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    db = TestingSession()
    try:
        yield db
    finally:
        db.close()
        engine.dispose()


class _ProgrammableGeminiProvider(ExtractionProvider):
    provider_name = "gemini"

    def __init__(self) -> None:
        self.next_payload: ExtractedInvoiceData | None = None

    def extract(self, target) -> ProviderExtractionOutput:
        assert self.next_payload is not None
        return ProviderExtractionOutput(
            provider_name="gemini",
            model="gemini-2.5-flash",
            prompt_version="v1",
            extracted=self.next_payload,
            raw_payload=self.next_payload.model_dump(mode="json"),
        )


@pytest.fixture()
def workflow_client(sqlite_db: Session):
    rate_limiter.reset()
    provider = _ProgrammableGeminiProvider()
    settings = Settings(
        APP_ENV="production",
        AUTH_SECRET="0123456789abcdef0123456789abcdef0123456789abcdef",
        TRUSTED_FRONTEND_BASE_URL="https://invoiceflow.pages.dev",
    )

    app = create_app()
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[get_db] = lambda: sqlite_db
    app.dependency_overrides[get_gemini_provider] = lambda: provider

    client = TestClient(app, raise_server_exceptions=False)
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Workflow Operator",
            "email": "workflow@example.com",
            "password": "WorkflowPass2026!",
        },
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    auth_headers = {"Authorization": f"Bearer {token}"}
    return client, auth_headers, provider, sqlite_db


def _valid_extracted(**overrides) -> ExtractedInvoiceData:
    defaults = {
        "vendor_name": "Northstar Cloud Hosting LLC",
        "vendor_tax_id": "00-0000101",
        "invoice_number": "INV-2026-1042",
        "invoice_date": date(2026, 11, 15),
        "due_date": date(2026, 12, 15),
        "currency": "USD",
        "subtotal_amount": Decimal("1400.00"),
        "tax_amount": Decimal("140.00"),
        "discount_amount": Decimal("0.00"),
        "total_amount": Decimal("1540.00"),
        "ai_confidence": Decimal("0.980"),
        "line_items": [
            ExtractedLineItem(
                line_order=1,
                description="Managed Kubernetes Cluster",
                quantity=Decimal("1.0000"),
                unit_price=Decimal("1200.0000"),
                line_total=Decimal("1200.00"),
            ),
            ExtractedLineItem(
                line_order=2,
                description="Encrypted Backup Storage",
                quantity=Decimal("4.0000"),
                unit_price=Decimal("50.0000"),
                line_total=Decimal("200.00"),
            ),
        ],
    }
    defaults.update(overrides)
    return ExtractedInvoiceData(**defaults)


def test_upload_edit_revalidate_approve_and_repeated_approval_idempotency(workflow_client) -> None:
    client, auth_headers, provider, db = workflow_client
    pdf_bytes = (resolve_samples_dir() / "northstar_clean.pdf").read_bytes()

    # Upload an invoice with a math mismatch (total_amount wrong by $50)
    provider.next_payload = _valid_extracted(
        invoice_number="INV-MATH-001",
        total_amount=Decimal("1590.00"),
    )
    upload_resp = client.post(
        "/api/v1/invoices/upload",
        headers=auth_headers,
        files={"file": ("northstar_clean.pdf", pdf_bytes, "application/pdf")},
    )
    assert upload_resp.status_code == 201
    upload_body = upload_resp.json()
    invoice_id = upload_body["invoice_id"]
    assert upload_body["status"] == "needs_review"
    assert upload_body["validation_status"] == "failed"
    assert upload_body["validation_issues"][0]["code"] == "TOTAL_MISMATCH"

    # Blocking validation error prevents approval
    blocked_approve = client.post(
        f"/api/v1/invoices/{invoice_id}/approve",
        headers=auth_headers,
        json={"notes": "Trying early approve"},
    )
    assert blocked_approve.status_code == 409
    assert blocked_approve.json()["error"]["code"] == "VALIDATION_GATE_FAILED"

    # Edit invoice via PATCH to fix total and line item, triggering revalidation
    patch_resp = client.patch(
        f"/api/v1/invoices/{invoice_id}",
        headers=auth_headers,
        json={
            "total_amount": "1540.00",
            "review_notes": "Corrected grand total against PDF.",
        },
    )
    assert patch_resp.status_code == 200
    patched = patch_resp.json()
    assert patched["validation_status"] == "passed"
    assert patched["validation_issues"] == []
    assert patched["status"] == "needs_review"
    assert patched["status_label"] == "Pending Review"

    # Approve now succeeds atomically
    approve_1 = client.post(
        f"/api/v1/invoices/{invoice_id}/approve",
        headers=auth_headers,
        json={"notes": "Verified against contract."},
    )
    assert approve_1.status_code == 200
    approved_1 = approve_1.json()
    assert approved_1["status"] == "approved"
    assert approved_1["status_label"] == "Approved"
    first_reviewed_at = approved_1["reviewed_at"]
    assert first_reviewed_at is not None

    # Repeated approval request is handled safely (idempotent 200, no duplicate audit event)
    approve_2 = client.post(
        f"/api/v1/invoices/{invoice_id}/approve",
        headers=auth_headers,
        json={"notes": "Duplicate click"},
    )
    assert approve_2.status_code == 200
    approved_2 = approve_2.json()
    assert approved_2["status"] == "approved"
    assert approved_2["reviewed_at"] == first_reviewed_at

    # Terminal decision blocks subsequent PATCH and reject
    blocked_patch = client.patch(
        f"/api/v1/invoices/{invoice_id}",
        headers=auth_headers,
        json={"total_amount": "1500.00"},
    )
    assert blocked_patch.status_code == 409

    blocked_reject = client.post(
        f"/api/v1/invoices/{invoice_id}/reject",
        headers=auth_headers,
        json={"rejection_reason": "Cannot reject approved invoice"},
    )
    assert blocked_reject.status_code == 409

    # Audit trail has extracted, validated, updated, validated, and exactly ONE approved event
    audit_resp = client.get(f"/api/v1/invoices/{invoice_id}/audit-events", headers=auth_headers)
    assert audit_resp.status_code == 200
    event_types = [ev["event_type"] for ev in audit_resp.json()["items"]]
    assert event_types.count("invoice.approved") == 1
    assert "invoice.updated" in event_types
    assert "invoice.extracted" in event_types
    assert "invoice.validated" in event_types


def test_revalidates_stale_edited_values_before_approval(workflow_client) -> None:
    client, auth_headers, provider, db = workflow_client
    pdf_bytes = (resolve_samples_dir() / "northstar_clean.pdf").read_bytes()

    provider.next_payload = _valid_extracted(invoice_number="INV-STALE-001")
    upload_resp = client.post(
        "/api/v1/invoices/upload",
        headers=auth_headers,
        files={"file": ("northstar_clean.pdf", pdf_bytes, "application/pdf")},
    )
    assert upload_resp.status_code == 201
    invoice_id = uuid.UUID(upload_resp.json()["invoice_id"])

    # Simulate stale DB state where total was altered directly without updating validation_status
    inv = db.get(Invoice, invoice_id)
    assert inv is not None
    inv.total_amount = Decimal("9999.00")
    inv.validation_status = ValidationStatus.PASSED.value
    db.commit()

    # Approval MUST revalidate current values before approving and block with 409
    approve_resp = client.post(
        f"/api/v1/invoices/{invoice_id}/approve",
        headers=auth_headers,
        json={},
    )
    assert approve_resp.status_code == 409
    assert approve_resp.json()["error"]["code"] == "VALIDATION_GATE_FAILED"
    assert approve_resp.json()["error"]["details"]["issues"][0]["code"] == "TOTAL_MISMATCH"


def test_exact_file_and_business_duplicate_detection_and_override_or_reject(
    workflow_client,
) -> None:
    client, auth_headers, provider, db = workflow_client
    pdf_1 = (resolve_samples_dir() / "northstar_clean.pdf").read_bytes()
    pdf_2 = (resolve_samples_dir() / "cascade_supply_eur.pdf").read_bytes()

    # 1. Upload initial clean invoice
    provider.next_payload = _valid_extracted(invoice_number="INV-DUP-100")
    r1 = client.post(
        "/api/v1/invoices/upload",
        headers=auth_headers,
        files={"file": ("northstar_clean.pdf", pdf_1, "application/pdf")},
    )
    assert r1.status_code == 201
    id_1 = r1.json()["invoice_id"]

    # 2. Upload exact same PDF bytes with different invoice number -> exact_file_duplicate flagged
    provider.next_payload = _valid_extracted(invoice_number="INV-DUP-101")
    r2 = client.post(
        "/api/v1/invoices/upload",
        headers=auth_headers,
        files={"file": ("northstar_copy.pdf", pdf_1, "application/pdf")},
    )
    assert r2.status_code == 201
    body_2 = r2.json()
    assert body_2["duplicate_status"] == "potential_duplicate"
    assert body_2["duplicate_details"][0]["signal_type"] == "exact_file_duplicate"
    assert body_2["duplicate_details"][0]["matched_invoice_id"] == id_1
    id_2 = body_2["invoice_id"]

    # Attempting to approve duplicate without override fails
    dup_block = client.post(
        f"/api/v1/invoices/{id_2}/approve",
        headers=auth_headers,
        json={},
    )
    assert dup_block.status_code == 409
    assert dup_block.json()["error"]["code"] == "DUPLICATE_OVERRIDE_REQUIRED"

    # Rejecting duplicate requires >= 5 char reason and persists rejected status + audit event
    bad_reject = client.post(
        f"/api/v1/invoices/{id_2}/reject",
        headers=auth_headers,
        json={"rejection_reason": "dup"},
    )
    assert bad_reject.status_code == 422

    ok_reject = client.post(
        f"/api/v1/invoices/{id_2}/reject",
        headers=auth_headers,
        json={"rejection_reason": "Exact duplicate re-upload of INV-DUP-100."},
    )
    assert ok_reject.status_code == 200
    assert ok_reject.json()["status"] == "rejected"
    assert ok_reject.json()["status_label"] == "Rejected"

    # 3. Business duplicate check using normalized vendor & normalized invoice identifier
    provider.next_payload = _valid_extracted(
        vendor_name="northstar cloud, hosting llc.",
        invoice_number="inv dup 100",
    )
    # Direct DB unique constraint rejects second active identical normalized vendor+invoice_number
    r3_conflict = client.post(
        "/api/v1/invoices/upload",
        headers=auth_headers,
        files={"file": ("cascade_supply_eur.pdf", pdf_2, "application/pdf")},
    )
    assert r3_conflict.status_code == 409

    from sqlalchemy import select

    from app.models import User

    user = db.scalar(select(User))
    assert user is not None

    # And detect_duplicates catches business duplicate before insertion across punctuation variants
    dup_check = detect_duplicates(
        db,
        is_demo=False,
        user_id=user.id,
        file_sha256=hashlib.sha256(b"distinct-file").hexdigest(),
        vendor_id=None,
        vendor_name="NORTHSTAR CLOUD HOSTING, LLC",
        invoice_number="inv-dup 100",
        invoice_date=date(2026, 12, 10),
        total_amount=Decimal("999.00"),
    )
    assert dup_check.duplicate_status == DuplicateStatus.POTENTIAL_DUPLICATE.value
    assert dup_check.matches[0].signal_type == "vendor_invoice_number_duplicate"


def test_warning_only_invoice_can_be_approved_and_sandbox_endpoint_validates(
    workflow_client,
) -> None:
    client, auth_headers, provider, _ = workflow_client
    pdf_bytes = (resolve_samples_dir() / "cascade_supply_eur.pdf").read_bytes()

    provider.next_payload = _valid_extracted(
        vendor_name="Cascade Office Supply GmbH",
        invoice_number="INV-WARN-200",
        invoice_date=date(2026, 11, 29),
        due_date=date(2026, 11, 20),  # warning: due before invoice date
        currency="EUR",
    )
    upload_resp = client.post(
        "/api/v1/invoices/upload",
        headers=auth_headers,
        files={"file": ("cascade_supply_eur.pdf", pdf_bytes, "application/pdf")},
    )
    assert upload_resp.status_code == 201
    assert upload_resp.json()["validation_status"] == "warning"

    inv_id = upload_resp.json()["invoice_id"]
    approve_resp = client.post(
        f"/api/v1/invoices/{inv_id}/approve",
        headers=auth_headers,
        json={"notes": "Approved despite due date typo."},
    )
    assert approve_resp.status_code == 200
    assert approve_resp.json()["status"] == "approved"

    # Demo sandbox validation endpoint shares deterministic validator cleanly
    sandbox_fail = client.post(
        "/api/v1/demo/validate-sandbox",
        json={
            "vendor_name": "Demo Co",
            "invoice_number": "INV-1",
            "invoice_date": "2026-11-01",
            "currency": "USD",
            "subtotal_amount": "100.00",
            "tax_amount": "10.00",
            "discount_amount": "0.00",
            "total_amount": "120.00",
            "line_items": [
                {
                    "line_order": 1,
                    "description": "Consulting",
                    "quantity": "1.0000",
                    "unit_price": "100.0000",
                    "line_total": "100.00",
                }
            ],
        },
    )
    assert sandbox_fail.status_code == 200
    assert sandbox_fail.json()["validation_status"] == "failed"
    assert sandbox_fail.json()["computed"]["expected_total"] == "110.00"


def test_transactional_rollback_on_audit_failure_during_edit_and_approve(
    workflow_client,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client, auth_headers, provider, db = workflow_client
    pdf_bytes = (resolve_samples_dir() / "northstar_clean.pdf").read_bytes()

    provider.next_payload = _valid_extracted(invoice_number="INV-TX-500")
    upload_resp = client.post(
        "/api/v1/invoices/upload",
        headers=auth_headers,
        files={"file": ("northstar_clean.pdf", pdf_bytes, "application/pdf")},
    )
    assert upload_resp.status_code == 201
    invoice_id = uuid.UUID(upload_resp.json()["invoice_id"])

    def fail_audit(*args, **kwargs):
        raise RuntimeError("Simulated DB failure on audit insert")

    monkeypatch.setattr(invoice_workflow, "record_audit_event", fail_audit)
    patch_err = client.patch(
        f"/api/v1/invoices/{invoice_id}",
        headers=auth_headers,
        json={"total_amount": "9999.00"},
    )
    assert patch_err.status_code == 500
    db.expire_all()
    assert db.get(Invoice, invoice_id).total_amount == Decimal("1540.00")

    monkeypatch.setattr(invoice_approval, "record_audit_event", fail_audit)
    approve_err = client.post(
        f"/api/v1/invoices/{invoice_id}/approve",
        headers=auth_headers,
        json={},
    )
    assert approve_err.status_code == 500
    db.expire_all()
    assert db.get(Invoice, invoice_id).status == InvoiceStatus.NEEDS_REVIEW.value


def test_workspace_isolation_between_demo_and_live_invoices(workflow_client) -> None:
    from sqlalchemy import select

    from app.models import User

    client, auth_headers, _, db = workflow_client
    owner = db.scalar(select(User))
    assert owner is not None

    demo_vendor = Vendor(
        is_demo=True,
        user_id=None,
        name="Demo Isolation Vendor",
        normalized_name=normalize_vendor_name("Demo Isolation Vendor"),
    )
    live_vendor = Vendor(
        is_demo=False,
        user_id=owner.id,
        name="Live Isolation Vendor",
        normalized_name=normalize_vendor_name("Live Isolation Vendor"),
    )
    db.add_all([demo_vendor, live_vendor])
    db.flush()

    demo_inv = Invoice(
        is_demo=True,
        user_id=None,
        vendor_id=demo_vendor.id,
        status=InvoiceStatus.NEEDS_REVIEW.value,
        source_type=SourceType.DEMO_SEED.value,
        original_filename="demo.pdf",
        mime_type="application/pdf",
        file_size_bytes=512,
        file_sha256=hashlib.sha256(b"demo-1").hexdigest(),
        vendor_name_extracted=demo_vendor.name,
        invoice_number="DEMO-1",
        invoice_number_normalized=normalize_invoice_number("DEMO-1"),
        invoice_date=date(2026, 11, 1),
        currency="USD",
        total_amount=Decimal("100.00"),
        validation_status=ValidationStatus.PASSED.value,
        created_at=datetime.now(UTC),
        updated_at=datetime.now(UTC),
    )
    live_inv = Invoice(
        is_demo=False,
        user_id=owner.id,
        vendor_id=live_vendor.id,
        status=InvoiceStatus.NEEDS_REVIEW.value,
        source_type=SourceType.UPLOAD.value,
        original_filename="live.pdf",
        mime_type="application/pdf",
        file_size_bytes=512,
        file_sha256=hashlib.sha256(b"live-1").hexdigest(),
        vendor_name_extracted=live_vendor.name,
        invoice_number="LIVE-1",
        invoice_number_normalized=normalize_invoice_number("LIVE-1"),
        invoice_date=date(2026, 11, 1),
        currency="USD",
        total_amount=Decimal("200.00"),
        validation_status=ValidationStatus.PASSED.value,
        created_at=datetime.now(UTC),
        updated_at=datetime.now(UTC),
    )
    db.add_all([demo_inv, live_inv])
    db.flush()
    db.add(
        InvoiceLineItem(
            invoice_id=live_inv.id,
            line_order=1,
            description="Live line",
            line_total=Decimal("200.00"),
        )
    )
    db.add(
        AuditEvent(
            invoice_id=live_inv.id,
            is_demo=False,
            user_id=owner.id,
            event_type="invoice.extracted",
            actor_type=AuditActorType.USER.value,
            actor_label="Workflow Operator",
            summary="Live audit",
        )
    )
    db.commit()

    # Protected routes reject unauthenticated callers cleanly
    assert client.get(f"/api/v1/invoices/{demo_inv.id}").status_code == 401
    assert client.get(f"/api/v1/invoices/{live_inv.id}").status_code == 401
    assert client.get(f"/api/v1/invoices/{live_inv.id}/audit-events").status_code == 401

    # Public demo read routes see demo_inv, NEVER live_inv
    assert client.get(f"/api/v1/demo/invoices/{demo_inv.id}").status_code == 200
    assert client.get(f"/api/v1/demo/invoices/{live_inv.id}").status_code == 404
    assert client.get(f"/api/v1/demo/invoices/{live_inv.id}/audit-events").status_code == 404

    # Authenticated user sees live_inv, CANNOT mutate or view demo_inv under private workspace
    assert client.get(f"/api/v1/invoices/{live_inv.id}", headers=auth_headers).status_code == 200
    assert client.get(f"/api/v1/invoices/{demo_inv.id}", headers=auth_headers).status_code == 404
    assert (
        client.post(f"/api/v1/invoices/{demo_inv.id}/approve", headers=auth_headers, json={})
        .status_code
        == 404
    )
