import concurrent.futures
import hashlib
import io
import uuid
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Any

import pytest
from fastapi.testclient import TestClient
from pypdf import PdfWriter

from app.api.deps import get_gemini_provider
from app.core.config import Settings, get_settings
from app.core.rate_limit import rate_limiter
from app.db.normalization import normalize_invoice_number
from app.db.session import SessionLocal, get_db
from app.main import create_app
from app.models import Invoice, User
from app.models.enums import InvoiceStatus, SourceType, ValidationStatus
from app.schemas.extraction import ExtractedInvoiceData, ExtractedLineItem
from app.services import invoice_workflow
from app.services.extraction_provider import ExtractionProvider, ProviderExtractionOutput
from app.services.password_reset_notifier import dev_password_reset_outbox

_SECRET = "step78-pg-workflow-secret-0123456789abcdef0123456789"


class _DynamicProvider(ExtractionProvider):
    provider_name = "gemini"

    def __init__(self) -> None:
        self.handler: Any = None

    def extract(self, target: Any) -> ProviderExtractionOutput:
        assert self.handler is not None
        return self.handler(target)


def _pdf_bytes(tag: str) -> bytes:
    writer = PdfWriter()
    writer.add_blank_page(width=200, height=200)
    writer.add_metadata({"/Title": tag})
    buf = io.BytesIO()
    writer.write(buf)
    return buf.getvalue()


def _clean_extracted(**overrides: Any) -> ExtractedInvoiceData:
    defaults: dict[str, Any] = {
        "vendor_name": "Meridian Precision Supply",
        "vendor_tax_id": "91-8844210",
        "invoice_number": f"INV-{uuid.uuid4().hex[:6].upper()}",
        "invoice_date": date(2026, 11, 20),
        "due_date": date(2026, 12, 20),
        "currency": "USD",
        "subtotal_amount": Decimal("400.00"),
        "tax_amount": Decimal("40.00"),
        "discount_amount": Decimal("0.00"),
        "total_amount": Decimal("440.00"),
        "ai_confidence": Decimal("0.960"),
        "line_items": [
            ExtractedLineItem(
                line_order=1,
                description="Industrial Valve Assembly",
                quantity=Decimal("2.0000"),
                unit_price=Decimal("200.0000"),
                line_total=Decimal("400.00"),
            )
        ],
    }
    defaults.update(overrides)
    return ExtractedInvoiceData(**defaults)


def _wrap_output(extracted: ExtractedInvoiceData) -> ProviderExtractionOutput:
    return ProviderExtractionOutput(
        provider_name="gemini",
        model="gemini-2.5-flash",
        prompt_version="v1",
        extracted=extracted,
        raw_payload=extracted.model_dump(mode="json"),
    )


@pytest.fixture()
def pg_workflow_env():
    rate_limiter.reset()
    dev_password_reset_outbox.clear()
    provider = _DynamicProvider()
    settings = Settings(
        APP_ENV="test",
        AUTH_SECRET=_SECRET,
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
    created_users: list[uuid.UUID] = []

    def _new_client() -> TestClient:
        return TestClient(app, raise_server_exceptions=False)

    def _register(client: TestClient, label: str) -> dict[str, Any]:
        suffix = uuid.uuid4().hex[:8]
        email = f"{label}-{suffix}@s78pg.example"
        password = f"StrongPass!{suffix}"
        resp = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": f"S78 {label.upper()} {suffix}",
                "email": email,
                "password": password,
            },
        )
        assert resp.status_code == 201, resp.text
        data = resp.json()
        uid = uuid.UUID(data["user"]["id"])
        created_users.append(uid)
        return {
            "user_id": uid,
            "email": email,
            "headers": {"Authorization": f"Bearer {data['access_token']}"},
        }

    try:
        yield _new_client, _register, provider, created_users
    finally:
        rate_limiter.reset()
        dev_password_reset_outbox.clear()
        with SessionLocal() as db:
            for uid in reversed(created_users):
                row = db.get(User, uid)
                if row is not None:
                    db.delete(row)
            db.commit()


def test_pg_validation_gates_lifecycle_transitions_and_stale_concurrency(
    pg_workflow_env,
) -> None:
    new_client, register, provider, _ = pg_workflow_env
    client = new_client()
    user = register(client, "gate")

    # 1. Missing required field (invoice_number = None) blocks approval
    provider.handler = lambda _: _wrap_output(_clean_extracted(invoice_number=None))
    up_missing = client.post(
        "/api/v1/invoices/upload",
        headers=user["headers"],
        files={"file": ("missing-num.pdf", _pdf_bytes("missing-num"), "application/pdf")},
    )
    assert up_missing.status_code == 201
    miss_id = up_missing.json()["invoice_id"]
    assert up_missing.json()["validation_status"] == "failed"

    gate_missing = client.post(
        f"/api/v1/invoices/{miss_id}/approve",
        headers=user["headers"],
        json={},
    )
    assert gate_missing.status_code == 409
    assert gate_missing.json()["error"]["code"] == "VALIDATION_GATE_FAILED"

    # 2. Financial inconsistency blocks approve; PATCH + /validate clears; stale timestamp blocked
    provider.handler = lambda _: _wrap_output(
        _clean_extracted(
            vendor_name="Alpha Math Supply",
            invoice_number="INV-MATH-78",
            subtotal_amount=Decimal("400.00"),
            tax_amount=Decimal("40.00"),
            discount_amount=Decimal("0.00"),
            total_amount=Decimal("499.00"),
        )
    )
    up_math = client.post(
        "/api/v1/invoices/upload",
        headers=user["headers"],
        files={"file": ("math-err.pdf", _pdf_bytes("math-err"), "application/pdf")},
    )
    assert up_math.status_code == 201
    math_id = up_math.json()["invoice_id"]
    detail_before = client.get(f"/api/v1/invoices/{math_id}", headers=user["headers"]).json()
    stale_ts = detail_before["updated_at"]

    gate_math = client.post(
        f"/api/v1/invoices/{math_id}/approve",
        headers=user["headers"],
        json={"expected_updated_at": stale_ts},
    )
    assert gate_math.status_code == 409
    assert gate_math.json()["error"]["code"] == "VALIDATION_GATE_FAILED"

    patched = client.patch(
        f"/api/v1/invoices/{math_id}",
        headers=user["headers"],
        json={
            "total_amount": "440.00",
            "due_date": "2026-11-10",  # warning: due_date < invoice_date
            "expected_updated_at": stale_ts,
        },
    )
    assert patched.status_code == 200
    assert patched.json()["validation_status"] == "warning"
    fresh_ts = patched.json()["updated_at"]

    reval = client.post(f"/api/v1/invoices/{math_id}/validate", headers=user["headers"])
    assert reval.status_code == 200
    fresh_after_reval = reval.json()["updated_at"]

    # Stale expected_updated_at on /approve & /reject returns 409 STALE_UPDATE
    stale_approve = client.post(
        f"/api/v1/invoices/{math_id}/approve",
        headers=user["headers"],
        json={"expected_updated_at": stale_ts},
    )
    assert stale_approve.status_code == 409
    assert stale_approve.json()["error"]["code"] == "STALE_UPDATE"

    stale_reject = client.post(
        f"/api/v1/invoices/{math_id}/reject",
        headers=user["headers"],
        json={
            "rejection_reason": "Stale reject test",
            "expected_updated_at": stale_ts,
        },
    )
    assert stale_reject.status_code == 409
    assert stale_reject.json()["error"]["code"] == "STALE_UPDATE"

    approved = client.post(
        f"/api/v1/invoices/{math_id}/approve",
        headers=user["headers"],
        json={
            "notes": "Approved with net-term warning noted.",
            "expected_updated_at": fresh_after_reval,
        },
    )
    assert approved.status_code == 200, approved.text
    assert approved.json()["status"] == "approved"

    # Repeated approval remains idempotent with single invoice.approved audit event
    repeated = client.post(
        f"/api/v1/invoices/{math_id}/approve",
        headers=user["headers"],
        json={"expected_updated_at": fresh_ts},
    )
    assert repeated.status_code == 200
    assert repeated.json()["reviewed_at"] == approved.json()["reviewed_at"]
    events = client.get(
        f"/api/v1/invoices/{math_id}/audit-events",
        headers=user["headers"],
    ).json()["items"]
    assert sum(1 for e in events if e["event_type"] == "invoice.approved") == 1

    # Invalid transitions out of approved return 409 CONFLICT
    assert (
        client.post(
            f"/api/v1/invoices/{math_id}/reject",
            headers=user["headers"],
            json={"rejection_reason": "Cannot reject approved"},
        ).status_code
        == 409
    )

    # 3. Processing states cannot approve; uploaded/extracting cannot reject; failed CAN reject
    with SessionLocal() as db:
        states_ids: dict[str, str] = {}
        for st in (
            InvoiceStatus.UPLOADED.value,
            InvoiceStatus.EXTRACTING.value,
            InvoiceStatus.FAILED.value,
        ):
            inv = Invoice(
                is_demo=False,
                user_id=user["user_id"],
                status=st,
                source_type=SourceType.UPLOAD.value,
                original_filename=f"{st}.pdf",
                mime_type="application/pdf",
                file_size_bytes=512,
                file_sha256=hashlib.sha256(f"{st}-{uuid.uuid4()}".encode()).hexdigest(),
                vendor_name_extracted="State Gate Vendor",
                invoice_number=f"ST-{st.upper()}",
                invoice_number_normalized=normalize_invoice_number(f"ST-{st.upper()}"),
                invoice_date=date(2026, 11, 20),
                currency="USD",
                subtotal_amount=Decimal("100.00"),
                tax_amount=Decimal("0.00"),
                discount_amount=Decimal("0.00"),
                total_amount=Decimal("100.00"),
                validation_status=ValidationStatus.PASSED.value,
                created_at=datetime.now(UTC),
                updated_at=datetime.now(UTC),
            )
            db.add(inv)
            db.flush()
            states_ids[st] = str(inv.id)
        db.commit()

    for blocked_st in (
        InvoiceStatus.UPLOADED.value,
        InvoiceStatus.EXTRACTING.value,
        InvoiceStatus.FAILED.value,
    ):
        r = client.post(
            f"/api/v1/invoices/{states_ids[blocked_st]}/approve",
            headers=user["headers"],
            json={},
        )
        assert r.status_code == 409

    for no_rej_st in (InvoiceStatus.UPLOADED.value, InvoiceStatus.EXTRACTING.value):
        assert (
            client.post(
                f"/api/v1/invoices/{states_ids[no_rej_st]}/reject",
                headers=user["headers"],
                json={"rejection_reason": "Cannot reject processing"},
            ).status_code
            == 409
        )

    rej_failed = client.post(
        f"/api/v1/invoices/{states_ids[InvoiceStatus.FAILED.value]}/reject",
        headers=user["headers"],
        json={"rejection_reason": "Corrupt scan uploaded twice"},
    )
    assert rej_failed.status_code == 200
    assert rej_failed.json()["status"] == "rejected"


def test_pg_duplicate_isolation_override_rejection_and_concurrent_approve_vs_reject(
    pg_workflow_env,
) -> None:
    new_client, register, provider, _ = pg_workflow_env
    client_a = new_client()
    client_b = new_client()
    user_a = register(client_a, "owner")
    user_b = register(client_b, "other")

    shared_pdf = _pdf_bytes("shared-invoice-doc")

    provider.handler = lambda _: _wrap_output(
        _clean_extracted(vendor_name="Dup Isolation Corp", invoice_number="DUP-900")
    )
    up_a1 = client_a.post(
        "/api/v1/invoices/upload",
        headers=user_a["headers"],
        files={"file": ("a1.pdf", shared_pdf, "application/pdf")},
    )
    assert up_a1.status_code == 201
    a1_id = up_a1.json()["invoice_id"]

    # User B uploading identical bytes & vendor/number sees 0 cross-account duplicate flags
    up_b1 = client_b.post(
        "/api/v1/invoices/upload",
        headers=user_b["headers"],
        files={"file": ("b1.pdf", shared_pdf, "application/pdf")},
    )
    assert up_b1.status_code == 201
    assert up_b1.json()["duplicate_status"] == "none"
    assert up_b1.json()["duplicate_details"] == []

    # Cross-account approve / reject return 404
    assert (
        client_b.post(
            f"/api/v1/invoices/{a1_id}/approve",
            headers=user_b["headers"],
            json={},
        ).status_code
        == 404
    )
    assert (
        client_b.post(
            f"/api/v1/invoices/{a1_id}/reject",
            headers=user_b["headers"],
            json={"rejection_reason": "Cross tenant attempt"},
        ).status_code
        == 404
    )

    # Duplicate inside User A workspace enforces override reason >= 5 chars
    provider.handler = lambda _: _wrap_output(
        _clean_extracted(vendor_name="Dup Isolation Corp", invoice_number="DUP-901")
    )
    up_a2 = client_a.post(
        "/api/v1/invoices/upload",
        headers=user_a["headers"],
        files={"file": ("a2.pdf", shared_pdf, "application/pdf")},
    )
    assert up_a2.status_code == 201
    a2_id = up_a2.json()["invoice_id"]
    assert up_a2.json()["duplicate_status"] == "potential_duplicate"
    assert up_a2.json()["duplicate_details"][0]["matched_invoice_id"] == a1_id

    assert (
        client_a.post(
            f"/api/v1/invoices/{a2_id}/approve",
            headers=user_a["headers"],
            json={"confirm_duplicate_override": True, "duplicate_override_reason": "ok"},
        ).status_code
        == 409
    )

    assert (
        client_a.post(
            f"/api/v1/invoices/{a2_id}/reject",
            headers=user_a["headers"],
            json={"rejection_reason": "  no "},
        ).status_code
        == 422
    )

    # Rejection preserves line items & audit log while terminally locking the record
    rej_a2 = client_a.post(
        f"/api/v1/invoices/{a2_id}/reject",
        headers=user_a["headers"],
        json={"rejection_reason": "Confirmed exact duplicate re-upload."},
    )
    assert rej_a2.status_code == 200
    assert rej_a2.json()["status"] == "rejected"
    assert rej_a2.json()["rejection_reason"] == "Confirmed exact duplicate re-upload."
    assert len(rej_a2.json()["line_items"]) == 1

    assert (
        client_a.post(
            f"/api/v1/invoices/{a2_id}/approve",
            headers=user_a["headers"],
            json={},
        ).status_code
        == 409
    )

    # Simultaneous Approve vs Reject race on PostgreSQL -> strictly [200, 409] + 1 terminal event
    provider.handler = lambda _: _wrap_output(
        _clean_extracted(vendor_name="Race Decision Vendor", invoice_number="RACE-S78")
    )
    race_up = client_a.post(
        "/api/v1/invoices/upload",
        headers=user_a["headers"],
        files={"file": ("race.pdf", _pdf_bytes("race-s78"), "application/pdf")},
    )
    assert race_up.status_code == 201
    race_id = race_up.json()["invoice_id"]

    def _run_approve() -> int:
        return (
            new_client()
            .post(
                f"/api/v1/invoices/{race_id}/approve",
                headers=user_a["headers"],
                json={"notes": "win"},
            )
            .status_code
        )

    def _run_reject() -> int:
        return (
            new_client()
            .post(
                f"/api/v1/invoices/{race_id}/reject",
                headers=user_a["headers"],
                json={"rejection_reason": "Concurrent reject vs approve"},
            )
            .status_code
        )

    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        f_app = pool.submit(_run_approve)
        f_rej = pool.submit(_run_reject)
        statuses = sorted([f_app.result(), f_rej.result()])

    assert statuses == [200, 409]
    final_detail = client_a.get(f"/api/v1/invoices/{race_id}", headers=user_a["headers"]).json()
    assert final_detail["status"] in ("approved", "rejected")
    terminal_events = [
        ev
        for ev in final_detail["audit_events"]
        if ev["event_type"] in ("invoice.approved", "invoice.rejected")
    ]
    assert len(terminal_events) == 1


def test_pg_reject_audit_failure_rolls_back_status(
    pg_workflow_env,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    new_client, register, provider, _ = pg_workflow_env
    client = new_client()
    user = register(client, "tx")

    provider.handler = lambda _: _wrap_output(
        _clean_extracted(vendor_name="Tx Rollback Vendor", invoice_number="TX-RB-1")
    )
    up = client.post(
        "/api/v1/invoices/upload",
        headers=user["headers"],
        files={"file": ("tx.pdf", _pdf_bytes("tx-rb"), "application/pdf")},
    )
    assert up.status_code == 201
    inv_id = up.json()["invoice_id"]

    def _boom(*_args, **_kwargs):
        raise RuntimeError("Simulated audit write failure")

    monkeypatch.setattr(invoice_workflow, "record_audit_event", _boom)
    rej = client.post(
        f"/api/v1/invoices/{inv_id}/reject",
        headers=user["headers"],
        json={"rejection_reason": "Rollback must restore needs_review"},
    )
    assert rej.status_code == 500

    with SessionLocal() as db:
        row = db.get(Invoice, uuid.UUID(inv_id))
        assert row is not None
        assert row.status == InvoiceStatus.NEEDS_REVIEW.value
        assert row.rejection_reason is None
