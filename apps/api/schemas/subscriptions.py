"""Subscription schemas — canonical two tiers (starter $5 / creator $10)."""
from __future__ import annotations

import datetime as dt
from typing import Any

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
    # Honest Stripe state (Dec 23, 2026): Multiverse/new packs show
    # "activating" until their Price ID is installed in Vercel.
    checkout_available: bool = False
    checkout_state: str = "activating"  # live | activating
    ladder: dict = {}  # {rank, designs, features, skills} tier split


class CheckoutIn(BaseModel):
    plan: str = "starter"  # starter|creator|pro|studio|universe|multiverse
    success_url: str = "https://app.magicofai.app/billing/success"
    cancel_url: str = "https://app.magicofai.app/billing"
    # Stripe only (Dec 16, 2026). Kept for request compatibility;
    # anything other than "stripe" is rejected honestly.
    provider: str = "stripe"


class CheckoutOut(BaseModel):
    session_id: str
    checkout_url: str
    plan: PlanOut
    stub: bool = True
    payment_method_types: list[str] = []
    note: str = "STUB checkout — no real charge. Supply real Stripe keys to take real payments."


class WebhookIn(BaseModel):
    """STUB Stripe webhook payload. Real Stripe sends a signed raw body;
    the stub accepts a JSON event when no STRIPE_WEBHOOK_SECRET is set."""

    type: str
    data: dict[str, Any] = {}


class WebhookOut(BaseModel):
    received: bool = True
    stub: bool = True
    type: str
    handled: bool
    detail: str = ""


class SubscriptionMeOut(BaseModel):
    plan: str
    tier: str
    status: str | None = None
    trial_active: bool = False
    trial_ends_at: str | None = None
    subscription_id: UUIDStr | None = None
    entitlements: dict[str, Any] = {}


class EntitlementsOut(BaseModel):
    tier: str
    locked: bool = False
    unlock: str | None = None
    ladder: dict = {}
    plan: str
    status: str | None = None
    trial_active: bool = False
    trial_days: int = 7
    trial_days_left: int = 0
    trial_ends_at: str | None = None
    features: dict[str, bool] = {}
    limits: dict[str, int | None] = {}
    tier_name: str = ""
    purchasable_tiers: list[str] = []
    caps: list[dict] = []
    credits: dict = {}


class PortalOut(BaseModel):
    portal_url: str
    stub: bool = True
    note: str = "STUB billing portal — no real Stripe portal until real keys are configured."


class SubscriptionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    plan: str
    status: str
    trial_ends_at: dt.datetime | None = None
    auto_renew: bool = True
    provider: str = "stripe"
    created_at: dt.datetime
