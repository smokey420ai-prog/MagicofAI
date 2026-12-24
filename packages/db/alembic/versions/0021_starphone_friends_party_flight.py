"""Starphone friends/invites/calls + party co-op + flight (0021).

v38 (Dec 24, 2026): avatar Starphone, friend links, invites,
WebRTC signaling rows (audio peer-to-peer, API polling relay),
same-planet party sessions/members, spaceship flight sessions to
NEW planets. Explored/unlocked planets stay in the planet_access
AppEvent ledger; blocks stay personal-block preferences.
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0021_starphone_friends_party_flight"
down_revision: str | None = "0020_planet_presence_chat"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _uuid_fk(table: str) -> sa.Column:
    return sa.Column("user_id", sa.UUID(),
                     sa.ForeignKey("users.id", ondelete="CASCADE"),
                     nullable=False)


def upgrade() -> None:
    op.create_table(
        "friend_links",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("requester_id", sa.UUID(),
                  sa.ForeignKey("users.id", ondelete="CASCADE"),
                  nullable=False),
        sa.Column("addressee_id", sa.UUID(),
                  sa.ForeignKey("users.id", ondelete="CASCADE"),
                  nullable=False),
        sa.Column("status", sa.String(20), nullable=False,
                  server_default="pending"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("requester_id", "addressee_id",
                            name="uq_friend_links_pair"),
    )
    op.create_index("ix_friend_links_addressee", "friend_links",
                    ["addressee_id", "status"])
    op.create_index("ix_friend_links_requester", "friend_links",
                    ["requester_id", "status"])

    op.create_table(
        "starphone_invites",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("sender_id", sa.UUID(),
                  sa.ForeignKey("users.id", ondelete="CASCADE"),
                  nullable=False),
        sa.Column("recipient_id", sa.UUID(),
                  sa.ForeignKey("users.id", ondelete="CASCADE"),
                  nullable=False),
        sa.Column("kind", sa.String(30), nullable=False,
                  server_default="planet"),
        sa.Column("planet_id", sa.String(160), nullable=False,
                  server_default=""),
        sa.Column("party_code", sa.String(40), nullable=False,
                  server_default=""),
        sa.Column("message", sa.String(300), nullable=False,
                  server_default=""),
        sa.Column("status", sa.String(20), nullable=False,
                  server_default="pending"),
        sa.Column("boosted", sa.Boolean(), nullable=False,
                  server_default=sa.false()),
        sa.Column("expires_at", sa.DateTime(timezone=True)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_starphone_invites_recipient", "starphone_invites",
                    ["recipient_id", "status"])
    op.create_index("ix_starphone_invites_sender", "starphone_invites",
                    ["sender_id", "created_at"])

    op.create_table(
        "starphone_calls",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("caller_id", sa.UUID(),
                  sa.ForeignKey("users.id", ondelete="CASCADE"),
                  nullable=False),
        sa.Column("callee_id", sa.UUID(),
                  sa.ForeignKey("users.id", ondelete="CASCADE"),
                  nullable=False),
        sa.Column("status", sa.String(20), nullable=False,
                  server_default="ringing"),
        sa.Column("group_call", sa.Boolean(), nullable=False,
                  server_default=sa.false()),
        sa.Column("party_code", sa.String(40), nullable=False,
                  server_default=""),
        sa.Column("signal", sa.JSON(), nullable=False,
                  server_default="{}"),
        sa.Column("credits_charged", sa.Integer(), nullable=False,
                  server_default="0"),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("answered_at", sa.DateTime(timezone=True)),
        sa.Column("ended_at", sa.DateTime(timezone=True)),
    )
    op.create_index("ix_starphone_calls_callee", "starphone_calls",
                    ["callee_id", "status"])
    op.create_index("ix_starphone_calls_caller", "starphone_calls",
                    ["caller_id", "created_at"])

    op.create_table(
        "party_sessions",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("code", sa.String(40), nullable=False),
        sa.Column("host_id", sa.UUID(),
                  sa.ForeignKey("users.id", ondelete="CASCADE"),
                  nullable=False),
        sa.Column("planet_id", sa.String(160), nullable=False,
                  server_default=""),
        sa.Column("activity_kind", sa.String(30), nullable=False,
                  server_default="quest"),
        sa.Column("activity_ref", sa.String(200), nullable=False,
                  server_default=""),
        sa.Column("title", sa.String(200), nullable=False,
                  server_default="Co-op adventure"),
        sa.Column("status", sa.String(20), nullable=False,
                  server_default="open"),
        sa.Column("state", sa.JSON(), nullable=False, server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("code", name="uq_party_sessions_code"),
    )
    op.create_index("ix_party_sessions_planet", "party_sessions",
                    ["planet_id", "status"])

    op.create_table(
        "party_members",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("party_id", sa.UUID(),
                  sa.ForeignKey("party_sessions.id", ondelete="CASCADE"),
                  nullable=False),
        _uuid_fk("party_members"),
        sa.Column("role", sa.String(20), nullable=False,
                  server_default="member"),
        sa.Column("health", sa.Integer(), nullable=False,
                  server_default="100"),
        sa.Column("mana", sa.Integer(), nullable=False, server_default="50"),
        sa.Column("status", sa.String(20), nullable=False,
                  server_default="ready"),
        sa.Column("joined_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("party_id", "user_id",
                            name="uq_party_members_party_user"),
    )
    op.create_index("ix_party_members_user", "party_members", ["user_id"])

    op.create_table(
        "flight_sessions",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        _uuid_fk("flight_sessions"),
        sa.Column("planet_id", sa.String(160), nullable=False),
        sa.Column("status", sa.String(20), nullable=False,
                  server_default="flying"),
        sa.Column("route", sa.JSON(), nullable=False, server_default="{}"),
        sa.Column("credits_charged", sa.Integer(), nullable=False,
                  server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("landed_at", sa.DateTime(timezone=True)),
    )
    op.create_index("ix_flight_sessions_user", "flight_sessions",
                    ["user_id", "status"])


def downgrade() -> None:
    op.drop_index("ix_flight_sessions_user", table_name="flight_sessions")
    op.drop_table("flight_sessions")
    op.drop_index("ix_party_members_user", table_name="party_members")
    op.drop_table("party_members")
    op.drop_index("ix_party_sessions_planet", table_name="party_sessions")
    op.drop_table("party_sessions")
    op.drop_index("ix_starphone_calls_caller", table_name="starphone_calls")
    op.drop_index("ix_starphone_calls_callee", table_name="starphone_calls")
    op.drop_table("starphone_calls")
    op.drop_index("ix_starphone_invites_sender",
                  table_name="starphone_invites")
    op.drop_index("ix_starphone_invites_recipient",
                  table_name="starphone_invites")
    op.drop_table("starphone_invites")
    op.drop_index("ix_friend_links_requester", table_name="friend_links")
    op.drop_index("ix_friend_links_addressee", table_name="friend_links")
    op.drop_table("friend_links")
