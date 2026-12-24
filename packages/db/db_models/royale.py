"""Magic Royale human lobby (migration 0023, v40).

Real humans queue into a 24-seat match (solo/duo/squad/rumble);
AI bots fill the empty seats at countdown and are DERIVED from the
match seed at read time — bots are never rows and are always
labelled "AI bot" in the API roster, never passed off as humans.
Humans pay 1 credit at drop (owner James 0, idempotent per
user+match, insufficient releases the seat uncharged); queue /
ready / leave-before-drop are free. Placements are first-claim
unique among humans, stars are claim-once per user+match.
Exact 1,000,153 base planets unchanged; no planet rows added.
"""
from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (Boolean, DateTime, ForeignKey, Index, Integer,
                        JSON, String, UniqueConstraint)
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base, utcnow


class RoyaleMatch(Base):
    """One human-lobby match.

    status: queue (1 human waiting) | lobby (2+ humans, not
    started) | countdown (start_at set, bots frozen) | live |
    finished | abandoned. ``version`` increments on every
    mutation for ?since_version polling; events are append-only
    sequenced rows for ?since_seq polling.
    """
    __tablename__ = "royale_matches"
    __table_args__ = (
        UniqueConstraint("code", name="uq_royale_matches_code"),
        Index("ix_royale_matches_queue", "mode", "status", "created_at"),
        Index("ix_royale_matches_creator", "created_by", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    code: Mapped[str] = mapped_column(String(40), nullable=False)
    mode: Mapped[str] = mapped_column(String(20), nullable=False,
                                      default="solo")
    # solo | duo | squad | rumble
    map_name: Mapped[str] = mapped_column(
        "map", String(80), nullable=False, default="Starfall Vale")
    seed: Mapped[int] = mapped_column(Integer, nullable=False,
                                      default=0)
    status: Mapped[str] = mapped_column(String(20), nullable=False,
                                        default="queue")
    max_humans: Mapped[int] = mapped_column(Integer, nullable=False,
                                            default=24)
    bot_fill_target: Mapped[int] = mapped_column(
        Integer, nullable=False, default=24)
    # Frozen at countdown: bot_fill_target - humans present then.
    bot_count: Mapped[int] = mapped_column(Integer, nullable=False,
                                           default=0)
    created_by: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False)
    party_code: Mapped[str] = mapped_column(String(40), nullable=False,
                                            default="")
    start_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True))
    finished_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True))
    version: Mapped[int] = mapped_column(Integer, nullable=False,
                                         default=1)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow,
        onupdate=utcnow)


class RoyaleMatchPlayer(Base):
    """One human seat in a match (bots are never rows).

    status: queued | ready | dropped | finished | left.
    ``display_name`` is a server snapshot at join time (never
    client-supplied). ``charged`` means the 1-credit drop charge
    was processed (0 for owner James); leaving before drop is
    always free and uncharged.
    """
    __tablename__ = "royale_match_players"
    __table_args__ = (
        UniqueConstraint("match_id", "user_id",
                         name="uq_royale_match_players_match_user"),
        UniqueConstraint("match_id", "slot",
                         name="uq_royale_match_players_match_slot"),
        Index("ix_royale_match_players_user", "user_id", "joined_at"),
        Index("ix_royale_match_players_match_status",
              "match_id", "status"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    match_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("royale_matches.id", ondelete="CASCADE"),
        nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False)
    team: Mapped[int] = mapped_column(Integer, nullable=False,
                                      default=1)
    slot: Mapped[int] = mapped_column(Integer, nullable=False,
                                      default=1)
    display_name: Mapped[str] = mapped_column(
        String(120), nullable=False, default="Explorer")
    # Party the seat queued with ("" = solo queue); teammates with
    # the same party_code in the same match share a team (cap by
    # mode: squad 4 / duo 2 / solo+rumble own team).
    party_code: Mapped[str] = mapped_column(String(40), nullable=False,
                                            default="")
    status: Mapped[str] = mapped_column(String(20), nullable=False,
                                        default="queued")
    placement: Mapped[int | None] = mapped_column(Integer)
    kills_reported: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0)
    stars_awarded: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0)
    charged: Mapped[bool] = mapped_column(Boolean, nullable=False,
                                          default=False)
    joined_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow)
    heartbeat_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True))


class RoyaleMatchEvent(Base):
    """Append-only match event, sequenced per match (unique
    match_id+seq) so polling clients fetch ``seq > since_seq``
    with zero loss. Payloads are small server-built dicts, capped
    by the router; participants-only read."""
    __tablename__ = "royale_match_events"
    __table_args__ = (
        UniqueConstraint("match_id", "seq",
                         name="uq_royale_match_events_match_seq"),
        Index("ix_royale_match_events_match_seq", "match_id", "seq"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    match_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("royale_matches.id", ondelete="CASCADE"),
        nullable=False)
    seq: Mapped[int] = mapped_column(Integer, nullable=False)
    kind: Mapped[str] = mapped_column(String(40), nullable=False)
    payload: Mapped[dict[str, Any]] = mapped_column(
        JSON, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow)


class RoyaleRewardClaim(Base):
    """Claim-once stars per user+match: the unique constraint is
    the backstop under the match lock, so a replayed/conflicting
    report can never award stars twice."""
    __tablename__ = "royale_reward_claims"
    __table_args__ = (
        UniqueConstraint("user_id", "match_id",
                         name="uq_royale_reward_claims_user_match"),
        Index("ix_royale_reward_claims_user", "user_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False)
    match_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("royale_matches.id", ondelete="CASCADE"),
        nullable=False)
    stars: Mapped[int] = mapped_column(Integer, nullable=False,
                                       default=0)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow)
