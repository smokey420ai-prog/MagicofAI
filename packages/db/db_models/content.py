"""Content models: media assets and studio generation jobs."""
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
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base, utcnow


class MediaAsset(Base):
    """A generated or uploaded media asset (image, audio, video, text)."""

    __tablename__ = "media_assets"
    __table_args__ = (Index("ix_media_assets_owner", "owner_id"),)

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    owner_id: Mapped[uuid.UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    kind: Mapped[str] = mapped_column(String(50), nullable=False)  # image, video, music, voice, text, avatar
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    url: Mapped[str] = mapped_column(Text, nullable=False)
    thumbnail_url: Mapped[str | None] = mapped_column(Text)
    meta: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    is_public: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class StudioJob(Base):
    """A render/generation job in one of the studios (text, image, music, voice, ...)."""

    __tablename__ = "studio_jobs"
    __table_args__ = (Index("ix_studio_jobs_user", "user_id"),)

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    studio_type: Mapped[str] = mapped_column(String(50), nullable=False)  # text, image, music, voice, ...
    prompt: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="queued")
    progress: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    result_url: Mapped[str | None] = mapped_column(Text)
    error_message: Mapped[str | None] = mapped_column(Text)
    # Spend for this job in integer cents, recorded in the gateway cost
    # ledger (``cost_records``) when the job completes. NULL = not yet
    # costed. 0 = completed as a stub / free-tier call with no charge.
    cost_cents: Mapped[int | None] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    user: Mapped["User"] = relationship(backref="studio_jobs")


class Project(Base):
    """A saved user project (proof pipeline §Phase 2, intelligence build).

    A project is the durable artifact a pipeline run produces: the story,
    character sheet and image reference from one brief, saved as a real
    row the user can reopen from the Project Library.
    """

    __tablename__ = "projects"
    __table_args__ = (Index("ix_projects_user", "user_id"),)

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    kind: Mapped[str] = mapped_column(String(50), nullable=False, default="proof_pipeline")
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="completed")
    brief: Mapped[str | None] = mapped_column(Text)
    story_text: Mapped[str | None] = mapped_column(Text)
    character_sheet: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    image_ref: Mapped[str | None] = mapped_column(Text)
    meta: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class Character(Base):
    """An original user-created character (Character Forge / Avatar Maker).

    All characters are ORIGINAL creations — never a copyrighted character.
    The ``appearance`` JSON is the single source of truth for how the
    character looks everywhere (forge preview, avatar, character sheet):
    outfit, hairstyle, shoes, voice, face, body, skin tone, colors and
    accessories. ``sheet`` JSON holds the character-sheet data
    (expressions, phonemes, poses, gear, palette, technical specs) so a
    sheet is real stored data, not hardcoded per character.
    """

    __tablename__ = "characters"
    __table_args__ = (Index("ix_characters_user", "user_id"),)

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    aliases: Mapped[list[str] | None] = mapped_column(JSON)
    role: Mapped[str | None] = mapped_column(String(255))
    alignment: Mapped[str | None] = mapped_column(String(100))
    affiliation: Mapped[str | None] = mapped_column(String(255))
    backstory: Mapped[str | None] = mapped_column(Text)
    height: Mapped[str | None] = mapped_column(String(100))
    weight: Mapped[str | None] = mapped_column(String(100))
    build: Mapped[str | None] = mapped_column(String(100))
    age_range: Mapped[str | None] = mapped_column(String(100))
    style_preset: Mapped[str] = mapped_column(String(100), nullable=False, default="cinematic-realistic")
    appearance: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    sheet: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    is_public: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    user: Mapped["User"] = relationship(backref="characters")
