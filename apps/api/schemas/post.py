"""Social feed schemas (canonical db_models.social)."""

from __future__ import annotations

import datetime as dt

from pydantic import BaseModel, ConfigDict, Field

from . import UUIDStr


class PostCreate(BaseModel):
    body: str = Field(max_length=5000)
    media_url: str | None = None
    is_public: bool = True


class PostUpdate(BaseModel):
    body: str | None = Field(default=None, max_length=5000)
    media_url: str | None = None
    is_public: bool | None = None


class PostOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    author_id: UUIDStr
    author_name: str | None = None
    author_avatar: str | None = None
    body: str
    media_url: str | None = None
    is_public: bool
    likes_count: int
    comments_count: int
    liked_by_me: bool = False
    created_at: dt.datetime
    updated_at: dt.datetime


class CommentCreate(BaseModel):
    text: str = Field(max_length=2000)


class CommentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    post_id: UUIDStr
    author_id: UUIDStr
    author_name: str | None = None
    text: str
    created_at: dt.datetime


class LikeOut(BaseModel):
    liked: bool
    likes_count: int


class FeedOut(BaseModel):
    items: list[PostOut]
    total: int
