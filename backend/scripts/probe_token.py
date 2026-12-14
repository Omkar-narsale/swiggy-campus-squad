"""Probe the Swiggy MCP endpoint with the stored OAuth token.

Usage:
    .venv\\Scripts\\python scripts\\probe_token.py
"""

import asyncio
import sys
from pathlib import Path

import httpx
from sqlmodel import Session, select

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.config import settings  # noqa: E402
from app.database import engine  # noqa: E402
from app.models import SwiggyCredential  # noqa: E402


async def main() -> None:
    with Session(engine) as session:
        credential = session.exec(select(SwiggyCredential)).first()
    token = (credential.access_token if credential else None) or settings.swiggy_mcp_token
    if not token:
        print("No token stored.")
        return

    body = {
        "jsonrpc": "2.0",
        "id": 1,
        "method": "initialize",
        "params": {
            "protocolVersion": "2025-06-18",
            "capabilities": {},
            "clientInfo": {"name": "probe", "version": "1.0"},
        },
    }
    headers = {
        "Authorization": f"Bearer {token}",
        "Accept": "application/json, text/event-stream",
        "Content-Type": "application/json",
    }
    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.post(settings.swiggy_mcp_food_url, headers=headers, json=body)
    print("status:", response.status_code)
    print("www-authenticate:", response.headers.get("www-authenticate"))
    print("body:", response.text[:600])


if __name__ == "__main__":
    asyncio.run(main())
