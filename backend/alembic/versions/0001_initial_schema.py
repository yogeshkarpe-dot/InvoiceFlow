"""Initial database schema for InvoiceFlow AI.

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-05 13:50:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0001_initial_schema"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "vendors",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("is_demo", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("normalized_name", sa.String(length=255), nullable=False),
        sa.Column("tax_id", sa.String(length=100), nullable=True),
        sa.Column("email", sa.String(length=255), nullable=True),
        sa.Column("address", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("is_demo", "normalized_name", name="uq_vendors_demo_normalized_name"),
    )
    op.create_index("ix_vendors_demo_name", "vendors", ["is_demo", "name"], unique=False)

    op.create_table(
        "invoices",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("is_demo", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("vendor_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column(
            "status",
            sa.String(length=32),
            server_default=sa.text("'uploaded'"),
            nullable=False,
        ),
        sa.Column(
            "source_type",
            sa.String(length=32),
            server_default=sa.text("'upload'"),
            nullable=False,
        ),
        sa.Column("demo_asset_key", sa.String(length=64), nullable=True),
        sa.Column("original_filename", sa.String(length=255), nullable=False),
        sa.Column("mime_type", sa.String(length=100), nullable=False),
        sa.Column("file_size_bytes", sa.Integer(), nullable=False),
        sa.Column("file_sha256", sa.CHAR(length=64), nullable=False),
        sa.Column("vendor_name_extracted", sa.String(length=255), nullable=True),
        sa.Column("vendor_tax_id_extracted", sa.String(length=100), nullable=True),
        sa.Column("vendor_email_extracted", sa.String(length=255), nullable=True),
        sa.Column("vendor_address_extracted", sa.Text(), nullable=True),
        sa.Column("invoice_number", sa.String(length=128), nullable=True),
        sa.Column("invoice_number_normalized", sa.String(length=128), nullable=True),
        sa.Column("invoice_date", sa.Date(), nullable=True),
        sa.Column("due_date", sa.Date(), nullable=True),
        sa.Column("currency", sa.CHAR(length=3), nullable=True),
        sa.Column("po_number", sa.String(length=128), nullable=True),
        sa.Column("payment_terms", sa.String(length=128), nullable=True),
        sa.Column("subtotal_amount", sa.Numeric(precision=14, scale=2), nullable=True),
        sa.Column("tax_amount", sa.Numeric(precision=14, scale=2), nullable=True),
        sa.Column("discount_amount", sa.Numeric(precision=14, scale=2), nullable=True),
        sa.Column("total_amount", sa.Numeric(precision=14, scale=2), nullable=True),
        sa.Column("ai_confidence", sa.Numeric(precision=4, scale=3), nullable=True),
        sa.Column("ai_model", sa.String(length=64), nullable=True),
        sa.Column("ai_prompt_version", sa.String(length=32), nullable=True),
        sa.Column("raw_extraction_json", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("extraction_error", sa.Text(), nullable=True),
        sa.Column(
            "validation_status",
            sa.String(length=16),
            server_default=sa.text("'pending'"),
            nullable=False,
        ),
        sa.Column(
            "validation_issues_json",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
        sa.Column(
            "duplicate_status",
            sa.String(length=24),
            server_default=sa.text("'none'"),
            nullable=False,
        ),
        sa.Column("duplicate_of_invoice_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column(
            "duplicate_details_json",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
        sa.Column("review_notes", sa.Text(), nullable=True),
        sa.Column("rejection_reason", sa.Text(), nullable=True),
        sa.Column("reviewed_by", sa.String(length=64), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "status IN ('uploaded','extracting','needs_review','approved','rejected','failed')",
            name="ck_invoices_status",
        ),
        sa.CheckConstraint(
            "source_type IN ('upload','demo_seed','demo_sample')",
            name="ck_invoices_source_type",
        ),
        sa.CheckConstraint(
            "validation_status IN ('pending','passed','warning','failed')",
            name="ck_invoices_validation_status",
        ),
        sa.CheckConstraint(
            "duplicate_status IN ('none','potential_duplicate')",
            name="ck_invoices_duplicate_status",
        ),
        sa.CheckConstraint(
            "file_size_bytes > 0 AND file_size_bytes <= 5242880",
            name="ck_invoices_file_size_bytes",
        ),
        sa.CheckConstraint(
            "char_length(file_sha256) = 64",
            name="ck_invoices_file_sha256_len",
        ),
        sa.CheckConstraint(
            "currency IS NULL OR char_length(currency) = 3",
            name="ck_invoices_currency_len",
        ),
        sa.CheckConstraint(
            "ai_confidence IS NULL OR (ai_confidence >= 0 AND ai_confidence <= 1)",
            name="ck_invoices_ai_confidence",
        ),
        sa.ForeignKeyConstraint(["duplicate_of_invoice_id"], ["invoices.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["vendor_id"], ["vendors.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_invoices_demo_status_created",
        "invoices",
        ["is_demo", "status", sa.text("created_at DESC")],
        unique=False,
    )
    op.create_index(
        "ix_invoices_demo_sha256",
        "invoices",
        ["is_demo", "file_sha256"],
        unique=False,
    )
    op.create_index(
        "ix_invoices_demo_vendor_invnum",
        "invoices",
        ["is_demo", "vendor_id", "invoice_number_normalized"],
        unique=False,
    )
    op.create_index(
        "uq_invoices_workspace_vendor_invnum",
        "invoices",
        ["is_demo", "vendor_id", "invoice_number_normalized"],
        unique=True,
        postgresql_where=sa.text(
            "vendor_id IS NOT NULL "
            "AND invoice_number_normalized IS NOT NULL "
            "AND status != 'rejected'"
        ),
    )
    op.create_index(
        "ix_invoices_demo_date",
        "invoices",
        ["is_demo", sa.text("invoice_date DESC")],
        unique=False,
    )

    op.create_table(
        "invoice_line_items",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("invoice_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("line_order", sa.Integer(), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("quantity", sa.Numeric(precision=12, scale=4), nullable=True),
        sa.Column("unit_price", sa.Numeric(precision=14, scale=4), nullable=True),
        sa.Column("tax_amount", sa.Numeric(precision=14, scale=2), nullable=True),
        sa.Column("line_total", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("line_order >= 1", name="ck_line_items_order_positive"),
        sa.ForeignKeyConstraint(["invoice_id"], ["invoices.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_line_items_invoice_order",
        "invoice_line_items",
        ["invoice_id", "line_order"],
        unique=False,
    )

    op.create_table(
        "invoice_documents",
        sa.Column("invoice_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("mime_type", sa.String(length=100), nullable=False),
        sa.Column("file_size_bytes", sa.Integer(), nullable=False),
        sa.Column("content_bytes", sa.LargeBinary(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "file_size_bytes > 0 AND file_size_bytes <= 5242880",
            name="ck_invoice_documents_file_size_bytes",
        ),
        sa.ForeignKeyConstraint(["invoice_id"], ["invoices.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("invoice_id"),
    )

    op.create_table(
        "audit_events",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("invoice_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("is_demo", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("event_type", sa.String(length=64), nullable=False),
        sa.Column("actor_type", sa.String(length=32), nullable=False),
        sa.Column("actor_label", sa.String(length=128), nullable=False),
        sa.Column("summary", sa.Text(), nullable=False),
        sa.Column(
            "metadata_json",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'{}'::jsonb"),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "actor_type IN ('operator','system','demo_seed')",
            name="ck_audit_events_actor_type",
        ),
        sa.ForeignKeyConstraint(["invoice_id"], ["invoices.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_audit_events_demo_created",
        "audit_events",
        ["is_demo", sa.text("created_at DESC")],
        unique=False,
    )
    op.create_index(
        "ix_audit_events_invoice_created",
        "audit_events",
        ["invoice_id", sa.text("created_at DESC")],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_audit_events_invoice_created", table_name="audit_events")
    op.drop_index("ix_audit_events_demo_created", table_name="audit_events")
    op.drop_table("audit_events")

    op.drop_table("invoice_documents")

    op.drop_index("ix_line_items_invoice_order", table_name="invoice_line_items")
    op.drop_table("invoice_line_items")

    op.drop_index("ix_invoices_demo_date", table_name="invoices")
    op.drop_index("uq_invoices_workspace_vendor_invnum", table_name="invoices")
    op.drop_index("ix_invoices_demo_vendor_invnum", table_name="invoices")
    op.drop_index("ix_invoices_demo_sha256", table_name="invoices")
    op.drop_index("ix_invoices_demo_status_created", table_name="invoices")
    op.drop_table("invoices")

    op.drop_index("ix_vendors_demo_name", table_name="vendors")
    op.drop_table("vendors")
