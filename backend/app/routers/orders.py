import re
import secrets
from dataclasses import asdict
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from ..auth import get_current_user
from ..config import settings
from ..constants import BATCH_SLOTS
from ..database import get_session
from ..models import (
    LoyaltyEntry,
    Offer,
    Order,
    OrderMember,
    PickupPoint,
    Restaurant,
    Squad,
    User,
)
from ..schemas import (
    BillRead,
    OrderMemberRead,
    OrderRead,
    OtpVerifyRequest,
    OtpVerifyResponse,
    PickupPointUpdate,
)
from ..services.billing import as_utc, compute_bill
from ..services.otp import generate_otp, hash_otp, verify_otp
from ..services.realtime import manager
from .squads import (
    BillMember,
    get_member_items,
    get_members,
    get_membership,
    get_squad_or_404,
)

router = APIRouter(tags=["orders"])

_OTP_RE = re.compile(r"^\d{4}$")


def _require_order_access(session: Session, order: Order, user: User) -> None:
    membership = session.exec(
        select(OrderMember).where(
            OrderMember.order_id == order.id, OrderMember.user_id == user.id
        )
    ).first()
    if membership is None and order.created_by != user.id:
        raise HTTPException(status_code=403, detail="You are not part of this order")


def get_order_or_404(session: Session, order_id: int) -> Order:
    order = session.get(Order, order_id)
    if order is None:
        raise HTTPException(status_code=404, detail="Order not found")
    return order


def serialize_order(session: Session, order: Order) -> OrderRead:
    members = session.exec(
        select(OrderMember)
        .where(OrderMember.order_id == order.id)
        .order_by(OrderMember.id)
    ).all()
    restaurant = session.get(Restaurant, order.restaurant_id)
    return OrderRead(
        id=order.id,
        code=order.code,
        squad_code=order.squad_code,
        campus_id=order.campus_id,
        restaurant_id=order.restaurant_id,
        restaurant_name=restaurant.name if restaurant else "",
        pickup_point=order.pickup_point,
        pickup_instructions=order.pickup_instructions,
        batch_slot=order.batch_slot,
        pickup_slot_label=order.pickup_slot_label,
        host_name=order.host_name,
        host_upi_id=order.host_upi_id,
        status=order.status,
        collected_at=order.collected_at,
        created_at=order.created_at,
        bill=order.bill_json,
        members=[
            OrderMemberRead(
                id=m.id,
                name=m.name,
                user_id=m.user_id,
                subtotal=m.subtotal,
                share=m.share,
                is_runner=m.is_runner,
                is_paid=m.is_paid,
            )
            for m in members
        ],
        demo_otp=order.demo_otp_plain if settings.demo_mode else None,
    )


def _delete_squad(session: Session, squad: Squad) -> None:
    members = get_members(session, squad.code)
    items_map = get_member_items(session, [m.id for m in members])
    for member in members:
        for item in items_map.get(member.id, []):
            session.delete(item)
    session.commit()
    for member in members:
        session.delete(member)
    session.commit()
    session.delete(squad)
    session.commit()


@router.post("/squads/{code}/order", response_model=OrderRead, status_code=201)
def place_order(
    code: str,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    squad = get_squad_or_404(session, code)
    get_membership(session, squad, user)
    members = get_members(session, squad.code)
    items_map = get_member_items(session, [m.id for m in members])

    bill = compute_bill(
        [BillMember(id=m.id, items=items_map.get(m.id, [])) for m in members],
        restaurant_id=squad.restaurant_id,
        runner_member_id=squad.runner_member_id,
        applied_offer=(
            session.get(Offer, squad.applied_offer_id)
            if squad.applied_offer_id
            else None
        ),
        applied_reward_id=squad.applied_reward_id,
        loyalty_points=user.loyalty_points,
    )
    if bill.total_items_count == 0:
        raise HTTPException(
            status_code=400, detail="Add at least one item before placing the order"
        )

    restaurant = session.get(Restaurant, squad.restaurant_id)
    if restaurant is None:
        raise HTTPException(status_code=404, detail="Restaurant not found")

    point = session.exec(
        select(PickupPoint).where(
            PickupPoint.campus_id == squad.campus_id,
            PickupPoint.name == squad.pickup_point_name,
        )
    ).first()
    instructions = (
        point.instructions
        if point
        else "Meet at the designated campus pickup counter and verify the 4-digit OTP."
    )
    slot = next(
        (s for s in BATCH_SLOTS if s["id"] == squad.batch_slot), BATCH_SLOTS[2]
    )
    host_member = next((m for m in members if m.is_host), members[0])

    otp = generate_otp()
    order = Order(
        code=f"ORD-{squad.code}-{secrets.token_hex(2).upper()}",
        squad_code=squad.code,
        campus_id=squad.campus_id,
        restaurant_id=restaurant.id,
        pickup_point=squad.pickup_point_name,
        pickup_instructions=instructions,
        batch_slot=squad.batch_slot,
        pickup_slot_label=f"{slot['window']} ({slot['label']})",
        host_name=host_member.name,
        host_upi_id=squad.host_upi_id,
        otp_hash=hash_otp(otp),
        demo_otp_plain=otp if settings.demo_mode else None,
        otp_expires_at=datetime.now(timezone.utc)
        + timedelta(minutes=settings.otp_expiry_minutes),
        bill_json=BillRead.model_validate(asdict(bill)).model_dump(),
        created_by=user.id,
    )
    session.add(order)
    session.commit()
    session.refresh(order)

    for member in members:
        session.add(
            OrderMember(
                order_id=order.id,
                user_id=member.user_id,
                name=member.name,
                subtotal=round(
                    sum(i.price * i.qty for i in items_map.get(member.id, [])), 2
                ),
                share=bill.member_shares.get(member.id, 0),
                is_runner=(
                    member.id == squad.runner_member_id and len(members) > 1
                ),
                is_paid=member.id == host_member.id,
            )
        )
    session.commit()

    squad_code = squad.code
    _delete_squad(session, squad)
    manager.notify(squad_code, {"type": "ORDER_PLACED", "order_id": order.id})
    return serialize_order(session, order)


@router.get("/orders/current", response_model=OrderRead)
def get_current_order(
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    order = session.exec(
        select(Order)
        .join(OrderMember, OrderMember.order_id == Order.id)
        .where(OrderMember.user_id == user.id)
        .order_by(Order.created_at.desc())
    ).first()
    if order is None:
        raise HTTPException(status_code=404, detail="No active order")
    return serialize_order(session, order)


@router.get("/orders/{order_id}", response_model=OrderRead)
def get_order(
    order_id: int,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    order = get_order_or_404(session, order_id)
    _require_order_access(session, order, user)
    return serialize_order(session, order)


@router.patch("/orders/{order_id}/pickup-point", response_model=OrderRead)
def update_pickup_point(
    order_id: int,
    payload: PickupPointUpdate,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    order = get_order_or_404(session, order_id)
    _require_order_access(session, order, user)
    if order.status == "collected":
        raise HTTPException(status_code=400, detail="Order already collected")

    point = session.exec(
        select(PickupPoint).where(
            PickupPoint.campus_id == order.campus_id,
            PickupPoint.name == payload.pickup_point,
        )
    ).first()
    if point is None:
        raise HTTPException(status_code=404, detail="Pickup point not found")

    order.pickup_point = point.name
    order.pickup_instructions = point.instructions
    session.add(order)
    session.commit()
    session.refresh(order)
    manager.notify(order.squad_code, {"type": "ORDER_UPDATED", "order_id": order.id})
    return serialize_order(session, order)


@router.patch("/orders/{order_id}/members/{member_id}/paid", response_model=OrderRead)
def toggle_member_paid(
    order_id: int,
    member_id: int,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    order = get_order_or_404(session, order_id)
    _require_order_access(session, order, user)

    member = session.get(OrderMember, member_id)
    if member is None or member.order_id != order.id:
        raise HTTPException(status_code=404, detail="Order member not found")

    member.is_paid = not member.is_paid
    session.add(member)
    session.commit()
    manager.notify(order.squad_code, {"type": "ORDER_UPDATED", "order_id": order.id})
    return serialize_order(session, order)


def _record_otp_failure(session: Session, order: Order, message: str) -> None:
    order.otp_attempts += 1
    order.last_otp_error = message
    session.add(order)
    session.commit()


@router.post("/orders/{order_id}/otp", response_model=OtpVerifyResponse)
def verify_pickup_otp(
    order_id: int,
    payload: OtpVerifyRequest,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    order = get_order_or_404(session, order_id)
    _require_order_access(session, order, user)

    if order.status == "collected":
        raise HTTPException(status_code=400, detail="Order already collected")
    if order.otp_attempts >= settings.max_otp_attempts:
        raise HTTPException(
            status_code=429,
            detail="Too many incorrect OTP attempts. Contact the squad host.",
        )

    otp = payload.otp.strip()
    if not _OTP_RE.match(otp):
        _record_otp_failure(session, order, "Enter a valid 4-digit OTP.")
        raise HTTPException(status_code=400, detail="Enter a valid 4-digit OTP.")

    if as_utc(order.otp_expires_at) < datetime.now(timezone.utc):
        _record_otp_failure(session, order, "OTP expired. Place a new order.")
        raise HTTPException(status_code=400, detail="OTP expired. Place a new order.")

    if not verify_otp(otp, order.otp_hash):
        _record_otp_failure(
            session,
            order,
            f'Incorrect OTP ("{otp}"). Collection rejected.',
        )
        raise HTTPException(
            status_code=400,
            detail="Incorrect OTP. Collection rejected.",
        )

    order.status = "collected"
    order.collected_at = datetime.now(timezone.utc)
    order.last_otp_error = None
    session.add(order)

    bill = order.bill_json or {}
    grand_total = float(bill.get("grand_total", 0))
    runner_perk = float(bill.get("runner_perk", 0))
    earned_points = 15 + int(grand_total // 25) + (15 if runner_perk > 0 else 0)

    applied_reward = bill.get("applied_reward") or {}
    spent_points = (
        int(applied_reward.get("points_cost", 0))
        if bill.get("reward_eligible")
        else 0
    )

    user.loyalty_points = max(0, user.loyalty_points - spent_points + earned_points)
    session.add(user)
    if spent_points:
        session.add(
            LoyaltyEntry(
                user_id=user.id,
                delta=-spent_points,
                reason=f"Redeemed {applied_reward.get('title', 'reward')}",
                order_id=order.id,
            )
        )
    session.add(
        LoyaltyEntry(
            user_id=user.id,
            delta=earned_points,
            reason="Pickup verified",
            order_id=order.id,
        )
    )
    session.commit()
    session.refresh(order)

    manager.notify(order.squad_code, {"type": "ORDER_UPDATED", "order_id": order.id})
    return OtpVerifyResponse(
        order=serialize_order(session, order), earned_points=earned_points
    )
