import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import TYPE_CHECKING, Any

from sqlalchemy import (
    CHAR,
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    LargeBinary,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import DuplicateStatus, InvoiceStatus, SourceType, ValidationStatus, utc_now

if TYPE_CHECKING:
    from app.models.audit_event import AuditEvent
    from app.models.user import User
    from app.models.vendor import Vendor


class Invoice(Base):
    """Invoice header, extraction provenance, deterministic validation, and review state."""

    __tablename__ = "invoices"
    __table_args__ = (
        CheckConstraint(
            "status IN ('uploaded','extracting','needs_review','approved','rejected','failed')",
            name="ck_invoices_status",
        ),
        CheckConstraint(
            "source_type IN ('upload','demo_seed','demo_sample')",
            name="ck_invoices_source_type",
        ),
        CheckConstraint(
            "validation_status IN ('pending','passed','warning','failed')",
            name="ck_invoices_validation_status",
        ),
        CheckConstraint(
            "duplicate_status IN ('none','potential_duplicate')",
            name="ck_invoices_duplicate_status",
        ),
        CheckConstraint(
            "file_size_bytes > 0 AND file_size_bytes <= 5242880",
            name="ck_invoices_file_size_bytes",
        ),
        CheckConstraint(
            "char_length(file_sha256) = 64",
            name="ck_invoices_file_sha256_len",
        ),
        CheckConstraint(
            "currency IS NULL OR char_length(currency) = 3",
            name="ck_invoices_currency_len",
        ),
        CheckConstraint(
            "(is_demo = true AND user_id IS NULL) OR (is_demo = false AND user_id IS NOT NULL)",
            name="ck_invoices_workspace_owner",
        ),
        UniqueConstraint("id", "is_demo", name="uq_invoices_id_is_demo"),
        UniqueConstraint("id", "is_demo", "user_id", name="uq_invoices_id_owner"),
        CheckConstraint(
            "ai_confidence IS NULL OR (ai_confidence >= 0 AND ai_confidence <= 1)",
            name="ck_invoices_ai_confidence",
        ),
        Index(
            "ix_invoices_workspace_status_created",
            "is_demo",
            "user_id",
            "status",
            text("created_at DESC"),
        ),
        Index("ix_invoices_workspace_sha256", "is_demo", "user_id", "file_sha256"),
        Index(
            "ix_invoices_workspace_vendor_invnum",
            "is_demo",
            "user_id",
            "vendor_id",
            "invoice_number_normalized",
        ),
        Index(
            "uq_invoices_demo_vendor_invnum",
            "vendor_id",
            "invoice_number_normalized",
            unique=True,
            postgresql_where=text(
                "is_demo = true "
                "AND vendor_id IS NOT NULL "
                "AND invoice_number_normalized IS NOT NULL "
                "AND status != 'rejected'"
            ),
        ),
        Index(
            "uq_invoices_user_vendor_invnum",
            "user_id",
            "vendor_id",
            "invoice_number_normalized",
            unique=True,
            postgresql_where=text(
                "is_demo = false "
                "AND vendor_id IS NOT NULL "
                "AND invoice_number_normalized IS NOT NULL "
                "AND status != 'rejected'"
            ),
        ),
        Index("ix_invoices_workspace_date", "is_demo", "user_id", text("invoice_date DESC")),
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
    vendor_id: Mapped[uuid.UUID | None] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("vendors.id", ondelete="SET NULL"),
        nullable=True,
    )
    status: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default=InvoiceStatus.UPLOADED.value,
        server_default=text("'uploaded'"),
    )
    source_type: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default=SourceType.UPLOAD.value,
        server_default=text("'upload'"),
    )
    demo_asset_key: Mapped[str | None] = mapped_column(String(64), nullable=True)
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    mime_type: Mapped[str] = mapped_column(String(100), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    file_sha256: Mapped[str] = mapped_column(CHAR(64), nullable=False)

    vendor_name_extracted: Mapped[str | None] = mapped_column(String(255), nullable=True)
    vendor_tax_id_extracted: Mapped[str | None] = mapped_column(String(100), nullable=True)
    vendor_email_extracted: Mapped[str | None] = mapped_column(String(255), nullable=True)
    vendor_address_extracted: Mapped[str | None] = mapped_column(Text, nullable=True)

    invoice_number: Mapped[str | None] = mapped_column(String(128), nullable=True)
    invoice_number_normalized: Mapped[str | None] = mapped_column(String(128), nullable=True)
    invoice_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    due_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    currency: Mapped[str | None] = mapped_column(CHAR(3), nullable=True)
    po_number: Mapped[str | None] = mapped_column(String(128), nullable=True)
    payment_terms: Mapped[str | None] = mapped_column(String(128), nullable=True)

    subtotal_amount: Mapped[Decimal | None] = mapped_column(Numeric(14, 2), nullable=True)
    tax_amount: Mapped[Decimal | None] = mapped_column(Numeric(14, 2), nullable=True)
    discount_amount: Mapped[Decimal | None] = mapped_column(Numeric(14, 2), nullable=True)
    total_amount: Mapped[Decimal | None] = mapped_column(Numeric(14, 2), nullable=True)

    ai_confidence: Mapped[Decimal | None] = mapped_column(Numeric(4, 3), nullable=True)
    ai_model: Mapped[str | None] = mapped_column(String(64), nullable=True)
    ai_prompt_version: Mapped[str | None] = mapped_column(String(32), nullable=True)
    raw_extraction_json: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    extraction_error: Mapped[str | None] = mapped_column(Text, nullable=True)

    validation_status: Mapped[str] = mapped_column(
        String(16),
        nullable=False,
        default=ValidationStatus.PENDING.value,
        server_default=text("'pending'"),
    )
    validation_issues_json: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB,
        nullable=False,
        default=list,
        server_default=text("'[]'::jsonb"),
    )

    duplicate_status: Mapped[str] = mapped_column(
        String(24),
        nullable=False,
        default=DuplicateStatus.NONE.value,
        server_default=text("'none'"),
    )
    duplicate_of_invoice_id: Mapped[uuid.UUID | None] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("invoices.id", ondelete="SET NULL"),
        nullable=True,
    )
    duplicate_details_json: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB,
        nullable=False,
        default=list,
        server_default=text("'[]'::jsonb"),
    )

    review_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    rejection_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    reviewed_by: Mapped[str | None] = mapped_column(String(128), nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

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

    user: Mapped["User | None"] = relationship(back_populates="invoices")
    vendor: Mapped["Vendor | None"] = relationship(back_populates="invoices")
    duplicate_of: Mapped["Invoice | None"] = relationship(
        remote_side=[id],
        foreign_keys=[duplicate_of_invoice_id],
    )
    line_items: Mapped[list["InvoiceLineItem"]] = relationship(
        back_populates="invoice",
        cascade="all, delete-orphan",
        order_by="InvoiceLineItem.line_order",
        passive_deletes=True,
    )
    document: Mapped["InvoiceDocument | None"] = relationship(
        back_populates="invoice",
        cascade="all, delete-orphan",
        uselist=False,
        passive_deletes=True,
    )
    audit_events: Mapped[list["AuditEvent"]] = relationship(
        back_populates="invoice",
        cascade="all, delete-orphan",
        order_by="AuditEvent.created_at.desc()",
        passive_deletes=True,
    )


class InvoiceLineItem(Base):
    """Ordered line item associated with an invoice."""

    __tablename__ = "invoice_line_items"
    __table_args__ = (
        CheckConstraint("line_order >= 1", name="ck_line_items_order_positive"),
        Index("ix_line_items_invoice_order", "invoice_id", "line_order"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
    )
    invoice_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("invoices.id", ondelete="CASCADE"),
        nullable=False,
    )
    line_order: Mapped[int] = mapped_column(Integer, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    quantity: Mapped[Decimal | None] = mapped_column(Numeric(12, 4), nullable=True)
    unit_price: Mapped[Decimal | None] = mapped_column(Numeric(14, 4), nullable=True)
    tax_amount: Mapped[Decimal | None] = mapped_column(Numeric(14, 2), nullable=True)
    line_total: Mapped[Decimal | None] = mapped_column(Numeric(14, 2), nullable=True)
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

    invoice: Mapped["Invoice"] = relationship(back_populates="line_items")


class InvoiceDocument(Base):
    """Separated 1:1 binary storage table keeping list/dashboard queries lightweight."""

    __tablename__ = "invoice_documents"
    __table_args__ = (
        CheckConstraint(
            "file_size_bytes > 0 AND file_size_bytes <= 5242880",
            name="ck_invoice_documents_file_size_bytes",
        ),
    )

    invoice_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("invoices.id", ondelete="CASCADE"),
        primary_key=True,
    )
    mime_type: Mapped[str] = mapped_column(String(100), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    content_bytes: Mapped[bytes] = mapped_column(LargeBinary, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        server_default=func.now(),
    )

    invoice: Mapped["Invoice"] = relationship(back_populates="document")
