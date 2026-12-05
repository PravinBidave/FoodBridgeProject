"""Pydantic v2 models + shared helpers for the FoodBridge API.

Every response model here has a hand-written TS mirror in
frontend/src/lib/types.ts — keep the two in sync in the same edit.
"""

import math
import uuid
from datetime import datetime, timezone
from typing import Literal, Optional

from pydantic import BaseModel, Field


def new_id() -> str:
    return str(uuid.uuid4())


def utcnow() -> datetime:
    """Aware UTC now — store aware datetimes so JS `new Date(...)` parses them."""
    return datetime.now(timezone.utc)


def aware(dt: datetime) -> datetime:
    """Motor hands back naive UTC datetimes — re-anchor before serialising."""
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    rad = math.pi / 180.0
    p1, p2 = lat1 * rad, lat2 * rad
    dp, dl = (lat2 - lat1) * rad, (lng2 - lng1) * rad
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * 6371.0 * math.asin(math.sqrt(a)), 2)


PORTION_FACTOR = {"kg": 4, "trays": 8, "boxes": 6, "litres": 5, "plates": 1}

# Offline fallbacks for the AI endpoints (used when the LLM is unavailable).
SAFE_HOURS = {
    "cooked_meals": 4, "dairy": 3, "baked_goods": 24, "fruits_veg": 12,
    "packaged": 48, "beverages": 12, "other": 6,
}
SAFETY_TIPS = [
    "Keep cold food below 5°C and hot food above 60°C until handover.",
    "Pack in clean, food-grade sealed containers before transport.",
    "Label containers with the cook time and use-by time.",
    "Hand over within the safe window — never after the expiry deadline.",
]


class ProfileIn(BaseModel):
    role: Literal["hotel", "ngo", "volunteer"]
    org_name: str = Field(min_length=2, max_length=120)
    contact_name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=6, max_length=20)
    city: str = Field(min_length=2, max_length=80)
    address: str = Field(min_length=4, max_length=300)
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)


class MeOut(BaseModel):
    user_id: str
    email: str = ""
    role: str
    org_name: Optional[str] = None
    contact_name: Optional[str] = None
    phone: Optional[str] = None
    city: Optional[str] = None
    address: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None
    created_at: Optional[datetime] = None


class UserRow(BaseModel):
    user_id: str
    email: str = ""
    role: str
    org_name: Optional[str] = None
    contact_name: Optional[str] = None
    city: Optional[str] = None
    phone: Optional[str] = None
    created_at: Optional[datetime] = None


class UsersPage(BaseModel):
    roles: list[str]
    users: list[UserRow]


class RoleIn(BaseModel):
    role: Literal["admin", "hotel", "ngo", "volunteer"]


class DonationCreate(BaseModel):
    title: str = Field(min_length=3, max_length=140)
    description: str = Field(default="", max_length=1000)
    food_type: Literal["cooked_meals", "baked_goods", "fruits_veg", "packaged", "beverages", "dairy", "other"]
    quantity_value: float = Field(gt=0, le=10000)
    unit: Literal["kg", "trays", "boxes", "litres", "plates"] = "kg"
    servings: Optional[int] = Field(default=None, ge=0)
    photo_url: Optional[str] = None
    prepared_at: Optional[datetime] = None
    expires_at: datetime
    address: str = Field(min_length=4, max_length=300)
    city: str = Field(min_length=2, max_length=80)
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)


class DonationUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=3, max_length=140)
    description: Optional[str] = None
    quantity_value: Optional[float] = Field(default=None, gt=0)
    unit: Optional[Literal["kg", "trays", "boxes", "litres", "plates"]] = None
    servings: Optional[int] = Field(default=None, ge=0)
    photo_url: Optional[str] = None
    expires_at: Optional[datetime] = None
    status: Optional[Literal["available", "cancelled"]] = None


class DonationOut(BaseModel):
    id: str
    donor_id: str
    donor_name: str
    title: str
    description: str = ""
    food_type: str
    quantity_value: float
    unit: str
    servings: int
    photo_url: Optional[str] = None
    prepared_at: Optional[datetime] = None
    expires_at: datetime
    status: str
    lat: float
    lng: float
    address: str
    city: str
    created_at: datetime
    claim_count: int = 0
    distance_km: Optional[float] = None


class ClaimCreate(BaseModel):
    servings: Optional[int] = Field(default=None, ge=1)
    notes: str = Field(default="", max_length=500)


class CompleteIn(BaseModel):
    code: str = Field(min_length=4, max_length=4)


class ClaimOut(BaseModel):
    id: str
    donation_id: str
    donation_title: str
    donor_id: str
    donor_name: str
    ngo_id: str
    ngo_name: str
    volunteer_id: Optional[str] = None
    volunteer_name: Optional[str] = None
    status: str
    servings: int
    pickup_code: str
    notes: str = ""
    pickup_address: str
    pickup_city: str
    pickup_lat: float
    pickup_lng: float
    created_at: datetime
    updated_at: datetime


class PickupsPage(BaseModel):
    open: list[ClaimOut]
    active: list[ClaimOut]


class PublicStats(BaseModel):
    active_listings: int
    meals_available: int
    meals_saved: int
    hotels: int
    ngos: int
    volunteers: int


class PortionIn(BaseModel):
    description: str = Field(default="", max_length=600)
    quantity_value: float = Field(gt=0)
    unit: str


class PortionOut(BaseModel):
    servings: int
    rationale: str


class SafetyIn(BaseModel):
    food_type: str
    prepared_at: Optional[datetime] = None
    expires_at: datetime


class SafetyOut(BaseModel):
    safe_hours: float
    tips: list[str]


class MatchIn(BaseModel):
    lat: float
    lng: float
    food_type: Optional[str] = None
    limit: int = Field(default=3, ge=1, le=5)


class MatchItem(BaseModel):
    user_id: str
    org_name: str
    city: str
    distance_km: float
    reason: str


class MatchOut(BaseModel):
    matches: list[MatchItem]


class NgoSummary(BaseModel):
    user_id: str
    org_name: str
    city: str
    lat: Optional[float] = None
    lng: Optional[float] = None
