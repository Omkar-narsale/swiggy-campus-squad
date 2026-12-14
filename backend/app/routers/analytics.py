from collections import defaultdict

from fastapi import APIRouter, Depends
from sqlmodel import Session, select

from ..database import get_session
from ..models import DemandSignal, LoyaltyEntry, Offer, Order, OrderMember
from ..schemas import AnalyticsRead

router = APIRouter(tags=["analytics"])


@router.get("/analytics", response_model=AnalyticsRead)
def analytics(session: Session = Depends(get_session)):
    orders = session.exec(select(Order)).all()
    members = session.exec(select(OrderMember)).all()
    offers = session.exec(select(Offer)).all()
    signals = session.exec(select(DemandSignal)).all()
    loyalty_entries = session.exec(select(LoyaltyEntry)).all()

    members_by_order: dict[int, list[OrderMember]] = defaultdict(list)
    orders_by_user: dict[int, int] = defaultdict(int)
    for member in members:
        members_by_order[member.order_id].append(member)
        if member.user_id is not None:
            orders_by_user[member.user_id] += 1

    order_count = len(orders)
    group_sizes = [len(members_by_order[o.id]) for o in orders]
    grand_totals = [float((o.bill_json or {}).get("grand_total", 0)) for o in orders]

    avg_group_size = round(sum(group_sizes) / order_count, 1) if order_count else 0
    avg_basket_value = round(sum(grand_totals) / order_count) if order_count else 0
    batch_orders = sum(1 for size in group_sizes if size >= 3)
    batch_participation_pct = (
        round(batch_orders / order_count * 100) if order_count else 0
    )

    estimated_fee_savings = 0.0
    for order in orders:
        bill = order.bill_json or {}
        estimated_fee_savings += (
            float(bill.get("savings_per_person", 0)) * int(bill.get("member_count", 0))
            + float(bill.get("offer_discount", 0))
            + float(bill.get("reward_discount", 0))
            + float(bill.get("runner_perk", 0))
        )

    otp_success_total = sum(1 for o in orders if o.status == "collected")
    otp_failures = sum(o.otp_attempts for o in orders)
    otp_attempts_total = otp_failures + otp_success_total
    pickup_success_rate = (
        round(otp_success_total / otp_attempts_total * 100)
        if otp_attempts_total
        else 0
    )

    category_totals: dict[str, int] = defaultdict(int)
    for signal in signals:
        category_totals[signal.category] += max(1, signal.student_count or 1)
    popular_category = (
        max(category_totals, key=category_totals.get) if category_totals else ""
    )

    return AnalyticsRead(
        group_orders_created=order_count,
        avg_group_size=avg_group_size,
        avg_basket_value=avg_basket_value,
        batch_participation_pct=batch_participation_pct,
        estimated_fee_savings=round(estimated_fee_savings, 2),
        popular_category=popular_category,
        offer_engagement=sum(o.redemptions or 0 for o in offers),
        pickup_success_rate=pickup_success_rate,
        otp_attempts_total=otp_attempts_total,
        otp_success_total=otp_success_total,
        repeat_participation_count=sum(
            1 for count in orders_by_user.values() if count > 1
        ),
        rewards_redeemed=sum(1 for e in loyalty_entries if e.delta < 0),
    )
