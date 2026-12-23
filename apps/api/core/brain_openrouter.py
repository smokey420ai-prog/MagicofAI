"""OpenRouter Core (id ``openrouter``, #25) — free-model variety.

One key for many ``:free`` models. The free roster is read from the
OpenRouter API (``GET /api/v1/models``, public) at runtime instead of
hard-coding models — through the motherboard's OpenRouter helpers
(one brain: provider HTTP lives on the motherboard, never in a core
module). Free level is 20 req/min, 50 req/day (published Dec 2026 —
re-check; limits change). The 1,000/day level only follows a one-time
$10 top-up — that costs money, so this build NEVER spends it and NEVER
builds on 1,000/day.

Usage today is counted from this app's own brain core runs (calls the
core actually made today), labelled as such — the provider's own
remaining quota is reported when the API returns it, never guessed.
"""
from __future__ import annotations

import datetime as dt

import db_models as m
from core import motherboard
from core.config import env_or_setting
from sqlalchemy.orm import Session

PUBLISHED_LIMIT = "Free models (:free): 20 req/min, 50 req/day free. 1,000/day only after a one-time $10 top-up — NOT spent by this build (published Dec 2026 — re-check; limits change)"


def _used_today(db: Session) -> int:
    start = dt.datetime.now(dt.timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    return db.query(m.BrainCoreRun).filter(
        m.BrainCoreRun.core == "openrouter",
        m.BrainCoreRun.started_at >= start).count()


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    # Free roster is read live through the motherboard (one brain).
    free_models, roster_error = motherboard.openrouter_free_models()
    used_today = _used_today(db)
    key = env_or_setting("OPENROUTER_API_KEY")
    key_present = bool(key)
    base = {
        "status": "needs_setup" if not key_present else "available",
        "key_present": key_present,
        "free_models": free_models,
        "free_models_error": roster_error,
        "used_today": used_today,
        "published_limit": PUBLISHED_LIMIT,
    }
    if not key_present:
        return {
            "openrouter": {**base,
                           "next_step": "Add a free OpenRouter API key in KeyForge (openrouter.ai — free :free models, no card) to enable the variety path. The free roster above was read live from the API."},
            "summary": "OpenRouter needs setup: no API key is configured (free roster read live).",
            "done": [f"Free model roster read live from OpenRouter ({len(free_models)} :free models)."] if free_models else [],
            "missing": ["OpenRouter API key (free) — add it in KeyForge."],
            "verification": "needs_setup",
        }
    # Default is the openrouter/free auto router (Dec 23, 2026
    # owner-approved switch: the previous z-ai/glm-5.3:free default
    # returned 429 in the health check while the router answered).
    # GLM stays the fallback when it is on the live roster.
    model = "openrouter/free"
    # The chat call goes through the motherboard (one brain) — this core
    # module holds no provider HTTP of its own.
    result = motherboard.openrouter_chat(model, prompt)
    if not result.get("ok") and "z-ai/glm-5.3:free" in free_models:
        fallback = motherboard.openrouter_chat("z-ai/glm-5.3:free", prompt)
        if fallback.get("ok"):
            model, result = "z-ai/glm-5.3:free", fallback
    if not result.get("ok"):
        if result.get("rate_limited"):
            return {"openrouter": {**base, "status": "degraded", "model": model,
                                   "error": result.get("error") or "HTTP 429 — free-tier rate limit reached (20/min or 50/day). No charge; wait and retry."},
                    "summary": "OpenRouter free-tier limit reached (HTTP 429).",
                    "done": [], "missing": ["Free-tier quota exhausted for now — retry later; the $10 top-up is NOT spent."],
                    "verification": "failed-with-details"}
        return {"openrouter": {**base, "status": "degraded", "model": model, "error": result.get("error")},
                "summary": f"OpenRouter call failed: {result.get('error')}",
                "done": [], "missing": [f"OpenRouter request failed: {result.get('error')}"],
                "verification": "failed-with-details"}
    text = result.get("text") or ""
    return {
        "openrouter": {**base, "model": model, "output": text[:4000],
                       "note": "Free :free model call — no money spent; free level is 50/day."},
        "summary": f"OpenRouter free model {model} answered.",
        "done": ["OpenRouter :free model answered with a real API call."],
        "missing": [],
        "verification": "verified-green",
    }
