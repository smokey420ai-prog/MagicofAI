"""V11.0 blueprint systems (migration 0017, Dec 13, 2026).

Owner uploaded "Magic of AI 2.0 Complete Unified Master Blueprint
V11.0" and directed adding its skills/features/systems/agents.
New tables for the genuinely-missing, free-buildable systems:

- ``ai_network_nodes`` / ``ai_network_messages`` /
  ``ai_network_traces`` — Part III AI Network: node registry,
  agent-to-agent message broker envelopes, routing/collaboration
  traces. Provider secrets are NEVER stored here; nodes only record
  credential *status* (configured / not configured).
- ``member_agents`` / ``member_agent_messages`` — §15 Agent Maker:
  every member's own private agents (18 templates), versioned,
  pausable, with per-agent conversation history.
- ``user_memory_items`` — §16 personal memory with user controls
  (inspect/search/correct/pin/export/disable/delete). No secrets.
- ``learning_sets`` / ``learning_attempts`` — §37 Learning
  Companion flashcards + quizzes with scored attempts.

Tenant isolation: every member-owned row carries ``user_id`` and
routers 404 (never leak) on another user's ids. Platform nodes have
``user_id`` NULL; owner-only nodes (GOD AI, brain cores) carry
``visibility='owner'`` and are never returned to regular users.
"""
from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Index, Integer, String, Text
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base, utcnow

AI_NETWORK_NODE_KINDS = (
    "external_api", "open_weight_hosted", "local_model",
    "internal_agent", "member_agent", "owner_agent",
    "tool_service", "domain_intelligence", "system",
)
AI_NETWORK_NODE_STATUSES = ("active", "paused", "quarantined", "disabled", "pending_validation")
AI_NETWORK_CAPABILITIES = (
    "reasoning", "coding", "research", "image", "audio", "speech",
    "transcribe", "video", "3d", "data", "translation", "search",
    "creative", "coordination", "education", "business", "finance",
)
COLLABORATION_PATTERNS = (
    "sequential", "parallel", "debate", "ensemble",
    "supervisor", "human_in_loop", "fallback", "reflexion",
)
MEMORY_CATEGORIES = (
    "preference", "agent_instruction", "project_decision", "canon",
    "world_lore", "story_continuity", "app_architecture",
    "research_note", "document", "lesson", "general",
)
MEMBER_AGENT_TEMPLATES = (
    "researcher", "writer", "tutor", "coding_assistant", "qa_tester",
    "security_reviewer", "creative_director", "character_designer",
    "world_builder", "music_producer", "voice_director", "animator",
    "video_editor", "artist_3d", "business_planner", "marketer",
    "data_analyst", "support_assistant",
)


class AiNetworkNode(Base):
    """One registered AI Network node (provider/model/agent/service)."""

    __tablename__ = "ai_network_nodes"
    __table_args__ = (
        Index("ix_ai_network_nodes_slug", "slug", unique=True),
        Index("ix_ai_network_nodes_user", "user_id"),
        Index("ix_ai_network_nodes_status", "status"),
    )

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    slug: Mapped[str] = mapped_column(String(120), nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    kind: Mapped[str] = mapped_column(String(40), nullable=False, default="external_api")
    provider: Mapped[str | None] = mapped_column(String(80))
    model: Mapped[str | None] = mapped_column(String(200))
    description: Mapped[str | None] = mapped_column(Text)
    capabilities: Mapped[list[str] | None] = mapped_column(JSON)
    modalities: Mapped[list[str] | None] = mapped_column(JSON)
    trust_tier: Mapped[str] = mapped_column(String(30), nullable=False, default="standard")
    status: Mapped[str] = mapped_column(String(30), nullable=False, default="active")
    health_status: Mapped[str] = mapped_column(String(30), nullable=False, default="unknown")
    credential_status: Mapped[str] = mapped_column(String(30), nullable=False, default="not_required")
    free_tier: Mapped[str | None] = mapped_column(Text)
    visibility: Mapped[str] = mapped_column(String(20), nullable=False, default="members")
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE")
    )
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    meta: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )


class AiNetworkMessage(Base):
    """Agent-to-agent broker envelope (V11 §6.4). Summaries/references,
    never whole private histories."""

    __tablename__ = "ai_network_messages"
    __table_args__ = (
        Index("ix_ai_network_messages_user_created", "user_id", "created_at"),
        Index("ix_ai_network_messages_task", "task_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    task_id: Mapped[str] = mapped_column(String(64), nullable=False)
    parent_task_id: Mapped[str | None] = mapped_column(String(64))
    sender: Mapped[str] = mapped_column(String(160), nullable=False)
    recipient: Mapped[str] = mapped_column(String(160), nullable=False)
    capability: Mapped[str] = mapped_column(String(40), nullable=False, default="reasoning")
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    data_classification: Mapped[str] = mapped_column(String(30), nullable=False, default="private")
    permission_scope: Mapped[str] = mapped_column(String(80), nullable=False, default="task_only")
    approval_required: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    status: Mapped[str] = mapped_column(String(30), nullable=False, default="delivered")
    result_summary: Mapped[str | None] = mapped_column(Text)
    trace_id: Mapped[str | None] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class AiNetworkTrace(Base):
    """One routing/collaboration trace: which nodes participated, how
    long it took, and the honest outcome."""

    __tablename__ = "ai_network_traces"
    __table_args__ = (Index("ix_ai_network_traces_user_created", "user_id", "created_at"),)

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    kind: Mapped[str] = mapped_column(String(30), nullable=False)  # route | collaborate | message
    capability: Mapped[str | None] = mapped_column(String(40))
    pattern: Mapped[str | None] = mapped_column(String(30))
    nodes: Mapped[list[str] | None] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(30), nullable=False, default="completed")
    latency_ms: Mapped[int | None] = mapped_column(Integer)
    detail: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class MemberAgent(Base):
    """A member-created personal agent (V11 §15). Private to its owner."""

    __tablename__ = "member_agents"
    __table_args__ = (Index("ix_member_agents_user_created", "user_id", "created_at"),)

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    template: Mapped[str] = mapped_column(String(40), nullable=False, default="researcher")
    role: Mapped[str | None] = mapped_column(String(200))
    description: Mapped[str | None] = mapped_column(Text)
    personality: Mapped[str | None] = mapped_column(String(200))
    instructions: Mapped[str] = mapped_column(Text, nullable=False)
    skills: Mapped[list[str] | None] = mapped_column(JSON)
    memory_scope: Mapped[str] = mapped_column(String(30), nullable=False, default="agent_private")
    autonomy_mode: Mapped[str] = mapped_column(String(30), nullable=False, default="ask_first")
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="active")
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    run_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )


class MemberAgentMessage(Base):
    """One turn in a member agent conversation (real model replies only)."""

    __tablename__ = "member_agent_messages"
    __table_args__ = (Index("ix_member_agent_messages_agent_created", "agent_id", "created_at"),)

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    agent_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("member_agents.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    role: Mapped[str] = mapped_column(String(20), nullable=False)  # user | agent
    content: Mapped[str] = mapped_column(Text, nullable=False)
    provider: Mapped[str | None] = mapped_column(String(60))
    model: Mapped[str | None] = mapped_column(String(200))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class UserMemoryItem(Base):
    """One personal memory item with full user controls (V11 §16)."""

    __tablename__ = "user_memory_items"
    __table_args__ = (Index("ix_user_memory_items_user_created", "user_id", "created_at"),)

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    category: Mapped[str] = mapped_column(String(40), nullable=False, default="general")
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    source: Mapped[str] = mapped_column(String(60), nullable=False, default="user")
    scope: Mapped[str] = mapped_column(String(30), nullable=False, default="private")
    pinned: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )


class LearningSet(Base):
    """AI-generated flashcards or quiz set (V11 §37). Real model output,
    parsed and stored; a row exists only after a real generation."""

    __tablename__ = "learning_sets"
    __table_args__ = (Index("ix_learning_sets_user_created", "user_id", "created_at"),)

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    kind: Mapped[str] = mapped_column(String(20), nullable=False)  # flashcards | quiz
    topic: Mapped[str] = mapped_column(String(300), nullable=False)
    level: Mapped[str] = mapped_column(String(30), nullable=False, default="beginner")
    items: Mapped[list[dict[str, Any]]] = mapped_column(JSON, nullable=False)
    provider: Mapped[str | None] = mapped_column(String(60))
    model: Mapped[str | None] = mapped_column(String(200))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class LearningAttempt(Base):
    """A scored quiz attempt (deterministic scoring, real progress)."""

    __tablename__ = "learning_attempts"
    __table_args__ = (Index("ix_learning_attempts_user_created", "user_id", "created_at"),)

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    set_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("learning_sets.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    answers: Mapped[list[int]] = mapped_column(JSON, nullable=False)
    score: Mapped[int] = mapped_column(Integer, nullable=False)
    total: Mapped[int] = mapped_column(Integer, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
