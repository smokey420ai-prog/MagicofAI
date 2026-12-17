"""Cost / budget / quota schemas (§74)."""
from __future__ import annotations

import datetime as dt
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

from . import UUIDStr


class BudgetIn(BaseModel):
    scope: str = Field(description="user | project | global")
    scope_id: str | None = None
    period: str = "daily"
    cap_cents: int = Field(gt=0)
    alert_threshold_pct: int = Field(default=80, ge=1, le=100)


class BudgetOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    scope: str
    scope_id: str | None = None
    period: str
    cap_cents: int
    alert_threshold_pct: int
    is_active: bool
    owner_override: bool
    created_at: dt.datetime


class UsageSummaryOut(BaseModel):
    total_cents: int
    job_count: int
    by_provider: dict[str, int] = {}
    by_job_type: dict[str, int] = {}
    by_day: dict[str, int] = {}
    days: int
    stub: bool = True
    note: str = "Would-be stub costs only — no real provider charges."


class QuotaStatusOut(BaseModel):
    tier: str
    daily_jobs_used: int
    daily_jobs_limit: int | None = None
    daily_cost_cents_used: int
    daily_cost_cents_limit: int | None = None
    daily_cost_pct: float | None = None
    image_generations_today: int
    music_generations_today: int
    budget_warning: bool = False
