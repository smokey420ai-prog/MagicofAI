"""Billing schemas — canonical two tiers (starter $5 / creator $10)."""

from __future__ import annotations

import datetime as dt

from pydantic import BaseModel, ConfigDict

from . import UUIDStr


class PlanOut(BaseModel):
    id: str
    name: str
    price_cents: int
    currency: str
    interval: str = "month"
    trial_days: int
    features: list[str] = []
    caps: list[dict] = []
    credits: dict = {}  # {monthly, monthly_allowance, trial, trial_days}
    purchasable: bool = True
    ladder: dict = {}  # {rank, designs, features, skills} (Dec 21, 2026)


class SubscribeIn(BaseModel):
    # STUB at launch: no real payment method collected.
    plan: str = "starter"  # starter | creator
    success_url: str = "https://app.magicofai.app/billing/success"
    cancel_url: str = "https://app.magicofai.app/billing"


class SubscribeOut(BaseModel):
    status: str  # trialing (mock checkout completes instantly)
    plan: PlanOut
    trial_ends_at: dt.datetime | None = None
    checkout_session_id: str


class SubscriptionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    plan: str
    status: str
    trial_ends_at: dt.datetime | None = None
    created_at: dt.datetime
