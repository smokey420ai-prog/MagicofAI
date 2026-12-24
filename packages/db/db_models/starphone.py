"""Starphone + friends + party co-op + spaceship flight (migration 0021).

v38 (Dec 24, 2026, James): a phone on each avatar — friends, invites,
voice-to-voice calls across the Multiverse through the phone, map
unlock/teleport for reached planets, spaceship flight to NEW planets,
and same-planet co-op parties. Durable server state lives here;
presence stays the opt-in heartbeat slice (planet_presence), explored
planets stay the planet_access AppEvent ledger, blocks stay the
personal-block preference enforced by core.social_safety.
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


class FriendLink(Base):
    """One friend request / friendship between two members.

    status: pending | accepted | declined. A declined link may be
    re-requested later (row reused, requester flips). Personal block
    is separate and stronger: blocked pairs are invisible/silent and
    friend actions between them 404.
    """
    __tablename__ = "friend_links"
    __table_args__ = (
        UniqueConstraint("requester_id", "addressee_id",
                         name="uq_friend_links_pair"),
        Index("ix_friend_links_addressee", "addressee_id", "status"),
        Index("ix_friend_links_requester", "requester_id", "status"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    requester_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False)
    addressee_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False,
                                        default="pending")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow,
        onupdate=utcnow)


class StarphoneInvite(Base):
    """Invite a friend to a planet / party / home galaxy / quest /
    mini-game / Theater watch party. Friend-only, expires, block-safe."""
    __tablename__ = "starphone_invites"
    __table_args__ = (
        Index("ix_starphone_invites_recipient", "recipient_id", "status"),
        Index("ix_starphone_invites_sender", "sender_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    sender_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False)
    recipient_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False)
    kind: Mapped[str] = mapped_column(String(30), nullable=False,
                                      default="planet")
    # planet | party | home_galaxy | quest | minigame | theater
    planet_id: Mapped[str] = mapped_column(String(160), nullable=False,
                                           default="")
    party_code: Mapped[str] = mapped_column(String(40), nullable=False,
                                            default="")
    message: Mapped[str] = mapped_column(String(300), nullable=False,
                                         default="")
    status: Mapped[str] = mapped_column(String(20), nullable=False,
                                        default="pending")
    # pending | accepted | declined | expired
    boosted: Mapped[bool] = mapped_column(Boolean, nullable=False,
                                          default=False)
    expires_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow,
        onupdate=utcnow)


class StarphoneCall(Base):
    """Voice-to-voice call across the Multiverse through the Starphone.

    Signaling (WebRTC offer/answer/ICE) is relayed through the API by
    polling — no third-party service, no keys. Audio itself flows
    peer-to-peer when both browsers connect; if WebRTC cannot connect
    the UI falls back to voice notes and says so. Credits charge the
    caller only when the callee accepts (success-only).
    """
    __tablename__ = "starphone_calls"
    __table_args__ = (
        Index("ix_starphone_calls_callee", "callee_id", "status"),
        Index("ix_starphone_calls_caller", "caller_id", "started_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    caller_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False)
    callee_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False,
                                        default="ringing")
    # ringing | accepted | declined | ended | missed | failed
    group_call: Mapped[bool] = mapped_column(Boolean, nullable=False,
                                             default=False)
    party_code: Mapped[str] = mapped_column(String(40), nullable=False,
                                            default="")
    signal: Mapped[dict[str, Any]] = mapped_column(
        JSON, nullable=False, default=dict)
    credits_charged: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow)
    answered_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True))
    ended_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True))


class PartySession(Base):
    """Same-planet co-op party: shared quest/story/mini-game state."""
    __tablename__ = "party_sessions"
    __table_args__ = (
        UniqueConstraint("code", name="uq_party_sessions_code"),
        Index("ix_party_sessions_planet", "planet_id", "status"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    code: Mapped[str] = mapped_column(String(40), nullable=False)
    host_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False)
    planet_id: Mapped[str] = mapped_column(String(160), nullable=False,
                                           default="")
    activity_kind: Mapped[str] = mapped_column(String(30), nullable=False,
                                               default="quest")
    # quest | story | minigame | boss | theater | adventure
    activity_ref: Mapped[str] = mapped_column(String(200), nullable=False,
                                              default="")
    title: Mapped[str] = mapped_column(String(200), nullable=False,
                                       default="Co-op adventure")
    status: Mapped[str] = mapped_column(String(20), nullable=False,
                                        default="open")
    # open | active | completed | closed
    state: Mapped[dict[str, Any]] = mapped_column(
        JSON, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow,
        onupdate=utcnow)


class PartyMember(Base):
    __tablename__ = "party_members"
    __table_args__ = (
        UniqueConstraint("party_id", "user_id",
                         name="uq_party_members_party_user"),
        Index("ix_party_members_user", "user_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    party_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("party_sessions.id", ondelete="CASCADE"),
        nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False)
    role: Mapped[str] = mapped_column(String(20), nullable=False,
                                      default="member")  # host | member
    health: Mapped[int] = mapped_column(Integer, nullable=False,
                                        default=100)
    mana: Mapped[int] = mapped_column(Integer, nullable=False, default=50)
    status: Mapped[str] = mapped_column(String(20), nullable=False,
                                        default="ready")
    # ready | playing | down | left
    joined_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow)


class FlightSession(Base):
    """Spaceship flight to a NEW planet (first reach unlocks the map).

    Teleport is only for already-unlocked planets; a planet nobody
    has reached yet must be flown to. Completion runs the planet
    allowance ledger (distinct new planet counts once) and unlocks
    the planet on the pilot's personal map.
    """
    __tablename__ = "flight_sessions"
    __table_args__ = (
        Index("ix_flight_sessions_user", "user_id", "status"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False)
    planet_id: Mapped[str] = mapped_column(String(160), nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False,
                                        default="flying")
    # flying | landed | abandoned | failed
    route: Mapped[dict[str, Any]] = mapped_column(
        JSON, nullable=False, default=dict)
    credits_charged: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow)
    landed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True))
