import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import utc_now

if TYPE_CHECKING:
    from app.models.invoice import Invoice
    from app.models.user import User


class Vendor(Base):
    """Canonical vendor directory partitioned strictly per workspace (demo vs user_id)."""

    __tablename__ = "vendors"
    __table_args__ = (
        CheckConstraint(
            "(is_demo = true AND user_id IS NULL) OR (is_demo = false AND user_id IS NOT NULL)",
            name="ck_vendors_workspace_owner",
        ),
        UniqueConstraint("id", "is_demo", name="uq_vendors_id_is_demo"),
        UniqueConstraint("id", "is_demo", "user_id", name="uq_vendors_id_owner"),
        Index(
            "uq_vendors_demo_normalized_name",
            "normalized_name",
            unique=True,
            postgresql_where=text("is_demo = true"),
        ),
        Index(
            "uq_vendors_user_normalized_name",
            "user_id",
            "normalized_name",
            unique=True,
            postgresql_where=text("is_demo = false"),
        ),
        Index("ix_vendors_workspace_name", "is_demo", "user_id", "name"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
    )
    is_demo: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default=text("false"),
    )
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True,
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    normalized_name: Mapped[str] = mapped_column(String(255), nullable=False)
    tax_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    address: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        onupdate=utc_now,
        server_default=func.now(),
    )

    user: Mapped["User | None"] = relationship(back_populates="vendors")
    invoices: Mapped[list["Invoice"]] = relationship(
        back_populates="vendor",
        passive_deletes=True,
    )
