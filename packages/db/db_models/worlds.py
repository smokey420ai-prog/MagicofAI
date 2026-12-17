"""Worlds / stories / episodes / scenes + voice clones (migration 0010).

V4 §41 world bible + story pipeline, V4 §10.2/§41.3 likeness/voice
consent, V4 §5/§39 21-avatar roster (seeded as ``characters`` rows —
see ``db_models.seed.seed_roster``).

World bible (``worlds.bible`` JSON): geography, climate, history,
factions, cultures, languages, tech/magic rules, economy, timelines,
landmarks, character relationships, conflict systems, visual
references, maps, continuity constraints (§41.1). ``canon_version``
bumps on every canon change; the World Agent checks contradictions
against the bible + prior versions.

Story pipeline (§41.2): idea → premise → logline → theme → outline →
character arcs → episode outline → script → dialogue pass →
storyboard → production → animatic → final assets → edit →
captions/audio mix → review → export. A story is revisable per stage
WITHOUT destroying prior versions: every stage change snapshots the
previous content into ``story_versions`` (``current_version`` counts
up). Episodes follow the 15-minute pacing template (hook 1 / setup 3 /
conflict 4 / climax 4 / resolution + next-episode hook 3) stored in
``episodes.pacing``; scene-based production only — a 15-minute target
is not a promise that any provider renders one continuous clip.

Consent: linking a character to a story (likeness use in a story/TV)
requires an active, unrevoked ``consent_records`` row
(kind="likeness") — enforced server-side in the worlds router (see
``core/consent.py``). Voice cloning requires kind="voice" (see
``routers/voice.py``). Revoked consent blocks; there is no override.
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
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base, utcnow

# Story pipeline stages (§41.2), in order. ``stage`` on a story is
# always one of these; advancing snapshots the prior content.
STORY_STAGES = (
    "idea", "premise", "logline", "theme", "outline", "character_arcs",
    "episode_outline", "script", "dialogue", "storyboard", "production",
    "animatic", "final_assets", "edit", "captions_mix", "review", "export",
)

WORLD_STATUSES = ("draft", "active", "archived")
STORY_STATUSES = ("draft", "in_production", "review", "published", "archived")
EPISODE_STATUSES = ("draft", "scripted", "storyboarded", "in_production", "review", "done")
SCENE_STATUSES = ("draft", "scripted", "storyboarded", "rendered", "done")

#: 15-minute episode pacing template (§41.4): hook 1 / setup 3 /
#: conflict 4 / climax 4 / resolution + next-episode hook 3.
DEFAULT_PACING = {"hook": 1, "setup": 3, "conflict": 4, "climax": 4,
                  "resolution_hook": 3}


class World(Base):
    """A world bible (§41.1): one invented world, owned by one user."""

    __tablename__ = "worlds"
    __table_args__ = (Index("ix_worlds_user", "user_id"),)

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    # World bible: geography, climate, history, factions, cultures,
    # languages, tech/magic rules, economy, timelines, landmarks,
    # relationships, conflict systems, visual refs, maps, continuity.
    bible: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="draft")
    canon_version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class Story(Base):
    """A story in a world (§41.2). ``content`` holds the current stage's
    payload (premise/outline/script/...); prior stages live in
    ``story_versions`` and are never overwritten."""

    __tablename__ = "stories"
    __table_args__ = (Index("ix_stories_user", "user_id"), Index("ix_stories_world", "world_id"))

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    world_id: Mapped[uuid.UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("worlds.id", ondelete="SET NULL")
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    logline: Mapped[str | None] = mapped_column(Text)
    theme: Mapped[str | None] = mapped_column(String(255))
    synopsis: Mapped[str | None] = mapped_column(Text)
    stage: Mapped[str] = mapped_column(String(50), nullable=False, default="idea")
    current_version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    content: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="draft")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class StoryVersion(Base):
    """One immutable snapshot of a story's content at a pipeline stage.
    Advancing (or revising) a stage appends a version; nothing here is
    ever edited in place."""

    __tablename__ = "story_versions"
    __table_args__ = (
        Index("ix_story_versions_story", "story_id"),
        UniqueConstraint("story_id", "version", name="uq_story_versions_story_version"),
    )

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    story_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("stories.id", ondelete="CASCADE"), nullable=False
    )
    version: Mapped[int] = mapped_column(Integer, nullable=False)
    stage: Mapped[str] = mapped_column(String(50), nullable=False)
    content: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    note: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class Episode(Base):
    """One episode of a story/series (§41.4). ``pacing`` is the 15-minute
    template (minutes per beat); ``duration_minutes`` is the explicit
    project setting, not a render promise."""

    __tablename__ = "episodes"
    __table_args__ = (
        Index("ix_episodes_story", "story_id"),
        UniqueConstraint("story_id", "number", name="uq_episodes_story_number"),
    )

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    story_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("stories.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    number: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    synopsis: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="draft")
    duration_minutes: Mapped[int | None] = mapped_column(Integer)
    pacing: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class Scene(Base):
    """One scene inside an episode — the unit of production."""

    __tablename__ = "scenes"
    __table_args__ = (
        Index("ix_scenes_episode", "episode_id"),
        UniqueConstraint("episode_id", "number", name="uq_scenes_episode_number"),
    )

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    episode_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("episodes.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    number: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str | None] = mapped_column(String(255))
    description: Mapped[str | None] = mapped_column(Text)
    script_text: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="draft")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class StoryCharacter(Base):
    """A character cast in a story (§41.2 story bibles link characters).
    Likeness use is consent-gated at link time (see ``core/consent``)."""

    __tablename__ = "story_characters"
    __table_args__ = (
        Index("ix_story_characters_story", "story_id"),
        UniqueConstraint("story_id", "character_id", name="uq_story_characters_story_character"),
    )

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    story_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("stories.id", ondelete="CASCADE"), nullable=False
    )
    character_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("characters.id", ondelete="CASCADE"), nullable=False
    )
    role_in_story: Mapped[str | None] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class StoryLocation(Base):
    """A location in a story (story bibles link locations, §41.2)."""

    __tablename__ = "story_locations"
    __table_args__ = (
        Index("ix_story_locations_story", "story_id"),
        UniqueConstraint("story_id", "name", name="uq_story_locations_story_name"),
    )

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    story_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("stories.id", ondelete="CASCADE"), nullable=False
    )
    world_id: Mapped[uuid.UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("worlds.id", ondelete="SET NULL")
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class VoiceClone(Base):
    """A persisted cloned voice (ElevenLabs ``voice_id``).

    ``POST /voice/clone`` returns a ``voice_id`` from the provider; the
    row is the durable record of it — ``GET /voice/clones`` reads from
    this table, never from a live provider list alone. A clone is never
    invented: a row exists only after the provider returned a real id.
    ``is_active`` lets the owner disable a clone without deleting the
    audit trail; deleting the row does not delete the provider voice.
    """

    __tablename__ = "voice_clones"
    __table_args__ = (
        Index("ix_voice_clones_user", "user_id"),
        UniqueConstraint("voice_id", name="uq_voice_clones_voice_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    voice_id: Mapped[str] = mapped_column(String(255), nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    provider: Mapped[str] = mapped_column(String(50), nullable=False, default="elevenlabs")
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
