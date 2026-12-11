import pytest
from fastapi.testclient import TestClient

from app.core.extraction_limits import extraction_limits
from app.main import create_app


@pytest.fixture(autouse=True)
def isolated_extraction_limits():
    extraction_limits.reset()
    yield
    extraction_limits.reset()


@pytest.fixture()
def client() -> TestClient:
    """Return a clean FastAPI TestClient per test."""
    app = create_app()
    return TestClient(app, raise_server_exceptions=False)
