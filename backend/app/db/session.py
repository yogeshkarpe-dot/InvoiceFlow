import logging
from collections.abc import Generator
from typing import Literal

from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings

logger = logging.getLogger("invoiceflow.db")

DatabaseHealthStatus = Literal["ok", "unavailable"]


def format_safe_db_target(database_url: str) -> str:
    """Render database connection target with any password redacted."""
    try:
        return make_url(database_url).set(query={}).render_as_string(hide_password=True)
    except Exception:
        return "<invalid_database_url>"


def classify_db_error(exc: BaseException) -> tuple[str, str]:
    """Classify a database connectivity failure into a safe code and remediation hint."""
    parts: list[str] = [str(exc)]
    orig = getattr(exc, "orig", None)
    if orig is not None:
        parts.append(str(orig))
    lowered = " ".join(parts).lower()

    if "password authentication failed" in lowered or "authentication failed" in lowered:
        return (
            "authentication_failed",
            "PostgreSQL rejected the configured username or password. Set valid credentials in "
            "backend/.env DATABASE_URL (percent-encode special characters like @ as %40, "
            ": as %3A, # as %23, % as %25).",
        )
    if "does not exist" in lowered and ("database" in lowered or "role" in lowered):
        return (
            "database_not_found",
            "The target PostgreSQL database or role does not exist. Create it cleanly "
            "(for example: CREATE DATABASE invoiceflow;) and verify DATABASE_URL.",
        )
    if any(
        needle in lowered
        for needle in (
            "connection refused",
            "could not connect",
            "actively refused",
            "name or service not known",
            "could not translate host name",
        )
    ):
        return (
            "connection_refused",
            "PostgreSQL is not reachable at the configured host and port. Verify the database "
            "service is running and matches DATABASE_URL.",
        )
    if "timeout" in lowered or "timed out" in lowered:
        return (
            "connection_timeout",
            "Database connection timed out. Check network connectivity or wake-up latency.",
        )
    if "ssl" in lowered or "certificate" in lowered:
        return (
            "ssl_error",
            "SSL handshake failed. Check SSL settings such as ?sslmode=require on DATABASE_URL.",
        )
    return (
        "unavailable",
        "Database connectivity failed. Verify PostgreSQL is running, credentials are valid in "
        "backend/.env, and Alembic migrations are up to date.",
    )


def _build_engine():
    settings = get_settings()
    url = settings.DATABASE_URL
    connect_args: dict[str, object] = {}
    if url.startswith("postgresql+psycopg"):
        # Disable server-side prepared statements for Neon PgBouncer pooling compatibility.
        connect_args["prepare_threshold"] = None
        connect_args["connect_timeout"] = 10

    return create_engine(
        url,
        pool_pre_ping=True,
        pool_size=2,
        max_overflow=1,
        pool_timeout=10,
        pool_recycle=300,
        connect_args=connect_args,
    )


engine = _build_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator[Session, None, None]:
    """Provide a scoped SQLAlchemy session per HTTP request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def diagnose_db_health() -> tuple[DatabaseHealthStatus, str | None]:
    """Verify database connectivity and return a safe non-secret diagnostic code on failure."""
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return ("ok", None)
    except SQLAlchemyError as exc:
        issue_code, hint = classify_db_error(exc)
        safe_target = format_safe_db_target(get_settings().DATABASE_URL)
        logger.warning(
            "Database connectivity check failed (%s) for %s: %s",
            issue_code,
            safe_target,
            hint,
        )
        return ("unavailable", issue_code)


def check_db_health() -> DatabaseHealthStatus:
    """Verify database connectivity cleanly without leaking connection strings."""
    db_status, _ = diagnose_db_health()
    return db_status


def check_demo_seeded() -> bool:
    """Check whether synthetic demo invoices exist without failing before migration."""
    try:
        with engine.connect() as conn:
            row = conn.execute(
                text("SELECT EXISTS (SELECT 1 FROM invoices WHERE is_demo = true)")
            ).scalar()
        return bool(row)
    except SQLAlchemyError:
        return False
