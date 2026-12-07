from datetime import date
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import AuthContext, require_authenticated_user
from app.db.session import get_db
from app.schemas.invoice import GlobalAuditEventListResponse
from app.services.audit_service import list_workspace_audit_response

router = APIRouter(prefix="/audit-events", tags=["audit"])


@router.get("", response_model=GlobalAuditEventListResponse)
def list_global_audit_events(
    auth: Annotated[AuthContext, Depends(require_authenticated_user)],
    db: Annotated[Session, Depends(get_db)],
    event_type: str | None = None,
    actor_type: Literal["user", "operator", "system", "demo_seed"] | None = None,
    invoice_id: UUID | None = None,
    q: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 30,
) -> GlobalAuditEventListResponse:
    """Return paginated chronological audit events scoped strictly to the user's workspace."""
    user_id = auth.require_user_id()
    return list_workspace_audit_response(
        db,
        is_demo=False,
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
