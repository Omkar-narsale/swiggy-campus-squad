import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel import Session, select

from ..auth import get_current_user
from ..constants import CAMPUSES
from ..database import get_session
from ..models import Campus, PickupPoint, User
from ..schemas import PickupPointCreate, PickupPointRead

router = APIRouter(prefix="/pickup-points", tags=["pickup"])


@router.get("", response_model=list[PickupPointRead])
def list_pickup_points(
    campus_id: str | None = Query(default=None),
    session: Session = Depends(get_session),
):
    statement = select(PickupPoint)
    if campus_id:
        statement = statement.where(PickupPoint.campus_id == campus_id)
    points = session.exec(statement.order_by(PickupPoint.id)).all()
    return [
        PickupPointRead(
            id=p.id,
            campus_id=p.campus_id,
            name=p.name,
            instructions=p.instructions,
            is_custom=p.is_custom,
        )
        for p in points
    ]


@router.post("", response_model=PickupPointRead, status_code=201)
def add_pickup_point(
    payload: PickupPointCreate,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    campus_id = payload.campus_id or user.campus_id or CAMPUSES[0]["id"]
    if session.get(Campus, campus_id) is None:
        raise HTTPException(status_code=404, detail="Campus not found")

    point = PickupPoint(
        id=f"custom-{uuid.uuid4().hex[:8]}",
        campus_id=campus_id,
        name=payload.name.strip(),
        instructions=payload.instructions.strip()
        or "Meet at this campus pickup point and verify the 4-digit OTP.",
        is_custom=True,
    )
    session.add(point)
    session.commit()
    session.refresh(point)
    return PickupPointRead(
        id=point.id,
        campus_id=point.campus_id,
        name=point.name,
        instructions=point.instructions,
        is_custom=point.is_custom,
    )
