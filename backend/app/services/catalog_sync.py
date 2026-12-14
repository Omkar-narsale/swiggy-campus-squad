"""Map live Swiggy MCP tool output into the local catalog.

Real tool contract (discovered at runtime, verified against the live server):

- get_addresses()                         -> {addresses: [{id, addressLine, ...}]}
- search_restaurants(query, addressId?)    -> {restaurants: [{id, name, cuisines, ...}]}
- get_restaurant_menu(restaurantId, addressId)
                                          -> {restaurant: {...}, categories: [{items: [...]}]}

Tool names are discovered by keyword, never hardcoded, and payloads are
normalized by shape so Swiggy field changes cannot crash the sync.
"""

import logging
import re
from datetime import datetime, timezone
from typing import Any

from sqlmodel import Session, select

from ..config import settings
from ..models import MenuItem, Restaurant
from .mcp_client import mcp_client

logger = logging.getLogger(__name__)

# Food queries used to populate a varied campus catalog.
SYNC_QUERIES = ["biryani", "burger", "south indian", "chai"]
MAX_RESTAURANTS = 8

_KNOWN_LIST_KEYS = (
    "restaurants",
    "data",
    "results",
    "items",
    "outlets",
    "menu",
    "menus",
    "dishes",
    "categories",
)


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", str(text).lower()).strip("-") or "item"


def find_dict_list(payload: Any, required_keys: tuple[str, ...]) -> list[dict]:
    """Recursively find the first list of dicts containing all required keys."""
    if isinstance(payload, list):
        dicts = [entry for entry in payload if isinstance(entry, dict)]
        if dicts and all(key in dicts[0] for key in required_keys):
            return dicts
        for entry in payload:
            found = find_dict_list(entry, required_keys)
            if found:
                return found
        return []
    if isinstance(payload, dict):
        for key in _KNOWN_LIST_KEYS:
            if key in payload:
                found = find_dict_list(payload[key], required_keys)
                if found:
                    return found
        for value in payload.values():
            found = find_dict_list(value, required_keys)
            if found:
                return found
    return []


def _first(raw: dict, *keys: str) -> Any:
    for key in keys:
        if raw.get(key) not in (None, "", []):
            return raw[key]
    return None


def _as_float(value: Any) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return 0.0


def extract_restaurants(payload: Any) -> list[dict]:
    if isinstance(payload, dict) and isinstance(payload.get("restaurants"), list):
        return [r for r in payload["restaurants"] if isinstance(r, dict) and r.get("name")]
    return find_dict_list(payload, ("name",))


def extract_menu_items(payload: Any) -> list[dict]:
    if isinstance(payload, dict) and isinstance(payload.get("categories"), list):
        items: list[dict] = []
        for category in payload["categories"]:
            if isinstance(category, dict):
                items.extend(
                    item for item in category.get("items") or [] if isinstance(item, dict)
                )
        if items:
            return items
    return find_dict_list(payload, ("name",))


def extract_address_id(payload: Any) -> str | None:
    if not isinstance(payload, dict):
        return None
    addresses = payload.get("addresses")
    if isinstance(addresses, list) and addresses and isinstance(addresses[0], dict):
        if addresses[0].get("id"):
            return addresses[0]["id"]
    resolution = payload.get("resolution")
    if isinstance(resolution, dict) and resolution.get("defaultAddressId"):
        return resolution["defaultAddressId"]
    return None


def normalize_restaurant(raw: dict) -> dict | None:
    name = str(_first(raw, "name", "restaurantName", "title", "outletName") or "").strip()
    if not name:
        return None

    cuisines = _first(raw, "cuisines", "cuisine")
    if isinstance(cuisines, list):
        cuisine = ", ".join(str(c) for c in cuisines)
    else:
        cuisine = str(cuisines or "")

    external_id = _first(raw, "id", "restaurantId", "outletId", "resId")
    category = _first(raw, "category", "primaryCategory") or (
        str(cuisines[0]) if isinstance(cuisines, list) and cuisines else cuisine
    )

    delivery_time = _first(raw, "deliveryTimeRange", "slaString", "deliveryTime", "eta")
    if isinstance(delivery_time, (int, float)):
        delivery_time = f"{delivery_time} mins"

    distance = _first(raw, "distanceKm", "distance")
    if isinstance(distance, (int, float)):
        distance = f"{distance} km"

    return {
        "external_id": str(external_id or slugify(name)),
        "name": name,
        "cuisine": cuisine,
        "category": str(category or "Campus Food"),
        "rating": _as_float(_first(raw, "avgRating", "rating", "aggregateRating")),
        "delivery_time": str(delivery_time or ""),
        "distance": str(distance or ""),
        "badge": str(_first(raw, "availabilityStatus", "badge") or ""),
    }


def normalize_menu_item(raw: dict, restaurant_id: str) -> dict | None:
    name = str(_first(raw, "name", "itemName", "dishName", "title") or "").strip()
    price = _first(raw, "price", "finalPrice", "discountedPrice", "amount", "defaultPrice")
    if not name or price is None:
        return None

    is_veg_raw = _first(raw, "isVeg", "veg", "isVegetarian")
    if isinstance(is_veg_raw, str):
        is_veg = is_veg_raw.strip().lower() in ("veg", "true", "1", "yes")
    else:
        is_veg = bool(is_veg_raw) if is_veg_raw is not None else True

    return {
        "restaurant_id": restaurant_id,
        "name": name,
        "price": _as_float(price),
        "is_veg": is_veg,
        "description": str(_first(raw, "description", "desc", "itemDescription") or ""),
    }


def upsert_restaurant(session: Session, data: dict) -> Restaurant:
    existing = session.exec(
        select(Restaurant).where(Restaurant.external_id == data["external_id"])
    ).first()

    if existing is None:
        base_id = f"swiggy-{slugify(data['name'])}"
        restaurant_id = base_id
        suffix = 2
        while session.get(Restaurant, restaurant_id) is not None:
            restaurant_id = f"{base_id}-{suffix}"
            suffix += 1
        existing = Restaurant(id=restaurant_id, external_id=data["external_id"])

    existing.name = data["name"]
    existing.cuisine = data["cuisine"]
    existing.category = data["category"]
    existing.rating = data["rating"]
    existing.delivery_time = data["delivery_time"]
    existing.distance = data["distance"]
    existing.badge = data["badge"]
    existing.is_live_mcp = True
    existing.synced_at = datetime.now(timezone.utc)
    session.add(existing)
    return existing


def upsert_menu_items(session: Session, restaurant_id: str, raw_items: list[dict]) -> int:
    saved = 0
    for raw in raw_items:
        data = normalize_menu_item(raw, restaurant_id)
        if data is None:
            continue
        item_id = f"{restaurant_id}-{slugify(data['name'])}"
        existing = session.get(MenuItem, item_id)
        if existing is None:
            existing = MenuItem(id=item_id, **data)
        else:
            existing.name = data["name"]
            existing.price = data["price"]
            existing.is_veg = data["is_veg"]
            existing.description = data["description"]
        session.add(existing)
        saved += 1
    return saved


async def _get_address_id(mcp_session) -> str | None:
    address_tool = mcp_client.find_tool("address")
    if not address_tool:
        return None
    try:
        payload = mcp_client.extract_json(
            await mcp_client.call_tool(address_tool, {}, session=mcp_session)
        )
    except Exception as exc:  # noqa: BLE001
        logger.warning("Could not fetch Swiggy addresses: %s", exc)
        return None
    address_id = extract_address_id(payload)
    if address_id:
        logger.info("Using Swiggy address %s", address_id)
    return address_id


async def sync_catalog(session: Session, access_token: str | None = None) -> dict:
    """Pull restaurants + menus from Swiggy MCP into the local DB.

    Uses a single MCP session for every tool call to avoid tripping Swiggy's
    rate limits. The token belongs to the requesting user.
    """
    if not access_token and not settings.swiggy_mcp_token:
        return {
            "synced": False,
            "source": "demo-local",
            "restaurants": 0,
            "items": 0,
            "note": "No Swiggy connection for this user; demo catalog served.",
        }

    search_tool_name = (
        mcp_client.find_tool("search", "restaurant")
        or mcp_client.find_tool("restaurant")
    )
    if not search_tool_name:
        return {
            "synced": False,
            "source": "swiggy-mcp",
            "restaurants": 0,
            "items": 0,
            "note": f"No restaurant search tool among {mcp_client.tool_names}",
        }

    menu_tool_name = (
        mcp_client.find_tool("get", "menu") or mcp_client.find_tool("menu")
    )
    restaurant_count = 0
    item_count = 0

    try:
        async with mcp_client.session(access_token) as mcp_session:
            address_id = await _get_address_id(mcp_session)

            # Collect unique restaurants from several food queries.
            restaurants_by_external: dict[str, dict] = {}
            failures = 0
            for query in SYNC_QUERIES:
                if len(restaurants_by_external) >= MAX_RESTAURANTS:
                    break
                arguments: dict[str, Any] = {"query": query}
                if address_id:
                    arguments["addressId"] = address_id
                try:
                    payload = mcp_client.extract_json(
                        await mcp_client.call_tool(
                            search_tool_name, arguments, session=mcp_session
                        )
                    )
                except Exception as exc:  # noqa: BLE001
                    failures += 1
                    logger.warning("Swiggy search '%s' failed: %s", query, exc)
                    continue
                for raw in extract_restaurants(payload):
                    data = normalize_restaurant(raw)
                    if data and data["external_id"] not in restaurants_by_external:
                        restaurants_by_external[data["external_id"]] = data
                    if len(restaurants_by_external) >= MAX_RESTAURANTS:
                        break

            if not restaurants_by_external:
                return {
                    "synced": False,
                    "source": "swiggy-mcp",
                    "restaurants": 0,
                    "items": 0,
                    "note": "MCP search returned no recognizable restaurants."
                    + (f" ({failures} search calls failed)" if failures else ""),
                }

            for data in restaurants_by_external.values():
                restaurant = upsert_restaurant(session, data)
                restaurant_count += 1

                if menu_tool_name:
                    menu_arguments: dict[str, Any] = {
                        "restaurantId": data["external_id"]
                    }
                    if address_id:
                        menu_arguments["addressId"] = address_id
                    try:
                        menu_payload = mcp_client.extract_json(
                            await mcp_client.call_tool(
                                menu_tool_name, menu_arguments, session=mcp_session
                            )
                        )
                        item_count += upsert_menu_items(
                            session, restaurant.id, extract_menu_items(menu_payload)
                        )
                    except Exception as exc:  # noqa: BLE001
                        logger.warning("Menu sync failed for %s: %s", data["name"], exc)

                session.commit()
    except Exception as exc:  # noqa: BLE001 - MCP session/rate-limit failures
        return {
            "synced": restaurant_count > 0,
            "source": "swiggy-mcp",
            "restaurants": restaurant_count,
            "items": item_count,
            "note": f"MCP session failed: {exc}",
        }

    return {
        "synced": True,
        "source": "swiggy-mcp",
        "restaurants": restaurant_count,
        "items": item_count,
        "note": "Catalog refreshed from Swiggy MCP.",
    }
