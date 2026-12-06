"""AI features on the Emergent LLM (gpt-5.2): portion estimation, food-safety advice,
donor-NGO smart matching. Every endpoint degrades to a deterministic heuristic if the
LLM is unavailable — the UI must never dead-end on an inference failure."""

import json
import os
# import secrets
from openai import AsyncOpenAI
# from emergentintegrations.llm.chat import LlmChat, UserMessage
from fastapi import APIRouter, Depends

from lib.db import db
from models.models import (
    MatchIn,
    MatchItem,
    MatchOut,
    PortionIn,
    PortionOut,
    PORTION_FACTOR,
    SAFE_HOURS,
    SAFETY_TIPS,
    SafetyIn,
    SafetyOut,
    aware,
    haversine_km,
    utcnow,
)
from routers.users import IN_ENV, current_member

router = APIRouter()

SYSTEM = (
    "You are FoodBridge's food-rescue assistant for hotels, NGOs and volunteers. "
    "Reply with strict JSON only — no markdown, no code fences."
)
MODEL = ("openai", "gpt-5.2")


# def _chat() -> LlmChat:
#     return (
#         LlmChat(
#             api_key=os.environ.get("EMERGENT_LLM_KEY", ""),
#             session_id=f"fb-{secrets.token_hex(6)}",
#             system_message=SYSTEM,
#         )
#         .with_model(MODEL[0], MODEL[1])
#     )


async def _ask(prompt: str) -> dict | None:
    api_key = os.environ.get("OPENAI_API_KEY")

    if not api_key:
        return None

    try:
        async with AsyncOpenAI(
            api_key=api_key,
            timeout=20.0
        ) as client:

            response = await client.responses.create(
                model=os.environ.get("OPENAI_MODEL", "gpt-5.2"),
                instructions=SYSTEM,
                input=prompt
            )

        raw = response.output_text.strip()

        if raw.startswith("```"):
            raw = raw.strip("`").removeprefix("json").strip()

        data = json.loads(raw)

        return data if isinstance(data, dict) else None

    except Exception as e:
        print(f"AI unavailable, using fallback: {e}")
        return None

# async def _ask(prompt: str) -> dict | None:
#     if not os.environ.get("EMERGENT_LLM_KEY"):
#         return None
#     try:
#         raw = await _chat().send_message(UserMessage(text=prompt))
#         raw = raw.strip()
#         if raw.startswith("```"):
#             raw = raw.strip("`").removeprefix("json").strip()
#         data = json.loads(raw)
#         return data if isinstance(data, dict) else None
#     except Exception:
#         return None  # fall back to the heuristic below


@router.post("/ai/estimate-portions", response_model=PortionOut)
async def estimate_portions(body: PortionIn, member: dict = Depends(current_member)):
    """AI meal-count estimator: how many people a surplus quantity can serve."""
    heuristic = max(1, round(body.quantity_value * PORTION_FACTOR.get(body.unit, 3)))
    data = await _ask(
        f"A food donor has surplus food to donate. Item: \"{body.description or 'mixed surplus food'}\". "
        f"Quantity: {body.quantity_value} {body.unit}. Estimate how many people it can realistically serve. "
        'Reply JSON: {"servings": <integer>, "rationale": "<max 25 words>"}'
    )
    if data and isinstance(data.get("servings"), (int, float)) and data["servings"] > 0:
        return PortionOut(
            servings=max(1, round(data["servings"])),
            rationale=str(data.get("rationale", "AI estimate"))[:200],
        )
    return PortionOut(servings=heuristic, rationale="Estimated from quantity with the offline heuristic (AI unavailable).")


@router.post("/ai/safety-tips", response_model=SafetyOut)
async def safety_tips(body: SafetyIn, member: dict = Depends(current_member)):
    """AI food-safety advisor: a safe consumption window plus handling tips."""
    now = utcnow()
    hours_left = max(0.0, (aware(body.expires_at) - now).total_seconds() / 3600)
    cooked_hours_ago = (
        round((now - aware(body.prepared_at)).total_seconds() / 3600, 1) if body.prepared_at else None
    )
    fallback_safe = min(SAFE_HOURS.get(body.food_type, 6), max(1.0, hours_left))
    data = await _ask(
        f"Food type: {body.food_type}. Cooked {cooked_hours_ago if cooked_hours_ago is not None else 'unknown'} hours ago. "
        f"Hours until the posted expiry deadline: {round(hours_left, 1)}. "
        "It will be transported and served to people in need. Give the safe consumption window and handling tips. "
        'Reply JSON: {"safe_hours": <number, max hours food stays safe from now>, '
        '"tips": ["<short imperative tip>", "<tip>", "<tip>"]}'
    )
    if data and isinstance(data.get("safe_hours"), (int, float)) and isinstance(data.get("tips"), list) and data["tips"]:
        return SafetyOut(
            safe_hours=max(0.5, min(float(data["safe_hours"]), 72.0)),
            tips=[str(t)[:160] for t in data["tips"]][:5],
        )
    return SafetyOut(safe_hours=fallback_safe, tips=SAFETY_TIPS)


@router.post("/ai/match", response_model=MatchOut)
async def smart_match(body: MatchIn, member: dict = Depends(current_member)):
    """Smart matcher: nearest verified NGOs, each with an AI-written fit reason."""
    ngos = await db.users.find({"role": "ngo", **IN_ENV}).to_list(200)
    scored = []
    for ngo in ngos:
        if ngo.get("lat") is None or ngo.get("lng") is None or ngo["user_id"] == member["user_id"]:
            continue
        dist = haversine_km(body.lat, body.lng, ngo["lat"], ngo["lng"])
        scored.append((dist, ngo))
    scored.sort(key=lambda pair: pair[0])
    nearest = scored[:5]

    if not nearest:
        return MatchOut(matches=[])

    listing = "\n".join(
        f'- user_id: {ngo["user_id"]} | {ngo.get("org_name", "")} ({ngo.get("city", "")}) | {dist:.1f} km away'
        for dist, ngo in nearest
    )
    data = await _ask(
        f"A donor at {body.lat:.4f}, {body.lng:.4f} has {body.food_type or 'surplus food'} to donate. "
        f"Nearby verified NGO partners:\n{listing}\n"
        f"For each NGO write a one-sentence reason why they are a good pickup partner (distance, city fit). "
        'Reply JSON: {"matches": [{"user_id": "<id>", "reason": "<max 20 words>"}]}'
    )
    reasons = {m.get("user_id"): str(m.get("reason", "")) for m in data.get("matches", [])} if data else {}

    matches = []
    for dist, ngo in nearest[: body.limit]:
        reason = reasons.get(ngo["user_id"], "")
        if not reason:
            reason = f"Verified partner {dist:.1f} km away, serving {ngo.get('city', 'the area')}."
        matches.append(
            MatchItem(
                user_id=ngo["user_id"],
                org_name=ngo.get("org_name", ""),
                city=ngo.get("city", ""),
                distance_km=dist,
                reason=reason[:200],
            )
        )
    return MatchOut(matches=matches)
