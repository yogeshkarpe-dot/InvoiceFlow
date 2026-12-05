"""Add user accounts, refresh/reset tokens, user workspace ownership, and cross-workspace FKs.

Revision ID: 0003_user_auth_workspaces
Revises: 0002_nullable_line_total
Create Date: 2026-12-06 01:00:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0003_user_auth_workspaces"
down_revision: str | None = "0002_nullable_line_total"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

LEGACY_OWNER_UUID = "00000000-0000-4000-8000-000000000001"
LEGACY_OWNER_EMAIL = "legacy-owner@migration.invalid"


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column("token_version", sa.Integer(), server_default=sa.text("1"), nullable=False),
        sa.Column(
            "password_updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("last_login_at", sa.DateTime(timezone=True), nullable=True),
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
        sa.CheckConstraint("token_version >= 1", name="ck_users_token_version_positive"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("email", name="uq_users_email"),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    op.create_table(
        "refresh_tokens",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("token_hash", sa.CHAR(length=64), nullable=False),
        sa.Column("family_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("replaced_by_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["replaced_by_id"], ["refresh_tokens.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("token_hash", name="uq_refresh_tokens_token_hash"),
    )
    op.create_index("ix_refresh_tokens_family", "refresh_tokens", ["family_id"], unique=False)
    op.create_index(
        "ix_refresh_tokens_user_active",
        "refresh_tokens",
        ["user_id", "revoked_at", "expires_at"],
        unique=False,
    )

    op.create_table(
        "password_reset_tokens",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("token_hash", sa.CHAR(length=64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("used_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("token_hash", name="uq_password_reset_tokens_token_hash"),
    )
    op.create_index(
        "ix_password_reset_tokens_user_created",
        "password_reset_tokens",
        ["user_id", sa.text("created_at DESC")],
        unique=False,
    )

    # Expand reviewed_by for user emails/display names and add workspace user_id columns
    op.alter_column(
        "invoices",
        "reviewed_by",
        existing_type=sa.String(length=64),
        type_=sa.String(length=128),
        existing_nullable=True,
    )
    op.add_column("vendors", sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.add_column("invoices", sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.add_column("audit_events", sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=True))

    # Preserve pre-existing non-demo records cleanly onto an inactive un-loginable archive owner
    # only if any exist (works identically on fresh DBs and offline `--sql` mode).
    op.execute(
        sa.text(
            f"""
            DO $$
            BEGIN
                IF EXISTS (SELECT 1 FROM vendors WHERE is_demo = false AND user_id IS NULL)
                   OR EXISTS (SELECT 1 FROM invoices WHERE is_demo = false AND user_id IS NULL)
                   OR EXISTS (SELECT 1 FROM audit_events WHERE is_demo = false AND user_id IS NULL)
                THEN
                    INSERT INTO users (id, email, full_name, password_hash, is_active, token_version)
                    VALUES (
                        '{LEGACY_OWNER_UUID}',
                        '{LEGACY_OWNER_EMAIL}',
                        'Legacy Operator Archive',
                        '!LEGACY_LOCKED_UNUSABLE!',
                        false,
                        1
                    )
                    ON CONFLICT (id) DO NOTHING;

                    UPDATE vendors SET user_id = '{LEGACY_OWNER_UUID}'
                    WHERE is_demo = false AND user_id IS NULL;

                    UPDATE invoices SET user_id = '{LEGACY_OWNER_UUID}'
                    WHERE is_demo = false AND user_id IS NULL;

                    UPDATE audit_events SET user_id = '{LEGACY_OWNER_UUID}'
                    WHERE is_demo = false AND user_id IS NULL;
                END IF;
            END
            $$;
            """
        )
    )

    # Foreign keys to users
    op.create_foreign_key(
        "fk_vendors_user_id", "vendors", "users", ["user_id"], ["id"], ondelete="CASCADE"
    )
    op.create_foreign_key(
        "fk_invoices_user_id", "invoices", "users", ["user_id"], ["id"], ondelete="CASCADE"
    )
    op.create_foreign_key(
        "fk_audit_events_user_id", "audit_events", "users", ["user_id"], ["id"], ondelete="CASCADE"
    )

    # Ownership CHECK invariants + composite identity keys for cross-workspace FK protection
    op.create_check_constraint(
        "ck_vendors_workspace_owner",
        "vendors",
        "(is_demo = true AND user_id IS NULL) OR (is_demo = false AND user_id IS NOT NULL)",
    )
    op.create_unique_constraint("uq_vendors_id_is_demo", "vendors", ["id", "is_demo"])
    op.create_unique_constraint("uq_vendors_id_owner", "vendors", ["id", "is_demo", "user_id"])

    op.create_check_constraint(
        "ck_invoices_workspace_owner",
        "invoices",
        "(is_demo = true AND user_id IS NULL) OR (is_demo = false AND user_id IS NOT NULL)",
    )
    op.create_unique_constraint("uq_invoices_id_is_demo", "invoices", ["id", "is_demo"])
    op.create_unique_constraint("uq_invoices_id_owner", "invoices", ["id", "is_demo", "user_id"])

    op.create_check_constraint(
        "ck_audit_events_workspace_owner",
        "audit_events",
        "(is_demo = true AND user_id IS NULL) OR (is_demo = false AND user_id IS NOT NULL)",
    )
    op.drop_constraint("ck_audit_events_actor_type", "audit_events", type_="check")
    op.create_check_constraint(
        "ck_audit_events_actor_type",
        "audit_events",
        "actor_type IN ('user','operator','system','demo_seed')",
    )

    # Prevent cross-workspace FK links at the PostgreSQL constraint layer
    op.execute(
        sa.text(
            """
            ALTER TABLE invoices
                ADD CONSTRAINT fk_invoices_vendor_same_demo
                FOREIGN KEY (vendor_id, is_demo)
                REFERENCES vendors (id, is_demo)
                ON DELETE SET NULL (vendor_id),
                ADD CONSTRAINT fk_invoices_vendor_same_owner
                FOREIGN KEY (vendor_id, is_demo, user_id)
                REFERENCES vendors (id, is_demo, user_id)
                ON DELETE SET NULL (vendor_id),
                ADD CONSTRAINT fk_invoices_dup_same_demo
                FOREIGN KEY (duplicate_of_invoice_id, is_demo)
                REFERENCES invoices (id, is_demo)
                ON DELETE SET NULL (duplicate_of_invoice_id),
                ADD CONSTRAINT fk_invoices_dup_same_owner
                FOREIGN KEY (duplicate_of_invoice_id, is_demo, user_id)
                REFERENCES invoices (id, is_demo, user_id)
                ON DELETE SET NULL (duplicate_of_invoice_id);

            ALTER TABLE audit_events
                ADD CONSTRAINT fk_audit_events_invoice_same_demo
                FOREIGN KEY (invoice_id, is_demo)
                REFERENCES invoices (id, is_demo)
                ON DELETE CASCADE,
                ADD CONSTRAINT fk_audit_events_invoice_same_owner
                FOREIGN KEY (invoice_id, is_demo, user_id)
                REFERENCES invoices (id, is_demo, user_id)
                ON DELETE CASCADE;
            """
        )
    )

    # Replace single-workspace constraints/indexes with workspace-scoped partial unique & composite indexes
    op.drop_index("ix_vendors_demo_name", table_name="vendors")
    op.drop_constraint("uq_vendors_demo_normalized_name", "vendors", type_="unique")
    op.create_index(
        "uq_vendors_demo_normalized_name",
        "vendors",
        ["normalized_name"],
        unique=True,
        postgresql_where=sa.text("is_demo = true"),
    )
    op.create_index(
        "uq_vendors_user_normalized_name",
        "vendors",
        ["user_id", "normalized_name"],
        unique=True,
        postgresql_where=sa.text("is_demo = false"),
    )
    op.create_index(
        "ix_vendors_workspace_name", "vendors", ["is_demo", "user_id", "name"], unique=False
    )

    op.drop_index("ix_invoices_demo_date", table_name="invoices")
    op.drop_index("uq_invoices_workspace_vendor_invnum", table_name="invoices")
    op.drop_index("ix_invoices_demo_vendor_invnum", table_name="invoices")
    op.drop_index("ix_invoices_demo_sha256", table_name="invoices")
    op.drop_index("ix_invoices_demo_status_created", table_name="invoices")

    op.create_index(
        "ix_invoices_workspace_status_created",
        "invoices",
        ["is_demo", "user_id", "status", sa.text("created_at DESC")],
        unique=False,
    )
    op.create_index(
        "ix_invoices_workspace_sha256",
        "invoices",
        ["is_demo", "user_id", "file_sha256"],
        unique=False,
    )
    op.create_index(
        "ix_invoices_workspace_vendor_invnum",
        "invoices",
        ["is_demo", "user_id", "vendor_id", "invoice_number_normalized"],
        unique=False,
    )
    op.create_index(
        "uq_invoices_demo_vendor_invnum",
        "invoices",
        ["vendor_id", "invoice_number_normalized"],
        unique=True,
        postgresql_where=sa.text(
            "is_demo = true AND vendor_id IS NOT NULL "
            "AND invoice_number_normalized IS NOT NULL AND status != 'rejected'"
        ),
    )
    op.create_index(
        "uq_invoices_user_vendor_invnum",
        "invoices",
        ["user_id", "vendor_id", "invoice_number_normalized"],
        unique=True,
        postgresql_where=sa.text(
            "is_demo = false AND vendor_id IS NOT NULL "
            "AND invoice_number_normalized IS NOT NULL AND status != 'rejected'"
        ),
    )
    op.create_index(
        "ix_invoices_workspace_date",
        "invoices",
        ["is_demo", "user_id", sa.text("invoice_date DESC")],
        unique=False,
    )

    op.drop_index("ix_audit_events_demo_created", table_name="audit_events")
    op.create_index(
        "ix_audit_events_workspace_created",
        "audit_events",
        ["is_demo", "user_id", sa.text("created_at DESC")],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_audit_events_workspace_created", table_name="audit_events")
    op.create_index(
        "ix_audit_events_demo_created",
        "audit_events",
        ["is_demo", sa.text("created_at DESC")],
        unique=False,
    )

    op.drop_index("ix_invoices_workspace_date", table_name="invoices")
    op.drop_index("uq_invoices_user_vendor_invnum", table_name="invoices")
    op.drop_index("uq_invoices_demo_vendor_invnum", table_name="invoices")
    op.drop_index("ix_invoices_workspace_vendor_invnum", table_name="invoices")
    op.drop_index("ix_invoices_workspace_sha256", table_name="invoices")
    op.drop_index("ix_invoices_workspace_status_created", table_name="invoices")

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
            "vendor_id IS NOT NULL AND invoice_number_normalized IS NOT NULL AND status != 'rejected'"
        ),
    )
    op.create_index(
        "ix_invoices_demo_date",
        "invoices",
        ["is_demo", sa.text("invoice_date DESC")],
        unique=False,
    )

    op.drop_index("ix_vendors_workspace_name", table_name="vendors")
    op.drop_index("uq_vendors_user_normalized_name", table_name="vendors")
    op.drop_index("uq_vendors_demo_normalized_name", table_name="vendors")
    op.create_unique_constraint(
        "uq_vendors_demo_normalized_name", "vendors", ["is_demo", "normalized_name"]
    )
    op.create_index("ix_vendors_demo_name", "vendors", ["is_demo", "name"], unique=False)

    op.drop_constraint("fk_audit_events_invoice_same_owner", "audit_events", type_="foreignkey")
    op.drop_constraint("fk_audit_events_invoice_same_demo", "audit_events", type_="foreignkey")
    op.drop_constraint("fk_invoices_dup_same_owner", "invoices", type_="foreignkey")
    op.drop_constraint("fk_invoices_dup_same_demo", "invoices", type_="foreignkey")
    op.drop_constraint("fk_invoices_vendor_same_owner", "invoices", type_="foreignkey")
    op.drop_constraint("fk_invoices_vendor_same_demo", "invoices", type_="foreignkey")

    op.drop_constraint("ck_audit_events_actor_type", "audit_events", type_="check")
    op.create_check_constraint(
        "ck_audit_events_actor_type",
        "audit_events",
        "actor_type IN ('operator','system','demo_seed')",
    )
    op.drop_constraint("ck_audit_events_workspace_owner", "audit_events", type_="check")
    op.drop_constraint("uq_invoices_id_owner", "invoices", type_="unique")
    op.drop_constraint("uq_invoices_id_is_demo", "invoices", type_="unique")
    op.drop_constraint("ck_invoices_workspace_owner", "invoices", type_="check")
    op.drop_constraint("uq_vendors_id_owner", "vendors", type_="unique")
    op.drop_constraint("uq_vendors_id_is_demo", "vendors", type_="unique")
    op.drop_constraint("ck_vendors_workspace_owner", "vendors", type_="check")

    op.drop_constraint("fk_audit_events_user_id", "audit_events", type_="foreignkey")
    op.drop_constraint("fk_invoices_user_id", "invoices", type_="foreignkey")
    op.drop_constraint("fk_vendors_user_id", "vendors", type_="foreignkey")

    op.drop_column("audit_events", "user_id")
    op.drop_column("invoices", "user_id")
    op.drop_column("vendors", "user_id")
    op.alter_column(
        "invoices",
        "reviewed_by",
        existing_type=sa.String(length=128),
        type_=sa.String(length=64),
        existing_nullable=True,
    )

    op.drop_index("ix_password_reset_tokens_user_created", table_name="password_reset_tokens")
    op.drop_table("password_reset_tokens")
    op.drop_index("ix_refresh_tokens_user_active", table_name="refresh_tokens")
    op.drop_index("ix_refresh_tokens_family", table_name="refresh_tokens")
    op.drop_table("refresh_tokens")
    op.drop_index("ix_users_email", table_name="users")
    op.drop_table("users")
