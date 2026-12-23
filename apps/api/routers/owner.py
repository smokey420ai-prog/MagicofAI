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
from core.owner_gateway import require_owner_assistant_scope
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
def overview(db: Session = Depends(get_db), _owner: m.User = Depends(require_owner_assistant_scope("revenue"))):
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
    _owner: m.User = Depends(require_owner_assistant_scope("revenue")),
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
    _owner: m.User = Depends(require_owner_assistant_scope("withdrawals")),
):
    query = db.query(m.Withdrawal)
    if status_:
        query = query.filter(m.Withdrawal.status == status_)
    rows = query.order_by(m.Withdrawal.requested_at.desc()).all()
    return [s.WithdrawalOut.model_validate(w) for w in rows]


@router.post("/withdrawals", response_model=s.WithdrawalOut)
def create_withdrawal(
    payload: s.WithdrawalCreate,
    owner: m.User = Depends(require_owner_assistant_scope("withdrawals")),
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
    owner: m.User = Depends(require_owner_assistant_scope("withdrawals")),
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
def analytics(db: Session = Depends(get_db), _owner: m.User = Depends(require_owner_assistant_scope("revenue"))):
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
    _owner: m.User = Depends(require_owner_assistant_scope("users")),
):
    query = db.query(m.User)
    if role:
        query = query.filter(m.User.role == role)
    return [UserOut.model_validate(u) for u in query.order_by(m.User.created_at.desc()).offset(offset).limit(limit).all()]


@router.patch("/users/{user_id}", response_model=UserOut)
def owner_update_user(
    user_id: str,
    payload: UserAdminUpdate,
    owner: m.User = Depends(require_owner_assistant_scope("users")),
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
    """Dec 22, 2026: every tool wired/tested audit (401 catalog,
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



# ---------------------------------------------------------- control panel ---
# Owner Control Panel total command center (Dec 23, 2026). ONE aggregate
# read for /owner/control-panel: money, control, systems, people. Every
# section (and risky sub-section) is wrapped so one failure degrades to
# {"status": "unavailable", "error": <type name>} instead of 500ing the
# whole panel. Honesty rules: estimates are labelled estimates, anything
# not wired is labelled not_connected, and NO secret value ever leaves
# here — provider slots are names + present/missing booleans only, and
# secret-looking settings are redacted by key name and value shape.
# This endpoint is read-only: it never moves money, toggles a flag, or
# writes a setting. Writes go through the existing owner endpoints
# (POST/PATCH /owner/withdrawals, PATCH /owner/flags/{key},
# PUT /owner/settings/{key}, PATCH /owner/users/{id}), each still
# owner-gated, and withdrawal approval still needs the owner passkey.

CONTROL_PANEL_VERSION = "owner-control-panel v1 · Dec 23, 2026"

_CP_SECRET_KEY_RE = None  # compiled lazily below (re imported on first use)
_CP_SECRET_VALUE_PREFIXES = (
    "sk_live_", "sk_test_", "rk_live_", "rk_test_", "whsec_",
    "ghp_", "github_pat_", "AKIA", "xoxb-", "xoxp-", "-----BEGIN",
)


def _cp_section(db: Session, fn):
    """Run one panel section; degrade honestly instead of raising."""
    try:
        return fn()
    except Exception as exc:  # noqa: BLE001 - panel must never 500 whole
        try:
            db.rollback()  # clear a poisoned transaction for later sections
        except Exception:
            pass
        return {"status": "unavailable", "error": type(exc).__name__}


def _cp_redact_setting(key: str, value):
    global _CP_SECRET_KEY_RE
    if _CP_SECRET_KEY_RE is None:
        import re

        _CP_SECRET_KEY_RE = re.compile(
            r"(key|secret|token|password|passkey|credential|private|auth)",
            re.IGNORECASE,
        )
    if _CP_SECRET_KEY_RE.search(key or ""):
        return "[redacted]"
    if isinstance(value, str):
        if value.startswith(_CP_SECRET_VALUE_PREFIXES):
            return "[redacted]"
        if len(value) > 2000:
            return value[:2000] + "…[truncated]"
    return value


def _cp_group_sum(db: Session, model, group_cols, sum_col):
    rows = (
        db.query(*group_cols, func.count(model.id),
                 func.coalesce(func.sum(sum_col), 0))
        .group_by(*group_cols)
        .all()
    )
    out = []
    for row in rows:
        entry = {col.key: row[i] for i, col in enumerate(group_cols)}
        entry["count"] = int(row[len(group_cols)] or 0)
        entry["total_cents"] = int(row[len(group_cols) + 1] or 0)
        out.append(entry)
    return out


def _cp_money(db: Session, owner: m.User) -> dict:
    def finance():
        from core import finance_agent

        return finance_agent.finance_summary(db, owner)

    def revenue():
        out = {
            "source": "ledger_entries (owner revenue ledger)",
            "by_kind_status": _cp_group_sum(
                db, m.LedgerEntry,
                [m.LedgerEntry.kind, m.LedgerEntry.status],
                m.LedgerEntry.amount_cents),
            "total_cents": int(db.query(
                func.coalesce(func.sum(m.LedgerEntry.amount_cents), 0)
            ).scalar() or 0),
        }
        revenue_entry = getattr(m, "RevenueEntry", None)
        if revenue_entry is not None:
            out["revenue_entries"] = {
                "source": "revenue_entries (provider-settlement reconciled)",
                "by_kind_status": _cp_group_sum(
                    db, revenue_entry,
                    [revenue_entry.kind, revenue_entry.status],
                    revenue_entry.amount_cents),
            }
        return out

    def withdrawals():
        recent = (
            db.query(m.Withdrawal)
            .order_by(m.Withdrawal.requested_at.desc())
            .limit(15)
            .all()
        )
        return {
            "by_status": _cp_group_sum(
                db, m.Withdrawal, [m.Withdrawal.status],
                m.Withdrawal.amount_cents),
            "recent": [
                {
                    "id": str(w.id),
                    "amount_cents": int(w.amount_cents),
                    "currency": w.currency,
                    "destination": w.destination,
                    "status": w.status,
                    "requested_at": w.requested_at.isoformat()
                    if w.requested_at else None,
                    "processed_at": w.processed_at.isoformat()
                    if w.processed_at else None,
                }
                for w in recent
            ],
            "note": (
                "Preparing a withdrawal only creates a pending record. "
                "Nothing moves until James approves with his passkey and "
                "the Stripe payout executes. Payouts land in the Stripe "
                "business account; the business Mastercard ending 8365 "
                "spends from that account — money cannot be paid "
                "directly to that card."
            ),
        }

    def creator_commission():
        from core import creator_commission as cc

        dash = cc.owner_dashboard(db)
        return {
            "source": "creator commission ledger (10% platform / 90% creator)",
            "totals": dash.get("totals", {}),
            "creations_total": dash.get("creations_total", 0),
            "creators_with_activity": len(dash.get("creators", [])),
            "connect": dash.get("connect"),
            "note": dash.get("note"),
        }

    def subscribers():
        from core import plans

        price_by_tier = {
            "starter": plans.STARTER_PRICE_CENTS,
            "creator": plans.CREATOR_PRICE_CENTS,
            "pro": plans.PRO_PRICE_CENTS,
            "studio": plans.STUDIO_PRICE_CENTS,
            "universe": plans.UNIVERSE_PRICE_CENTS,
            "multiverse": plans.MULTIVERSE_PRICE_CENTS,
        }
        rows = (
            db.query(m.Subscription.plan, m.Subscription.status,
                     func.count(m.Subscription.id))
            .group_by(m.Subscription.plan, m.Subscription.status)
            .all()
        )
        by_plan_status = [
            {"plan": plan, "status": status, "count": int(n or 0)}
            for plan, status, n in rows
        ]
        active_paid = {
            plan: int(n or 0)
            for plan, status, n in rows
            if status == "active" and plan in price_by_tier
        }
        mrr_by_tier = {
            tier: {"subscribers": n,
                   "price_cents": price_by_tier[tier],
                   "mrr_cents": n * price_by_tier[tier]}
            for tier, n in sorted(active_paid.items())
        }
        trial_count = sum(
            int(n or 0) for plan, status, n in rows
            if plan == "trial" or status == "trialing"
        )

        def locked():
            active_user_ids = db.query(m.Subscription.user_id).filter(
                m.Subscription.status.in_(("active", "trialing")))
            count = (
                db.query(func.count(m.User.id))
                .filter(m.User.role == "user",
                        m.User.trial_ends_at.isnot(None),
                        m.User.trial_ends_at < _utcnow(),
                        ~m.User.id.in_(active_user_ids))
                .scalar() or 0
            )
            return {
                "count": int(count),
                "label": "estimate",
                "method": ("non-owner users whose trial_ends_at has "
                           "passed with no active/trialing subscription"),
            }

        return {
            "by_plan_status": by_plan_status,
            "active_paid_by_tier": active_paid,
            "trial_count": trial_count,
            "locked": _cp_section(db, locked),
            "mrr_estimate": {
                "label": "estimate",
                "mrr_cents": sum(v["mrr_cents"] for v in mrr_by_tier.values()),
                "by_tier": mrr_by_tier,
                "note": ("Estimate only: active paid subscriptions × "
                         "list price from core.plans ($5/$10/$20/$50/"
                         "$70/$100). Trial and owner pay $0. Actual "
                         "collected revenue is in the ledger/Stripe, "
                         "not this number."),
            },
        }

    def stripe():
        from core.config import settings

        if not (settings.STRIPE_SECRET_KEY or "").strip():
            return {
                "status": "not_connected",
                "note": ("No Stripe secret key is configured in this "
                         "deployment, so no live Stripe balance can be "
                         "read. Nothing here is faked."),
            }
        from core import stripe_client

        balance = stripe_client.get_balance()

        def slim(rows):
            return [
                {"amount_cents": int(r.get("amount") or 0),
                 "currency": r.get("currency")}
                for r in (rows or [])
            ]

        out = {
            "status": "connected",
            "source": "Stripe API GET /v1/balance (live read)",
            "livemode": bool(balance.get("livemode")),
            "available": slim(balance.get("available")),
            "pending": slim(balance.get("pending")),
            "instant_available": slim(balance.get("instant_available")),
            "note": ("Available is what a standard payout can send to "
                     "the Stripe business account. Reading the balance "
                     "moves no money."),
        }
        payout = getattr(m, "Payout", None)
        if payout is not None:
            out["payout_records"] = {
                "source": "payouts table (local payout records)",
                "by_status": _cp_group_sum(
                    db, payout, [payout.status], payout.amount_cents),
            }
        return out

    return {
        "finance_summary": _cp_section(db, finance),
        "revenue": _cp_section(db, revenue),
        "withdrawals": _cp_section(db, withdrawals),
        "creator_commission": _cp_section(db, creator_commission),
        "subscribers": _cp_section(db, subscribers),
        "stripe": _cp_section(db, stripe),
        "refunds_note": ("No refunds policy: sales are final, there is "
                         "no refund flow. Banks/law can still force "
                         "chargebacks."),
        "export_csv_path": "/finance/export.csv",
    }


def _cp_control(db: Session) -> dict:
    def flags():
        rows = db.query(m.FeatureFlag).order_by(m.FeatureFlag.key.asc()).all()
        return {
            "count": len(rows),
            "enabled_count": sum(1 for f in rows if f.enabled),
            "items": [
                {"key": f.key, "enabled": bool(f.enabled),
                 "rollout_percentage": f.rollout_percentage,
                 "description": f.description,
                 "updated_at": f.updated_at.isoformat()
                 if f.updated_at else None}
                for f in rows
            ],
        }

    def settings_rows():
        rows = (db.query(m.SystemSetting)
                .order_by(m.SystemSetting.key.asc()).all())
        items = [
            {"key": row.key,
             "value": _cp_redact_setting(row.key, row.value),
             "redacted": _cp_redact_setting(row.key, row.value) == "[redacted]",
             "description": row.description,
             "updated_at": row.updated_at.isoformat()
             if row.updated_at else None}
            for row in rows
        ]
        by_key = {i["key"]: i["value"] for i in items}
        return {
            "count": len(items),
            "items": items,
            "maintenance_mode": by_key.get("maintenance_mode"),
            "announcement_text": by_key.get("announcement_text"),
            "enforcement_note": (
                "maintenance_mode / announcement_text are stored "
                "settings only right now: no API or web code reads "
                "them yet (checked Dec 23, 2026), so flipping them "
                "does not block users or show a banner until that "
                "enforcement is wired. The values save for real via "
                "PUT /owner/settings/{key}."
            ),
        }

    def moderation():
        rows = (db.query(m.ModerationReport.status,
                         func.count(m.ModerationReport.id))
                .group_by(m.ModerationReport.status).all())
        by_status = {status: int(n or 0) for status, n in rows}
        recent = (db.query(m.ModerationReport)
                  .filter(m.ModerationReport.status.in_(("open", "pending")))
                  .order_by(m.ModerationReport.created_at.desc())
                  .limit(10).all())
        return {
            "pending_count": by_status.get("open", 0)
            + by_status.get("pending", 0),
            "by_status": by_status,
            "recent_open": [
                {"id": str(r.id), "target_type": r.target_type,
                 "reason": r.reason, "severity": r.severity,
                 "status": r.status,
                 "created_at": r.created_at.isoformat()
                 if r.created_at else None}
                for r in recent
            ],
        }

    def approvals():
        rows = (db.query(m.ApprovalItem.status,
                         func.count(m.ApprovalItem.id))
                .group_by(m.ApprovalItem.status).all())
        by_status = {status: int(n or 0) for status, n in rows}
        recent = (db.query(m.ApprovalItem)
                  .filter(m.ApprovalItem.status == "pending")
                  .order_by(m.ApprovalItem.created_at.desc())
                  .limit(10).all())
        return {
            "pending_count": by_status.get("pending", 0),
            "by_status": by_status,
            "recent_pending": [
                {"id": str(a.id), "kind": a.kind, "title": a.title,
                 "risk": a.risk, "requested_by": a.requested_by,
                 "created_at": a.created_at.isoformat()
                 if a.created_at else None}
                for a in recent
            ],
            "note": ("Decide items on /owner/approvals — approving "
                     "there executes the item within hard bounds; "
                     "this panel only counts and lists."),
        }

    def support():
        ticket = getattr(m, "SupportTicket", None)
        if ticket is None:
            return {"status": "not_connected",
                    "note": "No support ticket model in this deployment."}
        rows = (db.query(ticket.status, func.count(ticket.id))
                .group_by(ticket.status).all())
        by_status = {status: int(n or 0) for status, n in rows}
        out = {
            "by_status": by_status,
            "open_count": sum(by_status.get(s, 0) for s in
                              ("open", "in_progress", "waiting")),
            "feedback": {
                "status": "not_connected",
                "note": "No separate feedback model exists; support "
                        "tickets are the inbox.",
            },
        }
        deletion = getattr(m, "DeletionRequest", None)
        if deletion is not None:
            out["deletion_requests_pending"] = int(
                db.query(func.count(deletion.id))
                .filter(deletion.status == "requested").scalar() or 0)
        return out

    return {
        "flags": _cp_section(db, flags),
        "settings": _cp_section(db, settings_rows),
        "moderation": _cp_section(db, moderation),
        "approvals": _cp_section(db, approvals),
        "support": _cp_section(db, support),
    }


def _cp_people(db: Session) -> dict:
    def users():
        total = int(db.query(func.count(m.User.id)).scalar() or 0)
        owners = int(db.query(func.count(m.User.id))
                     .filter(m.User.role == "owner").scalar() or 0)
        inactive = int(db.query(func.count(m.User.id))
                       .filter(m.User.is_active.is_(False)).scalar() or 0)
        since = _utcnow() - dt.timedelta(days=7)
        recent_signups = int(db.query(func.count(m.User.id))
                             .filter(m.User.created_at >= since)
                             .scalar() or 0)
        recent = (db.query(m.User)
                  .order_by(m.User.created_at.desc()).limit(15).all())
        return {
            "total": total,
            "owners": owners,
            "inactive": inactive,
            "signups_last_7d": recent_signups,
            "recent": [
                {"id": str(u.id), "email": u.email, "name": u.name,
                 "role": u.role, "is_active": bool(u.is_active),
                 "trial_ends_at": u.trial_ends_at.isoformat()
                 if u.trial_ends_at else None,
                 "created_at": u.created_at.isoformat()
                 if u.created_at else None}
                for u in recent
            ],
            "note": ("Deactivate/reactivate uses PATCH "
                     "/owner/users/{id} {is_active} (audited there). "
                     "That endpoint has no credit-adjust field, so "
                     "credits are not adjustable from this panel."),
        }

    return {"users": _cp_section(db, users)}


def _cp_systems(db: Session) -> dict:
    def environment():
        from core.config import settings

        return {
            "env": settings.ENV,
            "version_label": CONTROL_PANEL_VERSION,
            "health": {"status": "ok",
                       "timestamp": _utcnow().isoformat()},
        }

    def directory():
        from core import free_directory, tool_skills

        counts = free_directory.counts()
        skills = counts.get("skills") or {}
        return {
            "source": "core.free_directory.counts()",
            "directory_total": counts.get("directory_total"),
            "in_app_tools": counts.get("in_app_tools"),
            "grand_total": counts.get("grand_total"),
            "embedded_verified": counts.get("embedded_verified"),
            "external_only": counts.get("external_only"),
            "runs_inside_total": counts.get("runs_inside_total"),
            "launch_options": {
                k: v for k, v in (counts.get("launch_options") or {}).items()
                if k != "note"
            },
            "by_tier": counts.get("by_tier"),
            "by_source": counts.get("by_source"),
            "by_planet_type": counts.get("by_planet_type"),
            "grand_by_planet_type": counts.get("grand_by_planet_type"),
            "planet_type_labels": counts.get("planet_type_labels"),
            "next_harvest_rule": counts.get("next_harvest_rule"),
            "cast_coverage": counts.get("cast_coverage"),
            "owner_all_planets": True,
            "by_category": counts.get("by_category"),
            "by_free_basis": counts.get("by_free_basis"),
            "built": counts.get("built"),
            "skills": {
                "taxonomy_size": skills.get("taxonomy_size"),
                "tools_tagged": skills.get("tools_tagged"),
                "tagged_pct": skills.get("tagged_pct"),
                "gaps_external_only_embed":
                    skills.get("gaps_external_only_embed"),
                "taxonomy": tool_skills.public_taxonomy(),
            },
            "note": ("Catalog counts, not routed/live counts: "
                     "runs-inside = in-app tools + embed-verified "
                     "directory tools; the rest launch the official "
                     "site. Paid/key-pending/unverified tools are "
                     "never described as working."),
        }

    def brain():
        from core import blueprint

        cores = list(getattr(blueprint, "CORES", []) or [])
        by_status: dict[str, int] = {}
        for core in cores:
            status = str(core.get("status") or "unknown")
            by_status[status] = by_status.get(status, 0) + 1
        return {
            "source": "core.blueprint.CORES registry",
            "core_count": len(cores),
            "by_status": by_status,
            "note": ("Registry count. Catalog-only cores (e.g. GPU, "
                     "cloud-only rule) are labelled in their status "
                     "on /owner/brain-core, not counted as running."),
        }

    def workforce():
        agents_total = int(db.query(func.count(m.Agent.id)).scalar() or 0)
        agents_active = int(
            db.query(func.count(m.Agent.id))
            .filter(m.Agent.is_active.is_(True)).scalar() or 0)
        task_rows = (db.query(m.AgentTask.status,
                              func.count(m.AgentTask.id))
                     .group_by(m.AgentTask.status).all())
        out = {
            "source": "agents + agent_tasks tables",
            "agents_total": agents_total,
            "agents_active": agents_active,
            "tasks_by_status": {s: int(n or 0) for s, n in task_rows},
        }
        try:
            from core import builder_team

            out["registry_team_size"] = len(builder_team.TEAM)
            out["registry_note"] = ("builder_team.TEAM roster size; DB "
                                    "rows are seeded from it by "
                                    "ensure_team on workforce pages.")
        except Exception as exc:  # noqa: BLE001
            out["registry_team_size"] = None
            out["registry_error"] = type(exc).__name__
        return out

    def provider_key_slots():
        from core import key_registry
        from core.config import env_or_setting

        slots = []
        fully_present = partial = missing = 0
        for provider, spec in key_registry.REGISTRY.items():
            try:
                display, category, envs, tester = spec
            except (TypeError, ValueError):
                continue
            env_vars = [
                {"name": name, "present": bool(env_or_setting(name))}
                for name in envs
            ]
            present_n = sum(1 for e in env_vars if e["present"])
            if not env_vars or present_n == len(env_vars):
                state = "present"
                fully_present += 1
            elif present_n:
                state = "partial"
                partial += 1
            else:
                state = "missing"
                missing += 1
            slots.append({
                "provider": provider,
                "display_name": display,
                "category": category,
                "tester": tester,
                "state": state,
                "env_vars": env_vars,
            })
        return {
            "source": "core.key_registry.REGISTRY + env presence only",
            "slot_count": len(slots),
            "fully_present": fully_present,
            "partial": partial,
            "missing": missing,
            "slots": slots,
            "note": ("Names + present/missing only. Key values live "
                     "in Vercel env and are never returned here. "
                     "Present does not prove the key works — health "
                     "checks live in KeyForge."),
        }

    def database():
        counts = {}
        for label, model_name in (
            ("users", "User"), ("subscriptions", "Subscription"),
            ("creations", "AiCreation"), ("projects", "Project"),
            ("posts", "Post"), ("studio_jobs", "StudioJob"),
            ("ledger_entries", "LedgerEntry"),
            ("withdrawals", "Withdrawal"), ("agents", "Agent"),
            ("approval_items", "ApprovalItem"),
            ("moderation_reports", "ModerationReport"),
            ("support_tickets", "SupportTicket"),
            ("audit_logs", "AuditLog"),
        ):
            model = getattr(m, model_name, None)
            if model is None:
                counts[label] = {"status": "not_connected",
                                 "note": f"no {model_name} model"}
                continue
            counts[label] = _cp_section(
                db, lambda model=model: int(
                    db.query(func.count(model.id)).scalar() or 0))
        return {"counts": counts}

    def backup():
        record = getattr(m, "BackupRecord", None)
        if record is None:
            return {"status": "not_connected",
                    "note": ("No backup record model; backups are "
                             "local/cron only and not verified by "
                             "this panel.")}
        latest = (db.query(record)
                  .order_by(record.created_at.desc()).first())
        total = int(db.query(func.count(record.id)).scalar() or 0)
        return {
            "status": "local_records_only",
            "records": total,
            "latest": (
                {"kind": latest.kind, "status": latest.status,
                 "created_at": latest.created_at.isoformat()
                 if latest.created_at else None}
                if latest else None
            ),
            "note": ("BackupRecord rows are drill/backup evidence in "
                     "the DB. No live backup service is connected "
                     "to this panel; local/cron backup state is not "
                     "verified here and is never invented."),
        }

    return {
        "environment": _cp_section(db, environment),
        "directory": _cp_section(db, directory),
        "brain": _cp_section(db, brain),
        "workforce": _cp_section(db, workforce),
        "provider_key_slots": _cp_section(db, provider_key_slots),
        "database": _cp_section(db, database),
        "backup": _cp_section(db, backup),
    }


@router.get("/control-panel")
def owner_control_panel(
    db: Session = Depends(get_db),
    owner: m.User = Depends(require_owner),
):
    """Owner total command center aggregate (Dec 23, 2026).

    Owner-only, read-only. Sections: money / control / systems /
    people, each independently degraded to unavailable/not_connected
    with an honest label instead of failing the whole panel. No
    secret values: provider slots are presence booleans, secret-like
    settings are redacted, Stripe is a live balance read only when a
    secret key is configured (else not_connected, never faked), and
    MRR/locked counts are labelled estimates with their method.
    """
    return {
        "generated_at": _utcnow().isoformat(),
        "version_label": CONTROL_PANEL_VERSION,
        "health": {"status": "ok", "timestamp": _utcnow().isoformat()},
        "money": _cp_section(db, lambda: _cp_money(db, owner)),
        "control": _cp_section(db, lambda: _cp_control(db)),
        "systems": _cp_section(db, lambda: _cp_systems(db)),
        "people": _cp_section(db, lambda: _cp_people(db)),
    }
