"""R&D router — agent self-improvement + owner control panel (owner only).

Every route requires the owner role (server-side, ``require_owner``).
The R&D agents research free sources, draft upgrade proposals, and stage
them here; nothing ships automatically — a proposal goes live only after
explicit owner approval, EXCEPT inside the owner's pre-approval window
(Dec 7, 2026 – Mar 7, 2027), where proposals that pass all tests and
touch no hard-bound area are auto-applied and recorded in the change log
(see ``core/upgrade_proposals.py`` for the policy).

Sections: research and proposals carry a section tag (general, video,
music, voice, cartoon, audio, image, code, story, character, ...) so
each section's agents improve their own section.
"""

from __future__ import annotations

import datetime as dt
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import func, text
from sqlalchemy.orm import Session

import db_models as m

from core import evolution, providers, rd_agents, upgrade_proposals as up
from core.config import settings
from core.deps import get_db
from core.ids import as_uuid
from core.security import require_owner
from schemas import rd as s

router = APIRouter(prefix="/rd", tags=["rd"])

_REPO_ROOT = Path(__file__).resolve().parents[3]  # apps/api/routers/rd.py -> repo root
_DB_DIR = _REPO_ROOT / "packages" / "db"
_WEB_DIR = _REPO_ROOT / "apps" / "web"


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _uuid_or_404(raw: str):
    try:
        return as_uuid(raw)
    except ValueError:
        raise HTTPException(status_code=404, detail="Not found")


def _proposal_or_404(db: Session, proposal_id: str) -> m.UpgradeProposal:
    proposal = db.get(m.UpgradeProposal, _uuid_or_404(proposal_id))
    if not proposal:
        raise HTTPException(status_code=404, detail="Proposal not found")
    return proposal


def _section_or_422(section: str | None) -> str:
    try:
        return rd_agents.validate_section(section)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


class DecisionIn(BaseModel):
    decision: str  # approved | rejected


# ------------------------------------------------------------------ status ---
@router.get("/status", response_model=s.RdStatusOut)
def rd_status(db: Session = Depends(get_db), _owner: m.User = Depends(require_owner)):
    latest = db.query(func.max(m.AppliedUpgrade.version)).scalar()
    return s.RdStatusOut(
        research_mode=rd_agents.research_mode(),
        tavily_configured=rd_agents.tavily_configured(),
        tavily_free_credits_per_month=rd_agents.TAVILY_FREE_CREDITS_PER_MONTH,
        queued_topics=db.query(func.count(m.ResearchTopic.id))
        .filter(m.ResearchTopic.status == "queued").scalar() or 0,
        proposed=db.query(func.count(m.UpgradeProposal.id))
        .filter(m.UpgradeProposal.status == "proposed").scalar() or 0,
        approved=db.query(func.count(m.UpgradeProposal.id))
        .filter(m.UpgradeProposal.status == "approved").scalar() or 0,
        applied=db.query(func.count(m.UpgradeProposal.id))
        .filter(m.UpgradeProposal.status == "applied").scalar() or 0,
        latest_version=int(latest) if latest is not None else None,
        sections=list(rd_agents.RD_SECTIONS),
    )


# -------------------------------------------------------------- pre-approval -
@router.get("/preapproval", response_model=s.PreapprovalStatusOut)
def get_preapproval(db: Session = Depends(get_db), _owner: m.User = Depends(require_owner)):
    """Pre-approval window status (active until Mar 7, 2027 / expired / revoked)."""
    return s.PreapprovalStatusOut(**up.preapproval_status(db))


@router.post("/preapproval/revoke", response_model=s.PreapprovalStatusOut)
def revoke_preapproval(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """Owner revokes the pre-approval window immediately — the per-item
    approval gate is back on from this moment."""
    return s.PreapprovalStatusOut(**up.revoke_preapproval(db, owner))


@router.post("/preapproval/renew", response_model=s.PreapprovalStatusOut)
def renew_preapproval(payload: s.PreapprovalRenewIn, owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """Owner renews the window to a new end date (YYYY-MM-DD, future; or
    omit for +3 months). The renewal is recorded in the change log."""
    try:
        return s.PreapprovalStatusOut(**up.renew_preapproval(db, owner, payload.end_date))
    except up.ProposalError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@router.get("/changelog", response_model=list[s.ChangeLogEntryOut])
def change_log(
    limit: int = Query(default=50, le=200),
    db: Session = Depends(get_db),
    _owner: m.User = Depends(require_owner),
):
    """The change log: every applied/rolled-back/failed upgrade (research,
    diff, test results, auto-applied or manual) plus pre-approval
    revoke/renew events. Newest first."""
    return [s.ChangeLogEntryOut(**e) for e in up.changelog(db, limit=limit)]


# ------------------------------------------------------------------ topics ---
@router.post("/topics", response_model=s.TopicOut, status_code=201)
def create_topic(payload: s.TopicIn, owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    section = _section_or_422(payload.section)
    topic = rd_agents.submit_topic(db, owner, payload.title, payload.detail, payload.source_url, section)
    return s.TopicOut.model_validate(topic)


@router.get("/topics", response_model=list[s.TopicOut])
def list_topics(
    status_: str | None = Query(default=None, alias="status"),
    section: str | None = None,
    limit: int = Query(default=50, le=200),
    db: Session = Depends(get_db),
    _owner: m.User = Depends(require_owner),
):
    query = db.query(m.ResearchTopic)
    if status_:
        query = query.filter(m.ResearchTopic.status == status_)
    if section:
        query = query.filter(m.ResearchTopic.section == _section_or_422(section))
    return [s.TopicOut.model_validate(t) for t in query.order_by(m.ResearchTopic.created_at.desc()).limit(limit).all()]


# ------------------------------------------------------------------ research -
@router.post("/research/run", response_model=s.ResearchRunOut)
def run_research(payload: s.ResearchRunIn, owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """Run the R&D loop on demand. Synchronous: research + drafting + the
    test-gate for each proposal can take a minute or two. Inside the
    pre-approval window, passing proposals are auto-applied by the loop."""
    section = _section_or_422(payload.section) if payload.section else None
    try:
        result = rd_agents.run_research(db, owner, topic_id=payload.topic_id,
                                        topic_text=payload.topic_text, section=section,
                                        trigger="manual")
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    run = db.get(m.ResearchRun, as_uuid(result["id"]))
    return s.ResearchRunOut.model_validate(run)


@router.get("/research/runs", response_model=list[s.ResearchRunOut])
def list_research_runs(
    limit: int = Query(default=20, le=100),
    db: Session = Depends(get_db),
    _owner: m.User = Depends(require_owner),
):
    return [s.ResearchRunOut.model_validate(r) for r in db.query(m.ResearchRun)
            .order_by(m.ResearchRun.created_at.desc()).limit(limit).all()]


@router.get("/research/runs/{run_id}", response_model=s.ResearchRunOut)
def get_research_run(run_id: str, db: Session = Depends(get_db), _owner: m.User = Depends(require_owner)):
    run = db.get(m.ResearchRun, _uuid_or_404(run_id))
    if not run:
        raise HTTPException(status_code=404, detail="Research run not found")
    return s.ResearchRunOut.model_validate(run)


# ---------------------------------------------------------------- proposals --
@router.post("/proposals", response_model=s.ProposalOut, status_code=201)
def create_proposal(payload: s.ProposalIn, owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """Manually stage a proposal (owner-drafted). Runs the test-gate first;
    a proposal that violates the denylist is rejected with 422. Manual
    creation never auto-applies — only the R&D loop does, in-window."""
    section = _section_or_422(payload.section)
    try:
        proposal = up.create_proposal(
            db, owner,
            title=payload.title,
            summary=payload.summary,
            category=payload.category,
            section=section,
            sources=payload.sources,
            files=[f.model_dump() for f in payload.files],
            research_run_id=as_uuid(payload.research_run_id) if payload.research_run_id else None,
        )
    except up.ProposalError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    if payload.scores:
        evolution.set_scores(db, proposal, payload.scores)
    return s.ProposalOut(**up.proposal_out(proposal))


@router.get("/proposals", response_model=list[s.ProposalOut])
def list_proposals(
    status_: str | None = Query(default=None, alias="status"),
    section: str | None = None,
    limit: int = Query(default=50, le=200),
    db: Session = Depends(get_db),
    _owner: m.User = Depends(require_owner),
):
    query = db.query(m.UpgradeProposal)
    if status_:
        query = query.filter(m.UpgradeProposal.status == status_)
    if section:
        query = query.filter(m.UpgradeProposal.section == _section_or_422(section))
    return [s.ProposalOut(**up.proposal_out(p)) for p in query.order_by(m.UpgradeProposal.created_at.desc()).limit(limit).all()]


@router.get("/proposals/{proposal_id}", response_model=s.ProposalOut)
def get_proposal(proposal_id: str, db: Session = Depends(get_db), _owner: m.User = Depends(require_owner)):
    return s.ProposalOut(**up.proposal_out(_proposal_or_404(db, proposal_id)))


class ScoreIn(BaseModel):
    # Either explicit 1-5 scores per axis, or empty to score from evidence.
    scores: dict | None = None


@router.post("/proposals/{proposal_id}/score", response_model=s.ProposalOut)
def score_proposal_endpoint(proposal_id: str, payload: ScoreIn, owner: m.User = Depends(require_owner),
                            db: Session = Depends(get_db)):
    """Evolution scoring (GOD §8): 1-5 on 8 axes with explained reasons.
    A regression-risk score >= 4 (or security <= 2) blocks auto-apply
    inside the pre-approval window — one queue, scored, not two queues."""
    proposal = _proposal_or_404(db, proposal_id)
    if payload.scores:
        evolution.set_scores(db, proposal, payload.scores)
    else:
        proposal.scores = evolution.score_from_evidence(proposal)
        db.commit()
        db.refresh(proposal)
    return s.ProposalOut(**up.proposal_out(proposal))


@router.post("/proposals/{proposal_id}/approve", response_model=s.ProposalOut)
def approve_proposal(proposal_id: str, owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """Approve a proposal. Approval alone changes NOTHING in production —
    apply is a separate explicit step."""
    proposal = _proposal_or_404(db, proposal_id)
    try:
        proposal = up.decide_proposal(db, owner, proposal, "approved")
    except up.ProposalError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    return s.ProposalOut(**up.proposal_out(proposal))


@router.post("/proposals/{proposal_id}/reject", response_model=s.ProposalOut)
def reject_proposal(proposal_id: str, owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    proposal = _proposal_or_404(db, proposal_id)
    try:
        proposal = up.decide_proposal(db, owner, proposal, "rejected")
    except up.ProposalError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    return s.ProposalOut(**up.proposal_out(proposal))


@router.post("/proposals/{proposal_id}/apply")
def apply_proposal(proposal_id: str, owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """Apply an APPROVED proposal: back up originals, write files, re-run
    the smoke gate, auto-restore on failure. Returns the new version."""
    proposal = _proposal_or_404(db, proposal_id)
    try:
        result = up.apply_proposal(db, owner, proposal)
    except up.ProposalError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    db.refresh(proposal)
    return {"proposal": s.ProposalOut(**up.proposal_out(proposal)), "applied": result}


@router.post("/proposals/{proposal_id}/rollback")
def rollback_proposal(proposal_id: str, owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """Roll back an applied proposal (restores the backups of its version)."""
    proposal = _proposal_or_404(db, proposal_id)
    if proposal.version is None:
        raise HTTPException(status_code=422, detail="Proposal was never applied; nothing to roll back")
    try:
        result = up.rollback_version(db, owner, proposal.version)
    except up.ProposalError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    db.refresh(proposal)
    return {"proposal": s.ProposalOut(**up.proposal_out(proposal)), "rolled_back": result}


# ---------------------------------------------------------------- versions ---
@router.get("/versions", response_model=list[s.AppliedVersionOut])
def list_versions(
    limit: int = Query(default=20, le=100),
    db: Session = Depends(get_db),
    _owner: m.User = Depends(require_owner),
):
    return [s.AppliedVersionOut.model_validate(v) for v in db.query(m.AppliedUpgrade)
            .order_by(m.AppliedUpgrade.version.desc()).limit(limit).all()]


@router.post("/versions/{version}/rollback")
def rollback_version_endpoint(version: int, owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    try:
        result = up.rollback_version(db, owner, version)
    except up.ProposalError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    return {"rolled_back": result}


# ------------------------------------------------------------- approval queue -
@router.get("/approvals", response_model=list[s.ApprovalQueueItemOut])
def approval_queue(
    limit: int = Query(default=50, le=200),
    db: Session = Depends(get_db),
    _owner: m.User = Depends(require_owner),
):
    """The approval queue: every pending R&D proposal (with its research,
    diff and test results) plus every other pending approval item
    (promo publishing, money movements, ...) from the shared
    ``approval_items`` table. Inside the pre-approval window, applied
    upgrades move to the change log (GET /rd/changelog) instead."""
    items: list[s.ApprovalQueueItemOut] = []
    proposals = (
        db.query(m.UpgradeProposal)
        .filter(m.UpgradeProposal.status.in_(("proposed", "approved")))
        .order_by(m.UpgradeProposal.created_at.desc())
        .limit(limit)
        .all()
    )
    for p in proposals:
        risk = up.proposal_risk(p)
        items.append(s.ApprovalQueueItemOut(
            id=str(p.id), kind="upgrade_proposal", title=p.title, detail=p.summary,
            risk=risk["risk_tier"], status=p.status, created_at=p.created_at,
            risk_tier=risk["risk_tier"], hard_bound=risk["hard_bound"],
            bulk_eligible=risk["bulk_eligible"],
            proposal=s.ProposalOut(**up.proposal_out(p)),
            payload={"proposal_id": str(p.id), "section": getattr(p, "section", "general")},
        ))
    others = (
        db.query(m.ApprovalItem)
        .filter(m.ApprovalItem.status == "pending", m.ApprovalItem.kind != "upgrade_proposal")
        .order_by(m.ApprovalItem.created_at.desc())
        .limit(limit)
        .all()
    )
    from core import approvals as approvals_core
    for a in others:
        enriched = approvals_core.enrich(db, a)
        items.append(s.ApprovalQueueItemOut(
            id=str(a.id), kind=a.kind, title=a.title, detail=a.detail,
            risk=a.risk, status=a.status, created_at=a.created_at,
            proposal=None, payload=a.payload or {},
            risk_tier=enriched["risk_tier"],
            hard_bound=enriched["hard_bound"],
            bulk_eligible=enriched["bulk_eligible"],
            expires_at=enriched["expires_at"],
            expired=enriched["expired"],
            days_left=enriched["days_left"],
            requested_by=a.requested_by,
        ))
    items.sort(key=lambda i: i.created_at or dt.datetime.min.replace(tzinfo=dt.timezone.utc), reverse=True)
    return items[:limit]


@router.post("/approvals/approve-low-risk")
def approve_low_risk_research(owner: m.User = Depends(require_owner),
                              db: Session = Depends(get_db)):
    """Approve everything low-risk on the Research & Upgrades page.

    Owner direction Dec 22, 2026, within hard bounds: every proposed
    upgrade proposal classified low (gate passed, no hard bound) is
    approved — approval only, apply stays the separate explicit step
    on the page — then the shared low-risk sweep approves any other
    provably low-risk pending approval items. Hard-bound / medium /
    gate-failed items stay pending with reasons; nothing spends,
    publishes, deletes, or touches credentials/auth/billing/pricing.
    """
    approved, still_pending = [], []
    proposals = (db.query(m.UpgradeProposal)
                 .filter(m.UpgradeProposal.status == "proposed")
                 .order_by(m.UpgradeProposal.created_at.asc()).all())
    for proposal in proposals:
        risk = up.proposal_risk(proposal)
        entry = {"proposal_id": str(proposal.id), "title": proposal.title,
                 "risk_tier": risk["risk_tier"], "hard_bound": risk["hard_bound"]}
        if not risk["bulk_eligible"]:
            still_pending.append({**entry, "reasons": risk["risk_reasons"]})
            continue
        try:
            up.decide_proposal(db, owner, proposal, "approved")
            approved.append({**entry, "note": "approved; apply is the separate step"})
        except up.ProposalError as exc:
            db.rollback()
            still_pending.append({**entry, "reasons": [str(exc)]})
    from core import approvals as approvals_core
    sweep = approvals_core.approve_low_risk_pending(db, owner)
    return {"approved_proposals": approved,
            "still_pending_proposals": still_pending,
            "approved_items": sweep["approved"],
            "still_pending_items": sweep["still_pending"],
            "expired": sweep["expired"],
            "note": ("Only provably low-risk items were approved; "
                     "hard-bound items stay pending for explicit "
                     "per-item owner approval. Proposal apply remains "
                     "a separate explicit step.")}


@router.post("/approvals/{approval_id}/decide", response_model=s.ApprovalQueueItemOut)
def decide_approval_queue(
    approval_id: str, payload: DecisionIn, owner: m.User = Depends(require_owner), db: Session = Depends(get_db)
):
    """Approve/reject one queue item. For upgrade proposals this is the
    explicit per-item approval (which the pre-approval window never
    replaces for hard-bound areas); for other items it decides the shared
    approval_items row. Approval alone never applies anything."""
    if payload.decision not in ("approved", "rejected"):
        raise HTTPException(status_code=422, detail="decision must be approved|rejected")
    try:
        pid = as_uuid(approval_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Approval not found")
    proposal = db.get(m.UpgradeProposal, pid)
    if proposal is not None:
        try:
            proposal = up.decide_proposal(db, owner, proposal, payload.decision)
        except up.ProposalError as exc:
            raise HTTPException(status_code=422, detail=str(exc))
        return s.ApprovalQueueItemOut(
            id=str(proposal.id), kind="upgrade_proposal", title=proposal.title,
            detail=proposal.summary, risk="medium", status=proposal.status,
            created_at=proposal.created_at, proposal=s.ProposalOut(**up.proposal_out(proposal)),
            payload={"proposal_id": str(proposal.id)},
        )
    item = db.get(m.ApprovalItem, pid)
    if item is None:
        raise HTTPException(status_code=404, detail="Approval not found")
    if item.status != "pending":
        raise HTTPException(status_code=422, detail=f"approval item is {item.status}")
    # Same execution dispatch as PATCH /owner/approvals (promo publish,
    # workforce task, idea build queue, ...); reject discards.
    from core import approvals as approvals_core
    result = approvals_core.decide_approval(db, owner, item, payload.decision)
    item = result["item"]
    return s.ApprovalQueueItemOut(
        id=str(item.id), kind=item.kind, title=item.title, detail=item.detail,
        risk=item.risk, status=item.status, created_at=item.created_at,
        proposal=None, payload=item.payload or {},
    )


# ------------------------------------------------------------- system status -
def _migration_head() -> str | None:
    """Head revision from the migration files on disk (the revision no
    other file lists as its down_revision)."""
    versions_dir = _DB_DIR / "alembic" / "versions"
    revisions: dict[str, str | None] = {}
    if not versions_dir.is_dir():
        return None
    for f in versions_dir.glob("*.py"):
        text_content = f.read_text(encoding="utf-8", errors="replace")
        rev = re.search(r"^revision: str = [\"']([^\"']+)[\"']", text_content, re.M)
        down = re.search(r"^down_revision: str \| None = [\"']([^\"']+)[\"']", text_content, re.M)
        if rev:
            revisions[rev.group(1)] = down.group(1) if down else None
    downs = {d for d in revisions.values() if d}
    heads = [r for r in revisions if r not in downs]
    return sorted(heads)[-1] if heads else None


def _app_version() -> str:
    try:
        data = json.loads((_WEB_DIR / "package.json").read_text(encoding="utf-8"))
        return str(data.get("version", "0.1.0"))
    except (OSError, ValueError):
        return "0.1.0"


@router.get("/system-status", response_model=s.SystemStatusOut)
def system_status(db: Session = Depends(get_db), _owner: m.User = Depends(require_owner)):
    """Control-panel system status: providers configured, migration
    version (head vs applied), job/eval health, app version, pre-approval."""
    try:
        applied = db.execute(text("SELECT version_num FROM alembic_version")).scalar()
    except Exception:  # noqa: BLE001 - table may not exist on create_all DBs
        db.rollback()
        applied = None
    head = _migration_head()
    latest_eval = db.query(m.EvalRun).order_by(m.EvalRun.started_at.desc()).first()
    latest_upgrade = db.query(func.max(m.AppliedUpgrade.version)).scalar()
    provider_list = providers.provider_status()
    return s.SystemStatusOut(
        app_version=_app_version(),
        api_env=settings.ENV,
        research_mode=rd_agents.research_mode(),
        tavily_configured=rd_agents.tavily_configured(),
        migration_head=head,
        migration_applied=str(applied) if applied else None,
        migration_current=(head is not None and applied is not None and str(applied) == head),
        providers=provider_list,
        providers_configured=sum(1 for p in provider_list if p.get("configured")),
        studio_jobs_running=db.query(func.count(m.StudioJob.id))
        .filter(m.StudioJob.status.in_(("queued", "running"))).scalar() or 0,
        latest_eval_run=(
            {"id": str(latest_eval.id), "status": latest_eval.status,
             "passed": latest_eval.passed, "failed": latest_eval.failed,
             "regressions": latest_eval.regressions,
             "started_at": latest_eval.started_at.isoformat() if latest_eval.started_at else None}
            if latest_eval else None
        ),
        latest_upgrade_version=int(latest_upgrade) if latest_upgrade is not None else None,
        preapproval=s.PreapprovalStatusOut(**up.preapproval_status(db)),
    )


def _run_alembic(args: list[str], timeout_s: int = 300) -> dict:
    env = dict(os.environ)
    env["DATABASE_URL"] = settings.DATABASE_URL
    proc = subprocess.run(
        [sys.executable, "-m", "alembic", *args],
        cwd=str(_DB_DIR), env=env, capture_output=True, text=True, timeout=timeout_s,
    )
    tail = "\n".join(((proc.stdout or "") + (proc.stderr or "")).strip().splitlines()[-25:])
    return {"ok": proc.returncode == 0, "output_tail": tail}


@router.post("/system/migrate", response_model=s.MigrateOut)
def run_migrations(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """Run pending DB migrations (``alembic upgrade head``). When the DB
    was created by ``create_all`` (no alembic_version row yet) the schema
    is already present, so the run stamps the head instead of re-running
    DDL. Owner-only; output is returned, never a secret."""
    try:
        has_version = db.execute(text("SELECT 1 FROM alembic_version")).first() is not None
    except Exception:  # noqa: BLE001 - table missing on create_all DBs
        db.rollback()
        has_version = False
    if has_version:
        result = _run_alembic(["upgrade", "head"])
        mode = "upgrade"
    else:
        result = _run_alembic(["stamp", "head"])
        mode = "stamp"
    db.add(m.AuditLog(
        user_id=owner.id, action="system.migrate", resource_type="database",
        status="success" if result["ok"] else "failure",
        details={"mode": mode, "ok": result["ok"]},
    ))
    db.commit()
    return s.MigrateOut(ok=bool(result["ok"]), mode=mode, output_tail=result["output_tail"])


@router.post("/system/rebuild", response_model=s.RebuildOut)
def run_rebuild(payload: s.RebuildIn, owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """Rebuild / re-verify from the owner home screen.

    - ``api``: re-run the API smoke suite against the live repo (health
      re-verification after upgrades).
    - ``web``: run ``npm run build`` in apps/web (Next.js production build).
    Both are synchronous and return the tail of the output. Owner-only.
    """
    if payload.mode not in ("api", "web"):
        raise HTTPException(status_code=422, detail="mode must be api|web")
    if payload.mode == "api":
        gate = up.run_smoke_suite_live()
        ok = bool(gate.get("ok"))
        tail = str(gate.get("output_tail", ""))
    else:
        npm = shutil.which("npm")
        if not npm:
            return s.RebuildOut(ok=False, mode="web", output_tail="npm not found on PATH")
        try:
            proc = subprocess.run(
                [npm, "run", "build"], cwd=str(_WEB_DIR),
                capture_output=True, text=True, timeout=600,
            )
            ok = proc.returncode == 0
            tail = "\n".join(((proc.stdout or "") + (proc.stderr or "")).strip().splitlines()[-25:])
        except subprocess.TimeoutExpired:
            return s.RebuildOut(ok=False, mode="web", output_tail="web build timed out after 600s")
        except OSError as exc:
            return s.RebuildOut(ok=False, mode="web", output_tail=f"web build could not run: {exc}")
    db.add(m.AuditLog(
        user_id=owner.id, action=f"system.rebuild_{payload.mode}", resource_type="system",
        status="success" if ok else "failure", details={"mode": payload.mode, "ok": ok},
    ))
    db.commit()
    return s.RebuildOut(ok=ok, mode=payload.mode, output_tail=tail)
