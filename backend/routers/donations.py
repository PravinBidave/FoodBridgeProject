"""Food donation listings: create, public browse with distance sort, expiry tracking."""

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from lib.db import db
from models.models import (
    DonationCreate,
    DonationOut,
    DonationUpdate,
    PORTION_FACTOR,
    PublicStats,
    aware,
    haversine_km,
    new_id,
    utcnow,
)
from routers.users import IN_ENV, require_role

router = APIRouter()


async def expire_stale() -> None:
    """Lazy expiry: no cron needed — every listing read flips past-deadline food."""
    await db.donations.update_many(
        {"status": "available", "expires_at": {"$lt": utcnow()}},
        {"$set": {"status": "expired", "updated_at": utcnow()}},
    )


def _out(doc: dict, distance_km: float | None = None) -> DonationOut:
    d = dict(doc)
    for field in ("expires_at", "created_at", "prepared_at"):
        if d.get(field):
            d[field] = aware(d[field])
    d["distance_km"] = distance_km
    return DonationOut(**d)


async def _sum_servings(query: dict) -> int:
    result = db.donations.aggregate(
        [{"$match": query}, {"$group": {"_id": None, "total": {"$sum": "$servings"}}}]
    )
    docs = await result.to_list(1)
    return docs[0]["total"] if docs else 0


@router.get("/donations", response_model=list[DonationOut])
async def list_donations(
    lat: Optional[float] = None,
    lng: Optional[float] = None,
    radius_km: float = Query(default=50, gt=0, le=1000),
    food_type: Optional[str] = None,
    q: Optional[str] = None,
    limit: int = Query(default=60, ge=1, le=200),
):
    """Public live board. With lat/lng, results are nearest-first within radius."""
    await expire_stale()
    query: dict = {"status": "available", "expires_at": {"$gt": utcnow()}}
    if food_type:
        query["food_type"] = food_type
    if q:
        query["$or"] = [
            {"title": {"$regex": q, "$options": "i"}},
            {"donor_name": {"$regex": q, "$options": "i"}},
            {"city": {"$regex": q, "$options": "i"}},
        ]
    docs = await db.donations.find(query).sort("created_at", -1).to_list(300)
    items: list[DonationOut] = []
    for doc in docs:
        dist = None
        if lat is not None and lng is not None:
            dist = haversine_km(lat, lng, doc["lat"], doc["lng"])
            if dist > radius_km:
                continue
        items.append(_out(doc, dist))
    if lat is not None:
        items.sort(key=lambda d: d.distance_km if d.distance_km is not None else 1e9)
    return items[:limit]


@router.get("/donations/mine", response_model=list[DonationOut])
async def my_donations(member: dict = Depends(require_role("hotel", "admin"))):
    await expire_stale()
    docs = (
        await db.donations.find({"donor_id": member["user_id"]})
        .sort("created_at", -1)
        .to_list(200)
    )
    return [_out(d) for d in docs]


@router.post("/donations", response_model=DonationOut, status_code=201)
async def create_donation(body: DonationCreate, member: dict = Depends(require_role("hotel", "admin"))):
    now = utcnow()
    if aware(body.expires_at) <= now:
        raise HTTPException(status_code=422, detail="Expiry deadline must be in the future")
    if body.prepared_at and aware(body.prepared_at) > now:
        raise HTTPException(status_code=422, detail="Prepared time cannot be in the future")
    doc = body.model_dump()
    doc.update(
        {
            "id": new_id(),
            "donor_id": member["user_id"],
            "donor_name": member.get("org_name") or "FoodBridge partner",
            "status": "available",
            "claim_count": 0,
            "prepared_at": aware(body.prepared_at) if body.prepared_at else None,
            "expires_at": aware(body.expires_at),
            "created_at": now,
            "updated_at": now,
        }
    )
    if not doc["servings"]:
        doc["servings"] = max(1, round(doc["quantity_value"] * PORTION_FACTOR.get(doc["unit"], 3)))
    await db.donations.insert_one(doc)
    return _out(doc)


@router.get("/donations/{donation_id}", response_model=DonationOut)
async def get_donation(donation_id: str):
    doc = await db.donations.find_one({"id": donation_id})
    if doc is None:
        raise HTTPException(status_code=404, detail="Donation not found")
    return _out(doc)


@router.patch("/donations/{donation_id}", response_model=DonationOut)
async def update_donation(donation_id: str, body: DonationUpdate, member: dict = Depends(require_role("hotel", "admin"))):
    doc = await db.donations.find_one({"id": donation_id})
    if doc is None:
        raise HTTPException(status_code=404, detail="Donation not found")
    is_owner = doc["donor_id"] == member["user_id"]
    if not is_owner and member["role"] != "admin":
        raise HTTPException(status_code=404, detail="Not found")

    fields = {k: v for k, v in body.model_dump(exclude_unset=True).items() if v is not None}
    if "expires_at" in fields:
        fields["expires_at"] = aware(fields["expires_at"])
        if fields["expires_at"] <= utcnow():
            raise HTTPException(status_code=422, detail="Expiry deadline must be in the future")
    if fields.get("status") == "available" and aware(doc["expires_at"]) <= utcnow():
        raise HTTPException(status_code=422, detail="This listing already expired — post a fresh one")
    fields["updated_at"] = utcnow()
    await db.donations.update_one({"id": donation_id}, {"$set": fields})
    if fields.get("status") == "cancelled":
        await db.claims.update_many(
            {"donation_id": donation_id, "status": {"$in": ["requested", "approved"]}},
            {"$set": {"status": "cancelled", "updated_at": utcnow()}},
        )
    return _out(await db.donations.find_one({"id": donation_id}))


@router.delete("/donations/{donation_id}")
async def delete_donation(donation_id: str, admin: dict = Depends(require_role("admin"))):
    if (await db.donations.delete_one({"id": donation_id})).deleted_count == 0:
        raise HTTPException(status_code=404, detail="Not found")
    await db.claims.delete_many({"donation_id": donation_id})
    return {"deleted": donation_id}


@router.get("/admin/donations", response_model=list[DonationOut])
async def admin_donations(status: Optional[str] = None, admin: dict = Depends(require_role("admin"))):
    await expire_stale()
    query = {"status": status} if status else {}
    docs = await db.donations.find(query).sort("created_at", -1).to_list(300)
    return [_out(d) for d in docs]


@router.get("/stats/public", response_model=PublicStats)
async def public_stats():
    await expire_stale()
    now = utcnow()
    active_listings = await db.donations.count_documents({"status": "available", "expires_at": {"$gt": now}})
    meals_available = await _sum_servings({"status": "available", "expires_at": {"$gt": now}})
    meals_saved = await _sum_servings({"status": "completed"})
    hotels = await db.users.count_documents({"role": "hotel", **IN_ENV})
    ngos = await db.users.count_documents({"role": "ngo", **IN_ENV})
    volunteers = await db.users.count_documents({"role": "volunteer", **IN_ENV})
    return PublicStats(
        active_listings=active_listings,
        meals_available=meals_available,
        meals_saved=meals_saved,
        hotels=hotels,
        ngos=ngos,
        volunteers=volunteers,
    )
