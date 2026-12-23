"""Owner control plane + user/owner realm separation (Dec 23, 2026).

James: users can do anything they can dream of through their own
assistant/avatar or directly with tools — separated from owner
stuff, so James has full control of the app/website, his AI
assistant (Gody owner mode) and agent Workforce.

- User realm: own assistant/avatar/agents/library/creations/ledger
  only, tenant-isolated server-side. No path from a user assistant
  to workforce/brain internals (architectural: those endpoints are
  require_owner; user endpoints only ever query the caller's rows).
- Owner realm: kill switches (tools/providers/features), learning
  pause, pricing/pack display, commission/earnings, moderation,
  approvals, brain/cores/motherboard, audit log. Every control
  change writes an AuditLog row. Hard bounds unchanged: spending,
  credentials, auth/billing/security, deletion, publishing and
  money movement still need James's explicit approval.
"""
from __future__ import annotations

import copy

from sqlalchemy.orm import Session
from sqlalchemy.orm.attributes import flag_modified

import db_models as m

KEY = "owner_kill_switches"
DEFAULTS = {"tools": [], "providers": [], "features": [],
            "learning_paused": False}


def get_switches(db: Session) -> dict:
    row = db.query(m.SystemSetting).filter(m.SystemSetting.key == KEY).first()
    value = copy.deepcopy(row.value) if row and isinstance(row.value, dict) else {}
    out = dict(DEFAULTS)
    for k in ("tools", "providers", "features"):
        out[k] = sorted({str(x).strip().lower() for x in value.get(k) or []
                         if str(x).strip()})
    out["learning_paused"] = bool(value.get("learning_paused"))
    return out


def set_switches(db: Session, owner: m.User, *, tools=None, providers=None,
                 features=None, learning_paused=None) -> dict:
    current = get_switches(db)
    if tools is not None:
        current["tools"] = sorted({str(x).strip().lower() for x in tools if str(x).strip()})
    if providers is not None:
        current["providers"] = sorted({str(x).strip().lower() for x in providers if str(x).strip()})
    if features is not None:
        current["features"] = sorted({str(x).strip().lower() for x in features if str(x).strip()})
    if learning_paused is not None:
        current["learning_paused"] = bool(learning_paused)
    row = db.query(m.SystemSetting).filter(m.SystemSetting.key == KEY).first()
    if row is None:
        row = m.SystemSetting(
            key=KEY, value=current,
            description="Owner kill switches: disabled tools/providers/features + learning pause")
        db.add(row)
    else:
        row.value = current
        flag_modified(row, "value")
    db.add(m.AuditLog(
        user_id=owner.id, action="owner.kill_switches_updated",
        resource_type="control_plane", resource_id=KEY,
        details={"tools": current["tools"], "providers": current["providers"],
                 "features": current["features"],
                 "learning_paused": current["learning_paused"]},
        status="success"))
    db.commit()
    return current


def tool_disabled(db: Session, *, name: str = "", url: str = "") -> bool:
    disabled = set(get_switches(db)["tools"])
    return name.strip().lower() in disabled or url.strip().lower() in disabled


def provider_disabled(db: Session, provider: str) -> bool:
    return provider.strip().lower() in set(get_switches(db)["providers"])


def learning_paused(db: Session) -> bool:
    return bool(get_switches(db)["learning_paused"])


def audit(db: Session, user: m.User | None, action: str,
          resource_type: str = "", resource_id: str = "",
          details: dict | None = None, status: str = "success") -> None:
    try:
        db.add(m.AuditLog(
            user_id=user.id if user else None, action=action[:255],
            resource_type=resource_type[:100] or None,
            resource_id=str(resource_id)[:255] or None,
            details=details or {}, status=status))
        db.commit()
    except Exception:  # noqa: BLE001 - audit never breaks the action
        try:
            db.rollback()
        except Exception:  # noqa: BLE001
            pass


def recent_audit(db: Session, limit: int = 50) -> list[dict]:
    rows = (db.query(m.AuditLog).order_by(m.AuditLog.created_at.desc())
            .limit(max(1, min(limit, 200))).all())
    return [{"id": str(r.id), "user_id": str(r.user_id) if r.user_id else None,
             "action": r.action, "resource_type": r.resource_type,
             "resource_id": r.resource_id, "status": r.status,
             "created_at": r.created_at.isoformat() if r.created_at else None}
            for r in rows]


def owner_inventory(db: Session) -> dict:
    """Owner control-plane inventory (owner-only endpoint data)."""
    from . import brain_fallback, creator_commission, credits, plans
    return {
        "kill_switches": get_switches(db),
        "pricing_display": {
            "plans": [plans.plan_out(p) for p in plans.PURCHASABLE_PLAN_IDS],
            "packs": [{"credits": c, "price_cents": p}
                      for c, p in sorted(credits.CREDIT_PACKS.items())],
            "note": ("Display only here — pricing changes are deliberate "
                     "code/config changes, logged; hard bounds apply."),
        },
        "commission": creator_commission.owner_dashboard(db),
        "brain_learning": brain_fallback.learn_from_everything_summary(db),
        "controls": {
            "kill_switches": "PATCH /tools/owner/control",
            "feature_flags": "GET/PATCH /owner/flags",
            "settings": "GET/PUT /owner/settings",
            "moderation": "GET/PATCH /owner/moderation",
            "users": "GET/PATCH /owner/users",
            "approvals": "GET /owner/approvals (+ bulk/rollback)",
            "earnings_withdrawals": "GET /owner/revenue, /owner/withdrawals (approval + passkey)",
            "brain_cores_motherboard": "owner pages /owner/brain-core, /owner/command-center",
            "workforce": "owner-only /owner/workforce + approvals; commands only from James",
            "learning": "GET /tools/brain-learning; pause via kill_switches.learning_paused",
            "audit_log": "recent_audit below + /owner/approvals/audit",
        },
        "separation": (
            "User assistants/avatars/agents run only in the user realm "
            "(own data, credits, tier gates). Gody owner mode + agent "
            "Workforce + brain/cores/motherboard/financials are "
            "require_owner server-side; no user path commands them."),
        "hard_bounds": ("Spending, credentials, auth/billing/security "
                        "changes, deletion, public publishing and money "
                        "movement always need James's explicit approval."),
        "recent_audit": recent_audit(db, 50),
    }
