"""Long-Context Core (id ``long_context``, #23) — Gemini free tier.

Built on the Gemini free tier (Flash / Flash-Lite, up to 1M-token
context) through the motherboard's provider registry — the core never
imports a provider adapter directly (one brain, one registry).
Context size is reported as a measured estimate (characters / 4,
labelled as an estimate) — never claimed as an exact token count.

Honest catch, labelled on every result: free-tier prompts may be used
by Google to improve its products (published Gemini free-tier terms,
Dec 2026). The core says so plainly; the owner can switch to the local
models core (Ollama) for private long context.
"""
from __future__ import annotations

import db_models as m
from core import motherboard
from sqlalchemy.orm import Session

CATCH = "Free-tier prompts may be used by Google to improve its products (published Gemini free-tier terms, Dec 2026). Use the Local Models core (Ollama) for private long context."
PUBLISHED_LIMIT = "Gemini free tier: Flash / Flash-Lite models, up to 1M-token context, per-model quotas, no card (published Dec 2026 — re-check; limits change)"


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    # Gemini is reached ONLY through the motherboard (one brain, one
    # provider registry) — no direct adapter import in this core module.
    key_present = motherboard.provider_configured(db, "gemini")
    context_tokens = max(len(prompt) // 4, 1)
    if not key_present:
        return {
            "long_context": {"status": "needs_setup", "key_present": False,
                             "context_tokens": context_tokens, "model": "gemini-3.5-flash-lite",
                             "published_limit": PUBLISHED_LIMIT, "catch": CATCH,
                             "next_step": "Add a free Gemini API key in KeyForge (ai.google.dev — free tier, no card) to enable long-context work."},
            "summary": "Long-context path needs setup: no Gemini key is configured.",
            "done": [], "missing": ["Gemini API key (free tier, no card) — add it in KeyForge."],
            "verification": "needs_setup",
        }
    try:
        result = motherboard.generate_text("gemini", prompt, model="gemini-3.5-flash-lite")
    except Exception as exc:  # noqa: BLE001
        return {
            "long_context": {"status": "degraded", "key_present": True, "context_tokens": context_tokens,
                             "model": "gemini-3.5-flash-lite", "published_limit": PUBLISHED_LIMIT, "catch": CATCH,
                             "error": str(exc)},
            "summary": f"Gemini call failed: {exc}",
            "done": [], "missing": [f"Gemini request failed: {exc}"],
            "verification": "failed-with-details",
        }
    return {
        "long_context": {"status": "available", "key_present": True,
                         "context_tokens": context_tokens, "model": result.model,
                         "provider": result.provider, "latency_ms": result.latency_ms,
                         "published_limit": PUBLISHED_LIMIT, "catch": CATCH,
                         "output": (result.text or "")[:4000],
                         "usage": result.usage},
        "summary": f"Gemini long-context call succeeded (model {result.model}, ~{context_tokens} context tokens, {result.latency_ms}ms).",
        "done": ["Gemini free-tier long-context call completed with a real provider response."],
        "missing": [],
        "verification": "verified-green",
    }
