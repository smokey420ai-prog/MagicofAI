"""Owner Control Center — every route requires the owner role.

Covers: overview, revenue, withdrawals, analytics, users, moderation,
agents, tasks, approvals, feature flags, settings.
"""

from __future__ import annotations

import datetime as dt

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

import db_models as m

from core.deps import get_db
from core.ids import as_uuid
from core.security import require_owner
from schemas import owner as s
from schemas.user import UserAdminUpdate, UserOut

router = APIRouter(prefix="/owner", tags=["owner"])


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _uuid_or_404(raw: str):
    try:
        return as_uuid(raw)
    except ValueError:
        raise HTTPException(status_code=404, detail="Not found")


# ---------------------------------------------------------------- overview ---
@router.get("/overview", response_model=s.OverviewOut)
def overview(db: Session = Depends(get_db), _owner: m.User = Depends(require_owner)):
    total_revenue = db.query(func.coalesce(func.sum(m.LedgerEntry.amount_cents), 0)).scalar() or 0
    pending_withdrawals = (
        db.query(func.coalesce(func.sum(m.Withdrawal.amount_cents), 0))
        .filter(m.Withdrawal.status.in_(("pending", "approved", "processing")))
        .scalar()
        or 0
    )
    return s.OverviewOut(
        total_users=db.query(func.count(m.User.id)).scalar() or 0,
        active_subscriptions=db.query(func.count(m.Subscription.id))
        .filter(m.Subscription.status.in_(("trialing", "active")))
        .scalar()
        or 0,
        total_revenue_cents=int(total_revenue),
        pending_approvals=db.query(func.count(m.ApprovalItem.id))
        .filter(m.ApprovalItem.status == "pending")
        .scalar()
        or 0,
        pending_moderation=db.query(func.count(m.ModerationReport.id))
        .filter(m.ModerationReport.status.in_(("open", "pending")))
        .scalar()
        or 0,
        pending_withdrawals_cents=int(pending_withdrawals),
        studio_jobs_running=db.query(func.count(m.StudioJob.id))
        .filter(m.StudioJob.status.in_(("queued", "running")))
        .scalar()
        or 0,
    )


# ---------------------------------------------------------------- revenue ---
@router.get("/revenue", response_model=s.RevenueListOut)
def revenue(
    kind: str | None = None,
    limit: int = Query(default=50, le=500),
    offset: int = 0,
    db: Session = Depends(get_db),
    _owner: m.User = Depends(require_owner),
):
    query = db.query(m.LedgerEntry)
    if kind:
        query = query.filter(m.LedgerEntry.kind == kind)
    total = int(db.query(func.coalesce(func.sum(m.LedgerEntry.amount_cents), 0)).scalar() or 0)
    items = query.order_by(m.LedgerEntry.created_at.desc()).offset(offset).limit(limit).all()
    return s.RevenueListOut(
        items=[s.RevenueEntryOut.model_validate(r) for r in items], total_cents=total
    )


# ------------------------------------------------------------- withdrawals ---
@router.get("/withdrawals", response_model=list[s.WithdrawalOut])
def list_withdrawals(
    status_: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    _owner: m.User = Depends(require_owner),
):
    query = db.query(m.Withdrawal)
    if status_:
        query = query.filter(m.Withdrawal.status == status_)
    rows = query.order_by(m.Withdrawal.requested_at.desc()).all()
    return [s.WithdrawalOut.model_validate(w) for w in rows]


@router.post("/withdrawals", response_model=s.WithdrawalOut)
def create_withdrawal(
    payload: s.WithdrawalCreate,
    owner: m.User = Depends(require_owner),
    db: Session = Depends(get_db),
):
    if payload.destination_type not in ("stripe_business", "debit_card"):
        raise HTTPException(status_code=422, detail="destination_type must be stripe_business|debit_card (Stripe only)")
    if payload.amount_cents <= 0:
        raise HTTPException(status_code=422, detail="amount_cents must be positive")
    w = m.Withdrawal(
        owner_id=owner.id,
        amount_cents=payload.amount_cents,
        destination=payload.destination,
        status="pending",
    )
    db.add(w)
    db.add(
        m.AuditLog(
            user_id=owner.id,
            action="withdrawal.requested",
            resource_type="withdrawal",
            details={"amount_cents": payload.amount_cents, "destination_type": payload.destination_type},
            status="success",
        )
    )
    db.commit()
    db.refresh(w)
    return s.WithdrawalOut.model_validate(w)


@router.patch("/withdrawals/{withdrawal_id}", response_model=s.WithdrawalOut)
def update_withdrawal(
    withdrawal_id: str,
    payload: s.WithdrawalUpdate,
    owner: m.User = Depends(require_owner),
    db: Session = Depends(get_db),
):
    w = db.get(m.Withdrawal, _uuid_or_404(withdrawal_id))
    if not w:
        raise HTTPException(status_code=404, detail="Withdrawal not found")
    if payload.status not in ("pending", "approved", "processing", "completed", "rejected"):
        raise HTTPException(status_code=422, detail="invalid status")
    if payload.status in ("approved", "processing", "completed"):
        from core.passkey import require_passkey
        require_passkey(db, owner, payload.passkey)
    w.status = payload.status
    if payload.transaction_id is not None:
        w.transaction_id = payload.transaction_id
    if payload.status in ("completed", "rejected"):
        w.processed_at = _utcnow()
    db.add(
        m.AuditLog(
            user_id=owner.id,
            action=f"withdrawal.{payload.status}",
            resource_type="withdrawal",
            resource_id=str(w.id),
            status="success",
        )
    )
    db.commit()
    db.refresh(w)
    return s.WithdrawalOut.model_validate(w)


# --------------------------------------------------------------- analytics ---
@router.get("/analytics", response_model=s.AnalyticsOut)
def analytics(db: Session = Depends(get_db), _owner: m.User = Depends(require_owner)):
    def per_day(model, date_col, days: int = 14):
        since = _utcnow() - dt.timedelta(days=days)
        rows = (
            db.query(func.date(date_col).label("d"), func.count(model.id))
            .filter(date_col >= since)
            .group_by("d")
            .order_by("d")
            .all()
        )
        return [{"date": str(d), "count": c} for d, c in rows]

    revenue_rows = (
        db.query(func.date(m.LedgerEntry.created_at).label("d"), func.sum(m.LedgerEntry.amount_cents))
        .filter(m.LedgerEntry.created_at >= _utcnow() - dt.timedelta(days=14))
        .group_by("d")
        .order_by("d")
        .all()
    )
    return s.AnalyticsOut(
        signups_per_day=per_day(m.User, m.User.created_at),
        revenue_per_day=[{"date": str(d), "cents": int(c or 0)} for d, c in revenue_rows],
        posts_per_day=per_day(m.Post, m.Post.created_at),
        totals={
            "users": db.query(func.count(m.User.id)).scalar() or 0,
            "posts": db.query(func.count(m.Post.id)).scalar() or 0,
            "revenue_cents": int(
                db.query(func.coalesce(func.sum(m.LedgerEntry.amount_cents), 0)).scalar() or 0
            ),
        },
    )


# ------------------------------------------------------------------- users ---
@router.get("/users", response_model=list[UserOut])
def owner_list_users(
    role: str | None = None,
    limit: int = Query(default=50, le=500),
    offset: int = 0,
    db: Session = Depends(get_db),
    _owner: m.User = Depends(require_owner),
):
    query = db.query(m.User)
    if role:
        query = query.filter(m.User.role == role)
    return [UserOut.model_validate(u) for u in query.order_by(m.User.created_at.desc()).offset(offset).limit(limit).all()]


@router.patch("/users/{user_id}", response_model=UserOut)
def owner_update_user(
    user_id: str,
    payload: UserAdminUpdate,
    owner: m.User = Depends(require_owner),
    db: Session = Depends(get_db),
):
    target = db.get(m.User, _uuid_or_404(user_id))
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    if payload.role:
        if payload.role not in ("owner", "user"):
            raise HTTPException(status_code=422, detail="role must be owner|user")
        if target.id == owner.id and payload.role != "owner":
            raise HTTPException(status_code=400, detail="Cannot demote yourself")
        target.role = payload.role
    if payload.is_active is not None:
        if target.id == owner.id and not payload.is_active:
            raise HTTPException(status_code=400, detail="Cannot deactivate yourself")
        target.is_active = payload.is_active
    if payload.name is not None:
        target.name = payload.name
    db.commit()
    db.refresh(target)
    return UserOut.model_validate(target)


# -------------------------------------------------------------- moderation ---
@router.get("/moderation", response_model=list[s.ModerationOut])
def list_moderation(
    status_: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    _owner: m.User = Depends(require_owner),
):
    query = db.query(m.ModerationReport)
    if status_:
        query = query.filter(m.ModerationReport.status == status_)
    return [s.ModerationOut.model_validate(x) for x in query.order_by(m.ModerationReport.created_at.desc()).all()]


@router.patch("/moderation/{item_id}", response_model=s.ModerationOut)
def decide_moderation(
    item_id: str,
    payload: s.ModerationUpdate,
    owner: m.User = Depends(require_owner),
    db: Session = Depends(get_db),
):
    item = db.get(m.ModerationReport, _uuid_or_404(item_id))
    if not item:
        raise HTTPException(status_code=404, detail="Moderation item not found")
    if payload.status not in ("open", "resolved", "dismissed"):
        raise HTTPException(status_code=422, detail="invalid status")
    item.status = payload.status
    if payload.status in ("resolved", "dismissed"):
        item.resolved_at = _utcnow()
    if payload.action == "remove":
        try:
            target_uuid = as_uuid(item.target_id)
        except ValueError:
            target_uuid = None
        if item.target_type == "post" and target_uuid:
            post = db.get(m.Post, target_uuid)
            if post:
                post.is_public = False
        elif item.target_type == "comment" and target_uuid:
            # comments have no visibility flag; delete on remove
            comment = db.get(m.Comment, target_uuid)
            if comment:
                db.delete(comment)
    db.add(
        m.AuditLog(
            user_id=owner.id,
            action=f"moderation.{payload.status}",
            resource_type="moderation_report",
            resource_id=str(item.id),
            status="success",
        )
    )
    db.commit()
    db.refresh(item)
    return s.ModerationOut.model_validate(item)


# ------------------------------------------------------------------ agents ---
@router.get("/agents", response_model=list[s.AgentOut])
def list_agents(db: Session = Depends(get_db), _owner: m.User = Depends(require_owner)):
    return [s.AgentOut.model_validate(a) for a in db.query(m.Agent).order_by(m.Agent.created_at.asc()).all()]


@router.post("/agents", response_model=s.AgentOut)
def create_agent(payload: s.AgentCreate, db: Session = Depends(get_db), _owner: m.User = Depends(require_owner)):
    if db.query(m.Agent).filter(m.Agent.role_key == payload.role_key).first():
        raise HTTPException(status_code=409, detail="Agent role_key already exists")
    agent = m.Agent(
        name=payload.name,
        role_key=payload.role_key,
        description=payload.description,
        capabilities=payload.capabilities,
    )
    db.add(agent)
    db.commit()
    db.refresh(agent)
    return s.AgentOut.model_validate(agent)


@router.patch("/agents/{agent_id}", response_model=s.AgentOut)
def update_agent(
    agent_id: str, payload: s.AgentUpdate, db: Session = Depends(get_db), _owner: m.User = Depends(require_owner)
):
    agent = db.get(m.Agent, _uuid_or_404(agent_id))
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
    for field in ("description", "status", "is_active", "capabilities"):
        value = getattr(payload, field)
        if value is not None:
            setattr(agent, field, value)
    db.commit()
    db.refresh(agent)
    return s.AgentOut.model_validate(agent)


# ------------------------------------------------------------------- tasks ---
@router.get("/tasks", response_model=list[s.TaskOut])
def list_tasks(
    status_: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    _owner: m.User = Depends(require_owner),
):
    query = db.query(m.AgentTask)
    if status_:
        query = query.filter(m.AgentTask.status == status_)
    return [s.TaskOut.model_validate(t) for t in query.order_by(m.AgentTask.assigned_at.desc()).limit(200).all()]


@router.post("/tasks", response_model=s.TaskOut)
def create_task(payload: s.TaskCreate, db: Session = Depends(get_db), _owner: m.User = Depends(require_owner)):
    agent = db.get(m.Agent, _uuid_or_404(payload.agent_id))
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
    task = m.AgentTask(
        agent_id=agent.id,
        title=payload.title,
        task_type=payload.task_type,
        payload=payload.payload,
        priority=payload.priority,
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return s.TaskOut.model_validate(task)


@router.patch("/tasks/{task_id}", response_model=s.TaskOut)
def update_task(
    task_id: str, payload: s.TaskUpdate, db: Session = Depends(get_db), _owner: m.User = Depends(require_owner)
):
    task = db.get(m.AgentTask, _uuid_or_404(task_id))
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if payload.status not in ("queued", "running", "awaiting_approval", "done", "failed"):
        raise HTTPException(status_code=422, detail="invalid status")
    task.status = payload.status
    if payload.result is not None:
        task.result = payload.result
    now = _utcnow()
    if payload.status == "running" and not task.started_at:
        task.started_at = now
    if payload.status in ("done", "failed"):
        task.completed_at = now
    db.commit()
    db.refresh(task)
    return s.TaskOut.model_validate(task)


# --------------------------------------------------------------- approvals ---
@router.get("/approvals", response_model=list[s.ApprovalOut])
def list_approvals(
    status_: str | None = Query(default=None, alias="status"),
    kind: str | None = Query(default=None),
    tier: str | None = Query(default=None, description="low|medium|high|blocked"),
    q: str | None = Query(default=None, description="search title/detail/kind/requester"),
    requested_by: str | None = Query(default=None),
    hard_bound: bool | None = Query(default=None),
    bulk_eligible: bool | None = Query(default=None),
    expiring_within_days: float | None = Query(default=None),
    sort: str = Query(default="newest", description="newest|oldest|expiring|risk"),
    limit: int = Query(default=200, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    _owner: m.User = Depends(require_owner),
):
    """Owner-only approval list with computed risk tier, hard-bound
    flag, bulk eligibility and expiry on every row. Filters/search
    combine; total count is in the X-Total-Count header."""
    from core import approvals as approvals_core
    result = approvals_core.list_approvals(
        db, status=status_, kind=kind, tier=tier, search=q,
        requested_by=requested_by, hard_bound=hard_bound,
        bulk_eligible=bulk_eligible,
        expiring_within_days=expiring_within_days,
        sort=sort, limit=limit, offset=offset)
    return [s.ApprovalOut(**row) for row in result["items"]]


@router.get("/approvals/summary")
def approvals_summary(db: Session = Depends(get_db),
                      _owner: m.User = Depends(require_owner)):
    """Pending counts by tier/kind, hard-bound, bulk-eligible, expiring."""
    from core import approvals as approvals_core
    return approvals_core.approval_summary(db)


@router.get("/approvals/audit")
def approvals_audit(approval_id: str | None = Query(default=None),
                    action: str | None = Query(default=None),
                    limit: int = Query(default=50, le=200),
                    offset: int = Query(default=0, ge=0),
                    db: Session = Depends(get_db),
                    _owner: m.User = Depends(require_owner)):
    """Approval audit log: created/decided/expired/pipeline/rollback."""
    from core import approvals as approvals_core
    return approvals_core.audit_log(db, approval_id=approval_id,
                                    action=action, limit=limit,
                                    offset=offset)


@router.post("/approvals/bulk")
def bulk_decide_approvals(payload: s.ApprovalBulkIn,
                          owner: m.User = Depends(require_owner),
                          db: Session = Depends(get_db)):
    """Bulk-decide selected items. Approve is low-risk-only — selected
    hard-bound/medium/high/blocked/expired items are skipped with
    reasons and stay pending. Reject discards selected pending items."""
    from core import approvals as approvals_core
    return approvals_core.bulk_decide(db, owner, payload.ids,
                                      payload.decision)


@router.post("/approvals/expire-stale")
def expire_stale_approvals(dry_run: bool = Query(default=False),
                           owner: m.User = Depends(require_owner),
                           db: Session = Depends(get_db)):
    """Expire pending items past their expiry (never executes)."""
    from core import approvals as approvals_core
    return approvals_core.expire_stale_approvals(db, owner, dry_run=dry_run)


@router.post("/approvals/{approval_id}/rollback")
def rollback_approval(approval_id: str,
                      owner: m.User = Depends(require_owner),
                      db: Session = Depends(get_db)):
    """Roll back an approved item's pipeline (upgrade backups /
    cancel queued tasks / local unpublish). Audited; money/refunds
    refuse — nothing moved through the approval board."""
    approval = db.get(m.ApprovalItem, _uuid_or_404(approval_id))
    if not approval:
        raise HTTPException(status_code=404, detail="Approval not found")
    from core import approvals as approvals_core
    return approvals_core.rollback_pipeline(db, owner, approval)


@router.post("/approvals/approve-low-risk")
def approve_low_risk_approvals(
    dry_run: bool = Query(default=False),
    owner: m.User = Depends(require_owner),
    db: Session = Depends(get_db),
):
    """Owner-authorized bulk sweep (Dec 20, 2026): approve only
    provably low-risk pending items; hard-bound items (spending,
    credentials, auth/billing/security/financial, deletion, public
    publishing, pricing, money movement) stay pending with reasons.
    ``?dry_run=true`` previews without deciding anything."""
    from core import approvals as approvals_core
    approvals_core.ensure_seed_approvals(db, owner)
    return approvals_core.approve_low_risk_pending(db, owner, dry_run=dry_run)


@router.get("/tool-wiring/audit")
def owner_tool_wiring_audit(owner: m.User = Depends(require_owner)):
    """Dec 22, 2026: every tool wired/tested audit (387 catalog,
    74 routed adapters, surface coverage). Owner-only, offline."""
    from core import tool_wiring
    return tool_wiring.audit()


@router.post("/evolution/run")
def owner_evolution_run(dry_run: bool = Query(default=False),
                        owner: m.User = Depends(require_owner),
                        db: Session = Depends(get_db)):
    """Dec 21, 2026: audit connectivity, approve low-risk, evolve."""
    from core import owner_evolution
    return owner_evolution.run_owner_evolution(db, owner, dry_run=dry_run)


@router.get("/evolution/audit")
def owner_evolution_audit(owner: m.User = Depends(require_owner),
                          db: Session = Depends(get_db)):
    from core import owner_evolution
    return owner_evolution.connectivity_audit(db, owner)


@router.patch("/approvals/{approval_id}", response_model=s.ApprovalOut)
def decide_approval(
    approval_id: str,
    payload: s.ApprovalUpdate,
    owner: m.User = Depends(require_owner),
    db: Session = Depends(get_db),
):
    approval = db.get(m.ApprovalItem, _uuid_or_404(approval_id))
    if not approval:
        raise HTTPException(status_code=404, detail="Approval not found")
    if payload.status not in ("approved", "rejected"):
        raise HTTPException(status_code=422, detail="invalid status")
    # Approving EXECUTES the item (upgrade apply, promo publish, code
    # staging, workforce task, idea build queue); rejecting discards.
    # Already-decided items 409 and never re-execute.
    from core import approvals as approvals_core
    result = approvals_core.decide_approval(db, owner, approval, payload.status)
    out = s.ApprovalOut(**approvals_core.enrich(db, result["item"]))
    out.execution = result["execution"]
    return out


# ------------------------------------------------------------------- flags ---
@router.get("/flags", response_model=list[s.FlagOut])
def list_flags(db: Session = Depends(get_db), _owner: m.User = Depends(require_owner)):
    return [s.FlagOut.model_validate(f) for f in db.query(m.FeatureFlag).order_by(m.FeatureFlag.key.asc()).all()]


@router.patch("/flags/{key}", response_model=s.FlagOut)
def toggle_flag(key: str, payload: s.FlagUpdate, db: Session = Depends(get_db), owner: m.User = Depends(require_owner)):
    flag = db.query(m.FeatureFlag).filter(m.FeatureFlag.key == key).first()
    if not flag:
        raise HTTPException(status_code=404, detail="Flag not found")
    flag.enabled = payload.enabled
    db.add(m.AuditLog(user_id=owner.id, action=f"flag.{'enabled' if payload.enabled else 'disabled'}",
                      resource_type="feature_flag", resource_id=key, status="success"))
    db.commit()
    db.refresh(flag)
    return s.FlagOut.model_validate(flag)


# ---------------------------------------------------------------- settings ---
@router.get("/settings", response_model=list[s.SettingOut])
def list_settings(db: Session = Depends(get_db), _owner: m.User = Depends(require_owner)):
    return [s.SettingOut.model_validate(x) for x in db.query(m.SystemSetting).order_by(m.SystemSetting.key.asc()).all()]


@router.put("/settings/{key}", response_model=s.SettingOut)
def upsert_setting(
    key: str, payload: s.SettingsUpdate, db: Session = Depends(get_db), owner: m.User = Depends(require_owner)
):
    setting = db.query(m.SystemSetting).filter(m.SystemSetting.key == key).first()
    if setting is None:
        setting = m.SystemSetting(key=key, value=payload.value, description=payload.description)
        db.add(setting)
    else:
        setting.value = payload.value
        if payload.description is not None:
            setting.description = payload.description
    # Audit the write (key only — never the value, it may be sensitive).
    db.add(m.AuditLog(user_id=owner.id, action="settings.updated",
                      resource_type="system_setting", resource_id=key, status="success"))
    db.commit()
    db.refresh(setting)
    return s.SettingOut.model_validate(setting)
