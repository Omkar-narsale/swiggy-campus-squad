import uuid

from app.services.swiggy_oauth import code_challenge_for, generate_pkce_pair


def test_pkce_matches_rfc7636_vector():
    # Appendix B of RFC 7636
    verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"
    assert (
        code_challenge_for(verifier)
        == "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"
    )


def test_generate_pkce_pair():
    verifier, challenge = generate_pkce_pair()
    assert len(verifier) >= 43
    assert challenge == code_challenge_for(verifier)
    assert "=" not in challenge


def test_start_requires_auth(client):
    assert client.post("/swiggy/auth/start").status_code == 401


def test_start_builds_authorize_url(client, registered_user):
    headers = {"Authorization": f"Bearer {registered_user['access_token']}"}
    response = client.post("/swiggy/auth/start", headers=headers)
    assert response.status_code == 200, response.text
    url = response.json()["authorize_url"]
    assert url.startswith("https://mcp.swiggy.com/auth/authorize?")
    assert "client_id=test-client" in url
    assert "code_challenge_method=S256" in url
    assert "scope=mcp%3Atools" in url
    assert "redirect_uri=http%3A%2F%2Flocalhost%3A8000" in url


def test_status_reports_not_connected(client, registered_user):
    headers = {"Authorization": f"Bearer {registered_user['access_token']}"}
    data = client.get("/swiggy/auth/status", headers=headers).json()
    assert data["connected"] is False
    assert data["redirect_uri"].startswith("http://localhost:8000")


def test_callback_rejects_unknown_state(client):
    response = client.get(
        "/swiggy/auth/callback?code=abc&state=not-a-real-state",
        follow_redirects=False,
    )
    assert response.status_code == 400


def test_refresh_without_token(client, registered_user):
    headers = {"Authorization": f"Bearer {registered_user['access_token']}"}
    assert client.post("/swiggy/auth/refresh", headers=headers).status_code == 400


def test_logout_is_safe_without_tokens(client, registered_user):
    headers = {"Authorization": f"Bearer {registered_user['access_token']}"}
    response = client.post("/swiggy/auth/logout", headers=headers)
    assert response.status_code == 200
    assert response.json()["ok"] is True


def test_credentials_are_per_user(client, registered_user):
    from sqlmodel import Session

    from app.database import engine
    from app.models import SwiggyCredential
    from app.services.swiggy_oauth import store_tokens

    other = client.post(
        "/auth/register",
        json={"username": f"other_{uuid.uuid4().hex[:8]}", "password": "secret123"},
    ).json()
    user_one = registered_user["user"]["id"]
    user_two = other["user"]["id"]

    with Session(engine) as session:
        store_tokens(session, user_one, {"access_token": "token-1", "expires_in": 100})
        store_tokens(session, user_two, {"access_token": "token-2", "expires_in": 100})

    with Session(engine) as session:
        assert session.get(SwiggyCredential, user_one).access_token == "token-1"
        assert session.get(SwiggyCredential, user_two).access_token == "token-2"
