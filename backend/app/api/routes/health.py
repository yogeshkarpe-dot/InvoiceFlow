from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.db import session as db_session
from app.db.session import check_db_health, check_demo_seeded, diagnose_db_health
from app.schemas.health import HealthResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
def get_health(
    settings: Annotated[Settings, Depends(get_settings)],
) -> HealthResponse:
    """Return service liveness, database connectivity, and configuration readiness."""
    if check_db_health is db_session.check_db_health:
        db_status, db_issue = diagnose_db_health()
    else:
        db_status = check_db_health()
        db_issue = "unavailable" if db_status != "ok" else None

    return HealthResponse(
        status="ok",
        database=db_status,
        database_issue=db_issue,
        demo_seeded=check_demo_seeded() if db_status == "ok" else False,
        live_extraction_enabled=settings.LIVE_EXTRACTION_ENABLED,
        password_recovery_available=(
            settings.APP_ENV != "production" or bool(settings.SMTP_HOST.strip())
        ),
        gemini_configured=(settings.LIVE_EXTRACTION_ENABLED
                           and bool(settings.GEMINI_API_KEY.strip())),
        timestamp=datetime.now(UTC),
    )
