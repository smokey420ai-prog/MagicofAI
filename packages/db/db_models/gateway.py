"""Part XIV (§80) gateway / eval / cost / memory / canon / safety models.

All providers behind these tables are STUBS at launch (see
``apps/api/core/gateway.py``): rows record *would-be* usage and cost of a
stubbed generation. No row here means a real provider call happened.
"""
from __future__ import annotations

import uuid
from datetime import datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import (
    Boolean,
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


class GoldenPrompt(Base):
    """A golden prompt for regression evals (§73). ``baseline_output`` is the
    last-known-good stub output; a run regresses when output differs or the
    ``expected_contains`` substring is missing."""

    __tablename__ = "golden_prompts"

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    studio: Mapped[str] = mapped_column(String(50), nullable=False)  # image, video, voice, story, code
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    prompt: Mapped[str] = mapped_column(Text, nullable=False)
    expected_contains: Mapped[str | None] = mapped_column(Text)
    baseline_output: Mapped[str | None] = mapped_column(Text)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class ModelRoutingPolicy(Base):
    """Routing table row (§69): job type x tier -> ordered stub-provider route."""

    __tablename__ = "model_routing_policies"
    __table_args__ = (
        UniqueConstraint("job_type", "tier", "priority", name="uq_routing_job_tier_priority"),
        Index("ix_routing_job_tier", "job_type", "tier"),
    )

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    job_type: Mapped[str] = mapped_column(String(50), nullable=False)  # plan, chat, draft, image, ...
    tier: Mapped[str] = mapped_column(String(20), nullable=False)  # reasoning | standard | efficient
    provider: Mapped[str] = mapped_column(String(100), nullable=False)  # e.g. "fal.ai-stub"
    model: Mapped[str] = mapped_column(String(255), nullable=False)
    priority: Mapped[int] = mapped_column(Integer, nullable=False, default=1)  # 1 = first try
    est_cost_cents: Mapped[int] = mapped_column(Integer, nullable=False, default=0)  # would-be cost
    max_retries: Mapped[int] = mapped_column(Integer, nullable=False, default=2)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class ProviderUsage(Base):
    """Per-job provider usage (§74, §80). One row per routed job attempt."""

    __tablename__ = "provider_usage"
    __table_args__ = (
        Index("ix_provider_usage_user", "user_id"),
        Index("ix_provider_usage_created", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    project_id: Mapped[str | None] = mapped_column(String(255))  # no projects table yet; external id
    job_type: Mapped[str] = mapped_column(String(50), nullable=False)
    tier: Mapped[str] = mapped_column(String(20), nullable=False, default="standard")
    provider: Mapped[str] = mapped_column(String(100), nullable=False)
    model: Mapped[str] = mapped_column(String(255), nullable=False)
    units: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    cost_cents: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="completed")  # completed | failed | stub
    job_ref: Mapped[str | None] = mapped_column(String(255))  # studio job / trace id
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class CostRecord(Base):
    """Per-job cost ledger (§74, §80). Money is integer cents; one row per charge."""

    __tablename__ = "cost_records"
    __table_args__ = (
        Index("ix_cost_records_user", "user_id"),
        Index("ix_cost_records_created", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    project_id: Mapped[str | None] = mapped_column(String(255))
    studio: Mapped[str | None] = mapped_column(String(50))
    job_type: Mapped[str] = mapped_column(String(50), nullable=False)
    provider: Mapped[str] = mapped_column(String(100), nullable=False)
    cost_cents: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    currency: Mapped[str] = mapped_column(String(10), nullable=False, default="USD")
    period: Mapped[str | None] = mapped_column(String(10))  # YYYY-MM-DD bucket
    description: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class BudgetPolicy(Base):
    """Budget guardrail (§74): cap + alert threshold per scope/period."""

    __tablename__ = "budget_policies"
    __table_args__ = (Index("ix_budget_policies_scope", "scope", "scope_id"),)

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    scope: Mapped[str] = mapped_column(String(20), nullable=False)  # user | project | global
    scope_id: Mapped[str | None] = mapped_column(String(255))  # user uuid / project id; null for global
    period: Mapped[str] = mapped_column(String(20), nullable=False, default="daily")  # daily | monthly
    cap_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    alert_threshold_pct: Mapped[int] = mapped_column(Integer, nullable=False, default=80)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    owner_override: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class QuotaEvent(Base):
    """Quota/budget event (§74, §80): warnings, hard stops, resets."""

    __tablename__ = "quota_events"
    __table_args__ = (Index("ix_quota_events_user", "user_id"),)

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    quota_type: Mapped[str] = mapped_column(String(50), nullable=False)  # daily_jobs | daily_cost | image_generations
    limit_value: Mapped[int] = mapped_column(Integer, nullable=False)
    used_value: Mapped[int] = mapped_column(Integer, nullable=False)
    event: Mapped[str] = mapped_column(String(50), nullable=False)  # warning | exceeded | reset
    details: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class EvalRun(Base):
    """One golden-prompt regression run (§73)."""

    __tablename__ = "eval_runs"
    __table_args__ = (Index("ix_eval_runs_started", "started_at"),)

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str | None] = mapped_column(String(255))
    studio: Mapped[str | None] = mapped_column(String(50))  # null = all studios
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="running")  # running | completed | failed
    total: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    passed: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    failed: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    regressions: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    triggered_by: Mapped[str | None] = mapped_column(String(255))
    meta: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class EvalResult(Base):
    """One golden-prompt result within an eval run (§73)."""

    __tablename__ = "eval_results"
    __table_args__ = (Index("ix_eval_results_run", "eval_run_id"),)

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    eval_run_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("eval_runs.id", ondelete="CASCADE"), nullable=False
    )
    golden_prompt_id: Mapped[uuid.UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("golden_prompts.id", ondelete="SET NULL")
    )
    studio: Mapped[str | None] = mapped_column(String(50))
    provider: Mapped[str | None] = mapped_column(String(100))
    model: Mapped[str | None] = mapped_column(String(255))
    output_text: Mapped[str | None] = mapped_column(Text)
    baseline_output: Mapped[str | None] = mapped_column(Text)
    passed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    regression: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    score: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    details: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class AgentMetric(Base):
    """Per-agent metric sample (§75): latency, success rate, cost, jobs done."""

    __tablename__ = "agent_metrics"
    __table_args__ = (Index("ix_agent_metrics_agent", "agent_id"),)

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    agent_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("agents.id", ondelete="SET NULL"))
    metric_name: Mapped[str] = mapped_column(String(100), nullable=False)  # jobs_completed | avg_latency_ms | ...
    value: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    unit: Mapped[str | None] = mapped_column(String(50))
    window_start: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    window_end: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    meta: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class MemoryEmbedding(Base):
    """Vector-memory embedding (§76). The embedding is stored as a JSON float
    array — no pgvector extension is required at launch; a real vector store
    replaces this when one is connected."""

    __tablename__ = "memory_embeddings"

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    memory_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("memories.id", ondelete="CASCADE"))
    user_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    agent_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("agents.id", ondelete="SET NULL"))
    embedding: Mapped[list[float] | None] = mapped_column(JSON)
    model: Mapped[str | None] = mapped_column(String(255))
    content_hash: Mapped[str | None] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class CanonEntity(Base):
    """Canon-graph entity (§76): a canonical character, world, fact, or object."""

    __tablename__ = "canon_entities"
    __table_args__ = (UniqueConstraint("canonical_id", name="uq_canon_entities_canonical_id"),)

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    entity_type: Mapped[str] = mapped_column(String(50), nullable=False)  # character | world | fact | object
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    canonical_id: Mapped[str] = mapped_column(String(255), nullable=False)
    data: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class CanonRelation(Base):
    """Canon-graph edge (§76) between two canon entities."""

    __tablename__ = "canon_relations"

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    source_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("canon_entities.id", ondelete="CASCADE"), nullable=False
    )
    target_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("canon_entities.id", ondelete="CASCADE"), nullable=False
    )
    relation_type: Mapped[str] = mapped_column(String(100), nullable=False)  # lives_in | knows | owns | ...
    data: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class ApprovalRecord(Base):
    """Durable approval record (§75, §80): every approval decision, incl.
    budget overrides that let a job run past a hard stop."""

    __tablename__ = "approval_records"
    __table_args__ = (Index("ix_approval_records_status", "status"),)

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    kind: Mapped[str] = mapped_column(String(100), nullable=False)  # budget_override | payout | publish | deploy | ...
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="pending")  # pending | approved | rejected
    risk: Mapped[str | None] = mapped_column(String(20))
    detail: Mapped[str | None] = mapped_column(Text)
    payload: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    requested_by: Mapped[str | None] = mapped_column(String(255))
    decided_by: Mapped[str | None] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class SafetyEvent(Base):
    """Safety/rights event (§78): injection attempts, consent problems,
    provenance gaps, blocked content."""

    __tablename__ = "safety_events"
    __table_args__ = (Index("ix_safety_events_created", "created_at"),)

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    event_type: Mapped[str] = mapped_column(String(100), nullable=False)  # injection | consent | provenance | blocked
    severity: Mapped[str] = mapped_column(String(20), nullable=False, default="medium")  # low | medium | high
    target_type: Mapped[str | None] = mapped_column(String(50))
    target_id: Mapped[str | None] = mapped_column(String(255))
    detail: Mapped[str | None] = mapped_column(Text)
    action_taken: Mapped[str | None] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class TraceRecord(Base):
    """Observability trace span (§79): one gateway/job step with latency + cost."""

    __tablename__ = "trace_records"
    __table_args__ = (
        Index("ix_trace_records_trace", "trace_id"),
        Index("ix_trace_records_created", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    trace_id: Mapped[str] = mapped_column(String(64), nullable=False)
    span_name: Mapped[str] = mapped_column(String(255), nullable=False)
    job_type: Mapped[str | None] = mapped_column(String(50))
    user_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    provider: Mapped[str | None] = mapped_column(String(100))
    duration_ms: Mapped[int | None] = mapped_column(Integer)
    cost_cents: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="ok")  # ok | error | stub
    meta: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
