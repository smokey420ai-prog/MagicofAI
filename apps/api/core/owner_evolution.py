"""Owner evolution cycle (Dec 21, 2026 owner direction).

One owner-panel action: audit connectivity (presence/counts only,
never secret values), approve provably low-risk pending items
(hard bounds stay pending), run the self-evolving cycle, and
report honestly what is connected vs key-pending vs blocked.
No spending, credentials, auth/billing/security/financial changes,
deletion, or public publishing.
"""
from __future__ import annotations

import os

from sqlalchemy.orm import Session

import db_models as m
from . import approvals, brain_runtime, free_tools, key_health, self_evolving


def connectivity_audit(db: Session, owner: m.User) -> dict:
    keys = []
    for slug, meta in key_health.BRAIN_KEYS.items():
        present = all(bool(os.environ.get(v) or _setting(v)) for v in meta["env"])
        keys.append({"provider": slug, "display": meta["display"],
                     "category": meta["category"],
                     "env_present": present})
    tools = free_tools.catalog()
    pending = (db.query(m.ApprovalItem)
               .filter(m.ApprovalItem.status == "pending").all())
    verdicts = [approvals.classify_bulk_eligibility(db, i) for i in pending]
    return {
        "providers": {"total": len(keys),
                      "env_present": sum(k["env_present"] for k in keys),
                      "key_pending": [k["display"] for k in keys if not k["env_present"]],
                      "note": "Presence only; health is proven by real provider calls in KeyForge, never claimed here."},
        "tools": {"total": len(tools),
                  "keyless": sum(t["access"] == "keyless" for t in tools),
                  "configured": sum(bool(t.get("configured")) for t in tools)},
        "brain_runtime": brain_runtime.public_status(db, owner),
        "approvals": {"pending": len(pending),
                      "low_risk_eligible": sum(v["eligible"] for v in verdicts),
                      "stay_pending": sum(not v["eligible"] for v in verdicts)},
    }


def _setting(name: str):
    try:
        from .config import env_or_setting
        return env_or_setting(name)
    except Exception:
        return None


def run_owner_evolution(db: Session, owner: m.User, dry_run: bool = False) -> dict:
    created = approvals.ensure_seed_approvals(db, owner)
    before = connectivity_audit(db, owner)
    sweep = approvals.approve_low_risk_pending(db, owner, dry_run=dry_run)
    cycle = None if dry_run else self_evolving.run_evolution_cycle(db, owner)
    return {"seeded": created, "connectivity": before,
            "approvals_sweep": sweep, "evolution_cycle": cycle,
            "dry_run": dry_run,
            "hard_bounds": ("Spending, credentials, auth/billing/security/"
                            "financial changes, deletion and public publishing "
                            "stay pending for explicit per-item approval."),
            "next_owner_step": ("Paste verified keys into Vercel "
                                "magic-of-ai-api Production, then redeploy; "
                                "key-pending providers join automatically.")}
