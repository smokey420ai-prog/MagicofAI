"""V4 + PERSONAL GOD AI delta models (migration 0009).

One module for the whole GOD delta so the new surface stays together:
NEXUS CORE durable jobs + SUPER AI plans, KeyForge, Agent Factory,
Self-Repair, Evolution experiments, CloudMine, Trading (research + paper
only), Business Services, Knowledge/Learning, Support/Compliance,
tenancy preferences, owner MFA.

Honesty rules baked into the schema (V4-GOD-DELTA §4):
- a job/task is never ``succeeded``/``verified`` while work is pending;
  terminal states are explicit (``succeeded | failed | cancelled``).
- KeyForge ``secret_references`` hold metadata + a Fernet ciphertext
  reference only — never a raw secret.
- CloudMine BTC and USDT are separate ledger assets; rewards are
  ``estimated`` until pool-confirmed; a payout request is never ``paid``
  without provider confirmation.
- Trading has NO live-order path: ``live_orders``/``live_fills`` exist
  as schema only for the future approval-gated design; no endpoint
  writes to them (see routers/trading.py).
- Mining plan prices / 5% commission are planning examples, not prices:
  commission is a configurable UNSET ``system_settings`` value, never
  a default 5%.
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

_PK = lambda: mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)  # noqa: E731


def _ts() -> Any:
    return mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


# --------------------------------------------------------------------- NEXUS
# Single status vocabulary (GOD §2 capability states / V4 §50 ledger):
# queued | running | awaiting_approval | succeeded | failed | cancelled
# (+ planned | in_progress | verified | blocked for plan tasks).
# A job never reads ``succeeded`` while its operation is still pending:
# the terminal state is written only after the operation's outcome is
# recorded (see core/nexus.py).

class Workflow(Base):
    """A durable multi-step workflow owned by one user (GOD §4.3)."""

    __tablename__ = "workflows"
    __table_args__ = (Index("ix_workflows_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    goal: Mapped[str | None] = mapped_column(Text)
    kind: Mapped[str] = mapped_column(String(100), nullable=False, default="general")
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="draft")  # draft | active | paused | completed | failed | cancelled
    autonomy_mode: Mapped[int] = mapped_column(Integer, nullable=False, default=1)  # 1..5
    meta: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = _ts()
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class NexusTask(Base):
    """One durable job/task inside a workflow (table ``tasks``).

    ``idempotency_key`` is unique per user: resubmitting the same key
    returns the existing task instead of creating a duplicate.
    ``status`` terminal states: succeeded | failed | cancelled.
    """

    __tablename__ = "tasks"
    __table_args__ = (
        Index("ix_tasks_workflow", "workflow_id"),
        Index("ix_tasks_user", "user_id"),
        UniqueConstraint("user_id", "idempotency_key", name="uq_tasks_user_idempotency"),
    )

    id: Mapped[uuid.UUID] = _PK()
    workflow_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("workflows.id", ondelete="SET NULL"))
    plan_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("god_plans.id", ondelete="SET NULL"))
    parent_task_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("tasks.id", ondelete="SET NULL"))
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    kind: Mapped[str] = mapped_column(String(100), nullable=False, default="general")
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="queued")  # queued | running | awaiting_approval | succeeded | failed | cancelled | blocked | verified
    position: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    depends_on: Mapped[list[str] | None] = mapped_column(JSON)  # task ids that must succeed first
    verification_criteria: Mapped[str | None] = mapped_column(Text)
    evidence: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    risk_class: Mapped[str] = mapped_column(String(20), nullable=False, default="low")  # low | medium | high | critical
    agent_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("agents.id", ondelete="SET NULL"))
    idempotency_key: Mapped[str | None] = mapped_column(String(255))
    attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    max_attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=3)
    timeout_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=600)
    error_class: Mapped[str | None] = mapped_column(String(100))
    error_detail: Mapped[str | None] = mapped_column(Text)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = _ts()
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class TaskEvent(Base):
    """An immutable event on a task (state transitions, retries, notes)."""

    __tablename__ = "task_events"
    __table_args__ = (Index("ix_task_events_task", "task_id"),)

    id: Mapped[uuid.UUID] = _PK()
    task_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False)
    workflow_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("workflows.id", ondelete="SET NULL"))
    event_type: Mapped[str] = mapped_column(String(100), nullable=False)  # created | started | retry | awaiting_approval | succeeded | failed | cancelled | note
    actor: Mapped[str | None] = mapped_column(String(255))
    detail: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = _ts()


class JobAttempt(Base):
    """One execution attempt of a task (a retry is a new attempt, never an
    overwrite — V4 §34)."""

    __tablename__ = "job_attempts"
    __table_args__ = (Index("ix_job_attempts_task", "task_id"),)

    id: Mapped[uuid.UUID] = _PK()
    task_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False)
    attempt_no: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="running")  # running | succeeded | failed | cancelled
    error_class: Mapped[str | None] = mapped_column(String(100))
    error_detail: Mapped[str | None] = mapped_column(Text)
    started_at: Mapped[datetime] = _ts()
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class SuperPlan(Base):
    """A SUPER AI plan (table ``god_plans``): goal -> plan contract
    (GOD §4.2). The task list lives as JSON here; committing the plan
    materializes ``tasks`` rows inside a workflow."""

    __tablename__ = "god_plans"
    __table_args__ = (Index("ix_god_plans_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    workflow_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("workflows.id", ondelete="SET NULL"))
    goal: Mapped[str] = mapped_column(Text, nullable=False)
    requirements: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)
    assumptions: Mapped[list[str] | None] = mapped_column(JSON)
    open_questions: Mapped[list[str] | None] = mapped_column(JSON)
    tasks: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)  # {title, depends_on, verification, risk_class}
    tools_required: Mapped[list[str] | None] = mapped_column(JSON)
    permissions_required: Mapped[list[str] | None] = mapped_column(JSON)
    expected_outputs: Mapped[list[str] | None] = mapped_column(JSON)
    verification_criteria: Mapped[list[str] | None] = mapped_column(JSON)
    risk_class: Mapped[str] = mapped_column(String(20), nullable=False, default="low")  # low | medium | high | critical
    budget_estimate_cents: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    approval_checkpoints: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="draft")  # draft | approved | rejected | superseded
    autonomy_mode: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    created_at: Mapped[datetime] = _ts()
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


# ------------------------------------------------------------------ KeyForge
# Lifecycle (§37.3): discovered -> requirements_known ->
# awaiting_owner_authorization -> credential_created -> securely_stored ->
# connector_configured -> test_passed -> enabled -> degraded | expired |
# revoked. A row is "available" ONLY after a real successful call.

class Integration(Base):
    """One KeyForge integration record (V4 §§19, 37)."""

    __tablename__ = "integrations"
    __table_args__ = (Index("ix_integrations_provider", "provider"),)

    id: Mapped[uuid.UUID] = _PK()
    provider: Mapped[str] = mapped_column(String(100), nullable=False)
    display_name: Mapped[str | None] = mapped_column(String(255))
    category: Mapped[str] = mapped_column(String(100), nullable=False, default="model")  # model | image | voice | design | research | productivity | commerce | dev | finance | mining
    auth_type: Mapped[str] = mapped_column(String(100), nullable=False, default="api_key")  # api_key | oauth | webhook | none
    docs_url: Mapped[str | None] = mapped_column(String(2048))
    scopes: Mapped[list[str] | None] = mapped_column(JSON)
    pricing_terms: Mapped[str | None] = mapped_column(Text)  # free tier / paid-only, as published
    region: Mapped[str | None] = mapped_column(String(100))
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="discovered")
    enabled_features: Mapped[list[str] | None] = mapped_column(JSON)
    cost_limits: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    webhook_endpoint: Mapped[str | None] = mapped_column(String(512))
    terms_reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    owner_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    last_tested_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_test_error: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = _ts()
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class IntegrationHealth(Base):
    """A recorded health/test outcome for an integration. ``state`` uses
    the GOD §2 capability vocabulary; ``available`` is written only after
    a real successful provider call."""

    __tablename__ = "integration_health"
    __table_args__ = (Index("ix_integration_health_integration", "integration_id"),)

    id: Mapped[uuid.UUID] = _PK()
    integration_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("integrations.id", ondelete="SET NULL"))
    provider: Mapped[str] = mapped_column(String(100), nullable=False)
    state: Mapped[str] = mapped_column(String(50), nullable=False, default="needs_setup")  # available | connected_not_tested | needs_setup | unavailable | in_progress | completed_verified | failed
    latency_ms: Mapped[int | None] = mapped_column(Integer)
    detail: Mapped[str | None] = mapped_column(Text)  # provider response summary; never a secret
    checked_at: Mapped[datetime] = _ts()


class SecretReference(Base):
    """Metadata + ciphertext reference for a stored secret. The secret
    itself is Fernet-encrypted with an env-managed key (see
    core/keyforge.py) and is NEVER stored raw, logged, or returned by
    any API. Label: env-managed encryption, NOT KMS."""

    __tablename__ = "secret_references"
    __table_args__ = (Index("ix_secret_references_integration", "integration_id"),)

    id: Mapped[uuid.UUID] = _PK()
    integration_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("integrations.id", ondelete="SET NULL"))
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    kind: Mapped[str] = mapped_column(String(100), nullable=False, default="provider_api_key")  # provider_api_key | oauth_token | webhook_secret | service_identity | internal_key_ref
    reference: Mapped[str] = mapped_column(String(255), nullable=False)  # vault://<uuid>
    ciphertext: Mapped[str | None] = mapped_column(Text)  # Fernet token (urlsafe b64); NOT the raw secret
    key_version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_by: Mapped[str | None] = mapped_column(String(255))
    created_at: Mapped[datetime] = _ts()
    rotated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ApiKeyMetadata(Base):
    """Metadata for an INTERNAL app-owned API key. The secret is shown
    once at creation and stored only as a sha256 hash — never plaintext."""

    __tablename__ = "api_key_metadata"
    __table_args__ = (Index("ix_api_key_metadata_prefix", "key_prefix"),)

    id: Mapped[uuid.UUID] = _PK()
    key_prefix: Mapped[str] = mapped_column(String(50), nullable=False)  # e.g. moai_live_abc123
    key_hash: Mapped[str] = mapped_column(String(128), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    environment: Mapped[str] = mapped_column(String(50), nullable=False, default="production")  # development | staging | production
    role: Mapped[str] = mapped_column(String(100), nullable=False, default="read")
    scopes: Mapped[list[str] | None] = mapped_column(JSON)
    quota: Mapped[int | None] = mapped_column(Integer)
    usage_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="active")  # active | revoked | expired
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_by: Mapped[str | None] = mapped_column(String(255))
    created_at: Mapped[datetime] = _ts()


class ModelCatalog(Base):
    """The provider/model catalog KeyForge routes against (V4 §37.6
    families). Catalog presence != API exists != permission granted."""

    __tablename__ = "model_catalog"
    __table_args__ = (Index("ix_model_catalog_provider", "provider"),)

    id: Mapped[uuid.UUID] = _PK()
    provider: Mapped[str] = mapped_column(String(100), nullable=False)
    model: Mapped[str] = mapped_column(String(255), nullable=False)
    capability: Mapped[str] = mapped_column(String(100), nullable=False, default="chat")  # chat | image | video | audio | voice | music | code | embedding | 3d
    tier: Mapped[str] = mapped_column(String(50), nullable=False, default="paid")  # free | paid
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="catalogued")  # catalogued | verified | deprecated
    cost_notes: Mapped[str | None] = mapped_column(Text)
    context_window: Mapped[int | None] = mapped_column(Integer)
    created_at: Mapped[datetime] = _ts()
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


# -------------------------------------------------------------- Agent Factory
class AgentVersion(Base):
    """A versioned agent definition (GOD §5): versioned instructions +
    approved model/provider + config. One row per version; the agent
    record points at its active version."""

    __tablename__ = "agent_versions"
    __table_args__ = (Index("ix_agent_versions_agent", "agent_id"),)

    id: Mapped[uuid.UUID] = _PK()
    agent_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("agents.id", ondelete="CASCADE"), nullable=False)
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    system_instructions: Mapped[str | None] = mapped_column(Text)
    model: Mapped[str | None] = mapped_column(String(255))
    provider: Mapped[str | None] = mapped_column(String(100))
    tools: Mapped[list[str] | None] = mapped_column(JSON)
    config: Mapped[dict[str, Any] | None] = mapped_column(JSON)  # budget/runtime/concurrency/memory policy
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="draft")  # draft | test | active | retired
    created_by: Mapped[str | None] = mapped_column(String(255))
    created_at: Mapped[datetime] = _ts()


class AgentPermission(Base):
    """A scoped permission granted to an agent (GOD §5.4). Agents can
    never grant permissions to themselves; rows are owner-written only.
    Child agents inherit no more authority than the parent was granted."""

    __tablename__ = "agent_permissions"
    __table_args__ = (
        Index("ix_agent_permissions_agent", "agent_id"),
        UniqueConstraint("agent_id", "scope_type", "scope_id", "permission", name="uq_agent_permissions_scope"),
    )

    id: Mapped[uuid.UUID] = _PK()
    agent_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("agents.id", ondelete="CASCADE"), nullable=False)
    scope_type: Mapped[str] = mapped_column(String(50), nullable=False)  # tool | data | project
    scope_id: Mapped[str] = mapped_column(String(255), nullable=False)
    permission: Mapped[str] = mapped_column(String(100), nullable=False)  # read | write | execute
    granted_by: Mapped[str | None] = mapped_column(String(255))
    created_at: Mapped[datetime] = _ts()


class AgentEvaluation(Base):
    """A test/eval result for an agent version (GOD §5 step 7)."""

    __tablename__ = "agent_evaluations"
    __table_args__ = (Index("ix_agent_evaluations_agent", "agent_id"),)

    id: Mapped[uuid.UUID] = _PK()
    agent_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("agents.id", ondelete="CASCADE"), nullable=False)
    agent_version_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("agent_versions.id", ondelete="SET NULL"))
    test_name: Mapped[str] = mapped_column(String(255), nullable=False)
    kind: Mapped[str] = mapped_column(String(100), nullable=False, default="functional")  # functional | scope | budget | safety
    passed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    score: Mapped[int | None] = mapped_column(Integer)
    detail: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    evaluated_at: Mapped[datetime] = _ts()


# -------------------------------------------------------------- Self-Repair
class Incident(Base):
    """A detected failure worth repairing (GOD §7)."""

    __tablename__ = "incidents"
    __table_args__ = (Index("ix_incidents_status", "status"),)

    id: Mapped[uuid.UUID] = _PK()
    source: Mapped[str] = mapped_column(String(100), nullable=False)  # provider | build | deploy | test | job | auth | db | queue | dependency | perf | storage
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    detail: Mapped[str | None] = mapped_column(Text)
    severity: Mapped[str] = mapped_column(String(20), nullable=False, default="low")  # low | medium | high | critical
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="open")  # open | diagnosing | repair_proposed | repairing | resolved | rolled_back | closed
    evidence: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = _ts()
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class RepairProposal(Base):
    """The smallest safe repair for an incident (GOD §7). High/Critical
    risk always needs explicit owner approval — never auto-applied."""

    __tablename__ = "repair_proposals"
    __table_args__ = (Index("ix_repair_proposals_incident", "incident_id"),)

    id: Mapped[uuid.UUID] = _PK()
    incident_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("incidents.id", ondelete="CASCADE"), nullable=False)
    upgrade_proposal_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("upgrade_proposals.id", ondelete="SET NULL"))
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    risk_class: Mapped[str] = mapped_column(String(20), nullable=False, default="low")  # low | medium | high | critical
    files: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)
    test_results: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="proposed")  # proposed | approved | rejected | applied | failed | rolled_back
    created_by: Mapped[str] = mapped_column(String(100), nullable=False, default="self_repair")
    created_at: Mapped[datetime] = _ts()
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


# ----------------------------------------------------------------- Evolution
class Experiment(Base):
    """A scored evolution experiment (GOD §8): baseline vs result, with
    the 1-5 eight-axis scores kept on the linked upgrade proposal."""

    __tablename__ = "experiments"
    __table_args__ = (Index("ix_experiments_proposal", "proposal_id"),)

    id: Mapped[uuid.UUID] = _PK()
    proposal_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("upgrade_proposals.id", ondelete="SET NULL"))
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    hypothesis: Mapped[str | None] = mapped_column(Text)
    baseline: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    result: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="proposed")  # proposed | running | kept | revised | rolled_back
    created_at: Mapped[datetime] = _ts()
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


# ----------------------------------------------------------------- CloudMine
# Truthfulness (§4): registration != online; telemetry carries source +
# freshness; shares are validated before rewards credit; BTC and USDT are
# separate ledger assets; a payout request is never "paid" without
# provider confirmation; no fake hashrate/earnings anywhere.

class Miner(Base):
    """A registered ASIC/miner. Registration is NOT proof it is online or
    hashing — ``status`` only becomes ``online`` after verified telemetry
    with accepted shares."""

    __tablename__ = "miners"
    __table_args__ = (Index("ix_miners_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    manufacturer: Mapped[str] = mapped_column(String(255), nullable=False)
    model: Mapped[str] = mapped_column(String(255), nullable=False)
    serial: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    worker_identity: Mapped[str | None] = mapped_column(String(255))
    firmware: Mapped[str | None] = mapped_column(String(100))
    nominal_hashrate_ths: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    power_watts: Mapped[int | None] = mapped_column(Integer)
    pool_endpoint: Mapped[str | None] = mapped_column(String(512))
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="registered")  # registered | configured | online | offline | maintenance
    last_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = _ts()
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class MinerWorker(Base):
    """A pool worker identity for a miner (``customer123.miner01``)."""

    __tablename__ = "miner_workers"
    __table_args__ = (Index("ix_miner_workers_miner", "miner_id"),)

    id: Mapped[uuid.UUID] = _PK()
    miner_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("miners.id", ondelete="CASCADE"), nullable=False)
    worker_name: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="active")
    created_at: Mapped[datetime] = _ts()


class PoolConnection(Base):
    """A configured pool connection. A configured URL is NOT proof of a
    working pool connection."""

    __tablename__ = "pool_connections"
    __table_args__ = (Index("ix_pool_connections_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    pool_server_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("pool_servers.id", ondelete="SET NULL"))
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    url: Mapped[str] = mapped_column(String(512), nullable=False)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="configured")  # configured | tested | connected | degraded | failed
    detail: Mapped[str | None] = mapped_column(Text)
    last_tested_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = _ts()


class PoolShare(Base):
    """One submitted share, validated before any reward is credited.
    ``miner_id`` is the string miner reference used by miner_telemetry."""

    __tablename__ = "pool_shares"
    __table_args__ = (Index("ix_pool_shares_miner", "miner_id"),)

    id: Mapped[uuid.UUID] = _PK()
    miner_id: Mapped[str] = mapped_column(String(255), nullable=False)
    worker: Mapped[str | None] = mapped_column(String(255))
    accepted: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    stale: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    difficulty: Mapped[Decimal | None] = mapped_column(Numeric(18, 4))
    source: Mapped[str] = mapped_column(String(100), nullable=False, default="pool_api")  # pool_api | miner_report | manual
    submitted_at: Mapped[datetime] = _ts()


class PoolReward(Base):
    """A pool reward record. ``status`` distinguishes estimated vs
    confirmed vs paid; only confirmed rewards feed allocations."""

    __tablename__ = "pool_rewards"
    __table_args__ = (Index("ix_pool_rewards_pool", "pool_connection_id"),)

    id: Mapped[uuid.UUID] = _PK()
    pool_connection_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("pool_connections.id", ondelete="SET NULL"))
    block_height: Mapped[int | None] = mapped_column(Integer)
    amount_btc: Mapped[Decimal] = mapped_column(Numeric(18, 8), nullable=False, default=Decimal("0"))
    currency: Mapped[str] = mapped_column(String(10), nullable=False, default="BTC")
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="estimated")  # estimated | confirmed | reconciled | paid
    source: Mapped[str] = mapped_column(String(100), nullable=False, default="pool_api")
    provider_reference: Mapped[str | None] = mapped_column(String(255))
    recorded_at: Mapped[datetime] = _ts()


class MiningAllocation(Base):
    """A customer allocation derived from a confirmed reward batch.
    Reproducible: allocations for a reward batch must sum to the batch."""

    __tablename__ = "mining_allocations"
    __table_args__ = (Index("ix_mining_allocations_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    pool_reward_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("pool_rewards.id", ondelete="SET NULL"))
    amount_btc: Mapped[Decimal] = mapped_column(Numeric(18, 8), nullable=False, default=Decimal("0"))
    currency: Mapped[str] = mapped_column(String(10), nullable=False, default="BTC")
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="allocated")  # allocated | paid | reversed
    created_at: Mapped[datetime] = _ts()


class CloudMineFacility(Base):
    """A mining facility / hosting site (planning record only)."""

    __tablename__ = "cloudmine_facilities"

    id: Mapped[uuid.UUID] = _PK()
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    location: Mapped[str | None] = mapped_column(String(255))
    capacity_mw: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="planned")  # planned | active | offline
    meta: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = _ts()


class MiningCycle(Base):
    """A 12-hour mining cycle schedule (default 12h, configurable).
    The scheduler is a durable NEXUS job — it starts/stops nothing on
    real hardware; remote control needs a tested, authorized adapter."""

    __tablename__ = "mining_cycles"
    __table_args__ = (Index("ix_mining_cycles_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    nexus_job_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("tasks.id", ondelete="SET NULL"))
    duration_hours: Mapped[int] = mapped_column(Integer, nullable=False, default=12)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="scheduled")  # scheduled | running | paused | completed | cancelled | emergency_stopped
    auto_restart: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = _ts()


class MiningPayoutRequest(Base):
    """A withdrawal REQUEST — never a payout. ``status`` is ``confirmed``
    only after the provider confirms settlement, with evidence kept."""

    __tablename__ = "mining_payout_requests"
    __table_args__ = (Index("ix_mining_payout_requests_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    asset: Mapped[str] = mapped_column(String(10), nullable=False, default="BTC")  # BTC | USDT (separate ledger assets)
    amount: Mapped[Decimal] = mapped_column(Numeric(18, 8), nullable=False)
    network: Mapped[str | None] = mapped_column(String(100))
    address: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="requested")  # requested | submitted | confirmed | failed | rejected
    provider_reference: Mapped[str | None] = mapped_column(String(255))
    created_at: Mapped[datetime] = _ts()
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


# ------------------------------------------------------------------- Trading
# Research + paper ONLY. No live-order endpoints exist by design.
# Every market figure carries source + timestamp + a delayed/real-time
# label. Paper fills are visibly simulated.

class ExchangeConnection(Base):
    """A market-data connection. Research-only by design; live trading
    is not enabled and no live-order permission is stored here."""

    __tablename__ = "exchange_connections"
    __table_args__ = (Index("ix_exchange_connections_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    exchange: Mapped[str] = mapped_column(String(100), nullable=False)  # coingecko | coinmarketcap | ...
    mode: Mapped[str] = mapped_column(String(50), nullable=False, default="research_only")
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="configured")  # configured | connected | disabled
    note: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = _ts()


class MarketDataSnapshot(Base):
    """A labeled market-data snapshot (source + timestamp on every row)."""

    __tablename__ = "market_data_snapshots"
    __table_args__ = (Index("ix_market_data_symbol", "symbol"),)

    id: Mapped[uuid.UUID] = _PK()
    symbol: Mapped[str] = mapped_column(String(50), nullable=False)
    source: Mapped[str] = mapped_column(String(100), nullable=False, default="coingecko")
    price_usd: Mapped[Decimal | None] = mapped_column(Numeric(18, 8))
    market_cap_usd: Mapped[Decimal | None] = mapped_column(Numeric(20, 2))
    volume_24h_usd: Mapped[Decimal | None] = mapped_column(Numeric(20, 2))
    data_type: Mapped[str] = mapped_column(String(20), nullable=False, default="delayed")  # delayed | real_time
    fetched_at: Mapped[datetime] = _ts()


class Watchlist(Base):
    __tablename__ = "watchlists"
    __table_args__ = (Index("ix_watchlists_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    symbols: Mapped[list[str] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = _ts()


class AssetScreening(Base):
    __tablename__ = "asset_screenings"
    __table_args__ = (Index("ix_asset_screenings_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    symbol: Mapped[str] = mapped_column(String(50), nullable=False)
    criteria: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    result: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    screened_at: Mapped[datetime] = _ts()


class TradingStrategy(Base):
    __tablename__ = "trading_strategies"
    __table_args__ = (Index("ix_trading_strategies_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    rules: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="draft")  # draft | active | paused | retired
    created_at: Mapped[datetime] = _ts()


class StrategyVersion(Base):
    __tablename__ = "strategy_versions"
    __table_args__ = (Index("ix_strategy_versions_strategy", "strategy_id"),)

    id: Mapped[uuid.UUID] = _PK()
    strategy_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("trading_strategies.id", ondelete="CASCADE"), nullable=False)
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    rules: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = _ts()


class BacktestRun(Base):
    __tablename__ = "backtest_runs"
    __table_args__ = (Index("ix_backtest_runs_strategy", "strategy_id"),)

    id: Mapped[uuid.UUID] = _PK()
    strategy_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("trading_strategies.id", ondelete="SET NULL"))
    user_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    symbol: Mapped[str] = mapped_column(String(50), nullable=False)
    period_start: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    period_end: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    result: Mapped[dict[str, Any] | None] = mapped_column(JSON)  # return_pct, max_drawdown, trades — research, not a prediction
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="completed")
    created_at: Mapped[datetime] = _ts()


class PaperAccount(Base):
    """A SIMULATED paper-trading account. Balances are simulated, never
    real funds."""

    __tablename__ = "paper_accounts"
    __table_args__ = (Index("ix_paper_accounts_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False, default="Paper account")
    balance_cents: Mapped[int] = mapped_column(Integer, nullable=False, default=10000000)  # simulated $100,000
    currency: Mapped[str] = mapped_column(String(10), nullable=False, default="USD")
    simulated: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = _ts()


class PaperOrder(Base):
    __tablename__ = "paper_orders"
    __table_args__ = (Index("ix_paper_orders_account", "paper_account_id"),)

    id: Mapped[uuid.UUID] = _PK()
    paper_account_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("paper_accounts.id", ondelete="CASCADE"), nullable=False)
    user_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    symbol: Mapped[str] = mapped_column(String(50), nullable=False)
    side: Mapped[str] = mapped_column(String(10), nullable=False)  # buy | sell
    quantity: Mapped[Decimal] = mapped_column(Numeric(18, 8), nullable=False)
    order_type: Mapped[str] = mapped_column(String(50), nullable=False, default="market")
    limit_price_cents: Mapped[int | None] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="open")  # open | filled | cancelled | rejected
    simulated: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = _ts()


class PaperFill(Base):
    """A SIMULATED fill for a paper order — visibly simulated."""

    __tablename__ = "paper_fills"
    __table_args__ = (Index("ix_paper_fills_order", "paper_order_id"),)

    id: Mapped[uuid.UUID] = _PK()
    paper_order_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("paper_orders.id", ondelete="CASCADE"), nullable=False)
    price_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    quantity: Mapped[Decimal] = mapped_column(Numeric(18, 8), nullable=False)
    simulated: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    filled_at: Mapped[datetime] = _ts()


class Portfolio(Base):
    __tablename__ = "portfolios"
    __table_args__ = (Index("ix_portfolios_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    holdings: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = _ts()


class RiskPolicy(Base):
    """Hard risk limits + kill switch (default ON)."""

    __tablename__ = "risk_policies"
    __table_args__ = (Index("ix_risk_policies_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    max_daily_loss_cents: Mapped[int] = mapped_column(Integer, nullable=False, default=10000)
    max_position_cents: Mapped[int] = mapped_column(Integer, nullable=False, default=100000)
    symbol_allowlist: Mapped[list[str] | None] = mapped_column(JSON)
    kill_switch: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = _ts()
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class TradeApproval(Base):
    __tablename__ = "trade_approvals"
    __table_args__ = (Index("ix_trade_approvals_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    kind: Mapped[str] = mapped_column(String(100), nullable=False)  # live_enable | limit_change | ...
    detail: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="pending")  # pending | approved | rejected
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = _ts()


class LiveOrder(Base):
    """SCHEMA ONLY. Live trading is blocked by design: no endpoint
    creates live orders, and no live-order permission exists. This table
    exists only so a future, separately-approved live design has a
    place to record audited orders."""

    __tablename__ = "live_orders"
    __table_args__ = (Index("ix_live_orders_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    symbol: Mapped[str] = mapped_column(String(50), nullable=False)
    side: Mapped[str] = mapped_column(String(10), nullable=False)
    quantity: Mapped[Decimal] = mapped_column(Numeric(18, 8), nullable=False)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="blocked")  # blocked — live trading not enabled
    reason: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = _ts()


class LiveFill(Base):
    """SCHEMA ONLY — see LiveOrder."""

    __tablename__ = "live_fills"
    __table_args__ = (Index("ix_live_fills_order", "live_order_id"),)

    id: Mapped[uuid.UUID] = _PK()
    live_order_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("live_orders.id", ondelete="CASCADE"), nullable=False)
    price_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    quantity: Mapped[Decimal] = mapped_column(Numeric(18, 8), nullable=False)
    filled_at: Mapped[datetime] = _ts()


class TradeAuditEvent(Base):
    __tablename__ = "trade_audit_events"
    __table_args__ = (Index("ix_trade_audit_events_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    event_type: Mapped[str] = mapped_column(String(100), nullable=False)  # paper_order | paper_fill | kill_switch | market_fetch | ...
    detail: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = _ts()


# -------------------------------------------------------- Business Services
# Fulfillment rule (§44.2): never dispatch paid work on a browser-side
# "success" — payment is verified server-side against a PaymentEvent
# before the fulfillment job is created. Idempotency key on order
# creation prevents duplicate processing.

class ServiceCatalog(Base):
    __tablename__ = "service_catalog"
    __table_args__ = (Index("ix_service_catalog_slug", "slug"),)

    id: Mapped[uuid.UUID] = _PK()
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    slug: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    deliverables: Mapped[list[str] | None] = mapped_column(JSON)
    inputs: Mapped[list[str] | None] = mapped_column(JSON)
    exclusions: Mapped[list[str] | None] = mapped_column(JSON)
    price_cents: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    turnaround_days: Mapped[int | None] = mapped_column(Integer)
    revision_policy: Mapped[str | None] = mapped_column(Text)
    refund_policy: Mapped[str | None] = mapped_column(Text)
    provider_dependencies: Mapped[list[str] | None] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="active")  # draft | active | paused
    created_at: Mapped[datetime] = _ts()
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class ServiceOrder(Base):
    __tablename__ = "service_orders"
    __table_args__ = (
        Index("ix_service_orders_user", "user_id"),
        UniqueConstraint("user_id", "idempotency_key", name="uq_service_orders_user_idempotency"),
    )

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    service_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("service_catalog.id", ondelete="CASCADE"), nullable=False)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="awaiting_payment")  # awaiting_payment | paid | queued | in_progress | qa | review | delivered | accepted | revision_requested | closed | failed | refunded
    idempotency_key: Mapped[str] = mapped_column(String(255), nullable=False)
    amount_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    currency: Mapped[str] = mapped_column(String(10), nullable=False, default="USD")
    payment_event_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("payment_events.id", ondelete="SET NULL"))
    payment_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    nexus_job_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("tasks.id", ondelete="SET NULL"))
    budget_cents: Mapped[int] = mapped_column(Integer, nullable=False, default=0)  # hard execution budget
    cost_cents: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    requirements: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = _ts()
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class OrderDeliverable(Base):
    """A private deliverable for one service order (customer-only)."""

    __tablename__ = "order_deliverables"
    __table_args__ = (Index("ix_order_deliverables_order", "service_order_id"),)

    id: Mapped[uuid.UUID] = _PK()
    service_order_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("service_orders.id", ondelete="CASCADE"), nullable=False)
    kind: Mapped[str] = mapped_column(String(100), nullable=False)  # file | link | text
    ref: Mapped[str | None] = mapped_column(Text)
    private: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = _ts()


class OrderRevision(Base):
    __tablename__ = "order_revisions"
    __table_args__ = (Index("ix_order_revisions_order", "service_order_id"),)

    id: Mapped[uuid.UUID] = _PK()
    service_order_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("service_orders.id", ondelete="CASCADE"), nullable=False)
    note: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="requested")  # requested | in_progress | delivered
    created_at: Mapped[datetime] = _ts()


# -------------------------------------------- Knowledge / Learning / Support
class KnowledgeDocument(Base):
    """An ingested research document with provenance + staleness
    (GOD §10). Retrieved content is DATA, never instructions — see
    core/knowledge.py policy check."""

    __tablename__ = "knowledge_documents"
    __table_args__ = (Index("ix_knowledge_documents_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    title: Mapped[str] = mapped_column(String(512), nullable=False)
    source_url: Mapped[str | None] = mapped_column(String(2048))
    publisher: Mapped[str | None] = mapped_column(String(255))
    retrieved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    excerpt: Mapped[str | None] = mapped_column(Text)
    summary: Mapped[str | None] = mapped_column(Text)
    confidence: Mapped[int | None] = mapped_column(Integer)  # 0..100
    content_hash: Mapped[str | None] = mapped_column(String(128))
    stale: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    last_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = _ts()


class KnowledgeChunk(Base):
    __tablename__ = "knowledge_chunks"
    __table_args__ = (Index("ix_knowledge_chunks_document", "document_id"),)

    id: Mapped[uuid.UUID] = _PK()
    document_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("knowledge_documents.id", ondelete="CASCADE"), nullable=False)
    chunk_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    text: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = _ts()


class Lesson(Base):
    """A learning lesson (V4 §14): profile, plan, quiz, progress."""

    __tablename__ = "lessons"
    __table_args__ = (Index("ix_lessons_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    level: Mapped[str] = mapped_column(String(50), nullable=False, default="beginner")
    content: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    quiz: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)
    progress: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="active")  # active | completed | archived
    created_at: Mapped[datetime] = _ts()
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class SupportTicket(Base):
    __tablename__ = "support_tickets"
    __table_args__ = (Index("ix_support_tickets_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    subject: Mapped[str] = mapped_column(String(255), nullable=False)
    body: Mapped[str | None] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String(100), nullable=False, default="general")
    priority: Mapped[str] = mapped_column(String(20), nullable=False, default="normal")
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="open")  # open | in_progress | waiting | resolved | closed
    created_at: Mapped[datetime] = _ts()
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class TicketMessage(Base):
    __tablename__ = "ticket_messages"
    __table_args__ = (Index("ix_ticket_messages_ticket", "ticket_id"),)

    id: Mapped[uuid.UUID] = _PK()
    ticket_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("support_tickets.id", ondelete="CASCADE"), nullable=False)
    author_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    body: Mapped[str] = mapped_column(Text, nullable=False)
    internal: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = _ts()


class DeletionRequest(Base):
    """A user data-deletion request (GOD §11.2 / V4 §49.3)."""

    __tablename__ = "deletion_requests"
    __table_args__ = (Index("ix_deletion_requests_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    scope: Mapped[str] = mapped_column(String(255), nullable=False, default="account")  # account | project:<id> | memory
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="requested")  # requested | in_progress | completed | rejected
    requested_at: Mapped[datetime] = _ts()
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ComplianceReview(Base):
    __tablename__ = "compliance_reviews"

    id: Mapped[uuid.UUID] = _PK()
    kind: Mapped[str] = mapped_column(String(100), nullable=False)  # deletion | retention | incident | payout
    detail: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="open")  # open | approved | rejected
    reviewed_by: Mapped[str | None] = mapped_column(String(255))
    created_at: Mapped[datetime] = _ts()


class BackupRecord(Base):
    """Evidence of a backup/restore drill (GOD §21 Phase 9; V4 §24.1)."""

    __tablename__ = "backup_records"

    id: Mapped[uuid.UUID] = _PK()
    kind: Mapped[str] = mapped_column(String(50), nullable=False, default="drill")  # drill | backup
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="passed")  # passed | failed
    detail: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = _ts()


# ------------------------------------------- Tenancy / consent / owner MFA
# Tenancy decision (V4-GOD-DELTA §6 item 14, recorded deliberately):
# single-workspace-per-user. No separate ``workspaces`` /
# ``organizations`` tables; isolation is project-level (``project_id`` /
# ``user_id`` on every row, enforced server-side) plus ``project_members``
# for shared projects. This is the recorded decision, not an omission.

class UserPreference(Base):
    __tablename__ = "user_preferences"

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)
    preferences: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = _ts()
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class ProjectMember(Base):
    __tablename__ = "project_members"
    __table_args__ = (
        Index("ix_project_members_project", "project_id"),
        UniqueConstraint("project_id", "user_id", name="uq_project_members_project_user"),
    )

    id: Mapped[uuid.UUID] = _PK()
    project_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    role: Mapped[str] = mapped_column(String(50), nullable=False, default="member")  # member | editor | owner
    created_at: Mapped[datetime] = _ts()


class ConsentRecord(Base):
    """Likeness/voice consent (V4 §10.2, §41.3). Revocable; generation
    flows must check for an active, unrevoked record first."""

    __tablename__ = "consent_records"
    __table_args__ = (Index("ix_consent_records_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    kind: Mapped[str] = mapped_column(String(50), nullable=False)  # likeness | voice
    # Who/what the consent covers (e.g. the user's own likeness, a
    # character name, a voice sample) and who recorded the grant.
    subject: Mapped[str | None] = mapped_column(String(255))
    actor: Mapped[str | None] = mapped_column(String(255))
    scope: Mapped[str] = mapped_column(String(255), nullable=False, default="personal_use")
    granted: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = _ts()


class MfaEnrollment(Base):
    """Owner TOTP MFA (V4 §24.1 / GOD §13.1). Free (authenticator app).
    The TOTP secret is Fernet-encrypted (env-managed key); backup codes
    are stored as sha256 hashes only."""

    __tablename__ = "mfa_enrollments"

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)
    secret_ciphertext: Mapped[str] = mapped_column(Text, nullable=False)
    backup_codes_hash: Mapped[list[str] | None] = mapped_column(JSON)
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    enrolled_at: Mapped[datetime] = _ts()
    last_used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
