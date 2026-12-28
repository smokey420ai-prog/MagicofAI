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
brain. All 96 cores (v45 Dec 28, 2026: cores 73-96 added, all
real_bounded, partitioned across four motherboards — Perception/
Embodiment, World/Planets, Agents/Social, Economy/Ops, 24 each —
under the one Brain Core) AND all brands (every provider/technology above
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
    {"id": "core_registry", "name": "Core registry (96 cores, 4 motherboards)",
     "module": "core/brain_cores/__init__.py + core/blueprint.py",
     "note": "Every core plugs into one of four motherboards (24 each); counts derive from code, never copy."},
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
# --------------------------------------------------------------------------
# v45 (Dec 28, 2026): FOUR motherboards under the one Brain Core.
#
# The single motherboard substrate above is now partitioned into four
# boards, 24 subsystems each, covering all 96 numbered subsystems
# exactly once (Brain Core #1 + engines #2-4 + core modules #5-96).
# Boards are a registry/orchestration mapping + owner-only status
# reporting over EXISTING servers/databases/systems/CPUs — they
# provision no new server or database, spend nothing, need no key,
# and require no GPU (cloud free/keyless + device CPU only). Cores
# 73-96 are real_bounded (deterministic checklist/report); their live
# surfaces execute in the web client / existing services, never
# claimed here. Owner-only internals: this mapping is exposed only
# through require_owner brain/motherboard surfaces; Sovereign and
# Gody are unchanged.
# --------------------------------------------------------------------------

MOTHERBOARDS = (
    {"id": "perception_embodiment",
     "name": "Perception / Embodiment Motherboard",
     "purpose": "Seeing, hearing, moving and being embodied: VR presence, "
                "locomotion/comfort, avatar body/face/wardrobe, spatial "
                "audio, haptics, first-person camera, phone controls, HUD.",
     "core_ids": (
         "voice", "vision", "image_media", "speech_to_speech",
         "avatar_maker", "character_maker", "model_3d_maker",
         "cartoon_maker", "voice_maker", "ui_maker",
         "comic_audiobook_maker", "moving_picture_book_maker",
         "accessibility", "localization",
         "vr_presence", "locomotion_comfort", "avatar_embodiment",
         "spatial_audio", "haptics_feedback", "first_person_camera",
         "phone_controls", "living_face_expression", "wardrobe_outfit",
         "hud_vitals"),
     "orchestrates": {
         "servers": ["Vercel web/API serverless CPU functions (existing)",
                     "user phone/desktop browser CPU (WebXR/WebAudio/"
                     "Gamepad/Vibration feature-detected client-side)"],
         "databases": ["Neon Postgres (existing avatar/companion/settings "
                       "rows; no new database)"],
         "systems": ["browser speech + Kokoro/Edge TTS lanes",
                     "WebXR feature-detect, stereo/gyro fallback",
                     "LOD scaling by device power, reduced-motion stills"],
         "cpus": ["device CPU first", "serverless cloud CPU",
                  "no GPU required, no key required"]},
     "owner_only": True},
    {"id": "world_planets",
     "name": "World / Planets Motherboard",
     "purpose": "The 1,000,153-planet multiverse: walk-through planets, "
                "citizens, quests/Three Hidden Moons, Royale arena, "
                "sector map, ships, weather/day-night, world creation.",
     "core_ids": (
         "research", "universal_generation", "long_context",
         "search_knowledge", "tv_movie_maker", "episode_maker",
         "audiobook_maker", "novel_builder", "combiner",
         "world_building", "universal_creation", "data_analytics",
         "seo_discovery", "game_maker", "music_maker",
         "knowledge_graph", "recommendation",
         "planet_walkthrough", "royale_arena", "citizen_life",
         "quest_moons_arc", "sector_map_navigation",
         "ship_garage_travel", "world_weather_daynight"),
     "orchestrates": {
         "servers": ["Vercel API serverless CPU functions (existing)",
                     "polling presence truth; Starstream realtime "
                     "key-pending until free keys pasted, never faked"],
         "databases": ["Neon Postgres (existing planet/quest/loot/royale "
                       "tables; seeded 1,000,153 planets, no new DB)"],
         "systems": ["seeded planet registry + handcrafted flagships",
                     "citizens/quests instantiate on interaction",
                     "Royale arena + ranked ladder (bots labelled)"],
         "cpus": ["serverless cloud CPU", "device CPU seeded rendering",
                  "no GPU required, free/keyless lanes first"]},
     "owner_only": True},
    {"id": "agents_social",
     "name": "Agents / Social Motherboard",
     "purpose": "Brain front door, coding engines, companion/agent "
                "orchestration, onboarding, wrist Starphone, block-safety, "
                "social/publishing, learning/eval and safety filters.",
     "core_ids": (
         "brain", "template", "multiagent", "tdd_repair", "integration",
         "upgrade", "self_improvement", "self_evolving_healing",
         "automation_offline", "companion_maker", "social_media",
         "publishing", "app_connector", "quality_assurance",
         "agent_orchestration", "tool_graph", "search_synthesis",
         "workflow_composition", "learning_eval",
         "quality_safety_filter",
         "companion_orchestration", "block_safety", "onboarding_guide",
         "wrist_starphone"),
     "orchestrates": {
         "servers": ["Vercel API serverless CPU functions (existing)",
                     "NEXUS durable job queue (pooled concurrency, "
                     "visible queues; never thousands of simultaneous "
                     "model calls)"],
         "databases": ["Neon Postgres (existing brain/agent/memory-bank "
                       "tables; owner-scoped, no new database)"],
         "systems": ["model gateway/provider fabric, keyless first, "
                     "Gemini last labelled",
                     "Sovereign + 5,000-agent roster owner-only, unchanged",
                     "blocking = mutual invisibility/silence, never ban"],
         "cpus": ["serverless cloud CPU", "browser CPU fallback",
                  "no GPU required, no spending"]},
     "owner_only": True},
    {"id": "economy_ops",
     "name": "Economy / Ops Motherboard",
     "purpose": "Money, providers and operations: finance/payment/"
                "withdrawal (approval+passkey gated), detectors, speed/"
                "cloud models, provider health, CPU/database systems "
                "orchestration, owner menu composition.",
     "core_ids": (
         "key_detector", "code_gap_detector", "dependency_detector",
         "performance_detector", "security_health_detector",
         "financial", "business", "promoting", "tax",
         "paperwork_documents", "crypto", "speed", "local_models",
         "openrouter", "payment", "withdrawal", "app_website_maker",
         "api_maker", "security_copyright", "gpu_cloud_catalog",
         "provider_health_quota",
         "owner_menu", "cloud_cpu_orchestration",
         "database_systems_orchestration"),
     "orchestrates": {
         "servers": ["Vercel API serverless CPU functions (existing)",
                     "Stripe webhook/checkout (existing; money execution "
                     "approval-gated, agents never spend)"],
         "databases": ["Neon Postgres (existing ledger/billing/brain "
                       "tables; cost ledger written once, no refunds)",
                       "local DB backups; never auto-restore"],
         "systems": ["KeyForge provider status (configured vs "
                     "key-pending truth, never values, never top-ups)",
                     "health/eval gates + rollback/audit logging",
                     "owner menu = user menu superset, server-enforced"],
         "cpus": ["serverless cloud CPU (#56 CPU Compute, CPU-first)",
                  "free/keyless provider lanes",
                  "no GPU fleet, no hardware, no top-ups"]},
     "owner_only": True},
)

BOARD_BY_CORE = {cid: board["id"] for board in MOTHERBOARDS
                 for cid in board["core_ids"]}


def board_for_core(core_id: str) -> str | None:
    """Motherboard id a subsystem plugs into (None if unregistered)."""
    return BOARD_BY_CORE.get(core_id)


def motherboards_status() -> list[dict]:
    """Owner-only status view of the four motherboards (static registry
    mapping; live per-core status rides in ``status()``/brain overview).
    Counts derive from MOTHERBOARDS, never copy."""
    return [{"id": b["id"], "name": b["name"], "purpose": b["purpose"],
             "core_count": len(b["core_ids"]),
             "core_ids": list(b["core_ids"]),
             "orchestrates": b["orchestrates"],
             "owner_only": True,
             "note": "Registry/orchestration over existing cloud "
                     "free/keyless CPU systems; provisions no server "
                     "or database, requires no GPU or key."}
            for b in MOTHERBOARDS]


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
            "motherboard": board_for_core(c["id"]),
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
        "core_count": plugged_in,
        "motherboard_count": len(MOTHERBOARDS),
        "motherboards": motherboards_status(),
        "tool_graph": __import__("core.tool_graph", fromlist=["graph_summary"]).graph_summary(),
        "provider_fabric": __import__("core.tool_graph", fromlist=["provider_fabric"]).provider_fabric(),
        "technologies": TECHNOLOGIES,
        "substrate": SUBSTRATE,
        "note": ("The motherboard is the single place where a new AI technology gets added: "
                 "research it, wire its adapter in here, and every core can then use it."),
    }
