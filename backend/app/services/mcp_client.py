import asyncio
import json
import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Any, Callable, Coroutine

from mcp import ClientSession
from mcp.client.streamable_http import create_mcp_http_client, streamable_http_client

from ..config import settings

logger = logging.getLogger(__name__)


def _leaf_error(exc: BaseException) -> BaseException:
    while isinstance(exc, BaseExceptionGroup) and exc.exceptions:
        exc = exc.exceptions[0]
    return exc


class MCPCatalogClient:
    """Thin Swiggy MCP client.

    Connects to the Swiggy MCP endpoint over Streamable HTTP, discovers the
    available tools and exposes a generic call_tool helper. Tool names are
    discovered at runtime, never hardcoded.
    """

    def __init__(self, url: str | None = None):
        self.url = url or settings.swiggy_mcp_food_url
        self.tools: list[dict[str, Any]] = []
        self.tool_names: list[str] = []
        self.connected = False
        self.last_error: str | None = None
        self.last_checked_at: datetime | None = None

    def _headers(self, access_token: str | None = None) -> dict[str, str] | None:
        token = access_token or settings.swiggy_mcp_token
        if token:
            return {"Authorization": f"Bearer {token}"}
        return None

    async def _run_with_session(
        self,
        action: Callable[[ClientSession], Coroutine[Any, Any, Any]],
        access_token: str | None = None,
    ):
        async with self.session(access_token) as session:
            return await action(session)

    @asynccontextmanager
    async def session(self, access_token: str | None = None):
        """Open one MCP session; reuse it for multiple tool calls."""
        headers = self._headers(access_token)
        http_client = create_mcp_http_client(headers=headers) if headers else None
        try:
            async with streamable_http_client(
                self.url, http_client=http_client
            ) as (read_stream, write_stream):
                async with ClientSession(
                    read_stream,
                    write_stream,
                    read_timeout_seconds=settings.swiggy_mcp_timeout_seconds,
                ) as session:
                    await session.initialize()
                    yield session
        finally:
            if http_client is not None:
                await http_client.aclose()

    async def discover_tools(self, access_token: str | None = None) -> list[str]:
        async def action(session: ClientSession):
            result = await session.list_tools()
            return [
                {
                    "name": tool.name,
                    "description": tool.description or "",
                    "input_schema": getattr(tool, "input_schema", None) or {},
                    "output_schema": getattr(tool, "output_schema", None) or {},
                }
                for tool in result.tools
            ]

        try:
            self.tools = await asyncio.wait_for(
                self._run_with_session(action, access_token),
                timeout=settings.swiggy_mcp_timeout_seconds,
            )
            self.tool_names = [tool["name"] for tool in self.tools]
            self.connected = True
            self.last_error = None
            logger.info("Swiggy MCP connected. Tools: %s", self.tool_names)
        except Exception as exc:  # noqa: BLE001 - never crash startup
            self.connected = False
            self.tools = []
            self.tool_names = []
            leaf = _leaf_error(exc)
            self.last_error = f"{type(leaf).__name__}: {leaf}"
            if "error response" in str(leaf).lower():
                self.last_error += (
                    " (check Swiggy OAuth connection, or retry later if rate-limited)"
                )
            logger.warning(
                "Swiggy MCP discovery failed (%s). Falling back to demo catalog.",
                self.last_error,
            )
        finally:
            self.last_checked_at = datetime.now(timezone.utc)
        return self.tool_names

    def find_tool(self, *keywords: str) -> str | None:
        """Return the first discovered tool whose name contains all keywords."""
        for name in self.tool_names:
            lowered = name.lower()
            if all(keyword in lowered for keyword in keywords):
                return name
        return None

    async def call_tool(
        self,
        name: str,
        arguments: dict[str, Any],
        session: ClientSession | None = None,
        access_token: str | None = None,
    ):
        if session is not None:
            return await session.call_tool(name, arguments)

        async def action(active_session: ClientSession):
            return await active_session.call_tool(name, arguments)

        return await asyncio.wait_for(
            self._run_with_session(action, access_token),
            timeout=settings.swiggy_mcp_timeout_seconds,
        )

    @staticmethod
    def extract_json(result) -> Any:
        """Pull JSON out of an MCP CallToolResult (text blocks or structured)."""
        for block in getattr(result, "content", None) or []:
            text = getattr(block, "text", None)
            if not text:
                continue
            try:
                return json.loads(text)
            except json.JSONDecodeError:
                continue
        structured = getattr(result, "structured_content", None)
        if structured is None:
            structured = getattr(result, "structuredContent", None)
        return structured

    def status(self) -> dict[str, Any]:
        return {
            "connected": self.connected,
            "url": self.url,
            "tools": list(self.tool_names),
            "last_error": self.last_error,
            "last_checked_at": self.last_checked_at,
        }


mcp_client = MCPCatalogClient()
