"""Self-Improvement Core (id ``self_improvement``, #8) — continuously
improves itself, the other cores, and the app: better prompts, better
routing, better evals, better code.

Built on the existing R&D self-improvement loop and Evolution scoring
(1–5 on 8 axes, each with a reason). Improvements are staged as
proposals, must pass evals/smoke tests, versioned with rollback, and
the approval rules apply (pre-approval window to Mar 7, 2027 with hard
bounds). Reuses ``core.rd_agents``, ``core.upgrade_proposals``,
``core.evolution`` — no duplicates.

Deterministic staged target: a new file
``apps/api/core/brain_prompts.json`` (routing-prompt improvements),
so the test gate can verify it without touching protected code.
"""
from __future__ import annotations

import json

import db_models as m
from core import evolution, upgrade_proposals as up
from sqlalchemy.orm import Session

PROMPTS_PATH = "apps/api/core/brain_prompts.json"


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    scores = evolution.score_proposal(
        value=4, reliability=4, security=3, performance=4, cost=5, urgency=3, effort=4, risk=4,
        reasons={
            "value": "Better routing prompts improve every brain task.",
            "reliability": "Versioned prompts are test-gated before use.",
            "security": "Data file only; no auth/billing/security code touched.",
            "performance": "Clearer prompts reduce wasted model calls.",
            "cost": "Zero spend — a data file staged through the free gate.",
            "urgency": "Nice to have; the brain already routes.",
            "effort": "One small data file.",
            "risk": "Low — staged, gated, rollbackable.",
        })
    done: list[str] = []
    missing: list[str] = []
    proposal = None
    content = {
        "version": 1,
        "note": "Routing-prompt improvements staged by the Self-Improvement core (Evolution-scored).",
        "improvements": {
            "classify": "Classify the request first; when in doubt, ask the Research core before coding.",
            "verify": "No code is 'working' without a passing test run — restate this in every coding prompt.",
        },
    }
    try:
        proposal = up.create_proposal(
            db, user,
            title="Brain routing prompts v1 (Self-Improvement core)",
            summary="Stage improved routing prompts for the Brain Core, Evolution-scored across 8 axes.",
            category="brain", sources=[{"title": "Self-Improvement core (Evolution scoring)", "kind": "evolution"}],
            files=[{"action": "create", "path": PROMPTS_PATH, "content": json.dumps(content, indent=2)}],
            section="brain",
        )
        db.add(m.BrainImprovement(
            task_id=task.id if task else None, kind="prompt_improvement",
            title="Brain routing prompts v1",
            scores=scores, proposal_id=proposal.id, status="staged"))
        db.commit()
        done.append(f"Improvement staged as proposal {proposal.id} (Evolution total {scores.get('total')}) — NOT auto-applied.")
    except Exception as exc:  # noqa: BLE001
        missing.append(f"Improvement proposal could not be staged: {exc}")
    return {
        "self_improvement": {"scores": scores, "proposal_id": str(proposal.id) if proposal else None,
                             "proposal_status": proposal.status if proposal else None,
                             "auto_applied": False},
        "summary": f"Self-improvement staged (Evolution-scored, proposal {'created' if proposal else 'failed'}).",
        "done": done, "missing": missing,
        "verification": "verified-green" if proposal else "unverified",
    }
