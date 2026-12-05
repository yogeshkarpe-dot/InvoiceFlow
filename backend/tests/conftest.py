import pytest
from fastapi.testclient import TestClient

from app.main import create_app


@pytest.fixture()
def client() -> TestClient:
    """Return a clean FastAPI TestClient per test."""
    app = create_app()
    return TestClient(app, raise_server_exceptions=False)
