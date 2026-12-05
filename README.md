# FoodBridge — Smart Food Waste Management & Donation Platform

FoodBridge connects **hotels** with surplus food to **NGOs and ashrams**, and lets **volunteers**
collect and deliver it — with AI meal estimates, food-safety deadlines and live map tracking.

## Features

| Feature | Description |
|---|---|
| Hotel Registration | Hotels sign up and set up a donor profile with a map location |
| Food Donation | Post surplus food: quantity, servings, photo, prepared time, expiry deadline, pickup pin |
| NGO Registration | Ashrams and NGOs register and get a nearby-food radar |
| Live Food Listings | Public board of available food, with search and food-type filters |
| Location Tracking | Interactive Leaflet map + distance-sorted "nearby" list |
| Food Pickup | Volunteers accept approved pickups and verify delivery with a 4-digit code |
| Expiry Tracking | Live countdowns with Fresh / Urgent / Critical badges; expired food auto-delists |
| Admin Dashboard | Platform stats, user role management, donation moderation |
| AI features | Portion estimator, food-safety advisor, smart NGO matcher (gpt-5.2, with offline fallback) |

## Flow

Hotel posts → NGO claims → Hotel approves (gets reserved) → Volunteer accepts pickup →
Volunteer enters the NGO's 4-digit code → delivery completed and counted as meals rescued.

## Stack

- **Backend:** FastAPI + MongoDB (motor) + Pydantic v2 — `backend/`
- **Frontend:** Vite + React 19 + TypeScript + Tailwind v4 + shadcn/ui — `frontend/`
- **Auth:** Clerk (email + password, Google); roles stored in MongoDB
- **Maps:** Leaflet / react-leaflet with OpenStreetMap tiles

## Run locally

```bash
# backend
cd backend
cp .env.example .env        # fill in the values
pip install -r requirements.txt
python seed.py              # optional demo data (Mumbai)
uvicorn server:app --host 0.0.0.0 --port 8001 --reload

# frontend (proxies /api to :8001)
cd frontend
yarn install
yarn dev                    # http://localhost:3000
```

## Admin access

The first admin is whoever signs up with an email listed in `ADMIN_EMAIL` (verified email only).
No admin password is stored in the code.

## API overview (all under `/api`)

- Public: `GET /donations`, `GET /donations/{id}`, `GET /stats/public`
- Profile: `GET/PATCH /me`
- Donations: `POST /donations`, `GET /donations/mine`, `PATCH/DELETE /donations/{id}`
- Claims & pickups: `POST /donations/{id}/claims`, `GET /claims/mine`, `GET /pickups`,
  `POST /claims/{id}/approve|reject|pickup|complete|cancel`
- Admin: `GET /users`, `PATCH /users/{user_id}/role`, `GET /admin/donations`
- AI: `POST /ai/estimate-portions`, `POST /ai/safety-tips`, `POST /ai/match`
