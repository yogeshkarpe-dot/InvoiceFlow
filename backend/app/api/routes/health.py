from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.db.session import check_db_health, check_demo_seeded
from app.schemas.health import HealthResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
def get_health(
    settings: Annotated[Settings, Depends(get_settings)],
) -> HealthResponse:
    """Return service liveness, database connectivity, and configuration readiness."""
    db_status = check_db_health()
    return HealthResponse(
        status="ok",
        database=db_status,
        demo_seeded=check_demo_seeded() if db_status == "ok" else False,
        gemini_configured=bool(settings.GEMINI_API_KEY.strip()),
        timestamp=datetime.now(UTC),
    )
