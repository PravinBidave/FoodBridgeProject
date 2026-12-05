"""Idempotent demo seed — run: cd /app/backend && python seed.py"""

import asyncio
from datetime import timedelta

from lib.db import db, ensure_indexes
from models.models import utcnow

CITY = {"lat": 19.0760, "lng": 72.8777}  # Mumbai

HOTEL_1 = "seed-hotel-1"
HOTEL_2 = "seed-hotel-2"
NGO_1 = "seed-ngo-1"
NGO_2 = "seed-ngo-2"
VOLUNTEER_1 = "seed-volunteer-1"

PHOTOS = {
    "cooked_meals": "https://images.unsplash.com/photo-1555244162-803834f70033?crop=entropy&cs=srgb&fm=jpg&q=85",
    "baked_goods": "https://images.unsplash.com/photo-1662982693758-f69fcb81e7d2?crop=entropy&cs=srgb&fm=jpg&q=85",
    "fruits_veg": "https://images.unsplash.com/photo-1593113616828-6f22bca04804?crop=entropy&cs=srgb&fm=jpg&q=85",
    "packaged": "https://images.unsplash.com/photo-1777427676365-d84b81691767?crop=entropy&cs=srgb&fm=jpg&q=85",
}

SEED_USERS = [
    {
        "user_id": HOTEL_1, "email": "grandmonarch@example.com", "role": "hotel",
        "org_name": "Grand Monarch Hotel", "contact_name": "Rohit Malhotra",
        "phone": "+91 98200 11223", "city": "Mumbai",
        "address": "12 Marine Drive, Nariman Point", "lat": 19.0760, "lng": 72.8777,
    },
    {
        "user_id": HOTEL_2, "email": "raintree@example.com", "role": "hotel",
        "org_name": "The Raintree Banquet Hall", "contact_name": "Sana Qureshi",
        "phone": "+91 98200 44556", "city": "Mumbai",
        "address": "88 Hill Road, Bandra West", "lat": 19.0600, "lng": 72.8320,
    },
    {
        "user_id": NGO_1, "email": "ananda@example.com", "role": "ngo",
        "org_name": "Ananda Ashram Seva Trust", "contact_name": "Swami Devanand",
        "phone": "+91 98201 22334", "city": "Mumbai",
        "address": "5 Ashram Lane, Powai", "lat": 19.1176, "lng": 72.9060,
    },
    {
        "user_id": NGO_2, "email": "hopekitchen@example.com", "role": "ngo",
        "org_name": "Hope Kitchen Foundation", "contact_name": "Meera Iyer",
        "phone": "+91 98202 55667", "city": "Mumbai",
        "address": "21 Shelter Street, Dadar", "lat": 19.0183, "lng": 72.8435,
    },
    {
        "user_id": VOLUNTEER_1, "email": "vikram@example.com", "role": "volunteer",
        "org_name": "Vikram Shah", "contact_name": "Vikram Shah",
        "phone": "+91 98203 77889", "city": "Mumbai",
        "address": "Fort area pickup hub", "lat": 18.9330, "lng": 72.8320,
    },
]


def _donation(**kw) -> dict:
    now = utcnow()
    base = {
        "id": kw.pop("id"),
        "donor_id": kw.pop("donor_id"),
        "donor_name": kw.pop("donor_name"),
        "description": "",
        "servings": 0,
        "photo_url": None,
        "prepared_at": now - timedelta(hours=2),
        "status": "available",
        "claim_count": 0,
        "city": "Mumbai",
        "created_at": now - timedelta(hours=1),
        "updated_at": now,
    }
    base.update(kw)
    return base


SEED_DONATIONS = [
    _donation(
        id="seed-don-1", donor_id=HOTEL_1, donor_name="Grand Monarch Hotel",
        title="Grand banquet surplus — North Indian dinner", food_type="cooked_meals",
        quantity_value=18, unit="kg", servings=72, photo_url=PHOTOS["cooked_meals"],
        description="Freshly prepared banquet buffet: paneer, dal, rice, roti. Sealed in food-grade trays.",
        expires_at=utcnow() + timedelta(hours=5), lat=19.0760, lng=72.8777,
        address="12 Marine Drive, Nariman Point",
    ),
    _donation(
        id="seed-don-2", donor_id=HOTEL_1, donor_name="Grand Monarch Hotel",
        title="Continental breakfast buffet leftovers", food_type="cooked_meals",
        quantity_value=12, unit="kg", servings=48, photo_url=PHOTOS["cooked_meals"],
        description="Breads, eggs, fruits, cereals from the morning buffet.",
        expires_at=utcnow() + timedelta(hours=2, minutes=30), lat=19.0755, lng=72.8790,
        address="12 Marine Drive, Nariman Point",
    ),
    _donation(
        id="seed-don-3", donor_id=HOTEL_2, donor_name="The Raintree Banquet Hall",
        title="Fresh bakery baskets — croissants & breads", food_type="baked_goods",
        quantity_value=5, unit="boxes", servings=30, photo_url=PHOTOS["baked_goods"],
        description="This morning's bakery baskets, still in sealed packaging.",
        expires_at=utcnow() + timedelta(minutes=55), lat=19.0600, lng=72.8320,
        address="88 Hill Road, Bandra West",
    ),
    _donation(
        id="seed-don-4", donor_id=HOTEL_2, donor_name="The Raintree Banquet Hall",
        title="Vegetable & fruit crates", food_type="fruits_veg",
        quantity_value=25, unit="kg", servings=40, photo_url=PHOTOS["fruits_veg"],
        description="Surplus produce crates from the weekend kitchen order.",
        expires_at=utcnow() + timedelta(hours=20), lat=19.0612, lng=72.8330,
        address="88 Hill Road, Bandra West",
    ),
    _donation(
        id="seed-don-5", donor_id=HOTEL_2, donor_name="The Raintree Banquet Hall",
        title="Packaged snacks & juice cartons", food_type="packaged",
        quantity_value=40, unit="boxes", servings=60, photo_url=PHOTOS["packaged"],
        description="Unopened snack boxes and juice cartons from a corporate event.",
        expires_at=utcnow() + timedelta(hours=48), lat=19.0596, lng=72.8300,
        address="88 Hill Road, Bandra West", status="reserved",
    ),
    _donation(
        id="seed-don-6", donor_id=HOTEL_1, donor_name="Grand Monarch Hotel",
        title="Buffet surplus — South Indian dinner", food_type="cooked_meals",
        quantity_value=10, unit="kg", servings=40, photo_url=PHOTOS["cooked_meals"],
        description="Idli, dosa batter, sambar from last night's South Indian night.",
        expires_at=utcnow() - timedelta(hours=3), lat=19.0765, lng=72.8780,
        address="12 Marine Drive, Nariman Point", status="expired",
    ),
    _donation(
        id="seed-don-7", donor_id=HOTEL_2, donor_name="The Raintree Banquet Hall",
        title="Wedding hall surplus — Gujarati thali", food_type="cooked_meals",
        quantity_value=22, unit="kg", servings=88, photo_url=PHOTOS["cooked_meals"],
        description="Delivered and served by volunteers. Thank you!",
        expires_at=utcnow() - timedelta(hours=6), lat=19.0605, lng=72.8325,
        address="88 Hill Road, Bandra West", status="completed",
    ),
]

SEED_CLAIMS = [
    {
        "id": "seed-claim-1", "donation_id": "seed-don-7",
        "donation_title": "Wedding hall surplus — Gujarati thali",
        "donor_id": HOTEL_2, "donor_name": "The Raintree Banquet Hall",
        "ngo_id": NGO_1, "ngo_name": "Ananda Ashram Seva Trust",
        "volunteer_id": VOLUNTEER_1, "volunteer_name": "Vikram Shah",
        "status": "completed", "servings": 88, "pickup_code": "4821",
        "notes": "Dinner service at the ashram — all 88 meals distributed.",
        "pickup_address": "88 Hill Road, Bandra West", "pickup_city": "Mumbai",
        "pickup_lat": 19.0605, "pickup_lng": 72.8325,
        "created_at": utcnow() - timedelta(hours=8), "updated_at": utcnow() - timedelta(hours=5),
    },
    {
        "id": "seed-claim-2", "donation_id": "seed-don-5",
        "donation_title": "Packaged snacks & juice cartons",
        "donor_id": HOTEL_2, "donor_name": "The Raintree Banquet Hall",
        "ngo_id": NGO_2, "ngo_name": "Hope Kitchen Foundation",
        "volunteer_id": None, "volunteer_name": None,
        "status": "approved", "servings": 60, "pickup_code": "7315",
        "notes": "We can send a van any time this evening.",
        "pickup_address": "88 Hill Road, Bandra West", "pickup_city": "Mumbai",
        "pickup_lat": 19.0596, "pickup_lng": 72.8300,
        "created_at": utcnow() - timedelta(hours=2), "updated_at": utcnow() - timedelta(hours=1),
    },
]


async def seed() -> None:
    if await db.users.count_documents({"user_id": {"$in": [u["user_id"] for u in SEED_USERS]}}) >= len(SEED_USERS):
        print("Seed data already present — nothing to do.")
        return
    await db.users.insert_many(SEED_USERS)
    await db.donations.insert_many(SEED_DONATIONS)
    await db.claims.insert_many(SEED_CLAIMS)
    await ensure_indexes()
    print(f"Seeded {len(SEED_USERS)} demo accounts, {len(SEED_DONATIONS)} donations, {len(SEED_CLAIMS)} claims.")


if __name__ == "__main__":
    asyncio.run(seed())
