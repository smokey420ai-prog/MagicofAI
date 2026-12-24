# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""The big AI Motherboard — the central substrate all cores plug into.

One module, one registry: every core plugs into the motherboard, and
the motherboard exposes one status view — what is plugged in, what is
live, which provider each core is using, which keys are missing, and
what each missing key would unlock (via KeyForge). The brain panel
shows the motherboard at the center with all cores around it.

The motherboard is the single place where a new AI technology gets
added: research it, wire its adapter into the motherboard, and every
core can then use it. Every technology, source, and license is
recorded in docs/INTELLIGENCE-SOURCES.md (§17 free tiers, §18
motherboard technologies).

ONE CENTRAL BRAIN (Dec 8, 2026 consolidation): there is exactly one
brain. All 72 cores AND all brands (every provider/technology above
plus every KeyForge integration) combine into this one motherboard —
no separate brains, no parallel brains, no core with its own private
intelligence. The Brain Core (core/brain.py) is the single front door
and the single intelligence: every request, job, generation, and
decision flows through it, and every core reaches providers ONLY
through this module's registry below (``provider_configured`` /
``generate_text`` / ``probe`` / the OpenRouter helpers) or through the
shared model gateway (core/gateway.py, itself part of this substrate).
No core module imports a provider adapter directly — the adapters live
here and in the gateway, nowhere else. Free-tier limits are quoted as
published Dec 2026 and re-checked at runtime via KeyForge/provider
status — never hard-coded as permanent.

The streaming research feed (core/brain_research_stream.py) keeps this
registry current: every 2-hour cycle plus on-demand, the Research core
+ R&D agents research new AI technology online and stream findings in
here. HONEST LIMIT: the stream is a scheduled research feed (2-hour
cycle + on-demand), not a literal second-by-second feed of the whole
internet.

Substrate (shared intelligence, all real, all already built):
- model gateway + smart routing (core/gateway.py — Gemini free default)
- RAG + canon graph (core/rag.py, canon graph)
- long-term memory (core/knowledge.py)
- NEXUS durable jobs (core/nexus.py)
- KeyForge integration status (core/keyforge.py)
- cost ledger (LedgerEntry)
- rules engine (core/rules.py)
- the 2-hour self-update cycle scheduler (core/brain_cycle.py)
"""
from __future__ import annotations

import db_models as m
import httpx
from core.config import env_or_setting
from core.providers import (CloudflareAdapter, GeminiAdapter, NvidiaNimAdapter,
                            OpenRouterAdapter)
from sqlalchemy.orm import Session

# Every technology on the motherboard, with source + license.
# Free-tier limits are quoted as published Dec 2026 and re-checked at
# runtime via KeyForge/provider status — never hard-coded as permanent.
TECHNOLOGIES = [
    {"name": "Google Gemini API (Flash / Flash-Lite)", "provider": "google_ai", "kind": "text + vision + long context",
     "source": "https://ai.google.dev — free tier, no card",
     "license": "Google AI free-tier terms",
     "limit": "Up to 1M-token context", "catch": "Free-tier prompts may be used to improve Google products."},
    {"name": "Cloud Network models (OpenRouter / Cloudflare / Cohere / Pollinations)", "provider": "cloud_network", "kind": "cloud models",
     "source": "Cloud providers only — no device needs to be connected (Dec 19, 2026)",
     "license": "Per-provider terms; free tiers",
     "limit": "All inference runs in the cloud; data in Neon; hosting on Vercel."},
    {"name": "OpenRouter free models (:free)", "provider": "openrouter", "kind": "model variety",
     "source": "https://openrouter.ai — free models, no card",
     "license": "OpenRouter terms; per-model licenses vary",
     "limit": "20 req/min, 50 req/day free. 1,000/day only after a one-time $10 top-up — NOT spent by this build. Roster read live; 11 :free models verified Dec 10, 2026."},
    {"name": "NVIDIA NIM (prototyping)", "provider": "nvidia-nim", "kind": "text inference",
     "source": "https://build.nvidia.com — free for prototyping, no card",
     "license": "NVIDIA NIM trial terms (testing/evaluation only — NOT production)",
     "limit": "Up to 40 RPM, 10,000 req/day; phone verification required. Model list verified live (33 models) Dec 10, 2026."},
    {"name": "Pollinations.ai", "provider": "pollinations", "kind": "image generation",
     "source": "https://pollinations.ai — free, no key, no account",
     "license": "Pollinations terms (MIT-licensed generation API)",
     "limit": "Classic API (keyless): images one at a time ≥45s apart; text ≤100 replies/day, ≤1,500 tokens/reply; free images JPEG ≤768×768 with logo. Keyed API needs Pollen credits."},
    {"name": "AI Horde", "provider": "ai_horde", "kind": "image generation",
     "source": "https://aihorde.net — free, anonymous",
     "license": "AI Horde terms; Stable Diffusion model licenses",
     "limit": "Free anonymous image gen (SD models), slow."},
    {"name": "Kokoro TTS", "provider": "kokoro", "kind": "text-to-speech",
     "source": "https://github.com/hexgrad/Kokoro-82M — open source, 82M params",
     "license": "Apache 2.0 (Kokoro-82M)",
     "limit": "Offline, CPU, commercial-safe."},
    {"name": "faster-whisper", "provider": "faster-whisper", "kind": "speech-to-text",
     "source": "https://github.com/SYSTRAN/faster-whisper — open source",
     "license": "MIT",
     "limit": "Local STT, free."},
    {"name": "Edge TTS (Microsoft)", "provider": "edge_tts", "kind": "text-to-speech",
     "source": "https://www.microsoft.com/en-us/edge — Microsoft Edge read-aloud service, free, no key",
     "license": "Microsoft service terms",
     "limit": "Free, no key, 400+ neural voices. Commercial status uncertain — Microsoft Q&A says commercial use needs an Azure subscription; personal/prototype use only."},
    {"name": "Chatterbox (RETIRED Aug 2026)", "provider": "chatterbox", "kind": "voice cloning",
     "source": "https://github.com/resemble-ai/chatterbox — MIT-licensed, retired Aug 2026, no updates/support",
     "license": "MIT (archived)",
     "limit": "DO NOT BUILD ON — retired. Evaluation replacement: Qwen3-TTS (Apache-2.0, 3s voice cloning, streaming) — not wired yet."},
    {"name": "Tavily", "provider": "tavily", "kind": "web search / research",
     "source": "https://tavily.com — 1,000 free credits/month",
     "license": "Tavily free-plan terms",
     "limit": "1,000 free credits/month, no card."},
    {"name": "Cloudflare Workers AI", "provider": "cloudflare_workers_ai", "kind": "serverless inference",
     "source": "https://developers.cloudflare.com/workers-ai — free tier",
     "license": "Cloudflare terms",
     "limit": "10,000 Neurons/day free."},
    {"name": "Browser CPU Canvas/WebM motion", "provider": "browser_cpu", "kind": "animated video render",
     "source": "In-app Starframe Cinema / CPU Studio (Canvas captureStream + MediaRecorder)",
     "license": "Your rendered WebM is yours; source media keeps its own license",
     "limit": "Animated Ken Burns WebM on device CPU; no server assembly bundled, no GPU required. FFmpeg.wasm queued only if size/licence/performance prove out."},
]

# Dec 23, 2026 evolution: bigger motherboard orchestration layers.
# Owner-only substrate; public surfaces never see this architecture.
ORCHESTRATION_LAYERS = [
    {"id": "core_registry", "name": "Core registry (72 cores)",
     "module": "core/brain_cores/__init__.py + core/blueprint.py",
     "note": "Every core plugs in here; counts derive from code, never copy."},
    {"id": "tool_graph", "name": "Tool graph (250,153 app/tool planets, 200,614 inside + 49,539 launch)",
     "module": "core/tool_graph.py",
     "note": "Directory <-> categories/skills <-> in-app equivalents <-> search/Gody/agents/workforce; external steps labeled free/no-credits."},
    {"id": "provider_fabric", "name": "Provider fabric + fallback chains",
     "module": "core/tool_graph.py provider_fabric() + core/gateway.py + core/search_engine.py",
     "note": "Env-driven activation on James's Vercel key paste; key-pending never claimed live; quota-aware free lanes; no top-ups."},
    {"id": "routing_graph", "name": "Routing graph",
     "module": "core/brain.py + core/brain_runtime.py",
     "note": "Intent -> core/capability -> provider/tool with tier+credit enforcement, owner free, no quota bypass."},
    {"id": "health_eval_gates", "name": "Health + eval gates",
     "module": "core/eval_suite.py + core/quality guard in core/tool_graph.py",
     "note": "Adult/paid leakage guard, directory integrity, count-surface sync, provider health truth."},
    {"id": "approval_bounds", "name": "Approval-bounds enforcement",
     "module": "core/approvals.py + workforce routing",
     "note": "Low-risk auto within pre-approval; spending/credentials/auth/billing/security/deletion/publishing/money always explicit approval."},
    {"id": "learning_loop", "name": "Privacy-safe learning loop",
     "module": "core/tool_graph.py learning_signal() + activity learning",
     "note": "Owner full; users anonymous aggregate/consented pseudonymous; opt-out/export/delete; private content never learned; distilled knowledge keeps source/license records."},
    {"id": "rollback_logging", "name": "Rollback + audit logging",
     "module": "delta docs + sync records + cost ledger",
     "note": "Every stage documented DEC23-style with tests and live verification; charges only on real success."},
]

SUBSTRATE = [
    {"name": "model gateway + smart routing", "module": "core/gateway.py",
     "note": "Routes each job to the right provider/adapter; Gemini (Flash) is the free hosted default."},
    {"name": "RAG + canon graph", "module": "core/rag.py",
     "note": "Local retrieval over ingested documents with citations and staleness labels."},
    {"name": "long-term memory", "module": "core/knowledge.py",
     "note": "Ingested documents with provenance, policy checks, and staleness labels."},
    {"name": "NEXUS durable jobs", "module": "core/nexus.py",
     "note": "Every brain task runs as a durable, idempotent NEXUS job with progress events."},
    {"name": "KeyForge integration status", "module": "core/keyforge.py",
     "note": "An integration is 'available' only after a real successful call."},
    {"name": "cost ledger", "module": "db_models/commerce.py (LedgerEntry)",
     "note": "Every charge/cost is written to the ledger once. No refunds — all sales are final."},
    {"name": "rules engine", "module": "core/rules.py",
     "note": "Zero-key non-AI intelligence: rules, planning, calculators, converters."},
    {"name": "2-hour self-update cycle", "module": "core/brain_cycle.py",
     "note": "Detect → propose → verify → apply per approval rules; runs only while the app is running (local, not deployed)."},
]


# --------------------------------------------------------------------------
# Provider registry — ONE brain, one place where adapters live.
#
# Every provider adapter plugs into the motherboard here. Cores NEVER
# import ``core.providers`` themselves: they call ``provider_configured``,
# ``generate_text`` and ``probe`` below, or go through the shared model
# gateway (core/gateway.py). ``core/gateway.py`` and ``core/providers.py``
# are the only other modules that touch adapters. Providers without an
# adapter class in core/providers.py (OpenRouter, Pollinations, Tavily,
# CoinGecko, ...) are reached through the helpers below / the shared
# R&D helpers, never through a core's own private HTTP wiring.
# --------------------------------------------------------------------------

# Adapter-backed providers. "gemini" and "google_ai" are the same
# provider (Gemini free tier) under two names used across the codebase.
# OpenRouter and NVIDIA NIM gained real adapters in core/providers.py
# Dec 10, 2026 (both OpenAI-compatible, key-gated, free tiers).
ADAPTERS = {
    "gemini": GeminiAdapter,
    "google_ai": GeminiAdapter,
    # Cloud Network only: no local/device adapter is registered.
    "openrouter": OpenRouterAdapter,
    "nvidia-nim": NvidiaNimAdapter,
    # NOTE (Dec 10, 2026): SambaNova removed entirely per owner direction.
    # Do not re-add it.
    # Cloudflare Workers AI is registered so KeyForge can test it and the
    # owner page can show its honest state. LIVE Dec 10, 2026 (token 200,
    # 52 models, real inference reply) — it IS in the gateway's free-text
    # routing and the Fast-mode fallbacks now.
    "cloudflare_workers_ai": CloudflareAdapter,
}

# OpenRouter public API (also reachable via its gateway adapter in
# core/providers.py; the helpers below are the motherboard's direct
# path used by the OpenRouter core).
_OPENROUTER_MODELS_URL = "https://openrouter.ai/api/v1/models"
_OPENROUTER_CHAT_URL = "https://openrouter.ai/api/v1/chat/completions"


def provider_configured(db: Session | None, provider: str) -> bool:
    """True when a provider is usable: its adapter reports a key/base URL
    configured, OR KeyForge records the integration as available (i.e.
    after a real successful call — never merely because a secret exists).
    Unknown providers are never configured. ``db`` may be None (env-only
    check, as the long-context core used to do)."""
    cls = ADAPTERS.get(provider)
    if cls is None:
        return False
    try:
        if cls().is_configured():
            return True
    except Exception:
        pass
    if db is None:
        return False
    row = db.query(m.Integration).filter(m.Integration.provider == provider).first()
    return bool(row is not None and row.status in ("test_passed", "enabled"))


def provider_probe(provider: str) -> tuple[bool, str]:
    """Liveness probe for a cloud provider. Returns
    ``(ok, detail)``; providers without a probe report their configured
    state instead. Never raises."""
    cls = ADAPTERS.get(provider)
    if cls is None:
        return False, f"no adapter registered for provider '{provider}'"
    try:
        adapter = cls()
        probe = getattr(adapter, "_probe", None)
        if callable(probe):
            return probe()
        return bool(adapter.is_configured()), "configured" if adapter.is_configured() else "not configured"
    except Exception as exc:  # noqa: BLE001 - probe must never raise
        return False, str(exc)


def generate_text(provider: str, prompt: str, model: str | None = None):
    """One real text call through the provider's adapter. Returns the
    adapter's ProviderResult (``.text`` / ``.model`` / ``.provider`` /
    ``.latency_ms`` / ``.usage``). Raises ProviderError /
    ProviderUnavailableError from the adapter when the call cannot run —
    callers report that honestly, never a fabricated result."""
    cls = ADAPTERS.get(provider)
    if cls is None:
        raise ValueError(f"no text adapter registered for provider '{provider}'")
    return cls().generate_text(prompt, model=model)


def openrouter_free_models() -> tuple[list[str], str | None]:
    """Read the free-model roster live from OpenRouter's public API
    (no key needed) instead of hard-coding models. Returns
    ``(models, error)`` — error is None on success."""
    try:
        r = httpx.get(_OPENROUTER_MODELS_URL, timeout=20)
        r.raise_for_status()
        models = [d.get("id") for d in (r.json().get("data") or [])
                  if str(d.get("id", "")).endswith(":free")]
        return sorted(models), None
    except Exception as exc:  # noqa: BLE001 - roster read must not raise
        return [], str(exc)


def openrouter_chat(model: str, prompt: str) -> dict:
    """One OpenRouter chat completion through the motherboard. Reads the
    key from the environment (never from a caller-supplied value).
    Returns ``{"ok": True, "text": ...}`` on success,
    ``{"ok": False, "rate_limited": True, "error": ...}`` on HTTP 429
    (free-tier limit — never a charge), or
    ``{"ok": False, "rate_limited": False, "error": ...}`` otherwise.
    The $10 top-up is never spent: free level is 50/day."""
    key = env_or_setting("OPENROUTER_API_KEY")
    if not key:
        return {"ok": False, "rate_limited": False, "error": "no OPENROUTER_API_KEY configured"}
    try:
        r = httpx.post(_OPENROUTER_CHAT_URL,
                       headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
                       json={"model": model, "messages": [{"role": "user", "content": prompt}],
                       "max_tokens": 8192},  # reasoning :free models need headroom or content comes back empty
                       timeout=60)
        if r.status_code == 429:
            return {"ok": False, "rate_limited": True,
                    "error": "HTTP 429 — free-tier rate limit reached (20/min or 50/day). No charge; wait and retry."}
        r.raise_for_status()
        text = ((r.json().get("choices") or [{}])[0].get("message") or {}).get("content") or ""
        return {"ok": True, "text": text}
    except Exception as exc:  # noqa: BLE001 - provider call must not raise
        return {"ok": False, "rate_limited": False, "error": str(exc)}


def status(db: Session) -> dict:
    """One status view for the whole motherboard.

    ``plugged_in`` counts every subsystem: the Brain Core (1) + the
    three coding engines (3) + every core in the registry. ``live``
    counts the subsystems whose status is ``available`` right now.
    """
    from core import brain as brain_facade
    from core.brain_cores import MODULES
    from core.brain_cores.key_detector import _KEY_UNLOCKS

    overview = brain_facade.overview(db)
    brain_entry = overview.get("brain", {})
    engines = overview.get("engines", [])
    cores = overview.get("cores", [])
    plugged_in = 1 + len(engines) + len(cores)
    live = (1 if brain_entry.get("status") == "available" else 0)
    live += sum(1 for e in engines if e.get("status") == "available")
    live += sum(1 for c in cores if c.get("status") == "available")

    integrations = {i.provider: i for i in db.query(m.Integration).all()}
    providers: list[dict] = []
    missing_keys: list[dict] = []
    for provider, (display, unlocks, env_name) in _KEY_UNLOCKS.items():
        row = integrations.get(provider)
        available = bool(row and row.status in ("test_passed", "enabled"))
        providers.append({"name": display, "provider": provider,
                          "status": "available" if available else ("unhealthy" if row is not None else "missing"),
                          "unlocks": unlocks, "env_var": env_name})
        if not available:
            missing_keys.append({"key": env_name or provider, "provider": provider,
                                 "unlocks": unlocks,
                                 "add_where": "KeyForge (owner page)"})

    core_rows = []
    for c in cores:
        mod = MODULES.get(c["id"])
        core_rows.append({
            "id": c["id"], "number": c.get("number"), "name": c.get("name"),
            "status": c.get("status"), "provider": c.get("key_required"),
            "key_required": c.get("key_required"),
            "key_present": c.get("key_present"),
            "unlocks": (mod.META.get("free_tier") or {}).get("limit") if mod else None,
            "module": f"core/brain_cores/{c['id']}.py",
            "last_verification": c.get("last_verification"),
        })

    return {
        "plugged_in": plugged_in,
        "live": live,
        "brain": {"id": "brain", "number": 1, "name": brain_entry.get("name"),
                  "status": brain_entry.get("status"), "module": "core/brain.py"},
        "engines": [{"id": e.get("id"), "number": e.get("number"), "name": e.get("name"),
                     "status": e.get("status"), "key_required": e.get("key_required"),
                     "key_present": e.get("key_present"),
                     "module": "core/brain_engines.py"}
                    for e in engines],
        "cores": core_rows,
        "providers": providers,
        "missing_keys": missing_keys,
        "orchestration_layers": ORCHESTRATION_LAYERS,
        "core_count": 72,
        "tool_graph": __import__("core.tool_graph", fromlist=["graph_summary"]).graph_summary(),
        "provider_fabric": __import__("core.tool_graph", fromlist=["provider_fabric"]).provider_fabric(),
        "technologies": TECHNOLOGIES,
        "substrate": SUBSTRATE,
        "note": ("The motherboard is the single place where a new AI technology gets added: "
                 "research it, wire its adapter in here, and every core can then use it."),
    }
