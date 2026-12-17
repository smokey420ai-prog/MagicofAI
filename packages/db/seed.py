#!/usr/bin/env python3
"""Seed the AI Creator of Life database with canonical demo data.

Usage:
    python3 seed.py --sqlite /tmp/test.db        # local sqlite file
    DATABASE_URL=postgresql+psycopg://... python3 seed.py

Creates tables (via ``Base.metadata.create_all``) when missing, then runs
``db_models.seed_demo`` which is idempotent — it skips when users exist.
Prints per-table row counts on completion.
"""

from __future__ import annotations

import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session

from db_models import Base, seed_demo
from db_models import models as m

COUNT_MODELS = [
    ("users", m.User),
    ("oauth_tokens", m.OAuthToken),
    ("sessions", m.Session),
    ("notifications", m.Notification),
    ("posts", m.Post),
    ("comments", m.Comment),
    ("likes", m.Like),
    ("follows", m.Follow),
    ("conversations", m.Conversation),
    ("messages", m.Message),
    ("agents", m.Agent),
    ("agent_tasks", m.AgentTask),
    ("assistant_conversations", m.AssistantConversation),
    ("assistant_messages", m.AssistantMessage),
    ("memories", m.Memory),
    ("approval_items", m.ApprovalItem),
    ("media_assets", m.MediaAsset),
    ("studio_jobs", m.StudioJob),
    ("products", m.Product),
    ("orders", m.Order),
    ("subscriptions", m.Subscription),
    ("invoices", m.Invoice),
    ("ledger_entries", m.LedgerEntry),
    ("payout_destinations", m.PayoutDestination),
    ("withdrawals", m.Withdrawal),
    ("feature_flags", m.FeatureFlag),
    ("moderation_reports", m.ModerationReport),
    ("audit_logs", m.AuditLog),
    ("system_settings", m.SystemSetting),
    ("golden_prompts", m.GoldenPrompt),
    ("model_routing_policies", m.ModelRoutingPolicy),
    ("provider_usage", m.ProviderUsage),
    ("cost_records", m.CostRecord),
    ("budget_policies", m.BudgetPolicy),
    ("quota_events", m.QuotaEvent),
    ("eval_runs", m.EvalRun),
    ("eval_results", m.EvalResult),
    ("payment_events", m.PaymentEvent),
    ("refunds", m.Refund),
    ("payouts", m.Payout),
    ("ledger_accounts", m.LedgerAccount),
    ("provider_connections", m.ProviderConnection),
    ("provider_health_checks", m.ProviderHealthCheck),
]


def resolve_url(sqlite_path: str | None) -> str:
    if sqlite_path:
        path = os.path.abspath(sqlite_path)
        parent = os.path.dirname(path)
        if parent:
            os.makedirs(parent, exist_ok=True)
        return f"sqlite:///{path}"
    url = os.environ.get("DATABASE_URL")
    if not url:
        sys.exit("error: pass --sqlite <path> or set DATABASE_URL")
    return url


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed AI Creator of Life demo data")
    parser.add_argument("--sqlite", default=None, help="sqlite file path (e.g. /tmp/test.db)")
    args = parser.parse_args()

    url = resolve_url(args.sqlite)
    engine = create_engine(url)
    Base.metadata.create_all(engine)

    with Session(engine) as db:
        result = seed_demo(db)
        print(f"seed result: {result}")
        print("row counts:")
        total = 0
        for table, model in COUNT_MODELS:
            count = db.scalar(select(func.count()).select_from(model))
            total += count
            print(f"  {table:24s} {count}")
        print(f"  {'TOTAL':24s} {total}")


if __name__ == "__main__":
    main()
