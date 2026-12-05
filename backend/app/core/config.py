from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables or local .env file."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_ENV: str = "development"
    APP_NAME: str = "InvoiceFlow AI"
    LOG_LEVEL: str = "INFO"
    API_V1_PREFIX: str = "/api/v1"

    DATABASE_URL: str = "postgresql+psycopg://postgres:postgres@localhost:5432/invoiceflow"
    DIRECT_DATABASE_URL: str = ""

    CORS_ORIGINS: str = "http://localhost:5173"

    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"
    GEMINI_TIMEOUT_MS: int = 30_000
    GEMINI_MAX_RETRIES: int = 1

    OPERATOR_PASSCODE: str = "change-me-in-production"
    AUTH_SECRET: str = "dev-only-secret-change-in-production"
    OPERATOR_TOKEN_TTL_SECONDS: int = 28_800
    ALLOW_LOCAL_DEV_UNAUTHENTICATED_EXTRACTION: bool = False

    MAX_UPLOAD_BYTES: int = 5_242_880
    MAX_PDF_PAGES: int = 5
    MAX_LIVE_STORAGE_BYTES: int = 524_288_000
    AUTO_SEED_DEMO_ON_STARTUP: bool = True

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def alembic_database_url(self) -> str:
        return self.DIRECT_DATABASE_URL.strip() or self.DATABASE_URL

    @property
    def is_local_dev_extraction_allowed(self) -> bool:
        return (
            self.APP_ENV.strip().lower() == "development"
            and self.ALLOW_LOCAL_DEV_UNAUTHENTICATED_EXTRACTION
        )


@lru_cache
def get_settings() -> Settings:
    """Return cached settings instance."""
    return Settings()
