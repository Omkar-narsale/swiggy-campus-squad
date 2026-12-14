"""Server-side MegaBatch bill engine.

A faithful port of the frontend bill logic in src/context/CartContext.jsx:
tiered batch fee, runner perk, offer/reward discounts and proportional
member shares that sum exactly to the grand total.
"""

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Protocol

from ..constants import (
    LOYALTY_REWARDS,
    RUNNER_INCENTIVE,
    SOLO_FEE_ASSUMPTION,
    compute_batch_fee,
)


class ItemLike(Protocol):
    price: float
    qty: int


class MemberLike(Protocol):
    id: int
    items: list[ItemLike]


def as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def is_offer_expired(expires_at: datetime | None) -> bool:
    if not expires_at:
        return False
    return datetime.now(timezone.utc) > as_utc(expires_at)


def reward_by_id(reward_id: str | None) -> dict[str, Any] | None:
    if not reward_id:
        return None
    return next((r for r in LOYALTY_REWARDS if r["id"] == reward_id), None)


def _money(value: float) -> float:
    return round(value + 0.0, 2)


@dataclass
class Bill:
    items_total: float = 0
    delivery_fee: int = 40
    member_count: int = 0
    split_delivery_fee: float = 40
    runner_perk: float = 0
    offer_discount: float = 0
    reward_discount: float = 0
    applied_offer: dict[str, Any] | None = None
    offer_eligible: bool = False
    applied_reward: dict[str, Any] | None = None
    reward_eligible: bool = False
    per_person_average: float = 0
    grand_total: float = 0
    solo_fee: int = SOLO_FEE_ASSUMPTION
    savings_per_person: float = 0
    total_items_count: int = 0
    member_shares: dict[int, float] = field(default_factory=dict)


def compute_bill(
    members: list[MemberLike],
    *,
    restaurant_id: str,
    runner_member_id: int | None = None,
    applied_offer: Any | None = None,
    applied_reward_id: str | None = None,
    loyalty_points: int = 0,
) -> Bill:
    if not members:
        return Bill()

    member_count = max(1, len(members))
    items_total = sum(
        item.price * item.qty for member in members for item in member.items
    )
    total_items_count = sum(item.qty for member in members for item in member.items)

    batch_fee = compute_batch_fee(member_count)
    split_delivery_fee = batch_fee / member_count

    has_runner = (
        runner_member_id is not None
        and member_count > 1
        and any(m.id == runner_member_id for m in members)
    )
    runner_perk = RUNNER_INCENTIVE if has_runner and items_total > 0 else 0

    offer_eligible = bool(
        applied_offer
        and not is_offer_expired(applied_offer.expires_at)
        and applied_offer.restaurant_id == restaurant_id
        and items_total >= applied_offer.min_order
    )
    offer_discount = applied_offer.discount_amount if offer_eligible else 0

    applied_reward = reward_by_id(applied_reward_id)
    reward_eligible = bool(
        applied_reward
        and loyalty_points >= applied_reward["points_cost"]
        and items_total >= applied_reward["min_order"]
        and member_count >= applied_reward.get("min_members", 1)
    )
    if reward_eligible and applied_reward["waives_batch_fee"]:
        reward_discount = min(applied_reward["discount_amount"], batch_fee)
    elif reward_eligible:
        reward_discount = applied_reward["discount_amount"]
    else:
        reward_discount = 0

    total_discount = runner_perk + offer_discount + reward_discount
    raw_total = items_total + batch_fee if items_total > 0 else 0
    grand_total = max(0, raw_total - total_discount) if items_total > 0 else 0
    per_person_average = grand_total / member_count if items_total > 0 else 0
    savings_per_person = max(0, SOLO_FEE_ASSUMPTION - split_delivery_fee)

    # Allocate shares proportionally so they sum exactly to the grand total.
    member_shares: dict[int, float] = {}
    if items_total > 0:
        after_runner = []
        for member in members:
            subtotal = sum(i.price * i.qty for i in member.items)
            is_runner = has_runner and runner_member_id == member.id
            gross = subtotal + split_delivery_fee
            runner_deduction = min(runner_perk, gross) if is_runner else 0
            after_runner.append(
                (member.id, max(0, gross - runner_deduction))
            )
        sum_after_runner = sum(value for _, value in after_runner)
        pool_discount = min(offer_discount + reward_discount, sum_after_runner)

        for member_id, value in after_runner:
            ratio = value / sum_after_runner if sum_after_runner > 0 else 0
            member_shares[member_id] = max(0, value - pool_discount * ratio)

        member_shares = {k: _money(v) for k, v in member_shares.items()}
        residual = _money(grand_total - sum(member_shares.values()))
        if residual and member_shares:
            largest = max(member_shares, key=member_shares.get)
            member_shares[largest] = _money(member_shares[largest] + residual)
    else:
        for member in members:
            member_shares[member.id] = 0

    return Bill(
        items_total=_money(items_total),
        delivery_fee=batch_fee,
        member_count=member_count,
        split_delivery_fee=_money(split_delivery_fee),
        runner_perk=runner_perk,
        offer_discount=_money(offer_discount),
        reward_discount=_money(reward_discount),
        applied_offer=(
            {
                "id": applied_offer.id,
                "title": applied_offer.title,
                "discount_amount": applied_offer.discount_amount,
                "min_order": applied_offer.min_order,
            }
            if applied_offer
            else None
        ),
        offer_eligible=offer_eligible,
        applied_reward=applied_reward,
        reward_eligible=reward_eligible,
        per_person_average=_money(per_person_average),
        grand_total=_money(grand_total),
        solo_fee=SOLO_FEE_ASSUMPTION,
        savings_per_person=_money(savings_per_person),
        total_items_count=total_items_count,
        member_shares=member_shares,
    )
