from typing import Any
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.audit_event import AuditEvent
from app.models.enums import AuditActorType
from app.services.workspace import validate_workspace_owner, workspace_conditions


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
    event = AuditEvent(
        invoice_id=invoice_id,
        is_demo=is_demo,
        user_id=user_id,
        event_type=event_type,
        actor_type=str(actor_type),
        actor_label=actor_label,
        summary=summary,
        metadata_json=metadata_json or {},
    )
    db.add(event)
    return event


def list_workspace_audit_events(
    db: Session,
    *,
    is_demo: bool,
    user_id: UUID | None,
    event_type: str | None = None,
    invoice_id: UUID | None = None,
    page: int = 1,
    page_size: int = 30,
) -> tuple[list[AuditEvent], int]:
    """Query paginated audit events strictly within one workspace (demo or single user_id)."""
    conditions = list(workspace_conditions(AuditEvent, is_demo=is_demo, user_id=user_id))
    if event_type:
        conditions.append(AuditEvent.event_type == event_type.strip())
    if invoice_id is not None:
        conditions.append(AuditEvent.invoice_id == invoice_id)

    total_items = int(
        db.scalar(select(func.count(AuditEvent.id)).where(*conditions)) or 0
    )
    offset = (page - 1) * page_size
    items = list(
        db.scalars(
            select(AuditEvent)
            .where(*conditions)
            .order_by(AuditEvent.created_at.desc())
            .offset(offset)
            .limit(page_size)
        ).all()
    )
    return items, total_items
