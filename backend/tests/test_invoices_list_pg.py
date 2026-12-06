import hashlib
import uuid
from datetime import UTC, date, datetime
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, select

from app.core.config import Settings, get_settings
from app.core.rate_limit import rate_limiter
from app.db.normalization import normalize_invoice_number, normalize_vendor_name
from app.db.session import SessionLocal, get_db
from app.demo.seed import seed_demo_data
from app.main import create_app
from app.models import (
    AuditEvent,
    Invoice,
    InvoiceLineItem,
    RefreshToken,
    User,
    Vendor,
)
from app.models.enums import DuplicateStatus, InvoiceStatus, SourceType, ValidationStatus


@pytest.fixture()
def pg_invoices_env():
    """Run invoice list/sort/filter/delete tests against PostgreSQL 18 with strict cleanup."""
    rate_limiter.reset()
    test_settings = Settings(
        APP_ENV="test",
        AUTH_SECRET="invoices-pg-test-secret-0123456789abcdef0123456789abcdef",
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
        yield client, created_user_ids
    finally:
        with SessionLocal() as db:
            for uid in created_user_ids:
                db.execute(delete(AuditEvent).where(AuditEvent.user_id == uid))
                db.execute(delete(Invoice).where(Invoice.user_id == uid))
                db.execute(delete(Vendor).where(Vendor.user_id == uid))
                db.execute(delete(RefreshToken).where(RefreshToken.user_id == uid))
                db.execute(delete(User).where(User.id == uid))
            db.commit()


def _seed_user_ledger(db, user: User) -> dict[str, uuid.UUID]:
    suffix = uuid.uuid4().hex[:6]
    v_cloud = Vendor(
        id=uuid.uuid4(),
        is_demo=False,
        user_id=user.id,
        name="Orbit Cloud Services",
        normalized_name=normalize_vendor_name("Orbit Cloud Services"),
    )
    v_freight = Vendor(
        id=uuid.uuid4(),
        is_demo=False,
        user_id=user.id,
        name="Harbor Freight Partners",
        normalized_name=normalize_vendor_name("Harbor Freight Partners"),
    )
    db.add_all([v_cloud, v_freight])
    db.flush()

    id_approved = uuid.uuid4()
    id_draft = uuid.uuid4()
    id_nulls = uuid.uuid4()

    inv_approved = Invoice(
        id=id_approved,
        is_demo=False,
        user_id=user.id,
        vendor_id=v_cloud.id,
        status=InvoiceStatus.APPROVED.value,
        source_type=SourceType.UPLOAD.value,
        original_filename="orbit_101.pdf",
        mime_type="application/pdf",
        file_size_bytes=2048,
        file_sha256=hashlib.sha256(f"orbit-101-{suffix}".encode()).hexdigest(),
        vendor_name_extracted="Orbit Cloud Services",
        invoice_number="INV-ORB-101",
        invoice_number_normalized=normalize_invoice_number("INV-ORB-101"),
        invoice_date=date(2026, 10, 12),
        currency="USD",
        po_number="PO-KUBE-77",
        subtotal_amount=Decimal("2000.00"),
        tax_amount=Decimal("200.00"),
        discount_amount=Decimal("0.00"),
        total_amount=Decimal("2200.00"),
        ai_confidence=Decimal("0.980"),
        validation_status=ValidationStatus.PASSED.value,
        validation_issues_json=[],
        duplicate_status=DuplicateStatus.NONE.value,
        duplicate_details_json=[],
        created_at=datetime(2026, 10, 12, 9, 0, tzinfo=UTC),
    )
    inv_approved.line_items.append(
        InvoiceLineItem(
            id=uuid.uuid4(),
            line_order=1,
            description="Production Kubernetes Cluster SLA",
            quantity=Decimal("1.0000"),
            unit_price=Decimal("2000.0000"),
            tax_amount=Decimal("200.00"),
            line_total=Decimal("2000.00"),
        )
    )

    inv_draft = Invoice(
        id=id_draft,
        is_demo=False,
        user_id=user.id,
        vendor_id=v_freight.id,
        status=InvoiceStatus.NEEDS_REVIEW.value,
        source_type=SourceType.UPLOAD.value,
        original_filename="harbor_202.pdf",
        mime_type="application/pdf",
        file_size_bytes=1536,
        file_sha256=hashlib.sha256(f"harbor-202-{suffix}".encode()).hexdigest(),
        vendor_name_extracted="Harbor Freight Partners",
        invoice_number="INV-HFP-202",
        invoice_number_normalized=normalize_invoice_number("INV-HFP-202"),
        invoice_date=date(2026, 11, 18),
        currency="EUR",
        subtotal_amount=Decimal("450.00"),
        tax_amount=Decimal("50.00"),
        discount_amount=Decimal("0.00"),
        total_amount=Decimal("520.00"),
        ai_confidence=Decimal("0.890"),
        validation_status=ValidationStatus.FAILED.value,
        validation_issues_json=[],
        duplicate_status=DuplicateStatus.POTENTIAL_DUPLICATE.value,
        duplicate_details_json=[],
        created_at=datetime(2026, 11, 18, 9, 0, tzinfo=UTC),
    )

    inv_nulls = Invoice(
        id=id_nulls,
        is_demo=False,
        user_id=user.id,
        vendor_id=None,
        status=InvoiceStatus.FAILED.value,
        source_type=SourceType.UPLOAD.value,
        original_filename="blurry_scan.png",
        mime_type="image/png",
        file_size_bytes=1024,
        file_sha256=hashlib.sha256(f"blurry-{suffix}".encode()).hexdigest(),
        vendor_name_extracted=None,
        invoice_number=None,
        invoice_number_normalized=None,
        invoice_date=None,
        currency="USD",
        total_amount=None,
        ai_confidence=None,
        validation_status=ValidationStatus.FAILED.value,
        validation_issues_json=[],
        duplicate_status=DuplicateStatus.NONE.value,
        duplicate_details_json=[],
        created_at=datetime(2026, 11, 20, 9, 0, tzinfo=UTC),
    )

    db.add_all([inv_approved, inv_draft, inv_nulls])
    db.commit()
    return {"approved": id_approved, "draft": id_draft, "nulls": id_nulls}


def test_demo_invoices_sort_filter_paginate_and_validation(pg_invoices_env) -> None:
    client, _ = pg_invoices_env

    # Server-side sorting by invoice_number ascending puts INV-... alphabetically first
    sorted_resp = client.get(
        "/api/v1/demo/invoices",
        params={"sort_by": "invoice_number", "sort_dir": "asc", "page": 1, "page_size": 4},
    )
    assert sorted_resp.status_code == 200
    body = sorted_resp.json()
    assert body["pagination"]["total_items"] == 8
    assert body["pagination"]["total_pages"] == 2
    assert len(body["items"]) == 4

    # Page 2 returns remainder deterministically with no overlap with page 1
    page2_resp = client.get(
        "/api/v1/demo/invoices",
        params={"sort_by": "invoice_number", "sort_dir": "asc", "page": 2, "page_size": 4},
    )
    assert page2_resp.status_code == 200
    page1_ids = {item["id"] for item in body["items"]}
    page2_ids = {item["id"] for item in page2_resp.json()["items"]}
    assert len(page2_ids) == 4
    assert page1_ids.isdisjoint(page2_ids)

    # Disallowed sort field rejected cleanly with 422
    bad_sort = client.get("/api/v1/demo/invoices", params={"sort_by": "DROP_TABLE"})
    assert bad_sort.status_code == 422

    # Invalid date & amount ranges rejected cleanly with 422 VALIDATION_ERROR
    bad_dates = client.get(
        "/api/v1/demo/invoices",
        params={"date_from": "2026-12-01", "date_to": "2026-11-01"},
    )
    assert bad_dates.status_code == 422
    assert bad_dates.json()["error"]["code"] == "VALIDATION_ERROR"

    bad_amounts = client.get(
        "/api/v1/demo/invoices",
        params={"min_amount": "5000.00", "max_amount": "100.00"},
    )
    assert bad_amounts.status_code == 422
    assert bad_amounts.json()["error"]["code"] == "VALIDATION_ERROR"


def test_user_invoices_search_combined_filters_isolation_and_delete(pg_invoices_env) -> None:
    client, created_user_ids = pg_invoices_env
    assert client.get("/api/v1/invoices").status_code == 401

    suffix = uuid.uuid4().hex[:8]
    reg_a = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Ledger Owner A",
            "email": f"owner-a-{suffix}@example.com",
            "password": "OwnerAPass2026",
        },
    )
    assert reg_a.status_code == 201
    user_a_id = uuid.UUID(reg_a.json()["user"]["id"])
    created_user_ids.append(user_a_id)
    headers_a = {"Authorization": f"Bearer {reg_a.json()['access_token']}"}

    reg_b = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Ledger Owner B",
            "email": f"owner-b-{suffix}@example.com",
            "password": "OwnerBPass2026",
        },
    )
    assert reg_b.status_code == 201
    user_b_id = uuid.UUID(reg_b.json()["user"]["id"])
    created_user_ids.append(user_b_id)
    headers_b = {"Authorization": f"Bearer {reg_b.json()['access_token']}"}

    with SessionLocal() as db:
        user_a = db.get(User, user_a_id)
        assert user_a is not None
        ids_a = _seed_user_ledger(db, user_a)

    # Case-insensitive line-item & PO search matches Orbit invoice strictly for User A
    search_kube = client.get("/api/v1/invoices", headers=headers_a, params={"q": "kubernetes"})
    assert search_kube.status_code == 200
    assert search_kube.json()["pagination"]["total_items"] == 1
    assert search_kube.json()["items"][0]["id"] == str(ids_a["approved"])

    # Combined filters (EUR + potential_duplicate + failed math)
    combined = client.get(
        "/api/v1/invoices",
        headers=headers_a,
        params={
            "currency": "EUR",
            "validation_status": "failed",
            "duplicate_status": "potential_duplicate",
        },
    )
    assert combined.status_code == 200
    assert combined.json()["pagination"]["total_items"] == 1
    assert combined.json()["items"][0]["id"] == str(ids_a["draft"])

    # Nullable total_amount sorts NULLS LAST on DESC so valid numbers come first
    amt_desc = client.get(
        "/api/v1/invoices",
        headers=headers_a,
        params={"sort_by": "total_amount", "sort_dir": "desc"},
    )
    assert amt_desc.status_code == 200
    items_desc = amt_desc.json()["items"]
    assert [it["id"] for it in items_desc] == [
        str(ids_a["approved"]),
        str(ids_a["draft"]),
        str(ids_a["nulls"]),
    ]

    # Strict cross-user isolation: User B gets empty ledger and 404 on User A detail/delete
    list_b = client.get("/api/v1/invoices", headers=headers_b)
    assert list_b.status_code == 200
    assert list_b.json()["pagination"]["total_items"] == 0
    assert client.get(f"/api/v1/invoices/{ids_a['draft']}", headers=headers_b).status_code == 404
    assert client.delete(f"/api/v1/invoices/{ids_a['draft']}", headers=headers_b).status_code == 404

    # Deleting finalized approved invoice blocked with 409 CONFLICT
    del_approved = client.delete(f"/api/v1/invoices/{ids_a['approved']}", headers=headers_a)
    assert del_approved.status_code == 409

    # Deleting draft needs_review invoice succeeds with 204 and logs standalone audit event
    del_draft = client.delete(f"/api/v1/invoices/{ids_a['draft']}", headers=headers_a)
    assert del_draft.status_code == 204

    after_del = client.get("/api/v1/invoices", headers=headers_a)
    assert after_del.status_code == 200
    assert after_del.json()["pagination"]["total_items"] == 2

    with SessionLocal() as db:
        deleted_ev = db.scalar(
            select(AuditEvent).where(
                AuditEvent.user_id == user_a_id,
                AuditEvent.event_type == "invoice.deleted",
            )
        )
        assert deleted_ev is not None
        assert deleted_ev.metadata_json.get("invoice_number") == "INV-HFP-202"
