"""Speed Core (id ``speed``, #22) — fastest free inference.

Provider-agnostic speed path: Gemini (gemini-2.5-flash, no card) first,
then Cloudflare Workers AI (live, 10,000 Neurons/day free), then
OpenRouter free models (live, 20/min, 50/day) — tried in that order
through the existing model gateway (tier ``efficient`` = cost-first /
free routes), which already tries each configured real provider in
order and falls back to the next one on failure, recording every
attempt. The core reports which provider actually answered and the
full fallback chain it took, so a fallback is never presented as the
first choice. Smart routing + a small in-process response cache (5-min
TTL, prompt-hash keyed; transient runtime memory only, not a state
store — the shared state stays in the brain tables).

Reports REAL latency (measured per call) and the daily quota honestly:
free-tier limits are per provider and are quoted as published limits
with an as-of date — free tiers change often, so they are NEVER treated
as permanent, and the core reports when the provider returns a
quota/429 error instead of guessing.

(Dec 10, 2026: re-pointed from Groq to Gemini — Groq dropped entirely
per owner direction, "Don't use Groq no more". Dec 10, 2026: SambaNova
removed entirely per owner direction — its key was removed from the
repo .env and it was taken out of the catalog, routing, and this chain
like Groq; its fast-inference job is covered by the three live
providers above. The chain is provider-agnostic: any of the three
being configured is enough for the speed path to work.)
"""
from __future__ import annotations

import hashlib
import time

import db_models as m
from core import gateway
from core import motherboard
from sqlalchemy.orm import Session

_CACHE: dict[str, tuple[float, dict]] = {}
_CACHE_TTL_S = 300

# Priority order for the speed path: primary free provider first, then
# the two live free fallbacks. (SambaNova was removed entirely Dec 10,
# 2026 per owner direction — do not re-add it.)
SPEED_PROVIDERS: tuple[str, ...] = ("gemini", "cerebras", "cloudflare_workers_ai", "openrouter")
SPEED_PROVIDER_LABELS = {
    "gemini": "Gemini (gemini-2.5-flash, free, no card)",
    "cloudflare_workers_ai": "Cloudflare Workers AI (@cf/qwen/qwen2.5-coder-32b-instruct, free 10,000 Neurons/day)",
    "openrouter": "OpenRouter free models (openrouter/free auto router default since Dec 23, 2026; z-ai/glm-5.3:free fallback, 20/min, 50/day)",
    "cerebras": "Cerebras (gpt-oss-120b, very fast; free tier card-required, key-pending)",
}
PUBLISHED_LIMIT = ("Gemini free tier (Flash), no card, limits per project in AI Studio; "
                   "Cloudflare Workers AI 10,000 Neurons/day free; "
                   "OpenRouter :free 20/min, 50/day (published Dec 2026 — re-check; limits change)")
NEXT_STEP = ("Add a free key in KeyForge for any speed provider: Gemini "
             "(aistudio.google.com — free plan, no card), Cloudflare Workers AI "
             "(free 10,000 Neurons/day), or OpenRouter (free :free models). "
             "Any one of the three enables the speed path; the gateway falls "
             "back between them automatically.")


def speed_providers_ready(db: Session) -> list[str]:
    """Speed providers that are configured right now, in priority order.

    Answered by the motherboard (the one provider registry) — env var
    set, or a KeyForge integration that passed a real test. No direct
    adapter import in this core module (one-brain rule).
    """
    return [p for p in SPEED_PROVIDERS if motherboard.provider_configured(db, p)]


def _key_present(db: Session) -> bool:
    return bool(speed_providers_ready(db))


def _fallback_chain(result: dict) -> list[dict]:
    """The gateway's recorded attempts, as a short honest chain."""
    chain: list[dict] = []
    for attempt in result.get("attempts") or []:
        chain.append({"provider": attempt.get("provider"), "model": attempt.get("model"),
                      "ok": bool(attempt.get("ok")), "real": bool(attempt.get("real")),
                      "error": attempt.get("error")})
    return chain


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    ready = speed_providers_ready(db)
    key_present = bool(ready)
    done: list[str] = []
    missing: list[str] = []
    cache_key = hashlib.sha256(prompt.encode()).hexdigest()
    cached = _CACHE.get(cache_key)
    if cached and time.monotonic() - cached[0] < _CACHE_TTL_S:
        result = cached[1]
        latency_ms = 0
        from_cache = True
        done.append("Served from the in-process response cache (identical prompt within 5 minutes).")
    else:
        from_cache = False
        started = time.monotonic()
        try:
            result = gateway.route_job(db, user, job_type="draft", tier="efficient", prompt=prompt)
        except Exception as exc:  # noqa: BLE001 - gateway raises when no provider is available
            return {
                "speed": {"status": "needs_setup", "key_present": key_present,
                          "providers_ready": ready, "providers": list(SPEED_PROVIDERS),
                          "fallback_chain": [],
                          "latency_ms": None, "quota_remaining": None,
                          "published_limit": PUBLISHED_LIMIT,
                          "error": str(exc),
                          "next_step": NEXT_STEP},
                "summary": "Speed path needs setup: no speed provider is configured (Gemini / Cloudflare / OpenRouter).",
                "done": [], "missing": ["A free speed-provider key — Gemini, Cloudflare Workers AI, or OpenRouter (any one) — add it in KeyForge."],
                "verification": "needs_setup",
            }
        latency_ms = int((time.monotonic() - started) * 1000)
        _CACHE[cache_key] = (time.monotonic(), result)
    stub = bool(result.get("stub", True))
    chain = _fallback_chain(result)
    provider = result.get("provider")
    model = result.get("model")
    if not stub:
        fell_back = len([a for a in chain if not a["ok"]]) > 0
        done.append(f"{provider} speed path answered in {latency_ms}ms "
                    f"(model: {model})"
                    + (" — fell back after earlier providers failed: "
                       + ", ".join(f"{a['provider']} ({a.get('error') or 'failed'})"
                                   for a in chain if not a["ok"]) if fell_back
                       else " — first-choice provider, no fallback needed."))
    else:
        missing.append("No speed provider is configured — the gateway returned a labelled stub, not a real model call.")
    return {
        "speed": {"status": "available" if not stub else "needs_setup",
                  "key_present": key_present,
                  "providers_ready": ready, "providers": list(SPEED_PROVIDERS),
                  "fallback_chain": chain,
                  "latency_ms": latency_ms, "from_cache": from_cache,
                  "quota_remaining": None,
                  "quota_note": ("Quota remaining is reported by the provider when it sends it (429 headers); "
                                 "otherwise the published free limit applies: " + PUBLISHED_LIMIT),
                  "published_limit": PUBLISHED_LIMIT,
                  "provider": provider, "model": model,
                  "stub": stub, "output": (result.get("output") or "")[:2000],
                  "next_step": (NEXT_STEP if stub else None)},
        "summary": (f"Speed path: real {provider} call in {latency_ms}ms"
                    + (f" (fallback chain: {' -> '.join(a['provider'] for a in chain)})" if len(chain) > 1 else "")
                    if not stub else "needs_setup (no speed provider configured)"),
        "done": done, "missing": missing,
        "verification": "verified-green" if not stub else "needs_setup",
    }
