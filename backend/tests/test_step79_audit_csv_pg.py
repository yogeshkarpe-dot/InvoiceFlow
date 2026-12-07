import csv
import hashlib
import io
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
from app.models import AuditEvent, Invoice, InvoiceLineItem, RefreshToken, User, Vendor
from app.models.enums import (
    AuditActorType,
    DuplicateStatus,
    InvoiceStatus,
    SourceType,
    ValidationStatus,
)
from app.services.audit_service import audit_event_to_response, record_audit_event


@pytest.fixture()
def pg_step79_env():
    """Run Step 7.9 audit-log and CSV export integration checks against PostgreSQL 18."""
    rate_limiter.reset()
    test_settings = Settings(
        APP_ENV="test",
        AUTH_SECRET="step79-pg-test-secret-0123456789abcdef0123456789abcdef0123456",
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


def _register_user(
    client: TestClient,
    created_user_ids: list[uuid.UUID],
    label: str,
) -> tuple[uuid.UUID, dict[str, str]]:
    suffix = uuid.uuid4().hex[:8]
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": f"QA User {label}",
            "email": f"step79-{label}-{suffix}@example.com",
            "password": "Step79Password1!",
        },
    )
    assert resp.status_code == 201
    data = resp.json()
    uid = uuid.UUID(data["user"]["id"])
    created_user_ids.append(uid)
    return uid, {"Authorization": f"Bearer {data['access_token']}"}


def _create_invoice_row(
    db,
    *,
    user_id: uuid.UUID,
    vendor_name: str,
    vendor_tax_id: str | None = "TAX-79",
    invoice_number: str,
    invoice_date: date | None = date(2026, 11, 20),
    due_date: date | None = date(2026, 12, 20),
    currency: str | None = "USD",
    po_number: str | None = "PO-79",
    subtotal: Decimal | None = Decimal("100.00"),
    tax: Decimal | None = Decimal("10.00"),
    discount: Decimal | None = Decimal("0.00"),
    total: Decimal | None = Decimal("110.00"),
    inv_status: str = InvoiceStatus.NEEDS_REVIEW.value,
    val_status: str = ValidationStatus.PASSED.value,
    dup_status: str = DuplicateStatus.NONE.value,
    rejection_reason: str | None = None,
    lines: list[dict] | None = None,
) -> Invoice:
    vendor = Vendor(
        id=uuid.uuid4(),
        is_demo=False,
        user_id=user_id,
        name=vendor_name,
        normalized_name=normalize_vendor_name(vendor_name),
        tax_id=vendor_tax_id,
    )
    db.add(vendor)
    db.flush()

    inv_id = uuid.uuid4()
    sha = hashlib.sha256(f"{inv_id}:{invoice_number}".encode()).hexdigest()
    invoice = Invoice(
        id=inv_id,
        is_demo=False,
        user_id=user_id,
        vendor_id=vendor.id,
        status=inv_status,
        source_type=SourceType.UPLOAD.value,
        original_filename=f"{invoice_number}.pdf",
        mime_type="application/pdf",
        file_size_bytes=2048,
        file_sha256=sha,
        vendor_name_extracted=vendor_name,
        vendor_tax_id_extracted=vendor_tax_id,
        invoice_number=invoice_number,
        invoice_number_normalized=normalize_invoice_number(invoice_number),
        invoice_date=invoice_date,
        due_date=due_date,
        currency=currency,
        po_number=po_number,
        subtotal_amount=subtotal,
        tax_amount=tax,
        discount_amount=discount,
        total_amount=total,
        ai_confidence=Decimal("0.945"),
        validation_status=val_status,
        validation_issues_json=[],
        duplicate_status=dup_status,
        duplicate_details_json=[],
        rejection_reason=rejection_reason,
    )
    db.add(invoice)
    db.flush()

    for idx, line in enumerate(lines or [], start=1):
        db.add(
            InvoiceLineItem(
                id=uuid.uuid4(),
                invoice_id=inv_id,
                line_order=idx,
                description=line["description"],
                quantity=line.get("quantity"),
                unit_price=line.get("unit_price"),
                tax_amount=line.get("tax_amount"),
                line_total=line.get("line_total"),
            )
        )
    db.commit()
    return invoice


def test_audit_log_filters_isolation_tie_breaking_and_metadata_redaction(pg_step79_env) -> None:
    client, created_user_ids = pg_step79_env
    user_a_id, headers_a = _register_user(client, created_user_ids, "audit-a")
    user_b_id, headers_b = _register_user(client, created_user_ids, "audit-b")

    assert client.get("/api/v1/audit-events").status_code == 401

    with SessionLocal() as db:
        inv_a1 = _create_invoice_row(
            db,
            user_id=user_a_id,
            vendor_name="Northwind Logistics GmbH",
            invoice_number="INV-NW-1001",
            lines=[
                {
                    "description": "Freight Dispatch",
                    "quantity": Decimal("1.0000"),
                    "unit_price": Decimal("100.0000"),
                    "tax_amount": Decimal("10.00"),
                    "line_total": Decimal("100.00"),
                }
            ],
        )
        inv_b1 = _create_invoice_row(
            db,
            user_id=user_b_id,
            vendor_name="Foreign Tenant Corp",
            invoice_number="INV-FOREIGN-999",
        )
        shared_ts = datetime(2026, 11, 25, 14, 0, 0, tzinfo=UTC)
        # Seed 5 same-timestamp events on inv_a1 for deterministic pagination tie-breaking.
        for seq in range(5):
            ev = AuditEvent(
                id=uuid.UUID(int=0x100000 + seq),
                invoice_id=inv_a1.id,
                is_demo=False,
                user_id=user_a_id,
                event_type="invoice.validated" if seq < 4 else "invoice.uploaded",
                actor_type=AuditActorType.SYSTEM.value if seq < 4 else AuditActorType.USER.value,
                actor_label="Deterministic Validator" if seq < 4 else "QA User audit-a",
                summary=f"Sequence event #{seq} with token-safe metadata",
                metadata_json={
                    "seq": seq,
                    "api_key": "SHOULD_BE_REDACTED",
                    "password": "SHOULD_BE_REDACTED",
                },
                created_at=shared_ts,
            )
            db.add(ev)
        # Also record one event on an earlier day and one foreign event
        db.add(
            AuditEvent(
                id=uuid.uuid4(),
                invoice_id=inv_b1.id,
                is_demo=False,
                user_id=user_b_id,
                event_type="invoice.approved",
                actor_type=AuditActorType.USER.value,
                actor_label="Foreign Actor",
                summary="Foreign user approval event INV-FOREIGN-999",
                metadata_json={},
                created_at=shared_ts,
            )
        )
        db.commit()
        inv_a1_id = inv_a1.id

    # Edit, approve, and verify transactional audit events populate invoice_number & diffs
    edit_resp = client.patch(
        f"/api/v1/invoices/{inv_a1_id}",
        headers=headers_a,
        json={"po_number": "PO-UPDATED-88"},
    )
    assert edit_resp.status_code == 200

    # Approve via workflow
    approve_resp = client.post(
        f"/api/v1/invoices/{inv_a1_id}/approve",
        headers=headers_a,
        json={"notes": "Approved after PO update."},
    )
    assert approve_resp.status_code == 200

    # Invalid update on approved invoice -> 409 CONFLICT, must NOT write bogus event
    before_count = client.get("/api/v1/audit-events", headers=headers_a).json()[
        "pagination"
    ]["total_items"]
    failed_patch = client.patch(
        f"/api/v1/invoices/{inv_a1_id}",
        headers=headers_a,
        json={"po_number": "PO-SHOULD-FAIL"},
    )
    assert failed_patch.status_code == 409
    after_count = client.get("/api/v1/audit-events", headers=headers_a).json()[
        "pagination"
    ]["total_items"]
    assert after_count == before_count

    # Strict cross-user isolation (User B sees only own auth.registered + own INV-FOREIGN-999 event)
    list_b = client.get("/api/v1/audit-events", headers=headers_b).json()
    assert list_b["pagination"]["total_items"] == 2
    assert "INV-NW-1001" not in str(list_b)
    foreign_resp = client.get(f"/api/v1/invoices/{inv_a1_id}/audit-events", headers=headers_b)
    assert foreign_resp.status_code == 404

    # Global search by invoice number & joined metadata + sensitive key redaction
    search_resp = client.get(
        "/api/v1/audit-events",
        headers=headers_a,
        params={"q": "INV-NW-1001", "actor_type": "system", "page_size": 2, "page": 1},
    )
    assert search_resp.status_code == 200
    search_body = search_resp.json()
    assert search_body["pagination"]["total_items"] >= 4
    first_item = search_body["items"][0]
    assert first_item["invoice_number"] == "INV-NW-1001"
    assert first_item["vendor_name"] == "Northwind Logistics GmbH"
    assert "api_key" not in str(search_body)
    assert "SHOULD_BE_REDACTED" not in str(search_body)

    # Same-timestamp deterministic tie-broken pagination page 1 vs page 2 (no duplicates/gaps)
    p1 = client.get(
        "/api/v1/audit-events",
        headers=headers_a,
        params={"date_from": "2026-11-25", "date_to": "2026-11-25", "page": 1, "page_size": 3},
    ).json()
    p2 = client.get(
        "/api/v1/audit-events",
        headers=headers_a,
        params={"date_from": "2026-11-25", "date_to": "2026-11-25", "page": 2, "page_size": 3},
    ).json()
    ids1 = {ev["id"] for ev in p1["items"]}
    ids2 = {ev["id"] for ev in p2["items"]}
    assert len(ids1) == 3
    assert len(ids2) == 2
    assert ids1.isdisjoint(ids2)

    # Invalid date range rejected with 422 VALIDATION_ERROR
    bad_range = client.get(
        "/api/v1/audit-events",
        headers=headers_a,
        params={"date_from": "2026-12-10", "date_to": "2026-11-01"},
    )
    assert bad_range.status_code == 422
    assert bad_range.json()["error"]["code"] == "VALIDATION_ERROR"

    # record_audit_event + audit_event_to_response strip sensitive keys directly too
    with SessionLocal() as db:
        clean_ev = record_audit_event(
            db,
            is_demo=False,
            user_id=user_a_id,
            event_type="invoice.updated",
            actor_type=AuditActorType.USER,
            actor_label="QA User audit-a",
            summary="Direct sanitizer test",
            metadata_json={"safe": "ok", "access_token": "secret-jwt"},
        )
        db.flush()
        serialized = audit_event_to_response(clean_ev)
        assert serialized.metadata_json == {"safe": "ok"}
        db.rollback()


def test_csv_export_modes_filters_decimal_precision_and_cwe1236_pg(pg_step79_env) -> None:
    client, created_user_ids = pg_step79_env
    user_id, headers = _register_user(client, created_user_ids, "csv")

    with SessionLocal() as db:
        # 1) Adversarial CWE-1236 + commas + quotes + multiline + Unicode + 4dp quantities
        _create_invoice_row(
            db,
            user_id=user_id,
            vendor_name='=CMD|"calc"!A0, "Müller GmbH €"',
            vendor_tax_id=" +DE-999",
            invoice_number="@SUM(1,1)",
            invoice_date=date(2026, 11, 10),
            due_date=date(2026, 12, 10),
            currency="EUR",
            po_number="-PO\nLine2",
            subtotal=Decimal("250.50"),
            tax=Decimal("47.60"),
            discount=Decimal("-15.00"),
            total=Decimal("298.10"),
            inv_status=InvoiceStatus.REJECTED.value,
            val_status=ValidationStatus.PASSED.value,
            rejection_reason="\t=IMPORTXML(\"http://bad.example\")",
            lines=[
                {
                    "description": "=HYPERLINK(\"http://bad.example\")",
                    "quantity": Decimal("2.1250"),
                    "unit_price": Decimal("100.3333"),
                    "tax_amount": Decimal("47.60"),
                    "line_total": Decimal("213.21"),
                },
                {
                    "description": "Normal Logistics Fee, Zone \"B\"",
                    "quantity": Decimal("1.0000"),
                    "unit_price": Decimal("37.2900"),
                    "tax_amount": Decimal("0.00"),
                    "line_total": Decimal("37.29"),
                },
            ],
        )
        # 2) Nullable fields & 0 line items
        _create_invoice_row(
            db,
            user_id=user_id,
            vendor_name="NullLine Vendor",
            vendor_tax_id=None,
            invoice_number="INV-ZERO-LINES",
            invoice_date=None,
            due_date=None,
            currency="USD",
            po_number=None,
            subtotal=None,
            tax=None,
            discount=None,
            total=Decimal("-10.00"),
            inv_status=InvoiceStatus.NEEDS_REVIEW.value,
            lines=[],
        )

    # Filtered summary CSV (status=rejected) exports only matching EUR row with CWE-1236 & RFC 4180
    summary_resp = client.get(
        "/api/v1/invoices/export.csv",
        headers=headers,
        params={"export_mode": "summary", "currency": "EUR", "status": "rejected"},
    )
    assert summary_resp.status_code == 200
    assert summary_resp.headers["x-content-type-options"] == "nosniff"
    content_disp = summary_resp.headers["content-disposition"]
    assert 'attachment; filename="invoiceflow-export-' in content_disp

    rows = list(csv.reader(io.StringIO(summary_resp.text)))
    assert len(rows) == 2
    header = rows[0]
    row = rows[1]
    assert len(header) == 19
    assert row[2].startswith("'=") and "Müller GmbH €" in row[2]
    assert row[3].startswith("' +DE-999")
    assert row[4] == "'@SUM(1,1)"
    assert row[8].startswith("'-PO") and "\nLine2" in row[8]
    assert row[9] == "250.50"
    assert row[11] == "-15.00"  # Negative Decimal must preserve numeric minus without apostrophe!
    assert row[12] == "298.10"
    assert row[18].startswith("'\t=IMPORTXML")

    # Line items expanded mode (2 lines + 1 zero-line row = 3 data rows)
    lines_resp = client.get(
        "/api/v1/invoices/export.csv",
        headers=headers,
        params={"export_mode": "line_items"},
    )
    assert lines_resp.status_code == 200
    line_rows = list(csv.reader(io.StringIO(lines_resp.text)))
    assert len(line_rows) == 4  # 1 header + 2 items + 1 zero-line row
    assert len(line_rows[0]) == 13
    descs = [r[8] for r in line_rows[1:]]
    assert any(d.startswith("'=HYPERLINK") for d in descs)
    assert 'Normal Logistics Fee, Zone "B"' in descs
    qtys = [r[9] for r in line_rows[1:]]
    assert "2.1250" in qtys
    # Negative Decimal invoice_total retained numerically
    assert any(r[6] == "-10.00" and r[7] == "" for r in line_rows[1:])

    # Empty result filter still returns valid CSV header row
    empty_resp = client.get(
        "/api/v1/invoices/export.csv",
        headers=headers,
        params={"q": "NONEXISTENT_QUERY_999"},
    )
    assert empty_resp.status_code == 200
    empty_rows = list(csv.reader(io.StringIO(empty_resp.text)))
    assert len(empty_rows) == 1

    # Invalid export mode & date range return 422 cleanly
    assert (
        client.get(
            "/api/v1/invoices/export.csv",
            headers=headers,
            params={"export_mode": "raw_dump"},
        ).status_code
        == 422
    )
    assert (
        client.get(
            "/api/v1/invoices/export.csv",
            headers=headers,
            params={"date_from": "2026-12-01", "date_to": "2026-11-01"},
        ).status_code
        == 422
    )


def test_demo_audit_events_filters_and_isolation(pg_step79_env) -> None:
    client, created_user_ids = pg_step79_env
    user_id, headers = _register_user(client, created_user_ids, "demo-iso")

    with SessionLocal() as db:
        inv = _create_invoice_row(
            db,
            user_id=user_id,
            vendor_name="Private User Co",
            invoice_number="INV-PRIV-ISO-1",
        )
        inv_id = inv.id
    client.post(f"/api/v1/invoices/{inv_id}/approve", headers=headers, json={})

    # Public Demo audit feed excludes private user activity and supports full filters
    demo_page1 = client.get(
        "/api/v1/demo/audit-events",
        params={"page": 1, "page_size": 5},
    )
    assert demo_page1.status_code == 200
    body = demo_page1.json()
    assert body["pagination"]["total_items"] > 5
    assert "INV-PRIV-ISO-1" not in demo_page1.text
    assert all("invoice_number" in item for item in body["items"])

    demo_filtered = client.get(
        "/api/v1/demo/audit-events",
        params={"event_type": "invoice.approved", "q": "INV-2026-1004"},
    )
    assert demo_filtered.status_code == 200
    assert demo_filtered.json()["pagination"]["total_items"] >= 1
    assert demo_filtered.json()["items"][0]["event_type"] == "invoice.approved"

    demo_bad_dates = client.get(
        "/api/v1/demo/audit-events",
        params={"date_from": "2026-12-31", "date_to": "2026-01-01"},
    )
    assert demo_bad_dates.status_code == 422
