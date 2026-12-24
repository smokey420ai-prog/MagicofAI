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
    caller/group host only on the connected transition (v39
    finalize-on-connect); accept/decline/missed/fail-before-connect
    are never charged, and a failure inside the grace window after
    connecting reverses the charge once.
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
    # ringing | accepted | connected | declined | ended | missed | failed
    # v39: accept is free; the caller/group host is charged only on
    # the connected transition (finalize-on-connect), for a 10-minute
    # block ending at expires_at. A failure reported within the
    # grace window after connected reverses that charge once.
    group_call: Mapped[bool] = mapped_column(Boolean, nullable=False,
                                             default=False)
    party_code: Mapped[str] = mapped_column(String(40), nullable=False,
                                            default="")
    # Mesh roster (v39): JSON list of participant user-id strings,
    # caller first, capped at 4 total. caller_id/callee_id remain
    # the 1:1 compat pair; signal.participants mirrors this list.
    members: Mapped[list[Any]] = mapped_column(
        JSON, nullable=False, default=list)
    signal: Mapped[dict[str, Any]] = mapped_column(
        JSON, nullable=False, default=dict)
    credits_charged: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0)
    credits_reversed: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0)
    end_reason: Mapped[str] = mapped_column(String(60), nullable=False,
                                            default="")
    # "" | time_cap | failed | declined | missed | ended | payment_failed
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow)
    answered_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True))
    connected_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True))
    expires_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True))
    ended_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True))


class StarphoneSignal(Base):
    """Append-only WebRTC signaling row (v39 Reliability Core).

    One row per offer/answer/ICE/restart/bye/connected/failed
    message, sequenced per call (unique call_id+seq) so polling
    clients fetch ``seq > since`` with zero loss and no overwrite
    of earlier candidates. recipient_id addresses one mesh peer;
    NULL means broadcast to the other participants. The legacy
    ``starphone_calls.signal`` JSON keeps a capped mirror for
    older clients, but this table is the source of truth.
    """
    __tablename__ = "starphone_signals"
    __table_args__ = (
        UniqueConstraint("call_id", "seq",
                         name="uq_starphone_signals_call_seq"),
        Index("ix_starphone_signals_call_seq", "call_id", "seq"),
        Index("ix_starphone_signals_recipient", "recipient_id", "call_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    call_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("starphone_calls.id", ondelete="CASCADE"),
        nullable=False)
    seq: Mapped[int] = mapped_column(Integer, nullable=False)
    sender_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False)
    recipient_id: Mapped[uuid.UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"))
    kind: Mapped[str] = mapped_column(String(20), nullable=False)
    # offer | answer | ice | ice-restart | ice-restart-request |
    # join | leave | bye | connected | failed
    payload: Mapped[Any] = mapped_column(JSON, nullable=False,
                                         default=dict)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow)


class StarphoneFriendCode(Base):
    """Stored STAR- friend code (v39): indexed exact/prefix lookup.

    The code is derived from the user id (first 12 hex chars), but
    resolving it used to scan every active user. This row stores
    the same code under a unique index so lookup is an exact or
    prefix-range query. Backfilled for existing users in migration
    0022; ensured lazily when a member opens their Starphone (the
    only place their code is shown/shared from).
    """
    __tablename__ = "starphone_friend_codes"
    __table_args__ = (
        UniqueConstraint("code", name="uq_starphone_friend_codes_code"),
        Index("ix_starphone_friend_codes_code", "code"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
        primary_key=True)
    code: Mapped[str] = mapped_column(String(20), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow)


class PartyRewardClaim(Base):
    """Claim-once party reward (v39): one row per member+objective.

    The unique constraint is the anti-cheat backstop under the
    party row lock — duplicate/concurrent complete calls can only
    ever insert one claim, so only one reward is granted.
    """
    __tablename__ = "party_reward_claims"
    __table_args__ = (
        UniqueConstraint("party_id", "user_id", "objective_key",
                         name="uq_party_reward_claims_member_objective"),
        Index("ix_party_reward_claims_user", "user_id"),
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
    objective_key: Mapped[str] = mapped_column(String(100),
                                               nullable=False,
                                               default="main")
    reward: Mapped[dict[str, Any]] = mapped_column(
        JSON, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow)


class StarphoneTeleportReceipt(Base):
    """Stable teleport idempotency receipt (v39).

    Same (user, idempotency_key) replays return this original
    receipt with no second charge — including owner 0-credit
    teleports, which write no credit-ledger row. A different key
    is a new teleport and charges again.
    """
    __tablename__ = "starphone_teleport_receipts"
    __table_args__ = (
        UniqueConstraint("user_id", "idempotency_key",
                         name="uq_starphone_teleport_receipts_key"),
        Index("ix_starphone_teleport_receipts_user", "user_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False)
    idempotency_key: Mapped[str] = mapped_column(String(200),
                                                 nullable=False)
    destination: Mapped[str] = mapped_column(String(160), nullable=False)
    route: Mapped[str] = mapped_column(String(200), nullable=False)
    label: Mapped[str] = mapped_column(String(200), nullable=False,
                                       default="")
    credits_charged: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow)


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
    # v39 versioned polling: increments on EVERY party mutation
    # (join/start/objective/revive/vitals/complete/leave) so
    # clients poll ?since_version=N and skip unchanged state.
    version: Mapped[int] = mapped_column(Integer, nullable=False,
                                         default=1)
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


class PartyEvent(Base):
    """Append-only party board feed row (v40, migration 0023).

    Sequenced per party_code (unique party_code+seq) so members
    poll GET /party/{code}/board?since_seq=N with zero loss.
    Kinds: created | joined | started | objective_progress |
    objective_completed | revive | reward_claimed | left.
    Payloads are small server-built dicts; members-only read.
    """
    __tablename__ = "party_events"
    __table_args__ = (
        UniqueConstraint("party_code", "seq",
                         name="uq_party_events_code_seq"),
        Index("ix_party_events_code_seq", "party_code", "seq"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    party_code: Mapped[str] = mapped_column(String(40), nullable=False)
    seq: Mapped[int] = mapped_column(Integer, nullable=False)
    kind: Mapped[str] = mapped_column(String(40), nullable=False)
    member_id: Mapped[uuid.UUID | None] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    payload: Mapped[dict[str, Any]] = mapped_column(
        JSON, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow)


class PartyObjectiveToken(Base):
    """Per-member-per-objective completion token (v40).

    Issued on party start (and lazily to late joiners via the
    board); only the SHA-256 hash is stored. The board completion
    endpoint requires the token plus a per-member cooldown and a
    minimum elapsed time since issue. Honest limit: objective
    completion is still client-attested — the token + cooldown +
    monotonic clamped progress + claim-once reward are friction
    against scripted farming, not cryptographic proof of play.
    """
    __tablename__ = "party_objective_tokens"
    __table_args__ = (
        UniqueConstraint("party_id", "user_id", "objective_key",
                         name="uq_party_objective_tokens_member_objective"),
        Index("ix_party_objective_tokens_party_user",
              "party_id", "user_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    party_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("party_sessions.id", ondelete="CASCADE"),
        nullable=False)
    party_code: Mapped[str] = mapped_column(String(40), nullable=False,
                                            default="")
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False)
    objective_key: Mapped[str] = mapped_column(String(100),
                                               nullable=False,
                                               default="main")
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    issued_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow)
    last_completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True))
    completions: Mapped[int] = mapped_column(Integer, nullable=False,
                                             default=0)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow)
