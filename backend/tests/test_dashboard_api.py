import hashlib
import uuid
from datetime import UTC, date, datetime
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete

from app.core.config import Settings, get_settings
from app.core.rate_limit import rate_limiter
from app.db.normalization import normalize_invoice_number, normalize_vendor_name
from app.db.session import SessionLocal, get_db
from app.demo.seed import seed_demo_data
from app.main import create_app
from app.models import AuditEvent, Invoice, RefreshToken, User, Vendor
from app.models.enums import DuplicateStatus, InvoiceStatus, SourceType, ValidationStatus


@pytest.fixture()
def pg_dashboard_env():
    """Run dashboard integration assertions against live PostgreSQL with strict user cleanup."""
    rate_limiter.reset()
    test_settings = Settings(
        APP_ENV="test",
        AUTH_SECRET="dashboard-pg-test-secret-0123456789abcdef0123456789abcdef",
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


def _seed_user_invoices(db, user: User) -> None:
    suffix = uuid.uuid4().hex[:6]
    vendor_usd = Vendor(
        id=uuid.uuid4(),
        is_demo=False,
        user_id=user.id,
        name="Alpha Tech Supply",
        normalized_name=normalize_vendor_name("Alpha Tech Supply"),
    )
    vendor_eur = Vendor(
        id=uuid.uuid4(),
        is_demo=False,
        user_id=user.id,
        name="Berlin Office GmbH",
        normalized_name=normalize_vendor_name("Berlin Office GmbH"),
    )
    db.add_all([vendor_usd, vendor_eur])
    db.flush()

    rows = [
        Invoice(
            id=uuid.uuid4(),
            is_demo=False,
            user_id=user.id,
            vendor_id=vendor_usd.id,
            status=InvoiceStatus.APPROVED.value,
            source_type=SourceType.UPLOAD.value,
            original_filename="alpha_oct.pdf",
            mime_type="application/pdf",
            file_size_bytes=1024,
            file_sha256=hashlib.sha256(f"alpha-oct-{suffix}".encode()).hexdigest(),
            vendor_name_extracted="Alpha Tech Supply",
            invoice_number="INV-ALPHA-10",
            invoice_number_normalized=normalize_invoice_number("INV-ALPHA-10"),
            invoice_date=date(2026, 10, 15),
            currency="USD",
            subtotal_amount=Decimal("1000.00"),
            tax_amount=Decimal("100.00"),
            discount_amount=Decimal("0.00"),
            total_amount=Decimal("1100.00"),
            ai_confidence=Decimal("0.960"),
            validation_status=ValidationStatus.PASSED.value,
            validation_issues_json=[],
            duplicate_status=DuplicateStatus.NONE.value,
            duplicate_details_json=[],
            created_at=datetime(2026, 10, 16, 9, 0, tzinfo=UTC),
        ),
        Invoice(
            id=uuid.uuid4(),
            is_demo=False,
            user_id=user.id,
            vendor_id=vendor_usd.id,
            status=InvoiceStatus.NEEDS_REVIEW.value,
            source_type=SourceType.UPLOAD.value,
            original_filename="alpha_nov.pdf",
            mime_type="application/pdf",
            file_size_bytes=1024,
            file_sha256=hashlib.sha256(f"alpha-nov-{suffix}".encode()).hexdigest(),
            vendor_name_extracted="Alpha Tech Supply",
            invoice_number="INV-ALPHA-11",
            invoice_number_normalized=normalize_invoice_number("INV-ALPHA-11"),
            invoice_date=date(2026, 11, 20),
            currency="USD",
            subtotal_amount=Decimal("400.00"),
            tax_amount=Decimal("40.00"),
            discount_amount=Decimal("0.00"),
            total_amount=Decimal("450.00"),
            ai_confidence=Decimal("0.900"),
            validation_status=ValidationStatus.FAILED.value,
            validation_issues_json=[],
            duplicate_status=DuplicateStatus.NONE.value,
            duplicate_details_json=[],
            created_at=datetime(2026, 11, 21, 9, 0, tzinfo=UTC),
        ),
        Invoice(
            id=uuid.uuid4(),
            is_demo=False,
            user_id=user.id,
            vendor_id=vendor_eur.id,
            status=InvoiceStatus.APPROVED.value,
            source_type=SourceType.UPLOAD.value,
            original_filename="berlin_nov.pdf",
            mime_type="application/pdf",
            file_size_bytes=1024,
            file_sha256=hashlib.sha256(f"berlin-nov-{suffix}".encode()).hexdigest(),
            vendor_name_extracted="Berlin Office GmbH",
            invoice_number="INV-BER-20",
            invoice_number_normalized=normalize_invoice_number("INV-BER-20"),
            invoice_date=date(2026, 11, 10),
            currency="EUR",
            subtotal_amount=Decimal("800.00"),
            tax_amount=Decimal("160.00"),
            discount_amount=Decimal("0.00"),
            total_amount=Decimal("960.00"),
            ai_confidence=Decimal("0.970"),
            validation_status=ValidationStatus.PASSED.value,
            validation_issues_json=[],
            duplicate_status=DuplicateStatus.NONE.value,
            duplicate_details_json=[],
            created_at=datetime(2026, 11, 11, 9, 0, tzinfo=UTC),
        ),
    ]
    db.add_all(rows)
    db.commit()


def test_demo_dashboard_summary_aggregates_and_date_filtering(pg_dashboard_env) -> None:
    client, _ = pg_dashboard_env

    full_resp = client.get("/api/v1/demo/dashboard/summary")
    assert full_resp.status_code == 200
    full_data = full_resp.json()
    assert full_data["mode"] == "demo"
    assert full_data["active_currency"] == "USD"
    assert full_data["available_currencies"] == ["USD", "EUR"]
    assert full_data["kpis"]["total_invoices"] == 8
    assert full_data["kpis"]["approved_count"] == 4
    assert full_data["kpis"]["approved_spend_amount"] == "14690.00"
    assert full_data["kpis"]["needs_review_count"] == 3
    assert full_data["kpis"]["needs_review_amount"] == "3290.00"
    assert full_data["kpis"]["flagged_issues_count"] == 2
    assert [m["month"] for m in full_data["monthly_spend"]] == ["2026-09", "2026-10", "2026-11"]
    assert len(full_data["attention_invoices"]) == 3

    nov_resp = client.get(
        "/api/v1/demo/dashboard/summary",
        params={"date_from": "2026-11-01", "date_to": "2026-11-30"},
    )
    assert nov_resp.status_code == 200
    nov_data = nov_resp.json()
    assert nov_data["date_from"] == "2026-11-01"
    assert nov_data["date_to"] == "2026-11-30"
    assert nov_data["kpis"]["total_invoices"] == 5
    assert nov_data["kpis"]["approved_count"] == 2
    assert nov_data["kpis"]["approved_spend_amount"] == "5350.00"
    assert [m["month"] for m in nov_data["monthly_spend"]] == ["2026-11"]
    assert nov_data["available_currencies"] == ["USD", "EUR"]

    eur_resp = client.get("/api/v1/demo/dashboard/summary", params={"currency": "EUR"})
    assert eur_resp.status_code == 200
    eur_data = eur_resp.json()
    assert eur_data["active_currency"] == "EUR"
    assert eur_data["kpis"]["needs_review_amount"] == "960.00"
    assert eur_data["kpis"]["approved_spend_amount"] == "0.00"

    invalid_range = client.get(
        "/api/v1/demo/dashboard/summary",
        params={"date_from": "2026-12-01", "date_to": "2026-11-01"},
    )
    assert invalid_range.status_code == 422
    assert invalid_range.json()["error"]["code"] == "VALIDATION_ERROR"


def test_user_dashboard_empty_currency_date_isolation(pg_dashboard_env) -> None:
    client, created_user_ids = pg_dashboard_env

    assert client.get("/api/v1/dashboard/summary").status_code == 401

    suffix = uuid.uuid4().hex[:8]
    reg_empty = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Empty Owner",
            "email": f"empty-{suffix}@example.com",
            "password": "EmptyUser2026",
        },
    )
    assert reg_empty.status_code == 201
    created_user_ids.append(uuid.UUID(reg_empty.json()["user"]["id"]))
    empty_headers = {"Authorization": f"Bearer {reg_empty.json()['access_token']}"}

    empty_dash = client.get("/api/v1/dashboard/summary", headers=empty_headers)
    assert empty_dash.status_code == 200
    ed = empty_dash.json()
    assert ed["mode"] == "user"
    assert ed["kpis"]["total_invoices"] == 0
    assert ed["kpis"]["approved_spend_amount"] == "0.00"
    assert ed["kpis"]["needs_review_amount"] == "0.00"
    assert ed["monthly_spend"] == []
    assert ed["top_vendors"] == []
    assert ed["attention_invoices"] == []

    reg_user = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Ledger Owner",
            "email": f"ledger-{suffix}@example.com",
            "password": "LedgerUser2026",
        },
    )
    assert reg_user.status_code == 201
    owner_id = uuid.UUID(reg_user.json()["user"]["id"])
    created_user_ids.append(owner_id)
    owner_headers = {"Authorization": f"Bearer {reg_user.json()['access_token']}"}

    with SessionLocal() as db:
        owner = db.get(User, owner_id)
        assert owner is not None
        _seed_user_invoices(db, owner)

    usd_dash = client.get("/api/v1/dashboard/summary", headers=owner_headers).json()
    assert usd_dash["active_currency"] == "USD"
    assert usd_dash["kpis"]["total_invoices"] == 3
    assert usd_dash["kpis"]["approved_count"] == 2
    assert usd_dash["kpis"]["approved_spend_amount"] == "1100.00"
    assert usd_dash["kpis"]["needs_review_amount"] == "450.00"
    assert usd_dash["kpis"]["flagged_issues_count"] == 1
    assert len(usd_dash["top_vendors"]) == 1
    assert usd_dash["top_vendors"][0]["vendor_name"] == "Alpha Tech Supply"

    eur_dash = client.get(
        "/api/v1/dashboard/summary",
        headers=owner_headers,
        params={"currency": "EUR"},
    ).json()
    assert eur_dash["active_currency"] == "EUR"
    assert eur_dash["kpis"]["approved_spend_amount"] == "960.00"
    assert eur_dash["top_vendors"][0]["vendor_name"] == "Berlin Office GmbH"

    nov_usd = client.get(
        "/api/v1/dashboard/summary",
        headers=owner_headers,
        params={"date_from": "2026-11-01", "date_to": "2026-11-30"},
    ).json()
    assert nov_usd["kpis"]["total_invoices"] == 2
    assert nov_usd["kpis"]["approved_spend_amount"] == "0.00"

    still_empty = client.get("/api/v1/dashboard/summary", headers=empty_headers).json()
    assert still_empty["kpis"]["total_invoices"] == 0
