"""AI Budget Basket engine (server-side).

Groq (default openai/gpt-oss-120b, configurable via GROQ_MODEL) generates
baskets when GROQ_API_KEY is configured; every response is validated against
the real menu. Without a key (or on any failure) a deterministic scoring engine
produces the baskets instead.
"""

import json
import logging
from typing import Any

import httpx
from sqlmodel import Session, select

from ..config import settings
from ..models import MenuItem
from ..schemas import BasketRequest, BasketResponse
from .catalog import catalog_source, visible_restaurants

logger = logging.getLogger(__name__)

GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions"

CRAVING_TAG_SYNONYMS = {
    "chai": ["late-night", "sweet"],
    "coffee": ["late-night", "sweet"],
    "caffeine": ["late-night"],
    "exam": ["late-night", "filling"],
    "all-nighter": ["late-night", "filling"],
    "night": ["late-night"],
    "protein": ["healthy", "filling"],
    "gym": ["healthy", "filling"],
    "salad": ["healthy"],
    "fit": ["healthy"],
    "dessert": ["sweet"],
    "cake": ["sweet"],
    "shake": ["sweet"],
    "hot": ["spicy"],
    "chilli": ["spicy"],
    "masala": ["spicy"],
    "heavy": ["filling"],
    "dinner": ["filling"],
}


def normalize_text(value: Any) -> str:
    return str(value or "").strip().lower()


def matches_dietary_restrictions(item: dict, restrictions: list[str]) -> bool:
    allergens = [str(a).lower() for a in item.get("allergens") or []]
    for restriction in (r.lower() for r in restrictions):
        if "dairy" in restriction and "dairy" in allergens:
            return False
        if "nut" in restriction and "nuts" in allergens:
            return False
        if "egg" in restriction and (
            "egg" in allergens or "egg" in item["name"].lower()
        ):
            return False
        if "gluten" in restriction and "gluten" in allergens:
            return False
        if "low spice" in restriction and item.get("spice_level") == "high":
            return False
        if "high protein" in restriction and (item.get("protein_grams") or 0) < 12:
            return False
    return True


def matches_veg_preference(item: dict, veg_preference: str) -> bool:
    if veg_preference == "veg":
        return item.get("is_veg") is True
    return True


def filter_catalog_for_basket(
    catalog: list[dict],
    *,
    budget: float,
    veg_preference: str = "all",
    cuisine_preference: str = "all",
    dietary_restrictions: list[str] | None = None,
) -> list[dict]:
    restrictions = dietary_restrictions or []
    filtered = []
    for rest in catalog:
        cuisine = normalize_text(cuisine_preference)
        if cuisine != "all" and not (
            normalize_text(rest["category"]) == cuisine
            or cuisine in normalize_text(rest["cuisine"])
        ):
            continue
        items = [
            item
            for item in rest["items"]
            if matches_veg_preference(item, veg_preference)
            and matches_dietary_restrictions(item, restrictions)
            and item["price"] <= budget
        ]
        if items:
            filtered.append({**rest, "items": items})
    return filtered


def extract_craving_keywords(text: str) -> tuple[list[str], list[str]]:
    words = [word for word in normalize_text(text).split() if len(word) >= 3]
    inferred: set[str] = set()
    for word in words:
        for key, tags in CRAVING_TAG_SYNONYMS.items():
            if key in word:
                inferred.update(tags)
    return words, sorted(inferred)


def recommend_basket_locally(
    catalog: list[dict],
    *,
    budget: float,
    student_count: int = 1,
    veg_preference: str = "all",
    cuisine_preference: str = "all",
    food_preferences: list[str] | None = None,
    dietary_restrictions: list[str] | None = None,
    craving_prompt: str = "",
    is_demo_catalog: bool = True,
) -> list[dict]:
    restrictions = dietary_restrictions or []
    normalized_moods = [m.lower() for m in (food_preferences or [])]
    craving_words, inferred_tags = extract_craving_keywords(craving_prompt)
    target_tags = set(normalized_moods) | set(inferred_tags)

    filtered_menus = filter_catalog_for_basket(
        catalog,
        budget=budget,
        veg_preference=veg_preference,
        cuisine_preference=cuisine_preference,
        dietary_restrictions=restrictions,
    )

    is_group = student_count > 1
    max_items = min(10, student_count + 2) if is_group else 3
    candidates = []

    for rest in filtered_menus:
        scored = []
        for item in rest["items"]:
            tags = [str(t).lower() for t in item.get("tags") or []]
            mood_matches = [tag for tag in tags if tag in target_tags]
            haystack = f"{item['name']} {item.get('description', '')} {rest['cuisine']}".lower()
            text_hits = sum(1 for word in craving_words if word in haystack)
            non_veg_boost = (
                12 if veg_preference == "non-veg" and not item.get("is_veg") else 0
            )
            score = (
                len(mood_matches) * 10
                + text_hits * 14
                + non_veg_boost
                + (2 if "filling" in tags else 0)
                + item["price"] / 100
            )
            scored.append({**item, "mood_matches": mood_matches, "score": score})

        scored.sort(key=lambda i: i["score"], reverse=True)

        picked: list[dict] = []
        current_total = 0.0
        for item in scored:
            if len(picked) >= max_items:
                break
            if current_total + item["price"] <= budget:
                picked.append(item)
                current_total += item["price"]

        if is_group and len(picked) < student_count:
            for item in scored:
                if len(picked) >= student_count:
                    break
                if current_total + item["price"] <= budget:
                    picked.append(item)
                    current_total += item["price"]

        if not picked:
            continue

        combo_score = sum(i["score"] for i in picked) + (
            current_total / max(1, budget)
        ) * (10 if is_group else 5)
        matched_moods = sorted({m for i in picked for m in i["mood_matches"]})
        per_person = round(current_total / max(1, student_count), 2)
        restriction_note = (
            f" Respects {', '.join(restrictions)}." if restrictions else ""
        )

        if is_group:
            reason = (
                f"Balanced {len(picked)}-item basket for {student_count} students "
                f"(~₹{per_person}/person) matching "
                f"{' & '.join(matched_moods) if matched_moods else rest['category']}."
                f"{restriction_note}"
            )
        else:
            reason = (
                f"{'Matches your ' + ' & '.join(matched_moods) + ' preference' if matched_moods else 'Top ' + rest['category'] + ' pick'} "
                f"at ₹{current_total} (₹{budget - current_total} under budget)."
                f"{restriction_note}"
            )

        candidates.append(
            {
                "id": f"{rest['id']}-basket",
                "restaurant_id": rest["id"],
                "restaurant": rest["name"],
                "category": rest["category"],
                "items": [
                    {
                        "id": i["id"],
                        "name": i["name"],
                        "price": i["price"],
                        "is_veg": i.get("is_veg", True),
                        "tags": i.get("tags") or [],
                        "protein_grams": i.get("protein_grams") or 0,
                    }
                    for i in picked
                ],
                "total": round(current_total, 2),
                "is_squad_feast": is_group,
                "squad_size": student_count,
                "per_person": per_person,
                "is_demo_catalog": is_demo_catalog,
                "reason": reason,
                "_score": combo_score,
            }
        )

    candidates.sort(key=lambda b: b["_score"], reverse=True)
    top = candidates[:3]
    for basket in top:
        basket.pop("_score", None)
    return top


def validate_baskets(
    raw_combos: Any,
    *,
    catalog: list[dict],
    budget: float,
    student_count: int,
    veg_preference: str,
    dietary_restrictions: list[str],
    is_demo_catalog: bool,
) -> list[dict]:
    if not isinstance(raw_combos, list):
        return []

    valid: list[dict] = []
    seen_restaurants: set[str] = set()
    is_group = student_count > 1

    for combo in raw_combos:
        if not isinstance(combo, dict):
            continue
        rest = next(
            (
                r
                for r in catalog
                if normalize_text(r["name"]) == normalize_text(combo.get("restaurant"))
            ),
            None,
        )
        if rest is None:
            continue

        matched: list[dict] = []
        for raw_item in combo.get("items") or []:
            item_name = raw_item if isinstance(raw_item, str) else (raw_item or {}).get("name")
            qty_raw = 1 if isinstance(raw_item, str) else (raw_item or {}).get("qty", 1)
            try:
                qty = max(1, min(6, int(qty_raw)))
            except (TypeError, ValueError):
                qty = 1
            menu_match = next(
                (
                    m
                    for m in rest["items"]
                    if normalize_text(m["name"]) == normalize_text(item_name)
                    and matches_veg_preference(m, veg_preference)
                    and matches_dietary_restrictions(m, dietary_restrictions)
                ),
                None,
            )
            if menu_match:
                copies = qty if is_group else 1
                for _ in range(copies):
                    matched.append(menu_match)

        if not matched:
            continue

        total = sum(m["price"] for m in matched)
        if total <= 0 or total > budget:
            continue
        if rest["id"] in seen_restaurants:
            continue
        seen_restaurants.add(rest["id"])

        valid.append(
            {
                "id": f"{rest['id']}-{len(valid) + 1}",
                "restaurant_id": rest["id"],
                "restaurant": rest["name"],
                "category": rest["category"],
                "items": [
                    {
                        "id": m["id"],
                        "name": m["name"],
                        "price": m["price"],
                        "is_veg": m.get("is_veg", True),
                        "tags": m.get("tags") or [],
                        "protein_grams": m.get("protein_grams") or 0,
                    }
                    for m in matched
                ],
                "total": round(total, 2),
                "is_squad_feast": is_group,
                "squad_size": student_count,
                "per_person": round(total / max(1, student_count), 2),
                "is_demo_catalog": is_demo_catalog,
                "reason": (
                    combo.get("reason").strip()
                    if isinstance(combo.get("reason"), str) and combo["reason"].strip()
                    else f"Curated {rest['name']} basket for {student_count} "
                    f"{'student' if student_count == 1 else 'students'} within ₹{budget}."
                ),
            }
        )
        if len(valid) == 3:
            break

    return valid


def load_basket_catalog(session: Session) -> tuple[list[dict], bool, str]:
    restaurants, is_mcp = visible_restaurants(session)
    catalog = []
    for rest in restaurants:
        items = session.exec(
            select(MenuItem).where(MenuItem.restaurant_id == rest.id)
        ).all()
        catalog.append(
            {
                "id": rest.id,
                "name": rest.name,
                "cuisine": rest.cuisine,
                "category": rest.category,
                "items": [
                    {
                        "id": item.id,
                        "name": item.name,
                        "price": item.price,
                        "is_veg": item.is_veg,
                        "tags": item.tags or [],
                        "allergens": item.allergens or [],
                        "spice_level": item.spice_level,
                        "protein_grams": item.protein_grams,
                        "description": item.description,
                    }
                    for item in items
                ],
            }
        )
    return catalog, is_mcp, catalog_source(is_mcp)[2]


async def _groq_baskets(
    filtered_menus: list[dict], params: BasketRequest
) -> list[dict] | None:
    if not settings.groq_api_key:
        return None

    compact_menu = [
        {
            "restaurant": rest["name"],
            "category": rest["category"],
            "items": [
                {
                    "name": item["name"],
                    "price": item["price"],
                    "veg": item["is_veg"],
                    "tags": item["tags"],
                    "proteinGrams": item["protein_grams"],
                }
                for item in rest["items"]
            ],
        }
        for rest in filtered_menus
    ]

    is_group = params.student_count > 1
    system_prompt = (
        "You are a practical Indian campus food planner. Given filtered restaurant menus, "
        f"recommend EXACTLY 3 single-restaurant baskets for {params.student_count} "
        + (
            "students (include enough items/qty for the group) "
            if is_group
            else "student (1 to 3 items) "
        )
        + f"where each basket total is strictly <= ₹{params.budget}. "
        'Reply ONLY with valid JSON matching: {"combos":[{"restaurant":"string",'
        '"items":[{"name":"string","price":number,"qty":1}],"total":number,'
        '"reason":"one clear sentence mentioning cost per person and preferences"}]}. '
        "Use exact restaurant and item names from the provided menu."
    )
    user_prompt = (
        f"Total Budget: ₹{params.budget}\n"
        f"Students: {params.student_count}\n"
        f"Dietary Preference: {params.veg_preference}\n"
        f"Cuisine Preference: {params.cuisine_preference}\n"
        f"Food Preferences: {', '.join(params.food_preferences) or 'Any'}\n"
        f"Dietary Restrictions: {', '.join(params.dietary_restrictions) or 'None'}\n"
        f"Extra Note: {params.craving_prompt.strip() or 'None'}\n\n"
        f"Filtered Menu Catalog:\n{json.dumps(compact_menu)}"
    )

    try:
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.post(
                GROQ_ENDPOINT,
                headers={
                    "Content-Type": "application/json",
                    "Authorization": f"Bearer {settings.groq_api_key}",
                },
                json={
                    "model": settings.groq_model,
                    "temperature": 0.35,
                    "max_tokens": settings.groq_max_tokens,
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                },
            )
        if response.status_code >= 400:
            logger.warning("Groq API error %s", response.status_code)
            return None
        content = (response.json().get("choices") or [{}])[0].get("message", {}).get(
            "content", ""
        )
        cleaned = content.strip()
        for prefix in ("```json", "```"):
            if cleaned.lower().startswith(prefix):
                cleaned = cleaned[len(prefix):]
        if cleaned.endswith("```"):
            cleaned = cleaned[:-3]
        return json.loads(cleaned.strip()).get("combos")
    except Exception as exc:  # noqa: BLE001 - fall back to the local engine
        logger.warning("Groq basket generation failed: %s", exc)
        return None


async def get_budget_baskets(session: Session, params: BasketRequest) -> BasketResponse:
    catalog, is_mcp, label = load_basket_catalog(session)
    is_demo_catalog = not is_mcp

    filtered = filter_catalog_for_basket(
        catalog,
        budget=params.budget,
        veg_preference=params.veg_preference,
        cuisine_preference=params.cuisine_preference,
        dietary_restrictions=params.dietary_restrictions,
    )
    if not filtered:
        return BasketResponse(
            baskets=[],
            source="local",
            is_demo_catalog=is_demo_catalog,
            catalog_label=label,
            note="No menu items match this budget, cuisine, and dietary filter. "
            "Try loosening a filter or increasing budget.",
        )

    local_kwargs = dict(
        budget=params.budget,
        student_count=params.student_count,
        veg_preference=params.veg_preference,
        cuisine_preference=params.cuisine_preference,
        food_preferences=params.food_preferences,
        dietary_restrictions=params.dietary_restrictions,
        craving_prompt=params.craving_prompt,
        is_demo_catalog=is_demo_catalog,
    )

    combos = await _groq_baskets(filtered, params)
    if combos:
        validated = validate_baskets(
            combos,
            catalog=catalog,
            budget=params.budget,
            student_count=params.student_count,
            veg_preference=params.veg_preference,
            dietary_restrictions=params.dietary_restrictions,
            is_demo_catalog=is_demo_catalog,
        )
        if validated:
            if len(validated) < 3:
                for fallback in recommend_basket_locally(catalog, **local_kwargs):
                    if len(validated) < 3 and not any(
                        v["restaurant_id"] == fallback["restaurant_id"]
                        for v in validated
                    ):
                        validated.append(fallback)
            return BasketResponse(
                baskets=validated,
                source="groq",
                is_demo_catalog=is_demo_catalog,
                catalog_label=label,
                note=f"Generated by Groq ({settings.groq_model})",
            )

    return BasketResponse(
        baskets=recommend_basket_locally(catalog, **local_kwargs),
        source="local",
        is_demo_catalog=is_demo_catalog,
        catalog_label=label,
        note=(
            "Rule-based fallback active (no GROQ_API_KEY configured)."
            if not settings.groq_api_key
            else "Groq unavailable — switched to the local engine."
        ),
    )
