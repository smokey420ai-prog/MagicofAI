"""v39 Reliability Core (0022).

Append-only Starphone signaling rows, indexed stored friend codes
(backfilled from the existing id-derived algorithm), call
finalize-on-connect columns (members/connected_at/expires_at/
end_reason/credits_reversed), party versioned polling, claim-once
party rewards and stable teleport idempotency receipts. Exact
1,000,153 base unchanged; no planet rows added.
"""
import json
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0022_v39_reliability_core"
down_revision: str | None = "0021_starphone_friends_party_flight"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _friend_code(user_id: object) -> str:
    raw = str(user_id).replace("-", "").upper()[:12]
    return f"STAR-{raw[:4]}-{raw[4:8]}-{raw[8:12]}"


def upgrade() -> None:
    # --- append-only signaling ---
    op.create_table(
        "starphone_signals",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("call_id", sa.UUID(),
                  sa.ForeignKey("starphone_calls.id",
                                ondelete="CASCADE"),
                  nullable=False),
        sa.Column("seq", sa.Integer(), nullable=False),
        sa.Column("sender_id", sa.UUID(),
                  sa.ForeignKey("users.id", ondelete="CASCADE"),
                  nullable=False),
        sa.Column("recipient_id", sa.UUID(),
                  sa.ForeignKey("users.id", ondelete="CASCADE")),
        sa.Column("kind", sa.String(20), nullable=False),
        sa.Column("payload", sa.JSON(), nullable=False,
                  server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True),
                  nullable=False),
        sa.UniqueConstraint("call_id", "seq",
                            name="uq_starphone_signals_call_seq"),
    )
    op.create_index("ix_starphone_signals_call_seq",
                    "starphone_signals", ["call_id", "seq"])
    op.create_index("ix_starphone_signals_recipient",
                    "starphone_signals", ["recipient_id", "call_id"])

    # --- indexed stored friend codes + backfill ---
    op.create_table(
        "starphone_friend_codes",
        sa.Column("user_id", sa.UUID(),
                  sa.ForeignKey("users.id", ondelete="CASCADE"),
                  primary_key=True, nullable=False),
        sa.Column("code", sa.String(20), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True),
                  nullable=False,
                  server_default=sa.func.now()),
        sa.UniqueConstraint("code",
                            name="uq_starphone_friend_codes_code"),
    )
    op.create_index("ix_starphone_friend_codes_code",
                    "starphone_friend_codes", ["code"])
    bind = op.get_bind()
    user_ids = bind.execute(sa.text("SELECT id FROM users")).scalars()
    insert = sa.text(
        "INSERT INTO starphone_friend_codes (user_id, code) "
        "VALUES (:user_id, :code) ON CONFLICT DO NOTHING")
    for user_id in user_ids:
        bind.execute(insert, {"user_id": user_id,
                              "code": _friend_code(user_id)})

    # --- call finalize-on-connect / mesh columns ---
    op.add_column("starphone_calls",
                  sa.Column("members", sa.JSON(), nullable=False,
                            server_default="[]"))
    op.add_column("starphone_calls",
                  sa.Column("credits_reversed", sa.Integer(),
                            nullable=False, server_default="0"))
    op.add_column("starphone_calls",
                  sa.Column("end_reason", sa.String(60),
                            nullable=False, server_default=""))
    op.add_column("starphone_calls",
                  sa.Column("connected_at", sa.DateTime(timezone=True)))
    op.add_column("starphone_calls",
                  sa.Column("expires_at", sa.DateTime(timezone=True)))
    calls = bind.execute(sa.text(
        "SELECT id, caller_id, callee_id FROM starphone_calls")).all()
    update = sa.text(
        "UPDATE starphone_calls SET members = :members WHERE id = :id")
    for call_id, caller_id, callee_id in calls:
        bind.execute(update, {
            "id": call_id,
            "members": json.dumps([str(caller_id), str(callee_id)]),
        })

    # --- party versioned polling ---
    op.add_column("party_sessions",
                  sa.Column("version", sa.Integer(), nullable=False,
                            server_default="1"))

    # --- claim-once party rewards ---
    op.create_table(
        "party_reward_claims",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("party_id", sa.UUID(),
                  sa.ForeignKey("party_sessions.id",
                                ondelete="CASCADE"),
                  nullable=False),
        sa.Column("user_id", sa.UUID(),
                  sa.ForeignKey("users.id", ondelete="CASCADE"),
                  nullable=False),
        sa.Column("objective_key", sa.String(100), nullable=False,
                  server_default="main"),
        sa.Column("reward", sa.JSON(), nullable=False,
                  server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint(
            "party_id", "user_id", "objective_key",
            name="uq_party_reward_claims_member_objective"),
    )
    op.create_index("ix_party_reward_claims_user",
                    "party_reward_claims", ["user_id"])

    # --- stable teleport idempotency receipts ---
    op.create_table(
        "starphone_teleport_receipts",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.UUID(),
                  sa.ForeignKey("users.id", ondelete="CASCADE"),
                  nullable=False),
        sa.Column("idempotency_key", sa.String(200), nullable=False),
        sa.Column("destination", sa.String(160), nullable=False),
        sa.Column("route", sa.String(200), nullable=False),
        sa.Column("label", sa.String(200), nullable=False,
                  server_default=""),
        sa.Column("credits_charged", sa.Integer(), nullable=False,
                  server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint(
            "user_id", "idempotency_key",
            name="uq_starphone_teleport_receipts_key"),
    )
    op.create_index("ix_starphone_teleport_receipts_user",
                    "starphone_teleport_receipts", ["user_id"])


def downgrade() -> None:
    op.drop_index("ix_starphone_teleport_receipts_user",
                  table_name="starphone_teleport_receipts")
    op.drop_table("starphone_teleport_receipts")
    op.drop_index("ix_party_reward_claims_user",
                  table_name="party_reward_claims")
    op.drop_table("party_reward_claims")
    op.drop_column("party_sessions", "version")
    op.drop_column("starphone_calls", "expires_at")
    op.drop_column("starphone_calls", "connected_at")
    op.drop_column("starphone_calls", "end_reason")
    op.drop_column("starphone_calls", "credits_reversed")
    op.drop_column("starphone_calls", "members")
    op.drop_index("ix_starphone_friend_codes_code",
                  table_name="starphone_friend_codes")
    op.drop_table("starphone_friend_codes")
    op.drop_index("ix_starphone_signals_recipient",
                  table_name="starphone_signals")
    op.drop_index("ix_starphone_signals_call_seq",
                  table_name="starphone_signals")
    op.drop_table("starphone_signals")
