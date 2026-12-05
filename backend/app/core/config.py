from functools import lru_cache
from typing import Literal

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
    TRUSTED_ORIGINS: str = ""
    TRUSTED_FRONTEND_BASE_URL: str = "http://localhost:5173"

    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"
    GEMINI_TIMEOUT_MS: int = 30_000
    GEMINI_MAX_RETRIES: int = 1

    AUTH_SECRET: str = "dev-only-secret-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    JWT_ISSUER: str = "invoiceflow-api"
    JWT_AUDIENCE: str = "invoiceflow-spa"
    ACCESS_TOKEN_TTL_SECONDS: int = 900
    REFRESH_TOKEN_TTL_SECONDS: int = 604_800
    PASSWORD_RESET_TOKEN_TTL_SECONDS: int = 1_800

    REFRESH_COOKIE_NAME: str = "invoiceflow_refresh_token"
    CSRF_COOKIE_NAME: str = "invoiceflow_csrf_token"
    COOKIE_SAMESITE: Literal["lax", "strict", "none"] = "lax"
    COOKIE_SECURE: bool | None = None

    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = ""
    SMTP_USE_TLS: bool = True

    ALLOW_LOCAL_DEV_UNAUTHENTICATED_EXTRACTION: bool = False

    MAX_UPLOAD_BYTES: int = 5_242_880
    MAX_PDF_PAGES: int = 5
    MAX_LIVE_STORAGE_BYTES: int = 524_288_000
    AUTO_SEED_DEMO_ON_STARTUP: bool = True

    @property
    def cors_origins_list(self) -> list[str]:
        return [
            origin.strip().rstrip("/")
            for origin in self.CORS_ORIGINS.split(",")
            if origin.strip()
        ]

    @property
    def trusted_origins_list(self) -> list[str]:
        origins = set(self.cors_origins_list)
        if self.TRUSTED_ORIGINS.strip():
            origins.update(
                o.strip().rstrip("/") for o in self.TRUSTED_ORIGINS.split(",") if o.strip()
            )
        base = self.trusted_frontend_base_url_clean
        if base:
            origins.add(base)
        return sorted(origins)

    @property
    def trusted_frontend_base_url_clean(self) -> str:
        return self.TRUSTED_FRONTEND_BASE_URL.strip().rstrip("/")

    @property
    def refresh_cookie_secure(self) -> bool:
        if self.COOKIE_SECURE is not None:
            return self.COOKIE_SECURE
        return self.APP_ENV.strip().lower() not in {"development", "test"}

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
