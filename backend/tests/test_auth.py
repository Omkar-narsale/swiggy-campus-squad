import uuid


def _unique_username() -> str:
    return f"auth_{uuid.uuid4().hex[:8]}"


def test_register_returns_token_and_user(client):
    username = _unique_username()
    response = client.post(
        "/auth/register", json={"username": username, "password": "secret123"}
    )
    assert response.status_code == 201
    data = response.json()
    assert data["token_type"] == "bearer"
    assert data["access_token"]
    assert data["user"]["username"] == username
    assert data["user"]["loyalty_points"] == 45


def test_duplicate_username_rejected(client):
    username = _unique_username()
    payload = {"username": username, "password": "secret123"}
    assert client.post("/auth/register", json=payload).status_code == 201
    assert client.post("/auth/register", json=payload).status_code == 400


def test_short_password_rejected(client):
    response = client.post(
        "/auth/register", json={"username": _unique_username(), "password": "123"}
    )
    assert response.status_code == 422


def test_login_success_and_failure(client):
    username = _unique_username()
    client.post(
        "/auth/register", json={"username": username, "password": "secret123"}
    )

    ok = client.post(
        "/auth/login", json={"username": username, "password": "secret123"}
    )
    assert ok.status_code == 200
    assert ok.json()["access_token"]

    bad = client.post(
        "/auth/login", json={"username": username, "password": "wrong-pass"}
    )
    assert bad.status_code == 401


def test_me_requires_token(client):
    assert client.get("/auth/me").status_code == 401


def test_me_returns_current_user(client, registered_user):
    token = registered_user["access_token"]
    response = client.get(
        "/auth/me", headers={"Authorization": f"Bearer {token}"}
    )
    assert response.status_code == 200
    assert response.json()["username"] == registered_user["user"]["username"]
