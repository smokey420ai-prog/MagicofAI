"""Model gateway (Part XIV §69–§70, §74) — routing, fallback, cost ledger.

HYBRID GATEWAY: real providers (``core/providers.py``) are tried first
whenever their credentials are configured, in smart-routing order
(quality-first for Creator/owner + reasoning tier, cost-first for
Starter/trial/efficient); the named stub providers remain the fallback
chain. With no provider configured the gateway behaves exactly as the old
stub gateway: every route points at a named stub provider, results carry
``stub: true`` and the ``[STUB]`` prefix, and would-be costs are recorded.
Real results always carry ``stub: false`` and record the provider-reported
cost when known, otherwise a published-price estimate flagged
``cost_estimated``. A real provider is never faked as live and a stub
result is never presented as real.

Routing table: job type x tier -> ordered provider routes (``priority`` 1
is tried first). Fallback: on provider failure the next route is tried,
with retry + exponential backoff per route. Budget guardrails: per-user
daily cost cap and daily job quota from the plan; 80% alert threshold
writes a ``quota_events`` warning; 100% is a hard stop unless an approved
``approval_records`` budget-override exists (owner bypasses caps).
"""

from __future__ import annotations

import datetime as dt
import time
import uuid

import httpx
from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

import db_models as m

from . import acceptance, free_models, plans, providers
from .config import settings

# --- image style presets (owned by the parallel redesign worker) -----------
# core/styles.py is created by that worker with presets
# "cinematic-realistic" (generated characters) and "stylized-cartoon"
# (assistant mascot). Imported defensively: if the module is not there yet
# the gateway keeps working and image prompts pass through unchanged.
try:  # noqa: BLE001 - any import problem must leave the gateway usable
    from . import styles as _styles
except Exception:  # pragma: no cover - styles.py not present yet
    _styles = None  # type: ignore[assignment]

JOB_TYPES = ("plan", "chat", "draft", "image", "video", "voice", "music", "3d", "research", "code", "eval")
TIERS = ("reasoning", "standard", "efficient")

#: job type -> §72 acceptance output type (None = no automatic check).
JOB_ACCEPTANCE: dict[str, str | None] = {
    "image": "image",
    "video": "video_clip",
    "voice": "voice_line",
    "music": "song",
    "3d": "3d_asset",
    "code": "code_change",
    "plan": None,
    "chat": None,
    "draft": None,
    "research": None,
    "eval": None,
}

#: Job type -> provider capability needed for a real (non-stub) call.
#: ``None`` = no real adapter implements this yet; those jobs stay stub-only
#: until a provider is wired (music, video, 3d).
JOB_CAPABILITY: dict[str, str | None] = {
    "plan": "text", "chat": "text", "draft": "text", "research": "text",
    "code": "text", "eval": "text",
    "image": "image",
    "voice": "speech",
    "music": None, "video": None, "3d": None,
    # 3d stays stub-only: there is no real 3D adapter yet (Hunyuan3D/Trellis
    # not implemented), and a flat FLUX picture is not a 3D asset.
}

#: Relative quality (0–1) per real (provider, model) — drives the
#: quality-first ordering for Creator/owner and reasoning-tier jobs.
QUALITY: dict[tuple[str, str], float] = {
    ("openai", "gpt-4o"): 0.95, ("openai", "gpt-4o-mini"): 0.78,
    ("gemini", "gemini-3.5-flash-lite"): 0.80,
    ("gemini", "gemini-3.8-flash"): 0.92,
    ("openrouter", "openrouter/free"): 0.70,  # default since Dec 23, 2026 (owner-approved)
    ("openrouter", "z-ai/glm-5.3:free"): 0.85,  # fallback; 429 Dec 23, 2026
    ("openrouter", "nvidia/nemotron-3-ultra-550b-a55b:free"): 0.60,  # upstream degraded Dec 20, 2026
    ("cloudflare_workers_ai", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"): 0.74,
    ("cloudflare_workers_ai", "@cf/qwen/qwen2.5-coder-32b-instruct"): 0.72,
    ("cloudflare_workers_ai", "@cf/openai/gpt-oss-120b"): 0.84,
    ("nvidia-nim", "nvidia/nemotron-3.5-lightning-30b-a3b"): 0.80,
    ("ollama", "llama3.1"): 0.55,
    ("cohere", "command-a-03-2025"): 0.72,  # trial key; behind Gemini/OpenRouter/Cloudflare, ahead of Pollinations
    ("siliconflow", "Qwen/Qwen3-8B"): 0.62,  # free models, no card (Dec 19, 2026)
    ("pollinations", "openai"): 0.55,  # keyless free fallback, behind Gemini/OpenRouter/Cloudflare
    ("huggingface", "meta-llama/Llama-3.1-8B-Instruct"): 0.60,
    ("openai", "dall-e-3"): 0.88,
    ("gemini", "gemini-2.5-flash-image"): 0.85,
    ("fal.ai", "fal-ai/flux/schnell"): 0.75,
    ("fal.ai", "fal-ai/flux-pro"): 0.90,
    ("huggingface", "black-forest-labs/FLUX.1-schnell"): 0.75,
    ("elevenlabs", "eleven_v4"): 0.95,
    ("elevenlabs", "eleven_v4_turbo"): 0.90,
    ("openai", "tts-1"): 0.70, ("openai", "tts-1-hd"): 0.80,
}
#: Quality of any stub route (fake output is never "good").
STUB_QUALITY = 0.30
# Dec 19, 2026: full free-model catalog quality scores merge in.
QUALITY.update(free_models.QUALITY_MAP)


def apply_image_style(prompt: str, style: str | None = None) -> str:
    """Apply an image style preset to a generation prompt.

    HOOK POINT for ``core/styles.py`` (redesign worker): presets
    ``"cinematic-realistic"`` (generated characters) and
    ``"stylized-cartoon"`` (assistant mascot). When the module exists its
    ``apply_style(prompt, style)`` is used; a ``PRESETS``/``STYLE_PRESETS``
    mapping of name -> suffix/prefix is honoured as a fallback. Until the
    module lands, or when ``style`` is None, the prompt passes through
    unchanged — image generation never depends on the styles module.
    """
    if not style or _styles is None:
        return prompt
    # Primary API: styles.prompt_for(preset_id, base_prompt).
    prompt_for = getattr(_styles, "prompt_for", None)
    if callable(prompt_for):
        try:
            return str(prompt_for(style, prompt))
        except Exception:
            return prompt
    apply = getattr(_styles, "apply_style", None) or getattr(_styles, "apply_preset", None)
    if callable(apply):
        try:
            return str(apply(prompt, style))
        except Exception:
            return prompt
    presets = getattr(_styles, "PRESETS", None) or getattr(_styles, "STYLE_PRESETS", None) or {}
    preset = presets.get(style) if isinstance(presets, dict) else None
    if isinstance(preset, str):
        return f"{prompt}, {preset}" if preset else prompt
    if isinstance(preset, dict):
        prefix = preset.get("prefix") or preset.get("prompt_prefix") or ""
        suffix = preset.get("suffix") or preset.get("prompt_suffix") or ""
        return " ".join(p for p in (prefix, prompt, suffix) if p)
    return prompt


def _real_model_for(provider: str, job_type: str, tier: str) -> str:
    """Best default model for a real provider + job type + job tier."""
    adapter = providers.get_adapter(provider)
    capability = JOB_CAPABILITY.get(job_type)
    model = adapter.default_models.get(capability or "", "") if capability else ""
    if provider == "elevenlabs":
        # v4 (expressive/long-form) for reasoning-tier voice, else the
        # configured default — v4 Turbo for realtime.
        return providers.ELEVENLABS_V4 if tier == "reasoning" else (
            settings.ELEVENLABS_VOICE_MODEL or providers.ELEVENLABS_V4_TURBO)
    if provider == "fal.ai" and tier == "reasoning":
        return "fal-ai/flux-pro"
    # Intelligence upgrade (Dec 13, 2026, live-verified free models):
    # reasoning-tier jobs escalate to each provider's strongest free
    # model; code jobs use the coder model. Standard/efficient jobs keep
    # the fast free defaults (cascade: cheap first, escalate on hard).
    if capability == "text" and tier == "reasoning":
        return free_models.REASONING_MODELS.get(provider, model)
    if capability == "text" and job_type == "code":
        return free_models.CODE_MODELS.get(provider, model)
    return model


_HARD_SIGNALS = ("prove", "proof", "derive", "optimize", "architecture",
                 "debug", "root cause", "trade-off", "tradeoff", "strategy",
                 "multi-step", "step by step", "analyze", "analyse",
                 "compare", "evaluate", "design a", "plan for", "research")


def classify_difficulty(prompt: str) -> str:
    """Cheap difficulty classifier for cascade routing (RouteLLM-style):
    long or analytically-worded prompts are 'hard' and escalate to the
    reasoning-tier free models; everything else stays on fast defaults."""
    text = (prompt or "").lower()
    hits = sum(1 for s in _HARD_SIGNALS if s in text)
    if len(text) > 4000 or hits >= 2:
        return "hard"
    return "standard"


def _estimate_real_cost_cents(provider: str, model: str, capability: str, prompt: str) -> int:
    """Pre-call cost estimate (cents) for a real candidate, from the
    published-price table in ``providers``. Assumes ~500 output tokens for
    text; image/speech use flat per-unit prices. Always an estimate."""
    pricing = providers.PRICING_USD.get((provider, model)) or providers.PRICING_USD.get((provider, "*")) or {}
    if "per_image" in pricing:
        return max(0, round(pricing["per_image"] * 100))
    if "per_1k_chars" in pricing:
        return max(0, round(pricing["per_1k_chars"] * len(prompt) / 1000 * 100))
    if "per_hour" in pricing:  # transcription, audio length unknown pre-call
        return 1
    in_tok = max(1, len(prompt) // 4)
    usd = (in_tok * pricing.get("input_per_mtok", 0)
           + 500 * pricing.get("output_per_mtok", 0)) / 1_000_000
    return max(0, round(usd * 100))


#: Providers whose default route costs the user nothing — free local
#: runtime (Ollama) and the free hosted tiers (Gemini Flash, no card;
#: OpenRouter :free models, no card; NVIDIA NIM prototyping, no card —
#: see docs/INTELLIGENCE-SOURCES.md). In cost-first ordering these sort
#: ahead of paid providers, making Gemini the default FREE hosted text route.
#: NOTE (Dec 10, 2026): Groq was dropped entirely per owner direction
#: ("Don't use Groq no more") — it is no longer a free route here.
#: Cloudflare Workers AI joined the free routes Dec 10, 2026 (live: token
#: verifies 200, 52 models listed, real inference reply).
from .free_lanes import LANE_NAMES as _LANE_NAMES  # Dec 20 addendum lanes
from . import keyless_ai as _keyless  # v35 keyless fabric policy
# P0 Dec 20, 2026: Cohere (trial/non-commercial), ElevenLabs
# (non-commercial free plan), Custom (unknown cost) and NVIDIA NIM
# (prototyping only) are NOT free user routes — see providers.py
# paid_only / user_routable guards enforced in _build_candidates.
# v35 (Dec 24, 2026): non-Google + keyless first, Gemini labelled
# last fallback only. Trial/finite-credit/ad/research/license/
# unverifiable lanes (keyless_ai.NEVER_AUTO_ROUTE: cerebras,
# aihubmix, agnes, kado, freeinference, grexlabs, llm7, trial
# lanes...) are NOT free user routes even if a key exists — a
# configured key must never spend or serve users off-licence.
# New AI needs zero keys from James: kilo + pollinations keyless
# are on by default in providers.py.
FREE_TEXT_PROVIDERS: frozenset[str] = frozenset(
    ({"gemini", "openrouter", "cloudflare_workers_ai", "pollinations",
      "siliconflow", "kilo", "zai", "ovh", "gonka", "requesty",
      *_LANE_NAMES} - _keyless.NEVER_AUTO_ROUTE))

# Interactive deadline budget (Round 2, Dec 19, 2026): one gateway job
# gets ~45s total (inside the 60s serverless cap). Per-attempt timeout
# is capped, real candidates tried are capped, and a same-provider
# retry only happens when it failed fast and time remains — before,
# 3 attempts x 120s HTTP timeouts per provider could hang for minutes.
INTERACTIVE_DEADLINE_S = 45.0
MAX_REAL_CANDIDATES = 5
PER_ATTEMPT_CAP_S = {"text": 20.0, "image": 30.0, "speech": 30.0}


def _build_candidates(db: Session, user: m.User, job_type: str, tier: str,
                      routes: list[m.ModelRoutingPolicy], prompt: str) -> list[dict]:
    """Ordered candidate list: real providers first, then stub routes.

    Real candidates come from the adapters whose credentials are set and
    whose capability matches the job type; a stub route for the same
    provider is replaced by its real candidate (not duplicated). Ordering
    among real candidates: quality-first for Creator/owner plans and
    reasoning-tier jobs, cost-first for Starter/trial/free (free routes —
    Ollama local, then Gemini's free hosted Flash — win, then cheapest
    paid) and efficient-tier jobs. Stub routes keep routing-table
    priority order as the fallback chain. With no provider configured this
    returns exactly the stub routes in priority order — the pre-existing
    behaviour, byte for byte in the ledger.
    """
    capability = JOB_CAPABILITY.get(job_type)
    plan_tier = plans.get_user_tier(db, user)
    quality_first = plan_tier in ("owner", "universe", "studio", "pro", "creator") or tier == "reasoning"
    if tier == "efficient":
        quality_first = False

    configured = providers.configured_adapters()
    real: list[dict] = []
    replaced_stub_providers: set[str] = set()
    if capability:
        for name, adapter in configured.items():
            if capability not in adapter.capabilities:
                continue
            if not _keyless.auto_routable(name):
                # v35: trial/card/top-up/ad/research/license/
                # unverifiable lanes never auto-route to anyone.
                continue
            if _keyless.circuit_open(name):
                # v35 circuit breaker: dead/quota lane rests instead
                # of eating the interactive deadline every job.
                continue
            if getattr(adapter, "paid_only", False):
                # No-spending rule (Dec 19, 2026): paid-only providers
                # (Hugging Face inference, OpenAI, fal.ai, plus Custom
                # unknown-cost and NVIDIA prototyping-only, P0 Dec 20)
                # never join automatic routing — a configured key
                # must not spend or serve users off-licence.
                continue
            if not getattr(adapter, "user_routable", True) and plan_tier != "owner":
                # Commercial guard (P0 Dec 20, 2026): ElevenLabs free
                # plan + Cohere trial are non-commercial — owner/demo
                # routing only, never regular-user jobs.
                continue
            model = _real_model_for(name, job_type, tier)
            if not model:
                continue
            real.append({
                "provider": name, "model": model,
                "est_cost_cents": _estimate_real_cost_cents(name, model, capability, prompt),
                "quality": QUALITY.get((name, model), 0.60),
                # Free route: local Ollama, or Gemini's free hosted tier.
                "free": name in FREE_TEXT_PROVIDERS and capability == "text",
                "real": True, "adapter": name, "route": None, "max_retries": 1,
            })
            replaced_stub_providers.add(name)
            # Alternate free models for the same provider (Dec 20, 2026
            # all-free-LLM round): if the primary model is rate-limited
            # or retired, the next catalog model for that provider is
            # tried before giving up on the provider. Spend-safe: only
            # catalog free text models, quality-ranked, max 2 alternates.
            if capability == "text" and name in FREE_TEXT_PROVIDERS:
                for alt in free_models.alternates(name, model, job_type, tier):
                    if not _keyless.upstream_allowed(alt):
                        continue  # no Google/Gemma/NVIDIA upstream picks
                    real.append({
                        "provider": name, "model": alt,
                        "est_cost_cents": 0,
                        "quality": QUALITY.get((name, alt), 0.60),
                        "free": True, "real": True, "adapter": name,
                        "route": None, "max_retries": 1, "alternate": True,
                    })
    # Brain key health (Dec 19, 2026): keys in cooldown (auth-dead or
    # rate-limited) route last — the brain goes around them while any
    # healthy key remains, and only falls back to them if nothing else.
    from . import key_health as _kh
    for c in real:
        c["cooldown"] = bool(_kh.cooldown_until(db, _kh.ADAPTER_TO_KEY.get(c["provider"], c["provider"])))
    # v35 ordering: lane tier FIRST (existing non-Google -> keyless
    # kilo/pollinations -> prior-queue keyed -> Gemini last), then
    # quality (Creator/reasoning) or cost (Starter/efficient)
    # inside the tier. Gemini can never win by quality alone.
    if quality_first:
        real.sort(key=lambda c: (c["cooldown"], _keyless.lane_tier(c["provider"]),
                                 -c["quality"], c["est_cost_cents"]))
    else:
        real.sort(key=lambda c: (c["cooldown"], _keyless.lane_tier(c["provider"]),
                                 0 if c["free"] else 1, c["est_cost_cents"],
                                 -c["quality"]))

    stubs: list[dict] = []
    for route in routes:
        real_name = providers.STUB_TO_REAL.get(route.provider)
        if real_name and real_name in replaced_stub_providers:
            continue  # replaced by the real candidate for this provider
        stubs.append({
            "provider": route.provider, "model": route.model,
            "est_cost_cents": route.est_cost_cents, "quality": STUB_QUALITY,
            "real": False, "adapter": None, "route": route,
            "max_retries": route.max_retries,
        })
    return real + stubs


def _call_real_provider(candidate: dict, job_type: str, prompt: str,
                        tier: str, style: str | None = None,
                        timeout: float | None = None,
                        ) -> tuple[str, providers.ProviderResult, str | None]:
    """Dispatch one candidate to its real adapter. Returns
    ``(output, result, audio_b64)`` — ``audio_b64`` only for voice jobs.
    Transport failures (DNS/connect/timeout/SSL) are converted to
    :class:`providers.ProviderError` so the caller treats them as "try the
    next route" instead of a 500."""
    adapter = providers.get_adapter(candidate["adapter"])
    capability = JOB_CAPABILITY.get(job_type)
    model = candidate["model"]
    try:
        if capability == "text":
            result = adapter.generate_text(prompt, model=model, timeout=timeout)
            output = result.text or ""
            if not output.strip():
                raise providers.ProviderError(
                    f"{candidate['adapter']} returned empty text output")
            return output, result, None
        if capability == "image":
            styled = apply_image_style(prompt, style) if job_type == "image" else prompt
            result = adapter.generate_image(styled, model=model, timeout=timeout)
            output = result.image_data_uri() or result.text or ""
            if not output.strip():
                raise providers.ProviderError(
                    f"{candidate['adapter']} returned empty image output")
            return output, result, None
        if capability == "speech":
            result = adapter.synthesize_speech(
                prompt, model=model,
                long_form=(model == providers.ELEVENLABS_V4))
            audio_b64 = result.audio_b64()
            output = (f"[AUDIO] {candidate['provider']}:{model} :: "
                      f"{len(result.data or b'')} bytes, {len(prompt)} chars")
            return output, result, audio_b64
    except httpx.HTTPError as exc:
        raise providers.ProviderError(
            f"{candidate['adapter']} request failed: {exc}") from exc
    raise providers.ProviderNotSupportedError(
        f"{candidate['adapter']} has no capability for job_type '{job_type}'")

#: Canonical routing table — MUST match the seed rows in
#: ``packages/db/db_models/seed.py`` (job_type, tier, provider, model,
#: priority, est_cost_cents). Costs are would-be stub cents per job.
DEFAULT_ROUTES: list[tuple[str, str, str, str, int, int]] = [
    ("plan", "reasoning", "openai-stub", "gpt-5-stub", 1, 25),
    ("plan", "reasoning", "anthropic-stub", "claude-opus-stub", 2, 30),
    ("plan", "standard", "openai-stub", "gpt-5-mini-stub", 1, 8),
    ("plan", "standard", "anthropic-stub", "claude-sonnet-stub", 2, 10),
    ("plan", "efficient", "anthropic-stub", "claude-haiku-stub", 1, 3),
    ("plan", "efficient", "openai-stub", "gpt-5-mini-stub", 2, 8),
    ("chat", "reasoning", "openai-stub", "gpt-5-stub", 1, 10),
    ("chat", "reasoning", "anthropic-stub", "claude-opus-stub", 2, 12),
    ("chat", "standard", "anthropic-stub", "claude-sonnet-stub", 1, 4),
    ("chat", "standard", "openai-stub", "gpt-5-mini-stub", 2, 5),
    ("chat", "efficient", "anthropic-stub", "claude-haiku-stub", 1, 1),
    ("chat", "efficient", "openai-stub", "gpt-5-mini-stub", 2, 5),
    ("draft", "reasoning", "openai-stub", "gpt-5-stub", 1, 12),
    ("draft", "reasoning", "anthropic-stub", "claude-opus-stub", 2, 14),
    ("draft", "standard", "openai-stub", "gpt-5-mini-stub", 1, 5),
    ("draft", "standard", "anthropic-stub", "claude-sonnet-stub", 2, 6),
    ("draft", "efficient", "anthropic-stub", "claude-haiku-stub", 1, 2),
    ("draft", "efficient", "openai-stub", "gpt-5-mini-stub", 2, 5),
    ("image", "reasoning", "fal.ai-stub", "flux-pro-stub", 1, 40),
    ("image", "reasoning", "stability-stub", "sd3-large-stub", 2, 35),
    ("image", "standard", "fal.ai-stub", "flux-schnell-stub", 1, 15),
    ("image", "standard", "stability-stub", "sd3-large-stub", 2, 35),
    ("image", "efficient", "stability-stub", "sdxl-turbo-stub", 1, 5),
    ("image", "efficient", "fal.ai-stub", "flux-schnell-stub", 2, 15),
    ("video", "reasoning", "runway-stub", "gen-4-stub", 1, 200),
    ("video", "reasoning", "fal.ai-stub", "kling-stub", 2, 120),
    ("video", "standard", "fal.ai-stub", "kling-stub", 1, 120),
    ("video", "standard", "runway-stub", "gen-4-stub", 2, 200),
    ("video", "efficient", "fal.ai-stub", "luma-stub", 1, 60),
    ("video", "efficient", "runway-stub", "gen-4-stub", 2, 200),
    ("voice", "reasoning", "elevenlabs-stub", "eleven-v4-stub", 1, 30),
    ("voice", "reasoning", "openai-stub", "tts-hd-stub", 2, 12),
    ("voice", "standard", "elevenlabs-stub", "eleven-v3-stub", 1, 12),
    ("voice", "standard", "openai-stub", "tts-hd-stub", 2, 4),
    ("voice", "efficient", "openai-stub", "tts-hd-stub", 1, 4),
    ("voice", "efficient", "elevenlabs-stub", "eleven-v3-stub", 2, 12),
    ("music", "reasoning", "stability-stub", "stable-audio-large-stub", 1, 50),
    ("music", "reasoning", "openai-stub", "music-pro-stub", 2, 45),
    ("music", "standard", "stability-stub", "stable-audio-stub", 1, 20),
    ("music", "standard", "openai-stub", "music-pro-stub", 2, 45),
    ("music", "efficient", "openai-stub", "music-mini-stub", 1, 6),
    ("music", "efficient", "stability-stub", "stable-audio-stub", 2, 20),
    ("3d", "reasoning", "fal.ai-stub", "hunyuan3d-pro-stub", 1, 80),
    ("3d", "reasoning", "fal.ai-stub", "trellis-stub", 2, 35),
    ("3d", "standard", "fal.ai-stub", "trellis-stub", 1, 35),
    ("3d", "standard", "stability-stub", "3d-turbo-stub", 2, 10),
    ("3d", "efficient", "stability-stub", "3d-turbo-stub", 1, 10),
    ("3d", "efficient", "fal.ai-stub", "trellis-stub", 2, 35),
    ("research", "reasoning", "anthropic-stub", "claude-opus-stub", 1, 30),
    ("research", "reasoning", "openai-stub", "gpt-5-stub", 2, 25),
    ("research", "standard", "openai-stub", "gpt-5-mini-stub", 1, 10),
    ("research", "standard", "anthropic-stub", "claude-sonnet-stub", 2, 10),
    ("research", "efficient", "anthropic-stub", "claude-haiku-stub", 1, 3),
    ("research", "efficient", "openai-stub", "gpt-5-mini-stub", 2, 10),
    ("code", "reasoning", "openai-stub", "gpt-5-codex-stub", 1, 25),
    ("code", "reasoning", "anthropic-stub", "claude-sonnet-stub", 2, 10),
    ("code", "standard", "anthropic-stub", "claude-sonnet-stub", 1, 10),
    ("code", "standard", "openai-stub", "gpt-5-codex-stub", 2, 25),
    ("code", "efficient", "openai-stub", "gpt-5-mini-stub", 1, 3),
    ("code", "efficient", "anthropic-stub", "claude-sonnet-stub", 2, 10),
    ("eval", "reasoning", "openai-stub", "eval-mini-stub", 1, 2),
    ("eval", "standard", "openai-stub", "eval-mini-stub", 1, 2),
    ("eval", "efficient", "openai-stub", "eval-mini-stub", 1, 2),
]


class GatewayError(Exception):
    status_code = status.HTTP_502_BAD_GATEWAY


class TierGateError(GatewayError):
    status_code = status.HTTP_403_FORBIDDEN


class BudgetExceededError(GatewayError):
    status_code = status.HTTP_402_PAYMENT_REQUIRED


class QuotaExceededError(GatewayError):
    status_code = status.HTTP_429_TOO_MANY_REQUESTS


class NoRouteError(GatewayError):
    status_code = status.HTTP_502_BAD_GATEWAY


class StubProviderError(Exception):
    """A stub provider is marked down / failed (drives the fallback chain)."""


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _today_start() -> dt.datetime:
    now = _utcnow()
    return now.replace(hour=0, minute=0, second=0, microsecond=0)


def stub_output_for(provider: str, model: str, prompt: str) -> str:
    """Deterministic stub output. The seed's golden-prompt baselines use
    exactly this format — keep them in sync."""
    return f"[STUB] {provider}:{model} :: {prompt}"


def ensure_default_routes(db: Session) -> int:
    """Insert DEFAULT_ROUTES when the routing table is empty (fresh DBs
    created via ``init_db`` without the seed). Returns rows inserted."""
    if db.query(m.ModelRoutingPolicy).count() > 0:
        return 0
    for job_type, tier, provider, model, priority, cost in DEFAULT_ROUTES:
        db.add(m.ModelRoutingPolicy(
            job_type=job_type, tier=tier, provider=provider, model=model,
            priority=priority, est_cost_cents=cost, max_retries=2, is_active=True,
        ))
    db.commit()
    return len(DEFAULT_ROUTES)


def ensure_default_providers(db: Session) -> int:
    """Insert STUB provider connections (+ health rows) when the registry is
    empty (fresh DBs created via ``init_db`` without the seed)."""
    if db.query(m.ProviderConnection).count() > 0:
        return 0
    names = ["fal.ai", "openai", "anthropic", "elevenlabs", "stability", "runway", "stripe"]
    for name in names:
        conn = m.ProviderConnection(
            provider=f"{name}-stub", display_name=name, status="stub",
            config={"mode": "stub", "note": "No real credentials connected"},
        )
        db.add(conn)
        db.flush()
        db.add(m.ProviderHealthCheck(
            provider_connection_id=conn.id, provider=conn.provider, status="ok",
            latency_ms=None, detail="STUB — no real probe performed; provider not connected",
        ))
    db.commit()
    return len(names)


def get_routes(db: Session, job_type: str, tier: str) -> list[m.ModelRoutingPolicy]:
    ensure_default_routes(db)
    return (
        db.query(m.ModelRoutingPolicy)
        .filter(
            m.ModelRoutingPolicy.job_type == job_type,
            m.ModelRoutingPolicy.tier == tier,
            m.ModelRoutingPolicy.is_active.is_(True),
        )
        .order_by(m.ModelRoutingPolicy.priority.asc())
        .all()
    )


def provider_is_down(db: Session, provider: str) -> bool:
    """Latest health check says down (``provider_health_checks``)."""
    row = (
        db.query(m.ProviderHealthCheck)
        .filter(m.ProviderHealthCheck.provider == provider)
        .order_by(m.ProviderHealthCheck.checked_at.desc())
        .first()
    )
    return bool(row and row.status == "down")


def daily_cost_cents(db: Session, user_id) -> int:
    total = db.query(func.coalesce(func.sum(m.CostRecord.cost_cents), 0)).filter(
        m.CostRecord.user_id == user_id,
        m.CostRecord.created_at >= _today_start(),
    ).scalar()
    return int(total or 0)


def daily_job_count(db: Session, user_id) -> int:
    return db.query(m.ProviderUsage).filter(
        m.ProviderUsage.user_id == user_id,
        m.ProviderUsage.created_at >= _today_start(),
    ).count()


def _record_quota_event(db: Session, user, quota_type: str, limit: int, used: int, event: str, details: dict | None = None) -> None:
    db.add(m.QuotaEvent(
        user_id=user.id, quota_type=quota_type, limit_value=limit,
        used_value=used, event=event, details=details or {},
    ))
    db.commit()


def _has_override(db: Session, user: m.User) -> bool:
    """An approved budget-override recorded today for this user."""
    row = (
        db.query(m.ApprovalRecord)
        .filter(
            m.ApprovalRecord.kind == "budget_override",
            m.ApprovalRecord.status == "approved",
            m.ApprovalRecord.created_at >= _today_start(),
        )
        .filter(
            (m.ApprovalRecord.requested_by == user.email)
            | (m.ApprovalRecord.payload.isnot(None))
        )
        .order_by(m.ApprovalRecord.decided_at.desc())
        .first()
    )
    if not row:
        return False
    payload = row.payload or {}
    return payload.get("user_id") in (None, str(user.id)) or row.requested_by == user.email


def check_budget_and_quota(db: Session, user: m.User, tier: str, est_cost_cents: int,
                           charge_credits: bool = True) -> None:
    """Enforce daily job quota + daily cost cap. Raises on hard stop."""
    if plans.is_owner(user):
        return
    # Credits (Dec 19, 2026): 1 credit per gateway job, on top of
    # daily caps. Honest 402 when balance cannot cover it.
    # Internal maker->gateway calls pass charge_credits=False: the
    # maker already charged its advertised price (text 1 / image 5),
    # so the gateway leg must not charge a second credit.
    if charge_credits:
        # No-refunds policy: pre-check balance only; the final charge
        # is written in route_job after a real provider succeeds.
        from core import credits as _credits
        try:
            _credits.precheck(db, user, "gateway_job")
        except Exception as exc:
            raise QuotaExceededError(str(getattr(exc, "detail", exc))) from exc
    limits = plans.limits_for_tier(tier)

    job_limit = limits.get("daily_jobs")
    if job_limit is not None:
        used_jobs = daily_job_count(db, user.id)
        if used_jobs >= job_limit:
            _record_quota_event(db, user, "daily_jobs", job_limit, used_jobs, "exceeded",
                                {"detail": f"Daily job quota reached ({used_jobs}/{job_limit})"})
            raise QuotaExceededError(f"Daily job quota reached ({used_jobs}/{job_limit} jobs)")

    cost_cap = limits.get("daily_cost_cents")
    user_policy = (
        db.query(m.BudgetPolicy)
        .filter(
            m.BudgetPolicy.scope == "user",
            m.BudgetPolicy.scope_id == str(user.id),
            m.BudgetPolicy.is_active.is_(True),
            m.BudgetPolicy.period == "daily",
        )
        .first()
    )
    if user_policy is not None:
        cost_cap = user_policy.cap_cents if cost_cap is None else min(cost_cap, user_policy.cap_cents)
    if cost_cap is None:
        return
    used = daily_cost_cents(db, user.id)
    projected = used + est_cost_cents
    threshold = user_policy.alert_threshold_pct if user_policy else 80
    if projected >= cost_cap:
        if _has_override(db, user):
            _record_quota_event(db, user, "daily_cost", cost_cap, projected, "override_used",
                                {"detail": "Approved budget override applied"})
            return
        _record_quota_event(db, user, "daily_cost", cost_cap, projected, "exceeded",
                            {"detail": f"Daily cost cap reached ({projected}/{cost_cap} cents)"})
        raise BudgetExceededError(
            f"Daily cost budget reached ({projected}/{cost_cap} cents). "
            "An owner-approved budget override is required to continue."
        )
    if projected >= cost_cap * threshold / 100:
        warned = db.query(m.QuotaEvent).filter(
            m.QuotaEvent.user_id == user.id,
            m.QuotaEvent.quota_type == "daily_cost",
            m.QuotaEvent.event == "warning",
            m.QuotaEvent.created_at >= _today_start(),
        ).first()
        if not warned:
            _record_quota_event(db, user, "daily_cost", cost_cap, projected, "warning",
                                {"detail": f"Daily cost at {projected}/{cost_cap} cents ({threshold}% threshold)"})


def _call_stub_provider(route: m.ModelRoutingPolicy, prompt: str) -> str:
    """The stub 'call': succeeds unless the provider is marked down.

    A real provider call replaces this function only — routing, ledger and
    guardrails stay the same. Never return a stub result as a real one.
    """
    return stub_output_for(route.provider, route.model, prompt)


def route_job(
    db: Session,
    user: m.User,
    job_type: str,
    tier: str = "standard",
    prompt: str = "",
    project_id: str | None = None,
    studio: str | None = None,
    acceptance_evidence: dict | None = None,
    voice_clone: bool = False,
    style: str | None = None,
    preferred_provider: str | None = None,
    charge_credits: bool = True,
    deadline_s: float = INTERACTIVE_DEADLINE_S,
) -> dict:
    """Route one job through the gateway. Returns the job result dict.

    Smart routing: configured real providers are tried first (ordered by
    quality for Creator/owner + reasoning tier, by cost for Starter/trial/
    efficient), then the stub routes in routing-table priority order. With
    no provider configured the result is exactly the old stub behaviour.
    ``style`` (image jobs) selects an image style preset from
    ``core/styles.py`` when that module exists; otherwise it is ignored.
    ``preferred_provider`` (e.g. ``"cloudflare_workers_ai"`` for Fast mode) moves that
    provider's real candidates to the front of the try order when it is
    configured; when it is not configured the order is unchanged and the
    caller reports the fast path as unavailable — never a silent downgrade
    presented as the fast route.
    """
    if job_type not in JOB_TYPES:
        raise NoRouteError(f"Unknown job_type '{job_type}'; must be one of {list(JOB_TYPES)}")
    if tier not in TIERS:
        raise NoRouteError(f"Unknown tier '{tier}'; must be one of {list(TIERS)}")

    # --- tier gates (server-side) -------------------------------------------
    feature = plans.JOB_FEATURES[job_type]
    if not plans.has_feature(db, user, feature):
        raise TierGateError(
            f"Job type '{job_type}' requires feature '{feature}' — "
            "included on Creator ($10/mo), Pro ($20/mo), Studio ($50/mo) "
            "and Universe ($70/mo, everything included), or use the 7-day free trial."
        )
    if voice_clone and not plans.has_feature(db, user, "voice_cloning"):
        raise TierGateError(
            "Voice cloning is included on Creator ($10/mo), Pro ($20/mo), "
            "Studio ($50/mo) and Universe ($70/mo, everything included).")

    routes = get_routes(db, job_type, tier)
    if not routes:
        raise NoRouteError(f"No active routes for job_type={job_type} tier={tier}")

    # --- smart routing: real providers first, stubs as fallback -------------
    # Cascade routing: a standard-tier text job whose prompt classifies
    # as hard escalates to reasoning-tier free models (quality floor for
    # hard prompts; easy prompts stay on the fast free defaults).
    effective_tier = tier
    if tier == "standard" and JOB_CAPABILITY.get(job_type) == "text" \
            and classify_difficulty(prompt) == "hard":
        effective_tier = "reasoning"
    candidates = _build_candidates(db, user, job_type, effective_tier, routes, prompt)
    if preferred_provider:
        # Fast mode: the preferred provider's REAL candidates try first
        # (stable — relative order inside each group is preserved). When
        # the provider is not configured it has no real candidates here,
        # so the order is unchanged by construction.
        candidates = [c for c in candidates if c.get("real") and c["provider"] == preferred_provider and not c.get("cooldown")] + \
                     [c for c in candidates if not (c.get("real") and c["provider"] == preferred_provider and not c.get("cooldown"))]
    plan_tier = plans.get_user_tier(db, user)
    check_budget_and_quota(db, user, plan_tier, candidates[0]["est_cost_cents"],
                           charge_credits=charge_credits)

    trace_id = uuid.uuid4().hex
    started = _utcnow()
    deadline_at = time.monotonic() + max(5.0, deadline_s)
    real_tried = 0
    attempts: list[dict] = []
    output: str | None = None
    audio_b64: str | None = None
    chosen: dict | None = None
    real_result: providers.ProviderResult | None = None
    for candidate in candidates:
        if candidate["real"]:
            remaining = deadline_at - time.monotonic()
            if remaining < 3.0 or real_tried >= MAX_REAL_CANDIDATES:
                attempts.append({"provider": candidate["provider"], "model": candidate["model"],
                                 "ok": False, "real": True,
                                 "error": "skipped: interactive deadline budget exhausted"})
                continue
            real_tried += 1
        if not candidate["real"] and provider_is_down(db, candidate["provider"]):
            attempts.append({"provider": candidate["provider"], "model": candidate["model"],
                             "ok": False, "error": "provider marked down"})
            continue
        last_error: Exception | None = None
        attempt = 0
        for attempt in range(candidate["max_retries"] + 1):
            attempt_started = time.monotonic()
            try:
                if candidate["real"]:
                    remaining = deadline_at - time.monotonic()
                    cap = PER_ATTEMPT_CAP_S.get(JOB_CAPABILITY.get(job_type) or "text", 20.0)
                    output, real_result, audio_b64 = _call_real_provider(
                        candidate, job_type, prompt, tier, style=style,
                        timeout=max(2.0, min(cap, remaining)))
                else:
                    output = _call_stub_provider(candidate["route"], prompt)
                chosen = candidate
                break
            except (providers.ProviderError, StubProviderError) as exc:
                last_error = exc
                # Auth/rate-limit/quota failures never succeed on an
                # immediate retry — stop burning quota/time, record
                # true key health, and fall through to the next key.
                from . import key_health as _kh2
                _state, _reason = _kh2.classify(False, str(exc))
                if candidate["real"]:
                    _keyless.record_lane_result(candidate["provider"], False)
                    _kh2.record_health(db, _kh2.ADAPTER_TO_KEY.get(candidate["provider"], candidate["provider"]),
                                       _state, str(exc))
                if _reason in ("auth_rejected", "rate_limit_or_quota", "missing_key"):
                    break
                # Retry same provider only on a fast transient failure
                # with deadline headroom; slow failures move on.
                if time.monotonic() - attempt_started > 5.0:
                    break
                if deadline_at - time.monotonic() < 10.0:
                    break
                time.sleep(0.05 * (2 ** attempt))  # exponential backoff
        if chosen is not None:
            if candidate["real"]:
                _keyless.record_lane_result(candidate["provider"], True)
                from . import key_health as _kh3
                _kh3.record_health(db, _kh3.ADAPTER_TO_KEY.get(candidate["provider"], candidate["provider"]),
                                   "healthy", f"real {job_type} job succeeded via {candidate['model']}")
            attempts.append({"provider": candidate["provider"], "model": candidate["model"],
                             "ok": True, "retries": attempt,
                             "real": candidate["real"]})
            break
        attempts.append({"provider": candidate["provider"], "model": candidate["model"],
                         "ok": False, "real": candidate["real"],
                         "error": str(last_error or "provider failed")})

    duration_ms = int((_utcnow() - started).total_seconds() * 1000)
    if chosen is None or output is None:
        db.add(m.TraceRecord(trace_id=trace_id, span_name=f"gateway:{job_type}", job_type=job_type,
                             user_id=user.id, duration_ms=duration_ms, cost_cents=0,
                             status="error", meta={"attempts": attempts}))
        db.commit()
        raise NoRouteError(f"All providers failed for job_type={job_type} tier={tier}: {attempts}")

    # --- per-job cost ledger (§74) ------------------------------------------
    # Real jobs record the provider-reported cost when known, otherwise the
    # published-price estimate (flagged as estimated); stub jobs keep the
    # would-be routing-table cost. Budget guardrails above already ran.
    is_real = bool(chosen["real"])
    if is_real and charge_credits:
        # Final charge on success only — stub/failure never charged,
        # completed charge never refunded (no-refunds policy).
        from core import credits as _credits_charge
        _credits_charge.spend(db, user, "gateway_job")
    if is_real and real_result is not None:
        cost_cents = real_result.cost_cents
        cost_estimated = real_result.cost_estimated
        usage_status = "completed"
        cost_note = ("REAL" if not cost_estimated else "REAL (estimated cost — "
                     "published list prices, Dec 2026; not a quote)")
    else:
        cost_cents = chosen["est_cost_cents"]
        cost_estimated = False  # stub cost is the fixed would-be table cost
        usage_status = "stub"
        cost_note = "STUB"
    job_id = uuid.uuid4()
    db.add(m.ProviderUsage(
        user_id=user.id, project_id=project_id, job_type=job_type, tier=tier,
        provider=chosen["provider"], model=chosen["model"], units=1,
        cost_cents=cost_cents, status=usage_status, job_ref=str(job_id),
    ))
    db.add(m.CostRecord(
        user_id=user.id, project_id=project_id, studio=studio or job_type,
        job_type=job_type, provider=chosen["provider"], cost_cents=cost_cents,
        currency="USD", period=_utcnow().strftime("%Y-%m-%d"),
        description=f"{cost_note} {job_type} via {chosen['provider']}:{chosen['model']}"
                    + (" (real charge by the provider)" if is_real and not cost_estimated
                       else " (would-be cost, no real charge)" if not is_real
                       else " (estimated cost, no quote)"),
    ))
    db.add(m.TraceRecord(
        trace_id=trace_id, span_name=f"gateway:{job_type}", job_type=job_type,
        user_id=user.id, provider=chosen["provider"], duration_ms=duration_ms,
        cost_cents=cost_cents, status=usage_status,
        meta={"attempts": attempts, "job_id": str(job_id),
              "real": is_real, "cost_estimated": cost_estimated},
    ))
    db.commit()

    # --- acceptance checks (§72) on job completion --------------------------
    acceptance_result = None
    output_type = JOB_ACCEPTANCE.get(job_type)
    if acceptance_evidence is not None and output_type:
        acceptance_result = acceptance.check_output(output_type, acceptance_evidence)

    return {
        "job_id": str(job_id),
        "trace_id": trace_id,
        "job_type": job_type,
        "tier": tier,
        "provider": chosen["provider"],
        "model": chosen["model"],
        "status": "completed" if is_real else "stub_completed",
        "stub": not is_real,
        "output": output,
        "cost_cents": cost_cents,
        "cost_estimated": cost_estimated,
        "audio_b64": audio_b64,
        "attempts": attempts,
        "acceptance": acceptance_result,
        "note": ("Real generation via " + chosen["provider"] + " — a real provider "
                 "charge may apply."
                 if is_real else
                 "STUB result — no real generation was performed and no real provider was called."),
    }


def to_http_error(exc: GatewayError) -> HTTPException:
    return HTTPException(status_code=exc.status_code, detail=str(exc))
