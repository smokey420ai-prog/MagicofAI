"""Live planet presence + moderated planet chat (migration 0020).

Dec 23, 2026 next wave: real-user planet instances via heartbeat
rows with short TTL, proximity/party/guild chat messages, personal
block mutual invisibility enforced in API. AI citizens remain
generated/badged separately; real users are never faked.
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0020_planet_presence_chat"
down_revision: str | None = "0019_planet_registry_sync"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "planet_presence",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.UUID(),
                  sa.ForeignKey("users.id", ondelete="CASCADE"),
                  nullable=False),
        sa.Column("planet_id", sa.String(length=160), nullable=False),
        sa.Column("instance_id", sa.String(length=200), nullable=False),
        sa.Column("display_name", sa.String(length=120), nullable=False,
                  server_default="Explorer"),
        sa.Column("avatar_label", sa.String(length=120), nullable=False,
                  server_default="👤 Explorer"),
        sa.Column("status_text", sa.String(length=160), nullable=False,
                  server_default="Exploring"),
        sa.Column("emote", sa.String(length=40), nullable=False,
                  server_default=""),
        sa.Column("party_code", sa.String(length=40), nullable=False,
                  server_default=""),
        sa.Column("guild_name", sa.String(length=80), nullable=False,
                  server_default=""),
        sa.Column("visible", sa.Boolean(), nullable=False,
                  server_default=sa.true()),
        sa.Column("voice_opt_in", sa.Boolean(), nullable=False,
                  server_default=sa.false()),
        sa.Column("last_seen_at", sa.DateTime(timezone=True),
                  nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("user_id", "planet_id",
                            name="uq_planet_presence_user_planet"),
    )
    op.create_index("ix_planet_presence_planet_seen", "planet_presence",
                    ["planet_id", "last_seen_at"])
    op.create_index("ix_planet_presence_instance_seen", "planet_presence",
                    ["instance_id", "last_seen_at"])
    op.create_table(
        "planet_chat_messages",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.UUID(),
                  sa.ForeignKey("users.id", ondelete="CASCADE"),
                  nullable=False),
        sa.Column("planet_id", sa.String(length=160), nullable=False),
        sa.Column("scope", sa.String(length=240), nullable=False),
        sa.Column("channel", sa.String(length=20), nullable=False,
                  server_default="proximity"),
        sa.Column("display_name", sa.String(length=120), nullable=False,
                  server_default="Explorer"),
        sa.Column("body", sa.String(length=500), nullable=False),
        sa.Column("emote", sa.String(length=40), nullable=False,
                  server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_planet_chat_scope_created", "planet_chat_messages",
                    ["scope", "created_at"])
    op.create_index("ix_planet_chat_user_created", "planet_chat_messages",
                    ["user_id", "created_at"])


def downgrade() -> None:
    op.drop_index("ix_planet_chat_user_created",
                  table_name="planet_chat_messages")
    op.drop_index("ix_planet_chat_scope_created",
                  table_name="planet_chat_messages")
    op.drop_table("planet_chat_messages")
    op.drop_index("ix_planet_presence_instance_seen",
                  table_name="planet_presence")
    op.drop_index("ix_planet_presence_planet_seen",
                  table_name="planet_presence")
    op.drop_table("planet_presence")
