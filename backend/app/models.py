from datetime import datetime, timezone

from sqlalchemy import JSON, Column, Text
from sqlmodel import Field, SQLModel


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Campus(SQLModel, table=True):
    id: str = Field(primary_key=True)  # e.g. "iitb"
    name: str
    short_name: str


class PickupPoint(SQLModel, table=True):
    id: str = Field(primary_key=True)
    campus_id: str = Field(foreign_key="campus.id", index=True)
    name: str
    instructions: str = Field(sa_column=Column(Text))
    is_custom: bool = False


class Restaurant(SQLModel, table=True):
    id: str = Field(primary_key=True)  # slug, e.g. "chai-point"
    external_id: str | None = Field(default=None, index=True)  # Swiggy/MCP id
    name: str
    cuisine: str = ""
    category: str = ""
    rating: float = 0
    delivery_time: str = ""
    distance: str = ""
    badge: str = ""
    is_live_mcp: bool = False
    synced_at: datetime | None = None


class MenuItem(SQLModel, table=True):
    id: str = Field(primary_key=True)
    restaurant_id: str = Field(foreign_key="restaurant.id", index=True)
    name: str
    price: float
    is_veg: bool = True
    tags: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    allergens: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    spice_level: str = "none"
    protein_grams: int = 0
    description: str = Field(default="", sa_column=Column(Text))


class User(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    username: str = Field(index=True, unique=True, max_length=30)
    password_hash: str
    display_name: str = ""
    campus_id: str | None = Field(default=None, foreign_key="campus.id")
    loyalty_points: int = 45
    created_at: datetime = Field(default_factory=utcnow)


class Offer(SQLModel, table=True):
    id: str = Field(primary_key=True)
    restaurant_id: str = Field(foreign_key="restaurant.id", index=True)
    restaurant_name: str = ""
    title: str
    category: str = ""
    discount_amount: float
    min_order: float
    slot_id: str = "dinner-batch"
    expires_at: datetime
    redemptions: int = 0
    is_demo_seed: bool = False
    created_by: int | None = Field(default=None, foreign_key="user.id")


class Squad(SQLModel, table=True):
    code: str = Field(primary_key=True)
    restaurant_id: str = Field(foreign_key="restaurant.id", index=True)
    campus_id: str = Field(foreign_key="campus.id")
    pickup_point_name: str
    batch_slot: str = "dinner-batch"
    host_upi_id: str = "campus.squad@okaxis"
    runner_member_id: int | None = None
    applied_offer_id: str | None = Field(default=None, foreign_key="offer.id")
    applied_reward_id: str | None = None
    status: str = "active"
    created_at: datetime = Field(default_factory=utcnow)


class SquadMember(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    squad_code: str = Field(foreign_key="squad.code", index=True)
    user_id: int | None = Field(default=None, foreign_key="user.id", index=True)
    name: str
    is_host: bool = False
    joined_at: datetime = Field(default_factory=utcnow)


class SquadItem(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    member_id: int = Field(foreign_key="squadmember.id", index=True)
    menu_item_id: str = Field(foreign_key="menuitem.id")
    name: str
    price: float
    is_veg: bool = True
    qty: int = 1


class Order(SQLModel, table=True):
    __tablename__ = "orders"

    id: int | None = Field(default=None, primary_key=True)
    code: str = Field(index=True, unique=True)
    squad_code: str
    campus_id: str = Field(foreign_key="campus.id")
    restaurant_id: str = Field(foreign_key="restaurant.id")
    pickup_point: str
    pickup_instructions: str = ""
    batch_slot: str = "dinner-batch"
    pickup_slot_label: str = ""
    host_name: str = ""
    host_upi_id: str = "campus.squad@okaxis"
    otp_hash: str
    demo_otp_plain: str | None = None
    otp_expires_at: datetime
    otp_attempts: int = 0
    last_otp_error: str | None = None
    status: str = "ready"  # "ready" | "collected"
    collected_at: datetime | None = None
    bill_json: dict = Field(default_factory=dict, sa_column=Column(JSON))
    created_by: int = Field(foreign_key="user.id")
    created_at: datetime = Field(default_factory=utcnow)


class OrderMember(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    order_id: int = Field(foreign_key="orders.id", index=True)
    user_id: int | None = Field(default=None, foreign_key="user.id")
    name: str
    subtotal: float = 0
    share: float = 0
    is_runner: bool = False
    is_paid: bool = False


class LoyaltyEntry(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    delta: int
    reason: str
    order_id: int | None = Field(default=None, foreign_key="orders.id")
    created_at: datetime = Field(default_factory=utcnow)


class DemandSignal(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    user_id: int | None = Field(default=None, foreign_key="user.id")
    campus_id: str = Field(foreign_key="campus.id")
    category: str
    slot_id: str
    student_count: int = 1
    note: str = ""
    is_demo_seed: bool = False
    created_at: datetime = Field(default_factory=utcnow)


class SwiggyCredential(SQLModel, table=True):
    """Per-user Swiggy MCP OAuth session."""

    user_id: int = Field(foreign_key="user.id", primary_key=True)
    client_id: str | None = None
    access_token: str | None = None
    refresh_token: str | None = None
    token_type: str = "Bearer"
    scope: str = ""
    expires_at: datetime | None = None
    updated_at: datetime = Field(default_factory=utcnow)
