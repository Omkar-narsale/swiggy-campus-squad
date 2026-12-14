import asyncio

from app.services.catalog_sync import (
    extract_address_id,
    extract_menu_items,
    extract_restaurants,
    find_dict_list,
    normalize_menu_item,
    normalize_restaurant,
    sync_catalog,
)


def test_find_dict_list_nested():
    payload = {"data": {"restaurants": [{"name": "A"}, {"name": "B"}]}}
    assert find_dict_list(payload, ("name",)) == [{"name": "A"}, {"name": "B"}]


def test_find_dict_list_ignores_unrelated_lists():
    payload = {"meta": [{"count": 2}], "items": [{"name": "Only"}]}
    assert find_dict_list(payload, ("name",)) == [{"name": "Only"}]


def test_normalize_restaurant():
    raw = {
        "restaurantId": 42,
        "restaurantName": "Campus Cafe",
        "cuisines": ["North Indian", "Snacks"],
        "avgRating": "4.3",
        "eta": "22 mins",
    }
    data = normalize_restaurant(raw)
    assert data is not None
    assert data["external_id"] == "42"
    assert data["name"] == "Campus Cafe"
    assert data["cuisine"] == "North Indian, Snacks"
    assert data["rating"] == 4.3


def test_normalize_restaurant_without_name():
    assert normalize_restaurant({"id": 1}) is None


def test_normalize_menu_item():
    raw = {"itemName": "Masala Dosa", "finalPrice": 99, "veg": "veg"}
    data = normalize_menu_item(raw, "rest-1")
    assert data is not None
    assert data["restaurant_id"] == "rest-1"
    assert data["price"] == 99
    assert data["is_veg"] is True


def test_normalize_menu_item_without_price():
    assert normalize_menu_item({"itemName": "Mystery"}, "rest-1") is None


def test_extract_restaurants_from_swiggy_payload():
    payload = {
        "restaurants": [
            {"id": "7134", "name": "Charcoal Eats", "cuisines": ["Biryani"]}
        ]
    }
    assert extract_restaurants(payload) == [
        {"id": "7134", "name": "Charcoal Eats", "cuisines": ["Biryani"]}
    ]


def test_extract_menu_items_from_categories():
    payload = {
        "restaurant": {"id": "7134"},
        "categories": [
            {"title": "Recommended", "items": [{"id": "1", "name": "Biryani", "price": 299}]},
            {"title": "Desserts", "items": [{"id": "2", "name": "Kheer", "price": 99}]},
        ],
    }
    assert [item["name"] for item in extract_menu_items(payload)] == [
        "Biryani",
        "Kheer",
    ]


def test_extract_address_id():
    payload = {
        "addresses": [{"id": "addr-1"}],
        "resolution": {"defaultAddressId": "addr-1"},
    }
    assert extract_address_id(payload) == "addr-1"
    assert extract_address_id({"addresses": []}) is None


def test_sync_without_mcp_falls_back():
    result = asyncio.run(sync_catalog(None))  # session unused when disconnected
    assert result["synced"] is False
    assert result["source"] == "demo-local"


def test_catalog_sync_endpoint(client, registered_user):
    assert client.post("/catalog/sync").status_code == 401
    headers = {"Authorization": f"Bearer {registered_user['access_token']}"}
    response = client.post("/catalog/sync", headers=headers)
    assert response.status_code == 400  # this user has no Swiggy connection
    assert "Connect your Swiggy account" in response.json()["detail"]
