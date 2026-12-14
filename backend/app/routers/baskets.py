from fastapi import APIRouter, Depends
from sqlmodel import Session

from ..auth import get_current_user
from ..database import get_session
from ..models import User
from ..schemas import BasketRequest, BasketResponse
from ..services.basket_ai import get_budget_baskets

router = APIRouter(prefix="/baskets", tags=["baskets"])


@router.post("/recommend", response_model=BasketResponse)
async def recommend_baskets(
    payload: BasketRequest,
    _user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    return await get_budget_baskets(session, payload)
