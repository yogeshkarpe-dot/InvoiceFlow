"""The public capability describes policy without disclosing provider credentials."""
from datetime import UTC, datetime

import pytest

from app.schemas.health import HealthResponse


@pytest.mark.parametrize("enabled", [False, True])
def test_health_capability_is_an_explicit_boolean(enabled):
    response = HealthResponse(
        status="ok", database="ok", demo_seeded=True,
        gemini_configured=False, live_extraction_enabled=enabled,
        timestamp=datetime.now(UTC),
    ).model_dump()
    assert response["live_extraction_enabled"] is enabled
    assert "GEMINI_API_KEY" not in response
