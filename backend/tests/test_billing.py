from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone

from app.services.billing import compute_bill


@dataclass
class Item:
    price: float
    qty: int = 1


@dataclass
class Member:
    id: int
    items: list[Item] = field(default_factory=list)


@dataclass
class Offer:
    id: str = "offer-1"
    title: str = "Test Offer"
    restaurant_id: str = "chai-point"
    min_order: float = 100
    discount_amount: float = 35
    expires_at: datetime = field(
        default_factory=lambda: datetime.now(timezone.utc) + timedelta(hours=2)
    )


def members_with_items(count: int, price: float = 100, qty: int = 1) -> list[Member]:
    return [Member(id=i + 1, items=[Item(price=price, qty=qty)]) for i in range(count)]


def test_empty_squad():
    bill = compute_bill([], restaurant_id="chai-point")
    assert bill.member_count == 0
    assert bill.grand_total == 0


def test_two_members_split_fee():
    bill = compute_bill(members_with_items(2), restaurant_id="chai-point")
    assert bill.items_total == 200
    assert bill.delivery_fee == 40
    assert bill.split_delivery_fee == 20
    assert bill.grand_total == 240


def test_six_members_zero_fee():
    bill = compute_bill(members_with_items(6), restaurant_id="chai-point")
    assert bill.delivery_fee == 0
    assert bill.grand_total == 600


def test_runner_perk_applied():
    bill = compute_bill(
        members_with_items(2), restaurant_id="chai-point", runner_member_id=1
    )
    assert bill.runner_perk == 10
    assert bill.grand_total == 230


def test_runner_perk_requires_multiple_members():
    bill = compute_bill(
        members_with_items(1), restaurant_id="chai-point", runner_member_id=1
    )
    assert bill.runner_perk == 0


def test_offer_eligible():
    bill = compute_bill(
        members_with_items(2), restaurant_id="chai-point", applied_offer=Offer()
    )
    assert bill.offer_eligible is True
    assert bill.offer_discount == 35
    assert bill.grand_total == 205


def test_offer_expired():
    expired = Offer(expires_at=datetime.now(timezone.utc) - timedelta(minutes=1))
    bill = compute_bill(
        members_with_items(2), restaurant_id="chai-point", applied_offer=expired
    )
    assert bill.offer_eligible is False
    assert bill.offer_discount == 0


def test_offer_wrong_restaurant():
    bill = compute_bill(
        members_with_items(2),
        restaurant_id="biryani-blues",
        applied_offer=Offer(),
    )
    assert bill.offer_eligible is False


def test_offer_below_min_order():
    bill = compute_bill(
        members_with_items(2, price=30),
        restaurant_id="chai-point",
        applied_offer=Offer(min_order=100),
    )
    assert bill.offer_eligible is False


def test_reward_waives_batch_fee():
    bill = compute_bill(
        members_with_items(2),
        restaurant_id="chai-point",
        applied_reward_id="batch-waiver",
        loyalty_points=80,
    )
    assert bill.reward_eligible is True
    assert bill.reward_discount == 20  # capped at the ₹40/2-member fee? min(20, 40)


def test_reward_requires_points():
    bill = compute_bill(
        members_with_items(2),
        restaurant_id="chai-point",
        applied_reward_id="batch-waiver",
        loyalty_points=10,
    )
    assert bill.reward_eligible is False
    assert bill.reward_discount == 0


def test_member_shares_sum_to_grand_total():
    bill = compute_bill(
        members_with_items(3, price=137),
        restaurant_id="chai-point",
        runner_member_id=2,
        applied_offer=Offer(),
        applied_reward_id="feast-bonus",
        loyalty_points=200,
    )
    assert round(sum(bill.member_shares.values()), 2) == bill.grand_total
