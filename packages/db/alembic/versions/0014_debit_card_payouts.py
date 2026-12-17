"""Debit-card payout execution columns (migration 0014).

Revision ID: 0014_debit_card_payouts
Revises: 0013_real_payments
Create Date: 2026-12-10

Adds two nullable columns to ``brain_payout_requests`` so a debit-card
withdrawal executed as a Stripe Instant Payout can be recorded exactly
once with its full lifecycle:

- ``stripe_payout_id`` — the Stripe payout id (``po_...``) once the
  payout is submitted to Stripe. The canonical ``Withdrawal`` row keeps
  the same id in ``transaction_id``; this column is the brain record's
  own copy so the payout can be re-fetched (refresh) without joining.
- ``fee_cents`` — the Stripe fee actually charged, in cents, read from
  the payout's balance transaction (US Instant Payouts: 1.5% of the
  payout, min $0.50 — Stripe support article, checked Dec 10, 2026).
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0014_debit_card_payouts"
down_revision: str | None = "0013_real_payments"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("brain_payout_requests", sa.Column("stripe_payout_id", sa.String(255), nullable=True))
    op.add_column("brain_payout_requests", sa.Column("fee_cents", sa.Integer(), nullable=True))


def downgrade() -> None:
    op.drop_column("brain_payout_requests", "fee_cents")
    op.drop_column("brain_payout_requests", "stripe_payout_id")
