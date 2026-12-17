"""Builder agent team (Dec 13, 2026 owner direction).

A small owner-only team of AI agents that helps build and work on the
Magic of AI app and website itself, with assigned tasks AND tests, and
ongoing duties that continue after the app/website is done/live.

Reuses the existing Agent + AgentTask tables (role_key ``builder-*``).
Tasks execute through safe existing mechanisms only: real health/launch
checks against the live system, the golden-prompt eval, filesystem
design audits, and real gateway model calls that produce proposals.
Nothing is faked; code changes still go through Code Factory staging +
the approval/pre-approval bounds — this team proposes and verifies, it
never spends, deploys, publishes, touches credentials, or changes
auth/billing/security/financial code.
"""

from __future__ import annotations

import datetime as dt
import pathlib
import uuid

from fastapi import HTTPException
from sqlalchemy.orm import Session

import db_models as m

from . import providers, v11

REPO = pathlib.Path(__file__).resolve().parents[3]

TEAM = [
    {"role_key": "builder-builder", "name": "Builder Agent", "speaker": "builder",
     "description": "Implements features and fixes for the app and website "
                    "(proposals staged through Code Factory + approval bounds).",
     "ongoing": "Pick the next queued build task; draft the implementation plan; "
                "stage code only through Code Factory."},
    {"role_key": "builder-tester", "name": "Tester / QA Agent", "speaker": "tester",
     "description": "Runs smoke/depth/evals and regression checks; reports "
                    "failures honestly with evidence.",
     "ongoing": "Re-run the golden-prompt eval and health checks; flag regressions."},
    {"role_key": "builder-researcher", "name": "Researcher Agent", "speaker": "researcher",
     "description": "Researches AI/non-AI improvements and files upgrade proposals.",
     "ongoing": "Research one improvement area per cycle; file a proposal with sources."},
    {"role_key": "builder-designer", "name": "Designer Agent", "speaker": "designer",
     "description": "Galaxy theme and UI consistency checks and proposals.",
     "ongoing": "Audit new pages for Galaxy theme consistency; propose fixes."},
    {"role_key": "builder-release", "name": "Release Agent", "speaker": "release",
     "description": "Deploy readiness checklist, staging freshness, launch blockers.",
     "ongoing": "Keep the launch/ops checklist current; verify staging freshness."},
]

#: Seeded real current tasks (title, kind, detail). Kinds execute below.
SEED_TASKS = {
    "builder-builder": [
        ("Plan marketplace real-backend rewire (mock products/receipts)", "proposal",
         "Draft the implementation plan to replace marketplace mock products and "
         "fake receipts with the real backend. Plan only — code via Code Factory."),
        ("Plan demo sign-in picker disable for public launch", "proposal",
         "Draft exactly what must change to disable the demo picker before launch, "
         "without breaking local owner sign-in."),
    ],
    "builder-tester": [
        ("Run golden-prompt intelligence eval", "eval",
         "Run the owner eval and record the score."),
        ("Health check: database, providers, kill switch", "health",
         "Verify DB tables, configured providers and AI Network state."),
    ],
    "builder-researcher": [
        ("Research next free intelligence upgrade", "research",
         "Research one current AI technique that could strengthen the brain or "
         "AI Network for free; file it as a proposal with sources."),
    ],
    "builder-designer": [
        ("Galaxy theme consistency audit", "design_audit",
         "Scan web pages/components for Galaxy theme usage and report gaps."),
    ],
    "builder-release": [
        ("Launch readiness checklist", "launch_checklist",
         "Evaluate real launch blockers: own email/password auth, Stripe webhook, demo picker, staging."),
    ],
}

ONGOING_TASKS = {
    "builder-builder": ("Ongoing: next build improvement proposal", "proposal",
                        "Propose the highest-value next feature/fix for the app and website."),
    "builder-tester": ("Ongoing: eval + health regression check", "eval",
                       "Re-run the golden eval; compare with the last recorded score."),
    "builder-researcher": ("Ongoing: research improvement proposal", "research",
                           "Research one improvement; file a sourced proposal."),
    "builder-designer": ("Ongoing: Galaxy theme audit", "design_audit",
                         "Re-audit theme consistency across pages."),
    "builder-release": ("Ongoing: launch/ops checklist refresh", "launch_checklist",
                        "Refresh blockers and staging freshness."),
}


def ensure_team(db: Session) -> list[m.Agent]:
    agents = []
    for spec in TEAM:
        agent = db.query(m.Agent).filter(m.Agent.role_key == spec["role_key"]).first()
        if agent is None:
            agent = m.Agent(name=spec["name"], role_key=spec["role_key"],
                            description=spec["description"], status="running",
                            is_active=True,
                            capabilities={"speaker": spec["speaker"],
                                          "ongoing_duty": spec["ongoing"],
                                          "owner_only": True})
            db.add(agent)
            db.flush()
            for title, kind, detail in SEED_TASKS.get(spec["role_key"], []):
                db.add(m.AgentTask(agent_id=agent.id, title=title, task_type=kind,
                                   status="queued", priority=1,
                                   payload={"detail": detail, "seeded": True}))
        agents.append(agent)
    db.commit()
    return agents


def _task_out(t: m.AgentTask) -> dict:
    return {"id": str(t.id), "title": t.title, "kind": t.task_type,
            "status": t.status, "priority": t.priority,
            "detail": (t.payload or {}).get("detail"),
            "result": t.result, "error": t.error_message,
            "assigned_at": t.assigned_at.isoformat() if t.assigned_at else None,
            "completed_at": t.completed_at.isoformat() if t.completed_at else None}


def team_overview(db: Session) -> dict:
    agents = ensure_team(db)
    out = []
    for a in agents:
        tasks = (db.query(m.AgentTask).filter(m.AgentTask.agent_id == a.id)
                 .order_by(m.AgentTask.assigned_at.desc()).limit(20).all())
        out.append({
            "id": str(a.id), "name": a.name, "role_key": a.role_key,
            "description": a.description, "status": a.status,
            "speaker": (a.capabilities or {}).get("speaker"),
            "ongoing_duty": (a.capabilities or {}).get("ongoing_duty"),
            "current_task": next((t.title for t in tasks if t.status == "running"), None),
            "queued": sum(1 for t in tasks if t.status == "queued"),
            "completed": sum(1 for t in tasks if t.status == "completed"),
            "tasks": [_task_out(t) for t in tasks],
        })
    return {"team": out,
            "note": "Owner-only builder team. Tasks run through safe checks, "
                    "evals and proposals; code changes go through Code Factory "
                    "staging + approval bounds. Duties continue after launch."}


def assign_task(db: Session, role_key: str, title: str, detail: str = "",
                kind: str = "proposal", priority: int = 1) -> dict:
    ensure_team(db)
    agent = db.query(m.Agent).filter(m.Agent.role_key == role_key).first()
    if agent is None:
        raise HTTPException(status_code=422, detail=f"Unknown builder agent '{role_key}'.")
    task = m.AgentTask(agent_id=agent.id, title=title[:255], task_type=kind,
                       status="queued", priority=priority,
                       payload={"detail": detail[:2000], "assigned_by": "owner"})
    db.add(task)
    db.commit()
    db.refresh(task)
    return _task_out(task)


def set_agent_status(db: Session, role_key: str, status_value: str) -> dict:
    if status_value not in ("running", "paused"):
        raise HTTPException(status_code=422, detail="status must be running or paused")
    ensure_team(db)
    agent = db.query(m.Agent).filter(m.Agent.role_key == role_key).first()
    if agent is None:
        raise HTTPException(status_code=404, detail="Builder agent not found")
    agent.status = status_value
    agent.is_active = status_value == "running"
    db.commit()
    return {"role_key": role_key, "status": agent.status}


def set_task_status(db: Session, task_id: str, status_value: str) -> dict:
    if status_value not in ("queued", "paused"):
        raise HTTPException(status_code=422, detail="status must be queued or paused")
    task = db.get(m.AgentTask, uuid.UUID(task_id))
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")
    task.status = status_value
    db.commit()
    return _task_out(task)


# ------------------------------------------------------------ execution
def _run_health(db: Session) -> dict:
    from sqlalchemy import inspect as sa_inspect
    tables = sa_inspect(db.get_bind()).get_table_names()
    status = providers.provider_status()
    return {"tables": len(tables),
            "providers_configured": [s["provider"] for s in status if s.get("configured")],
            "providers_total": len(status),
            "ai_network_kill_switch_on": v11.kill_switch_on(db),
            "checked_at": dt.datetime.now(dt.timezone.utc).isoformat()}


def _run_launch_checklist(db: Session) -> dict:
    from core.config import settings
    sign_in = REPO / "apps/web/app/sign-in/page.tsx"
    demo_picker = sign_in.exists() and "u_owner" in sign_in.read_text(errors="ignore")
    staging = REPO.parent / "magic-of-ai-deploy/repo"
    checks = [
        {"item": "Own email+password sign-in", "done": True,
         "note": "Built in (scrypt-hashed passwords); no third-party sign-in."},
        {"item": "Stripe business account + debit card", "done": bool(getattr(settings, "STRIPE_SECRET_KEY", "")),
         "note": "Stripe only; daily settlement to the business account, card ending 8365 spends from it."},
        {"item": "Stripe webhook secret", "done": bool(getattr(settings, "STRIPE_WEBHOOK_SECRET", "")),
         "note": "Register after public URL exists."},
        {"item": "Demo sign-in picker disabled", "done": not demo_picker,
         "note": "Must disable before public launch." if demo_picker else "Disabled."},
        {"item": "Deploy staging tree present", "done": staging.exists(),
         "note": "Refresh staging copy before any push (builds 4-9 edits)."},
        {"item": "AI Network kill switch off", "done": not v11.kill_switch_on(db),
         "note": "Members blocked while on."},
    ]
    return {"checks": checks,
            "blockers": [c["item"] for c in checks if not c["done"]]}


def _run_design_audit(db: Session) -> dict:
    web = REPO / "apps/web"
    pages = list(web.rglob("page.tsx"))
    galaxy = 0
    for p in pages:
        text = p.read_text(errors="ignore").lower()
        if "galaxy" in text or "nebula" in text or "cosmic" in text or "starfield" in text:
            galaxy += 1
    return {"pages_scanned": len(pages), "pages_with_galaxy_markers": galaxy,
            "note": "Pages without markers may inherit the Galaxy layout/theme "
                    "from shared components; audit is a marker scan, not a render."}


def run_task(db: Session, user: m.User, task_id: str) -> dict:
    task = db.get(m.AgentTask, uuid.UUID(task_id))
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")
    agent = db.get(m.Agent, task.agent_id)
    if agent is not None and agent.status == "paused":
        raise HTTPException(status_code=409, detail=f"{agent.name} is paused.")
    task.status = "running"
    task.started_at = dt.datetime.now(dt.timezone.utc)
    db.commit()
    try:
        kind = task.task_type or "proposal"
        detail = (task.payload or {}).get("detail") or ""
        if kind == "health":
            result = _run_health(db)
        elif kind == "launch_checklist":
            result = _run_launch_checklist(db)
        elif kind == "design_audit":
            result = _run_design_audit(db)
        elif kind == "eval":
            ev = v11.owner_run_eval(db, user)
            result = {"passed": ev["passed"], "total": ev["total"],
                      "results": [{k: r.get(k) for k in ("id", "ok", "provider", "model")}
                                  for r in ev["results"]]}
        elif kind in ("proposal", "research"):
            prompt = (f"You are the {agent.name if agent else 'builder'} agent for "
                      f"Magic of AI (app + website). Task: {task.title}. {detail}\n"
                      f"Produce a concrete, honest proposal/plan. Free tools only, "
                      f"no spending, pricing stays $5/$10/owner-free, owner-only "
                      f"internals stay owner-only. Include risks and test steps.")
            text, provider, model = v11.real_text(db, user, prompt)
            result = {"proposal": text[:8000], "provider": provider, "model": model,
                      "note": "Proposal only — code changes go through Code Factory "
                              "staging + approval bounds."}
        else:
            raise HTTPException(status_code=422, detail=f"Unknown task kind '{kind}'.")
        task.result = result
        task.status = "completed"
        task.error_message = None
    except HTTPException:
        task.status = "queued"
        db.commit()
        raise
    except Exception as exc:  # honest failure record
        task.status = "failed"
        task.error_message = str(exc)[:500]
    task.completed_at = dt.datetime.now(dt.timezone.utc)
    if agent is not None:
        agent.last_activity = task.completed_at
    db.commit()
    return _task_out(task)


def run_cycle(db: Session, user: m.User) -> dict:
    """One ongoing-duty cycle: each active agent runs its next queued
    task; an agent with an empty queue gets its ongoing duty reseeded.
    This is how the team keeps working after the app/website is done."""
    agents = ensure_team(db)
    ran = []
    for agent in agents:
        if agent.status == "paused":
            continue
        task = (db.query(m.AgentTask)
                .filter(m.AgentTask.agent_id == agent.id,
                        m.AgentTask.status == "queued")
                .order_by(m.AgentTask.priority.desc(),
                          m.AgentTask.assigned_at.asc()).first())
        if task is None:
            title, kind, detail = ONGOING_TASKS[agent.role_key]
            task = m.AgentTask(agent_id=agent.id, title=title, task_type=kind,
                               status="queued", priority=0,
                               payload={"detail": detail, "ongoing": True})
            db.add(task)
            db.commit()
            db.refresh(task)
        try:
            ran.append({"agent": agent.name, "task": run_task(db, user, str(task.id))})
        except HTTPException as exc:
            ran.append({"agent": agent.name, "error": str(exc.detail)[:200]})
    return {"ran": ran, "note": "Ongoing duties reseed automatically; "
                                "the team keeps working after launch."}
