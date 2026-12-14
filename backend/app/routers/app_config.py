from fastapi import APIRouter

from ..constants import (
    BATCH_PRICING_TIERS,
    BATCH_SLOTS,
    CAMPUSES,
    DEMAND_CATEGORIES,
    LOYALTY_REWARDS,
    RUNNER_INCENTIVE,
    SOLO_FEE_ASSUMPTION,
)
from ..schemas import (
    AppConfigRead,
    BatchPricingTier,
    BatchSlotConfig,
    CampusConfig,
    LoyaltyRewardConfig,
)

router = APIRouter(tags=["config"])


@router.get("/config", response_model=AppConfigRead)
def get_config():
    """All static UI configuration, served by the backend."""
    return AppConfigRead(
        campuses=[
            CampusConfig(id=c["id"], name=c["name"], short_name=c["short_name"])
            for c in CAMPUSES
        ],
        batch_slots=[BatchSlotConfig(**slot) for slot in BATCH_SLOTS],
        demand_categories=DEMAND_CATEGORIES,
        loyalty_rewards=[
            LoyaltyRewardConfig(**reward) for reward in LOYALTY_REWARDS
        ],
        batch_pricing_tiers=[
            BatchPricingTier(**tier) for tier in BATCH_PRICING_TIERS
        ],
        runner_incentive=RUNNER_INCENTIVE,
        solo_fee_assumption=SOLO_FEE_ASSUMPTION,
    )
