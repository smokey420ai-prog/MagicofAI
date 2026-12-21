"""Self-evolving loop (Cycle 3, Dec 20 2026) — eval-driven upgrades.

One owner-only cycle that closes the loop with real signals only:
1. Run the deterministic eval suite; record score + failing checks
   into the experience bank (memory that survives providers).
2. Run the Core Scanner (findings + severity + routed fix paths).
3. Learn from owner approval decisions since the last cycle
   (approved/rejected titles -> experience bank, Nova-style).
4. Eval regression or failing checks -> staged fix proposal task for
   Builder + Tester (proposal only; apply stays gated/approved,
   rollback via upgrade_proposals.rollback_version).
5. Consolidate memory banks when available; report growth.

Bounds: no spending, no credentials, no auth/billing/security/
financial auto-changes, no data deletion, nothing published.
Higher-risk items land on Approval Buttons, never auto-applied here.
"""
from __future__ import annotations

import datetime as dt

from sqlalchemy.orm import Session

import db_models as m


def _last_eval_score(db: Session) -> float | None:
    row = (db.query(m.ExperienceBankEntry)
           .filter(m.ExperienceBankEntry.source == "self_evolving",
                   m.ExperienceBankEntry.kind == "eval")
           .order_by(m.ExperienceBankEntry.learned_at.desc()).first())
    if row and isinstance(row.outcome, dict):
        score = row.outcome.get("eval_score")
        return float(score) if score is not None else None
    return None


def run_evolution_cycle(db: Session, owner: m.User, *,
                        queue: bool = True) -> dict:
    from . import brain_learning, core_scanner, eval_suite
    ev = eval_suite.run_eval_suite(db)
    total = ev.get("total") or len(ev.get("checks", [])) or 1
    passed = ev.get("passed", sum(1 for c in ev.get("checks", []) if c["ok"]))
    score = round(passed / total, 4)
    failing = [c["name"] for c in ev.get("checks", []) if not c["ok"]]
    previous = _last_eval_score(db)
    regression = previous is not None and score < previous
    brain_learning.record_experience(
        db, owner, kind="eval",
        title=f"Self-evolving eval {passed}/{total}"
              + (" (REGRESSION)" if regression else ""),
        content=f"Failing: {failing or 'none'}. Previous score: {previous}.",
        source="self_evolving",
        outcome={"eval_score": score, "passed": passed, "total": total,
                 "failing": failing, "regression": regression})
    scan = core_scanner.run_core_scan(db, owner, queue=queue)
    # Learn from recent owner decisions (last 7 days).
    since = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=7)
    decided = (db.query(m.ApprovalItem)
               .filter(m.ApprovalItem.status.in_(("approved", "rejected")),
                       m.ApprovalItem.created_at >= since)
               .order_by(m.ApprovalItem.created_at.desc()).limit(20).all())
    lessons = 0
    for item in decided:
        title = f"Owner {item.status}: {item.title}"[:255]
        exists = db.query(m.ExperienceBankEntry).filter(
            m.ExperienceBankEntry.title == title).first()
        if exists is None:
            brain_learning.record_experience(
                db, owner, kind="lesson", title=title,
                content=f"Kind {item.kind}, risk {item.risk}. "
                        f"Future proposals/ideas should weight this choice.",
                source="self_evolving",
                outcome={"decision": item.status, "kind": item.kind})
            lessons += 1
    tasks_queued = 0
    if queue and (regression or failing):
        from . import builder_team
        title = (f"Eval-driven fix: {', '.join(failing[:3])}" if failing
                 else "Eval regression investigation")[:255]
        exists = db.query(m.AgentTask).filter(
            m.AgentTask.title == title,
            m.AgentTask.status.in_(("queued", "running"))).first()
        if exists is None:
            builder_team.assign_task(
                db, "builder-builder", title,
                f"Eval score {score} (previous {previous}); failing "
                f"{failing}. Draft a staged fix proposal with tests; "
                f"apply only through approval + test gate, rollback "
                f"ready. Never auto-change auth/billing/security code.",
                kind="fix_proposal", priority=3)
            tasks_queued += 1
    consolidation = None
    try:
        learn_all = brain_learning.learn_all_providers(db, owner)
        consolidation = brain_learning.consolidate_banks(db, owner)
    except Exception:
        db.rollback()
    return {"eval": {"passed": passed, "total": total, "score": score,
                     "previous_score": previous, "regression": regression,
                     "failing": failing},
            "core_scan": {"health_score": scan["health_score"],
                          "findings_total": scan["findings_total"],
                          "severity_counts": scan["severity_counts"],
                          "queued": scan["queued"]},
            "decision_lessons_recorded": lessons,
            "fix_tasks_queued": tasks_queued,
            "memory_growth": brain_learning.growth(db, owner), "learn_all": {"learned": len(learn_all.get("learned",[])), "coverage": learn_all.get("coverage")},
            "consolidation": consolidation,
            "rollback": "Applied upgrades roll back via "
                        "upgrade_proposals.rollback_version (/rd/versions).",
            "note": "Owner-only self-evolution. Proposals stage for "
                    "approval; hard bounds never auto-apply."}
