from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.db.session import check_db_health
from app.schemas.health import HealthResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
def get_health(
    settings: Annotated[Settings, Depends(get_settings)],
) -> HealthResponse:
    """Return service liveness, database connectivity, and configuration readiness."""
    return HealthResponse(
        status="ok",
        database=check_db_health(),
        demo_seeded=False,
        gemini_configured=bool(settings.GEMINI_API_KEY.strip()),
        timestamp=datetime.now(UTC),
    )
