"""User schemas (canonical db_models.core.User)."""

from __future__ import annotations

import datetime as dt

from pydantic import BaseModel, ConfigDict

from . import UUIDStr


class UserOut(BaseModel):
    """Full user record — ONLY for the account owner themselves
    (/users/me, /auth/*) and owner-only admin routes. Never use this
    for public profiles, follower lists, or user search: it carries
    email, role, and trial state. Public surfaces use PublicUserOut."""

    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    email: str
    username: str | None = None
    name: str | None = None
    display_name: str | None = None
    avatar_url: str | None = None
    bio: str | None = None
    location: str | None = None
    role: str
    is_active: bool
    trial_ends_at: dt.datetime | None = None
    created_at: dt.datetime


class PublicUserOut(BaseModel):
    """Public-safe user view: no email, no role, no trial/billing
    state, no active flag. Used for public profiles, followers /
    following lists, and user search results."""

    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    username: str | None = None
    name: str | None = None
    display_name: str | None = None
    avatar_url: str | None = None
    bio: str | None = None
    location: str | None = None
    created_at: dt.datetime


class UserUpdate(BaseModel):
    name: str | None = None
    display_name: str | None = None
    avatar_url: str | None = None
    bio: str | None = None
    location: str | None = None


class UserAdminUpdate(BaseModel):
    role: str | None = None  # owner|user
    is_active: bool | None = None
    name: str | None = None


class FollowOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    follower_id: UUIDStr
    following_id: UUIDStr
    created_at: dt.datetime


class UserProfileOut(PublicUserOut):
    followers_count: int = 0
    following_count: int = 0
    posts_count: int = 0
    is_following: bool = False
