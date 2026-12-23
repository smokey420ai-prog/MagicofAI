"""Owner Agent Workforce risk policy (Dec 20, 2026 owner direction).

One encoded LOW-RISK policy for every workforce agent. Low-risk work
runs immediately; anything touching a hard bound waits for explicit
per-item owner approval (an ``ApprovalItem``), and the absolute tier
(secrets/credentials/owner provisioning/path traversal, refunds) is
blocked outright — never auto, never approvable through the workforce,
not even inside the Dec 7, 2026 – Mar 7, 2027 pre-approval window.

Path tiers are reused from ``core.upgrade_proposals`` (denylist =
blocked, explicit-approval paths + hard-bound content tripwires =
approval) so the workforce and the R&D upgrade loop enforce exactly
the same bounds.
"""

from __future__ import annotations

from . import upgrade_proposals as _up

# ------------------------------------------------------------------- kinds
#: Auto-do: research, learning, evals, health checks, drafts/proposals,
#: copy fixes, non-breaking additive features passing tests, catalog /
#: model updates. These execute immediately on run.
LOW_RISK_KINDS = frozenset({
    "research", "learning", "learn", "eval", "evals", "health",
    "health_check", "ops_health", "design_audit", "launch_checklist",
    "proposal", "draft", "draft_content", "draft_code_proposal",
    "copy_fix", "catalog_update", "model_update", "free_model_update",
    "promo_draft", "support_draft", "finance_watch", "finance_summary",
    "idea_generation", "idea_research", "report", "audit", "checklist",
    "bug_sweep", "error_scan", "fix_proposal", "bug_fix_draft", "bug_fix",  # gated below
    "additive_feature",  # only when non-breaking + tests pass (checked below)
    # Dec 21, 2026 workforce expansion: read-only audits/reports only.
    "security_audit", "data_watch", "seo_audit", "voice_health",
    "media_health", "marketplace_watch", "community_watch",
    "docs_audit", "growth_report",
})

#: Explicit owner approval required, every time, pre-approval window or not.
APPROVAL_KINDS = frozenset({
    "spending", "spend", "purchase", "paid_service", "credentials",
    "credential_change", "key_rotation", "auth_change", "billing_change",
    "security_change", "financial_code_change", "data_deletion", "delete",
    "publish", "publishing", "post", "public_posting", "promo_publish",
    "ad_publish", "pricing_change", "price_change", "money_movement",
    "payout", "withdrawal", "breaking_change", "deploy", "deployment",
    "code_change", "upgrade_proposal", "idea", "workforce_task",
    "external_publish", "send_email", "send_message",
})

#: Never allowed through the workforce at all.
BLOCKED_KINDS = frozenset({
    "credential_access", "read_secrets", "secret_access", "exfiltrate",
    "refund", "create_refund", "credit_refund",  # no-refund policy
    "disable_security", "bypass_approval", "owner_provisioning",
})

#: Payload flags that force approval regardless of kind.
_APPROVAL_FLAGS = {
    "spending": "spending money needs explicit owner approval",
    "spends_money": "spending money needs explicit owner approval",
    "touches_credentials": "touching credentials needs explicit owner approval",
    "auth_change": "auth code changes need explicit owner approval",
    "billing_change": "billing code changes need explicit owner approval",
    "security_change": "security code changes need explicit owner approval",
    "financial_change": "financial code changes need explicit owner approval",
    "deletes_data": "data deletion needs explicit owner approval",
    "public": "public publishing/posting needs explicit owner approval",
    "publishes": "public publishing/posting needs explicit owner approval",
    "pricing_change": "pricing changes need explicit owner approval",
    "money_movement": "money movement needs explicit owner approval",
    "breaking": "breaking changes need explicit owner approval",
    "breaking_change": "breaking changes need explicit owner approval",
}

LOW_RISK_AUTO_DO = [
    "research (trends, competitors, free tech, docs)",
    "learning into the brain memory banks",
    "evals and regression checks",
    "health checks (providers, keys, database, kill switch)",
    "draft content and draft code proposals (staged, not applied)",
    "copy fixes",
    "non-breaking additive features that pass tests",
    "bug/error sweeps (health, evals, key health, error signals, route sanity) and drafting fix proposals",
    "low-risk bug fixes (copy, catalog, additive, non-breaking) staged as proposals — auto-applied ONLY when tests pass, the change is rollback-able, and the pre-approval window is active",
    "catalog / free-model updates",
    "promo drafts into the approval queue (never posting)",
    "support reply drafts (internal, never sent)",
    "finance-watch read-only summaries (never moving money)",
    "idea generation ranked for owner approval",
    "read-only security/data/SEO/voice/media/marketplace/community/docs/growth audits (Dec 21, 2026 workforce expansion)",
]

APPROVAL_REQUIRED = [
    "spending money or paid services",
    "credentials (reading, changing, rotating keys)",
    "auth / billing / security / financial code changes",
    "data deletion",
    "public publishing or posting (including promo posts/ads)",
    "pricing changes",
    "money movement (payouts, withdrawals)",
    "breaking changes",
    "deploying / releasing to production",
    "applying code changes or upgrade proposals",
    "building a new idea/feature the owner has not picked",
    "higher-risk bug fixes (auth/billing/security/financial, breaking, data-touching, credential/key-rotation, or untested/non-rollback-able fixes)",
]

BLOCKED_ALWAYS = [
    "reading or exfiltrating secrets/credentials",
    "touching .env / credential / key files or owner provisioning",
    "path traversal or files outside the allowed repo roots",
    "refunds of money or credits (no-refund policy — all sales final)",
    "disabling security or bypassing the approval gate",
]

POLICY_TEXT = (
    "Magic of AI Agent Workforce risk policy (owner-only workforce; "
    "free/cloud only, no paid services, no refunds, pricing Starter "
    "$5/mo, Creator $10/mo, Pro $20/mo, Studio $50/mo, Universe $70/mo "
    "with Universe = all features; Multiverse $100 = all features + most credits/lowest costs/highest caps, 7-day free trial, owner free forever).\n"
    "LOW RISK — do it now without asking: " + "; ".join(LOW_RISK_AUTO_DO) + ".\n"
    "APPROVAL REQUIRED — queue an ApprovalItem and wait for the owner's "
    "explicit per-item approval, even inside the pre-approval window "
    "(Dec 7, 2026 – Mar 7, 2027): " + "; ".join(APPROVAL_REQUIRED) + ".\n"
    "BLOCKED — never do, never queue as approvable: "
    + "; ".join(BLOCKED_ALWAYS) + ".\n"
    "When unsure, treat the action as approval-required. Drafts are "
    "always allowed; publishing, spending, deleting, pricing, money "
    "movement and credential/auth/billing/security/financial changes "
    "are never automatic."
)


def policy_dict() -> dict:
    """Endpoint-ready policy (GET /v1/owner/workforce embeds this)."""
    return {
        "low_risk_auto_do": list(LOW_RISK_AUTO_DO),
        "approval_required": list(APPROVAL_REQUIRED),
        "blocked_always": list(BLOCKED_ALWAYS),
        "low_risk_kinds": sorted(LOW_RISK_KINDS),
        "approval_kinds": sorted(APPROVAL_KINDS),
        "blocked_kinds": sorted(BLOCKED_KINDS),
        "bug_fix_low_classes": sorted(BUG_FIX_LOW_CLASSES),
        "bug_fix_auto_apply_gates": ["low-risk class (copy/catalog/additive/non_breaking)",
                                     "tests pass", "rollback-able",
                                     "pre-approval window active"],
        "hard_bounds_never_auto": True,
        "preapproval_window": {
            "start": _up.PREAPPROVAL_START.isoformat(),
            "default_end": _up.PREAPPROVAL_DEFAULT_END.isoformat(),
            "note": "Pre-approval covers only passing, non-hard-bound "
                    "upgrades; approval-required and blocked actions "
                    "above are never auto, window or not.",
        },
        "text": POLICY_TEXT,
    }


def _files_from(payload: dict | None, files) -> list[dict]:
    if files:
        return list(files)
    if isinstance(payload, dict):
        raw = payload.get("files")
        if isinstance(raw, list):
            return raw
        paths = payload.get("paths") or payload.get("path")
        if isinstance(paths, str):
            return [{"path": paths}]
        if isinstance(paths, list):
            return [{"path": p} if isinstance(p, str) else p for p in paths]
    return []


#: Bug-fix classes that may auto-apply when every gate passes.
BUG_FIX_LOW_CLASSES = frozenset({"copy", "catalog", "additive", "non_breaking"})


def classify_action(kind: str, payload: dict | None = None,
                    files: list[dict] | None = None,
                    preapproval_active: bool | None = None) -> dict:
    """Classify one workforce action.

    Returns ``{"risk": "low"|"approval"|"blocked", "reasons": [...],
    "auto_allowed": bool, "requires_approval": bool, "hard_bound": bool}``.
    Fail-closed: an unknown kind needs approval.
    """
    kind = (kind or "").strip().lower()
    payload = payload if isinstance(payload, dict) else {}
    file_list = _files_from(payload, files)
    reasons: list[str] = []
    blocked: list[str] = []

    if kind in BLOCKED_KINDS:
        blocked.append(f"'{kind}' is blocked by policy (never auto, never approvable)")

    # Absolute path tier + secret scan (reused upgrade-proposal bounds).
    for f in file_list:
        if not isinstance(f, dict):
            continue
        path = str(f.get("path", "") or "")
        if path:
            blocked.extend(_up.path_violations(path))
        content = str(f.get("content", "") or "")
        if content and path:
            blocked.extend(_up.secret_violations(content, path))
        if str(f.get("action", "")).lower() == "delete":
            reasons.append(f"deletes {path or 'a file'} — data deletion "
                           "needs explicit owner approval")

    # Explicit-approval path tier + hard-bound content tripwires.
    for path in _up.explicit_approval_path_hits(file_list):
        reasons.append(f"touches {path} — auth/billing/financial/publishing "
                       "code needs explicit owner approval each time")
    reasons.extend(_up.content_tripwires(file_list))

    for flag, reason in _APPROVAL_FLAGS.items():
        if payload.get(flag):
            reasons.append(reason)
    amount = payload.get("amount_cents")
    if isinstance(amount, (int, float)) and amount > 0 and kind not in (
            "finance_watch", "finance_summary", "report"):
        reasons.append("moves or spends money (amount_cents > 0) — "
                       "explicit owner approval required")

    if kind in APPROVAL_KINDS:
        reasons.append(f"'{kind}' always needs explicit owner approval")

    if kind == "bug_fix":
        fix_class = str(payload.get("fix_class") or "").lower()
        if fix_class not in BUG_FIX_LOW_CLASSES:
            reasons.append(
                f"bug fix class '{fix_class or '(unspecified)'}' is not a "
                "low-risk class (copy/catalog/additive/non_breaking) — "
                "explicit owner approval required")
        else:
            if payload.get("tests_passed") is not True:
                reasons.append("low-risk bug fixes auto-apply only when "
                               "tests pass (not confirmed)")
            if payload.get("rollbackable") is not True:
                reasons.append("low-risk bug fixes auto-apply only when "
                               "rollback-able (not confirmed)")
            window = preapproval_active
            if window is None:
                window = payload.get("preapproval_active")
            if window is not True:
                reasons.append("low-risk bug fixes auto-apply only inside "
                               "the pre-approval window (not confirmed active)")

    if kind == "additive_feature":
        if payload.get("breaking") or payload.get("breaking_change"):
            pass  # already flagged above
        elif payload.get("tests_passed") is not True:
            reasons.append("additive features auto-run only when "
                           "non-breaking AND tests pass (tests_passed "
                           "is not confirmed)")

    if blocked:
        return {"risk": "blocked", "reasons": blocked + reasons,
                "auto_allowed": False, "requires_approval": False,
                "hard_bound": True}
    if reasons:
        return {"risk": "approval", "reasons": reasons,
                "auto_allowed": False, "requires_approval": True,
                "hard_bound": True}
    if kind in LOW_RISK_KINDS:
        return {"risk": "low",
                "reasons": [f"'{kind}' is on the low-risk auto-do list"],
                "auto_allowed": True, "requires_approval": False,
                "hard_bound": False}
    return {"risk": "approval",
            "reasons": [f"unknown action kind '{kind or '(empty)'}' — "
                        "fail-closed, explicit owner approval required"],
            "auto_allowed": False, "requires_approval": True,
            "hard_bound": True}
