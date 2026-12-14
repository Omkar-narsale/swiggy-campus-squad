from app.services.basket_ai import (
    extract_craving_keywords,
    filter_catalog_for_basket,
    recommend_basket_locally,
    validate_baskets,
)

CATALOG = [
    {
        "id": "r1",
        "name": "Cafe One",
        "cuisine": "North Indian, Snacks",
        "category": "Biryani & Bowls",
        "items": [
            {
                "id": "i1",
                "name": "Paneer Biryani",
                "price": 150,
                "is_veg": True,
                "tags": ["spicy", "filling"],
                "allergens": ["dairy"],
                "spice_level": "high",
                "protein_grams": 18,
                "description": "paneer",
            },
            {
                "id": "i2",
                "name": "Chicken Biryani",
                "price": 180,
                "is_veg": False,
                "tags": ["spicy", "filling"],
                "allergens": [],
                "spice_level": "medium",
                "protein_grams": 24,
                "description": "chicken",
            },
            {
                "id": "i3",
                "name": "Chai",
                "price": 40,
                "is_veg": True,
                "tags": ["sweet", "late-night"],
                "allergens": ["dairy"],
                "spice_level": "none",
                "protein_grams": 2,
                "description": "tea",
            },
        ],
    },
    {
        "id": "r2",
        "name": "South Spot",
        "cuisine": "South Indian",
        "category": "South Indian",
        "items": [
            {
                "id": "i4",
                "name": "Idli",
                "price": 60,
                "is_veg": True,
                "tags": ["healthy", "filling"],
                "allergens": [],
                "spice_level": "low",
                "protein_grams": 9,
                "description": "idli",
            }
        ],
    },
]


def test_filter_respects_budget_and_dietary():
    filtered = filter_catalog_for_basket(
        CATALOG, budget=200, dietary_restrictions=["No Dairy"]
    )
    item_ids = {item["id"] for rest in filtered for item in rest["items"]}
    assert "i1" not in item_ids  # dairy
    assert "i3" not in item_ids  # dairy
    assert "i2" in item_ids


def test_filter_veg_only():
    filtered = filter_catalog_for_basket(CATALOG, budget=1000, veg_preference="veg")
    item_ids = {item["id"] for rest in filtered for item in rest["items"]}
    assert item_ids == {"i1", "i3", "i4"}


def test_low_spice_excludes_high_spice_items():
    filtered = filter_catalog_for_basket(
        CATALOG, budget=1000, dietary_restrictions=["Low Spice"]
    )
    item_ids = {item["id"] for rest in filtered for item in rest["items"]}
    assert "i1" not in item_ids  # spice_level high


def test_local_baskets_within_budget_and_ranked():
    baskets = recommend_basket_locally(
        CATALOG, budget=200, student_count=1, food_preferences=["Spicy"]
    )
    assert baskets
    assert all(basket["total"] <= 200 for basket in baskets)
    assert all(basket["items"] for basket in baskets)
    assert baskets[0]["restaurant_id"] == "r1"


def test_group_engine_flags_squad_feast():
    baskets = recommend_basket_locally(CATALOG, budget=600, student_count=3)
    assert baskets
    assert all(basket["is_squad_feast"] for basket in baskets)
    assert all(basket["squad_size"] == 3 for basket in baskets)


def test_validate_baskets_rejects_invented_and_over_budget():
    combos = [
        {"restaurant": "Cafe One", "items": [{"name": "Ghost Dish", "qty": 1}]},
        {
            "restaurant": "Cafe One",
            "items": [{"name": "Paneer Biryani", "qty": 1}],
            "reason": "nice",
        },
        {
            "restaurant": "Cafe One",
            "items": [{"name": "Chicken Biryani", "qty": 2}],
            "reason": "too much",
        },
    ]
    valid = validate_baskets(
        combos,
        catalog=CATALOG,
        budget=200,
        student_count=1,
        veg_preference="all",
        dietary_restrictions=[],
        is_demo_catalog=True,
    )
    assert len(valid) == 1
    assert valid[0]["restaurant_id"] == "r1"
    assert valid[0]["items"][0]["name"] == "Paneer Biryani"


def test_extract_craving_keywords():
    _, tags = extract_craving_keywords("exam night chai")
    assert "late-night" in tags
    assert "sweet" in tags


def test_basket_endpoint_requires_auth(client):
    assert client.post("/baskets/recommend", json={}).status_code == 401


def test_basket_endpoint_returns_baskets(client, registered_user):
    headers = {"Authorization": f"Bearer {registered_user['access_token']}"}
    response = client.post(
        "/baskets/recommend",
        json={"budget": 300, "student_count": 2},
        headers=headers,
    )
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["source"] == "local"  # no Groq key in tests
    assert data["is_demo_catalog"] is True
    assert 1 <= len(data["baskets"]) <= 3
    assert all(basket["total"] <= 300 for basket in data["baskets"])
    assert all(basket["is_squad_feast"] for basket in data["baskets"])
