"""Safe Step 8 entry point: explicit dedicated DB, no reset/drop operations."""

import argparse
import os
import secrets
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
os.chdir(ROOT)


def configure(*, live_gemini=False):
    from sqlalchemy.engine import make_url

    url = os.environ.get("TEST_DATABASE_URL", "")
    if not url or not (make_url(url).database or "").endswith("_e2e"):
        raise SystemExit("Set TEST_DATABASE_URL to a dedicated *_e2e PostgreSQL database")
    os.environ.update(
        DATABASE_URL=url,
        DIRECT_DATABASE_URL=url,
        APP_ENV="test",
        AUTH_SECRET=secrets.token_urlsafe(48),
        SMTP_HOST="",
        COOKIE_SECURE="",
        ALLOW_LOCAL_DEV_UNAUTHENTICATED_EXTRACTION="false",
        PROXY_SHARED_SECRET="invoiceflow-e2e-proxy-shared-secret-synthetic",
        GEMINI_MAX_RETRIES="0",
        CORS_ORIGINS="http://localhost:5173," + os.environ.get(
            "E2E_BASE_URL", "http://localhost:4174"),
        TRUSTED_ORIGINS=os.environ.get("E2E_BASE_URL", "http://localhost:4174"),
        TRUSTED_FRONTEND_BASE_URL=os.environ.get("E2E_BASE_URL", "http://localhost:4174"),
    )
    if not live_gemini:
        os.environ["GEMINI_API_KEY"] = ""
        # The fast SDK-fault matrix exceeds the local default of ten attempts/minute.
        # Keep a bounded test budget; security tests independently assert lower limits.
        os.environ["EXTRACTION_REQUESTS_PER_MINUTE"] = "20"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["prepare", "test", "serve", "gemini", "serve-gemini"])
    args = parser.parse_args()
    configure(live_gemini=args.action in {"gemini", "serve-gemini"})
    if args.action == "prepare":
        from alembic.config import Config

        from alembic import command
        from app.db.session import SessionLocal
        from app.demo.seed import seed_demo_data
        from tests.e2e_support import generate_documents

        command.upgrade(Config("alembic.ini"), "head")
        with SessionLocal() as db:
            seed_demo_data(db)
        generate_documents(ROOT.parent / ".integration" / "fixtures")
        print("Dedicated integration database migrated and synthetic demo seeded")
    elif args.action in {"serve", "serve-gemini"}:
        import uvicorn

        live = args.action == "serve-gemini"
        if live:
            from app.core.config import get_settings

            if os.environ.get("RUN_LIVE_GEMINI") != "1":
                raise SystemExit("Live HTTP server requires RUN_LIVE_GEMINI=1")
            if not get_settings().GEMINI_API_KEY.strip():
                raise SystemExit("GEMINI_API_KEY is not configured")
        uvicorn.run("app.main:app" if live else "tests.e2e_app:app",
                    host="127.0.0.1", port=int(os.environ.get(
                        "E2E_BACKEND_PORT", "8002" if live else "8001")),
                    workers=1, access_log=False, proxy_headers=False)
    else:
        import pytest

        tests = ["tests/test_step8_integration_pg.py", "-k", "live_gemini"] if (
            args.action == "gemini"
        ) else ["tests"]
        report = "gemini-results.xml" if args.action == "gemini" else "backend-results.xml"
        raise SystemExit(pytest.main([*tests, "-q", "--tb=line", "-p", "no:cacheprovider",
                                     f"--junitxml=../.integration/{report}"]))


if __name__ == "__main__":
    main()
