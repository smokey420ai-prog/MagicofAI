"""Planet registry user-state + sync tables (migration 0019).

Dec 23, 2026 scale wave: all 200,153 planets live in the canonical
registry (deterministic generators + sharded directory dataset), so
Postgres does NOT store 200,153 planet rows or billions of citizen
rows. Neon holds what must be durable and tenant-scoped:
- user_planet_state: favorites / history / explored markers per user
  (allowance ledger itself stays in planet_access AppEvents).
- user_sync_state: versioned JSON sync blobs for quest progress,
  friendship/journal/brain memory, home galaxy, ship/avatar, Royale
  stats — one row per (user, key), optimistic version check.
- planet_registry_meta: single-row registry version/counts/checksum
  audit record written by the registry audit job.
All rows tenant-scoped by user_id; API enforces owner-of-row only.
"""
from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (Boolean, DateTime, ForeignKey, Index, Integer, JSON,
                        String, UniqueConstraint)
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base, utcnow


class UserPlanetState(Base):
    __tablename__ = "user_planet_state"
    __table_args__ = (
        UniqueConstraint("user_id", "planet_id",
                         name="uq_user_planet_state_user_planet"),
        Index("ix_user_planet_state_user_fav", "user_id", "favorite"),
        Index("ix_user_planet_state_user_seen", "user_id", "last_seen_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False)
    planet_id: Mapped[str] = mapped_column(String(40), nullable=False)
    planet_class: Mapped[str] = mapped_column(String(20), nullable=False)
    favorite: Mapped[bool] = mapped_column(Boolean, nullable=False,
                                           default=False)
    visit_count: Mapped[int] = mapped_column(Integer, nullable=False,
                                             default=0)
    last_seen_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow,
        onupdate=utcnow)


class UserSyncState(Base):
    __tablename__ = "user_sync_state"
    __table_args__ = (
        UniqueConstraint("user_id", "sync_key",
                         name="uq_user_sync_state_user_key"),
        Index("ix_user_sync_state_user", "user_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False)
    # quest_progress | friendship_journal | brain_memory | home_galaxy |
    # ship_garage | avatar_looks | royale_stats | network_prefs
    sync_key: Mapped[str] = mapped_column(String(60), nullable=False)
    payload: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False,
                                                    default=dict)
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow,
        onupdate=utcnow)


class PlanetRegistryMeta(Base):
    __tablename__ = "planet_registry_meta"

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    registry_version: Mapped[str] = mapped_column(String(80), nullable=False)
    total_planets: Mapped[int] = mapped_column(Integer, nullable=False)
    by_class: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False,
                                                     default=dict)
    checksum: Mapped[str] = mapped_column(String(64), nullable=False,
                                          default="")
    audited_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow)


class CreationProposal(Base):
    """User proposal for main Multiverse planet/feature/skill.

    Users/agents/characters may only propose; James (via Sovereign +
    workforce) reviews, builds and publishes. Credited if adopted.
    """
    __tablename__ = "creation_proposals"
    __table_args__ = (
        Index("ix_creation_proposals_status", "status"),
        Index("ix_creation_proposals_user", "user_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False)
    kind: Mapped[str] = mapped_column(String(20), nullable=False)
    # planet | feature | skill
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(String(4000), nullable=False)
    payload: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False,
                                                    default=dict)
    status: Mapped[str] = mapped_column(String(20), nullable=False,
                                        default="pending")
    # pending | adopted | declined | built
    review_note: Mapped[str | None] = mapped_column(String(1000))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow,
        onupdate=utcnow)


class MainMultiverseAddition(Base):
    """James-only main Multiverse creation studio records.

    Draft/preview records never inflate the public 200,153 count;
    only status='published' planet additions extend the registry
    beyond it, by James's explicit approval through Sovereign.
    Features/skills publish into the taxonomy the same way.
    Versioned + reversible (status='rolled_back').
    """
    __tablename__ = "main_multiverse_additions"
    __table_args__ = (
        Index("ix_main_additions_kind_status", "kind", "status"),
        UniqueConstraint("slug", name="uq_main_additions_slug"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    kind: Mapped[str] = mapped_column(String(20), nullable=False)
    # planet | feature | skill
    slug: Mapped[str] = mapped_column(String(120), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    planet_class: Mapped[str | None] = mapped_column(String(20))
    payload: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False,
                                                    default=dict)
    status: Mapped[str] = mapped_column(String(20), nullable=False,
                                        default="draft")
    # draft | preview | published | rolled_back
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    proposal_id: Mapped[uuid.UUID | None] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("creation_proposals.id", ondelete="SET NULL"))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow,
        onupdate=utcnow)
    published_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True))
