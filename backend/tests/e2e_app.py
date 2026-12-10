"""Dedicated HTTP test app; no test controls or overrides enter app.main."""

from sqlalchemy.engine import make_url

from app.api.deps import get_gemini_provider
from app.core.config import get_settings
from app.main import create_app
from tests.e2e_support import FixtureGeminiProvider

settings = get_settings()
target = make_url(settings.DATABASE_URL)
if settings.APP_ENV != "test" or not (target.database or "").endswith("_e2e"):
    raise RuntimeError("E2E server requires APP_ENV=test and a dedicated *_e2e database")

app = create_app()
app.dependency_overrides[get_gemini_provider] = FixtureGeminiProvider
