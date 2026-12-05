import hashlib
import uuid
from datetime import UTC, date
from decimal import Decimal

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.db.normalization import normalize_invoice_number, normalize_vendor_name
from app.db.session import SessionLocal
from app.demo.seed import seed_demo_data
from app.models import (
    AuditActorType,
    AuditEvent,
    DuplicateStatus,
    Invoice,
    InvoiceDocument,
    InvoiceLineItem,
    InvoiceStatus,
    SourceType,
    ValidationStatus,
    Vendor,
)
from app.services import invoice_approval
from app.services.invoice_approval import approve_invoice_transaction, find_exact_file_duplicates


@pytest.fixture()
def pg_session() -> Session:
    """Provide a PostgreSQL session and clean up any test-created rows after each test."""
    created_vendor_ids: list[uuid.UUID] = []
    created_invoice_ids: list[uuid.UUID] = []

    session = SessionLocal()
    session.info["created_vendor_ids"] = created_vendor_ids
    session.info["created_invoice_ids"] = created_invoice_ids
    try:
        yield session
    finally:
        session.rollback()
        try:
            for inv_id in created_invoice_ids:
                inv = session.get(Invoice, inv_id)
                if inv is not None:
                    session.delete(inv)
            for vendor_id in created_vendor_ids:
                vendor = session.get(Vendor, vendor_id)
                if vendor is not None:
                    session.delete(vendor)
            session.commit()
        finally:
            session.close()


def _create_vendor(session: Session, *, is_demo: bool, name: str) -> Vendor:
    vendor = Vendor(
        is_demo=is_demo,
        name=name,
        normalized_name=normalize_vendor_name(name),
        email="billing@test-vendor.example",
    )
    session.add(vendor)
    session.flush()
    session.info["created_vendor_ids"].append(vendor.id)
    return vendor


def _create_invoice(
    session: Session,
    *,
    is_demo: bool,
    vendor_id: uuid.UUID | None,
    invoice_number: str | None = "INV-TEST-001",
    status: str = InvoiceStatus.NEEDS_REVIEW.value,
    validation_status: str = ValidationStatus.PASSED.value,
    duplicate_status: str = DuplicateStatus.NONE.value,
    file_sha256: str | None = None,
    currency: str | None = "USD",
) -> Invoice:
    unique_token = uuid.uuid4().hex
    digest = file_sha256 or hashlib.sha256(unique_token.encode()).hexdigest()
    invoice = Invoice(
        is_demo=is_demo,
        vendor_id=vendor_id,
        status=status,
        source_type=SourceType.UPLOAD.value,
        original_filename=f"test_{unique_token[:8]}.pdf",
        mime_type="application/pdf",
        file_size_bytes=1024,
        file_sha256=digest,
        vendor_name_extracted="Test Vendor",
        invoice_number=invoice_number,
        invoice_number_normalized=(
            normalize_invoice_number(invoice_number) if invoice_number else None
        ),
        invoice_date=date(2026, 12, 1),
        due_date=date(2026, 12, 31),
        currency=currency,
        subtotal_amount=Decimal("100.00"),
        tax_amount=Decimal("10.00"),
        discount_amount=Decimal("0.00"),
        total_amount=Decimal("110.00"),
        ai_confidence=Decimal("0.975"),
        validation_status=validation_status,
        duplicate_status=duplicate_status,
    )
    session.add(invoice)
    session.flush()
    session.info["created_invoice_ids"].append(invoice.id)
    return invoice


def test_pg_uuid_utc_timestamps_and_decimal_precision(pg_session: Session) -> None:
    suffix = uuid.uuid4().hex[:8]
    vendor = _create_vendor(pg_session, is_demo=False, name=f"Precision Vendor {suffix}")
    invoice = _create_invoice(
        pg_session,
        is_demo=False,
        vendor_id=vendor.id,
        invoice_number=f"INV-{suffix}",
    )
    line_item = InvoiceLineItem(
        invoice_id=invoice.id,
        line_order=1,
        description="High-precision usage unit",
        quantity=Decimal("12.3456"),
        unit_price=Decimal("8.1234"),
        tax_amount=Decimal("10.00"),
        line_total=Decimal("100.29"),
    )
    doc = InvoiceDocument(
        invoice_id=invoice.id,
        mime_type="application/pdf",
        file_size_bytes=16,
        content_bytes=b"%PDF-1.4\n%test\n",
    )
    audit = AuditEvent(
        invoice_id=invoice.id,
        is_demo=False,
        event_type="invoice.uploaded",
        actor_type=AuditActorType.OPERATOR.value,
        actor_label="Operator",
        summary="Uploaded test invoice",
        metadata_json={"bytes": 16},
    )
    pg_session.add_all([line_item, doc, audit])
    pg_session.commit()

    fetched_inv = pg_session.get(Invoice, invoice.id)
    assert fetched_inv is not None
    assert isinstance(fetched_inv.id, uuid.UUID)
    assert fetched_inv.created_at.tzinfo == UTC
    assert fetched_inv.updated_at.tzinfo == UTC
    assert fetched_inv.total_amount == Decimal("110.00")
    assert fetched_inv.ai_confidence == Decimal("0.975")

    fetched_item = pg_session.scalar(
        select(InvoiceLineItem).where(InvoiceLineItem.invoice_id == invoice.id)
    )
    assert fetched_item is not None
    assert fetched_item.quantity == Decimal("12.3456")
    assert fetched_item.unit_price == Decimal("8.1234")
    assert fetched_item.line_total == Decimal("100.29")


def test_pg_normalized_invoice_number_unique_within_vendor_and_workspace(
    pg_session: Session,
) -> None:
    suffix = uuid.uuid4().hex[:8]
    live_vendor = _create_vendor(pg_session, is_demo=False, name=f"Unique Vendor {suffix}")
    demo_vendor = _create_vendor(pg_session, is_demo=True, name=f"Unique Vendor {suffix}")

    _create_invoice(
        pg_session,
        is_demo=False,
        vendor_id=live_vendor.id,
        invoice_number=f"INV-{suffix}-100",
        status=InvoiceStatus.NEEDS_REVIEW.value,
    )
    pg_session.commit()

    # Same workspace + same vendor + equivalent normalized invoice number -> IntegrityError
    with pytest.raises(IntegrityError):
        _create_invoice(
            pg_session,
            is_demo=False,
            vendor_id=live_vendor.id,
            invoice_number=f"inv {suffix} 100",
            status=InvoiceStatus.APPROVED.value,
        )
        pg_session.commit()
    pg_session.rollback()

    # Different workspace (is_demo=True) with same vendor name & invoice number succeeds
    demo_inv = _create_invoice(
        pg_session,
        is_demo=True,
        vendor_id=demo_vendor.id,
        invoice_number=f"INV-{suffix}-100",
        status=InvoiceStatus.APPROVED.value,
    )
    # Rejected invoice in same live workspace does not violate active uniqueness
    rejected_inv = _create_invoice(
        pg_session,
        is_demo=False,
        vendor_id=live_vendor.id,
        invoice_number=f"INV-{suffix}-100",
        status=InvoiceStatus.REJECTED.value,
    )
    pg_session.commit()
    assert demo_inv.id is not None
    assert rejected_inv.id is not None


def test_pg_vendor_unique_per_workspace(pg_session: Session) -> None:
    suffix = uuid.uuid4().hex[:8]
    _create_vendor(pg_session, is_demo=False, name=f"Acme Sample, LLC {suffix}")
    pg_session.commit()

    with pytest.raises(IntegrityError):
        _create_vendor(pg_session, is_demo=False, name=f"ACME SAMPLE LLC {suffix}")
        pg_session.commit()
    pg_session.rollback()

    other_workspace_vendor = _create_vendor(
        pg_session, is_demo=True, name=f"ACME SAMPLE LLC {suffix}"
    )
    pg_session.commit()
    assert other_workspace_vendor.is_demo is True


def test_pg_check_constraints_enforced(pg_session: Session) -> None:
    suffix = uuid.uuid4().hex[:8]
    vendor = _create_vendor(pg_session, is_demo=False, name=f"Constraint Vendor {suffix}")
    pg_session.commit()

    with pytest.raises(IntegrityError):
        _create_invoice(
            pg_session,
            is_demo=False,
            vendor_id=vendor.id,
            invoice_number=f"BAD-STATUS-{suffix}",
            status="bogus_status",
        )
        pg_session.commit()
    pg_session.rollback()

    valid_inv = _create_invoice(
        pg_session,
        is_demo=False,
        vendor_id=vendor.id,
        invoice_number=f"VALID-{suffix}",
    )
    pg_session.commit()

    with pytest.raises(IntegrityError):
        pg_session.add(
            InvoiceLineItem(
                invoice_id=valid_inv.id,
                line_order=0,
                description="Invalid line order",
                line_total=Decimal("10.00"),
            )
        )
        pg_session.commit()
    pg_session.rollback()

    with pytest.raises(IntegrityError):
        pg_session.add(
            AuditEvent(
                invoice_id=valid_inv.id,
                is_demo=False,
                event_type="invoice.test",
                actor_type="unknown_actor",
                actor_label="Unknown",
                summary="Invalid actor type",
            )
        )
        pg_session.commit()
    pg_session.rollback()


def test_pg_foreign_keys_cascade_and_set_null(pg_session: Session) -> None:
    suffix = uuid.uuid4().hex[:8]
    vendor = _create_vendor(pg_session, is_demo=False, name=f"FK Vendor {suffix}")
    invoice = _create_invoice(
        pg_session,
        is_demo=False,
        vendor_id=vendor.id,
        invoice_number=f"FK-{suffix}",
    )
    line_item = InvoiceLineItem(
        invoice_id=invoice.id,
        line_order=1,
        description="Cascade item",
        line_total=Decimal("100.00"),
    )
    doc = InvoiceDocument(
        invoice_id=invoice.id,
        mime_type="application/pdf",
        file_size_bytes=9,
        content_bytes=b"%PDF-1.4\n",
    )
    audit = AuditEvent(
        invoice_id=invoice.id,
        is_demo=False,
        event_type="invoice.uploaded",
        actor_type=AuditActorType.OPERATOR.value,
        actor_label="Operator",
        summary="Uploaded",
    )
    pg_session.add_all([line_item, doc, audit])
    pg_session.commit()

    # Deleting vendor sets invoice.vendor_id to NULL without deleting invoice
    pg_session.delete(vendor)
    pg_session.commit()
    pg_session.info["created_vendor_ids"].remove(vendor.id)

    pg_session.expire_all()
    surviving_inv = pg_session.get(Invoice, invoice.id)
    assert surviving_inv is not None
    assert surviving_inv.vendor_id is None

    # Deleting invoice cascades to line items, document, and audit events
    pg_session.delete(surviving_inv)
    pg_session.commit()
    pg_session.info["created_invoice_ids"].remove(invoice.id)

    assert pg_session.get(InvoiceDocument, invoice.id) is None
    assert pg_session.get(InvoiceLineItem, line_item.id) is None
    assert pg_session.get(AuditEvent, audit.id) is None


def test_pg_exact_file_hash_duplicate_lookup_isolated_by_workspace(pg_session: Session) -> None:
    suffix = uuid.uuid4().hex[:8]
    shared_hash = hashlib.sha256(f"exact-doc-{suffix}".encode()).hexdigest()

    live_vendor = _create_vendor(pg_session, is_demo=False, name=f"Hash Live {suffix}")
    demo_vendor = _create_vendor(pg_session, is_demo=True, name=f"Hash Demo {suffix}")

    live_active = _create_invoice(
        pg_session,
        is_demo=False,
        vendor_id=live_vendor.id,
        invoice_number=f"HASH-1-{suffix}",
        file_sha256=shared_hash,
    )
    _create_invoice(
        pg_session,
        is_demo=False,
        vendor_id=live_vendor.id,
        invoice_number=f"HASH-REJ-{suffix}",
        status=InvoiceStatus.REJECTED.value,
        file_sha256=shared_hash,
    )
    _create_invoice(
        pg_session,
        is_demo=True,
        vendor_id=demo_vendor.id,
        invoice_number=f"HASH-DEMO-{suffix}",
        file_sha256=shared_hash,
    )
    pg_session.commit()

    live_matches = find_exact_file_duplicates(
        pg_session,
        is_demo=False,
        file_sha256=shared_hash,
    )
    assert [inv.id for inv in live_matches] == [live_active.id]


def test_pg_transactional_invoice_approval_and_rollback(
    pg_session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    suffix = uuid.uuid4().hex[:8]
    vendor = _create_vendor(pg_session, is_demo=False, name=f"Approval Vendor {suffix}")

    failed_inv = _create_invoice(
        pg_session,
        is_demo=False,
        vendor_id=vendor.id,
        invoice_number=f"FAIL-{suffix}",
        validation_status=ValidationStatus.FAILED.value,
    )
    dup_inv = _create_invoice(
        pg_session,
        is_demo=False,
        vendor_id=vendor.id,
        invoice_number=f"DUP-{suffix}",
        duplicate_status=DuplicateStatus.POTENTIAL_DUPLICATE.value,
    )
    clean_inv = _create_invoice(
        pg_session,
        is_demo=False,
        vendor_id=vendor.id,
        invoice_number=f"CLEAN-{suffix}",
    )
    pg_session.commit()

    # Cross-workspace isolation blocks approval
    with pytest.raises(AppError) as err_ws:
        approve_invoice_transaction(pg_session, invoice_id=clean_inv.id, is_demo=True)
    assert err_ws.value.code == "NOT_FOUND"

    # Validation gate blocks approval
    with pytest.raises(AppError) as err_val:
        approve_invoice_transaction(pg_session, invoice_id=failed_inv.id, is_demo=False)
    assert err_val.value.code == "VALIDATION_GATE_FAILED"

    # Duplicate gate blocks approval without override reason
    with pytest.raises(AppError) as err_dup:
        approve_invoice_transaction(pg_session, invoice_id=dup_inv.id, is_demo=False)
    assert err_dup.value.code == "DUPLICATE_OVERRIDE_REQUIRED"

    # Rollback atomicity: failure during audit event write rolls back status change
    original_record_audit = invoice_approval.record_audit_event

    def broken_audit(*args, **kwargs):
        raise RuntimeError("Simulated audit write failure")

    monkeypatch.setattr(invoice_approval, "record_audit_event", broken_audit)
    with pytest.raises(RuntimeError, match="Simulated audit write failure"):
        approve_invoice_transaction(pg_session, invoice_id=clean_inv.id, is_demo=False)

    pg_session.expire_all()
    unchanged = pg_session.get(Invoice, clean_inv.id)
    assert unchanged is not None
    assert unchanged.status == InvoiceStatus.NEEDS_REVIEW.value
    assert unchanged.reviewed_at is None

    # Restore audit helper and execute successful atomic approval
    monkeypatch.setattr(invoice_approval, "record_audit_event", original_record_audit)
    approved = approve_invoice_transaction(
        pg_session,
        invoice_id=clean_inv.id,
        is_demo=False,
        actor_label="Operator",
        notes="Verified line items.",
    )
    assert approved.status == InvoiceStatus.APPROVED.value
    assert approved.reviewed_by == "Operator"
    assert approved.reviewed_at is not None

    audit_events = pg_session.scalars(
        select(AuditEvent).where(
            AuditEvent.invoice_id == clean_inv.id,
            AuditEvent.event_type == "invoice.approved",
        )
    ).all()
    assert len(audit_events) == 1
    assert audit_events[0].is_demo is False


def test_pg_seed_demo_data_idempotent(pg_session: Session) -> None:
    first_counts = seed_demo_data(pg_session)
    second_counts = seed_demo_data(pg_session)

    assert first_counts == {"vendors": 6, "invoices": 8}
    assert second_counts == {"vendors": 6, "invoices": 8}

    demo_invoices = pg_session.scalars(select(Invoice).where(Invoice.is_demo.is_(True))).all()
    assert len(demo_invoices) == 8
