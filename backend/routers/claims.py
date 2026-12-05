"""Pickup claim lifecycle:
NGO claims -> hotel donor approves -> volunteer accepts pickup -> code-verified delivery.
"""

import secrets
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException

from lib.db import db
from models.models import (
    ClaimCreate,
    ClaimOut,
    CompleteIn,
    PickupsPage,
    aware,
    new_id,
    utcnow,
)
from routers.users import effective_role, require_role

router = APIRouter()


def _out(doc: dict) -> ClaimOut:
    d = dict(doc)
    for field in ("created_at", "updated_at"):
        if d.get(field):
            d[field] = aware(d[field])
    return ClaimOut(**d)


async def _load_claim(claim_id: str) -> dict:
    claim = await db.claims.find_one({"id": claim_id})
    if claim is None:
        raise HTTPException(status_code=404, detail="Claim not found")
    return claim


def _refresh(doc: dict) -> dict:
    doc["updated_at"] = utcnow()
    return doc


@router.post("/donations/{donation_id}/claims", response_model=ClaimOut, status_code=201)
async def create_claim(donation_id: str, body: ClaimCreate, member: dict = Depends(require_role("ngo", "admin"))):
    donation = await db.donations.find_one({"id": donation_id})
    if donation is None:
        raise HTTPException(status_code=404, detail="Donation not found")
    if donation["status"] != "available" or aware(donation["expires_at"]) <= utcnow():
        raise HTTPException(status_code=409, detail="This listing is no longer available")
    dup = await db.claims.find_one(
        {
            "donation_id": donation_id,
            "ngo_id": member["user_id"],
            "status": {"$in": ["requested", "approved", "picked_up"]},
        }
    )
    if dup:
        raise HTTPException(status_code=409, detail="You already claimed this donation")

    now = utcnow()
    doc = {
        "id": new_id(),
        "donation_id": donation_id,
        "donation_title": donation["title"],
        "donor_id": donation["donor_id"],
        "donor_name": donation["donor_name"],
        "ngo_id": member["user_id"],
        "ngo_name": member.get("org_name") or "NGO partner",
        "volunteer_id": None,
        "volunteer_name": None,
        "status": "requested",
        "servings": body.servings or donation["servings"],
        "pickup_code": f"{secrets.randbelow(9000) + 1000}",
        "notes": body.notes,
        "pickup_address": donation["address"],
        "pickup_city": donation["city"],
        "pickup_lat": donation["lat"],
        "pickup_lng": donation["lng"],
        "created_at": now,
        "updated_at": now,
    }
    await db.claims.insert_one(doc)
    await db.donations.update_one(
        {"id": donation_id}, {"$inc": {"claim_count": 1}, "$set": {"updated_at": now}}
    )
    return _out(doc)


@router.get("/claims/mine", response_model=list[ClaimOut])
async def my_claims(member: dict = Depends(require_role("admin", "hotel", "ngo", "volunteer"))):
    role = effective_role(member["role"])
    query = {
        "hotel": {"donor_id": member["user_id"]},
        "ngo": {"ngo_id": member["user_id"]},
        "volunteer": {"volunteer_id": member["user_id"]},
        "admin": {},
    }[role]
    docs = await db.claims.find(query).sort("created_at", -1).to_list(300)
    return [_out(d) for d in docs]


@router.get("/pickups", response_model=PickupsPage)
async def pickups(member: dict = Depends(require_role("volunteer", "admin"))):
    open_claims = (
        await db.claims.find({"status": "approved", "volunteer_id": None})
        .sort("created_at", 1)
        .to_list(100)
    )
    active = (
        await db.claims.find({"status": "picked_up", "volunteer_id": member["user_id"]})
        .sort("created_at", -1)
        .to_list(100)
    )
    return PickupsPage(open=[_out(d) for d in open_claims], active=[_out(d) for d in active])


@router.post("/claims/{claim_id}/approve", response_model=ClaimOut)
async def approve_claim(claim_id: str, member: dict = Depends(require_role("hotel", "admin"))):
    claim = await _load_claim(claim_id)
    if member["role"] != "admin" and claim["donor_id"] != member["user_id"]:
        raise HTTPException(status_code=404, detail="Not found")
    if claim["status"] != "requested":
        raise HTTPException(status_code=409, detail="Only requested claims can be approved")
    await db.claims.update_one({"id": claim_id}, {"$set": _refresh({"status": "approved"})})
    await db.donations.update_one(
        {"id": claim["donation_id"]}, {"$set": _refresh({"status": "reserved"})}
    )
    # First approval wins: siblings stay requested -> cancelled.
    await db.claims.update_many(
        {"donation_id": claim["donation_id"], "id": {"$ne": claim_id}, "status": "requested"},
        {"$set": _refresh({"status": "cancelled"})},
    )
    return _out(await db.claims.find_one({"id": claim_id}))


@router.post("/claims/{claim_id}/reject", response_model=ClaimOut)
async def reject_claim(claim_id: str, member: dict = Depends(require_role("hotel", "admin"))):
    claim = await _load_claim(claim_id)
    if member["role"] != "admin" and claim["donor_id"] != member["user_id"]:
        raise HTTPException(status_code=404, detail="Not found")
    if claim["status"] not in ("requested", "approved"):
        raise HTTPException(status_code=409, detail="Only pending claims can be rejected")
    was_approved = claim["status"] == "approved"
    await db.claims.update_one({"id": claim_id}, {"$set": _refresh({"status": "cancelled"})})
    if was_approved:
        await db.donations.update_one(
            {"id": claim["donation_id"], "status": "reserved"},
            {"$set": _refresh({"status": "available"})},
        )
    return _out(await db.claims.find_one({"id": claim_id}))


@router.post("/claims/{claim_id}/pickup", response_model=ClaimOut)
async def accept_pickup(claim_id: str, member: dict = Depends(require_role("volunteer", "admin"))):
    claim = await _load_claim(claim_id)
    if claim["status"] != "approved":
        raise HTTPException(status_code=409, detail="Only approved pickups can be accepted")
    if claim.get("volunteer_id") not in (None, member["user_id"]):
        raise HTTPException(status_code=409, detail="Another volunteer already accepted this pickup")
    await db.claims.update_one(
        {"id": claim_id},
        {"$set": _refresh({
            "status": "picked_up",
            "volunteer_id": member["user_id"],
            "volunteer_name": member.get("org_name") or member.get("email") or "Volunteer",
        })},
    )
    return _out(await db.claims.find_one({"id": claim_id}))


@router.post("/claims/{claim_id}/complete", response_model=ClaimOut)
async def complete_pickup(claim_id: str, body: CompleteIn, member: dict = Depends(require_role("volunteer", "admin"))):
    claim = await _load_claim(claim_id)
    if claim["status"] != "picked_up":
        raise HTTPException(status_code=409, detail="Accept the pickup first")
    if member["role"] != "admin" and claim.get("volunteer_id") != member["user_id"]:
        raise HTTPException(status_code=404, detail="Not found")
    if body.code != claim["pickup_code"]:
        raise HTTPException(status_code=403, detail="Incorrect pickup code — ask the NGO for the 4-digit code")
    await db.claims.update_one({"id": claim_id}, {"$set": _refresh({"status": "completed"})})
    await db.donations.update_one(
        {"id": claim["donation_id"]}, {"$set": _refresh({"status": "completed"})}
    )
    return _out(await db.claims.find_one({"id": claim_id}))


@router.post("/claims/{claim_id}/cancel", response_model=ClaimOut)
async def cancel_claim(claim_id: str, member: dict = Depends(require_role("admin", "hotel", "ngo"))):
    claim = await _load_claim(claim_id)
    if member["role"] != "admin" and member["user_id"] not in (claim["ngo_id"], claim["donor_id"]):
        raise HTTPException(status_code=404, detail="Not found")
    if claim["status"] in ("completed", "cancelled"):
        raise HTTPException(status_code=409, detail="This claim is already closed")
    was_reserved = claim["status"] in ("approved", "picked_up")
    await db.claims.update_one({"id": claim_id}, {"$set": _refresh({"status": "cancelled"})})
    if was_reserved:
        await db.donations.update_one(
            {"id": claim["donation_id"], "status": "reserved"},
            {"$set": _refresh({"status": "available"})},
        )
    return _out(await db.claims.find_one({"id": claim_id}))
