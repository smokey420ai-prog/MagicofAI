"""Approval policy: what needs James, and what never does (Dec 23, 2026).

Three decisions:

- ``auto_credit`` — routine user activity paid for with the user's own
  credits (planet exploration, studio/tool/character/workflow runs,
  publishing their own creations, buying credit packs/subscriptions).
  Runs automatically; NEVER creates an owner approval / inbox item.
- ``owner_spend_approval`` — anything that would spend the OWNER's /
  platform's money: paid provider lanes beyond the free quota,
  top-ups, domains, ads, infra upgrades, payout transfers,
  withdrawals, refunds/manual payments, platform purchases or
  subscriptions. Queued via :func:`queue_owner_spend_approval` and
  NOT executed until James approves.
- ``owner_hard_bound`` — never pre-approved, each needs James's
  explicit say-so: credentials, auth/billing/security code changes,
  data deletion, public posting in James's name, pricing changes
  (plus legal/critical matters).

:func:`is_owner_inbox_item` is the inbox filter: only owner-spend /
payout / withdrawal / refund / security / legal / critical items (or
high-risk spend/hard-bound kinds) belong in James's inbox; routine
user activity never does.
"""
from __future__ import annotations

import re
from typing import Any

from sqlalchemy.orm import Session

import db_models as m

AUTO_CREDIT = "auto_credit"
OWNER_SPEND = "owner_spend_approval"
OWNER_HARD = "owner_hard_bound"

_HARD_KINDS = {
    "credential", "credentials", "credential_change", "api_key",
    "api_key_rotation", "secret", "password", "auth", "auth_change",
    "auth_code", "billing_code", "security", "security_code",
    "security_change", "data_deletion", "delete_data", "purge",
    "pricing", "pricing_change", "price_change",
    "public_posting_owner", "post_as_owner", "post_in_owner_name",
    "legal", "critical",
}
_SPEND_KINDS = {
    "owner_spend", "paid_provider", "provider_topup", "topup",
    "top_up", "domain", "domain_purchase", "ads", "ad_spend",
    "advertising", "infra_upgrade", "infrastructure_upgrade",
    "hosting_upgrade", "payout", "payout_transfer", "withdrawal",
    "refund", "manual_payment", "platform_purchase",
    "platform_subscription", "purchase", "subscription_purchase",
}
_AUTO_KINDS = {
    "planet_explore", "planet_explored", "studio_job", "studio",
    "tool", "tool_run", "real_tool", "creator_tool", "character",
    "workflow", "workflow_plan", "publish", "publish_creation",
    "generation", "maker", "chat", "search", "credit_pack_purchase",
    "user_subscription", "subscription",  # user buying their own plan
}

# (pattern, reason) — checked hard-bound first, then owner-spend.
_HARD_PATTERNS = [
    (r"\b(api[_ ]?keys?|credentials?|passwords?|secrets?|tokens?)\b.*\b(rotate|change|create|delete|revoke|share|expose|install)\b"
     r"|\b(rotate|change|revoke)\b.*\b(api[_ ]?keys?|credentials?|passwords?|secrets?)\b"
     r"|\bcredential",
     "Credentials are a hard bound: only James handles secrets."),
    (r"\b(auth|billing|security|payment)[_ ]?(code|logic|flow)?\b.*\b(change|modify|edit|rewrite|deploy)\b"
     r"|\b(change|modify|edit|rewrite)\b.*\b(auth|billing|security)\b",
     "Auth/billing/security code changes are a hard bound."),
    (r"\b(delete|purge|wipe|drop|erase)\b.*\b(data|database|users?|accounts?|records?|table)\b"
     r"|\bdata[_ ]deletion\b",
     "Data deletion is a hard bound."),
    (r"\b(post|publish|tweet|announce)\b.*\b(as james|in james'?s name|as owner|in owner'?s name|james'?s name)\b",
     "Public posting in James's name is a hard bound."),
    (r"\b(pricing|price|prices)\b.*\b(change|raise|lower|update|set)\b"
     r"|\b(change|raise|lower|update)\b.*\b(pricing|prices?)\b"
     r"|\bpricing[_ ]change\b",
     "Pricing changes are a hard bound."),
]
_SPEND_PATTERNS = [
    (r"\bpaid[_ ]?(provider|lane|api|model|tier)\b|\bbeyond (the )?free (quota|tier|limit)\b"
     r"|\bfree quota (exhausted|exceeded|used up)\b",
     "Paid provider lane beyond the free quota spends owner money."),
    (r"\btop[_ -]?up\b|\badd (funds|balance|credits) to (the )?(provider|account)\b",
     "Provider top-ups spend owner money."),
    (r"\b(buy|purchase|register|renew)\b.*\bdomain\b|\bdomain[_ ]purchase\b",
     "Domain purchases spend owner money."),
    (r"\bad[_ ]?spend\b|\b(buy|run|launch)\b.*\bads?\b|\badvertis\w* (campaign|budget|spend)\b",
     "Advertising spends owner money."),
    (r"\b(infra|infrastructure|hosting|server|vercel|database)\b.*\bupgrade\b"
     r"|\bupgrade\b.*\b(infra|hosting|server|plan)\b.*\b(paid|pro|premium)\b",
     "Infrastructure upgrades spend owner money."),
    (r"\bpayout\b|\bwithdraw\w*\b|\btransfer\b.*\b(earnings|funds|money|balance)\b",
     "Payouts/withdrawals move owner money and need his approval."),
    (r"\brefund\b|\bmanual payment\b|\bpay (out|the|a) (user|creator|invoice|bill)\b",
     "Refunds/manual payments move owner money."),
    (r"\b(platform|owner|business)\b.*\b(purchase|subscription|buy)\b"
     r"|\b(buy|purchase|subscribe to)\b.*\b(for the platform|for magic of ai|saas|service plan)\b",
     "Platform purchases/subscriptions spend owner money."),
]
_AUTO_PATTERNS = [
    (r"\bplanet\b.*\b(explor\w*|visit\w*|open\w*)\b|\bexplor\w*\b.*\bplanet\b",
     "User planet exploration is credit-paid user activity."),
    (r"\b(studio|tool|character|workflow|maker|generation|publish\w*)\b",
     "Credit-paid studio/tool/character/workflow/publish activity."),
]


def _fields(action: Any) -> tuple[str, str, dict]:
    """(kind, searchable text, raw dict) from a dict or string action."""
    if isinstance(action, str):
        return "", action.lower(), {}
    if isinstance(action, dict):
        kind = str(action.get("kind") or action.get("type")
                   or action.get("action") or "").strip().lower()
        parts = [kind]
        for key in ("title", "description", "purpose", "detail",
                    "name", "lane", "provider", "context"):
            val = action.get(key)
            if isinstance(val, str):
                parts.append(val)
            elif isinstance(val, dict):
                parts.extend(str(v) for v in val.values()
                             if isinstance(v, (str, int, float)))
        return kind, " ".join(parts).lower(), action
    # Object with attributes (e.g. an ApprovalItem-like row).
    kind = str(getattr(action, "kind", "") or "").strip().lower()
    text = f"{kind} {getattr(action, 'title', '') or ''} " \
           f"{getattr(action, 'detail', '') or ''}".lower()
    return kind, text, {}


def classify(action: Any) -> dict:
    """Classify an action dict/str into an approval decision.

    Returns ``{decision, reason}`` where decision is one of
    ``auto_credit`` | ``owner_spend_approval`` | ``owner_hard_bound``.
    """
    kind, text, raw = _fields(action)
    credit_paid = bool(raw.get("credit_paid") or raw.get("paid_by_credits")
                       or str(raw.get("paid_by") or "").lower()
                       in ("credits", "user_credits", "user"))
    payer = str(raw.get("payer") or raw.get("funding") or "").lower()
    owner_pays = payer in ("owner", "platform", "business") \
        or bool(raw.get("owner_spend") or raw.get("spends_owner_money"))
    cost = raw.get("estimated_cost_cents") or raw.get("cost_cents") or 0
    try:
        cost = int(cost)
    except (TypeError, ValueError):
        cost = 0

    # 1) Hard bounds win over everything (even credit-paid framing),
    #    except a plain user publish of their own creation.
    if kind in _HARD_KINDS:
        return {"decision": OWNER_HARD,
                "reason": f"'{kind}' is an owner hard bound; it needs "
                          "James's explicit approval and is never "
                          "pre-approved."}
    for pattern, reason in _HARD_PATTERNS:
        if re.search(pattern, text):
            return {"decision": OWNER_HARD, "reason": reason}

    # 2) Owner money: explicit flags, spend kinds, spend keywords.
    #    A user buying their own credits/subscription is NOT this —
    #    that money flows TO the owner.
    user_pays_self = kind in ("credit_pack_purchase", "user_subscription") \
        or bool(re.search(r"\buser\b.*\b(buy\w*|purchas\w*)\b.*\b(credit|subscription|plan)\b", text))
    if owner_pays or (kind in _SPEND_KINDS and not user_pays_self):
        return {"decision": OWNER_SPEND,
                "reason": "This spends owner/platform money; queue it "
                          "for James's approval and do not execute it."}
    if not user_pays_self:
        for pattern, reason in _SPEND_PATTERNS:
            if re.search(pattern, text):
                return {"decision": OWNER_SPEND, "reason": reason}
    if cost > 0 and not credit_paid and not user_pays_self:
        return {"decision": OWNER_SPEND,
                "reason": f"Estimated cost {cost} cents is not marked "
                          "credit-paid, so it is treated as owner spend "
                          "needing James's approval."}

    # 3) Routine credit-paid user activity: automatic, no inbox item.
    if credit_paid or kind in _AUTO_KINDS or user_pays_self:
        return {"decision": AUTO_CREDIT,
                "reason": "Credit-paid user activity runs automatically "
                          "on the user's credits; no owner approval."}
    for pattern, reason in _AUTO_PATTERNS:
        if re.search(pattern, text):
            return {"decision": AUTO_CREDIT, "reason": reason}
    return {"decision": AUTO_CREDIT,
            "reason": "No owner money or hard bound involved; routine "
                      "activity needs no owner approval."}


def queue_owner_spend_approval(db: Session, *, title: str,
                               estimated_cost_cents: int, purpose: str,
                               context: dict | None = None) -> str:
    """Queue ONE pending owner_spend ApprovalItem; never executes it.

    Returns the approval item id (str). Risk scales with amount:
    <$10 low, <$100 medium, otherwise high.
    """
    cost = max(0, int(estimated_cost_cents or 0))
    risk = "low" if cost < 1000 else "medium" if cost < 10000 else "high"
    ctx = dict(context or {})
    free_alternative = ctx.pop(
        "free_alternative",
        "Stay on the free tier/quota or defer this until James "
        "approves; the paid lane is not executed meanwhile.")
    item = m.ApprovalItem(
        title=(title or "Owner spend approval")[:255],
        kind="owner_spend",
        status="pending",
        risk=risk,
        detail=(purpose or "")[:2000] or None,
        payload={
            "decision": OWNER_SPEND,
            "estimated_cost_cents": cost,
            "purpose": purpose,
            "context": ctx,
            "free_alternative": free_alternative,
            "executed": False,
        },
        requested_by="approval_policy",
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return str(item.id)


_INBOX_KINDS = {"owner_spend", "payout", "withdrawal", "refund",
                "security", "legal", "critical"}
_HIGH_RISK_INBOX_KINDS = _INBOX_KINDS | _HARD_KINDS | _SPEND_KINDS


def is_owner_inbox_item(item: Any) -> bool:
    """True only for spend/payout/withdrawal/refund/security/legal/
    critical items, or high-risk spend/hard-bound kinds. Routine user
    activity (planet/studio/tool/publish/...) is never inbox-worthy."""
    if isinstance(item, dict):
        kind = str(item.get("kind") or "").strip().lower()
        risk = str(item.get("risk") or "").strip().lower()
    else:
        kind = str(getattr(item, "kind", "") or "").strip().lower()
        risk = str(getattr(item, "risk", "") or "").strip().lower()
    if kind in _INBOX_KINDS:
        return True
    return risk == "high" and kind in _HIGH_RISK_INBOX_KINDS
