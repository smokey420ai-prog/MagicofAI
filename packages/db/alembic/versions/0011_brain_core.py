"""Brain Core — one big AI brain (migration 0011).

Revision ID: 0011_brain_core
Revises: 0010_worlds_stories_voice_clones
Create Date: 2026-12-08

One coherent Brain Core (10 numbered subsystems, one migration):
 1 Brain Core (front door + router) + 2 template + 3 multiagent +
 4 tdd_repair engines, and 5 research + 6 integration + 7 upgrade +
 8 self_improvement + 9 self_evolving_healing + 10 universal_generation
 cores — sharing NEXUS jobs, the verification rule, budget guardrails
 and approval gates.

Tables:
- brain_tasks (front-door tasks, NEXUS job + SUPER AI plan links)
- brain_engine_runs (runs of engines 2-4 + workforce/agent_factory/assistant)
- brain_core_runs (runs of cores 5-10)
- brain_verifications (latest REAL verification per engine/core; NULL
  until a real run happens — nothing fake is seeded)
- brain_code_artifacts (generated code, stored — never written to the
  repo except through Code Factory staging + owner approval)
- brain_conflicts (explicit Integration Core conflict records)
- brain_area_locks (durable per-area ownership while a core works)
- brain_upgrade_scans (Upgrade Core scan findings + staged proposal link)
- brain_improvements (Self-Improvement Core: Evolution scores + proposal)
- brain_healing_events (Self-Healing Core: incidents/repairs + before/after)
- brain_generations (Universal Generation Core: artifacts + provenance)
- brain_detections (detection findings 11-15 with evidence + severity)
- brain_cycles (2-hour self-update cycle runs/log)

DDL mirrors db_models/brain.py exactly.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0011_brain_core"
down_revision: str | None = "0010_worlds_stories_voice_clones"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "brain_tasks",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("prompt", sa.Text(), nullable=False),
        sa.Column("kind", sa.String(length=50), nullable=False),
        sa.Column("engine", sa.String(length=50), nullable=True),
        sa.Column("scope", sa.String(length=20), nullable=False),
        sa.Column("project_id", sa.String(length=255), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("verification", sa.String(length=50), nullable=False),
        sa.Column("plan_id", sa.UUID(), nullable=True),
        sa.Column("nexus_job_id", sa.UUID(), nullable=True),
        sa.Column("chain", sa.JSON(), nullable=True),
        sa.Column("report", sa.JSON(), nullable=True),
        sa.Column("error_detail", sa.Text(), nullable=True),
        sa.Column("idempotency_key", sa.String(length=255), nullable=True),
        sa.Column("approved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("approved_by", sa.String(length=255), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["plan_id"], ["god_plans.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["nexus_job_id"], ["tasks.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_brain_tasks_user", "brain_tasks", ["user_id"], unique=False)
    op.create_index("ix_brain_tasks_status", "brain_tasks", ["status"], unique=False)
    op.create_index("ix_brain_tasks_kind", "brain_tasks", ["kind"], unique=False)

    op.create_table(
        "brain_engine_runs",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("task_id", sa.UUID(), nullable=False),
        sa.Column("engine", sa.String(length=50), nullable=False),
        sa.Column("method", sa.String(length=255), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("iterations", sa.Integer(), nullable=False),
        sa.Column("tests", sa.JSON(), nullable=True),
        sa.Column("verification", sa.String(length=50), nullable=False),
        sa.Column("cost_cents", sa.Integer(), nullable=False),
        sa.Column("detail", sa.JSON(), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["task_id"], ["brain_tasks.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_brain_engine_runs_task", "brain_engine_runs", ["task_id"], unique=False)

    op.create_table(
        "brain_core_runs",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("task_id", sa.UUID(), nullable=False),
        sa.Column("core", sa.String(length=50), nullable=False),
        sa.Column("method", sa.String(length=255), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("steps", sa.JSON(), nullable=True),
        sa.Column("iterations", sa.Integer(), nullable=False),
        sa.Column("tests", sa.JSON(), nullable=True),
        sa.Column("verification", sa.String(length=50), nullable=False),
        sa.Column("cost_cents", sa.Integer(), nullable=False),
        sa.Column("detail", sa.JSON(), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["task_id"], ["brain_tasks.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_brain_core_runs_task", "brain_core_runs", ["task_id"], unique=False)

    op.create_table(
        "brain_verifications",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("subject_type", sa.String(length=20), nullable=False),
        sa.Column("subject_id", sa.String(length=100), nullable=False),
        sa.Column("result", sa.String(length=50), nullable=False),
        sa.Column("detail", sa.Text(), nullable=True),
        sa.Column("verified_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_brain_verifications_subject", "brain_verifications",
                    ["subject_type", "subject_id"], unique=False)

    op.create_table(
        "brain_code_artifacts",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("task_id", sa.UUID(), nullable=False),
        sa.Column("engine_run_id", sa.UUID(), nullable=True),
        sa.Column("core_run_id", sa.UUID(), nullable=True),
        sa.Column("path", sa.String(length=512), nullable=False),
        sa.Column("language", sa.String(length=50), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("verification", sa.String(length=50), nullable=False),
        sa.Column("verification_method", sa.String(length=100), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["task_id"], ["brain_tasks.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["engine_run_id"], ["brain_engine_runs.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["core_run_id"], ["brain_core_runs.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_brain_code_artifacts_task", "brain_code_artifacts", ["task_id"], unique=False)
    op.create_index("ix_brain_code_artifacts_path", "brain_code_artifacts", ["path"], unique=False)

    op.create_table(
        "brain_conflicts",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("task_id", sa.UUID(), nullable=True),
        sa.Column("area", sa.String(length=512), nullable=False),
        sa.Column("owner", sa.String(length=100), nullable=False),
        sa.Column("competing", sa.String(length=100), nullable=False),
        sa.Column("resolution", sa.String(length=255), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("detail", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["task_id"], ["brain_tasks.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_brain_conflicts_task", "brain_conflicts", ["task_id"], unique=False)

    op.create_table(
        "brain_area_locks",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("area", sa.String(length=512), nullable=False),
        sa.Column("owner", sa.String(length=100), nullable=False),
        sa.Column("task_id", sa.UUID(), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("acquired_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("released_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["task_id"], ["brain_tasks.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_brain_area_locks_area", "brain_area_locks", ["area"], unique=False)

    op.create_table(
        "brain_upgrade_scans",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("scan_type", sa.String(length=100), nullable=False),
        sa.Column("findings", sa.JSON(), nullable=True),
        sa.Column("proposal_id", sa.UUID(), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["proposal_id"], ["upgrade_proposals.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_brain_upgrade_scans_user", "brain_upgrade_scans", ["user_id"], unique=False)

    op.create_table(
        "brain_improvements",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("task_id", sa.UUID(), nullable=True),
        sa.Column("core_run_id", sa.UUID(), nullable=True),
        sa.Column("proposal_id", sa.UUID(), nullable=True),
        sa.Column("target", sa.String(length=255), nullable=True),
        sa.Column("scores", sa.JSON(), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["task_id"], ["brain_tasks.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["core_run_id"], ["brain_core_runs.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["proposal_id"], ["upgrade_proposals.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_brain_improvements_task", "brain_improvements", ["task_id"], unique=False)

    op.create_table(
        "brain_healing_events",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("task_id", sa.UUID(), nullable=True),
        sa.Column("core_run_id", sa.UUID(), nullable=True),
        sa.Column("incident_id", sa.UUID(), nullable=True),
        sa.Column("repair_proposal_id", sa.UUID(), nullable=True),
        sa.Column("action", sa.String(length=255), nullable=False),
        sa.Column("before_metric", sa.JSON(), nullable=True),
        sa.Column("after_metric", sa.JSON(), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["task_id"], ["brain_tasks.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["core_run_id"], ["brain_core_runs.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["incident_id"], ["incidents.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["repair_proposal_id"], ["repair_proposals.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_brain_healing_events_task", "brain_healing_events", ["task_id"], unique=False)

    op.create_table(
        "brain_generations",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("task_id", sa.UUID(), nullable=True),
        sa.Column("core_run_id", sa.UUID(), nullable=True),
        sa.Column("kind", sa.String(length=50), nullable=False),
        sa.Column("provider", sa.String(length=100), nullable=True),
        sa.Column("model", sa.String(length=255), nullable=True),
        sa.Column("prompt", sa.Text(), nullable=True),
        sa.Column("artifact_ref", sa.Text(), nullable=True),
        sa.Column("provenance", sa.JSON(), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("verification", sa.String(length=50), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["task_id"], ["brain_tasks.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["core_run_id"], ["brain_core_runs.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_brain_generations_task", "brain_generations", ["task_id"], unique=False)

    op.create_table(
        "brain_detections",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("task_id", sa.UUID(), nullable=True),
        sa.Column("core_run_id", sa.UUID(), nullable=True),
        sa.Column("core", sa.String(length=50), nullable=False),
        sa.Column("kind", sa.String(length=100), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("detail", sa.Text(), nullable=True),
        sa.Column("evidence", sa.JSON(), nullable=True),
        sa.Column("severity", sa.String(length=20), nullable=False),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("file_path", sa.String(length=512), nullable=True),
        sa.Column("line_no", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["task_id"], ["brain_tasks.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["core_run_id"], ["brain_core_runs.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_brain_detections_task", "brain_detections", ["task_id"], unique=False)
    op.create_index("ix_brain_detections_core", "brain_detections", ["core"], unique=False)

    op.create_table(
        "brain_cycles",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("kind", sa.String(length=50), nullable=False, server_default="self_update"),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("dry_run", sa.Boolean(), nullable=False),
        sa.Column("findings", sa.JSON(), nullable=True),
        sa.Column("proposals", sa.JSON(), nullable=True),
        sa.Column("applied", sa.JSON(), nullable=True),
        sa.Column("queued", sa.JSON(), nullable=True),
        sa.Column("error_detail", sa.Text(), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_brain_cycles_status", "brain_cycles", ["status"], unique=False)
    # --- core 19: Tax drafts (prepared drafts only; never a filed return) ---
    op.create_table(
        "brain_tax_drafts",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("task_id", sa.UUID(), nullable=True),
        sa.Column("year", sa.Integer(), nullable=False),
        sa.Column("kind", sa.String(length=50), nullable=False),
        sa.Column("label", sa.String(length=50), nullable=False),
        sa.Column("summary", sa.JSON(), nullable=True),
        sa.Column("estimates", sa.JSON(), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["task_id"], ["brain_tasks.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_brain_tax_drafts_user", "brain_tax_drafts", ["user_id"], unique=False)
    # --- core 16: payout/refund requests (queued only; money never moves) ---
    op.create_table(
        "brain_payout_requests",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("task_id", sa.UUID(), nullable=True),
        sa.Column("kind", sa.String(length=50), nullable=False),
        sa.Column("amount_cents", sa.Integer(), nullable=False),
        sa.Column("currency", sa.String(length=10), nullable=False),
        sa.Column("destination", sa.String(length=255), nullable=True),
        sa.Column("destination_type", sa.String(length=50), nullable=True),
        sa.Column("withdrawal_id", sa.UUID(), nullable=True),
        sa.Column("approval_item_id", sa.UUID(), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["task_id"], ["brain_tasks.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_brain_payout_requests_user", "brain_payout_requests", ["user_id"], unique=False)
    # --- core 20: paperwork + documents (full audit log + document copy) ---
    op.create_table(
        "brain_paperwork",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("task_id", sa.UUID(), nullable=True),
        sa.Column("document_ref", sa.String(length=255), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("document_copy", sa.JSON(), nullable=True),
        sa.Column("signed", sa.Boolean(), nullable=False),
        sa.Column("signed_by", sa.String(length=50), nullable=True),
        sa.Column("signed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("auto_sign", sa.Boolean(), nullable=False),
        sa.Column("audit_log_id", sa.UUID(), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("money_related", sa.Boolean(), nullable=False),
        sa.Column("reason", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["task_id"], ["brain_tasks.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["audit_log_id"], ["audit_logs.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_brain_paperwork_user", "brain_paperwork", ["user_id"], unique=False)
    # --- core 21: crypto holdings / alerts / trade journal ---
    op.create_table(
        "brain_crypto_holdings",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("symbol", sa.String(length=50), nullable=False),
        sa.Column("quantity", sa.Numeric(18, 8), nullable=False),
        sa.Column("source", sa.String(length=50), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_brain_crypto_holdings_user", "brain_crypto_holdings", ["user_id"], unique=False)
    op.create_table(
        "brain_crypto_alerts",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("symbol", sa.String(length=50), nullable=False),
        sa.Column("condition", sa.String(length=255), nullable=False),
        sa.Column("target_price_cents", sa.Integer(), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("last_checked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_brain_crypto_alerts_user", "brain_crypto_alerts", ["user_id"], unique=False)
    op.create_table(
        "brain_trade_journal",
        sa.Column("id", sa.UUID(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("task_id", sa.UUID(), nullable=True),
        sa.Column("paper_order_id", sa.UUID(), nullable=True),
        sa.Column("symbol", sa.String(length=50), nullable=False),
        sa.Column("side", sa.String(length=10), nullable=False),
        sa.Column("quantity", sa.Numeric(18, 8), nullable=False),
        sa.Column("price_cents", sa.Integer(), nullable=True),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["task_id"], ["brain_tasks.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["paper_order_id"], ["paper_orders.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_brain_trade_journal_user", "brain_trade_journal", ["user_id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_brain_trade_journal_user", table_name="brain_trade_journal")
    op.drop_table("brain_trade_journal")
    op.drop_index("ix_brain_crypto_alerts_user", table_name="brain_crypto_alerts")
    op.drop_table("brain_crypto_alerts")
    op.drop_index("ix_brain_crypto_holdings_user", table_name="brain_crypto_holdings")
    op.drop_table("brain_crypto_holdings")
    op.drop_index("ix_brain_paperwork_user", table_name="brain_paperwork")
    op.drop_table("brain_paperwork")
    op.drop_index("ix_brain_payout_requests_user", table_name="brain_payout_requests")
    op.drop_table("brain_payout_requests")
    op.drop_index("ix_brain_tax_drafts_user", table_name="brain_tax_drafts")
    op.drop_table("brain_tax_drafts")
    op.drop_index("ix_brain_cycles_status", table_name="brain_cycles")
    op.drop_table("brain_cycles")
    op.drop_index("ix_brain_detections_core", table_name="brain_detections")
    op.drop_index("ix_brain_detections_task", table_name="brain_detections")
    op.drop_table("brain_detections")
    op.drop_index("ix_brain_generations_task", table_name="brain_generations")
    op.drop_table("brain_generations")
    op.drop_index("ix_brain_healing_events_task", table_name="brain_healing_events")
    op.drop_table("brain_healing_events")
    op.drop_index("ix_brain_improvements_task", table_name="brain_improvements")
    op.drop_table("brain_improvements")
    op.drop_index("ix_brain_upgrade_scans_user", table_name="brain_upgrade_scans")
    op.drop_table("brain_upgrade_scans")
    op.drop_index("ix_brain_area_locks_area", table_name="brain_area_locks")
    op.drop_table("brain_area_locks")
    op.drop_index("ix_brain_conflicts_task", table_name="brain_conflicts")
    op.drop_table("brain_conflicts")
    op.drop_index("ix_brain_code_artifacts_path", table_name="brain_code_artifacts")
    op.drop_index("ix_brain_code_artifacts_task", table_name="brain_code_artifacts")
    op.drop_table("brain_code_artifacts")
    op.drop_index("ix_brain_verifications_subject", table_name="brain_verifications")
    op.drop_table("brain_verifications")
    op.drop_index("ix_brain_core_runs_task", table_name="brain_core_runs")
    op.drop_table("brain_core_runs")
    op.drop_index("ix_brain_engine_runs_task", table_name="brain_engine_runs")
    op.drop_table("brain_engine_runs")
    op.drop_index("ix_brain_tasks_kind", table_name="brain_tasks")
    op.drop_index("ix_brain_tasks_status", table_name="brain_tasks")
    op.drop_index("ix_brain_tasks_user", table_name="brain_tasks")
    op.drop_table("brain_tasks")
