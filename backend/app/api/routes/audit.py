from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import AuthContext, require_authenticated_user
from app.db.session import get_db
from app.schemas.invoice import AuditEventResponse, GlobalAuditEventListResponse, PaginationMeta
from app.services.audit_service import list_workspace_audit_events

router = APIRouter(prefix="/audit-events", tags=["audit"])


@router.get("", response_model=GlobalAuditEventListResponse)
def list_global_audit_events(
    auth: Annotated[AuthContext, Depends(require_authenticated_user)],
    db: Annotated[Session, Depends(get_db)],
    event_type: str | None = None,
    invoice_id: UUID | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 30,
) -> GlobalAuditEventListResponse:
    """Return paginated chronological audit events scoped strictly to the user's workspace."""
    user_id = auth.require_user_id()
    items, total_items = list_workspace_audit_events(
        db,
        is_demo=False,
        user_id=user_id,
        event_type=event_type,
        invoice_id=invoice_id,
        page=page,
        page_size=page_size,
    )
    total_pages = max(1, (total_items + page_size - 1) // page_size) if total_items else 1
    return GlobalAuditEventListResponse(
        items=[
            AuditEventResponse(
                id=ev.id,
                invoice_id=ev.invoice_id,
                event_type=ev.event_type,
                actor_type=ev.actor_type,
                actor_label=ev.actor_label,
                summary=ev.summary,
                metadata_json=ev.metadata_json,
                created_at=ev.created_at,
            )
            for ev in items
        ],
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total_items=total_items,
            total_pages=total_pages,
        ),
    )
