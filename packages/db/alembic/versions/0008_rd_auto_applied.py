"""add auto_applied flag to applied_upgrades (pre-approval change log)

Revision ID: 0008_rd_auto_applied
Revises: 0007_rd_sections
Create Date: 2026-12-07

Adds ``applied_upgrades.auto_applied`` so the change log can distinguish
upgrades the R&D agents auto-applied inside the owner's pre-approval
window (Dec 7, 2026 – Mar 7, 2027) from upgrades the owner applied
manually after explicit approval.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0008_rd_auto_applied"
down_revision: str | None = "0007_rd_sections"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("applied_upgrades", sa.Column("auto_applied", sa.Boolean(), nullable=False, server_default=sa.false()))


def downgrade() -> None:
    op.drop_column("applied_upgrades", "auto_applied")
