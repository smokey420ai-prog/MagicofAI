"""add R&D research queue/runs, upgrade proposals, applied upgrades

Revision ID: 0006_rd_agents_proposals
Revises: 0005_nonai_plans_rules
Create Date: 2026-12-07

New tables (no existing tables are altered):
- ``research_topics``: owner-fed R&D queue (title/detail/source URL).
- ``research_runs``: one R&D research run (mode tavily|queue_doc, findings, sources).
- ``upgrade_proposals``: staged, owner-gated upgrade drafts (file patches,
  research sources, test-gate results, linked approval item, version).
- ``applied_upgrades``: version history of applied upgrades + backup dirs
  (rollback source of truth).
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0006_rd_agents_proposals"
down_revision: str | None = "0005_nonai_plans_rules"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "research_topics",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("detail", sa.Text(), nullable=True),
        sa.Column("source_url", sa.String(length=2048), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=False, server_default="queued"),
        sa.Column("created_by_id", sa.UUID(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["created_by_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_research_topics_status", "research_topics", ["status"], unique=False)
    op.create_table(
        "research_runs",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("topic_id", sa.UUID(), nullable=True),
        sa.Column("trigger", sa.String(length=50), nullable=False, server_default="manual"),
        sa.Column("mode", sa.String(length=50), nullable=False, server_default="queue_doc"),
        sa.Column("status", sa.String(length=50), nullable=False, server_default="running"),
        sa.Column("findings", sa.JSON(), nullable=True),
        sa.Column("sources", sa.JSON(), nullable=True),
        sa.Column("proposals_created", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("error", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["topic_id"], ["research_topics.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_research_runs_status", "research_runs", ["status"], unique=False)
    op.create_table(
        "upgrade_proposals",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("research_run_id", sa.UUID(), nullable=True),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("summary", sa.Text(), nullable=True),
        sa.Column("category", sa.String(length=100), nullable=False, server_default="general"),
        sa.Column("status", sa.String(length=50), nullable=False, server_default="proposed"),
        sa.Column("sources", sa.JSON(), nullable=True),
        sa.Column("files", sa.JSON(), nullable=True),
        sa.Column("diff_summary", sa.Text(), nullable=True),
        sa.Column("test_results", sa.JSON(), nullable=True),
        sa.Column("version", sa.Integer(), nullable=True),
        sa.Column("approval_item_id", sa.UUID(), nullable=True),
        sa.Column("created_by", sa.String(length=100), nullable=False, server_default="rd_agent"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("decided_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("applied_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["research_run_id"], ["research_runs.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["approval_item_id"], ["approval_items.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_upgrade_proposals_status", "upgrade_proposals", ["status"], unique=False)
    op.create_table(
        "applied_upgrades",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("proposal_id", sa.UUID(), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("backup_dir", sa.String(length=512), nullable=True),
        sa.Column("files", sa.JSON(), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=False, server_default="applied"),
        sa.Column("applied_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("rolled_back_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["proposal_id"], ["upgrade_proposals.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_applied_upgrades_version", "applied_upgrades", ["version"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_applied_upgrades_version", table_name="applied_upgrades")
    op.drop_table("applied_upgrades")
    op.drop_index("ix_upgrade_proposals_status", table_name="upgrade_proposals")
    op.drop_table("upgrade_proposals")
    op.drop_index("ix_research_runs_status", table_name="research_runs")
    op.drop_table("research_runs")
    op.drop_index("ix_research_topics_status", table_name="research_topics")
    op.drop_table("research_topics")
