from datetime import UTC, date, datetime, time, timedelta
from typing import Any
from uuid import UUID

from fastapi import status
from sqlalchemy import String, and_, cast, func, or_, select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models.audit_event import AuditEvent
from app.models.enums import AuditActorType
from app.models.invoice import Invoice
from app.schemas.invoice import AuditEventResponse, GlobalAuditEventListResponse, PaginationMeta
from app.services.workspace import validate_workspace_owner, workspace_conditions

_REDACTED_METADATA_KEYS = frozenset(
    {
        "password",
        "password_hash",
        "access_token",
        "refresh_token",
        "token",
        "secret",
        "api_key",
        "gemini_api_key",
        "auth_secret",
        "authorization",
        "cookie",
        "raw_prompt",
        "system_prompt",
    }
)


def _escape_like(term: str) -> str:
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def sanitize_audit_metadata(value: Any) -> Any:
    """Recursively remove accidentally sensitive credential keys from audit metadata."""
    if isinstance(value, dict):
        sanitized: dict[str, Any] = {}
        for k, v in value.items():
            key_str = str(k)
            if key_str.lower() in _REDACTED_METADATA_KEYS:
                continue
            sanitized[key_str] = sanitize_audit_metadata(v)
        return sanitized
    if isinstance(value, list):
        return [sanitize_audit_metadata(item) for item in value]
    return value


def audit_event_to_response(
    event: AuditEvent,
    *,
    invoice_number: str | None = None,
    vendor_name: str | None = None,
) -> AuditEventResponse:
    """Serialize an AuditEvent ORM object cleanly with optional joined invoice metadata."""
    cleaned_meta = sanitize_audit_metadata(event.metadata_json or {})
    if not isinstance(cleaned_meta, dict):
        cleaned_meta = {}

    resolved_invoice_number = invoice_number
    if resolved_invoice_number is None and isinstance(cleaned_meta.get("invoice_number"), str):
        resolved_invoice_number = cleaned_meta["invoice_number"]

    resolved_vendor_name = vendor_name
    if resolved_vendor_name is None and isinstance(cleaned_meta.get("vendor_name"), str):
        resolved_vendor_name = cleaned_meta["vendor_name"]

    return AuditEventResponse(
        id=event.id,
        invoice_id=event.invoice_id,
        invoice_number=resolved_invoice_number,
        vendor_name=resolved_vendor_name,
        event_type=event.event_type,
        actor_type=event.actor_type,
        actor_label=event.actor_label,
        summary=event.summary,
        metadata_json=cleaned_meta,
        created_at=event.created_at,
    )


def record_audit_event(
    db: Session,
    *,
    is_demo: bool,
    event_type: str,
    actor_type: AuditActorType | str,
    actor_label: str,
    summary: str,
    user_id: UUID | None = None,
    invoice_id: UUID | None = None,
    metadata_json: dict[str, Any] | None = None,
) -> AuditEvent:
    """Stage an immutable audit event strictly inside the caller's authorized workspace."""
    validate_workspace_owner(is_demo=is_demo, user_id=user_id)
    cleaned_meta = sanitize_audit_metadata(metadata_json or {})
    event = AuditEvent(
        invoice_id=invoice_id,
        is_demo=is_demo,
        user_id=user_id,
        event_type=event_type,
        actor_type=str(actor_type),
        actor_label=actor_label,
        summary=summary,
        metadata_json=cleaned_meta if isinstance(cleaned_meta, dict) else {},
    )
    db.add(event)
    return event


def _query_workspace_audit_rows(
    db: Session,
    *,
    is_demo: bool,
    user_id: UUID | None,
    event_type: str | None = None,
    actor_type: str | None = None,
    invoice_id: UUID | None = None,
    q: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    page: int = 1,
    page_size: int = 30,
) -> tuple[list[tuple[AuditEvent, str | None, str | None]], int]:
    """Query paginated audit events with joined invoice refs cleanly inside one workspace."""
    if date_from is not None and date_to is not None and date_from > date_to:
        raise AppError(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="VALIDATION_ERROR",
            message="date_from must be on or before date_to.",
            details={
                "date_from": date_from.isoformat(),
                "date_to": date_to.isoformat(),
            },
        )

    conditions: list[Any] = list(
        workspace_conditions(AuditEvent, is_demo=is_demo, user_id=user_id)
    )
    if event_type and event_type.strip():
        conditions.append(AuditEvent.event_type == event_type.strip())
    if actor_type and actor_type.strip():
        conditions.append(AuditEvent.actor_type == actor_type.strip())
    if invoice_id is not None:
        conditions.append(AuditEvent.invoice_id == invoice_id)
    if date_from is not None:
        start_dt = datetime.combine(date_from, time.min, tzinfo=UTC)
        conditions.append(AuditEvent.created_at >= start_dt)
    if date_to is not None:
        end_exclusive = datetime.combine(date_to + timedelta(days=1), time.min, tzinfo=UTC)
        conditions.append(AuditEvent.created_at < end_exclusive)

    if q and q.strip():
        term = q.strip()[:200]
        pattern = f"%{_escape_like(term)}%"
        conditions.append(
            or_(
                AuditEvent.summary.ilike(pattern, escape="\\"),
                AuditEvent.actor_label.ilike(pattern, escape="\\"),
                AuditEvent.event_type.ilike(pattern, escape="\\"),
                cast(AuditEvent.invoice_id, String).ilike(pattern, escape="\\"),
                Invoice.invoice_number.ilike(pattern, escape="\\"),
                Invoice.vendor_name_extracted.ilike(pattern, escape="\\"),
                AuditEvent.metadata_json["invoice_number"].astext.ilike(pattern, escape="\\"),
                AuditEvent.metadata_json["deleted_invoice_id"].astext.ilike(pattern, escape="\\"),
            )
        )

    join_condition = and_(
        AuditEvent.invoice_id == Invoice.id,
        *workspace_conditions(Invoice, is_demo=is_demo, user_id=user_id),
    )

    total_items = int(
        db.scalar(
            select(func.count(AuditEvent.id))
            .select_from(AuditEvent)
            .outerjoin(Invoice, join_condition)
            .where(*conditions)
        )
        or 0
    )

    offset = (page - 1) * page_size
    rows = db.execute(
        select(AuditEvent, Invoice.invoice_number, Invoice.vendor_name_extracted)
        .outerjoin(Invoice, join_condition)
        .where(*conditions)
        .order_by(AuditEvent.created_at.desc(), AuditEvent.id.desc())
        .offset(offset)
        .limit(page_size)
    ).all()

    return [(ev, inv_num, vendor_name) for ev, inv_num, vendor_name in rows], total_items


def list_workspace_audit_events(
    db: Session,
    *,
    is_demo: bool,
    user_id: UUID | None,
    event_type: str | None = None,
    actor_type: str | None = None,
    invoice_id: UUID | None = None,
    q: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    page: int = 1,
    page_size: int = 30,
) -> tuple[list[AuditEvent], int]:
    """List workspace audit events for backward-compatible callers expecting ORM rows."""
    rows, total_items = _query_workspace_audit_rows(
        db,
        is_demo=is_demo,
        user_id=user_id,
        event_type=event_type,
        actor_type=actor_type,
        invoice_id=invoice_id,
        q=q,
        date_from=date_from,
        date_to=date_to,
        page=page,
        page_size=page_size,
    )
    return [row[0] for row in rows], total_items


def list_workspace_audit_response(
    db: Session,
    *,
    is_demo: bool,
    user_id: UUID | None,
    event_type: str | None = None,
    actor_type: str | None = None,
    invoice_id: UUID | None = None,
    q: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    page: int = 1,
    page_size: int = 30,
) -> GlobalAuditEventListResponse:
    """Return serialized, paginated workspace audit feed with zero N+1 invoice lookups."""
    rows, total_items = _query_workspace_audit_rows(
        db,
        is_demo=is_demo,
        user_id=user_id,
        event_type=event_type,
        actor_type=actor_type,
        invoice_id=invoice_id,
        q=q,
        date_from=date_from,
        date_to=date_to,
        page=page,
        page_size=page_size,
    )
    total_pages = max(1, (total_items + page_size - 1) // page_size) if total_items else 1
    return GlobalAuditEventListResponse(
        items=[
            audit_event_to_response(ev, invoice_number=inv_num, vendor_name=vendor_name)
            for ev, inv_num, vendor_name in rows
        ],
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total_items=total_items,
            total_pages=total_pages,
        ),
    )
