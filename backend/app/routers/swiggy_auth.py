from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import RedirectResponse
from sqlmodel import Session

from ..auth import get_current_user
from ..config import settings
from ..database import get_session
from ..models import SwiggyCredential, User
from ..services.mcp_client import mcp_client
from ..services.swiggy_oauth import (
    exchange_code,
    get_credential,
    refresh_access_token,
    revoke_session,
    start_authorization,
    store_tokens,
    take_state,
)

router = APIRouter(prefix="/swiggy/auth", tags=["swiggy-auth"])


@router.post("/start")
async def start(
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    return {"authorize_url": await start_authorization(session, user.id)}


@router.get("/status")
def status(
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    credential = session.get(SwiggyCredential, user.id)
    return {
        "client_id": settings.swiggy_oauth_client_id
        or (credential.client_id if credential else None),
        "connected": bool(credential and credential.access_token),
        "mcp_connected": mcp_client.connected,
        "scope": credential.scope if credential else "",
        "expires_at": credential.expires_at if credential else None,
        "redirect_uri": settings.swiggy_oauth_redirect_uri,
    }


@router.get("/callback")
async def callback(
    code: str = Query(...),
    state: str = Query(...),
    session: Session = Depends(get_session),
):
    pending = take_state(state)
    if pending is None:
        raise HTTPException(
            status_code=400, detail="Invalid or expired OAuth state. Try connecting again."
        )

    try:
        tokens = await exchange_code(code, pending["verifier"], pending["redirect_uri"])
        store_tokens(session, pending["user_id"], tokens)
    except HTTPException:
        return RedirectResponse(
            f"{settings.frontend_base_url}/?swiggy=error", status_code=303
        )

    # The frontend triggers the catalog sync so the browser is not blocked here.
    return RedirectResponse(
        f"{settings.frontend_base_url}/?swiggy=connected", status_code=303
    )


@router.post("/refresh")
async def refresh(
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    credential = get_credential(session, user.id)
    if not credential.refresh_token:
        raise HTTPException(status_code=400, detail="No Swiggy refresh token stored")
    payload = await refresh_access_token(credential.refresh_token)
    updated = store_tokens(session, user.id, payload)
    return {"ok": True, "expires_at": updated.expires_at}


@router.post("/logout")
async def logout(
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    credential = session.get(SwiggyCredential, user.id)
    if credential and credential.access_token:
        try:
            await revoke_session(credential.access_token)
        except Exception:  # noqa: BLE001 - best effort revocation
            pass
        credential.access_token = None
        credential.refresh_token = None
        credential.expires_at = None
        session.add(credential)
        session.commit()
    return {"ok": True}
