import uuid

from tests.conftest import (  # noqa: F401 - registered_user is a fixture
    registered_user,
)


def _headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _new_user(client) -> dict:
    username = f"squad_{uuid.uuid4().hex[:8]}"
    return client.post(
        "/auth/register", json={"username": username, "password": "secret123"}
    ).json()


def test_squad_lifecycle(client, registered_user):
    headers = _headers(registered_user["access_token"])

    created = client.post(
        "/squads",
        json={"restaurant_id": "chai-point", "batch_slot": "dinner-batch"},
        headers=headers,
    )
    assert created.status_code == 201, created.text
    squad = created.json()
    code = squad["code"]
    assert len(code) == 6
    assert squad["members"][0]["is_host"] is True
    assert squad["bill"]["delivery_fee"] == 40

    menu = client.get("/restaurants/chai-point/menu").json()["items"]
    item = menu[0]
    added = client.post(
        f"/squads/{code}/items",
        json={"menu_item_id": item["id"]},
        headers=headers,
    )
    assert added.status_code == 200
    data = added.json()
    assert data["bill"]["items_total"] == item["price"]
    squad_item_id = data["members"][0]["items"][0]["id"]

    bumped = client.patch(
        f"/squads/{code}/items/{squad_item_id}",
        json={"delta": 1},
        headers=headers,
    )
    assert bumped.json()["bill"]["total_items_count"] == 2

    filled = client.post(f"/squads/{code}/fill", headers=headers)
    assert filled.status_code == 200
    assert len(filled.json()["members"]) == 6
    assert filled.json()["bill"]["delivery_fee"] == 0

    active = client.get("/squads/active", headers=headers)
    assert active.json()["code"] == code

    left = client.post(f"/squads/{code}/leave", headers=headers)
    assert left.status_code == 204
    assert client.get("/squads/active", headers=headers).status_code == 404


def test_join_flow_and_permissions(client):
    host = _new_user(client)
    host_headers = _headers(host["access_token"])
    code = client.post(
        "/squads", json={"restaurant_id": "biryani-blues"}, headers=host_headers
    ).json()["code"]

    friend = _new_user(client)
    friend_headers = _headers(friend["access_token"])

    # Non-members cannot mutate the squad.
    menu = client.get("/restaurants/biryani-blues/menu").json()["items"]
    forbidden = client.post(
        f"/squads/{code}/items",
        json={"menu_item_id": menu[0]["id"]},
        headers=friend_headers,
    )
    assert forbidden.status_code == 403

    joined = client.post(
        f"/squads/{code}/join",
        json={"display_name": "Friend"},
        headers=friend_headers,
    )
    assert joined.status_code == 200
    assert len(joined.json()["members"]) == 2

    # Joining again is idempotent.
    again = client.post(
        f"/squads/{code}/join",
        json={"display_name": "Friend"},
        headers=friend_headers,
    )
    assert len(again.json()["members"]) == 2

    # Now the friend can add items.
    ok = client.post(
        f"/squads/{code}/items",
        json={"menu_item_id": menu[0]["id"]},
        headers=friend_headers,
    )
    assert ok.status_code == 200

    # Unknown squad code.
    missing = client.post(
        "/squads/ZZZZZZ/join", json={"display_name": "X"}, headers=friend_headers
    )
    assert missing.status_code == 404


def test_squad_endpoints_require_auth(client):
    assert client.get("/squads/active").status_code == 401
    assert client.post("/squads", json={"restaurant_id": "chai-point"}).status_code == 401


def test_create_squad_unknown_restaurant(client, registered_user):
    response = client.post(
        "/squads",
        json={"restaurant_id": "nope"},
        headers=_headers(registered_user["access_token"]),
    )
    assert response.status_code == 404


def test_basket_add_and_restaurant_switch(client, registered_user):
    headers = _headers(registered_user["access_token"])
    squad = client.post(
        "/squads", json={"restaurant_id": "chai-point"}, headers=headers
    ).json()
    code = squad["code"]
    menu = client.get("/restaurants/chai-point/menu").json()["items"]

    added = client.post(
        f"/squads/{code}/basket",
        json={
            "items": [
                {"menu_item_id": menu[0]["id"]},
                {"menu_item_id": menu[1]["id"], "qty": 2},
            ]
        },
        headers=headers,
    )
    assert added.status_code == 200, added.text
    assert added.json()["bill"]["total_items_count"] == 3

    switched = client.patch(
        f"/squads/{code}", json={"restaurant_id": "south-spice"}, headers=headers
    )
    assert switched.status_code == 200
    assert switched.json()["restaurant_id"] == "south-spice"
    assert switched.json()["bill"]["total_items_count"] == 0  # items cleared

    bad_basket = client.post(
        f"/squads/{code}/basket",
        json={"items": [{"menu_item_id": menu[0]["id"]}]},  # chai-point item
        headers=headers,
    )
    assert bad_basket.status_code == 404
