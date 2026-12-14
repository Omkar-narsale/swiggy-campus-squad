"""Swiggy MCP OAuth 2.1 client (PKCE + dynamic client registration).

Docs: https://mcp.swiggy.com/builders/docs/start/authenticate/

The FastAPI backend is the OAuth client: the browser is only redirected, and
Swiggy tokens never reach the React app. Credentials are stored per user.
"""

import base64
import hashlib
import secrets
import time
from datetime import datetime, timedelta, timezone
from typing import Any
from urllib.parse import urlencode

import httpx
from fastapi import HTTPException
from sqlmodel import Session

from ..config import settings
from ..models import SwiggyCredential, utcnow
from .billing import as_utc

SWIGGY_BASE = "https://mcp.swiggy.com"
AUTHORIZE_URL = f"{SWIGGY_BASE}/auth/authorize"
TOKEN_URL = f"{SWIGGY_BASE}/auth/token"
REGISTER_URL = f"{SWIGGY_BASE}/auth/register"
LOGOUT_URL = f"{SWIGGY_BASE}/auth/logout"
SCOPES = "mcp:tools mcp:resources mcp:prompts"

_STATE_TTL_SECONDS = 15 * 60
_pending_states: dict[str, dict[str, Any]] = {}


# ---------- PKCE ----------


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def code_challenge_for(verifier: str) -> str:
    return _b64url(hashlib.sha256(verifier.encode()).digest())


def generate_pkce_pair() -> tuple[str, str]:
    verifier = _b64url(secrets.token_bytes(32))
    return verifier, code_challenge_for(verifier)


def _prune_states() -> None:
    cutoff = time.time() - _STATE_TTL_SECONDS
    for state, data in list(_pending_states.items()):
        if data["created_at"] < cutoff:
            _pending_states.pop(state, None)


def take_state(state: str) -> dict[str, Any] | None:
    _prune_states()
    return _pending_states.pop(state, None)


# ---------- Credential persistence (per user) ----------


def get_credential(session: Session, user_id: int) -> SwiggyCredential:
    credential = session.get(SwiggyCredential, user_id)
    if credential is None:
        credential = SwiggyCredential(user_id=user_id)
        session.add(credential)
        session.commit()
        session.refresh(credential)
    return credential


def store_tokens(
    session: Session, user_id: int, payload: dict[str, Any]
) -> SwiggyCredential:
    credential = get_credential(session, user_id)
    credential.access_token = payload.get("access_token")
    if payload.get("refresh_token"):
        credential.refresh_token = payload["refresh_token"]
    credential.token_type = payload.get("token_type", "Bearer")
    credential.scope = payload.get("scope", credential.scope or "")
    expires_in = int(payload.get("expires_in") or 0)
    credential.expires_at = (
        datetime.now(timezone.utc) + timedelta(seconds=expires_in)
        if expires_in
        else None
    )
    credential.updated_at = utcnow()
    session.add(credential)
    session.commit()
    session.refresh(credential)
    return credential


# ---------- HTTP calls ----------


async def register_client(redirect_uri: str) -> str:
    payload = {
        "client_name": "Swiggy Campus Squad",
        "redirect_uris": [redirect_uri],
        "grant_types": ["authorization_code", "refresh_token"],
        "response_types": ["code"],
        "token_endpoint_auth_method": "none",
        "scope": SCOPES,
    }
    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.post(REGISTER_URL, json=payload)
    if response.status_code >= 400:
        raise HTTPException(
            status_code=502,
            detail=f"Swiggy client registration failed ({response.status_code}): {response.text[:200]}",
        )
    client_id = response.json().get("client_id")
    if not client_id:
        raise HTTPException(
            status_code=502, detail="Swiggy client registration returned no client_id"
        )
    return client_id


async def _token_request(payload: dict[str, Any]) -> dict[str, Any]:
    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.post(TOKEN_URL, json=payload)
    if response.status_code >= 400:
        try:
            error = response.json()
        except ValueError:
            error = {"error_description": response.text[:200]}
        raise HTTPException(
            status_code=400,
            detail=error.get("error_description")
            or error.get("error")
            or "Swiggy token request failed",
        )
    return response.json()


async def exchange_code(code: str, verifier: str, redirect_uri: str) -> dict[str, Any]:
    return await _token_request(
        {
            "grant_type": "authorization_code",
            "code": code,
            "code_verifier": verifier,
            "redirect_uri": redirect_uri,
        }
    )


async def refresh_access_token(refresh_token: str) -> dict[str, Any]:
    return await _token_request(
        {"grant_type": "refresh_token", "refresh_token": refresh_token}
    )


async def revoke_session(access_token: str) -> None:
    async with httpx.AsyncClient(timeout=10) as client:
        await client.post(
            LOGOUT_URL, headers={"Authorization": f"Bearer {access_token}"}
        )


# ---------- High-level helpers ----------


def build_authorize_url(
    client_id: str, redirect_uri: str, challenge: str, state: str
) -> str:
    params = {
        "response_type": "code",
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "code_challenge": challenge,
        "code_challenge_method": "S256",
        "state": state,
        "scope": SCOPES,
    }
    return f"{AUTHORIZE_URL}?{urlencode(params)}"


async def start_authorization(session: Session, user_id: int) -> str:
    redirect_uri = settings.swiggy_oauth_redirect_uri
    credential = get_credential(session, user_id)

    client_id = settings.swiggy_oauth_client_id or credential.client_id
    if not client_id:
        client_id = await register_client(redirect_uri)
        credential.client_id = client_id
        session.add(credential)
        session.commit()

    verifier, challenge = generate_pkce_pair()
    state = secrets.token_urlsafe(24)
    _prune_states()
    _pending_states[state] = {
        "verifier": verifier,
        "redirect_uri": redirect_uri,
        "user_id": user_id,
        "created_at": time.time(),
    }
    return build_authorize_url(client_id, redirect_uri, challenge, state)


async def get_valid_access_token(session: Session, user_id: int) -> str | None:
    """Return this user's usable access token, refreshing it if needed."""
    credential = session.get(SwiggyCredential, user_id)
    if credential is None or not credential.access_token:
        return None

    if (
        credential.expires_at is not None
        and as_utc(credential.expires_at) - datetime.now(timezone.utc)
        <= timedelta(seconds=60)
    ):
        if not credential.refresh_token:
            return None
        try:
            payload = await refresh_access_token(credential.refresh_token)
        except HTTPException:
            return None
        credential = store_tokens(session, user_id, payload)

    return credential.access_token
