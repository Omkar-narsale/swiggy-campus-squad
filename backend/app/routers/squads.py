import random
from dataclasses import asdict, dataclass

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    Response,
    WebSocket,
    WebSocketDisconnect,
)
from sqlmodel import Session, select

from ..auth import _decode_token, get_current_user
from ..constants import BATCH_SLOTS, CAMPUSES, LOYALTY_REWARDS
from ..database import engine, get_session
from ..models import MenuItem, Offer, Restaurant, Squad, SquadItem, SquadMember, User
from ..schemas import (
    BillRead,
    SquadBasketAdd,
    SquadCreate,
    SquadItemAdd,
    SquadItemQty,
    SquadItemRead,
    SquadJoin,
    SquadMemberRead,
    SquadRead,
    SquadUpdate,
)
from ..services.billing import compute_bill
from ..services.realtime import manager

router = APIRouter(prefix="/squads", tags=["squads"])

CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
SIMULATED_FRIENDS = ["Aarav", "Priya", "Rohan"]
FEAST_FRIEND_NAMES = ["Aarav", "Priya", "Rohan", "Kabir", "Meera", "Sneha"]
SLOT_IDS = {slot["id"] for slot in BATCH_SLOTS}
REWARD_IDS = {reward["id"] for reward in LOYALTY_REWARDS}


@dataclass
class BillMember:
    """Lightweight adapter so compute_bill can consume ORM members + items."""

    id: int
    items: list[SquadItem]


def generate_squad_code(session: Session) -> str:
    for _ in range(50):
        code = "".join(random.choice(CODE_ALPHABET) for _ in range(6))
        if not session.get(Squad, code):
            return code
    raise HTTPException(status_code=500, detail="Could not generate squad code")


def get_squad_or_404(session: Session, code: str) -> Squad:
    squad = session.get(Squad, str(code).upper())
    if squad is None:
        raise HTTPException(status_code=404, detail="MegaBatch not found")
    return squad


def get_members(session: Session, squad_code: str) -> list[SquadMember]:
    return list(
        session.exec(
            select(SquadMember)
            .where(SquadMember.squad_code == squad_code)
            .order_by(SquadMember.id)
        )
    )


def get_member_items(session: Session, member_ids: list[int]) -> dict[int, list[SquadItem]]:
    if not member_ids:
        return {}
    items = session.exec(
        select(SquadItem).where(SquadItem.member_id.in_(member_ids)).order_by(SquadItem.id)
    ).all()
    grouped: dict[int, list[SquadItem]] = {}
    for item in items:
        grouped.setdefault(item.member_id, []).append(item)
    return grouped


def get_membership(session: Session, squad: Squad, user: User) -> SquadMember:
    member = session.exec(
        select(SquadMember).where(
            SquadMember.squad_code == squad.code,
            SquadMember.user_id == user.id,
        )
    ).first()
    if member is None:
        raise HTTPException(
            status_code=403, detail="You are not a member of this MegaBatch"
        )
    return member


def serialize_squad(session: Session, squad: Squad, loyalty_points: int) -> SquadRead:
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
        loyalty_points=loyalty_points,
    )
    restaurant = session.get(Restaurant, squad.restaurant_id)

    member_reads = []
    for member in members:
        items = items_map.get(member.id, [])
        member_reads.append(
            SquadMemberRead(
                id=member.id,
                name=member.name,
                is_host=member.is_host,
                user_id=member.user_id,
                subtotal=round(sum(i.price * i.qty for i in items), 2),
                items=[
                    SquadItemRead(
                        id=i.id,
                        menu_item_id=i.menu_item_id,
                        name=i.name,
                        price=i.price,
                        is_veg=i.is_veg,
                        qty=i.qty,
                    )
                    for i in items
                ],
            )
        )

    return SquadRead(
        code=squad.code,
        restaurant_id=squad.restaurant_id,
        restaurant_name=restaurant.name if restaurant else "",
        campus_id=squad.campus_id,
        drop_point=squad.pickup_point_name,
        batch_slot=squad.batch_slot,
        host_upi_id=squad.host_upi_id,
        runner_member_id=squad.runner_member_id,
        applied_offer_id=squad.applied_offer_id,
        applied_reward_id=squad.applied_reward_id,
        members=member_reads,
        bill=BillRead.model_validate(asdict(bill)),
    )


def _pick_menu_items(menu: list[MenuItem], index: int) -> list[tuple[MenuItem, int]]:
    if not menu:
        return []
    primary = menu[(index + 1) % len(menu)]
    picked = [(primary, 1)]
    if index % 2 == 0 and len(menu) > 3:
        secondary = menu[(index + 3) % len(menu)]
        if secondary.id != primary.id:
            picked.append((secondary, 1))
    return picked


@router.get("/active", response_model=SquadRead)
def get_active_squad(
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    squad = get_active_squad_for_user(session, user)
    if squad is None:
        raise HTTPException(status_code=404, detail="No active MegaBatch")
    return serialize_squad(session, squad, user.loyalty_points)


@router.post("", response_model=SquadRead, status_code=201)
def create_squad(
    payload: SquadCreate,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    restaurant = session.get(Restaurant, payload.restaurant_id)
    if restaurant is None:
        raise HTTPException(status_code=404, detail="Restaurant not found")
    if payload.batch_slot not in SLOT_IDS:
        raise HTTPException(status_code=400, detail="Unknown batch slot")

    campus_id = user.campus_id or CAMPUSES[0]["id"]
    campus = next((c for c in CAMPUSES if c["id"] == campus_id), CAMPUSES[0])
    default_point = campus["pickup_points"][0]["name"]
    point_name = (payload.pickup_point_name or "").strip() or default_point

    squad = create_squad_for_user(
        session,
        user,
        restaurant,
        pickup_point_name=point_name,
        batch_slot=payload.batch_slot,
    )
    return serialize_squad(session, squad, user.loyalty_points)


def get_active_squad_for_user(session: Session, user: User) -> Squad | None:
    membership = session.exec(
        select(SquadMember)
        .where(SquadMember.user_id == user.id)
        .order_by(SquadMember.joined_at.desc())
    ).first()
    if membership is None:
        return None
    squad = session.get(Squad, membership.squad_code)
    if squad is None or squad.status != "active":
        return None
    return squad


def create_squad_for_user(
    session: Session,
    user: User,
    restaurant: Restaurant,
    *,
    pickup_point_name: str | None = None,
    batch_slot: str = "dinner-batch",
) -> Squad:
    campus_id = user.campus_id or CAMPUSES[0]["id"]
    campus = next((c for c in CAMPUSES if c["id"] == campus_id), CAMPUSES[0])
    point_name = (
        (pickup_point_name or "").strip() or campus["pickup_points"][0]["name"]
    )

    squad = Squad(
        code=generate_squad_code(session),
        restaurant_id=restaurant.id,
        campus_id=campus["id"],
        pickup_point_name=point_name,
        batch_slot=batch_slot,
    )
    session.add(squad)
    session.commit()
    session.refresh(squad)

    host = SquadMember(
        squad_code=squad.code,
        user_id=user.id,
        name=user.display_name or user.username,
        is_host=True,
    )
    session.add(host)
    session.commit()
    session.refresh(host)

    squad.runner_member_id = host.id
    session.add(squad)
    session.commit()
    session.refresh(squad)
    return squad


@router.get("/{code}", response_model=SquadRead)
def get_squad(
    code: str,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    squad = get_squad_or_404(session, code)
    return serialize_squad(session, squad, user.loyalty_points)


@router.post("/{code}/join", response_model=SquadRead)
def join_squad(
    code: str,
    payload: SquadJoin,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    squad = get_squad_or_404(session, code)
    members = get_members(session, squad.code)
    display_name = payload.display_name.strip()

    existing = next((m for m in members if m.user_id == user.id), None)
    if existing is not None:
        return serialize_squad(session, squad, user.loyalty_points)

    # Claim a simulated member with the same name if one exists.
    claimable = next(
        (
            m
            for m in members
            if m.user_id is None and m.name.lower() == display_name.lower()
        ),
        None,
    )
    if claimable is not None:
        claimable.user_id = user.id
        session.add(claimable)
    else:
        session.add(
            SquadMember(
                squad_code=squad.code,
                user_id=user.id,
                name=display_name,
                is_host=False,
            )
        )
    session.commit()
    manager.notify(squad.code, {"type": "SQUAD_UPDATED"})
    return serialize_squad(session, squad, user.loyalty_points)


@router.patch("/{code}", response_model=SquadRead)
def update_squad(
    code: str,
    payload: SquadUpdate,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    squad = get_squad_or_404(session, code)
    get_membership(session, squad, user)
    data = payload.model_dump(exclude_unset=True)

    if "batch_slot" in data and data["batch_slot"] not in SLOT_IDS:
        raise HTTPException(status_code=400, detail="Unknown batch slot")
    if "pickup_point_name" in data and not (data["pickup_point_name"] or "").strip():
        raise HTTPException(status_code=400, detail="Pickup point name is required")
    if data.get("runner_member_id") is not None and not any(
        m.id == data["runner_member_id"] for m in get_members(session, squad.code)
    ):
        raise HTTPException(status_code=400, detail="Runner must be a squad member")
    if data.get("applied_offer_id") and session.get(Offer, data["applied_offer_id"]) is None:
        raise HTTPException(status_code=404, detail="Offer not found")
    if data.get("applied_reward_id") and data["applied_reward_id"] not in REWARD_IDS:
        raise HTTPException(status_code=400, detail="Unknown loyalty reward")
    if "restaurant_id" in data:
        restaurant = session.get(Restaurant, data["restaurant_id"])
        if restaurant is None:
            raise HTTPException(status_code=404, detail="Restaurant not found")
        if restaurant.id != squad.restaurant_id:
            members = get_members(session, squad.code)
            items_map = get_member_items(session, [m.id for m in members])
            for items in items_map.values():
                for item in items:
                    session.delete(item)
            squad.applied_offer_id = None

    for key, value in data.items():
        setattr(squad, key, value)
    session.add(squad)
    session.commit()
    session.refresh(squad)
    manager.notify(squad.code, {"type": "SQUAD_UPDATED"})
    return serialize_squad(session, squad, user.loyalty_points)


@router.post("/{code}/items", response_model=SquadRead)
def add_item(
    code: str,
    payload: SquadItemAdd,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    squad = get_squad_or_404(session, code)
    me = get_membership(session, squad, user)

    menu_item = session.get(MenuItem, payload.menu_item_id)
    if menu_item is None or menu_item.restaurant_id != squad.restaurant_id:
        raise HTTPException(
            status_code=404, detail="Menu item not found for this restaurant"
        )

    members = get_members(session, squad.code)
    target_id = payload.member_id or me.id
    if not any(m.id == target_id for m in members):
        raise HTTPException(status_code=404, detail="Member not found in MegaBatch")

    existing = session.exec(
        select(SquadItem).where(
            SquadItem.member_id == target_id,
            SquadItem.menu_item_id == menu_item.id,
        )
    ).first()
    if existing is not None:
        existing.qty += payload.qty
        session.add(existing)
    else:
        session.add(
            SquadItem(
                member_id=target_id,
                menu_item_id=menu_item.id,
                name=menu_item.name,
                price=menu_item.price,
                is_veg=menu_item.is_veg,
                qty=payload.qty,
            )
        )
    session.commit()
    manager.notify(squad.code, {"type": "SQUAD_UPDATED"})
    return serialize_squad(session, squad, user.loyalty_points)


@router.post("/{code}/basket", response_model=SquadRead)
def add_basket(
    code: str,
    payload: SquadBasketAdd,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    squad = get_squad_or_404(session, code)
    me = get_membership(session, squad, user)
    members = get_members(session, squad.code)

    resolved: list[tuple[MenuItem, int]] = []
    for entry in payload.items:
        menu_item = session.get(MenuItem, entry.menu_item_id)
        if menu_item is None or menu_item.restaurant_id != squad.restaurant_id:
            raise HTTPException(
                status_code=404, detail="Menu item not found for this restaurant"
            )
        resolved.append((menu_item, entry.qty))

    for index, (menu_item, qty) in enumerate(resolved):
        target = members[index % len(members)] if payload.distribute else me
        existing = session.exec(
            select(SquadItem).where(
                SquadItem.member_id == target.id,
                SquadItem.menu_item_id == menu_item.id,
            )
        ).first()
        if existing is not None:
            existing.qty += qty
            session.add(existing)
        else:
            session.add(
                SquadItem(
                    member_id=target.id,
                    menu_item_id=menu_item.id,
                    name=menu_item.name,
                    price=menu_item.price,
                    is_veg=menu_item.is_veg,
                    qty=qty,
                )
            )
    session.commit()
    manager.notify(squad.code, {"type": "SQUAD_UPDATED"})
    return serialize_squad(session, squad, user.loyalty_points)


def _get_squad_item(session: Session, squad: Squad, item_id: int) -> SquadItem:
    item = session.get(SquadItem, item_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Item not found")
    member = session.get(SquadMember, item.member_id)
    if member is None or member.squad_code != squad.code:
        raise HTTPException(status_code=404, detail="Item not found in this MegaBatch")
    return item


@router.patch("/{code}/items/{item_id}", response_model=SquadRead)
def update_item_qty(
    code: str,
    item_id: int,
    payload: SquadItemQty,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    squad = get_squad_or_404(session, code)
    get_membership(session, squad, user)
    item = _get_squad_item(session, squad, item_id)

    item.qty += payload.delta
    if item.qty <= 0:
        session.delete(item)
    else:
        session.add(item)
    session.commit()
    manager.notify(squad.code, {"type": "SQUAD_UPDATED"})
    return serialize_squad(session, squad, user.loyalty_points)


@router.delete("/{code}/items/{item_id}", response_model=SquadRead)
def delete_item(
    code: str,
    item_id: int,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    squad = get_squad_or_404(session, code)
    get_membership(session, squad, user)
    item = _get_squad_item(session, squad, item_id)
    session.delete(item)
    session.commit()
    manager.notify(squad.code, {"type": "SQUAD_UPDATED"})
    return serialize_squad(session, squad, user.loyalty_points)


def _add_demo_members(
    session: Session,
    squad: Squad,
    names: list[str],
    start_index: int = 0,
) -> None:
    menu = list(
        session.exec(select(MenuItem).where(MenuItem.restaurant_id == squad.restaurant_id))
    )
    existing_names = {m.name.lower() for m in get_members(session, squad.code)}
    added = 0
    for name in names:
        if name.lower() in existing_names:
            continue
        member = SquadMember(squad_code=squad.code, name=name, is_host=False)
        session.add(member)
        session.commit()
        session.refresh(member)
        for menu_item, qty in _pick_menu_items(menu, start_index + added):
            session.add(
                SquadItem(
                    member_id=member.id,
                    menu_item_id=menu_item.id,
                    name=menu_item.name,
                    price=menu_item.price,
                    is_veg=menu_item.is_veg,
                    qty=qty,
                )
            )
        added += 1
    session.commit()


@router.post("/{code}/simulate-friends", response_model=SquadRead)
def simulate_friends(
    code: str,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    squad = get_squad_or_404(session, code)
    get_membership(session, squad, user)
    _add_demo_members(session, squad, SIMULATED_FRIENDS)
    manager.notify(squad.code, {"type": "SQUAD_UPDATED"})
    return serialize_squad(session, squad, user.loyalty_points)


@router.post("/{code}/fill", response_model=SquadRead)
def fill_squad(
    code: str,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    squad = get_squad_or_404(session, code)
    get_membership(session, squad, user)
    needed = max(0, 6 - len(get_members(session, squad.code)))
    if needed:
        _add_demo_members(session, squad, FEAST_FRIEND_NAMES[:needed], start_index=needed)
    manager.notify(squad.code, {"type": "SQUAD_UPDATED"})
    return serialize_squad(session, squad, user.loyalty_points)


@router.post("/{code}/leave", status_code=204)
def leave_squad(
    code: str,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    squad = get_squad_or_404(session, code)
    member = get_membership(session, squad, user)
    squad_code = squad.code

    for item in get_member_items(session, [member.id]).get(member.id, []):
        session.delete(item)
    session.delete(member)
    session.commit()

    remaining = get_members(session, squad.code)
    if not remaining:
        session.delete(squad)
    else:
        if squad.runner_member_id == member.id:
            squad.runner_member_id = remaining[0].id
        if member.is_host:
            remaining[0].is_host = True
            session.add(remaining[0])
        session.add(squad)
    session.commit()
    manager.notify(squad_code, {"type": "SQUAD_UPDATED"})
    return Response(status_code=204)


@router.websocket("/{code}/ws")
async def squad_websocket(
    websocket: WebSocket,
    code: str,
    token: str = Query(default=""),
):
    squad_code = code.upper()
    try:
        user_id = _decode_token(token)
    except HTTPException:
        await websocket.close(code=1008)
        return

    with Session(engine) as session:
        squad = session.get(Squad, squad_code)
        member = session.exec(
            select(SquadMember).where(
                SquadMember.squad_code == squad_code,
                SquadMember.user_id == user_id,
            )
        ).first()

    if squad is None or member is None:
        await websocket.close(code=1008)
        return

    await manager.connect(websocket, squad_code)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket, squad_code)
    except Exception:  # noqa: BLE001 - drop broken sockets
        manager.disconnect(websocket, squad_code)
