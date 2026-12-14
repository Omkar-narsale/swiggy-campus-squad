"""Diagnostic: connect to the Swiggy MCP endpoint and list its tools.

Usage:
    .venv\\Scripts\\python scripts\\check_mcp.py [url]
"""

import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.config import settings  # noqa: E402
from mcp import ClientSession  # noqa: E402
from mcp.client.streamable_http import streamable_http_client  # noqa: E402


def print_exception_tree(exc: BaseException, depth: int = 0) -> None:
    pad = "  " * depth
    print(f"{pad}{type(exc).__name__}: {exc}")
    if isinstance(exc, BaseExceptionGroup):
        for sub in exc.exceptions:
            print_exception_tree(sub, depth + 1)


async def main(url: str) -> None:
    async with streamable_http_client(url) as (read_stream, write_stream):
        async with ClientSession(read_stream, write_stream) as session:
            print("initialize:", await session.initialize())
            result = await session.list_tools()
            print("\nTools:")
            for tool in result.tools:
                print(f"  - {tool.name}: {tool.description or ''}")


if __name__ == "__main__":
    target = sys.argv[1] if len(sys.argv) > 1 else settings.swiggy_mcp_food_url
    print(f"Connecting to {target} ...\n")
    try:
        asyncio.run(main(target))
    except BaseException as exc:  # noqa: BLE001
        print("\nConnection failed. Exception tree:")
        print_exception_tree(exc)
        raise SystemExit(1)
