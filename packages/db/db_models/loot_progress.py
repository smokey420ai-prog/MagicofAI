"""Server-validated story loot claims + story progress (migration
0024, v41).

Until v41 story loot (StoryLootPanel / storyLootV36) and story
checkpoints (storyProgressV36) lived only in browser localStorage,
so clearing storage or editing it could re-claim loot or rewrite
progress, and nothing synced across devices. These tables are the
server truth:

- loot_claims: one row per (user, planet, item_key) — claim-once,
  replay returns the original row. item_key is the canonical
  frontend loot id ``<planet_id>|loot|<slot 0-5>`` (the six seeded
  loot-table slots per planet), validated in the API.
- story_progress: one row per (user, planet) with monotonic
  (chapter, checkpoint) — the API max-merges lexicographically and
  never regresses; chapter is capped at 13.

HONEST LIMIT: the server validates claim-once, canonical planet /
item shape, rarity enum, daily claim sanity and monotonic progress.
It cannot prove client-side gameplay completion — a determined
client can still *request* a claim/progress it did not earn in play;
what it can no longer do is duplicate a claim, exceed the six real
loot slots per planet, mass-claim past the daily cap, or regress /
inflate progress past the chapter cap. Pickup/equip of earned loot
stays free for everyone (owner James 0 credits, same as all users
here); crafting/upgrading keeps its existing 1-credit server charge.
Exact 1,000,153 base planets unchanged; no planet rows added.
"""
from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import (CheckConstraint, DateTime, ForeignKey, Index,
                        Integer, String, UniqueConstraint)
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base, utcnow

LOOT_RARITIES = ("common", "uncommon", "rare", "epic", "legendary",
                 "mythic")
MAX_STORY_CHAPTER = 13
MAX_STORY_CHECKPOINT = 99
LOOT_SLOTS_PER_PLANET = 6  # storyLootV36 SOURCES table size


class LootClaim(Base):
    """Claim-once story-loot pickup (free; equip stays free/local)."""

    __tablename__ = "loot_claims"
    __table_args__ = (
        UniqueConstraint("user_id", "planet_id", "item_key",
                         name="uq_loot_claims_user_planet_item"),
        Index("ix_loot_claims_user_created", "user_id", "created_at"),
        Index("ix_loot_claims_user_planet", "user_id", "planet_id"),
        CheckConstraint(
            "rarity IN ('common','uncommon','rare','epic',"
            "'legendary','mythic')",
            name="ck_loot_claims_rarity"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False)
    planet_id: Mapped[str] = mapped_column(String(160), nullable=False)
    # Canonical frontend loot id: "<planet_id>|loot|<slot 0-5>".
    item_key: Mapped[str] = mapped_column(String(200), nullable=False)
    rarity: Mapped[str] = mapped_column(String(20), nullable=False,
                                        default="common")
    equipped_to: Mapped[str] = mapped_column(String(20), nullable=False,
                                             default="avatar")
    # avatar | companion | stored (snapshot at claim; equip is free)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow)


class StoryProgress(Base):
    """Monotonic per-planet story progress (never regresses)."""

    __tablename__ = "story_progress"
    __table_args__ = (
        UniqueConstraint("user_id", "planet_id",
                         name="uq_story_progress_user_planet"),
        Index("ix_story_progress_user", "user_id"),
        CheckConstraint("chapter >= 0 AND chapter <= 13",
                        name="ck_story_progress_chapter"),
        CheckConstraint("checkpoint >= 0 AND checkpoint <= 99",
                        name="ck_story_progress_checkpoint"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False)
    planet_id: Mapped[str] = mapped_column(String(160), nullable=False)
    chapter: Mapped[int] = mapped_column(Integer, nullable=False,
                                         default=0)
    checkpoint: Mapped[int] = mapped_column(Integer, nullable=False,
                                            default=0)
    version: Mapped[int] = mapped_column(Integer, nullable=False,
                                         default=1)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow,
        onupdate=utcnow)
