"""Identity + roles: current_member dependency, profile onboarding, admin user management.

Roles are code (ROLES); each person's role is data (users.role). The first admin is
whoever signs up with a verified email in ADMIN_EMAIL. Everyone else starts "pending"
and picks hotel/ngo/volunteer during onboarding.
"""

import os

import requests
from fastapi import APIRouter, Depends, HTTPException

from clerk_auth import require_user
from lib.db import db
from models.models import MeOut, ProfileIn, RoleIn, UserRow, UsersPage, utcnow

router = APIRouter()

# The role list ships as code on every publish — never store it in the database.
ROLES = ["admin", "hotel", "ngo", "volunteer"]
RANK = {r: len(ROLES) - i for i, r in enumerate(ROLES)}
RETIRED_ROLES: dict[str, str] = {}

# Which Clerk instance signed the person in: the first publish copies preview users into Live.
ENV = "live" if os.environ.get("CLERK_PUBLISHABLE_KEY", "").startswith("pk_live_") else "preview"
IN_ENV = {"env": {"$in": [ENV, None]}}


def effective_role(role) -> str:
    role = RETIRED_ROLES.get(role or "", role or "")
    if role in ROLES:
        return role
    return role if role == "pending" else "pending"


def _clerk_headers() -> dict:
    return {
        "Authorization": f"Bearer {os.environ['CLERK_SECRET_KEY']}",
        "User-Agent": "emergent-app",
    }


def _is_admin_email(user_id: str) -> bool:
    """One Clerk lookup on first sign-in — never per request. Verified emails only."""
    admins = {e.strip().lower() for e in os.environ.get("ADMIN_EMAIL", "").split(",") if e.strip()}
    r = requests.get(f"https://api.clerk.com/v1/users/{user_id}", timeout=10, headers=_clerk_headers())
    r.raise_for_status()
    return any(
        e["email_address"].lower() in admins and (e.get("verification") or {}).get("status") == "verified"
        for e in r.json().get("email_addresses", [])
    )


def _primary_email(user_id: str) -> str:
    try:
        r = requests.get(f"https://api.clerk.com/v1/users/{user_id}", timeout=10, headers=_clerk_headers())
        r.raise_for_status()
        emails = r.json().get("email_addresses", [])
        return emails[0]["email_address"] if emails else ""
    except Exception:
        return ""


async def current_member(user: dict = Depends(require_user)) -> dict:
    """The signed-in app user: created on first sign-in, admin only via ADMIN_EMAIL."""
    uid = user["user_id"]
    member = await db.users.find_one({"user_id": uid})
    if member is None:
        role = "admin" if _is_admin_email(uid) else "pending"
        doc = {
            "user_id": uid,
            "email": _primary_email(uid),
            "role": role,
            "env": ENV,
            "created_at": utcnow(),
        }
        await db.users.insert_one(doc)
        member = doc
    updates = {}
    if member.get("env") != ENV:
        updates["env"] = ENV
    if not member.get("role"):
        # A user from before roles existed, or with a role the code doesn't know.
        updates["role"] = "admin" if _is_admin_email(uid) else "pending"
    if updates:
        await db.users.update_one({"user_id": uid}, {"$set": updates})
        member = await db.users.find_one({"user_id": uid})
    return member | {"env": ENV}


def require_role(*roles: str):
    async def check(member: dict = Depends(current_member)) -> dict:
        if effective_role(member.get("role")) not in roles:
            raise HTTPException(status_code=403, detail="Not allowed")
        return member
    return check


@router.get("/me", response_model=MeOut)
async def get_me(member: dict = Depends(current_member)):
    return member


@router.patch("/me", response_model=MeOut)
async def update_me(body: ProfileIn, member: dict = Depends(current_member)):
    role = effective_role(member["role"])
    if role == "pending":
        pass  # onboarding: role is chosen once here
    elif role == "admin":
        pass  # admins may update contact details but never change their role here
    elif body.role != member["role"]:
        raise HTTPException(status_code=403, detail="Role is already set")

    fields = body.model_dump()
    if role != "pending":
        fields.pop("role", None)
    await db.users.update_one({"user_id": member["user_id"]}, {"$set": fields})
    return await db.users.find_one({"user_id": member["user_id"]})


@router.get("/users", response_model=UsersPage)
async def list_users(admin: dict = Depends(require_role("admin"))):
    people = await db.users.find(IN_ENV).sort("created_at", -1).to_list(500)
    return {"roles": ROLES, "users": [UserRow(**p) for p in people]}


@router.patch("/users/{user_id}/role")
async def set_role(user_id: str, body: RoleIn, admin: dict = Depends(require_role("admin"))):
    if body.role not in ROLES or RANK[body.role] > RANK[admin["role"]]:
        raise HTTPException(status_code=403, detail="Not allowed")
    target = await db.users.find_one({"user_id": user_id, **IN_ENV})
    if target is None:
        raise HTTPException(status_code=404, detail="Not found")
    if (
        effective_role(target.get("role")) == "admin"
        and body.role != "admin"
        and await db.users.count_documents({"role": "admin", **IN_ENV}) <= 1
    ):
        raise HTTPException(status_code=409, detail="Keep at least one admin")
    await db.users.update_one({"user_id": user_id}, {"$set": {"role": body.role}})
    return {"user_id": user_id, "role": body.role}


@router.get("/ngos", response_model=list[dict])
async def list_ngos(member: dict = Depends(require_user)):
    """Verified NGO partners (for the smart matcher and directories)."""
    docs = await db.users.find({"role": "ngo", **IN_ENV}).sort("org_name", 1).to_list(200)
    return [
        {
            "user_id": d["user_id"],
            "org_name": d.get("org_name", ""),
            "city": d.get("city", ""),
            "lat": d.get("lat"),
            "lng": d.get("lng"),
        }
        for d in docs
    ]
