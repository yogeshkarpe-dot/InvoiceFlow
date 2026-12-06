import uuid
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.api.deps import get_gemini_provider
from app.core.config import Settings, get_settings
from app.core.rate_limit import rate_limiter
from app.db.session import SessionLocal, get_db
from app.demo.fixtures import resolve_samples_dir
from app.main import create_app
from app.models import AuditEvent, Invoice, InvoiceDocument, User
from app.schemas.extraction import ExtractedInvoiceData, ExtractedLineItem
from app.services.extraction_provider import ExtractionProvider, ProviderExtractionOutput

_TEST_AUTH_SECRET = "pg-review-workbench-secret-0123456789abcdef"


class _ConfigurableProvider(ExtractionProvider):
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


@pytest.fixture()
def review_pg_harness():
    rate_limiter.reset()
    provider = _ConfigurableProvider()
    settings = Settings(
        APP_ENV="test",
        AUTH_SECRET=_TEST_AUTH_SECRET,
        JWT_ISSUER="invoiceflow-api",
        JWT_AUDIENCE="invoiceflow-spa",
        ACCESS_TOKEN_TTL_SECONDS=900,
        REFRESH_TOKEN_TTL_SECONDS=604800,
        CORS_ORIGINS="https://app.invoiceflow.test,http://localhost:5173",
        TRUSTED_ORIGINS="https://app.invoiceflow.test,http://localhost:5173",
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

    def _register_user(client: TestClient, *, label: str) -> dict[str, Any]:
        suffix = uuid.uuid4().hex[:8]
        email = f"{label}-{suffix}@review.example"
        resp = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": f"Reviewer {label.upper()} {suffix}",
                "email": email,
                "password": "StrongPass2026!",
            },
        )
        assert resp.status_code == 201, resp.text
        data = resp.json()
        created_user_ids.append(uuid.UUID(data["user"]["id"]))
        return {
            "user_id": uuid.UUID(data["user"]["id"]),
            "full_name": data["user"]["full_name"],
            "headers": {"Authorization": f"Bearer {data['access_token']}"},
        }

    try:
        yield _new_client, _register_user, provider
    finally:
        rate_limiter.reset()
        with SessionLocal() as cleanup_db:
            for uid in reversed(created_user_ids):
                user = cleanup_db.get(User, uid)
                if user is not None:
                    cleanup_db.delete(user)
            cleanup_db.commit()


def test_pg_review_corrections_optimistic_concurrency_audit_and_ownership(
    review_pg_harness,
) -> None:
    new_client, register_user, provider = review_pg_harness
    client_a = new_client()
    client_b = new_client()

    user_a = register_user(client_a, label="rev_a")
    user_b = register_user(client_b, label="rev_b")

    sample_pdf = (resolve_samples_dir() / "northstar_clean.pdf").read_bytes()
    inv_num = f"INV-REV-{uuid.uuid4().hex[:6].upper()}"
    provider.payload = ExtractedInvoiceData(
        vendor_name="Apex Freight Logistics Inc.",
        vendor_tax_id=None,
        invoice_number=inv_num,
        invoice_date=date(2026, 12, 1),
        due_date=None,
        currency="USD",
        subtotal_amount=Decimal("1300.00"),
        tax_amount=None,
        discount_amount=Decimal("0.00"),
        total_amount=Decimal("1390.00"),  # Deterministic expected: 1300.00
        ai_confidence=Decimal("0.940"),
        line_items=[
            ExtractedLineItem(
                line_order=1,
                description="Freight Haul Route A",
                quantity=Decimal("2.0000"),
                unit_price=Decimal("450.0000"),
                tax_amount=None,
                line_total=Decimal("900.00"),
            ),
            ExtractedLineItem(
                line_order=2,
                description="Liftgate Handling",
                quantity=Decimal("1.0000"),
                unit_price=Decimal("400.0000"),
                tax_amount=None,
                line_total=Decimal("400.00"),
            ),
        ],
    )

    up = client_a.post(
        "/api/v1/invoices/upload",
        headers=user_a["headers"],
        files={"file": ("apex.pdf", sample_pdf, "application/pdf")},
    )
    assert up.status_code == 201, up.text
    inv_id = up.json()["invoice_id"]

    # 1. Detail fetch verifies null preservation and initial validation failure
    det1 = client_a.get(f"/api/v1/invoices/{inv_id}", headers=user_a["headers"])
    assert det1.status_code == 200
    body1 = det1.json()
    assert body1["validation_status"] == "failed"
    assert body1["tax_amount"] is None
    assert body1["discount_amount"] == "0.00"  # explicit zero stays distinct from null
    assert body1["due_date"] is None
    initial_updated_at = body1["updated_at"]
    original_raw_json = body1["raw_extraction_json"]

    # 2. MVP owner document endpoint returns 501; cross-user B strictly gets 404 everywhere
    doc_a_mvp = client_a.get(f"/api/v1/invoices/{inv_id}/document", headers=user_a["headers"])
    assert doc_a_mvp.status_code == 501
    assert doc_a_mvp.json()["error"]["code"] == "DOCUMENT_PERSISTENCE_DISABLED"

    for method, path in (
        ("GET", f"/api/v1/invoices/{inv_id}"),
        ("GET", f"/api/v1/invoices/{inv_id}/document"),
        ("GET", f"/api/v1/invoices/{inv_id}/audit-events"),
        ("PATCH", f"/api/v1/invoices/{inv_id}"),
        ("POST", f"/api/v1/invoices/{inv_id}/validate"),
    ):
        kwargs: dict[str, Any] = {"headers": user_b["headers"]}
        if method == "PATCH":
            kwargs["json"] = {"review_notes": "Hijack attempt"}
        resp = client_b.request(method, path, **kwargs)
        assert resp.status_code == 404

    # 3. User A saves correction cleanly with matching expected_updated_at
    patch_ok = client_a.patch(
        f"/api/v1/invoices/{inv_id}",
        headers=user_a["headers"],
        json={
            "total_amount": "1300.00",
            "tax_amount": None,
            "discount_amount": "0.00",
            "due_date": None,
            "review_notes": "Matched line sum $1,300.00 after review.",
            "line_items": [
                {
                    "line_order": 1,
                    "description": "Freight Haul Route A",
                    "quantity": "2.0000",
                    "unit_price": "450.0000",
                    "tax_amount": None,
                    "line_total": "900.00",
                },
                {
                    "line_order": 2,
                    "description": "Liftgate Handling (Corrected Rate)",
                    "quantity": "1.0000",
                    "unit_price": "400.0000",
                    "tax_amount": None,
                    "line_total": "400.00",
                },
            ],
            "expected_updated_at": initial_updated_at,
        },
    )
    assert patch_ok.status_code == 200, patch_ok.text
    patched_body = patch_ok.json()
    assert patched_body["validation_status"] == "passed"
    assert patched_body["status"] == "needs_review"  # Never auto-approved
    assert patched_body["total_amount"] == "1300.00"
    assert patched_body["tax_amount"] is None
    assert patched_body["discount_amount"] == "0.00"
    assert patched_body["raw_extraction_json"] == original_raw_json  # Raw AI output preserved
    assert patched_body["updated_at"] != initial_updated_at

    # Audit log recorded invoice.updated diff with actor_label and before/after values
    audit_events = patched_body["audit_events"]
    upd_events = [ev for ev in audit_events if ev["event_type"] == "invoice.updated"]
    assert len(upd_events) == 1
    assert upd_events[0]["actor_label"] == user_a["full_name"]
    diff = upd_events[0]["metadata_json"]["changed_fields"]
    assert diff["total_amount"]["before"] == "1390.00"
    assert diff["total_amount"]["after"] == "1300.00"

    # 4. Stale expected_updated_at (using initial_updated_at after a save) -> 409 STALE_UPDATE
    stale_patch = client_a.patch(
        f"/api/v1/invoices/{inv_id}",
        headers=user_a["headers"],
        json={
            "review_notes": "Stale overwrite attempt",
            "expected_updated_at": initial_updated_at,
        },
    )
    assert stale_patch.status_code == 409
    stale_err = stale_patch.json()["error"]
    assert stale_err["code"] == "STALE_UPDATE"
    assert stale_err["details"]["current_updated_at"]

    # Confirm DB value remained intact after rejected stale PATCH
    after_stale = client_a.get(f"/api/v1/invoices/{inv_id}", headers=user_a["headers"])
    assert after_stale.json()["review_notes"] == "Matched line sum $1,300.00 after review."

    # 5. Manual edit on a failed invoice transitions failed -> needs_review,
    # whereas finalized approved/rejected invoices remain strictly locked (409 CONFLICT).
    with SessionLocal() as db:
        inv_obj = db.get(Invoice, uuid.UUID(inv_id))
        assert inv_obj is not None
        inv_obj.status = "failed"
        inv_obj.extraction_error = "Temporary timeout during scan"
        db.commit()

    recover_resp = client_a.patch(
        f"/api/v1/invoices/{inv_id}",
        headers=user_a["headers"],
        json={"review_notes": "Manual recovery entry"},
    )
    assert recover_resp.status_code == 200
    assert recover_resp.json()["status"] == "needs_review"

    app_resp = client_a.post(
        f"/api/v1/invoices/{inv_id}/approve",
        headers=user_a["headers"],
        json={},
    )
    assert app_resp.status_code == 200
    assert app_resp.json()["status"] == "approved"

    locked_patch = client_a.patch(
        f"/api/v1/invoices/{inv_id}",
        headers=user_a["headers"],
        json={"total_amount": "999.00"},
    )
    assert locked_patch.status_code == 409
    assert locked_patch.json()["error"]["code"] == "CONFLICT"

    # 6. Verify Demo asset endpoints serve safe sandbox headers for bundled fixtures
    asset_ok = new_client().get("/api/v1/demo/assets/metro-multipage")
    assert asset_ok.status_code == 200
    assert asset_ok.headers["content-type"] == "application/pdf"
    assert asset_ok.headers["x-content-type-options"] == "nosniff"
    assert "sandbox" in asset_ok.headers["content-security-policy"]

    # Attach transient document bytes solely to verify 200 owner vs 404 cross-user
    with SessionLocal() as db:
        db.add(
            InvoiceDocument(
                invoice_id=uuid.UUID(inv_id),
                mime_type="application/pdf",
                file_size_bytes=len(sample_pdf),
                content_bytes=sample_pdf,
            )
        )
        db.commit()
        audits = db.scalars(
            select(AuditEvent).where(AuditEvent.invoice_id == uuid.UUID(inv_id))
        ).all()
        assert len(audits) >= 3

    doc_owner = client_a.get(f"/api/v1/invoices/{inv_id}/document", headers=user_a["headers"])
    assert doc_owner.status_code == 200
    assert "sandbox" in doc_owner.headers["content-security-policy"]
    assert (
        client_b.get(
            f"/api/v1/invoices/{inv_id}/document", headers=user_b["headers"]
        ).status_code
        == 404
    )
    assert datetime.now(UTC).year >= 2026
