from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel import Session, select

from ..auth import get_current_user
from ..database import get_session
from ..models import MenuItem, Restaurant, User
from ..schemas import (
    CatalogResponse,
    McpStatus,
    MenuItemRead,
    MenuResponse,
    RestaurantRead,
)
from ..services.catalog import catalog_source, visible_restaurants
from ..services.catalog_sync import sync_catalog
from ..services.mcp_client import mcp_client
from ..services.swiggy_oauth import get_valid_access_token

router = APIRouter(tags=["catalog"])


def _menu_items(session: Session, restaurant_id: str) -> list[MenuItem]:
    return list(
        session.exec(
            select(MenuItem).where(MenuItem.restaurant_id == restaurant_id)
        )
    )


def _to_restaurant_read(session: Session, rest: Restaurant) -> RestaurantRead:
    items = _menu_items(session, rest.id)
    return RestaurantRead(
        id=rest.id,
        name=rest.name,
        cuisine=rest.cuisine,
        category=rest.category,
        rating=rest.rating,
        delivery_time=rest.delivery_time,
        distance=rest.distance,
        badge=rest.badge,
        items=[MenuItemRead.model_validate(i, from_attributes=True) for i in items],
    )


def _to_restaurant_read(session: Session, rest: Restaurant) -> RestaurantRead:
    items = _menu_items(session, rest.id)
    return RestaurantRead(
        id=rest.id,
        name=rest.name,
        cuisine=rest.cuisine,
        category=rest.category,
        rating=rest.rating,
        delivery_time=rest.delivery_time,
        distance=rest.distance,
        badge=rest.badge,
        items=[MenuItemRead.model_validate(i, from_attributes=True) for i in items],
    )


@router.get("/restaurants", response_model=CatalogResponse)
def list_restaurants(
    campus: str = Query(default=""),
    session: Session = Depends(get_session),
):
    del campus  # MCP-backed filtering arrives once Swiggy tool names are mapped
    restaurants, is_mcp = visible_restaurants(session)
    is_live, source, label = catalog_source(is_mcp)
    return CatalogResponse(
        is_live_mcp=is_live,
        source=source,
        label=label,
        restaurants=[_to_restaurant_read(session, r) for r in restaurants],
    )


@router.get("/restaurants/{restaurant_id}/menu", response_model=MenuResponse)
def get_menu(restaurant_id: str, session: Session = Depends(get_session)):
    visible, is_mcp = visible_restaurants(session)
    rest = next((r for r in visible if r.id == restaurant_id), None)
    if rest is None:
        raise HTTPException(status_code=404, detail="Restaurant not found")
    is_live, source, label = catalog_source(is_mcp)
    restaurant = _to_restaurant_read(session, rest)
    return MenuResponse(
        is_live_mcp=is_live,
        source=source,
        label=label,
        restaurant=restaurant,
        items=restaurant.items,
    )


@router.get("/mcp/status", response_model=McpStatus)
def mcp_status():
    return McpStatus(**mcp_client.status())


@router.post("/catalog/sync")
async def sync_catalog_endpoint(
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    access_token = await get_valid_access_token(session, user.id)
    if not access_token:
        raise HTTPException(
            status_code=400, detail="Connect your Swiggy account first"
        )
    if not mcp_client.tool_names:
        await mcp_client.discover_tools(access_token)
    return await sync_catalog(session, access_token)
