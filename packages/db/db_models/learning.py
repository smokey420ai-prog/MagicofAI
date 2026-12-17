"""Brain Learning memory banks (migration 0012).

The brain's memory is durable, accumulating, and versioned — nothing
learned lives only in a chat transcript or a temp file:

- ``knowledge_bank`` — facts, concepts, how-tos distilled from providers,
  web research, docs, and user interactions, with source + date.
- ``skills_bank`` — distilled skills (prompts, original code, knowledge)
  and how to use them; each skill is the brain's own original work.
- ``experience_bank`` — what worked, what failed, lessons from evals and
  real use.
- ``learned_capabilities`` — the expiry-insurance registry: one row per
  capability learned from a provider, with its source, date, and honest
  fallback status (``learned_locally`` = the distilled form works offline;
  ``needs_provider`` = it still needs the live provider).
- ``learning_events`` — the append-only audit log of everything learned,
  every fallback used, every expiry detected, every rollback, and every
  consolidation run.

Accumulation, never silent overwrite: when new learning updates or
corrects old knowledge, the old row stays (with its date) and is marked
superseded by the new row (``superseded_by_id``). Consolidation summarises
older entries into durable knowledge and marks the sources consolidated
(``consolidated_into_id``) — it never deletes them.

No credentials are ever stored in a bank. Distilled content is original
wording / original code with recorded sources — never copied proprietary
code or model weights.
"""
from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base, utcnow

# Providers the brain can learn from (plus "web" for general web research).
LEARN_PROVIDERS = (
    "gemini",
    "openrouter",
    "tavily",
    "cloudflare",
    "pollinations",
    "elevenlabs",
    "nvidia-nim",
    "ollama",
    "web",
)

# Honest fallback labels for a learned capability.
FALLBACK_STATUSES = ("learned_locally", "needs_provider")

# The three memory banks.
BANK_NAMES = ("knowledge", "skills", "experience")

KNOWLEDGE_ENTRY_TYPES = ("fact", "concept", "howto")
SKILL_KINDS = ("prompt", "code", "knowledge")
SKILL_EXECUTORS = ("render", "summarize", "none")
EXPERIENCE_KINDS = ("success", "failure", "lesson", "eval")
LEARNING_EVENT_KINDS = (
    "learn_pass",
    "fallback_used",
    "expiry_detected",
    "rollback",
    "web_research",
    "eval",
    "user_interaction",
    "consolidation",
)


class LearnedCapability(Base):
    """Expiry-insurance registry: one row per capability the brain learned
    from a connected provider (or from general learning).

    ``fallback_status`` is the honest label: ``learned_locally`` means the
    distilled form in the banks works offline; ``needs_provider`` means the
    capability still needs the live provider and the distilled form is only
    partial (prompts / knowledge, not live generation). ``provider_live``
    is None until the first expiry check runs, then True/False.
    """

    __tablename__ = "learned_capabilities"
    __table_args__ = (UniqueConstraint("slug", name="uq_learned_capabilities_slug"),)

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    slug: Mapped[str] = mapped_column(String(255), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    source_provider: Mapped[str] = mapped_column(String(50), nullable=False)
    source_detail: Mapped[str | None] = mapped_column(String(255))  # model / endpoint
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    fallback_status: Mapped[str] = mapped_column(String(30), nullable=False, default="learned_locally")
    provider_live: Mapped[bool | None] = mapped_column(Boolean)  # None = not checked yet
    last_provider_check_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    learned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    last_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    provenance: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    owner_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)


class KnowledgeBankEntry(Base):
    """Knowledge bank: one distilled fact, concept, or how-to.

    ``superseded_by_id`` points at the newer entry that corrected or
    replaced this one; the old row is kept with its date and marked
    inactive — never silently overwritten. ``consolidated_into_id`` points
    at the summary entry a consolidation run folded this entry into.
    """

    __tablename__ = "knowledge_bank"

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    entry_type: Mapped[str] = mapped_column(String(30), nullable=False)  # fact | concept | howto
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    source_provider: Mapped[str] = mapped_column(String(50), nullable=False)
    source_url: Mapped[str | None] = mapped_column(String(500))
    source_detail: Mapped[str | None] = mapped_column(String(255))
    capability_id: Mapped[uuid.UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("learned_capabilities.id", ondelete="SET NULL"))
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    superseded_by_id: Mapped[uuid.UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("knowledge_bank.id", ondelete="SET NULL"))
    consolidated: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    consolidated_into_id: Mapped[uuid.UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("knowledge_bank.id", ondelete="SET NULL"))
    learned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    provenance: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    owner_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)


class SkillsBankEntry(Base):
    """Skills bank: one distilled skill and how to use it.

    ``content`` is the brain's own original work (a prompt in its own
    wording, or original code it generated) — never copied provider code.
    ``executor`` says how the skill runs offline: ``render`` (fill the
    prompt template), ``summarize`` (extractive local summary), ``none``
    (knowledge only, no offline execution). ``verified`` is set when the
    skill has actually run locally and produced its expected output.
    """

    __tablename__ = "skills_bank"

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    capability_id: Mapped[uuid.UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("learned_capabilities.id", ondelete="SET NULL"))
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    kind: Mapped[str] = mapped_column(String(30), nullable=False)  # prompt | code | knowledge
    content: Mapped[str] = mapped_column(Text, nullable=False)
    executor: Mapped[str] = mapped_column(String(30), nullable=False, default="render")
    language: Mapped[str | None] = mapped_column(String(30))
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    verified: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    verification_detail: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    owner_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)


class ExperienceBankEntry(Base):
    """Experience bank: what worked, what failed, lessons from evals and
    real use. Every entry keeps its source (eval run, job, or interaction)
    and its outcome so later work can learn from it instead of repeating it.
    """

    __tablename__ = "experience_bank"

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    kind: Mapped[str] = mapped_column(String(30), nullable=False)  # success | failure | lesson | eval
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    source: Mapped[str | None] = mapped_column(String(255))  # eval run id / job id / "user interaction"
    outcome: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    learned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    owner_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)


class LearningEvent(Base):
    """Append-only audit log of Brain Learning: learn passes, fallbacks
    used, expiries detected, rollbacks, web research, eval lessons,
    user-interaction learning, and consolidation runs. The owner page
    reads this to review what was learned, when, and from where.
    """

    __tablename__ = "learning_events"

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    capability_id: Mapped[uuid.UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("learned_capabilities.id", ondelete="SET NULL"))
    bank: Mapped[str | None] = mapped_column(String(30))  # knowledge | skills | experience | registry
    kind: Mapped[str] = mapped_column(String(50), nullable=False)
    source: Mapped[str | None] = mapped_column(String(255))
    detail: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    owner_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
