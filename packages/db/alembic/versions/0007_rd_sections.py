"""add section tags to R&D topics + proposals (per-section self-improvement)

Revision ID: 0007_rd_sections
Revises: 0006_rd_agents_proposals
Create Date: 2026-12-07

Adds a ``section`` column (e.g. video, music, voice, cartoon, audio,
general) to ``research_topics`` and ``upgrade_proposals`` so each section's
agents can research and propose upgrades for their own section — still
staged, tested, and owner-approved like every other proposal.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0007_rd_sections"
down_revision: str | None = "0006_rd_agents_proposals"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("research_topics", sa.Column("section", sa.String(length=50), nullable=False, server_default="general"))
    op.add_column("upgrade_proposals", sa.Column("section", sa.String(length=50), nullable=False, server_default="general"))


def downgrade() -> None:
    op.drop_column("upgrade_proposals", "section")
    op.drop_column("research_topics", "section")
