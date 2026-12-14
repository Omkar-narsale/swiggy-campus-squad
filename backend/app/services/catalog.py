from sqlmodel import Session, select

from ..models import Restaurant
from .mcp_client import mcp_client


def visible_restaurants(session: Session) -> tuple[list[Restaurant], bool]:
    """MCP-sourced restaurants win; the demo catalog is only a fallback."""
    live = list(
        session.exec(select(Restaurant).where(Restaurant.is_live_mcp == True))  # noqa: E712
    )
    if live:
        return live, True
    demo = list(
        session.exec(select(Restaurant).where(Restaurant.is_live_mcp == False))  # noqa: E712
    )
    return demo, False


def catalog_source(is_mcp_data: bool) -> tuple[bool, str, str]:
    if is_mcp_data and mcp_client.connected:
        return True, "swiggy-mcp", "Live Swiggy MCP Catalog"
    if is_mcp_data:
        return True, "swiggy-mcp-cache", "Swiggy MCP Catalog (Cached)"
    return False, "demo-local", "Demo Restaurant Catalog (Local Fallback)"
