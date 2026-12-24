"""v40 Royale human lobby + party boards (0023).

Magic Royale human matchmaking tables (matches / human players /
append-only events / claim-once star rewards; AI bots are derived
from the match seed and are never rows) plus party board feed
(party_events) and per-member-per-objective completion tokens
(party_objective_tokens, hash only). Exact 1,000,153 base
unchanged; no planet rows added.
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0023_v40_royale_lobby"
down_revision: str | None = "0022_v39_reliability_core"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # --- Magic Royale human lobby ---
    op.create_table(
        "royale_matches",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("code", sa.String(40), nullable=False),
        sa.Column("mode", sa.String(20), nullable=False,
                  server_default="solo"),
        sa.Column("map", sa.String(80), nullable=False,
                  server_default="Starfall Vale"),
        sa.Column("seed", sa.Integer(), nullable=False,
                  server_default="0"),
        sa.Column("status", sa.String(20), nullable=False,
                  server_default="queue"),
        sa.Column("max_humans", sa.Integer(), nullable=False,
                  server_default="24"),
        sa.Column("bot_fill_target", sa.Integer(), nullable=False,
                  server_default="24"),
        sa.Column("bot_count", sa.Integer(), nullable=False,
                  server_default="0"),
        sa.Column("created_by", sa.UUID(),
                  sa.ForeignKey("users.id", ondelete="CASCADE"),
                  nullable=False),
        sa.Column("party_code", sa.String(40), nullable=False,
                  server_default=""),
        sa.Column("start_at", sa.DateTime(timezone=True)),
        sa.Column("finished_at", sa.DateTime(timezone=True)),
        sa.Column("version", sa.Integer(), nullable=False,
                  server_default="1"),
        sa.Column("created_at", sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("code", name="uq_royale_matches_code"),
    )
    op.create_index("ix_royale_matches_queue", "royale_matches",
                    ["mode", "status", "created_at"])
    op.create_index("ix_royale_matches_creator", "royale_matches",
                    ["created_by", "created_at"])

    op.create_table(
        "royale_match_players",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("match_id", sa.UUID(),
                  sa.ForeignKey("royale_matches.id",
                                ondelete="CASCADE"),
                  nullable=False),
        sa.Column("user_id", sa.UUID(),
                  sa.ForeignKey("users.id", ondelete="CASCADE"),
                  nullable=False),
        sa.Column("team", sa.Integer(), nullable=False,
                  server_default="1"),
        sa.Column("slot", sa.Integer(), nullable=False,
                  server_default="1"),
        sa.Column("display_name", sa.String(120), nullable=False,
                  server_default="Explorer"),
        sa.Column("party_code", sa.String(40), nullable=False,
                  server_default=""),
        sa.Column("status", sa.String(20), nullable=False,
                  server_default="queued"),
        sa.Column("placement", sa.Integer()),
        sa.Column("kills_reported", sa.Integer(), nullable=False,
                  server_default="0"),
        sa.Column("stars_awarded", sa.Integer(), nullable=False,
                  server_default="0"),
        sa.Column("charged", sa.Boolean(), nullable=False,
                  server_default=sa.false()),
        sa.Column("joined_at", sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
        sa.Column("heartbeat_at", sa.DateTime(timezone=True)),
        sa.UniqueConstraint(
            "match_id", "user_id",
            name="uq_royale_match_players_match_user"),
        sa.UniqueConstraint(
            "match_id", "slot",
            name="uq_royale_match_players_match_slot"),
    )
    op.create_index("ix_royale_match_players_user",
                    "royale_match_players", ["user_id", "joined_at"])
    op.create_index("ix_royale_match_players_match_status",
                    "royale_match_players", ["match_id", "status"])

    op.create_table(
        "royale_match_events",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("match_id", sa.UUID(),
                  sa.ForeignKey("royale_matches.id",
                                ondelete="CASCADE"),
                  nullable=False),
        sa.Column("seq", sa.Integer(), nullable=False),
        sa.Column("kind", sa.String(40), nullable=False),
        sa.Column("payload", sa.JSON(), nullable=False,
                  server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint(
            "match_id", "seq",
            name="uq_royale_match_events_match_seq"),
    )
    op.create_index("ix_royale_match_events_match_seq",
                    "royale_match_events", ["match_id", "seq"])

    op.create_table(
        "royale_reward_claims",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.UUID(),
                  sa.ForeignKey("users.id", ondelete="CASCADE"),
                  nullable=False),
        sa.Column("match_id", sa.UUID(),
                  sa.ForeignKey("royale_matches.id",
                                ondelete="CASCADE"),
                  nullable=False),
        sa.Column("stars", sa.Integer(), nullable=False,
                  server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint(
            "user_id", "match_id",
            name="uq_royale_reward_claims_user_match"),
    )
    op.create_index("ix_royale_reward_claims_user",
                    "royale_reward_claims", ["user_id"])

    # --- Party boards: append-only feed + objective tokens ---
    op.create_table(
        "party_events",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("party_code", sa.String(40), nullable=False),
        sa.Column("seq", sa.Integer(), nullable=False),
        sa.Column("kind", sa.String(40), nullable=False),
        sa.Column("member_id", sa.UUID(),
                  sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("payload", sa.JSON(), nullable=False,
                  server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("party_code", "seq",
                            name="uq_party_events_code_seq"),
    )
    op.create_index("ix_party_events_code_seq", "party_events",
                    ["party_code", "seq"])

    op.create_table(
        "party_objective_tokens",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("party_id", sa.UUID(),
                  sa.ForeignKey("party_sessions.id",
                                ondelete="CASCADE"),
                  nullable=False),
        sa.Column("party_code", sa.String(40), nullable=False,
                  server_default=""),
        sa.Column("user_id", sa.UUID(),
                  sa.ForeignKey("users.id", ondelete="CASCADE"),
                  nullable=False),
        sa.Column("objective_key", sa.String(100), nullable=False,
                  server_default="main"),
        sa.Column("token_hash", sa.String(64), nullable=False),
        sa.Column("issued_at", sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
        sa.Column("last_completed_at", sa.DateTime(timezone=True)),
        sa.Column("completions", sa.Integer(), nullable=False,
                  server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint(
            "party_id", "user_id", "objective_key",
            name="uq_party_objective_tokens_member_objective"),
    )
    op.create_index("ix_party_objective_tokens_party_user",
                    "party_objective_tokens", ["party_id", "user_id"])


def downgrade() -> None:
    op.drop_index("ix_party_objective_tokens_party_user",
                  table_name="party_objective_tokens")
    op.drop_table("party_objective_tokens")
    op.drop_index("ix_party_events_code_seq",
                  table_name="party_events")
    op.drop_table("party_events")
    op.drop_index("ix_royale_reward_claims_user",
                  table_name="royale_reward_claims")
    op.drop_table("royale_reward_claims")
    op.drop_index("ix_royale_match_events_match_seq",
                  table_name="royale_match_events")
    op.drop_table("royale_match_events")
    op.drop_index("ix_royale_match_players_match_status",
                  table_name="royale_match_players")
    op.drop_index("ix_royale_match_players_user",
                  table_name="royale_match_players")
    op.drop_table("royale_match_players")
    op.drop_index("ix_royale_matches_creator",
                  table_name="royale_matches")
    op.drop_index("ix_royale_matches_queue",
                  table_name="royale_matches")
    op.drop_table("royale_matches")
