"""Approval execution (Dec 20, 2026 owner direction).

Approving an ``ApprovalItem`` now EXECUTES it (previously PATCH only
flipped status): dispatch by kind / payload action to the real
existing mechanism — upgrade proposals decide+apply, promo drafts
publish through the promo path, code changes advance the Code
Factory pipeline to staged release, workforce tasks run, ideas queue
a Builder build task. Rejecting discards (+ preference learning for
ideas). Decisions are idempotent: an already-decided item is a 409.

Hard bounds stay hard: payouts/money movement are recorded as
approved but never executed here (withdrawals keep their passkey-
gated path), refunds are refused by the no-refund policy, and
blocked risk-policy actions refuse execution even if approved.

The owner gets a system ``Notification`` on every new approval item
created through :func:`create_approval` and on every decision.
"""

from __future__ import annotations

import datetime as dt
import re
import uuid

from fastapi import HTTPException
from sqlalchemy.orm import Session

import db_models as m

from . import risk_policy


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _owner_user(db: Session, owner: m.User | None = None) -> m.User | None:
    if owner is not None:
        return owner
    return (db.query(m.User).filter(m.User.role == "owner")
            .order_by(m.User.created_at.asc()).first())


def notify_owner(db: Session, title: str, body: str,
                 owner: m.User | None = None) -> bool:
    """Best-effort system notification to the owner. Never raises —
    a notification failure must not fail the approval action."""
    try:
        target = _owner_user(db, owner)
        if target is None:
            return False
        db.add(m.Notification(user_id=target.id, type="system",
                              title=title[:255], body=body[:2000]))
        db.commit()
        return True
    except Exception:  # noqa: BLE001
        db.rollback()
        return False


def create_approval(db: Session, owner: m.User | None, *, title: str,
                    kind: str, detail: str | None = None,
                    payload: dict | None = None,
                    requested_by: str | None = None,
                    risk: str | None = None) -> m.ApprovalItem:
    """Create a pending ApprovalItem + notify the owner."""
    item = m.ApprovalItem(title=title[:255], kind=kind, status="pending",
                          risk=risk, detail=detail, payload=payload or {},
                          requested_by=requested_by)
    db.add(item)
    db.commit()
    db.refresh(item)
    notify_owner(db, f"Approval needed: {item.title}",
                 f"{kind} approval is waiting on the owner board. "
                 f"{(detail or '')[:400]}", owner=owner)
    return item


# ------------------------------------------------------------ seed queue
#: Higher-risk items from the Dec 20, 2026 upgrade cycle. These NEVER
#: auto-apply: the bug sweep enqueues each once (deduped by title in any
#: status, so a rejection is never re-queued) as an Approval Button.
APPROVAL_SEED_QUEUE = (
    {"title": "Account-wide notification/privacy preferences API",
     "kind": "upgrade", "risk": "medium",
     "detail": "Settings toggles now save on-device. Syncing them account-wide "
               "needs a preferences table + migration (schema change) — "
               "approve to build it; until then device-local only."},
    {"title": "Realistic Gody expression pack (license check first)",
     "kind": "upgrade", "risk": "medium",
     "detail": "Generate/license realistic Gody idle/thinking/speaking/"
               "celebrating variants. Gody voice option 1 stays unshipped "
               "until its license clears — same gate applies here."},
    {"title": "Delete voice-clone endpoint (auth-sensitive)",
     "kind": "upgrade", "risk": "high",
     "detail": "Settings delete-voice button is honestly disabled: no delete "
               "endpoint exists. Building one touches auth/voice data — "
               "approve to build with owner-reviewed deletion semantics."},
    {"title": "Creator storefronts + seller payouts (payments-adjacent)",
     "kind": "upgrade", "risk": "high",
     "detail": "Nova Cycle 2 idea: user seller accounts/storefronts for the "
               "Marketplace. Touches Stripe payouts, tax and fraud policy — "
               "never auto-built; approve to scope it with James first."},
    {"title": "Auto-moderation hide threshold policy",
     "kind": "upgrade", "risk": "medium",
     "detail": "Moderation queue is now real (Cycle 2). Auto-hiding content "
               "after N reports is a policy decision with false-positive "
               "risk — approve a threshold before any automation."},
    {"title": "Jamendo commercial licensing + social account linking",
     "kind": "upgrade", "risk": "medium",
     "detail": "Music stock + Promo publishing stay labelled/draft-only until "
               "Jamendo commercial status and linked social accounts are "
               "confirmed by James. No spend, no posting without approval."},
    {"title": "Web push notifications (VAPID keys = credentials)",
     "kind": "upgrade", "risk": "medium",
     "detail": "Real push for approvals/creations needs VAPID key pair "
               "generated + stored as secrets and a subscription table — "
               "credential + schema change, approve before any build. "
               "In-app notifications already work."},
    {"title": "Public creator profile pages (privacy policy first)",
     "kind": "upgrade", "risk": "medium",
     "detail": "SEO creator pages would expose usernames/creations "
               "publicly — needs James's privacy/opt-in policy decision "
               "before building; nothing public without approval."},
    {"title": "Offline creation queue + sync conflict policy",
     "kind": "upgrade", "risk": "medium",
     "detail": "Queue creations offline in the PWA and sync later; "
               "conflict/credit-charge timing is a policy call (charge "
               "only on success stands) — approve semantics first."},

    {"title": "Cycle 4 free-tool signups (Imagga/remove.bg/Photoroom/VoiceRSS/Brave/LlamaParse)",
     "kind": "upgrade", "risk": "low",
     "detail": "Adapters wired and honest-stubbed. James creates the "
               "free accounts, keys into Vercel env (never chat), then "
               "each verifies live. No spend; free-plan limits labelled "
               "(attribution/watermark/preview-size)."},
    {"title": "Cycle 5 free-tool signups (NASA/OpenAQ/USDA FoodData)",
     "kind": "upgrade", "risk": "low",
     "detail": "Adapters wired and honest-stubbed. James creates the "
               "free accounts, keys into Vercel env (never chat), then "
               "each verifies live. No spend."},
    {"title": "Nominatim scale decision (geocoding volume)",
     "kind": "upgrade", "risk": "medium",
     "detail": "Keyless Nominatim is moderate-use only (1 req/sec whole "
               "app, ODbL credit). Approve keeping it labelled, or rely "
               "on the Geoapify free key as the scale path."},
    {"title": "RAWG commercial-use confirmation (conflicting terms)",
     "kind": "upgrade", "risk": "medium",
     "detail": "RAWG free-plan card says non-commercial; API terms allow "
               "small commercial use. Catalog-only until RAWG confirms "
               "in writing — approve asking them, or leave unrouted."},
    {"title": "MyMemory commercial-terms decision (fallback translator)",
     "kind": "upgrade", "risk": "medium",
     "detail": "MyMemory free API commercial terms are not stated; it "
               "runs labelled as fallback only. Approve keeping it, or "
               "restrict to owner-only until terms are confirmed."},
    {"title": "Blueprint Cycle A: skill publishing audience policy",
     "kind": "upgrade", "risk": "medium",
     "detail": "Which published native skills each tier may run is a "
               "product policy. Pricing unchanged; approve tier mapping "
               "before exposing skill execution beyond owner."},
    {"title": "Blueprint Cycle B: external social publishing accounts",
     "kind": "upgrade", "risk": "medium",
     "detail": "Social packages draft-only. Linking accounts + publishing "
               "needs James's accounts and per-post approval."},
    {"title": "Blueprint Cycle C: business marketplace public launch",
     "kind": "upgrade", "risk": "high",
     "detail": "Quote/order engines ready; public paid launch touches "
               "Stripe/tax/support. No refunds disclosed. Pricing/payouts unchanged."},
    {"title": "Nova: GOD AI Project Timeline + Continuity Guardian + Runtime Director",
     "kind": "upgrade", "risk": "low",
     "detail": "Nova blueprint-cycle ideas: visual task timeline, continuity "
               "alerts while writing, live episode runtime meter. Approve to build."},
)


def ensure_seed_approvals(db: Session, owner: m.User | None = None) -> list[str]:
    """Enqueue APPROVAL_SEED_QUEUE once each. Returns titles created."""
    created = []
    for seed in APPROVAL_SEED_QUEUE:
        exists = (db.query(m.ApprovalItem)
                  .filter(m.ApprovalItem.title == seed["title"]).first())
        if exists is not None:
            continue
        # kind="idea" so Approve queues a real Builder build task
        # (never a fake "generic executed"); Reject discards + learns.
        create_approval(db, owner, title=seed["title"], kind="idea",
                        detail=seed["detail"], risk=seed["risk"],
                        payload={"action": "build_idea",
                                 "seed": "dec20-upgrade-cycle",
                                 "idea": {"title": seed["title"],
                                          "pitch": seed["detail"],
                                          "effort": "medium", "impact": "high",
                                          "risk": seed["risk"],
                                          "evidence": "Dec 20 upgrade-cycle audit"}},
                        requested_by="workforce-upgrade-cycle")
        created.append(seed["title"])
    return created


def _audit(db: Session, owner: m.User, action: str, item: m.ApprovalItem,
           status: str = "success", details: dict | None = None) -> None:
    db.add(m.AuditLog(user_id=owner.id, action=action,
                      resource_type="approval_item",
                      resource_id=str(item.id), status=status,
                      details={"kind": item.kind, **(details or {})}))


def _as_uuid(raw) -> uuid.UUID | None:
    try:
        return uuid.UUID(str(raw))
    except (ValueError, TypeError, AttributeError):
        return None


# ------------------------------------------------------------ pre-checks
def _precheck(db: Session, owner: m.User, item: m.ApprovalItem,
              decision: str) -> None:
    """Refuse (422, item stays pending) when approval cannot execute."""
    payload = item.payload or {}
    if decision != "approved":
        return
    classification = risk_policy.classify_action(
        payload.get("action") or item.kind, payload)
    if classification["risk"] == "blocked":
        raise HTTPException(
            status_code=422,
            detail="Blocked by risk policy — cannot execute: "
                   + "; ".join(classification["reasons"]))
    if item.kind == "upgrade_proposal":
        from . import upgrade_proposals as up
        pid = _as_uuid(payload.get("proposal_id"))
        proposal = db.get(m.UpgradeProposal, pid) if pid else None
        if proposal is None:
            raise HTTPException(status_code=422,
                                detail="Upgrade proposal not found for this approval.")
        if proposal.status != "proposed":
            raise HTTPException(
                status_code=422,
                detail=f"Upgrade proposal is {proposal.status}; only 'proposed' can be approved.")
        if not (proposal.test_results or {}).get("ok"):
            raise HTTPException(
                status_code=422,
                detail="Cannot approve: the proposal has no passing test-gate "
                       "result. Reject it or re-run the gate first.")
        violations = up.validate_proposal_files(proposal.files or [])
        if violations:
            raise HTTPException(status_code=422,
                                detail="Proposal violates safety bounds: "
                                       + "; ".join(violations))
    if item.kind in ("promo_publish", "promo_post", "promo_ad"):
        from . import promo_agent
        asset_id = payload.get("asset_id")
        if asset_id and promo_agent.get_draft(db, owner, asset_id) is None:
            raise HTTPException(status_code=422,
                                detail="Promo draft not found for this approval.")


# -------------------------------------------------------------- dispatch
def _dispatch_approve(db: Session, owner: m.User, item: m.ApprovalItem) -> dict:
    payload = item.payload or {}
    kind = item.kind

    if kind == "upgrade_proposal":
        from . import upgrade_proposals as up
        proposal = db.get(m.UpgradeProposal, _as_uuid(payload.get("proposal_id")))
        # decide_proposal mirrors the decision onto this item; apply is
        # the real execution (backups + post-apply gate + rollback).
        up.decide_proposal(db, owner, proposal, "approved")
        result = up.apply_proposal(db, owner, proposal)
        return {"executed": True, "action": "upgrade_applied",
                "proposal_id": str(proposal.id), "version": result.get("version"),
                "files": result.get("files"), "gate_ok": bool((result.get("gate") or {}).get("ok"))}

    if kind in ("promo_publish", "promo_post", "promo_ad"):
        from . import promo_agent
        asset_id = payload.get("asset_id")
        if not asset_id:
            return {"executed": False, "action": "promo_publish",
                    "note": "No draft asset on this approval; nothing published."}
        # Item is already marked approved, so publish_draft's gate passes.
        result = promo_agent.publish_draft(db, owner, asset_id)
        return {"executed": True, "action": "promo_published",
                "asset_id": str(asset_id),
                "publication_id": result.get("publication_id"),
                "posted_externally": result.get("posted_externally", False),
                "note": result.get("note")}

    if kind == "code_change":
        from . import code_factory
        task_id = _as_uuid(payload.get("coding_task_id"))
        task = db.get(m.CodingTask, task_id) if task_id else None
        if task is None:
            return {"executed": False, "action": "code_change",
                    "note": "Code Factory task not found; approval recorded only."}
        result = code_factory.advance_pipeline(db, owner, task, step="staged_release")
        return {"executed": True, "action": "code_change_staged",
                "coding_task_id": str(task.id),
                "deployment_id": result.get("deployment_id"),
                "note": "Advanced to staged release (staging only — no "
                        "production deploy without a separate release step)."}

    if kind == "workforce_task":
        from . import builder_team
        task_id = payload.get("task_id")
        if not task_id:
            return {"executed": False, "action": "workforce_task",
                    "note": "No workforce task on this approval; nothing ran."}
        result = builder_team.run_task(db, owner, str(task_id), approved=True)
        return {"executed": result.get("status") == "completed",
                "action": "workforce_task_ran", "task": result}

    if kind == "idea":
        from . import builder_team, idea_agent
        idea = payload.get("idea") or {}
        title = str(idea.get("title") or item.title)[:200]
        detail = (f"Build Nova's approved idea. Pitch: {idea.get('pitch') or ''}\n"
                  f"Effort {idea.get('effort')} · impact {idea.get('impact')} · "
                  f"risk {idea.get('risk')}. Evidence: {idea.get('evidence') or ''}\n"
                  f"Sources: {payload.get('sources') or []}\n"
                  "Draft the implementation plan first; code only through Code "
                  "Factory staging + upgrade-proposal approval bounds. Free/cloud "
                  "only, Universe $70 = everything, no refunds.")
        task = builder_team.assign_task(
            db, "builder-builder", f"Build idea: {title}"[:255], detail,
            kind="proposal", priority=2)
        preference = idea_agent.record_preference(db, owner, idea, "approved")
        return {"executed": True, "action": "idea_build_queued",
                "build_task_id": task["id"], "build_task": task,
                "preference_learning": preference,
                "note": "Builder build task queued; implementation still "
                        "stages through Code Factory + approval bounds."}

    if kind == "bug_fix":
        from . import builder_team
        finding = payload.get("finding") or {}
        if finding.get("fix_class") in ("credentials", "money", "financial"):
            return {"executed": False, "action": "bug_fix_owner_manual",
                    "note": "Approved and recorded. Credential/money fixes "
                            "stay owner-manual (secure entry / passkey path); "
                            "agents never touch credentials or move money."}
        task = builder_team.assign_task(
            db, finding.get("assign_to") or "builder-builder",
            str(finding.get("title") or item.title)[:255],
            str(finding.get("detail") or item.detail or ""),
            kind="proposal", priority=2,
            payload={"approved_bug_fix": finding})
        return {"executed": True, "action": "bug_fix_queued",
                "task_id": task["id"], "task": task,
                "note": "Fix task queued; code stages through Code Factory "
                        "+ upgrade-proposal approval bounds."}

    if kind in ("payout", "withdrawal", "money_movement"):
        return {"executed": False, "action": "money_movement_recorded",
                "money_moved": False,
                "note": "Approval recorded. Money never moves from the "
                        "approval board — withdrawals execute only through "
                        "the passkey-gated withdrawal path."}

    if kind in ("refund", "create_refund", "credit_refund"):
        return {"executed": False, "action": "refund_refused",
                "note": "No-refund policy: refunds are never executed in-app."}

    return {"executed": False, "action": "generic_recorded",
            "note": "Approval recorded only — no automated executor "
                    f"for kind '{kind}', so nothing was executed."}


def _dispatch_reject(db: Session, owner: m.User, item: m.ApprovalItem) -> dict:
    payload = item.payload or {}
    kind = item.kind
    discarded: dict = {"executed": False, "action": "discarded", "kind": kind}

    if kind == "upgrade_proposal":
        from . import upgrade_proposals as up
        proposal = db.get(m.UpgradeProposal, _as_uuid(payload.get("proposal_id")))
        if proposal is not None and proposal.status == "proposed":
            up.decide_proposal(db, owner, proposal, "rejected")
            discarded["proposal_id"] = str(proposal.id)
            discarded["proposal_status"] = "rejected"
    elif kind in ("promo_publish", "promo_post", "promo_ad"):
        from . import promo_agent
        asset = promo_agent.get_draft(db, owner, payload.get("asset_id")) \
            if payload.get("asset_id") else None
        if asset is not None:
            meta = dict(asset.meta or {})
            meta["published"] = False
            meta["rejected"] = True
            asset.meta = meta
            db.commit()
            discarded["asset_id"] = str(asset.id)
            discarded["note"] = "Promo draft discarded; nothing published."
    elif kind == "workforce_task" and payload.get("task_id"):
        task = db.get(m.AgentTask, _as_uuid(payload.get("task_id")))
        if task is not None and task.status in ("queued", "awaiting_approval"):
            task.status = "cancelled"
            task.completed_at = _utcnow()
            task.result = {**(task.result or {}),
                           "discarded": "Owner rejected the approval; task cancelled."}
            db.commit()
            discarded["task_id"] = str(task.id)
            discarded["task_status"] = "cancelled"
    elif kind == "idea":
        from . import idea_agent
        idea = payload.get("idea") or {}
        discarded["preference_learning"] = idea_agent.record_preference(
            db, owner, idea, "rejected")
        discarded["note"] = ("Idea discarded; preference recorded in the "
                             "experience bank so Nova learns from the choice.")
    elif kind == "code_change" and payload.get("coding_task_id"):
        task = db.get(m.CodingTask, _as_uuid(payload.get("coding_task_id")))
        if task is not None and task.status in ("queued", "running"):
            task.status = "failed"
            db.commit()
            discarded["coding_task_id"] = str(task.id)
            discarded["note"] = "Code Factory task discarded; nothing staged/applied."
    return discarded


def decide_approval(db: Session, owner: m.User, item: m.ApprovalItem,
                    decision: str) -> dict:
    """Decide + execute one approval item. Returns
    ``{"item": item, "status": ..., "execution": {...}}``.

    Idempotent: already-decided items raise 409 and never re-execute.
    Execution failures are recorded on the item payload and returned
    honestly instead of raising after the decision is recorded.
    """
    if decision not in ("approved", "rejected"):
        raise HTTPException(status_code=422, detail="decision must be approved|rejected")
    if item.status != "pending":
        raise HTTPException(
            status_code=409,
            detail=f"Approval already {item.status}; decisions are final "
                   "and never re-execute.")
    _precheck(db, owner, item, decision)

    # Upgrade proposals mirror the decision themselves in
    # decide_proposal; every other kind is marked here first so
    # executors that check approval status (promo publish) pass.
    if not (decision == "approved" and item.kind == "upgrade_proposal") and \
            not (decision == "rejected" and item.kind == "upgrade_proposal"):
        item.status = decision
        item.decided_by = owner.email
        item.decided_at = _utcnow()
        db.commit()
        db.refresh(item)

    try:
        execution = (_dispatch_approve(db, owner, item) if decision == "approved"
                     else _dispatch_reject(db, owner, item))
        execution.setdefault("ok", True)
    except HTTPException as exc:
        db.rollback()
        execution = {"ok": False, "executed": False,
                     "error": str(exc.detail)[:500], "status_code": exc.status_code}
    except Exception as exc:  # noqa: BLE001 - recorded, never hidden
        db.rollback()
        execution = {"ok": False, "executed": False,
                     "error": f"{type(exc).__name__}: {exc}"[:500]}

    db.refresh(item)
    if item.status == "pending":
        # decide_proposal path failed before mirroring — decision stands
        # only if execution actually ran; otherwise leave it pending.
        if execution.get("ok"):
            item.status = decision
            item.decided_by = owner.email
            item.decided_at = _utcnow()
    payload = dict(item.payload or {})
    payload["execution"] = {**execution, "decision": decision,
                            "decided_by": owner.email,
                            "decided_at": _utcnow().isoformat()}
    item.payload = payload
    _audit(db, owner, f"approval.{decision}", item,
           status="success" if execution.get("ok") else "failure",
           details={"execution_action": execution.get("action"),
                    "executed": execution.get("executed")})
    db.commit()
    db.refresh(item)
    notify_owner(
        db, f"Approval {decision}: {item.title}",
        f"{item.kind} was {decision}."
        + (f" Execution: {execution.get('action')}."
           if execution.get("ok") else
           f" Execution failed: {execution.get('error', 'unknown')[:300]}"),
        owner=owner)
    return {"item": item, "status": item.status, "execution": execution}


def execute_approval(db: Session, owner: m.User, item: m.ApprovalItem) -> dict:
    """Approve + execute (the spec entry point). See decide_approval."""
    return decide_approval(db, owner, item, "approved")


def execute_approved_unexecuted(db: Session,
                                owner: m.User | None = None) -> list[dict]:
    """Execute approved items that have no execution record yet.

    Approval normally executes at decision time (decide_approval).
    This sweep (Cycle 5, James: "do everything he approved") catches
    items approved through any path that only flipped status. It
    NEVER approves pending items and never re-executes decided ones
    with an execution record. Money/refund kinds keep their hard
    bounds inside _dispatch_approve. Each execution is audited.
    """
    owner = _owner_user(db, owner)
    if owner is None:
        return []
    rows = (db.query(m.ApprovalItem)
            .filter(m.ApprovalItem.status == "approved")
            .order_by(m.ApprovalItem.created_at.asc()).all())
    results = []
    for item in rows:
        payload = dict(item.payload or {})
        if payload.get("execution"):
            continue  # already executed at decision time
        try:
            _precheck(db, owner, item, "approved")
            execution = _dispatch_approve(db, owner, item)
            execution.setdefault("ok", True)
        except HTTPException as exc:
            db.rollback()
            execution = {"ok": False, "executed": False,
                         "error": str(exc.detail)[:500]}
        except Exception as exc:  # noqa: BLE001 - recorded honestly
            db.rollback()
            execution = {"ok": False, "executed": False,
                         "error": f"{type(exc).__name__}: {exc}"[:500]}
        db.refresh(item)
        payload = dict(item.payload or {})
        payload["execution"] = {**execution, "decision": "approved",
                                "via": "approved_sweep",
                                "decided_at": _utcnow().isoformat()}
        item.payload = payload
        _audit(db, owner, "approval.approved_sweep", item,
               status="success" if execution.get("ok") else "failure",
               details={"execution_action": execution.get("action"),
                        "executed": execution.get("executed")})
        db.commit()
        results.append({"approval_item_id": str(item.id),
                        "title": item.title, "kind": item.kind,
                        "execution": execution})
    return results


# ------------------------------------------- low-risk bulk approval sweep
#: Dec 20, 2026 23:48 EST owner direction: approve everything pending
#: WITHIN the hard bounds. This sweep is that mechanism. It approves
#: ONLY items that are provably low-risk (below); every hard-bound or
#: ambiguous item stays pending for James's explicit per-item decision.
#: It never approves: spending/paid services, credentials/keys/signups,
#: auth/billing/security/financial changes, data deletion, public
#: publishing/posting (promo included — promo items carry risk="low"
#: in the DB, so kind is checked before risk), pricing changes, money
#: movement/payouts/withdrawals, refunds, paperwork signing, or
#: code_change staging. Pricing $5/$10/$20/$50/$70 (Universe=everything), no-refunds, free/cloud
#: and owner-only internals are untouched by anything approved here:
#: an approved idea/bug-fix only queues a Builder task that still
#: stages through Code Factory + upgrade-proposal bounds.
NEVER_BULK_KINDS = frozenset({
    "promo_publish", "promo_post", "promo_ad", "external_publish",
    "publish", "publishing", "post", "public_posting", "ad_publish",
    "payout", "withdrawal", "money_movement", "refund",
    "create_refund", "credit_refund", "paperwork", "code_change",
    "workforce_task", "security_finding", "healing", "spending",
    "purchase", "paid_service", "credentials", "credential_change",
    "key_rotation", "auth_change", "billing_change",
    "security_change", "financial_code_change", "data_deletion",
    "delete", "pricing_change", "price_change", "deploy",
    "deployment", "breaking_change", "send_email", "send_message",
})

#: Hard-bound words in title/detail/pitch keep an item pending even
#: when its stored risk says "low" (e.g. the Cycle 4/5 free-tool
#: signups need James to create accounts and paste keys himself).
_HARD_BOUND_TEXT = re.compile(
    r"(?i)\b(credentials?|api[ _-]?keys?|keys?|secrets?|passwords?|"
    r"passkey|vapid|sign[ -]?ups?|auth|billing|security|financial|"
    r"payouts?|withdraw\w*|refunds?|stripe|pricing|price change|"
    r"spend\w*|paid|purchases?|delet\w*|publish\w*|public|"
    r"posting|social accounts?|linking|licens\w*|tax|"
    r"marketplace launch|storefronts?|sellers?|moderation|privacy|"
    r"migrations?|schema change)\b")


def _item_text(item: m.ApprovalItem) -> str:
    payload = item.payload or {}
    idea = payload.get("idea") or {}
    finding = payload.get("finding") or {}
    return " ".join(str(x or "") for x in (
        item.title, item.detail, idea.get("title"), idea.get("pitch"),
        finding.get("title"), finding.get("detail")))


def classify_bulk_eligibility(db: Session, item: m.ApprovalItem) -> dict:
    """{"eligible": bool, "reasons": [...]} for the low-risk sweep.

    Fail-closed: anything not provably low-risk stays pending.
    Eligible shapes only:
    - kind=idea with risk="low" and no hard-bound text/flags
      (approval only queues a Builder build task);
    - kind=bug_fix in a low fix class (copy/catalog/additive/
      non_breaking), risk low/unset, no hard-bound text
      (approval only queues a fix task);
    - kind=upgrade_proposal that ``requires_explicit_approval``
      clears entirely (pre-approval window active + test gate passed
      + no explicit-approval path + no hard-bound tripwire) — the
      same bar ``maybe_auto_apply`` already uses.
    """
    reasons: list[str] = []
    payload = item.payload or {}
    if item.status != "pending":
        return {"eligible": False, "reasons": [f"status is {item.status}, not pending"]}
    if item.kind in NEVER_BULK_KINDS:
        reasons.append(f"kind '{item.kind}' is a hard bound — explicit "
                       "per-item owner approval only, never bulk")
    classification = risk_policy.classify_action(
        payload.get("action") or item.kind, payload)
    if classification["risk"] == "blocked":
        reasons.append("blocked by risk policy: "
                       + "; ".join(classification["reasons"]))
    for flag in ("spending", "spends_money", "touches_credentials",
                 "auth_change", "billing_change", "security_change",
                 "financial_change", "deletes_data", "public",
                 "publishes", "pricing_change", "money_movement",
                 "breaking", "breaking_change"):
        if payload.get(flag):
            reasons.append(f"payload flag '{flag}' is a hard bound")
    amount = payload.get("amount_cents")
    if isinstance(amount, (int, float)) and amount > 0:
        reasons.append("amount_cents > 0 — money movement/spending")
    hit = _HARD_BOUND_TEXT.search(_item_text(item))
    if hit:
        reasons.append(f"hard-bound topic in text ('{hit.group(0)}') — "
                       "stays pending for James")

    if item.kind == "idea":
        if (item.risk or "").lower() != "low":
            reasons.append(f"idea risk is '{item.risk or 'unset'}', not low")
    elif item.kind == "bug_fix":
        finding = payload.get("finding") or {}
        fix_class = str(finding.get("fix_class")
                        or payload.get("fix_class") or "").lower()
        if fix_class in ("credentials", "money", "financial"):
            reasons.append(f"bug-fix class '{fix_class}' stays owner-manual")
        elif fix_class not in risk_policy.BUG_FIX_LOW_CLASSES:
            reasons.append(f"bug-fix class '{fix_class or 'unspecified'}' "
                           "is not a low-risk class")
        if (item.risk or "low").lower() not in ("low",):
            reasons.append(f"bug-fix risk is '{item.risk}', not low")
    elif item.kind == "upgrade_proposal":
        from . import upgrade_proposals as up
        pid = _as_uuid(payload.get("proposal_id"))
        proposal = db.get(m.UpgradeProposal, pid) if pid else None
        if proposal is None:
            reasons.append("upgrade proposal not found")
        elif proposal.status != "proposed":
            reasons.append(f"proposal is {proposal.status}, not proposed")
        else:
            needs, why = up.requires_explicit_approval(db, proposal)
            if needs:
                reasons.extend(why)
    else:
        if item.kind not in NEVER_BULK_KINDS:
            reasons.append(f"kind '{item.kind}' has no provably low-risk "
                           "bulk executor — stays pending")
    return {"eligible": not reasons, "reasons": reasons}


def approve_low_risk_pending(db: Session, owner: m.User | None = None,
                             dry_run: bool = False) -> dict:
    """Approve every pending item ``classify_bulk_eligibility`` clears;
    leave the rest pending with reasons. Each approval goes through
    ``decide_approval`` (execution dispatch + audit + notification),
    so nothing here bypasses the normal owner-board mechanism.
    Idempotent: decided items are never re-decided."""
    owner = _owner_user(db, owner)
    if owner is None:
        return {"approved": [], "still_pending": [], "dry_run": dry_run,
                "note": "owner account not registered; nothing approved"}
    rows = (db.query(m.ApprovalItem)
            .filter(m.ApprovalItem.status == "pending")
            .order_by(m.ApprovalItem.created_at.asc()).all())
    approved, still_pending = [], []
    for item in rows:
        verdict = classify_bulk_eligibility(db, item)
        entry = {"approval_item_id": str(item.id), "title": item.title,
                 "kind": item.kind, "risk": item.risk}
        if not verdict["eligible"]:
            still_pending.append({**entry, "reasons": verdict["reasons"]})
            continue
        if dry_run:
            approved.append({**entry, "dry_run": True,
                             "would_execute_via": "decide_approval"})
            continue
        try:
            result = decide_approval(db, owner, item, "approved")
            approved.append({**entry, "execution": result["execution"]})
        except HTTPException as exc:
            db.rollback()
            still_pending.append({**entry, "reasons": [
                f"approval refused ({exc.status_code}): {exc.detail}"]})
    if approved and not dry_run:
        notify_owner(
            db, f"Low-risk approvals executed: {len(approved)}",
            "; ".join(a["title"] for a in approved)[:1500]
            + f". {len(still_pending)} item(s) stay pending "
              "(hard-bound or not provably low-risk).", owner=owner)
    return {"approved": approved, "still_pending": still_pending,
            "dry_run": dry_run,
            "note": ("Only provably low-risk items were approved; "
                     "hard-bound items stay pending for explicit "
                     "per-item owner approval.")}
