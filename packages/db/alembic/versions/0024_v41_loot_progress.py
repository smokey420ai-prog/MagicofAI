"""v41 server-validated loot claims + story progress (0024).

loot_claims: claim-once per (user, planet, item_key) — the story
loot that until now lived only in browser localStorage
(StoryLootPanel/storyLootV36). story_progress: monotonic
(chapter <= 13, checkpoint) per (user, planet), never regresses
(storyProgressV36 checkpoints). Server validates claim-once /
canonical shape / monotonicity / daily sanity; it cannot prove
client-side gameplay completion (see db_models/loot_progress.py).
Exact 1,000,153 base unchanged; no planet rows added.
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0024_v41_loot_progress"
down_revision: str | None = "0023_v40_royale_lobby"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "loot_claims",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.UUID(),
                  sa.ForeignKey("users.id", ondelete="CASCADE"),
                  nullable=False),
        sa.Column("planet_id", sa.String(160), nullable=False),
        sa.Column("item_key", sa.String(200), nullable=False),
        sa.Column("rarity", sa.String(20), nullable=False,
                  server_default="common"),
        sa.Column("equipped_to", sa.String(20), nullable=False,
                  server_default="avatar"),
        sa.Column("created_at", sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint(
            "user_id", "planet_id", "item_key",
            name="uq_loot_claims_user_planet_item"),
        sa.CheckConstraint(
            "rarity IN ('common','uncommon','rare','epic',"
            "'legendary','mythic')",
            name="ck_loot_claims_rarity"),
    )
    op.create_index("ix_loot_claims_user_created", "loot_claims",
                    ["user_id", "created_at"])
    op.create_index("ix_loot_claims_user_planet", "loot_claims",
                    ["user_id", "planet_id"])

    op.create_table(
        "story_progress",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.UUID(),
                  sa.ForeignKey("users.id", ondelete="CASCADE"),
                  nullable=False),
        sa.Column("planet_id", sa.String(160), nullable=False),
        sa.Column("chapter", sa.Integer(), nullable=False,
                  server_default="0"),
        sa.Column("checkpoint", sa.Integer(), nullable=False,
                  server_default="0"),
        sa.Column("version", sa.Integer(), nullable=False,
                  server_default="1"),
        sa.Column("created_at", sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True),
                  nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint(
            "user_id", "planet_id",
            name="uq_story_progress_user_planet"),
        sa.CheckConstraint("chapter >= 0 AND chapter <= 13",
                           name="ck_story_progress_chapter"),
        sa.CheckConstraint("checkpoint >= 0 AND checkpoint <= 99",
                           name="ck_story_progress_checkpoint"),
    )
    op.create_index("ix_story_progress_user", "story_progress",
                    ["user_id"])


def downgrade() -> None:
    op.drop_index("ix_story_progress_user", table_name="story_progress")
    op.drop_table("story_progress")
    op.drop_index("ix_loot_claims_user_planet", table_name="loot_claims")
    op.drop_index("ix_loot_claims_user_created", table_name="loot_claims")
    op.drop_table("loot_claims")
