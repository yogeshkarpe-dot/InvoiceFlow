import uuid
from datetime import datetime
from typing import TYPE_CHECKING, Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    String,
    Text,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import utc_now

if TYPE_CHECKING:
    from app.models.invoice import Invoice
    from app.models.user import User


class AuditEvent(Base):
    """Append-only operational and security ledger partitioned by workspace."""

    __tablename__ = "audit_events"
    __table_args__ = (
        CheckConstraint(
            "(is_demo = true AND user_id IS NULL) OR (is_demo = false AND user_id IS NOT NULL)",
            name="ck_audit_events_workspace_owner",
        ),
        CheckConstraint(
            "actor_type IN ('user','operator','system','demo_seed')",
            name="ck_audit_events_actor_type",
        ),
        Index("ix_audit_events_workspace_created", "is_demo", "user_id", text("created_at DESC")),
        Index("ix_audit_events_invoice_created", "invoice_id", text("created_at DESC")),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
    )
    invoice_id: Mapped[uuid.UUID | None] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("invoices.id", ondelete="CASCADE"),
        nullable=True,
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
    event_type: Mapped[str] = mapped_column(String(64), nullable=False)
    actor_type: Mapped[str] = mapped_column(String(32), nullable=False)
    actor_label: Mapped[str] = mapped_column(String(128), nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    metadata_json: Mapped[dict[str, Any]] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
        server_default=text("'{}'::jsonb"),
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        server_default=func.now(),
    )

    user: Mapped["User | None"] = relationship(back_populates="audit_events")
    invoice: Mapped["Invoice | None"] = relationship(back_populates="audit_events")
