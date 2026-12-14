import uuid


def _headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _new_user(client) -> dict:
    username = f"exch_{uuid.uuid4().hex[:8]}"
    return client.post(
        "/auth/register", json={"username": username, "password": "secret123"}
    ).json()


def test_seeded_offers_are_listed(client):
    offers = client.get("/offers").json()
    assert len(offers) >= 3
    seed = next(o for o in offers if o["id"] == "offer-biryani-batch")
    assert seed["is_demo_seed"] is True
    assert seed["restaurant_name"] == "Biryani Blues"


def test_create_offer_validates(client, registered_user):
    headers = _headers(registered_user["access_token"])
    payload = {
        "restaurant_id": "chai-point",
        "title": "₹10 Off Test Offer",
        "discount_amount": 10,
        "min_order": 100,
        "duration_minutes": 60,
    }
    assert client.post("/offers", json=payload).status_code == 401

    created = client.post("/offers", json=payload, headers=headers)
    assert created.status_code == 201, created.text
    assert created.json()["restaurant_name"] == "Chai Point"
    assert created.json()["expired"] is False

    bad = client.post(
        "/offers", json={**payload, "restaurant_id": "nope"}, headers=headers
    )
    assert bad.status_code == 404


def test_redeem_offer_attaches_to_squad(client):
    user = _new_user(client)
    headers = _headers(user["access_token"])

    redeemed = client.post("/offers/offer-biryani-batch/redeem", headers=headers)
    assert redeemed.status_code == 200, redeemed.text
    squad = redeemed.json()
    assert squad["applied_offer_id"] == "offer-biryani-batch"
    assert squad["restaurant_id"] == "biryani-blues"

    active = client.get("/squads/active", headers=headers)
    assert active.json()["code"] == squad["code"]


def test_demand_signals_and_aggregates(client, registered_user):
    headers = _headers(registered_user["access_token"])
    before = client.get("/demand/aggregates").json()

    created = client.post(
        "/demand-signals",
        json={
            "category": "Burgers & Fries",
            "slot_id": "lunch-batch",
            "student_count": 7,
            "note": "Post-class burger run",
        },
        headers=headers,
    )
    assert created.status_code == 201, created.text
    assert created.json()["is_demo_seed"] is False

    after = client.get("/demand/aggregates").json()
    assert after["total_signals"] == before["total_signals"] + 1
    assert (
        after["total_interested_students"]
        == before["total_interested_students"] + 7
    )
    burgers = next(
        c for c in after["by_category"] if c["category"] == "Burgers & Fries"
    )
    assert burgers["students"] >= 7

    invalid = client.post(
        "/demand-signals",
        json={"category": "Pizza", "slot_id": "lunch-batch"},
        headers=headers,
    )
    assert invalid.status_code == 400

    assert (
        client.post(
            "/demand-signals", json={"category": "South Indian"}
        ).status_code
        == 401
    )


def test_pickup_points(client, registered_user):
    headers = _headers(registered_user["access_token"])
    points = client.get("/pickup-points?campus_id=iitb").json()
    assert len(points) >= 3
    assert all(p["campus_id"] == "iitb" for p in points)

    assert (
        client.post("/pickup-points", json={"name": "No auth"}).status_code == 401
    )

    created = client.post(
        "/pickup-points",
        json={
            "campus_id": "iitb",
            "name": "Hostel 8 Quad",
            "instructions": "Meet at the quad lamp post.",
        },
        headers=headers,
    )
    assert created.status_code == 201
    assert created.json()["is_custom"] is True

    listed = client.get("/pickup-points?campus_id=iitb").json()
    assert any(p["id"] == created.json()["id"] for p in listed)

    bad_campus = client.post(
        "/pickup-points",
        json={"campus_id": "nope", "name": "Nowhere"},
        headers=headers,
    )
    assert bad_campus.status_code == 404


def test_analytics_reflects_orders(client, registered_user):
    headers = _headers(registered_user["access_token"])
    squad = client.post(
        "/squads", json={"restaurant_id": "chai-point"}, headers=headers
    ).json()
    menu = client.get("/restaurants/chai-point/menu").json()["items"]
    client.post(
        f"/squads/{squad['code']}/items",
        json={"menu_item_id": menu[0]["id"]},
        headers=headers,
    )
    placed = client.post(f"/squads/{squad['code']}/order", headers=headers)
    assert placed.status_code == 201
    order = placed.json()
    verified = client.post(
        f"/orders/{order['id']}/otp",
        json={"otp": order["demo_otp"]},
        headers=headers,
    )
    assert verified.status_code == 200

    data = client.get("/analytics").json()
    assert data["group_orders_created"] >= 1
    assert data["avg_group_size"] >= 1
    assert data["avg_basket_value"] >= 1
    assert data["otp_attempts_total"] >= 1
