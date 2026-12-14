import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from sqlmodel import Session, select

from .constants import CAMPUSES
from .models import Campus, DemandSignal, MenuItem, Offer, PickupPoint, Restaurant

DATA_DIR = Path(__file__).parent / "data"
RESTAURANTS_FILE = DATA_DIR / "restaurants.json"


def seed_campuses(session: Session) -> None:
    for campus_data in CAMPUSES:
        if session.get(Campus, campus_data["id"]):
            continue
        session.add(
            Campus(
                id=campus_data["id"],
                name=campus_data["name"],
                short_name=campus_data["short_name"],
            )
        )
        for point in campus_data["pickup_points"]:
            session.add(
                PickupPoint(
                    id=point["id"],
                    campus_id=campus_data["id"],
                    name=point["name"],
                    instructions=point["instructions"],
                    is_custom=False,
                )
            )
    session.commit()


def seed_restaurants(session: Session) -> None:
    if session.exec(select(Restaurant)).first():
        return

    raw = json.loads(RESTAURANTS_FILE.read_text(encoding="utf-8"))

    # Insert restaurants first so menu-item foreign keys are satisfied.
    for rest in raw:
        session.add(
            Restaurant(
                id=rest["id"],
                name=rest["name"],
                cuisine=rest.get("cuisine", ""),
                category=rest.get("category", ""),
                rating=rest.get("rating", 0),
                delivery_time=rest.get("deliveryTime", ""),
                distance=rest.get("distance", ""),
                badge=rest.get("badge", ""),
                is_live_mcp=False,
            )
        )
    session.commit()

    for rest in raw:
        for item in rest.get("items", []):
            session.add(
                MenuItem(
                    id=item["id"],
                    restaurant_id=rest["id"],
                    name=item["name"],
                    price=item["price"],
                    is_veg=item.get("isVeg", True),
                    tags=item.get("tags", []),
                    allergens=item.get("allergens", []),
                    spice_level=item.get("spiceLevel", "none"),
                    protein_grams=item.get("proteinGrams", 0),
                    description=item.get("description", ""),
                )
            )
    session.commit()


def seed_offers(session: Session) -> None:
    if session.exec(select(Offer)).first():
        return
    now = datetime.now(timezone.utc)
    session.add_all(
        [
            Offer(
                id="offer-biryani-batch",
                restaurant_id="biryani-blues",
                restaurant_name="Biryani Blues",
                title="₹35 Off Hostel Biryani MegaBatch",
                category="Biryani & Bowls",
                discount_amount=35,
                min_order=250,
                slot_id="dinner-batch",
                expires_at=now + timedelta(hours=3),
                redemptions=2,
                is_demo_seed=True,
            ),
            Offer(
                id="offer-maggi-night",
                restaurant_id="maggi-junction",
                restaurant_name="Maggi Junction",
                title="₹25 Off 1:30 AM Exam Fuel Drop",
                category="Late-Night Maggi & Rolls",
                discount_amount=25,
                min_order=160,
                slot_id="night-batch",
                expires_at=now + timedelta(hours=6),
                redemptions=1,
                is_demo_seed=True,
            ),
            Offer(
                id="offer-chai-evening",
                restaurant_id="chai-point",
                restaurant_name="Chai Point",
                title="₹20 Off Evening Chai & Snacks",
                category="Chai & Bakery",
                discount_amount=20,
                min_order=120,
                slot_id="evening-batch",
                expires_at=now + timedelta(hours=2),
                redemptions=1,
                is_demo_seed=True,
            ),
        ]
    )
    session.commit()


def seed_demand_signals(session: Session) -> None:
    if session.exec(select(DemandSignal)).first():
        return
    now = datetime.now(timezone.utc)
    session.add_all(
        [
            DemandSignal(
                campus_id="iitb",
                category="Biryani & Bowls",
                slot_id="dinner-batch",
                student_count=6,
                note="Hostel H12 wing dinner craving",
                is_demo_seed=True,
                created_at=now - timedelta(minutes=24),
            ),
            DemandSignal(
                campus_id="iitb",
                category="Late-Night Maggi & Rolls",
                slot_id="night-batch",
                student_count=5,
                note="Midterm quiz all-nighter prep",
                is_demo_seed=True,
                created_at=now - timedelta(minutes=18),
            ),
            DemandSignal(
                campus_id="iitb",
                category="Chai & Bakery",
                slot_id="evening-batch",
                student_count=4,
                note="Post-lab tea & samosas",
                is_demo_seed=True,
                created_at=now - timedelta(minutes=12),
            ),
            DemandSignal(
                campus_id="iitb",
                category="South Indian",
                slot_id="lunch-batch",
                student_count=3,
                note="Quick lunch between lectures",
                is_demo_seed=True,
                created_at=now - timedelta(minutes=8),
            ),
        ]
    )
    session.commit()


def seed_all(session: Session) -> None:
    seed_campuses(session)
    seed_restaurants(session)
    seed_offers(session)
    seed_demand_signals(session)
