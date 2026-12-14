def test_restaurants_are_seeded(client):
    response = client.get("/restaurants")
    assert response.status_code == 200
    data = response.json()
    assert data["is_live_mcp"] is False  # MCP disabled in tests
    assert data["source"] == "demo-local"
    assert len(data["restaurants"]) == 6
    assert all(len(rest["items"]) > 0 for rest in data["restaurants"])
    assert sum(len(rest["items"]) for rest in data["restaurants"]) == 35


def test_menu_endpoint(client):
    response = client.get("/restaurants/chai-point/menu")
    assert response.status_code == 200
    data = response.json()
    assert data["restaurant"]["name"] == "Chai Point"
    assert len(data["items"]) == 6
    assert data["items"][0]["price"] > 0


def test_menu_unknown_restaurant_404(client):
    assert client.get("/restaurants/does-not-exist/menu").status_code == 404


def test_mcp_status_reports_disconnected(client):
    response = client.get("/mcp/status")
    assert response.status_code == 200
    data = response.json()
    assert data["connected"] is False
    assert data["url"].startswith("https://mcp.swiggy.com")


def test_config_endpoint(client):
    data = client.get("/config").json()
    assert len(data["campuses"]) == 3
    assert data["campuses"][0]["id"] == "iitb"
    assert len(data["batch_slots"]) == 4
    assert len(data["batch_pricing_tiers"]) == 3
    assert data["batch_pricing_tiers"][2]["fee"] == 0
    assert {r["id"] for r in data["loyalty_rewards"]} == {
        "chai-pass",
        "batch-waiver",
        "feast-bonus",
    }
    assert "Biryani & Bowls" in data["demand_categories"]
    assert data["runner_incentive"] == 10


def test_demo_catalog_hidden_when_mcp_data_exists(client):
    from sqlmodel import Session

    from app.database import engine
    from app.models import Restaurant

    with Session(engine) as session:
        session.add(
            Restaurant(
                id="mcp-test",
                external_id="mcp-test",
                name="MCP Test Cafe",
                is_live_mcp=True,
            )
        )
        session.commit()
    try:
        data = client.get("/restaurants").json()
        assert data["is_live_mcp"] is True
        assert data["source"] == "swiggy-mcp-cache"  # not connected in tests
        assert [r["id"] for r in data["restaurants"]] == ["mcp-test"]
        # Demo restaurants are hidden while MCP data exists.
        assert client.get("/restaurants/chai-point/menu").status_code == 404
        assert client.get("/restaurants/mcp-test/menu").status_code == 200
    finally:
        with Session(engine) as session:
            restaurant = session.get(Restaurant, "mcp-test")
            if restaurant is not None:
                session.delete(restaurant)
                session.commit()
