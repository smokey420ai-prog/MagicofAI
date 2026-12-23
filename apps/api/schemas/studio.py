"""Content studio schemas (canonical db_models.content.StudioJob)."""

from __future__ import annotations

import datetime as dt

from pydantic import BaseModel, ConfigDict, Field

from . import UUIDStr

STUDIO_TYPES = ("text", "image", "music", "voice", "audiobook", "video", "avatar")


class StudioJobCreate(BaseModel):
    studio_type: str = Field(description=f"one of {STUDIO_TYPES}")
    prompt: str = Field(max_length=8000)


class StudioJobOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    studio_type: str
    prompt: str
    status: str
    progress: int
    result_url: str | None = None
    error_message: str | None = None
    # Spend for this job in integer cents (None = not yet costed;
    # 0 = completed as a stub / free-tier call with no charge).
    cost_cents: int | None = None
    # True when the result is a labelled simulation, not real generation.
    stub: bool = True
    created_at: dt.datetime
    updated_at: dt.datetime


class StudioJobListOut(BaseModel):
    items: list[StudioJobOut]
    total: int
