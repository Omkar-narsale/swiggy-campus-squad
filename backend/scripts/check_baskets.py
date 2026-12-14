"""Generate AI baskets against the local catalog.

Usage:
    .venv\\Scripts\\python scripts\\check_baskets.py [budget] [students]
"""

import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

from sqlmodel import Session  # noqa: E402

from app.database import engine  # noqa: E402
from app.schemas import BasketRequest  # noqa: E402
from app.services.basket_ai import get_budget_baskets  # noqa: E402


async def main() -> None:
    budget = int(sys.argv[1]) if len(sys.argv) > 1 else 320
    students = int(sys.argv[2]) if len(sys.argv) > 2 else 2

    with Session(engine) as session:
        result = await get_budget_baskets(
            session,
            BasketRequest(
                budget=budget,
                student_count=students,
                food_preferences=["Spicy", "Filling"],
                craving_prompt="exam night",
            ),
        )

    print(f"source={result.source} demo_catalog={result.is_demo_catalog}")
    print(f"note={result.note}\n")
    for basket in result.baskets:
        print(f"{basket.restaurant} (₹{basket.total}, ₹{basket.per_person}/person)")
        for item in basket.items:
            print(f"  - {item.name}  ₹{item.price}")
        print(f"  reason: {basket.reason}\n")


if __name__ == "__main__":
    asyncio.run(main())
