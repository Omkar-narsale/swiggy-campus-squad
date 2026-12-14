from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from ..auth import get_current_user
from ..constants import BATCH_SLOTS, CAMPUSES, DEMAND_CATEGORIES
from ..database import get_session
from ..models import DemandSignal, Offer, User
from ..schemas import (
    CategoryDemand,
    DemandAggregatesRead,
    DemandSignalCreate,
    DemandSignalRead,
    SlotDemand,
)
from ..services.billing import is_offer_expired

router = APIRouter(tags=["demand"])

CATEGORY_SET = set(DEMAND_CATEGORIES)
SLOT_IDS = {slot["id"] for slot in BATCH_SLOTS}


@router.get("/demand-signals", response_model=list[DemandSignalRead])
def list_demand_signals(session: Session = Depends(get_session)):
    signals = session.exec(
        select(DemandSignal).order_by(DemandSignal.created_at.desc()).limit(100)
    ).all()
    return [
        DemandSignalRead(
            id=s.id,
            category=s.category,
            slot_id=s.slot_id,
            student_count=s.student_count,
            note=s.note,
            campus_id=s.campus_id,
            created_at=s.created_at,
            is_demo_seed=s.is_demo_seed,
        )
        for s in signals
    ]


@router.post("/demand-signals", response_model=DemandSignalRead, status_code=201)
def submit_demand_signal(
    payload: DemandSignalCreate,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    if payload.category not in CATEGORY_SET:
        raise HTTPException(status_code=400, detail="Unknown food category")
    if payload.slot_id not in SLOT_IDS:
        raise HTTPException(status_code=400, detail="Unknown batch slot")

    signal = DemandSignal(
        user_id=user.id,
        campus_id=user.campus_id or CAMPUSES[0]["id"],
        category=payload.category,
        slot_id=payload.slot_id,
        student_count=payload.student_count,
        note=payload.note.strip(),
        is_demo_seed=False,
    )
    session.add(signal)
    session.commit()
    session.refresh(signal)
    return DemandSignalRead(
        id=signal.id,
        category=signal.category,
        slot_id=signal.slot_id,
        student_count=signal.student_count,
        note=signal.note,
        campus_id=signal.campus_id,
        created_at=signal.created_at,
        is_demo_seed=signal.is_demo_seed,
    )


@router.get("/demand/aggregates", response_model=DemandAggregatesRead)
def demand_aggregates(session: Session = Depends(get_session)):
    signals = session.exec(select(DemandSignal)).all()
    offers = session.exec(select(Offer)).all()

    category_totals: dict[str, int] = {c: 0 for c in DEMAND_CATEGORIES}
    slot_totals: dict[str, int] = {s["id"]: 0 for s in BATCH_SLOTS}
    total_students = 0
    for signal in signals:
        count = max(1, signal.student_count or 1)
        total_students += count
        category_totals[signal.category] = category_totals.get(signal.category, 0) + count
        slot_totals[signal.slot_id] = slot_totals.get(signal.slot_id, 0) + count

    by_category = sorted(
        (CategoryDemand(category=k, students=v) for k, v in category_totals.items()),
        key=lambda c: c.students,
        reverse=True,
    )
    by_slot = sorted(
        (
            SlotDemand(
                slot_id=slot["id"], label=slot["label"], students=slot_totals.get(slot["id"], 0)
            )
            for slot in BATCH_SLOTS
        ),
        key=lambda s: s.students,
        reverse=True,
    )

    active_offers = [o for o in offers if not is_offer_expired(o.expires_at)]
    total_redemptions = sum(o.redemptions or 0 for o in offers)

    return DemandAggregatesRead(
        total_signals=len(signals),
        total_interested_students=total_students,
        by_category=by_category,
        by_slot=by_slot,
        top_category=by_category[0]
        if by_category
        else CategoryDemand(category=DEMAND_CATEGORIES[0], students=0),
        top_slot=by_slot[0]
        if by_slot
        else SlotDemand(slot_id=BATCH_SLOTS[2]["id"], label=BATCH_SLOTS[2]["label"], students=0),
        active_offers_count=len(active_offers),
        total_redemptions=total_redemptions,
    )
