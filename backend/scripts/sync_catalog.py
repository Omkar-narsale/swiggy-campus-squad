"""Sync the restaurant catalog from Swiggy MCP (requires a stored OAuth token).

Usage:
    .venv\\Scripts\\python scripts\\sync_catalog.py
"""

import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

from sqlmodel import Session, select  # noqa: E402

from app.database import engine  # noqa: E402
from app.models import SwiggyCredential  # noqa: E402
from app.services.catalog_sync import sync_catalog  # noqa: E402
from app.services.mcp_client import mcp_client  # noqa: E402


async def main() -> None:
    with Session(engine) as session:
        credential = session.exec(select(SwiggyCredential)).first()
        token = credential.access_token if credential else None

    if not token:
        print("No Swiggy token stored. Connect your account in the app first.")
        return

    if not await mcp_client.discover_tools(token):
        print("MCP discovery failed:", mcp_client.last_error)
        return

    with Session(engine) as session:
        result = await sync_catalog(session, token)
    print(result)


if __name__ == "__main__":
    asyncio.run(main())
