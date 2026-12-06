from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import AuthContext, require_authenticated_user
from app.db.session import get_db
from app.schemas.dashboard import DashboardSummaryResponse
from app.services.dashboard_service import get_dashboard_summary

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/summary", response_model=DashboardSummaryResponse)
def get_workspace_dashboard_summary(
    auth: Annotated[AuthContext, Depends(require_authenticated_user)],
    db: Annotated[Session, Depends(get_db)],
    currency: Annotated[str | None, Query(min_length=3, max_length=3)] = None,
    date_from: date | None = None,
    date_to: date | None = None,
) -> DashboardSummaryResponse:
    """Return KPIs and spend trends strictly scoped to the authenticated user's workspace."""
    user_id = auth.require_user_id()
    return get_dashboard_summary(
        db,
        is_demo=False,
        user_id=user_id,
        currency=currency,
        date_from=date_from,
        date_to=date_to,
    )
