"""Brain Learning memory banks (migration 0012).

Revision ID: 0012_brain_learning
Revises: 0011_brain_core
Create Date: 2026-12-10

The brain's memory is durable and accumulating — nothing learned lives
only in a chat transcript or a temp file:

- learned_capabilities — expiry-insurance registry: one row per capability
  learned from a provider, with source, date, and honest fallback status
  (learned_locally = distilled form works offline; needs_provider = it
  still needs the live provider).
- knowledge_bank — distilled facts, concepts, how-tos with source + date;
  old rows are superseded explicitly, never silently overwritten.
- skills_bank — distilled skills (prompts, original code, knowledge) and
  how to run them offline; versioned, rollback-able.
- experience_bank — what worked, what failed, lessons from evals and
  real use, with source + outcome.
- learning_events — append-only audit log (learn passes, fallbacks,
  expiries, rollbacks, consolidations) for the owner panel.

DDL mirrors db_models/learning.py exactly.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0012_brain_learning"
down_revision: str | None = "0011_brain_core"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "learned_capabilities",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("slug", sa.String(length=255), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("source_provider", sa.String(length=50), nullable=False),
        sa.Column("source_detail", sa.String(length=255), nullable=True),
        sa.Column("summary", sa.Text(), nullable=False),
        sa.Column("fallback_status", sa.String(length=30), nullable=False, server_default="learned_locally"),
        sa.Column("provider_live", sa.Boolean(), nullable=True),
        sa.Column("last_provider_check_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("version", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("learned_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_verified_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("provenance", sa.JSON(), nullable=True),
        sa.Column("owner_id", sa.UUID(), nullable=False),
        sa.ForeignKeyConstraint(["owner_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("slug", name="uq_learned_capabilities_slug"),
    )
    op.create_index("ix_learned_capabilities_owner", "learned_capabilities", ["owner_id"], unique=False)
    op.create_index("ix_learned_capabilities_provider", "learned_capabilities", ["source_provider"], unique=False)

    op.create_table(
        "knowledge_bank",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("entry_type", sa.String(length=30), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("source_provider", sa.String(length=50), nullable=False),
        sa.Column("source_url", sa.String(length=500), nullable=True),
        sa.Column("source_detail", sa.String(length=255), nullable=True),
        sa.Column("capability_id", sa.UUID(), nullable=True),
        sa.Column("version", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default="true"),
        sa.Column("superseded_by_id", sa.UUID(), nullable=True),
        sa.Column("consolidated", sa.Boolean(), nullable=False, server_default="false"),
        sa.Column("consolidated_into_id", sa.UUID(), nullable=True),
        sa.Column("learned_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("provenance", sa.JSON(), nullable=True),
        sa.Column("owner_id", sa.UUID(), nullable=False),
        sa.ForeignKeyConstraint(["capability_id"], ["learned_capabilities.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["superseded_by_id"], ["knowledge_bank.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["consolidated_into_id"], ["knowledge_bank.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["owner_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_knowledge_bank_owner", "knowledge_bank", ["owner_id"], unique=False)
    op.create_index("ix_knowledge_bank_active", "knowledge_bank", ["is_active"], unique=False)

    op.create_table(
        "skills_bank",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("capability_id", sa.UUID(), nullable=True),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("kind", sa.String(length=30), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("executor", sa.String(length=30), nullable=False, server_default="render"),
        sa.Column("language", sa.String(length=30), nullable=True),
        sa.Column("version", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default="true"),
        sa.Column("verified", sa.Boolean(), nullable=False, server_default="false"),
        sa.Column("verification_detail", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("owner_id", sa.UUID(), nullable=False),
        sa.ForeignKeyConstraint(["capability_id"], ["learned_capabilities.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["owner_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_skills_bank_owner", "skills_bank", ["owner_id"], unique=False)
    op.create_index("ix_skills_bank_capability", "skills_bank", ["capability_id"], unique=False)

    op.create_table(
        "experience_bank",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("kind", sa.String(length=30), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("source", sa.String(length=255), nullable=True),
        sa.Column("outcome", sa.JSON(), nullable=True),
        sa.Column("learned_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("owner_id", sa.UUID(), nullable=False),
        sa.ForeignKeyConstraint(["owner_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_experience_bank_owner", "experience_bank", ["owner_id"], unique=False)

    op.create_table(
        "learning_events",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("capability_id", sa.UUID(), nullable=True),
        sa.Column("bank", sa.String(length=30), nullable=True),
        sa.Column("kind", sa.String(length=50), nullable=False),
        sa.Column("source", sa.String(length=255), nullable=True),
        sa.Column("detail", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("owner_id", sa.UUID(), nullable=False),
        sa.ForeignKeyConstraint(["capability_id"], ["learned_capabilities.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["owner_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_learning_events_owner", "learning_events", ["owner_id"], unique=False)
    op.create_index("ix_learning_events_kind", "learning_events", ["kind"], unique=False)


def downgrade() -> None:
    op.drop_table("learning_events")
    op.drop_table("experience_bank")
    op.drop_table("skills_bank")
    op.drop_table("knowledge_bank")
    op.drop_table("learned_capabilities")
