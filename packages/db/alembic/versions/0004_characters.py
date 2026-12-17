"""add characters table (Character Forge / Avatar Maker)

Revision ID: 0004_characters
Revises: 0003_intelligence_projects_agent_runs
Create Date: 2026-12-07

New table (no existing tables are altered):
- ``characters``: original user-created characters. ``appearance`` JSON is
  the single source of truth for the look (outfit, hairstyle, shoes, voice,
  face, body, skin tone, colors, accessories, style preset) and drives the
  forge preview, the avatar and the character sheet. ``sheet`` JSON holds
  the character-sheet data (expressions, phonemes, poses, gear, palette,
  technical specs) so sheets are real stored data, not hardcoded.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0004_characters"
down_revision: str | None = "0003_intelligence_projects_agent_runs"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "characters",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("aliases", sa.JSON(), nullable=True),
        sa.Column("role", sa.String(length=255), nullable=True),
        sa.Column("alignment", sa.String(length=100), nullable=True),
        sa.Column("affiliation", sa.String(length=255), nullable=True),
        sa.Column("backstory", sa.Text(), nullable=True),
        sa.Column("height", sa.String(length=100), nullable=True),
        sa.Column("weight", sa.String(length=100), nullable=True),
        sa.Column("build", sa.String(length=100), nullable=True),
        sa.Column("age_range", sa.String(length=100), nullable=True),
        sa.Column("style_preset", sa.String(length=100), nullable=False, server_default="cinematic-realistic"),
        sa.Column("appearance", sa.JSON(), nullable=True),
        sa.Column("sheet", sa.JSON(), nullable=True),
        sa.Column("is_public", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_characters_user", "characters", ["user_id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_characters_user", table_name="characters")
    op.drop_table("characters")
