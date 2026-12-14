"""Inspect the live Swiggy MCP tools (requires a stored OAuth token).

Usage:
    .venv\\Scripts\\python scripts\\inspect_swiggy.py                 # list tools + schemas
    .venv\\Scripts\\python scripts\\inspect_swiggy.py get_addresses '{}'
"""

import asyncio
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

from sqlmodel import Session, select  # noqa: E402

from app.database import engine  # noqa: E402
from app.models import SwiggyCredential  # noqa: E402
from app.services.mcp_client import mcp_client  # noqa: E402


async def main() -> None:
    with Session(engine) as session:
        credential = session.exec(select(SwiggyCredential)).first()
        token = credential.access_token if credential else None

    tools = await mcp_client.discover_tools(token)
    if not tools:
        print("No tools discovered:", mcp_client.last_error)
        return

    for tool in mcp_client.tools:
        print(f"\n## {tool['name']}")
        if tool.get("description"):
            print(tool["description"][:200])
        print(json.dumps(tool.get("input_schema"), indent=2)[:1200])

    if len(sys.argv) > 1:
        name = sys.argv[1]
        arguments = json.loads(sys.argv[2]) if len(sys.argv) > 2 else {}
        print(f"\n>>> calling {name}({arguments})")
        result = await mcp_client.call_tool(
            name, arguments, access_token=token
        )
        payload = mcp_client.extract_json(result)
        if payload is None:
            raw = result.model_dump() if hasattr(result, "model_dump") else result
            print("RAW RESULT:", json.dumps(raw, indent=2, default=str)[:6000])
        else:
            print(json.dumps(payload, indent=2)[:6000])


if __name__ == "__main__":
    asyncio.run(main())
