import hashlib
import uuid
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

import pytest
from sqlalchemy import select, text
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
    User,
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
    created_user_ids: list[uuid.UUID] = []

    session = SessionLocal()
    session.info["created_vendor_ids"] = created_vendor_ids
    session.info["created_invoice_ids"] = created_invoice_ids
    session.info["created_user_ids"] = created_user_ids
    try:
        yield session
    finally:
        session.rollback()
        session.expire_all()
        try:
            for inv_id in reversed(created_invoice_ids):
                inv = session.get(Invoice, inv_id)
                if inv is not None:
                    session.delete(inv)
            session.flush()
            for vendor_id in reversed(created_vendor_ids):
                vendor = session.get(Vendor, vendor_id)
                if vendor is not None:
                    session.delete(vendor)
            session.flush()
            for uid in reversed(created_user_ids):
                user = session.get(User, uid)
                if user is not None:
                    session.delete(user)
            session.commit()
        finally:
            session.close()


def _create_user(session: Session, *, label: str = "user") -> User:
    suffix = uuid.uuid4().hex[:8]
    user = User(
        email=f"{label}-{suffix}@test.example",
        full_name=f"Test {label.title()} {suffix}",
        password_hash="$argon2id$v=19$m=19456,t=2,p=1$c2FsdHNhbHRzYWx0$aGFzaGhhc2hoYXNo",
        is_active=True,
        token_version=1,
    )
    session.add(user)
    session.flush()
    session.info["created_user_ids"].append(user.id)
    return user


def _create_vendor(
    session: Session,
    *,
    is_demo: bool,
    name: str,
    user_id: uuid.UUID | None = None,
) -> Vendor:
    owner_id = None if is_demo else (user_id or _create_user(session, label="default").id)
    vendor = Vendor(
        is_demo=is_demo,
        user_id=owner_id,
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
    user_id: uuid.UUID | None = None,
    invoice_number: str | None = "INV-TEST-001",
    status: str = InvoiceStatus.NEEDS_REVIEW.value,
    validation_status: str = ValidationStatus.PASSED.value,
    duplicate_status: str = DuplicateStatus.NONE.value,
    duplicate_of_invoice_id: uuid.UUID | None = None,
    file_sha256: str | None = None,
    currency: str | None = "USD",
    invoice_date: date | None = date(2026, 12, 1),
    due_date: date | None = date(2026, 12, 31),
    subtotal_amount: Decimal | None = Decimal("100.00"),
    tax_amount: Decimal | None = Decimal("10.00"),
    discount_amount: Decimal | None = Decimal("0.00"),
    total_amount: Decimal | None = Decimal("110.00"),
    reviewed_at: datetime | None = None,
    with_matching_line_item: bool = False,
) -> Invoice:
    unique_token = uuid.uuid4().hex
    digest = file_sha256 or hashlib.sha256(unique_token.encode()).hexdigest()
    owner_id = user_id
    if not is_demo and owner_id is None and vendor_id is not None:
        v = session.get(Vendor, vendor_id)
        if v is not None:
            owner_id = v.user_id
    if not is_demo and owner_id is None:
        owner_id = _create_user(session, label="inv-owner").id
    invoice = Invoice(
        is_demo=is_demo,
        user_id=None if is_demo else owner_id,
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
        invoice_date=invoice_date,
        due_date=due_date,
        currency=currency,
        subtotal_amount=subtotal_amount,
        tax_amount=tax_amount,
        discount_amount=discount_amount,
        total_amount=total_amount,
        ai_confidence=Decimal("0.975"),
        validation_status=validation_status,
        duplicate_status=duplicate_status,
        duplicate_of_invoice_id=duplicate_of_invoice_id,
        reviewed_at=reviewed_at,
    )
    session.add(invoice)
    session.flush()
    if with_matching_line_item and subtotal_amount is not None:
        session.add(
            InvoiceLineItem(
                invoice_id=invoice.id,
                line_order=1,
                description="Standard line item",
                quantity=Decimal("1.0000"),
                unit_price=subtotal_amount.quantize(Decimal("0.0001")),
                tax_amount=tax_amount,
                line_total=subtotal_amount,
            )
        )
        session.flush()
    session.info["created_invoice_ids"].append(invoice.id)
    return invoice


def _assert_semantic_utc(
    dt: datetime,
    *,
    expected_instant: datetime | None = None,
    min_utc: datetime | None = None,
    max_utc: datetime | None = None,
) -> None:
    """Verify TIMESTAMPTZ value is timezone-aware and semantically equivalent to UTC."""
    assert dt.tzinfo is not None
    assert dt.utcoffset() is not None
    as_utc = dt.astimezone(UTC)
    assert as_utc.utcoffset() == timedelta(0)
    assert dt == as_utc
    if expected_instant is not None:
        assert dt == expected_instant.astimezone(UTC)
    if min_utc is not None:
        assert as_utc >= min_utc - timedelta(seconds=5)
    if max_utc is not None:
        assert as_utc <= max_utc + timedelta(seconds=5)


def test_pg_uuid_utc_timestamps_and_decimal_precision(pg_session: Session) -> None:
    suffix = uuid.uuid4().hex[:8]
    before_utc = datetime.now(UTC)
    explicit_reviewed_at = datetime(2026, 12, 1, 15, 45, 30, 123456, tzinfo=UTC)

    vendor = _create_vendor(pg_session, is_demo=False, name=f"Precision Vendor {suffix}")
    invoice = _create_invoice(
        pg_session,
        is_demo=False,
        vendor_id=vendor.id,
        invoice_number=f"INV-{suffix}",
        reviewed_at=explicit_reviewed_at,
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
        user_id=invoice.user_id,
        event_type="invoice.uploaded",
        actor_type=AuditActorType.USER.value,
        actor_label="Test User",
        summary="Uploaded test invoice",
        metadata_json={"bytes": 16},
    )
    pg_session.add_all([line_item, doc, audit])
    pg_session.commit()
    after_utc = datetime.now(UTC)

    pg_session.expire_all()
    fetched_inv = pg_session.get(Invoice, invoice.id)
    assert fetched_inv is not None
    assert isinstance(fetched_inv.id, uuid.UUID)
    _assert_semantic_utc(fetched_inv.created_at, min_utc=before_utc, max_utc=after_utc)
    _assert_semantic_utc(fetched_inv.updated_at, min_utc=before_utc, max_utc=after_utc)
    assert fetched_inv.reviewed_at is not None
    _assert_semantic_utc(fetched_inv.reviewed_at, expected_instant=explicit_reviewed_at)
    assert fetched_inv.total_amount == Decimal("110.00")
    assert fetched_inv.ai_confidence == Decimal("0.975")

    fetched_item = pg_session.scalar(
        select(InvoiceLineItem).where(InvoiceLineItem.invoice_id == invoice.id)
    )
    assert fetched_item is not None
    assert fetched_item.quantity == Decimal("12.3456")
    assert fetched_item.unit_price == Decimal("8.1234")
    assert fetched_item.line_total == Decimal("100.29")

    # Verify PostgreSQL session configured to UTC preserves zero UTC offset across ZoneInfo/UTC
    pg_session.execute(text("SET LOCAL TIME ZONE 'UTC'"))
    utc_row_created_at = pg_session.scalar(
        select(Invoice.created_at).where(Invoice.id == invoice.id)
    )
    assert utc_row_created_at is not None
    assert utc_row_created_at.utcoffset() == timedelta(0)
    _assert_semantic_utc(utc_row_created_at, min_utc=before_utc, max_utc=after_utc)


def test_pg_decimal_precision_and_nullable_money_preserved(pg_session: Session) -> None:
    suffix = uuid.uuid4().hex[:8]
    vendor = _create_vendor(pg_session, is_demo=False, name=f"Nullable Money Vendor {suffix}")
    invoice = _create_invoice(
        pg_session,
        is_demo=False,
        vendor_id=vendor.id,
        invoice_number=f"NULLM-{suffix}",
        subtotal_amount=Decimal("123456789012.34"),
        tax_amount=None,
        discount_amount=None,
        total_amount=Decimal("123456789012.34"),
    )
    item = InvoiceLineItem(
        invoice_id=invoice.id,
        line_order=1,
        description="Omitted totals line item",
        quantity=Decimal("0.0001"),
        unit_price=Decimal("9999999999.9999"),
        tax_amount=None,
        line_total=None,
    )
    pg_session.add(item)
    pg_session.commit()

    pg_session.expire_all()
    fetched_inv = pg_session.get(Invoice, invoice.id)
    assert fetched_inv is not None
    assert fetched_inv.subtotal_amount == Decimal("123456789012.34")
    assert fetched_inv.tax_amount is None
    assert fetched_inv.discount_amount is None
    assert fetched_inv.total_amount == Decimal("123456789012.34")

    fetched_item = pg_session.scalar(
        select(InvoiceLineItem).where(InvoiceLineItem.invoice_id == invoice.id)
    )
    assert fetched_item is not None
    assert fetched_item.quantity == Decimal("0.0001")
    assert fetched_item.unit_price == Decimal("9999999999.9999")
    assert fetched_item.tax_amount is None
    assert fetched_item.line_total is None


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
    owner_a = _create_user(pg_session, label="vuniq-a")
    owner_b = _create_user(pg_session, label="vuniq-b")
    _create_vendor(
        pg_session,
        is_demo=False,
        user_id=owner_a.id,
        name=f"Acme Sample, LLC {suffix}",
    )
    pg_session.commit()

    with pytest.raises(IntegrityError):
        _create_vendor(
            pg_session,
            is_demo=False,
            user_id=owner_a.id,
            name=f"ACME SAMPLE LLC {suffix}",
        )
        pg_session.commit()
    pg_session.rollback()

    other_user_vendor = _create_vendor(
        pg_session,
        is_demo=False,
        user_id=owner_b.id,
        name=f"ACME SAMPLE LLC {suffix}",
    )
    other_workspace_vendor = _create_vendor(
        pg_session, is_demo=True, name=f"ACME SAMPLE LLC {suffix}"
    )
    pg_session.commit()
    assert other_user_vendor.user_id == owner_b.id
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
                user_id=valid_inv.user_id,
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
        user_id=invoice.user_id,
        event_type="invoice.uploaded",
        actor_type=AuditActorType.USER.value,
        actor_label="Test User",
        summary="Uploaded",
    )
    pg_session.add_all([line_item, doc, audit])
    pg_session.commit()

    # Capture primary keys before deletion so post-commit checks never dereference deleted rows.
    vendor_id = vendor.id
    invoice_id = invoice.id
    line_item_id = line_item.id
    doc_invoice_id = doc.invoice_id
    audit_id = audit.id

    # Deleting vendor sets invoice.vendor_id to NULL without deleting invoice
    pg_session.delete(vendor)
    pg_session.commit()
    pg_session.info["created_vendor_ids"].remove(vendor_id)

    pg_session.expire_all()
    surviving_inv = pg_session.get(Invoice, invoice_id)
    assert surviving_inv is not None
    assert surviving_inv.vendor_id is None

    # Deleting invoice cascades to line items, document, and audit events
    pg_session.delete(surviving_inv)
    pg_session.commit()
    pg_session.info["created_invoice_ids"].remove(invoice_id)

    pg_session.expire_all()
    assert pg_session.get(Invoice, invoice_id) is None
    assert pg_session.get(InvoiceDocument, doc_invoice_id) is None
    assert pg_session.get(InvoiceLineItem, line_item_id) is None
    assert pg_session.get(AuditEvent, audit_id) is None


def test_pg_foreign_key_duplicate_of_set_null_on_parent_delete(pg_session: Session) -> None:
    suffix = uuid.uuid4().hex[:8]
    vendor = _create_vendor(pg_session, is_demo=False, name=f"Dup FK Vendor {suffix}")
    original_inv = _create_invoice(
        pg_session,
        is_demo=False,
        vendor_id=vendor.id,
        invoice_number=f"ORIG-{suffix}",
        total_amount=Decimal("250.00"),
    )
    child_dup_inv = _create_invoice(
        pg_session,
        is_demo=False,
        vendor_id=vendor.id,
        invoice_number=f"DUP-{suffix}",
        duplicate_status=DuplicateStatus.POTENTIAL_DUPLICATE.value,
        duplicate_of_invoice_id=original_inv.id,
        total_amount=Decimal("250.00"),
    )
    pg_session.commit()

    orig_id = original_inv.id
    child_id = child_dup_inv.id

    pg_session.delete(original_inv)
    pg_session.commit()
    pg_session.info["created_invoice_ids"].remove(orig_id)

    pg_session.expire_all()
    surviving_child = pg_session.get(Invoice, child_id)
    assert surviving_child is not None
    assert surviving_child.duplicate_of_invoice_id is None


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
        user_id=live_active.user_id,
        file_sha256=shared_hash,
    )
    assert [inv.id for inv in live_matches] == [live_active.id]


def test_pg_approval_blocked_by_failed_validation_precedes_duplicate_gate(
    pg_session: Session,
) -> None:
    suffix = uuid.uuid4().hex[:8]
    vendor = _create_vendor(pg_session, is_demo=False, name=f"Validation Gate Vendor {suffix}")

    # Peer invoice creates a genuine near-duplicate condition as well, proving
    # blocking deterministic math validation still takes strict precedence over duplicate override.
    _create_invoice(
        pg_session,
        is_demo=False,
        vendor_id=vendor.id,
        invoice_number=f"PEER-{suffix}",
        invoice_date=date(2026, 10, 10),
        subtotal_amount=Decimal("200.00"),
        tax_amount=Decimal("20.00"),
        total_amount=Decimal("250.00"),
        with_matching_line_item=True,
    )
    failed_inv = _create_invoice(
        pg_session,
        is_demo=False,
        vendor_id=vendor.id,
        invoice_number=f"FAIL-{suffix}",
        invoice_date=date(2026, 10, 11),
        subtotal_amount=Decimal("100.00"),
        tax_amount=Decimal("10.00"),
        discount_amount=Decimal("0.00"),
        total_amount=Decimal("250.00"),  # Deterministic math mismatch vs expected 110.00
        with_matching_line_item=True,
    )
    pg_session.commit()

    with pytest.raises(AppError) as err_val:
        approve_invoice_transaction(
            pg_session,
            invoice_id=failed_inv.id,
            is_demo=False,
            user_id=failed_inv.user_id,
            confirm_duplicate_override=True,
            duplicate_override_reason="Even with duplicate override this must fail math gate",
        )
    assert err_val.value.status_code == 409
    assert err_val.value.code == "VALIDATION_GATE_FAILED"

    pg_session.expire_all()
    persisted = pg_session.get(Invoice, failed_inv.id)
    assert persisted is not None
    assert persisted.status == InvoiceStatus.NEEDS_REVIEW.value
    assert persisted.reviewed_at is None


def test_pg_approval_blocked_by_unresolved_duplicate_and_allows_override(
    pg_session: Session,
) -> None:
    suffix = uuid.uuid4().hex[:8]
    vendor = _create_vendor(pg_session, is_demo=False, name=f"Duplicate Gate Vendor {suffix}")

    orig_inv = _create_invoice(
        pg_session,
        is_demo=False,
        vendor_id=vendor.id,
        invoice_number=f"ORIG-D-{suffix}",
        status=InvoiceStatus.APPROVED.value,
        invoice_date=date(2026, 11, 20),
        subtotal_amount=Decimal("300.00"),
        tax_amount=Decimal("30.00"),
        discount_amount=Decimal("0.00"),
        total_amount=Decimal("330.00"),
        with_matching_line_item=True,
    )
    dup_inv = _create_invoice(
        pg_session,
        is_demo=False,
        vendor_id=vendor.id,
        invoice_number=f"NEAR-D-{suffix}",
        invoice_date=date(2026, 11, 21),
        subtotal_amount=Decimal("300.00"),
        tax_amount=Decimal("30.00"),
        discount_amount=Decimal("0.00"),
        total_amount=Decimal("330.00"),
        with_matching_line_item=True,
    )
    pg_session.commit()

    # Unresolved duplicate blocks approval without explicit confirmation & >= 5 char reason
    with pytest.raises(AppError) as err_dup:
        approve_invoice_transaction(
            pg_session,
            invoice_id=dup_inv.id,
            is_demo=False,
            user_id=dup_inv.user_id,
        )
    assert err_dup.value.status_code == 409
    assert err_dup.value.code == "DUPLICATE_OVERRIDE_REQUIRED"

    with pytest.raises(AppError) as err_short:
        approve_invoice_transaction(
            pg_session,
            invoice_id=dup_inv.id,
            is_demo=False,
            user_id=dup_inv.user_id,
            confirm_duplicate_override=True,
            duplicate_override_reason="ok",
        )
    assert err_short.value.code == "DUPLICATE_OVERRIDE_REQUIRED"

    pg_session.expire_all()
    still_pending = pg_session.get(Invoice, dup_inv.id)
    assert still_pending is not None
    assert still_pending.status == InvoiceStatus.NEEDS_REVIEW.value

    orig_id = orig_inv.id
    # Permitted duplicate override approves atomically and persists matched link & override audit
    approved_dup = approve_invoice_transaction(
        pg_session,
        invoice_id=dup_inv.id,
        is_demo=False,
        user_id=dup_inv.user_id,
        actor_label="AP Lead",
        confirm_duplicate_override=True,
        duplicate_override_reason="Distinct branch installation billed separately.",
    )
    assert approved_dup.status == InvoiceStatus.APPROVED.value
    assert approved_dup.duplicate_status == DuplicateStatus.POTENTIAL_DUPLICATE.value
    assert approved_dup.duplicate_of_invoice_id == orig_id

    events = pg_session.scalars(
        select(AuditEvent).where(
            AuditEvent.invoice_id == dup_inv.id,
            AuditEvent.event_type == "invoice.approved",
        )
    ).all()
    assert len(events) == 1
    assert events[0].metadata_json["duplicate_override_reason"] == (
        "Distinct branch installation billed separately."
    )


def test_pg_transactional_invoice_approval_and_rollback(
    pg_session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    suffix = uuid.uuid4().hex[:8]
    failed_vendor = _create_vendor(pg_session, is_demo=False, name=f"Fail Vendor {suffix}")
    dup_vendor = _create_vendor(pg_session, is_demo=False, name=f"Dup Vendor {suffix}")
    clean_vendor = _create_vendor(pg_session, is_demo=False, name=f"Clean Vendor {suffix}")

    # Each fixture has an isolated vendor/amount/date and realistic line items so approval
    # recalculates deterministic validation and duplicate rules independently.
    failed_inv = _create_invoice(
        pg_session,
        is_demo=False,
        vendor_id=failed_vendor.id,
        invoice_number=f"FAIL-{suffix}",
        invoice_date=date(2026, 9, 1),
        subtotal_amount=Decimal("100.00"),
        tax_amount=Decimal("10.00"),
        discount_amount=Decimal("0.00"),
        total_amount=Decimal("199.00"),  # Blocking TOTAL_MISMATCH vs 110.00
        with_matching_line_item=True,
    )
    _create_invoice(
        pg_session,
        is_demo=False,
        vendor_id=dup_vendor.id,
        invoice_number=f"DUP-ORIG-{suffix}",
        status=InvoiceStatus.APPROVED.value,
        invoice_date=date(2026, 10, 5),
        subtotal_amount=Decimal("500.00"),
        tax_amount=Decimal("50.00"),
        discount_amount=Decimal("0.00"),
        total_amount=Decimal("550.00"),
        with_matching_line_item=True,
    )
    dup_inv = _create_invoice(
        pg_session,
        is_demo=False,
        vendor_id=dup_vendor.id,
        invoice_number=f"DUP-{suffix}",
        invoice_date=date(2026, 10, 6),
        subtotal_amount=Decimal("500.00"),
        tax_amount=Decimal("50.00"),
        discount_amount=Decimal("0.00"),
        total_amount=Decimal("550.00"),
        with_matching_line_item=True,
    )
    clean_inv = _create_invoice(
        pg_session,
        is_demo=False,
        vendor_id=clean_vendor.id,
        invoice_number=f"CLEAN-{suffix}",
        invoice_date=date(2026, 11, 15),
        subtotal_amount=Decimal("750.00"),
        tax_amount=Decimal("75.00"),
        discount_amount=Decimal("0.00"),
        total_amount=Decimal("825.00"),
        with_matching_line_item=True,
    )
    pg_session.commit()

    # Cross-workspace isolation blocks approval
    with pytest.raises(AppError) as err_ws:
        approve_invoice_transaction(pg_session, invoice_id=clean_inv.id, is_demo=True)
    assert err_ws.value.code == "INVOICE_NOT_FOUND"

    # Validation gate blocks approval
    with pytest.raises(AppError) as err_val:
        approve_invoice_transaction(
            pg_session,
            invoice_id=failed_inv.id,
            is_demo=False,
            user_id=failed_inv.user_id,
        )
    assert err_val.value.code == "VALIDATION_GATE_FAILED"

    # Duplicate gate blocks approval without override reason
    with pytest.raises(AppError) as err_dup:
        approve_invoice_transaction(
            pg_session,
            invoice_id=dup_inv.id,
            is_demo=False,
            user_id=dup_inv.user_id,
        )
    assert err_dup.value.code == "DUPLICATE_OVERRIDE_REQUIRED"

    # Rollback atomicity: flush invoice mutation inside transaction, fail during audit persistence,
    # and verify PostgreSQL rolls back the invoice status update in a fresh session.
    original_record_audit = invoice_approval.record_audit_event

    def broken_audit(db: Session, *args, **kwargs):
        db.flush()
        raise RuntimeError("Simulated audit write failure")

    monkeypatch.setattr(invoice_approval, "record_audit_event", broken_audit)
    with pytest.raises(RuntimeError, match="Simulated audit write failure"):
        approve_invoice_transaction(
            pg_session,
            invoice_id=clean_inv.id,
            is_demo=False,
            user_id=clean_inv.user_id,
        )

    pg_session.expire_all()
    unchanged = pg_session.get(Invoice, clean_inv.id)
    assert unchanged is not None
    assert unchanged.status == InvoiceStatus.NEEDS_REVIEW.value
    assert unchanged.reviewed_at is None
    assert unchanged.reviewed_by is None

    with SessionLocal() as verify_session:
        fresh_inv = verify_session.get(Invoice, clean_inv.id)
        assert fresh_inv is not None
        assert fresh_inv.status == InvoiceStatus.NEEDS_REVIEW.value
        assert fresh_inv.reviewed_at is None
        assert (
            verify_session.scalars(
                select(AuditEvent).where(AuditEvent.invoice_id == clean_inv.id)
            ).all()
            == []
        )

    # Restore audit helper and execute successful atomic approval
    monkeypatch.setattr(invoice_approval, "record_audit_event", original_record_audit)
    approved = approve_invoice_transaction(
        pg_session,
        invoice_id=clean_inv.id,
        is_demo=False,
        user_id=clean_inv.user_id,
        actor_label="Operator",
        notes="Verified line items.",
    )
    assert approved.status == InvoiceStatus.APPROVED.value
    assert approved.reviewed_by == "Operator"
    assert approved.reviewed_at is not None

    # Idempotent repeated approval preserves single audit event & timestamp
    repeated = approve_invoice_transaction(
        pg_session,
        invoice_id=clean_inv.id,
        is_demo=False,
        user_id=clean_inv.user_id,
        actor_label="Second Click",
        notes="Should not overwrite.",
    )
    assert repeated.status == InvoiceStatus.APPROVED.value
    assert repeated.reviewed_by == "Operator"
    assert repeated.reviewed_at == approved.reviewed_at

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


def test_pg_cross_workspace_fk_constraints_and_account_audit_events(pg_session: Session) -> None:
    """Verify PostgreSQL composite FKs reject cross-user / demo-live links at the engine layer."""
    suffix = uuid.uuid4().hex[:8]
    user_a = _create_user(pg_session, label="fka")
    user_b = _create_user(pg_session, label="fkb")

    vendor_a = _create_vendor(
        pg_session, is_demo=False, user_id=user_a.id, name=f"Vendor A {suffix}"
    )
    vendor_b = _create_vendor(
        pg_session, is_demo=False, user_id=user_b.id, name=f"Vendor B {suffix}"
    )
    demo_vendor = _create_vendor(pg_session, is_demo=True, name=f"Vendor Demo {suffix}")
    inv_a = _create_invoice(
        pg_session,
        is_demo=False,
        user_id=user_a.id,
        vendor_id=vendor_a.id,
        invoice_number=f"FKA-{suffix}",
    )
    pg_session.commit()

    # Cross-user invoice -> vendor FK violation
    with pytest.raises(IntegrityError):
        pg_session.add(
            Invoice(
                is_demo=False,
                user_id=user_a.id,
                vendor_id=vendor_b.id,
                status=InvoiceStatus.NEEDS_REVIEW.value,
                source_type=SourceType.UPLOAD.value,
                original_filename="cross.pdf",
                mime_type="application/pdf",
                file_size_bytes=200,
                file_sha256=hashlib.sha256(b"cross-1").hexdigest(),
            )
        )
        pg_session.commit()
    pg_session.rollback()

    # Demo invoice -> User A vendor FK violation
    with pytest.raises(IntegrityError):
        pg_session.add(
            Invoice(
                is_demo=True,
                user_id=None,
                vendor_id=vendor_a.id,
                status=InvoiceStatus.NEEDS_REVIEW.value,
                source_type=SourceType.DEMO_SEED.value,
                original_filename="demo_cross.pdf",
                mime_type="application/pdf",
                file_size_bytes=200,
                file_sha256=hashlib.sha256(b"cross-2").hexdigest(),
            )
        )
        pg_session.commit()
    pg_session.rollback()

    # Live invoice -> Demo vendor FK violation
    with pytest.raises(IntegrityError):
        pg_session.add(
            Invoice(
                is_demo=False,
                user_id=user_a.id,
                vendor_id=demo_vendor.id,
                status=InvoiceStatus.NEEDS_REVIEW.value,
                source_type=SourceType.UPLOAD.value,
                original_filename="live_demo_cross.pdf",
                mime_type="application/pdf",
                file_size_bytes=200,
                file_sha256=hashlib.sha256(b"cross-3").hexdigest(),
            )
        )
        pg_session.commit()
    pg_session.rollback()

    # Cross-user audit_event -> invoice FK violation
    with pytest.raises(IntegrityError):
        pg_session.add(
            AuditEvent(
                invoice_id=inv_a.id,
                is_demo=False,
                user_id=user_b.id,
                event_type="invoice.tamper",
                actor_type=AuditActorType.USER.value,
                actor_label="Attacker",
                summary="Cross-user link attempt",
            )
        )
        pg_session.commit()
    pg_session.rollback()

    # Account-level audit event without invoice_id succeeds cleanly
    acct_event = AuditEvent(
        invoice_id=None,
        is_demo=False,
        user_id=user_a.id,
        event_type="auth.registered",
        actor_type=AuditActorType.USER.value,
        actor_label=user_a.full_name,
        summary="Registered user account",
    )
    pg_session.add(acct_event)
    pg_session.commit()
    assert acct_event.id is not None and acct_event.invoice_id is None
