from decimal import Decimal
from io import StringIO
from pathlib import Path

from alembic.config import Config
from sqlalchemy import CHAR, DateTime, Numeric
from sqlalchemy.dialects.postgresql import UUID as PG_UUID

from alembic import command
from app.db.base import Base
from app.db.normalization import normalize_invoice_number, normalize_vendor_name
from app.demo.seed import build_synthetic_seed_spec
from app.models import (
    AuditEvent,
    Invoice,
    InvoiceDocument,
    InvoiceLineItem,
    PasswordResetToken,
    RefreshToken,
    User,
    Vendor,
)


def test_expected_tables_registered_in_metadata() -> None:
    assert set(Base.metadata.tables.keys()) == {
        "users",
        "refresh_tokens",
        "password_reset_tokens",
        "vendors",
        "invoices",
        "invoice_line_items",
        "invoice_documents",
        "audit_events",
    }


def test_uuid_primary_keys_and_utc_timestamps() -> None:
    for table_name in (
        "users",
        "refresh_tokens",
        "password_reset_tokens",
        "vendors",
        "invoices",
        "invoice_line_items",
        "audit_events",
    ):
        table = Base.metadata.tables[table_name]
        pk_cols = list(table.primary_key.columns)
        assert len(pk_cols) == 1
        assert pk_cols[0].name == "id"
        assert isinstance(pk_cols[0].type, PG_UUID)

    doc_pk = list(InvoiceDocument.__table__.primary_key.columns)
    assert [col.name for col in doc_pk] == ["invoice_id"]
    assert isinstance(doc_pk[0].type, PG_UUID)

    for model, cols in (
        (User, ("password_updated_at", "last_login_at", "created_at", "updated_at")),
        (RefreshToken, ("expires_at", "revoked_at", "created_at")),
        (PasswordResetToken, ("expires_at", "used_at", "created_at")),
        (Vendor, ("created_at", "updated_at")),
        (Invoice, ("reviewed_at", "created_at", "updated_at")),
        (InvoiceLineItem, ("created_at", "updated_at")),
        (InvoiceDocument, ("created_at",)),
        (AuditEvent, ("created_at",)),
    ):
        for col_name in cols:
            col_type = model.__table__.c[col_name].type
            assert isinstance(col_type, DateTime)
            assert col_type.timezone is True


def test_decimal_precision_and_hash_columns() -> None:
    inv_table = Invoice.__table__
    for col_name in ("subtotal_amount", "tax_amount", "discount_amount", "total_amount"):
        col_type = inv_table.c[col_name].type
        assert isinstance(col_type, Numeric)
        assert (col_type.precision, col_type.scale) == (14, 2)

    conf_type = inv_table.c["ai_confidence"].type
    assert isinstance(conf_type, Numeric)
    assert (conf_type.precision, conf_type.scale) == (4, 3)

    sha_type = inv_table.c["file_sha256"].type
    assert isinstance(sha_type, CHAR)
    assert sha_type.length == 64

    line_table = InvoiceLineItem.__table__
    assert (line_table.c["quantity"].type.precision, line_table.c["quantity"].type.scale) == (12, 4)
    assert (
        line_table.c["unit_price"].type.precision,
        line_table.c["unit_price"].type.scale,
    ) == (14, 4)
    assert (line_table.c["line_total"].type.precision, line_table.c["line_total"].type.scale) == (
        14,
        2,
    )


def test_indexes_and_unique_constraints_present() -> None:
    inv_indexes = {idx.name: idx for idx in Invoice.__table__.indexes}
    assert "ix_invoices_workspace_status_created" in inv_indexes
    assert "ix_invoices_workspace_sha256" in inv_indexes
    assert "ix_invoices_workspace_vendor_invnum" in inv_indexes
    assert "ix_invoices_workspace_date" in inv_indexes
    assert "uq_invoices_demo_vendor_invnum" in inv_indexes
    assert inv_indexes["uq_invoices_demo_vendor_invnum"].unique is True
    assert "uq_invoices_user_vendor_invnum" in inv_indexes
    assert inv_indexes["uq_invoices_user_vendor_invnum"].unique is True

    inv_constraints = {c.name for c in Invoice.__table__.constraints}
    assert "ck_invoices_workspace_owner" in inv_constraints
    assert "uq_invoices_id_is_demo" in inv_constraints
    assert "uq_invoices_id_owner" in inv_constraints

    vendor_indexes = {idx.name: idx for idx in Vendor.__table__.indexes}
    assert vendor_indexes["uq_vendors_demo_normalized_name"].unique is True
    assert vendor_indexes["uq_vendors_user_normalized_name"].unique is True
    vendor_constraints = {c.name for c in Vendor.__table__.constraints}
    assert "ck_vendors_workspace_owner" in vendor_constraints
    assert "uq_vendors_id_owner" in vendor_constraints


def test_normalization_helpers() -> None:
    assert normalize_vendor_name("  Northstar   Cloud, LLC. ") == "northstar cloud llc"
    assert normalize_invoice_number(" inv-2026 / 0901 ") == "INV20260901"


def test_synthetic_seed_uses_non_real_data_and_decimals() -> None:
    vendors, invoices = build_synthetic_seed_spec()
    assert len(vendors) == 6
    assert len(invoices) == 8

    for vendor in vendors:
        assert vendor["email"].endswith(".example")

    for inv in invoices:
        assert isinstance(inv["total_amount"], Decimal)
        assert isinstance(inv["subtotal_amount"], Decimal)
        for item in inv["line_items"]:
            assert isinstance(item["quantity"], Decimal)
            assert isinstance(item["unit_price"], Decimal)
            assert isinstance(item["line_total"], Decimal)


def test_alembic_initial_migration_compiles_offline_sql() -> None:
    backend_dir = Path(__file__).resolve().parents[1]
    alembic_cfg = Config(str(backend_dir / "alembic.ini"))
    alembic_cfg.set_main_option("script_location", str(backend_dir / "alembic"))

    sql_buffer = StringIO()
    alembic_cfg.output_buffer = sql_buffer
    command.upgrade(alembic_cfg, "head", sql=True)
