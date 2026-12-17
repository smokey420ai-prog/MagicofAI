"""V11.0 blueprint systems (migration 0017).

Revision ID: 0017_v11_ai_network
Revises: 0016_ai_makers
Create Date: 2026-12-13

Owner uploaded the V11.0 master blueprint and directed adding its
systems. New tables: AI Network nodes/messages/traces (Part III),
member agents + messages (§15), user memory items (§16), learning
sets + attempts (§37). DDL mirrors db_models/v11.py exactly.
Provider secrets are never stored in these tables.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0017_v11_ai_network"
down_revision: str | None = "0016_ai_makers"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _ts(name: str) -> sa.Column:
    return sa.Column(name, sa.DateTime(timezone=True), nullable=False)


def upgrade() -> None:
    op.create_table(
        "ai_network_nodes",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("slug", sa.String(length=120), nullable=False),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("kind", sa.String(length=40), nullable=False, server_default="external_api"),
        sa.Column("provider", sa.String(length=80), nullable=True),
        sa.Column("model", sa.String(length=200), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("capabilities", sa.JSON(), nullable=True),
        sa.Column("modalities", sa.JSON(), nullable=True),
        sa.Column("trust_tier", sa.String(length=30), nullable=False, server_default="standard"),
        sa.Column("status", sa.String(length=30), nullable=False, server_default="active"),
        sa.Column("health_status", sa.String(length=30), nullable=False, server_default="unknown"),
        sa.Column("credential_status", sa.String(length=30), nullable=False, server_default="not_required"),
        sa.Column("free_tier", sa.Text(), nullable=True),
        sa.Column("visibility", sa.String(length=20), nullable=False, server_default="members"),
        sa.Column("user_id", sa.UUID(), nullable=True),
        sa.Column("version", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("meta", sa.JSON(), nullable=True),
        _ts("created_at"),
        _ts("updated_at"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_ai_network_nodes_slug", "ai_network_nodes", ["slug"], unique=True)
    op.create_index("ix_ai_network_nodes_user", "ai_network_nodes", ["user_id"])
    op.create_index("ix_ai_network_nodes_status", "ai_network_nodes", ["status"])

    op.create_table(
        "ai_network_messages",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("task_id", sa.String(length=64), nullable=False),
        sa.Column("parent_task_id", sa.String(length=64), nullable=True),
        sa.Column("sender", sa.String(length=160), nullable=False),
        sa.Column("recipient", sa.String(length=160), nullable=False),
        sa.Column("capability", sa.String(length=40), nullable=False, server_default="reasoning"),
        sa.Column("summary", sa.Text(), nullable=False),
        sa.Column("data_classification", sa.String(length=30), nullable=False, server_default="private"),
        sa.Column("permission_scope", sa.String(length=80), nullable=False, server_default="task_only"),
        sa.Column("approval_required", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("status", sa.String(length=30), nullable=False, server_default="delivered"),
        sa.Column("result_summary", sa.Text(), nullable=True),
        sa.Column("trace_id", sa.String(length=64), nullable=True),
        _ts("created_at"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_ai_network_messages_user_created", "ai_network_messages", ["user_id", "created_at"])
    op.create_index("ix_ai_network_messages_task", "ai_network_messages", ["task_id"])

    op.create_table(
        "ai_network_traces",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("kind", sa.String(length=30), nullable=False),
        sa.Column("capability", sa.String(length=40), nullable=True),
        sa.Column("pattern", sa.String(length=30), nullable=True),
        sa.Column("nodes", sa.JSON(), nullable=True),
        sa.Column("status", sa.String(length=30), nullable=False, server_default="completed"),
        sa.Column("latency_ms", sa.Integer(), nullable=True),
        sa.Column("detail", sa.JSON(), nullable=True),
        _ts("created_at"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_ai_network_traces_user_created", "ai_network_traces", ["user_id", "created_at"])

    op.create_table(
        "member_agents",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("template", sa.String(length=40), nullable=False, server_default="researcher"),
        sa.Column("role", sa.String(length=200), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("personality", sa.String(length=200), nullable=True),
        sa.Column("instructions", sa.Text(), nullable=False),
        sa.Column("skills", sa.JSON(), nullable=True),
        sa.Column("memory_scope", sa.String(length=30), nullable=False, server_default="agent_private"),
        sa.Column("autonomy_mode", sa.String(length=30), nullable=False, server_default="ask_first"),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="active"),
        sa.Column("version", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("run_count", sa.Integer(), nullable=False, server_default="0"),
        _ts("created_at"),
        _ts("updated_at"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_member_agents_user_created", "member_agents", ["user_id", "created_at"])

    op.create_table(
        "member_agent_messages",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("agent_id", sa.UUID(), nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("role", sa.String(length=20), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("provider", sa.String(length=60), nullable=True),
        sa.Column("model", sa.String(length=200), nullable=True),
        _ts("created_at"),
        sa.ForeignKeyConstraint(["agent_id"], ["member_agents.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_member_agent_messages_agent_created", "member_agent_messages", ["agent_id", "created_at"])

    op.create_table(
        "user_memory_items",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("category", sa.String(length=40), nullable=False, server_default="general"),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("source", sa.String(length=60), nullable=False, server_default="user"),
        sa.Column("scope", sa.String(length=30), nullable=False, server_default="private"),
        sa.Column("pinned", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("version", sa.Integer(), nullable=False, server_default="1"),
        _ts("created_at"),
        _ts("updated_at"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_user_memory_items_user_created", "user_memory_items", ["user_id", "created_at"])

    op.create_table(
        "learning_sets",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("kind", sa.String(length=20), nullable=False),
        sa.Column("topic", sa.String(length=300), nullable=False),
        sa.Column("level", sa.String(length=30), nullable=False, server_default="beginner"),
        sa.Column("items", sa.JSON(), nullable=False),
        sa.Column("provider", sa.String(length=60), nullable=True),
        sa.Column("model", sa.String(length=200), nullable=True),
        _ts("created_at"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_learning_sets_user_created", "learning_sets", ["user_id", "created_at"])

    op.create_table(
        "learning_attempts",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("set_id", sa.UUID(), nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("answers", sa.JSON(), nullable=False),
        sa.Column("score", sa.Integer(), nullable=False),
        sa.Column("total", sa.Integer(), nullable=False),
        _ts("created_at"),
        sa.ForeignKeyConstraint(["set_id"], ["learning_sets.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_learning_attempts_user_created", "learning_attempts", ["user_id", "created_at"])


def downgrade() -> None:
    for table, indexes in [
        ("learning_attempts", ["ix_learning_attempts_user_created"]),
        ("learning_sets", ["ix_learning_sets_user_created"]),
        ("user_memory_items", ["ix_user_memory_items_user_created"]),
        ("member_agent_messages", ["ix_member_agent_messages_agent_created"]),
        ("member_agents", ["ix_member_agents_user_created"]),
        ("ai_network_traces", ["ix_ai_network_traces_user_created"]),
        ("ai_network_messages", ["ix_ai_network_messages_task", "ix_ai_network_messages_user_created"]),
        ("ai_network_nodes", ["ix_ai_network_nodes_status", "ix_ai_network_nodes_user", "ix_ai_network_nodes_slug"]),
    ]:
        for ix in indexes:
            op.drop_index(ix, table_name=table)
        op.drop_table(table)
