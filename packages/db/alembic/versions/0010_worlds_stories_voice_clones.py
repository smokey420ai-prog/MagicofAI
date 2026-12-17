"""Worlds / stories / episodes / scenes + voice clones (migration 0010).

Revision ID: 0010_worlds_stories_voice_clones
Revises: 0009_god_delta
Create Date: 2026-12-08

V4 delta items 9 + 13 (world bible §41.1, story pipeline §41.2,
TV/episode production §41.4) and the earlier ledger gaps:
- worlds, stories, story_versions, episodes, scenes,
  story_characters, story_locations (V4 §41)
- voice_clones: durable record of provider-returned cloned voice_ids
- studio_jobs.cost_cents: per-job spend recorded in the cost ledger
- consent_records.subject / .actor: who/what a consent grant covers
  and who recorded it (consent_records itself came from 0009)

DDL mirrors db_models.worlds / db_models.content.StudioJob /
db_models.god.ConsentRecord exactly.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0010_worlds_stories_voice_clones"
down_revision: str | None = "0009_god_delta"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("studio_jobs", sa.Column("cost_cents", sa.Integer(), nullable=True))
    op.add_column("consent_records", sa.Column("subject", sa.String(length=255), nullable=True))
    op.add_column("consent_records", sa.Column("actor", sa.String(length=255), nullable=True))

    op.create_table(
        "worlds",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("bible", sa.JSON(), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("canon_version", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_worlds_user", "worlds", ["user_id"], unique=False)

    op.create_table(
        "stories",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("world_id", sa.UUID(), nullable=True),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("logline", sa.Text(), nullable=True),
        sa.Column("theme", sa.String(length=255), nullable=True),
        sa.Column("synopsis", sa.Text(), nullable=True),
        sa.Column("stage", sa.String(length=50), nullable=False),
        sa.Column("current_version", sa.Integer(), nullable=False),
        sa.Column("content", sa.JSON(), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["world_id"], ["worlds.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_stories_user", "stories", ["user_id"], unique=False)
    op.create_index("ix_stories_world", "stories", ["world_id"], unique=False)

    op.create_table(
        "story_versions",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("story_id", sa.UUID(), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("stage", sa.String(length=50), nullable=False),
        sa.Column("content", sa.JSON(), nullable=True),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["story_id"], ["stories.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("story_id", "version", name="uq_story_versions_story_version"),
    )
    op.create_index("ix_story_versions_story", "story_versions", ["story_id"], unique=False)

    op.create_table(
        "episodes",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("story_id", sa.UUID(), nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("number", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("synopsis", sa.Text(), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("duration_minutes", sa.Integer(), nullable=True),
        sa.Column("pacing", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["story_id"], ["stories.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("story_id", "number", name="uq_episodes_story_number"),
    )
    op.create_index("ix_episodes_story", "episodes", ["story_id"], unique=False)

    op.create_table(
        "scenes",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("episode_id", sa.UUID(), nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("number", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("script_text", sa.Text(), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["episode_id"], ["episodes.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("episode_id", "number", name="uq_scenes_episode_number"),
    )
    op.create_index("ix_scenes_episode", "scenes", ["episode_id"], unique=False)

    op.create_table(
        "story_characters",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("story_id", sa.UUID(), nullable=False),
        sa.Column("character_id", sa.UUID(), nullable=False),
        sa.Column("role_in_story", sa.String(length=255), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["story_id"], ["stories.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["character_id"], ["characters.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("story_id", "character_id", name="uq_story_characters_story_character"),
    )
    op.create_index("ix_story_characters_story", "story_characters", ["story_id"], unique=False)

    op.create_table(
        "story_locations",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("story_id", sa.UUID(), nullable=False),
        sa.Column("world_id", sa.UUID(), nullable=True),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["story_id"], ["stories.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["world_id"], ["worlds.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("story_id", "name", name="uq_story_locations_story_name"),
    )
    op.create_index("ix_story_locations_story", "story_locations", ["story_id"], unique=False)

    op.create_table(
        "voice_clones",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("voice_id", sa.String(length=255), nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("provider", sa.String(length=50), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("voice_id", name="uq_voice_clones_voice_id"),
    )
    op.create_index("ix_voice_clones_user", "voice_clones", ["user_id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_voice_clones_user", table_name="voice_clones")
    op.drop_table("voice_clones")
    op.drop_index("ix_story_locations_story", table_name="story_locations")
    op.drop_table("story_locations")
    op.drop_index("ix_story_characters_story", table_name="story_characters")
    op.drop_table("story_characters")
    op.drop_index("ix_scenes_episode", table_name="scenes")
    op.drop_table("scenes")
    op.drop_index("ix_episodes_story", table_name="episodes")
    op.drop_table("episodes")
    op.drop_index("ix_story_versions_story", table_name="story_versions")
    op.drop_table("story_versions")
    op.drop_index("ix_stories_world", table_name="stories")
    op.drop_index("ix_stories_user", table_name="stories")
    op.drop_table("stories")
    op.drop_index("ix_worlds_user", table_name="worlds")
    op.drop_table("worlds")
    op.drop_column("consent_records", "actor")
    op.drop_column("consent_records", "subject")
    op.drop_column("studio_jobs", "cost_cents")
