import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import audit, auth, dashboard, demo, health, invoices
from app.core.config import get_settings
from app.core.errors import register_error_handlers
from app.core.http_guard import HttpGuard
from app.core.logging import configure_logging, request_logging_middleware
from app.db.session import diagnose_db_health

logger = logging.getLogger("invoiceflow.main")


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings = get_settings()
    logger.info(
        "Starting %s (env=%s, db_target=%s, cors_origins=%s)",
        settings.APP_NAME,
        settings.APP_ENV,
        settings.safe_database_target,
        settings.cors_origins_list,
    )
    db_status, db_issue = diagnose_db_health()
    if db_status == "ok":
        logger.info("Database startup check passed (%s)", settings.safe_database_target)
    else:
        logger.warning(
            "Database startup check reported %s (issue=%s) for %s. "
            "Requests requiring persistence will fail until fixed.",
            db_status,
            db_issue,
            settings.safe_database_target,
        )
    yield
    logger.info("Shutting down %s", settings.APP_NAME)


def create_app() -> FastAPI:
    """Construct and configure the FastAPI application."""
    settings = get_settings()
    configure_logging(settings.LOG_LEVEL)
    settings.validate_runtime()

    app = FastAPI(
        title=settings.APP_NAME,
        version="0.1.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-CSRF-Token"],
    )
    app.middleware("http")(request_logging_middleware)
    app.add_middleware(HttpGuard, settings=settings)

    register_error_handlers(app)

    app.include_router(health.router, prefix=settings.API_V1_PREFIX)
    app.include_router(auth.router, prefix=settings.API_V1_PREFIX)
    app.include_router(dashboard.router, prefix=settings.API_V1_PREFIX)
    app.include_router(demo.router, prefix=settings.API_V1_PREFIX)
    app.include_router(invoices.router, prefix=settings.API_V1_PREFIX)
    app.include_router(audit.router, prefix=settings.API_V1_PREFIX)
    return app


app = create_app()
