"""Allow nullable line_total on invoice_line_items so missing amounts are never invented.

Revision ID: 0002_nullable_line_total
Revises: 0001_initial_schema
Create Date: 2026-12-05 15:05:00
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0002_nullable_line_total"
down_revision: str | None = "0001_initial_schema"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.alter_column(
        "invoice_line_items",
        "line_total",
        existing_type=sa.Numeric(precision=14, scale=2),
        nullable=True,
    )


def downgrade() -> None:
    op.alter_column(
        "invoice_line_items",
        "line_total",
        existing_type=sa.Numeric(precision=14, scale=2),
        nullable=False,
    )
