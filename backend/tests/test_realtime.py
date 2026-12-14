def test_websocket_receives_squad_updates(client, registered_user):
    headers = {"Authorization": f"Bearer {registered_user['access_token']}"}
    squad = client.post(
        "/squads", json={"restaurant_id": "chai-point"}, headers=headers
    ).json()
    menu = client.get("/restaurants/chai-point/menu").json()["items"]

    with client.websocket_connect(
        f"/squads/{squad['code']}/ws?token={registered_user['access_token']}"
    ) as websocket:
        response = client.post(
            f"/squads/{squad['code']}/items",
            json={"menu_item_id": menu[0]["id"]},
            headers=headers,
        )
        assert response.status_code == 200
        message = websocket.receive_json()
        assert message["type"] == "SQUAD_UPDATED"
