"""Real payments columns (migration 0013).

Revision ID: 0013_real_payments
Revises: 0012_brain_learning
Create Date: 2026-12-10

Adds two nullable columns to ``subscriptions`` so real Stripe AND real
PayPal subscriptions can be recorded without faking one provider's id
into the other's field:

- ``provider`` — "stripe" (default, existing rows) or "paypal".
- ``provider_subscription_id`` — the provider's subscription id
  (Stripe ``sub_...`` or PayPal ``I-...``), distinct from the legacy
  ``stripe_subscription_id`` column which keeps holding the Stripe
  subscription id (and, for legacy stub rows, the mock session id).
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0013_real_payments"
down_revision: str | None = "0012_brain_learning"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("subscriptions", sa.Column("provider", sa.String(50), nullable=False, server_default="stripe"))
    op.add_column("subscriptions", sa.Column("provider_subscription_id", sa.String(255), nullable=True))


def downgrade() -> None:
    op.drop_column("subscriptions", "provider_subscription_id")
    op.drop_column("subscriptions", "provider")
