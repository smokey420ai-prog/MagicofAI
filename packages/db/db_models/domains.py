"""V9.2 §56.10–§56.14 data domains + missing billing/provider tables.

§56.10 Analytics, §56.11 Owner finance, §56.12 Marketing, §56.13
Development, §56.14 CloudMine additions, plus the §56.5 provider registry
(``provider_connections`` / ``provider_health_checks``) and the §56.6
billing tables missing from the original 29 (``payment_events``,
``refunds``, ``payouts``, ``ledger_accounts``).

Money is integer cents unless noted. All records are tenant-aware
(``user_id`` / ``owner_id``) per §56.
"""
from __future__ import annotations

import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    JSON,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base, utcnow

_PK = lambda: mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)  # noqa: E731


def _ts() -> Any:
    return mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


# ------------------------------------------------------------------ billing
class PaymentEvent(Base):
    """A payment-provider event (§56.6). Provider is a STUB at launch."""

    __tablename__ = "payment_events"
    __table_args__ = (Index("ix_payment_events_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    subscription_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("subscriptions.id", ondelete="SET NULL"))
    event_type: Mapped[str] = mapped_column(String(100), nullable=False)  # checkout.completed | payment_failed | ...
    provider: Mapped[str] = mapped_column(String(50), nullable=False, default="stripe-stub")
    provider_event_id: Mapped[str | None] = mapped_column(String(255))
    amount_cents: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    currency: Mapped[str] = mapped_column(String(10), nullable=False, default="USD")
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="received")
    payload: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = _ts()


class Refund(Base):
    """A refund against a subscription/invoice (§56.6)."""

    __tablename__ = "refunds"

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    subscription_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("subscriptions.id", ondelete="SET NULL"))
    invoice_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("invoices.id", ondelete="SET NULL"))
    amount_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    currency: Mapped[str] = mapped_column(String(10), nullable=False, default="USD")
    reason: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="pending")  # pending | completed | failed
    provider_refund_id: Mapped[str | None] = mapped_column(String(255))
    created_at: Mapped[datetime] = _ts()


class Payout(Base):
    """An owner payout to a destination (§56.6, §49.6). Provider is a STUB
    at launch — no real transfer is made outside Stripe."""

    __tablename__ = "payouts"
    __table_args__ = (Index("ix_payouts_owner", "owner_id"),)

    id: Mapped[uuid.UUID] = _PK()
    owner_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    payout_destination_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("payout_destinations.id", ondelete="SET NULL"))
    amount_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    currency: Mapped[str] = mapped_column(String(10), nullable=False, default="USD")
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="pending")
    provider: Mapped[str] = mapped_column(String(50), nullable=False, default="stripe-stub")
    provider_reference: Mapped[str | None] = mapped_column(String(255))
    requested_at: Mapped[datetime] = _ts()
    processed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    error_message: Mapped[str | None] = mapped_column(Text)


class LedgerAccount(Base):
    """A ledger account (§56.6) — customer funds stay separate from owner
    revenue (§59.1)."""

    __tablename__ = "ledger_accounts"

    id: Mapped[uuid.UUID] = _PK()
    name: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    account_type: Mapped[str] = mapped_column(String(50), nullable=False)  # asset | liability | revenue | expense | owner_equity
    balance_cents: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    currency: Mapped[str] = mapped_column(String(10), nullable=False, default="USD")
    created_at: Mapped[datetime] = _ts()
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


# ------------------------------------------------------- provider registry
class ProviderConnection(Base):
    """A registered AI/payment provider (§55.1, §56.5). ``status='stub'``
    means no real credentials are connected and no real calls are made."""

    __tablename__ = "provider_connections"

    id: Mapped[uuid.UUID] = _PK()
    provider: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)  # fal.ai, openai, elevenlabs, stripe, ...
    display_name: Mapped[str | None] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="stub")  # stub | connected | disabled
    config: Mapped[dict[str, Any] | None] = mapped_column(JSON)  # non-secret config only; never credentials
    created_at: Mapped[datetime] = _ts()
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class ProviderHealthCheck(Base):
    """A provider health probe (§56.5, §69 fallback input)."""

    __tablename__ = "provider_health_checks"
    __table_args__ = (Index("ix_provider_health_provider", "provider"),)

    id: Mapped[uuid.UUID] = _PK()
    provider_connection_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("provider_connections.id", ondelete="SET NULL"))
    provider: Mapped[str] = mapped_column(String(100), nullable=False)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="ok")  # ok | degraded | down
    latency_ms: Mapped[int | None] = mapped_column(Integer)
    detail: Mapped[str | None] = mapped_column(Text)
    checked_at: Mapped[datetime] = _ts()


# ------------------------------------------------------------ §56.10 analytics
class VisitorEvent(Base):
    """A website visitor event (§48.1, §56.10). Privacy-respecting: no PII
    beyond an opaque visitor id; consent where required."""

    __tablename__ = "visitor_events"
    __table_args__ = (Index("ix_visitor_events_created", "created_at"),)

    id: Mapped[uuid.UUID] = _PK()
    visitor_id: Mapped[str] = mapped_column(String(255), nullable=False)
    session_id: Mapped[str | None] = mapped_column(String(255))
    user_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    event_type: Mapped[str] = mapped_column(String(100), nullable=False)  # page_view | signup_start | ...
    path: Mapped[str | None] = mapped_column(String(512))
    referrer: Mapped[str | None] = mapped_column(String(512))
    device: Mapped[str | None] = mapped_column(String(50))
    country: Mapped[str | None] = mapped_column(String(10))
    meta: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = _ts()


class PageView(Base):
    """A page view (§56.10)."""

    __tablename__ = "page_views"
    __table_args__ = (Index("ix_page_views_path", "path"),)

    id: Mapped[uuid.UUID] = _PK()
    path: Mapped[str] = mapped_column(String(512), nullable=False)
    user_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    visitor_id: Mapped[str | None] = mapped_column(String(255))
    referrer: Mapped[str | None] = mapped_column(String(512))
    device: Mapped[str | None] = mapped_column(String(50))
    created_at: Mapped[datetime] = _ts()


class AppEvent(Base):
    """An in-app event (§48.2, §56.10): opens, feature use, generations."""

    __tablename__ = "app_events"
    __table_args__ = (Index("ix_app_events_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    event_type: Mapped[str] = mapped_column(String(100), nullable=False)  # app_open | generation_request | ...
    feature: Mapped[str | None] = mapped_column(String(100))  # studio / feature slug
    meta: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = _ts()


class Registration(Base):
    """A user registration (§56.10)."""

    __tablename__ = "registrations"

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    source: Mapped[str | None] = mapped_column(String(100))
    campaign_id: Mapped[str | None] = mapped_column(String(255))
    created_at: Mapped[datetime] = _ts()


class Conversion(Base):
    """A conversion event (§56.10): trial start, trial conversion, paid signup."""

    __tablename__ = "conversions"
    __table_args__ = (Index("ix_conversions_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    conversion_type: Mapped[str] = mapped_column(String(100), nullable=False)  # trial_start | trial_convert | paid_signup
    plan: Mapped[str | None] = mapped_column(String(50))
    amount_cents: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = _ts()


class CampaignEvent(Base):
    """A marketing campaign event (§56.10, §52.2)."""

    __tablename__ = "campaign_events"
    __table_args__ = (Index("ix_campaign_events_campaign", "campaign_id"),)

    id: Mapped[uuid.UUID] = _PK()
    campaign_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("campaigns.id", ondelete="SET NULL"))
    event_type: Mapped[str] = mapped_column(String(100), nullable=False)  # impression | click | registration | trial_start | paid_conversion
    user_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    meta: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = _ts()


class DailySummary(Base):
    """A pre-aggregated daily metric (§48.5, §56.10)."""

    __tablename__ = "daily_summaries"
    __table_args__ = (UniqueConstraint("date", "metric", name="uq_daily_summaries_date_metric"),)

    id: Mapped[uuid.UUID] = _PK()
    date: Mapped[date] = mapped_column(Date, nullable=False)
    metric: Mapped[str] = mapped_column(String(100), nullable=False)  # visitors | active_users | mrr_cents | ...
    value: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False, default=Decimal("0"))
    dimensions: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = _ts()


# -------------------------------------------------------- §56.11 owner finance
class RevenueEntry(Base):
    """Owner revenue entry (§49.4, §56.11), reconciled to provider settlements."""

    __tablename__ = "revenue_entries"
    __table_args__ = (Index("ix_revenue_entries_created", "created_at"),)

    id: Mapped[uuid.UUID] = _PK()
    kind: Mapped[str] = mapped_column(String(50), nullable=False)  # subscription | marketplace | business_service | cloudmine | hosting | pool_fee
    amount_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    currency: Mapped[str] = mapped_column(String(10), nullable=False, default="USD")
    source_type: Mapped[str | None] = mapped_column(String(100))
    source_id: Mapped[str | None] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="settled")  # pending | settled | refunded
    occurred_at: Mapped[datetime] = _ts()
    created_at: Mapped[datetime] = _ts()


class Expense(Base):
    """A platform operating expense (§49.4, §56.11)."""

    __tablename__ = "expenses"

    id: Mapped[uuid.UUID] = _PK()
    category: Mapped[str] = mapped_column(String(100), nullable=False)  # provider_fees | hosting | ...
    amount_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    currency: Mapped[str] = mapped_column(String(10), nullable=False, default="USD")
    description: Mapped[str | None] = mapped_column(Text)
    occurred_at: Mapped[datetime] = _ts()
    created_at: Mapped[datetime] = _ts()


class Settlement(Base):
    """A payment-provider settlement (§49.4, §56.11)."""

    __tablename__ = "settlements"

    id: Mapped[uuid.UUID] = _PK()
    provider: Mapped[str] = mapped_column(String(100), nullable=False)  # stripe-stub
    provider_reference: Mapped[str | None] = mapped_column(String(255))
    amount_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    currency: Mapped[str] = mapped_column(String(10), nullable=False, default="USD")
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="pending")  # pending | settled | failed
    settled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = _ts()


class OwnerEarning(Base):
    """Net owner earnings for a period (§49.4, §56.11)."""

    __tablename__ = "owner_earnings"
    __table_args__ = (Index("ix_owner_earnings_owner", "owner_id"),)

    id: Mapped[uuid.UUID] = _PK()
    owner_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    kind: Mapped[str] = mapped_column(String(50), nullable=False)
    amount_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    currency: Mapped[str] = mapped_column(String(10), nullable=False, default="USD")
    period_start: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    period_end: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="available")  # pending | available | withdrawn
    created_at: Mapped[datetime] = _ts()


class OwnerWithdrawal(Base):
    """An owner withdrawal (§49.5, §56.11). Distinct from the legacy
    ``withdrawals`` table, which is the owner-facing request record."""

    __tablename__ = "owner_withdrawals"
    __table_args__ = (Index("ix_owner_withdrawals_status", "status"),)

    id: Mapped[uuid.UUID] = _PK()
    owner_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    payout_destination_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("payout_destinations.id", ondelete="SET NULL"))
    amount_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    currency: Mapped[str] = mapped_column(String(10), nullable=False, default="USD")
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="pending")
    provider_reference: Mapped[str | None] = mapped_column(String(255))
    requested_at: Mapped[datetime] = _ts()
    processed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    error_message: Mapped[str | None] = mapped_column(Text)


# ------------------------------------------------------------ §56.12 marketing
class Campaign(Base):
    """A GOD AI promotion campaign (§52.1, §56.12)."""

    __tablename__ = "campaigns"

    id: Mapped[uuid.UUID] = _PK()
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="draft")  # draft | approved | paused | stopped | completed
    budget_cents: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    spent_cents: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    owner_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    starts_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    meta: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = _ts()
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class PromotionalAsset(Base):
    """A generated promotional asset for a campaign (§56.12)."""

    __tablename__ = "promotional_assets"

    id: Mapped[uuid.UUID] = _PK()
    campaign_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("campaigns.id", ondelete="SET NULL"))
    kind: Mapped[str] = mapped_column(String(50), nullable=False)  # image | video | copy | ...
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    url: Mapped[str | None] = mapped_column(Text)
    meta: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = _ts()


class Publication(Base):
    """A campaign publication to a channel (§56.12)."""

    __tablename__ = "publications"

    id: Mapped[uuid.UUID] = _PK()
    campaign_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("campaigns.id", ondelete="SET NULL"))
    channel: Mapped[str] = mapped_column(String(100), nullable=False)  # social | email | web | ...
    external_ref: Mapped[str | None] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="scheduled")
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = _ts()


class TrackingLink(Base):
    """A campaign tracking link (§56.12)."""

    __tablename__ = "tracking_links"

    id: Mapped[uuid.UUID] = _PK()
    campaign_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("campaigns.id", ondelete="SET NULL"))
    slug: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    target_url: Mapped[str] = mapped_column(Text, nullable=False)
    clicks: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = _ts()


class CampaignPerformance(Base):
    """Daily campaign performance (§52.2, §56.12)."""

    __tablename__ = "campaign_performance"
    __table_args__ = (UniqueConstraint("campaign_id", "date", name="uq_campaign_perf_campaign_date"),)

    id: Mapped[uuid.UUID] = _PK()
    campaign_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("campaigns.id", ondelete="CASCADE"), nullable=False)
    date: Mapped[date] = mapped_column(Date, nullable=False)
    impressions: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    clicks: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    registrations: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    trial_starts: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    paid_conversions: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    spend_cents: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    revenue_cents: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = _ts()


class CampaignApproval(Base):
    """Owner approval of a campaign (§52.1, §56.12)."""

    __tablename__ = "campaign_approvals"

    id: Mapped[uuid.UUID] = _PK()
    campaign_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("campaigns.id", ondelete="CASCADE"), nullable=False)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="pending")  # pending | approved | rejected
    decided_by: Mapped[str | None] = mapped_column(String(255))
    note: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = _ts()
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


# ----------------------------------------------------------- §56.13 development
class CodingTask(Base):
    """A coding task for the AI coding department (§30.2, §56.13)."""

    __tablename__ = "coding_tasks"

    id: Mapped[uuid.UUID] = _PK()
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="queued")  # queued | running | done | failed
    agent_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("agents.id", ondelete="SET NULL"))
    repo: Mapped[str | None] = mapped_column(String(255))
    branch: Mapped[str | None] = mapped_column(String(255))
    description: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = _ts()
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class CodeChange(Base):
    """A versioned code change (§30.2, §56.13). Production changes require approval."""

    __tablename__ = "code_changes"

    id: Mapped[uuid.UUID] = _PK()
    coding_task_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("coding_tasks.id", ondelete="SET NULL"))
    repo: Mapped[str] = mapped_column(String(255), nullable=False)
    branch: Mapped[str] = mapped_column(String(255), nullable=False)
    commit_sha: Mapped[str | None] = mapped_column(String(64))
    diff_summary: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="proposed")  # proposed | approved | applied | reverted
    author: Mapped[str | None] = mapped_column(String(255))
    created_at: Mapped[datetime] = _ts()


class TestRun(Base):
    """A test-suite run (§30.2, §56.13)."""

    __tablename__ = "test_runs"

    id: Mapped[uuid.UUID] = _PK()
    code_change_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("code_changes.id", ondelete="SET NULL"))
    suite: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="running")  # running | passed | failed
    passed: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    failed: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    duration_ms: Mapped[int | None] = mapped_column(Integer)
    created_at: Mapped[datetime] = _ts()


class Build(Base):
    """A build (§56.13)."""

    __tablename__ = "builds"

    id: Mapped[uuid.UUID] = _PK()
    repo: Mapped[str] = mapped_column(String(255), nullable=False)
    branch: Mapped[str] = mapped_column(String(255), nullable=False)
    commit_sha: Mapped[str | None] = mapped_column(String(64))
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="running")  # running | passed | failed
    logs_url: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = _ts()
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Deployment(Base):
    """A deployment (§56.13). Production releases are approval-gated (§30.2)."""

    __tablename__ = "deployments"

    id: Mapped[uuid.UUID] = _PK()
    build_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("builds.id", ondelete="SET NULL"))
    environment: Mapped[str] = mapped_column(String(50), nullable=False, default="staging")  # staging | production
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="pending")  # pending | approved | deployed | failed
    approved_by: Mapped[str | None] = mapped_column(String(255))
    deployed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = _ts()


class Rollback(Base):
    """A deployment rollback (§56.13)."""

    __tablename__ = "rollbacks"

    id: Mapped[uuid.UUID] = _PK()
    deployment_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("deployments.id", ondelete="SET NULL"))
    reason: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="completed")
    created_at: Mapped[datetime] = _ts()


class RepositoryConnection(Base):
    """An authorized source repository connection (§30.2, §56.13)."""

    __tablename__ = "repository_connections"

    id: Mapped[uuid.UUID] = _PK()
    repo_url: Mapped[str] = mapped_column(String(512), nullable=False)
    provider: Mapped[str] = mapped_column(String(50), nullable=False, default="github")
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="connected")
    connected_by: Mapped[str | None] = mapped_column(String(255))
    created_at: Mapped[datetime] = _ts()


# ------------------------------------------------- §56.14 CloudMine additions
class MinerTelemetry(Base):
    """Miner telemetry sample (§56.14, §37.3)."""

    __tablename__ = "miner_telemetry"
    __table_args__ = (Index("ix_miner_telemetry_miner", "miner_id"),)

    id: Mapped[uuid.UUID] = _PK()
    miner_id: Mapped[str] = mapped_column(String(255), nullable=False)
    hashrate: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    temperature: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    power_watts: Mapped[int | None] = mapped_column(Integer)
    shares_accepted: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    shares_rejected: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    recorded_at: Mapped[datetime] = _ts()
    created_at: Mapped[datetime] = _ts()


class PoolServer(Base):
    """A mining pool server (§56.14). A pool endpoint is not proof the pool
    is operational (§2 truth rules)."""

    __tablename__ = "pool_servers"

    id: Mapped[uuid.UUID] = _PK()
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    url: Mapped[str] = mapped_column(String(512), nullable=False)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="unknown")  # unknown | online | offline
    region: Mapped[str | None] = mapped_column(String(100))
    created_at: Mapped[datetime] = _ts()


class PoolSession(Base):
    """A worker's pool session (§56.14, §37.3 worker format ``customer123.miner01``)."""

    __tablename__ = "pool_sessions"

    id: Mapped[uuid.UUID] = _PK()
    pool_server_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("pool_servers.id", ondelete="SET NULL"))
    worker: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="active")
    shares_accepted: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    started_at: Mapped[datetime] = _ts()
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Block(Base):
    """A mined block (§56.14). A reward estimate is not a confirmed balance (§2)."""

    __tablename__ = "blocks"

    id: Mapped[uuid.UUID] = _PK()
    height: Mapped[int] = mapped_column(Integer, nullable=False)
    hash: Mapped[str] = mapped_column(String(128), unique=True, nullable=False)
    pool_server_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("pool_servers.id", ondelete="SET NULL"))
    miner_id: Mapped[str | None] = mapped_column(String(255))
    reward_amount: Mapped[Decimal | None] = mapped_column(Numeric(18, 8))
    currency: Mapped[str] = mapped_column(String(10), nullable=False, default="BTC")
    found_at: Mapped[datetime] = _ts()


class Wallet(Base):
    """A customer wallet (§56.14)."""

    __tablename__ = "wallets"

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    address: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    currency: Mapped[str] = mapped_column(String(10), nullable=False, default="BTC")
    balance: Mapped[Decimal] = mapped_column(Numeric(18, 8), nullable=False, default=Decimal("0"))
    created_at: Mapped[datetime] = _ts()


class Supplier(Base):
    """A hardware supplier (§41.1, §56.14)."""

    __tablename__ = "suppliers"

    id: Mapped[uuid.UUID] = _PK()
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    contact: Mapped[str | None] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="active")
    meta: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = _ts()
