"""Agent self-improvement models: R&D research queue/runs, upgrade proposals,
applied-upgrade version history.

Every upgrade the R&D agents draft is staged here as a *proposal* and goes
live only after the owner approves it (see ``core/upgrade_proposals.py``).
Nothing in this module ever writes to production files or calls a paid API.
"""
from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base, utcnow


class ResearchTopic(Base):
    """An owner-fed research topic (the R&D queue).

    ``status``: queued | in_progress | done | skipped.
    ``source_url`` is an optional owner-submitted link to research.
    """

    __tablename__ = "research_topics"
    __table_args__ = (Index("ix_research_topics_status", "status"),)

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    detail: Mapped[str | None] = mapped_column(Text)
    source_url: Mapped[str | None] = mapped_column(String(2048))
    section: Mapped[str] = mapped_column(String(50), nullable=False, default="general")
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="queued")
    created_by_id: Mapped[uuid.UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class ResearchRun(Base):
    """One R&D research run (manual/owner-triggered or scheduled).

    ``mode`` is honest about where the research came from: ``tavily`` when a
    TAVILY_API_KEY is configured (free tier, 1,000 credits/mo), otherwise
    ``queue_doc`` — findings drawn from the owner-fed queue and the repo's
    own ``docs/INTELLIGENCE-SOURCES.md``. No mode ever calls a paid API.
    ``findings`` / ``sources`` are JSON lists of ``{title, summary, url}``
    dicts. ``trigger``: manual | scheduled.
    """

    __tablename__ = "research_runs"
    __table_args__ = (Index("ix_research_runs_status", "status"),)

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    topic_id: Mapped[uuid.UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("research_topics.id", ondelete="SET NULL")
    )
    trigger: Mapped[str] = mapped_column(String(50), nullable=False, default="manual")
    mode: Mapped[str] = mapped_column(String(50), nullable=False, default="queue_doc")
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="running")
    findings: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)
    sources: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)
    proposals_created: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    error: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class UpgradeProposal(Base):
    """A staged, reviewable upgrade drafted by the R&D agents.

    ``files`` is a JSON list of ``{path, action, content, base_sha256}``:
    ``path`` is repo-relative, ``action`` is create | modify | delete,
    ``content`` is the full new file content (create/modify), and
    ``base_sha256`` is the hash of the file when the proposal was drafted
    (modify/delete) — apply refuses to write if the live file changed
    since (optimistic concurrency; the proposal goes ``stale`` instead).

    ``status``: proposed | approved | rejected | applied | failed |
    rolled_back | stale. ``version`` is set at apply time (monotonic per
    proposal history). ``approval_item_id`` links the mirrored
    ``approval_items`` row so the proposal also shows on the existing
    owner Approvals board. ``test_results`` is the test-gate report
    (smoke suite counts + output tail) — a proposal with no passing gate
    is never offered for approval.
    """

    __tablename__ = "upgrade_proposals"
    __table_args__ = (Index("ix_upgrade_proposals_status", "status"),)

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    research_run_id: Mapped[uuid.UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("research_runs.id", ondelete="SET NULL")
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    summary: Mapped[str | None] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String(100), nullable=False, default="general")
    section: Mapped[str] = mapped_column(String(50), nullable=False, default="general")
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="proposed")
    sources: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)
    files: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)
    diff_summary: Mapped[str | None] = mapped_column(Text)
    test_results: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    # Evolution 1-5 scores on 8 axes (GOD §8) with explanations:
    # {value, reliability, security, performance, cost, urgency, effort,
    #  risk} each {score: 1..5, reason: str}; plus weighted_total.
    # High regression-risk scores (>=4) block auto-apply — see
    # core/upgrade_proposals.py::requires_explicit_approval.
    scores: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    version: Mapped[int | None] = mapped_column(Integer)
    approval_item_id: Mapped[uuid.UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("approval_items.id", ondelete="SET NULL")
    )
    created_by: Mapped[str] = mapped_column(String(100), nullable=False, default="rd_agent")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    applied_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class AppliedUpgrade(Base):
    """Version history of applied upgrades (one row per apply).

    ``backup_dir`` points at ``apps/api/upgrades/backups/<version>/`` where
    the pre-apply originals live (or a ``.deleted`` marker for files the
    upgrade created). ``status``: applied | rolled_back | failed.
    """

    __tablename__ = "applied_upgrades"
    __table_args__ = (Index("ix_applied_upgrades_version", "version"),)

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    proposal_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("upgrade_proposals.id", ondelete="CASCADE"), nullable=False
    )
    version: Mapped[int] = mapped_column(Integer, nullable=False)
    backup_dir: Mapped[str | None] = mapped_column(String(512))
    files: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="applied")
    auto_applied: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    applied_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    rolled_back_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
