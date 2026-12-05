from typing import Any
from uuid import UUID

from sqlalchemy.orm import Session

from app.models.audit_event import AuditEvent
from app.models.enums import AuditActorType


def record_audit_event(
    db: Session,
    *,
    is_demo: bool,
    event_type: str,
    actor_type: AuditActorType | str,
    actor_label: str,
    summary: str,
    invoice_id: UUID | None = None,
    metadata_json: dict[str, Any] | None = None,
) -> AuditEvent:
    """Stage an immutable audit event within the caller's active database transaction."""
    event = AuditEvent(
        invoice_id=invoice_id,
        is_demo=is_demo,
        event_type=event_type,
        actor_type=str(actor_type),
        actor_label=actor_label,
        summary=summary,
        metadata_json=metadata_json or {},
    )
    db.add(event)
    return event
