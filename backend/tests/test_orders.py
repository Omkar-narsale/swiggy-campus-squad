import uuid


def _headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _new_user(client) -> dict:
    username = f"order_{uuid.uuid4().hex[:8]}"
    return client.post(
        "/auth/register", json={"username": username, "password": "secret123"}
    ).json()


def _squad_with_items(client, user, restaurant="chai-point", item_count=1):
    headers = _headers(user["access_token"])
    squad = client.post(
        "/squads", json={"restaurant_id": restaurant}, headers=headers
    ).json()
    menu = client.get(f"/restaurants/{restaurant}/menu").json()["items"]
    for item in menu[:item_count]:
        client.post(
            f"/squads/{squad['code']}/items",
            json={"menu_item_id": item["id"]},
            headers=headers,
        )
    return squad["code"], headers


def _place_order(client, user, restaurant="chai-point"):
    code, headers = _squad_with_items(client, user, restaurant)
    response = client.post(f"/squads/{code}/order", headers=headers)
    assert response.status_code == 201, response.text
    return response.json(), headers


def test_place_order_creates_pickup_and_clears_squad(client, registered_user):
    order, headers = _place_order(client, registered_user)

    assert order["code"].startswith(f"ORD-{order['squad_code']}")
    assert order["status"] == "ready"
    assert order["demo_otp"]  # demo mode exposes the OTP
    assert order["bill"]["total_items_count"] == 1
    assert order["members"][0]["is_paid"] is True  # host is pre-paid

    # The squad is closed after ordering.
    assert client.get("/squads/active", headers=headers).status_code == 404

    current = client.get("/orders/current", headers=headers)
    assert current.status_code == 200
    assert current.json()["id"] == order["id"]


def test_wrong_otp_rejected_then_correct_otp_collects(client, registered_user):
    order, headers = _place_order(client, registered_user)
    order_id = order["id"]
    wrong = "9999" if order["demo_otp"] != "9999" else "1111"

    rejected = client.post(
        f"/orders/{order_id}/otp", json={"otp": wrong}, headers=headers
    )
    assert rejected.status_code == 400

    still_ready = client.get(f"/orders/{order_id}", headers=headers).json()
    assert still_ready["status"] == "ready"

    before = client.get("/auth/me", headers=headers).json()["loyalty_points"]
    accepted = client.post(
        f"/orders/{order_id}/otp",
        json={"otp": order["demo_otp"]},
        headers=headers,
    )
    assert accepted.status_code == 200
    payload = accepted.json()
    assert payload["order"]["status"] == "collected"
    assert payload["earned_points"] > 0

    after = client.get("/auth/me", headers=headers).json()["loyalty_points"]
    assert after == before + payload["earned_points"]


def test_otp_attempt_limit(client, registered_user):
    order, headers = _place_order(client, registered_user)
    wrong = "9999" if order["demo_otp"] != "9999" else "1111"

    for _ in range(5):
        response = client.post(
            f"/orders/{order['id']}/otp", json={"otp": wrong}, headers=headers
        )
        assert response.status_code == 400

    blocked = client.post(
        f"/orders/{order['id']}/otp", json={"otp": wrong}, headers=headers
    )
    assert blocked.status_code == 429


def test_paid_toggle_and_pickup_point_update(client, registered_user):
    order, headers = _place_order(client, registered_user)
    member_id = order["members"][0]["id"]

    toggled = client.patch(
        f"/orders/{order['id']}/members/{member_id}/paid", headers=headers
    )
    assert toggled.status_code == 200
    assert toggled.json()["members"][0]["is_paid"] is False

    updated = client.patch(
        f"/orders/{order['id']}/pickup-point",
        json={"pickup_point": "Central Library Porch"},
        headers=headers,
    )
    assert updated.status_code == 200
    assert updated.json()["pickup_point"] == "Central Library Porch"

    missing = client.patch(
        f"/orders/{order['id']}/pickup-point",
        json={"pickup_point": "Nowhere Gate"},
        headers=headers,
    )
    assert missing.status_code == 404


def test_other_user_cannot_access_order(client, registered_user):
    order, _ = _place_order(client, registered_user)
    outsider = _headers(_new_user(client)["access_token"])

    assert client.get(f"/orders/{order['id']}", headers=outsider).status_code == 403
    assert (
        client.post(
            f"/orders/{order['id']}/otp", json={"otp": "1234"}, headers=outsider
        ).status_code
        == 403
    )


def test_cannot_place_empty_order(client, registered_user):
    headers = _headers(registered_user["access_token"])
    squad = client.post(
        "/squads", json={"restaurant_id": "chai-point"}, headers=headers
    ).json()
    response = client.post(f"/squads/{squad['code']}/order", headers=headers)
    assert response.status_code == 400


def test_orders_require_auth(client):
    assert client.get("/orders/current").status_code == 401
