"""User schemas (canonical db_models.core.User)."""

from __future__ import annotations

import datetime as dt

from pydantic import BaseModel, ConfigDict

from . import UUIDStr


class UserOut(BaseModel):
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


class UserProfileOut(UserOut):
    followers_count: int = 0
    following_count: int = 0
    posts_count: int = 0
    is_following: bool = False
