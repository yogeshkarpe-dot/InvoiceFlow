from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Liveness and dependency readiness payload for /api/v1/health."""

    status: Literal["ok"]
    database: Literal["ok", "unavailable"]
    database_issue: str | None = None
    demo_seeded: bool
    gemini_configured: bool
    live_extraction_enabled: bool = False
    password_recovery_available: bool = False
    timestamp: datetime
