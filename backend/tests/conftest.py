import os
import tempfile
import uuid
from pathlib import Path

# Configure the app BEFORE importing it: isolated SQLite file, MCP off in tests.
_tmp_dir = Path(tempfile.mkdtemp(prefix="campus-squad-tests-"))
os.environ["DATABASE_URL"] = f"sqlite:///{(_tmp_dir / 'test.db').as_posix()}"
os.environ["SWIGGY_MCP_ENABLED"] = "false"
os.environ["SWIGGY_OAUTH_CLIENT_ID"] = "test-client"
os.environ["GROQ_API_KEY"] = ""
os.environ["JWT_SECRET"] = "test-secret-that-is-long-enough-for-hs256"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def registered_user(client):
    username = f"user_{uuid.uuid4().hex[:8]}"
    response = client.post(
        "/auth/register",
        json={"username": username, "password": "secret123"},
    )
    assert response.status_code == 201, response.text
    return response.json()
