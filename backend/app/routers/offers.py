import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from ..auth import get_current_user
from ..constants import BATCH_SLOTS
from ..database import get_session
from ..models import Offer, Restaurant, User
from ..schemas import OfferCreate, OfferRead, SquadRead
from ..services.billing import is_offer_expired
from ..services.realtime import manager
from .squads import (
    create_squad_for_user,
    get_active_squad_for_user,
    serialize_squad,
)

router = APIRouter(prefix="/offers", tags=["offers"])

SLOT_IDS = {slot["id"] for slot in BATCH_SLOTS}


def serialize_offer(offer: Offer) -> OfferRead:
    return OfferRead(
        id=offer.id,
        restaurant_id=offer.restaurant_id,
        restaurant_name=offer.restaurant_name,
        title=offer.title,
        category=offer.category,
        discount_amount=offer.discount_amount,
        min_order=offer.min_order,
        slot_id=offer.slot_id,
        expires_at=offer.expires_at,
        expired=is_offer_expired(offer.expires_at),
        redemptions=offer.redemptions,
        is_demo_seed=offer.is_demo_seed,
    )


@router.get("", response_model=list[OfferRead])
def list_offers(session: Session = Depends(get_session)):
    offers = session.exec(select(Offer).order_by(Offer.expires_at.desc())).all()
    return [serialize_offer(o) for o in offers]


@router.post("", response_model=OfferRead, status_code=201)
def create_offer(
    payload: OfferCreate,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    restaurant = session.get(Restaurant, payload.restaurant_id)
    if restaurant is None:
        raise HTTPException(status_code=404, detail="Restaurant not found")
    if payload.slot_id not in SLOT_IDS:
        raise HTTPException(status_code=400, detail="Unknown batch slot")

    offer = Offer(
        id=f"offer-{secrets.token_hex(4)}",
        restaurant_id=restaurant.id,
        restaurant_name=restaurant.name,
        title=payload.title.strip(),
        category=(payload.category or restaurant.category).strip(),
        discount_amount=payload.discount_amount,
        min_order=payload.min_order,
        slot_id=payload.slot_id,
        expires_at=datetime.now(timezone.utc)
        + timedelta(minutes=payload.duration_minutes),
        redemptions=0,
        is_demo_seed=False,
        created_by=user.id,
    )
    session.add(offer)
    session.commit()
    session.refresh(offer)
    return serialize_offer(offer)


@router.post("/{offer_id}/redeem", response_model=SquadRead)
def redeem_offer(
    offer_id: str,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    offer = session.get(Offer, offer_id)
    if offer is None:
        raise HTTPException(status_code=404, detail="Offer not found")
    if is_offer_expired(offer.expires_at):
        raise HTTPException(status_code=400, detail="This campus offer has expired")

    squad = get_active_squad_for_user(session, user)
    if squad is None:
        restaurant = session.get(Restaurant, offer.restaurant_id)
        if restaurant is None:
            raise HTTPException(status_code=404, detail="Restaurant not found")
        squad = create_squad_for_user(
            session, user, restaurant, batch_slot=offer.slot_id
        )

    if squad.restaurant_id != offer.restaurant_id:
        raise HTTPException(
            status_code=400,
            detail="Your MegaBatch is for a different restaurant. Switch restaurant first.",
        )

    squad.applied_offer_id = offer.id
    squad.batch_slot = offer.slot_id or squad.batch_slot
    offer.redemptions += 1
    session.add(squad)
    session.add(offer)
    session.commit()
    session.refresh(squad)
    manager.notify(squad.code, {"type": "SQUAD_UPDATED"})
    return serialize_squad(session, squad, user.loyalty_points)
