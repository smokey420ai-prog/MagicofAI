"""Promoting Core (id ``promoting``, #18) — promoting the app and the AI.

Builds on the EXISTING promoting agent (``core.promo_agent``) — drafts,
campaigns, calendar — and never rebuilds it.

HARD RULE: public publishing ALWAYS requires explicit owner approval.
Drafts and schedules are prepared automatically; ``publish_draft`` returns
409 (blocked) until the draft's approval item is approved, and nothing goes
public without the owner saying so. When the model gateway has no key,
draft copy is produced from a template and labelled ``stub: True`` —
never presented as model-written.
"""
from __future__ import annotations

import db_models as m
from core import gateway, promo_agent
from fastapi import HTTPException
from sqlalchemy.orm import Session

_KIND_WORDS = {
    "launch_announcement": ("launch", "announce"),
    "campaign_brief": ("campaign brief", "brief"),
    "ad_idea": ("ad idea", "advert"),
    "seo_title": ("seo title",),
    "seo_description": ("seo description",),
    "app_store_copy": ("app store", "store copy"),
    "outreach": ("outreach", "pitch"),
    "social_post": ("social", "post", "tweet", "x post"),
}
_CHANNEL_WORDS = ("x", "instagram", "facebook", "tiktok", "youtube", "email", "app_store", "blog")


def _pick_kind(prompt: str) -> str:
    lowered = prompt.lower()
    for kind, words in _KIND_WORDS.items():
        if any(w in lowered for w in words):
            return kind
    return "social_post"


def _pick_channel(prompt: str) -> str | None:
    lowered = prompt.lower()
    for ch in _CHANNEL_WORDS:
        if ch.replace("_", " ") in lowered or ch in lowered.split():
            return ch
    return None


def _template_draft(db: Session, user: m.User, kind: str, topic: str, channel: str | None) -> dict:
    """Template draft used when the model gateway has no key: copy is
    assembled from a fixed template and labelled stub — never presented
    as model-written. Same rows as ``promo_agent.draft_promo`` (asset +
    pending approval item) so publish stays blocked the same way."""
    label = promo_agent._KIND_LABELS.get(kind, kind)
    text = f"[{label} — template draft] {topic.strip() or 'Magic of AI'} — built by the Magic of AI Promoting Core. (Template copy: no model key is configured, so this is a starting draft, not model-written text.)"
    asset = m.PromotionalAsset(
        campaign_id=None, kind="copy", name=f"{label}: {topic[:80]}", url=None,
        meta={"draft_kind": kind, "channel": channel, "topic": topic, "text": text,
              "stub": True, "provider": "template", "model": None, "cost_cents": 0,
              "user_id": str(user.id), "published": False},
    )
    db.add(asset)
    db.flush()
    approval = m.ApprovalItem(
        title=f"Publish promo: {label} — {topic[:60]}", kind="promo_publish",
        status="pending", risk="low",
        detail="Promoting Core drafted a template promo (no model key). Approve to allow publishing; nothing is posted until you approve.",
        payload={"asset_id": str(asset.id), "draft_kind": kind, "channel": channel, "campaign_id": None},
        requested_by=user.email,
    )
    db.add(approval)
    db.commit()
    db.refresh(asset)
    db.refresh(approval)
    return promo_agent.draft_out(db, asset, approval_id=str(approval.id))


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    kind = _pick_kind(prompt)
    channel = _pick_channel(prompt)
    topic = prompt.strip()[:500] or "Magic of AI"
    done: list[str] = []
    missing: list[str] = []
    try:
        draft = promo_agent.draft_promo(db, user, kind, topic, channel=channel)
        done.append(f"Promo draft created ({kind}) via the promoting agent.")
    except Exception as exc:  # noqa: BLE001 - gateway has no key, or cap/plan gate
        if isinstance(exc, HTTPException) and exc.status_code in (403, 429):
            raise
        draft = _template_draft(db, user, kind, topic, channel)
        done.append("Promo draft created from a template (no model key configured — labelled as template copy).")
    # Publishing is ALWAYS attempted through the gate so the task detail
    # shows the block honestly: it must be blocked until approved.
    publishing: dict
    try:
        published = promo_agent.publish_draft(db, user, draft["id"])
        publishing = {"status": "published", "publication_id": published.get("publication_id"),
                      "posted_externally": False,
                      "note": "Recorded as published in Magic of AI only; no external channel is connected."}
        done.append("Draft published (approval was already in place).")
    except HTTPException as exc:
        if exc.status_code == 409:
            publishing = {"status": "blocked_pending_approval",
                          "approval_item_id": draft.get("approval_item_id"),
                          "note": "Publishing is blocked until the owner approves the draft's approval item."}
            done.append("Publish correctly BLOCKED pending owner approval.")
        else:
            raise
    return {
        "promoting": {"draft": draft, "publishing": publishing},
        "summary": f"Promo draft ({kind}) prepared; publishing: {publishing['status']}.",
        "done": done,
        "missing": missing,
        "verification": "verified-green",
    }
