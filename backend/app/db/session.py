import logging
from collections.abc import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings

logger = logging.getLogger("invoiceflow.db")


def _build_engine():
    settings = get_settings()
    url = settings.DATABASE_URL
    connect_args: dict[str, object] = {}
    if url.startswith("postgresql+psycopg"):
        # Disable server-side prepared statements for Neon PgBouncer pooling compatibility.
        connect_args["prepare_threshold"] = None

    return create_engine(
        url,
        pool_pre_ping=True,
        pool_size=5,
        max_overflow=5,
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


def check_db_health() -> str:
    """Verify database connectivity cleanly without leaking connection strings."""
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return "ok"
    except SQLAlchemyError as exc:
        logger.warning("Database health check failed: %s", type(exc).__name__)
        return "unavailable"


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
