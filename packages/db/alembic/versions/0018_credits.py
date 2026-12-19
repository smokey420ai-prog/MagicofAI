"""Credits ledger (migration 0018).

Revision ID: 0018_credits
Revises: 0017_v11_ai_network
Create Date: 2026-12-19

Owner direction Dec 19, 2026: each subscription includes monthly free
credits (Starter 500 / Creator 1,500 / Pro 4,000 / Studio 10,000);
the 7-day trial includes 10,000 (same as Studio); credit packs can be
bought in the menu. One table: credit_ledger (grants +, spends -,
balance = sum, grant_key idempotent per user).
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0018_credits"
down_revision: str | None = "0017_v11_ai_network"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "credit_ledger",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.UUID(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("amount", sa.Integer(), nullable=False),
        sa.Column("kind", sa.String(length=50), nullable=False),
        sa.Column("grant_key", sa.String(length=200), nullable=True),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("user_id", "grant_key", name="uq_credit_ledger_user_grant"),
    )
    op.create_index("ix_credit_ledger_user", "credit_ledger", ["user_id"])


def downgrade() -> None:
    op.drop_index("ix_credit_ledger_user", table_name="credit_ledger")
    op.drop_table("credit_ledger")
