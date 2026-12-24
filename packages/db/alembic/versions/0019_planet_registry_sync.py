"""Planet registry user-state + sync tables (migration 0019).

Dec 23, 2026 scale wave: 200,153 planets resolve from the canonical
registry (deterministic generators + sharded directory dataset);
Postgres stores durable tenant-scoped user state only — favorites /
history, versioned sync blobs (quests, friendship/journal, brain
memory, home galaxy, ship/avatar, Royale), and the registry audit
meta row. No 200k planet rows, no billions of citizen rows.
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0019_planet_registry_sync"
down_revision: str | None = "0018_credits"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "user_planet_state",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.UUID(),
                  sa.ForeignKey("users.id", ondelete="CASCADE"),
                  nullable=False),
        sa.Column("planet_id", sa.String(length=40), nullable=False),
        sa.Column("planet_class", sa.String(length=20), nullable=False),
        sa.Column("favorite", sa.Boolean(), nullable=False,
                  server_default=sa.false()),
        sa.Column("visit_count", sa.Integer(), nullable=False,
                  server_default="0"),
        sa.Column("last_seen_at", sa.DateTime(timezone=True),
                  nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("user_id", "planet_id",
                            name="uq_user_planet_state_user_planet"),
    )
    op.create_index("ix_user_planet_state_user_fav", "user_planet_state",
                    ["user_id", "favorite"])
    op.create_index("ix_user_planet_state_user_seen", "user_planet_state",
                    ["user_id", "last_seen_at"])
    op.create_table(
        "user_sync_state",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.UUID(),
                  sa.ForeignKey("users.id", ondelete="CASCADE"),
                  nullable=False),
        sa.Column("sync_key", sa.String(length=60), nullable=False),
        sa.Column("payload", sa.JSON(), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False,
                  server_default="1"),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("user_id", "sync_key",
                            name="uq_user_sync_state_user_key"),
    )
    op.create_index("ix_user_sync_state_user", "user_sync_state",
                    ["user_id"])
    op.create_table(
        "planet_registry_meta",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("registry_version", sa.String(length=80), nullable=False),
        sa.Column("total_planets", sa.Integer(), nullable=False),
        sa.Column("by_class", sa.JSON(), nullable=False),
        sa.Column("checksum", sa.String(length=64), nullable=False,
                  server_default=""),
        sa.Column("audited_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "creation_proposals",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.UUID(),
                  sa.ForeignKey("users.id", ondelete="CASCADE"),
                  nullable=False),
        sa.Column("kind", sa.String(length=20), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("description", sa.String(length=4000), nullable=False),
        sa.Column("payload", sa.JSON(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False,
                  server_default="pending"),
        sa.Column("review_note", sa.String(length=1000), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_creation_proposals_status", "creation_proposals",
                    ["status"])
    op.create_index("ix_creation_proposals_user", "creation_proposals",
                    ["user_id"])
    op.create_table(
        "main_multiverse_additions",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("kind", sa.String(length=20), nullable=False),
        sa.Column("slug", sa.String(length=120), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("planet_class", sa.String(length=20), nullable=True),
        sa.Column("payload", sa.JSON(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False,
                  server_default="draft"),
        sa.Column("version", sa.Integer(), nullable=False,
                  server_default="1"),
        sa.Column("proposal_id", sa.UUID(),
                  sa.ForeignKey("creation_proposals.id",
                                ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("published_at", sa.DateTime(timezone=True),
                  nullable=True),
        sa.UniqueConstraint("slug", name="uq_main_additions_slug"),
    )
    op.create_index("ix_main_additions_kind_status",
                    "main_multiverse_additions", ["kind", "status"])


def downgrade() -> None:
    op.drop_index("ix_main_additions_kind_status",
                  table_name="main_multiverse_additions")
    op.drop_table("main_multiverse_additions")
    op.drop_index("ix_creation_proposals_user",
                  table_name="creation_proposals")
    op.drop_index("ix_creation_proposals_status",
                  table_name="creation_proposals")
    op.drop_table("creation_proposals")
    op.drop_table("planet_registry_meta")
    op.drop_index("ix_user_sync_state_user", table_name="user_sync_state")
    op.drop_table("user_sync_state")
    op.drop_index("ix_user_planet_state_user_seen",
                  table_name="user_planet_state")
    op.drop_index("ix_user_planet_state_user_fav",
                  table_name="user_planet_state")
    op.drop_table("user_planet_state")
