"""Owner Control Center schemas (canonical db_models: ops/ai/commerce)."""

from __future__ import annotations

import datetime as dt
from typing import Any

from pydantic import BaseModel, ConfigDict

from . import UUIDStr


class OverviewOut(BaseModel):
    total_users: int
    active_subscriptions: int
    total_revenue_cents: int
    pending_approvals: int
    pending_moderation: int
    pending_withdrawals_cents: int
    studio_jobs_running: int


class RevenueEntryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    kind: str
    amount_cents: int
    currency: str
    description: str | None = None
    status: str
    created_at: dt.datetime


class RevenueListOut(BaseModel):
    items: list[RevenueEntryOut]
    total_cents: int


class WithdrawalCreate(BaseModel):
    amount_cents: int
    destination: str = "Stripe business account"  # human label
    destination_type: str = "stripe_business"  # stripe_business|debit_card (Stripe only)


class WithdrawalUpdate(BaseModel):
    status: str  # pending|approved|processing|completed|rejected
    transaction_id: str | None = None
    passkey: str | None = None  # required to approve/complete (Dec 19, 2026)


class WithdrawalOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    owner_id: UUIDStr
    amount_cents: int
    currency: str
    destination: str
    status: str
    transaction_id: str | None = None
    requested_at: dt.datetime
    processed_at: dt.datetime | None = None


class AnalyticsOut(BaseModel):
    signups_per_day: list[dict[str, Any]] = []
    revenue_per_day: list[dict[str, Any]] = []
    posts_per_day: list[dict[str, Any]] = []
    totals: dict[str, Any] = {}


class ModerationUpdate(BaseModel):
    status: str  # open|resolved|dismissed
    action: str | None = None  # "remove" hides the target post/comment


class ModerationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    target_type: str
    target_id: str
    reason: str
    reporter: str | None = None
    severity: str | None = None
    status: str
    created_at: dt.datetime
    resolved_at: dt.datetime | None = None


class AgentCreate(BaseModel):
    name: str
    role_key: str
    description: str | None = None
    capabilities: dict[str, Any] | None = None


class AgentUpdate(BaseModel):
    description: str | None = None
    status: str | None = None
    is_active: bool | None = None
    capabilities: dict[str, Any] | None = None


class AgentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    name: str
    role_key: str
    description: str | None = None
    status: str
    is_active: bool
    capabilities: dict[str, Any] | None = None
    created_at: dt.datetime


class TaskCreate(BaseModel):
    agent_id: str  # UUID string (required by canonical schema)
    title: str
    task_type: str | None = None
    payload: dict[str, Any] | None = None
    priority: int = 0


class TaskUpdate(BaseModel):
    status: str  # queued|running|awaiting_approval|done|failed
    result: dict[str, Any] | None = None


class TaskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    agent_id: UUIDStr
    title: str
    task_type: str | None = None
    status: str
    priority: int
    payload: dict[str, Any] | None = None
    result: dict[str, Any] | None = None
    assigned_at: dt.datetime


class ApprovalUpdate(BaseModel):
    status: str  # approved|rejected


class ApprovalOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    kind: str
    title: str
    detail: str | None = None
    payload: dict[str, Any] | None = None
    status: str
    risk: str | None = None
    requested_by: str | None = None
    decided_by: str | None = None
    decided_at: dt.datetime | None = None
    created_at: dt.datetime
    # Set on PATCH decide responses: what actually executed (additive).
    execution: dict[str, Any] | None = None
    # Computed risk tier / bulk / expiry truth (additive, Dec 21, 2026).
    risk_tier: str | None = None  # low|medium|high|blocked
    hard_bound: bool = False
    tier_reasons: list[str] = []
    bulk_eligible: bool = False
    bulk_reasons: list[str] = []
    expires_at: dt.datetime | None = None
    expired: bool = False
    days_left: float | None = None
    pipeline: dict[str, Any] | None = None


class ApprovalBulkIn(BaseModel):
    ids: list[str]
    decision: str  # approved (low-risk only) | rejected


class FlagUpdate(BaseModel):
    enabled: bool


class FlagOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    key: str
    enabled: bool
    rollout_percentage: int
    description: str | None = None
    updated_at: dt.datetime


class SettingsUpdate(BaseModel):
    value: Any
    description: str | None = None


class SettingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    key: str
    value: Any
    description: str | None = None
    updated_at: dt.datetime
