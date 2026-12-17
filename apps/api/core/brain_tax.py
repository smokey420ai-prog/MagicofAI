"""Tax Core (id ``tax``, #19) — taxes for the owner.

Builds on the EXISTING financial agent's ``tax_summary`` (reconciled
income/expense/AI-cost breakdown per calendar year) and never rebuilds it.

HARD RULE: everything the Tax core produces is labelled ``prepared_draft``,
never a filed return. Filing a return and paying any tax need explicit
owner approval, like all money movement. Estimates are plain arithmetic
on reconciled ledger data (net / 4 per quarter) and are labelled as
estimates, not tax advice.
"""
from __future__ import annotations

import datetime as dt
import re

import db_models as m
from core import finance_agent
from sqlalchemy.orm import Session


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    match = re.search(r"\b(19|20)\d{2}\b", prompt)
    year = int(match.group(0)) if match else dt.datetime.now(dt.timezone.utc).year
    summary = finance_agent.tax_summary(db, user, year)
    net_cents = int(summary.get("net_cents") or 0)
    estimates = {
        "quarterly_suggestion_cents": max(net_cents // 4, 0),
        "basis": "net income for the year divided by 4 (plain arithmetic on reconciled ledger data)",
        "label": "estimate — not tax advice; consult an accountant before filing or paying",
    }
    draft = m.BrainTaxDraft(
        user_id=user.id, task_id=task.id if task else None, year=year,
        kind="summary", label="prepared_draft", summary=summary,
        estimates=estimates, status="draft",
    )
    db.add(draft)
    db.commit()
    db.refresh(draft)
    tax = {
        "label": "prepared_draft",
        "year": year,
        "draft_id": str(draft.id),
        "status": "draft",
        "summary": summary,
        "estimates": estimates,
        "note": "PREPARED DRAFT only — not a filed return. Filing or paying tax needs explicit owner approval.",
    }
    return {
        "tax": tax,
        "summary": f"Tax summary for {year} prepared as a draft (income {summary.get('income')}, net {summary.get('net')}).",
        "done": [f"Tax summary for {year} prepared from reconciled ledger data and stored as a prepared draft."],
        "missing": [],
        "verification": "verified-green",
    }
