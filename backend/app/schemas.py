from datetime import datetime

from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    username: str = Field(min_length=3, max_length=30)
    password: str = Field(min_length=6, max_length=128)
    display_name: str | None = Field(default=None, max_length=40)


class LoginRequest(BaseModel):
    username: str
    password: str


class UserRead(BaseModel):
    id: int
    username: str
    display_name: str
    campus_id: str | None
    loyalty_points: int
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserRead


class MenuItemRead(BaseModel):
    id: str
    name: str
    price: float
    is_veg: bool
    tags: list[str] = []
    allergens: list[str] = []
    spice_level: str = "none"
    protein_grams: int = 0
    description: str = ""


class RestaurantRead(BaseModel):
    id: str
    name: str
    cuisine: str
    category: str
    rating: float
    delivery_time: str
    distance: str
    badge: str
    items: list[MenuItemRead] = []


class CatalogResponse(BaseModel):
    is_live_mcp: bool
    source: str
    label: str
    restaurants: list[RestaurantRead]


class MenuResponse(BaseModel):
    is_live_mcp: bool
    source: str
    label: str
    restaurant: RestaurantRead
    items: list[MenuItemRead]


class McpStatus(BaseModel):
    connected: bool
    url: str
    tools: list[str]
    last_error: str | None
    last_checked_at: datetime | None


# ---------- MegaBatch / squads ----------


class SquadCreate(BaseModel):
    restaurant_id: str
    pickup_point_name: str | None = None
    batch_slot: str = "dinner-batch"


class SquadJoin(BaseModel):
    display_name: str = Field(min_length=1, max_length=40)


class SquadUpdate(BaseModel):
    pickup_point_name: str | None = None
    batch_slot: str | None = None
    restaurant_id: str | None = None
    runner_member_id: int | None = None
    host_upi_id: str | None = None
    applied_offer_id: str | None = None
    applied_reward_id: str | None = None


class SquadItemAdd(BaseModel):
    menu_item_id: str
    member_id: int | None = None
    qty: int = Field(default=1, ge=1, le=10)


class SquadItemQty(BaseModel):
    delta: int = Field(ge=-10, le=10)


class BasketItemAdd(BaseModel):
    menu_item_id: str
    qty: int = Field(default=1, ge=1, le=10)


class SquadBasketAdd(BaseModel):
    items: list[BasketItemAdd] = Field(min_length=1, max_length=20)
    distribute: bool = True


class SquadItemRead(BaseModel):
    id: int
    menu_item_id: str
    name: str
    price: float
    is_veg: bool
    qty: int


class SquadMemberRead(BaseModel):
    id: int
    name: str
    is_host: bool
    user_id: int | None
    subtotal: float = 0
    items: list[SquadItemRead] = []


class BillRead(BaseModel):
    items_total: float
    delivery_fee: int
    member_count: int
    split_delivery_fee: float
    runner_perk: float
    offer_discount: float
    reward_discount: float
    applied_offer: dict | None
    offer_eligible: bool
    applied_reward: dict | None
    reward_eligible: bool
    per_person_average: float
    grand_total: float
    solo_fee: int
    savings_per_person: float
    total_items_count: int
    member_shares: dict[int, float]


class SquadRead(BaseModel):
    code: str
    restaurant_id: str
    restaurant_name: str
    campus_id: str
    drop_point: str
    batch_slot: str
    host_upi_id: str
    runner_member_id: int | None
    applied_offer_id: str | None
    applied_reward_id: str | None
    members: list[SquadMemberRead]
    bill: BillRead


# ---------- Orders & pickup ----------


class OrderMemberRead(BaseModel):
    id: int
    name: str
    user_id: int | None
    subtotal: float
    share: float
    is_runner: bool
    is_paid: bool


class OrderRead(BaseModel):
    id: int
    code: str
    squad_code: str
    campus_id: str
    restaurant_id: str
    restaurant_name: str
    pickup_point: str
    pickup_instructions: str
    batch_slot: str
    pickup_slot_label: str
    host_name: str
    host_upi_id: str
    status: str
    collected_at: datetime | None
    created_at: datetime
    bill: dict
    members: list[OrderMemberRead]
    demo_otp: str | None = None


class OtpVerifyRequest(BaseModel):
    otp: str = Field(min_length=1, max_length=8)


class OtpVerifyResponse(BaseModel):
    order: OrderRead
    earned_points: int


class PickupPointUpdate(BaseModel):
    pickup_point: str = Field(min_length=1, max_length=80)


# ---------- Demand Exchange ----------


class OfferCreate(BaseModel):
    restaurant_id: str
    title: str = Field(min_length=1, max_length=80)
    category: str | None = None
    discount_amount: float = Field(ge=10, le=500)
    min_order: float = Field(ge=0, le=5000)
    slot_id: str = "dinner-batch"
    duration_minutes: int = Field(default=120, ge=15, le=1440)


class OfferRead(BaseModel):
    id: str
    restaurant_id: str
    restaurant_name: str
    title: str
    category: str
    discount_amount: float
    min_order: float
    slot_id: str
    expires_at: datetime
    expired: bool
    redemptions: int
    is_demo_seed: bool


class DemandSignalCreate(BaseModel):
    category: str
    slot_id: str = "dinner-batch"
    student_count: int = Field(default=1, ge=1, le=50)
    note: str = Field(default="", max_length=120)


class DemandSignalRead(BaseModel):
    id: int
    category: str
    slot_id: str
    student_count: int
    note: str
    campus_id: str
    created_at: datetime
    is_demo_seed: bool = False


class CategoryDemand(BaseModel):
    category: str
    students: int


class SlotDemand(BaseModel):
    slot_id: str
    label: str
    students: int


class DemandAggregatesRead(BaseModel):
    total_signals: int
    total_interested_students: int
    by_category: list[CategoryDemand]
    by_slot: list[SlotDemand]
    top_category: CategoryDemand
    top_slot: SlotDemand
    active_offers_count: int
    total_redemptions: int


class AnalyticsRead(BaseModel):
    group_orders_created: int
    avg_group_size: float
    avg_basket_value: float
    batch_participation_pct: int
    estimated_fee_savings: float
    popular_category: str
    offer_engagement: int
    pickup_success_rate: int
    otp_attempts_total: int
    otp_success_total: int
    repeat_participation_count: int
    rewards_redeemed: int


class PickupPointCreate(BaseModel):
    campus_id: str | None = None
    name: str = Field(min_length=1, max_length=60)
    instructions: str = Field(default="", max_length=200)


class PickupPointRead(BaseModel):
    id: str
    campus_id: str
    name: str
    instructions: str
    is_custom: bool


# ---------- AI Budget Baskets ----------


class BasketRequest(BaseModel):
    budget: int = Field(default=250, ge=50, le=10000)
    student_count: int = Field(default=1, ge=1, le=20)
    veg_preference: str = "all"  # all | veg | non-veg
    cuisine_preference: str = "all"
    food_preferences: list[str] = []
    dietary_restrictions: list[str] = []
    craving_prompt: str = Field(default="", max_length=200)


class BasketItemRead(BaseModel):
    id: str
    name: str
    price: float
    is_veg: bool
    tags: list[str] = []
    protein_grams: int = 0


class BasketRead(BaseModel):
    id: str
    restaurant_id: str
    restaurant: str
    category: str
    items: list[BasketItemRead]
    total: float
    is_squad_feast: bool
    squad_size: int
    per_person: float
    is_demo_catalog: bool
    reason: str


class BasketResponse(BaseModel):
    baskets: list[BasketRead]
    source: str
    is_demo_catalog: bool
    catalog_label: str
    note: str


# ---------- App config ----------


class CampusConfig(BaseModel):
    id: str
    name: str
    short_name: str


class BatchSlotConfig(BaseModel):
    id: str
    label: str
    window: str
    tag: str


class LoyaltyRewardConfig(BaseModel):
    id: str
    title: str
    description: str
    points_cost: int
    discount_amount: float
    min_order: float
    min_members: int
    waives_batch_fee: bool


class BatchPricingTier(BaseModel):
    min_members: int
    max_members: int
    fee: int
    label: str


class AppConfigRead(BaseModel):
    campuses: list[CampusConfig]
    batch_slots: list[BatchSlotConfig]
    demand_categories: list[str]
    loyalty_rewards: list[LoyaltyRewardConfig]
    batch_pricing_tiers: list[BatchPricingTier]
    runner_incentive: int
    solo_fee_assumption: int
