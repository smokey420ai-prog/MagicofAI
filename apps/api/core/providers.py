"""Real provider adapters for the model gateway (Part XIV §69–§70).

CREDENTIAL-GATED, FREE BUILD ONLY
----------------------------------
Every adapter is enabled ONLY when its API key / base URL env var is set
(see ``core/config.py``). With no key set the adapter reports itself
unavailable and the gateway falls back to the existing honestly-labelled
stub — no paid API is ever called, no money is ever spent, and no
credentials are ever read from a connected account or credential store.
Environment variables only. Key values are never returned, logged, or
stored; the public ``provider_status()`` output reports only
``configured: true/false`` plus model names.

Common interface
----------------
All adapters expose the same capability methods — ``generate_text``,
``generate_image``, ``synthesize_speech`` (bytes), ``transcribe`` — each
returning a :class:`ProviderResult` with ``provider``, ``model``,
``cost_cents`` (real cost when the provider reports usage, otherwise a
published-price *estimate* flagged by ``cost_estimated=True``), and
``latency_ms``. Capabilities an adapter does not support raise
:class:`ProviderNotSupportedError`; a missing key raises
:class:`ProviderUnavailableError`; a failed call raises
:class:`ProviderError`. The gateway treats all three as "try the next
route".

Pricing in ``PRICING_USD`` is published list pricing as of Dec 2026 and
is used ONLY to estimate costs — it is not a quote and may be stale.
ElevenLabs v4/v4 Turbo rates come from the draft integration plan
(``docs/eleven-v4-voice-integration-plan.md``) and are secondary-source
only; verify against ElevenLabs' official pricing before committing spend.

FREE TIERS (verified Dec 2026, see ``docs/INTELLIGENCE-SOURCES.md``)
----------------------------------------------------------------------
- Gemini free tier — 2.5 Flash / 2.5 Flash-Lite (per-model quotas).
  This is the default FREE hosted text route (Dec 10, 2026: Groq was
  dropped entirely per owner direction — see ``docs/INTELLIGENCE-SOURCES.md`` §20).
- Ollama — free local runtime, no key.
- ElevenLabs free plan — 10,000 credits/mo (~10 min v4), non-commercial
  only, NO cloning: demo use only.
- PAID ONLY, never free: OpenAI API (no signup credits, $5 minimum
  prepay), Hugging Face Inference (no free credits on Free accounts —
  calls return HTTP 402 until credits are bought), fal.ai (pay-per-output
  only, no ongoing free tier). These adapters are credential-gated and
  labelled ``paid_only`` in provider status; never present them as free.
"""

from __future__ import annotations

import base64
import datetime as dt
import time
from dataclasses import dataclass, field
from typing import Any, Iterator

import httpx

from .config import settings

# --------------------------------------------------------------------------
# Errors
# --------------------------------------------------------------------------


class ProviderError(Exception):
    """A provider call failed (network, HTTP error, malformed response)."""


class ProviderUnavailableError(ProviderError):
    """Adapter not configured (no API key / base URL) — gateway falls back."""


class ProviderNotSupportedError(ProviderError):
    """Adapter does not offer this capability."""


# --------------------------------------------------------------------------
# Result
# --------------------------------------------------------------------------


@dataclass
class ProviderResult:
    """Standard result from any adapter capability call."""

    provider: str
    model: str
    text: str | None = None  # generated text, or a media URL (images)
    data: bytes | None = None  # raw media bytes (image / audio)
    mime_type: str | None = None
    cost_cents: int = 0  # real cost when usage is reported, else estimate
    cost_estimated: bool = True  # False only when the provider reported usage
    latency_ms: int = 0
    usage: dict[str, Any] = field(default_factory=dict)
    stub: bool = False  # always False for real providers

    def audio_b64(self) -> str | None:
        if self.data is None:
            return None
        return base64.b64encode(self.data).decode("ascii")

    def image_data_uri(self) -> str | None:
        if self.data is None:
            return None
        mime = self.mime_type or "image/png"
        return f"data:{mime};base64," + base64.b64encode(self.data).decode("ascii")


# --------------------------------------------------------------------------
# Pricing (published list prices, Dec 2026 — ESTIMATES ONLY, see module doc)
# --------------------------------------------------------------------------
# Keys: (provider, model). Values: USD per unit.
#   input_per_mtok / output_per_mtok — text models, per 1M tokens
#   per_image                       — flat per generated image
#   per_1k_chars                    — TTS, per 1,000 characters
#   per_minute / per_hour           — transcription, audio length
PRICING_USD: dict[tuple[str, str], dict[str, float]] = {
    ("openai", "gpt-4o-mini"): {"input_per_mtok": 0.15, "output_per_mtok": 0.60},
    ("openai", "gpt-4o"): {"input_per_mtok": 2.50, "output_per_mtok": 10.00},
    ("openai", "dall-e-3"): {"per_image": 0.04},
    ("openai", "tts-1"): {"per_1k_chars": 0.015},
    ("openai", "tts-1-hd"): {"per_1k_chars": 0.030},
    ("openai", "whisper-1"): {"per_minute": 0.006},
    ("gemini", "gemini-2.5-flash"): {"input_per_mtok": 0.30, "output_per_mtok": 2.50},
    ("gemini", "gemini-2.5-flash-image"): {"per_image": 0.039},
    # OpenRouter :free models and NVIDIA NIM prototyping cost $0 — the "*"
    # fallback covers every :free / NIM model id (roster verified live Dec 10, 2026).
    ("openrouter", "*"): {"input_per_mtok": 0.0, "output_per_mtok": 0.0},
    ("nvidia-nim", "*"): {"input_per_mtok": 0.0, "output_per_mtok": 0.0},
    ("fal.ai", "fal-ai/flux/schnell"): {"per_image": 0.003},
    ("fal.ai", "fal-ai/flux-pro"): {"per_image": 0.05},
    # ElevenLabs v4 rates are secondary-source (see module doc); list prices.
    ("elevenlabs", "eleven_v4"): {"per_1k_chars": 0.08},
    ("elevenlabs", "eleven_v4_turbo"): {"per_1k_chars": 0.04},
    ("ollama", "*"): {},  # local inference: free
    ("huggingface", "*"): {},  # HF Inference pricing varies by model; recorded as $0 estimate
    ("pollinations", "*"): {"input_per_mtok": 0.0, "output_per_mtok": 0.0},  # keyless free text
    ("cohere", "*"): {"input_per_mtok": 0.0, "output_per_mtok": 0.0},  # trial key: $0, rate-limited
}


def _usd_to_cents(usd: float) -> int:
    return max(0, round(usd * 100))


def _token_cost_cents(provider: str, model: str, usage: dict[str, Any],
                      prompt_chars: int = 0) -> tuple[int, bool]:
    """Cost in cents from provider-reported token usage (real) or a
    character-based token estimate (flagged as estimated)."""
    pricing = PRICING_USD.get((provider, model)) or PRICING_USD.get((provider, "*")) or {}
    in_tok = usage.get("prompt_tokens") or usage.get("input_tokens")
    out_tok = usage.get("completion_tokens") or usage.get("output_tokens")
    if in_tok is not None or out_tok is not None:
        usd = ((in_tok or 0) * pricing.get("input_per_mtok", 0)
               + (out_tok or 0) * pricing.get("output_per_mtok", 0)) / 1_000_000
        return _usd_to_cents(usd), False
    if "per_1k_chars" in pricing:
        return _usd_to_cents(pricing["per_1k_chars"] * prompt_chars / 1000), True
    # Estimate tokens as ~4 chars per token when the provider gave no usage.
    est_in = max(1, prompt_chars // 4)
    usd = est_in * pricing.get("input_per_mtok", 0) / 1_000_000
    return _usd_to_cents(usd), True


def _chars_cost_cents(provider: str, model: str, n_chars: int) -> int:
    pricing = PRICING_USD.get((provider, model)) or {}
    return _usd_to_cents(pricing.get("per_1k_chars", 0) * n_chars / 1000)


def _flat_cost_cents(provider: str, model: str, key: str = "per_image") -> int:
    pricing = PRICING_USD.get((provider, model)) or {}
    return _usd_to_cents(pricing.get(key, 0))


def _estimate_tokens(text: str) -> int:
    return max(1, len(text) // 4)


# --------------------------------------------------------------------------
# Base adapter
# --------------------------------------------------------------------------

#: Capability names used across adapters and the gateway.
CAPABILITIES = ("text", "image", "speech", "transcribe")

# Interactive deadline budget (Round 2): a single provider call may
# not hang the request. Gateway passes a per-attempt timeout derived
# from its ~45s overall deadline; this is the default cap.
HTTP_TIMEOUT_S = 45.0


class BaseProvider:
    """One real provider. Subclasses implement the capabilities they offer."""

    name: str = ""  # registry key, e.g. "openai"
    display_name: str = ""
    capabilities: frozenset[str] = frozenset()
    #: capability -> default model
    default_models: dict[str, str] = {}
    #: shown in provider status when this adapter is not configured.
    not_configured_note: str = "No API key configured — stub behaviour"
    #: True when the provider has NO usable free tier (OpenAI, fal.ai, HF).
    #: Shown in provider status; never present a paid-only provider as free.
    paid_only: bool = False
    #: False = commercial guard (P0 Dec 20, 2026): free/trial terms do
    #: not allow serving regular (paying) users — gateway routes this
    #: adapter for the owner only, never for user jobs. Direct callers
    #: (voice/studios) must apply the same owner check.
    user_routable: bool = True
    #: Human-readable free-tier terms when one exists (None = no free tier).
    free_tier: str | None = None

    # -- availability ------------------------------------------------------
    def is_configured(self) -> bool:
        raise NotImplementedError

    def require_configured(self) -> None:
        if not self.is_configured():
            raise ProviderUnavailableError(
                f"Provider '{self.name}' is not configured: set its API key env var "
                "(see .env.example); gateway will fall back to the stub."
            )

    # -- public status (never includes secrets) ----------------------------
    def status(self) -> dict[str, Any]:
        return {
            "provider": self.name,
            "display_name": self.display_name,
            "configured": self.is_configured(),
            "capabilities": sorted(self.capabilities) if self.is_configured() else [],
            "models": dict(self.default_models) if self.is_configured() else {},
            "paid_only": self.paid_only,
            "free_tier": self.free_tier,
            "note": None if self.is_configured() else self.not_configured_note,
        }

    # -- capabilities (override what you support) ---------------------------
    def generate_text(self, prompt: str, model: str | None = None, **kwargs: Any) -> ProviderResult:
        raise ProviderNotSupportedError(f"{self.name} does not support text generation")

    def generate_image(self, prompt: str, model: str | None = None, **kwargs: Any) -> ProviderResult:
        raise ProviderNotSupportedError(f"{self.name} does not support image generation")

    def synthesize_speech(self, text: str, voice_id: str | None = None,
                          model: str | None = None, **kwargs: Any) -> ProviderResult:
        raise ProviderNotSupportedError(f"{self.name} does not support speech synthesis")

    def synthesize_speech_stream(self, text: str, voice_id: str | None = None,
                                 model: str | None = None, **kwargs: Any) -> Iterator[bytes]:
        raise ProviderNotSupportedError(f"{self.name} does not support speech streaming")

    def transcribe(self, audio_bytes: bytes, filename: str = "audio.mp3",
                   model: str | None = None, **kwargs: Any) -> ProviderResult:
        raise ProviderNotSupportedError(f"{self.name} does not support transcription")

    # -- health --------------------------------------------------------------
    def health_check(self) -> dict[str, Any]:
        """Cheap liveness probe. Never raises; returns ok/latency/detail."""
        started = time.monotonic()
        try:
            self.require_configured()
            ok, detail = self._probe()
        except ProviderUnavailableError as exc:
            return {"provider": self.name, "ok": False, "latency_ms": 0,
                    "detail": str(exc)}
        except Exception as exc:  # noqa: BLE001 - health must never raise
            return {"provider": self.name, "ok": False,
                    "latency_ms": int((time.monotonic() - started) * 1000),
                    "detail": f"probe failed: {exc}"}
        return {"provider": self.name, "ok": ok,
                "latency_ms": int((time.monotonic() - started) * 1000), "detail": detail}

    def _probe(self) -> tuple[bool, str]:
        raise NotImplementedError

    # -- HTTP helpers ---------------------------------------------------------
    @staticmethod
    def _client(timeout: float | None = None) -> httpx.Client:
        # Default trust_env (use the ambient proxy): direct connections do
        # NOT work in this sandbox — the egress proxy is mandatory (direct
        # HTTPS fails with SSL WRONG_VERSION_NUMBER) — so provider calls
        # must go through the proxy when one is configured. The old
        # trust_env=False workaround only hid a different bug: httpx
        # 0.28.1 choked on bracketed IPv6 entries in no_proxy
        # (``[::1]`` -> mount ``all://*[::1]`` -> ``Invalid port: ':1]'``),
        # which ``core/__init__.py`` now normalizes at import. If client
        # construction still fails (a differently malformed proxy env),
        # fall back to direct so the gateway can report honestly instead
        # of crashing the call.
        cap = timeout if timeout and timeout > 0 else HTTP_TIMEOUT_S
        try:
            return httpx.Client(timeout=cap)
        except Exception:  # noqa: BLE001 - malformed proxy env; direct fallback
            return httpx.Client(timeout=cap, trust_env=False)

    @staticmethod
    def _raise_for_response(resp: httpx.Response, provider: str) -> None:
        if resp.status_code < 400:
            return
        body = resp.text[:500]
        raise ProviderError(f"{provider} HTTP {resp.status_code}: {body}")


# --------------------------------------------------------------------------
# OpenAI-compatible (OpenAI itself + any OpenAI-compatible endpoint)
# --------------------------------------------------------------------------


class OpenAICompatibleAdapter(BaseProvider):
    """Chat completions, images, TTS and Whisper over an OpenAI-compatible API.

    PAID ONLY — the OpenAI API has no usable free tier (no signup credits,
    $5 minimum prepay). Never present it as a free dependency.
    """

    name = "openai"
    display_name = "OpenAI"
    capabilities = frozenset({"text", "image", "speech", "transcribe"})
    default_models = {"text": "gpt-4o-mini", "image": "dall-e-3",
                      "speech": "tts-1", "transcribe": "whisper-1"}
    paid_only = True
    not_configured_note = ("Paid only — no free tier ($5 minimum prepay). "
                           "No API key configured — stub behaviour")

    def __init__(self, base_url: str | None = None, api_key: str | None = None):
        self.base_url = (base_url or settings.OPENAI_BASE_URL).rstrip("/")
        self.api_key = api_key if api_key is not None else settings.OPENAI_API_KEY

    def is_configured(self) -> bool:
        return bool(self.api_key)

    def _headers(self) -> dict[str, str]:
        return {"Authorization": f"Bearer {self.api_key}"}

    def _probe(self) -> tuple[bool, str]:
        with self._client() as client:
            resp = client.get(f"{self.base_url}/models", headers=self._headers(),
                              timeout=10.0)
        if resp.status_code == 200:
            return True, "GET /models OK"
        return False, f"GET /models returned HTTP {resp.status_code}"

    def generate_text(self, prompt: str, model: str | None = None, **kwargs: Any) -> ProviderResult:
        self.require_configured()
        model = model or self.default_models["text"]
        started = time.monotonic()
        payload = {
            "model": model,
            "messages": [{"role": "user", "content": prompt}],
            "temperature": kwargs.get("temperature", 0.7),
            "max_tokens": kwargs.get("max_tokens", 2048),
        }
        with self._client(kwargs.get("timeout")) as client:
            resp = client.post(f"{self.base_url}/chat/completions",
                               headers=self._headers(), json=payload)
        self._raise_for_response(resp, self.name)
        body = resp.json()
        text = body["choices"][0]["message"]["content"] or ""
        usage = body.get("usage", {}) or {}
        cost, estimated = _token_cost_cents(self.name, model, usage, len(prompt))
        return ProviderResult(provider=self.name, model=model, text=text,
                              cost_cents=cost, cost_estimated=estimated,
                              latency_ms=int((time.monotonic() - started) * 1000),
                              usage={"prompt_tokens": usage.get("prompt_tokens"),
                                     "completion_tokens": usage.get("completion_tokens")})

    def generate_image(self, prompt: str, model: str | None = None, **kwargs: Any) -> ProviderResult:
        self.require_configured()
        model = model or self.default_models["image"]
        started = time.monotonic()
        payload = {"model": model, "prompt": prompt,
                   "size": kwargs.get("size", "1024x1024"), "n": 1}
        if model == "dall-e-3":
            payload["response_format"] = "b64_json"
        with self._client(kwargs.get("timeout")) as client:
            resp = client.post(f"{self.base_url}/images/generations",
                               headers=self._headers(), json=payload)
        self._raise_for_response(resp, self.name)
        item = resp.json()["data"][0]
        cost = _flat_cost_cents(self.name, model)
        latency = int((time.monotonic() - started) * 1000)
        if item.get("b64_json"):
            data = base64.b64decode(item["b64_json"])
            return ProviderResult(provider=self.name, model=model, data=data,
                                  mime_type="image/png", cost_cents=cost,
                                  latency_ms=latency)
        return ProviderResult(provider=self.name, model=model, text=item.get("url"),
                              cost_cents=cost, latency_ms=latency)

    def synthesize_speech(self, text: str, voice_id: str | None = None,
                          model: str | None = None, **kwargs: Any) -> ProviderResult:
        self.require_configured()
        model = model or self.default_models["speech"]
        started = time.monotonic()
        payload = {"model": model, "input": text, "voice": voice_id or "alloy"}
        with self._client(kwargs.get("timeout")) as client:
            resp = client.post(f"{self.base_url}/audio/speech",
                               headers=self._headers(), json=payload)
        self._raise_for_response(resp, self.name)
        return ProviderResult(provider=self.name, model=model, data=resp.content,
                              mime_type="audio/mpeg",
                              cost_cents=_chars_cost_cents(self.name, model, len(text)),
                              latency_ms=int((time.monotonic() - started) * 1000),
                              usage={"characters": len(text)})

    def transcribe(self, audio_bytes: bytes, filename: str = "audio.mp3",
                   model: str | None = None, **kwargs: Any) -> ProviderResult:
        self.require_configured()
        model = model or self.default_models["transcribe"]
        started = time.monotonic()
        with self._client() as client:
            resp = client.post(
                f"{self.base_url}/audio/transcriptions", headers=self._headers(),
                data={"model": model},
                files={"file": (filename, audio_bytes, "audio/mpeg")},
            )
        self._raise_for_response(resp, self.name)
        text = resp.json().get("text", "")
        return ProviderResult(provider=self.name, model=model, text=text,
                              cost_cents=0, cost_estimated=True,
                              latency_ms=int((time.monotonic() - started) * 1000))


class CustomOpenAIAdapter(OpenAICompatibleAdapter):
    """Generic OpenAI-compatible cloud provider slot (Dec 19, 2026).

    Adding a new provider stays open-ended: set CUSTOM_PROVIDER_BASE_URL
    + CUSTOM_PROVIDER_API_KEY + CUSTOM_PROVIDER_MODEL (env or KeyForge)
    and the brain can learn from it — no code change and no connected
    device. Text only; cost is unknown until the provider's pricing is
    recorded, so it is ``paid_only`` (P0 Dec 20, 2026): the gateway
    never auto-routes it to anyone, because an unknown-cost endpoint
    must not spend by default. Owner health/status still see it.
    """

    name = "custom"
    capabilities = frozenset({"text"})
    paid_only = True
    user_routable = False
    not_configured_note = ("Custom provider slot empty — set CUSTOM_PROVIDER_BASE_URL, "
                           "CUSTOM_PROVIDER_API_KEY and CUSTOM_PROVIDER_MODEL to add any "
                           "OpenAI-compatible cloud provider.")

    @property
    def display_name(self) -> str:  # type: ignore[override]
        return settings.CUSTOM_PROVIDER_NAME or "Custom provider"

    def __init__(self):
        super().__init__(base_url=settings.CUSTOM_PROVIDER_BASE_URL or "https://invalid.local/v1",
                         api_key=settings.CUSTOM_PROVIDER_API_KEY)
        self.default_models = {"text": settings.CUSTOM_PROVIDER_MODEL}

    def is_configured(self) -> bool:
        return bool(settings.CUSTOM_PROVIDER_BASE_URL and settings.CUSTOM_PROVIDER_API_KEY
                    and settings.CUSTOM_PROVIDER_MODEL)


# --------------------------------------------------------------------------
# Google Gemini
# --------------------------------------------------------------------------


class GeminiAdapter(BaseProvider):
    """Google Gemini via the Generative Language REST API (API-key auth).

    Free tier exists (Flash / Flash-Lite, per-model quotas); Flash-Lite
    is the recommended free fallback. Dec 2026: Gemini 2.5 Flash/Pro are
    deprecated and Google auto-routes them (2.5 Flash → 3.5 Flash-Lite,
    2.5 Pro → 3.8 Flash), so the 2.5 default below still resolves — but
    verify the current free models in AI Studio, since Google no longer
    publishes a fixed per-model limit table (limits are per-project).
    Free-tier prompts may be used to improve Google's products.
    """

    name = "gemini"
    display_name = "Google Gemini"
    capabilities = frozenset({"text", "image"})
    default_models = {"text": "gemini-3.5-flash-lite", "image": "gemini-2.5-flash-image"}
    free_tier = ("Free tier: Gemini Flash / Flash-Lite (per-model quotas; Flash-Lite is the free fallback; "
                 "2.5 models auto-route to 3.5 Flash-Lite / 3.8 Flash from Dec 1, 2026 — verify in AI Studio)")
    _API = "https://generativelanguage.googleapis.com/v1beta"

    def is_configured(self) -> bool:
        return bool(settings.GEMINI_API_KEY)

    def _probe(self) -> tuple[bool, str]:
        with self._client() as client:
            resp = client.get(f"{self._API}/models",
                              params={"key": settings.GEMINI_API_KEY, "pageSize": 1},
                              timeout=10.0)
        if resp.status_code == 200:
            return True, "GET /models OK"
        return False, f"GET /models returned HTTP {resp.status_code}"

    def _generate_content(self, model: str, prompt: str, **kwargs: Any) -> tuple[dict, int]:
        started = time.monotonic()
        payload: dict[str, Any] = {"contents": [{"parts": [{"text": prompt}]}]}
        if kwargs.get("generation_config"):
            payload["generationConfig"] = kwargs["generation_config"]
        with self._client(kwargs.get("timeout")) as client:
            resp = client.post(
                f"{self._API}/models/{model}:generateContent",
                params={"key": settings.GEMINI_API_KEY}, json=payload)
        self._raise_for_response(resp, self.name)
        return resp.json(), int((time.monotonic() - started) * 1000)

    @staticmethod
    def _parts_text(body: dict) -> str:
        parts = (body.get("candidates") or [{}])[0].get("content", {}).get("parts", [])
        return "".join(p.get("text", "") for p in parts)

    def generate_text(self, prompt: str, model: str | None = None, **kwargs: Any) -> ProviderResult:
        self.require_configured()
        model = model or self.default_models["text"]
        body, latency = self._generate_content(model, prompt, **kwargs)
        usage_meta = body.get("usageMetadata", {}) or {}
        usage = {"prompt_tokens": usage_meta.get("promptTokenCount"),
                 "completion_tokens": usage_meta.get("candidatesTokenCount")}
        cost, estimated = _token_cost_cents(self.name, model, usage, len(prompt))
        return ProviderResult(provider=self.name, model=model,
                              text=self._parts_text(body), cost_cents=cost,
                              cost_estimated=estimated, latency_ms=latency, usage=usage)

    def generate_image(self, prompt: str, model: str | None = None, **kwargs: Any) -> ProviderResult:
        self.require_configured()
        model = model or self.default_models["image"]
        body, latency = self._generate_content(model, prompt, **kwargs)
        parts = (body.get("candidates") or [{}])[0].get("content", {}).get("parts", [])
        for part in parts:
            inline = part.get("inlineData") or part.get("inline_data")
            if inline and inline.get("data"):
                data = base64.b64decode(inline["data"])
                return ProviderResult(provider=self.name, model=model, data=data,
                                      mime_type=inline.get("mimeType", "image/png"),
                                      cost_cents=_flat_cost_cents(self.name, model),
                                      latency_ms=latency)
        text = self._parts_text(body)
        if text:
            return ProviderResult(provider=self.name, model=model, text=text,
                                  cost_cents=_flat_cost_cents(self.name, model),
                                  latency_ms=latency)
        raise ProviderError("gemini image model returned no image data")


# --------------------------------------------------------------------------
# OpenRouter (OpenAI-compatible, free :free models)
# --------------------------------------------------------------------------


class OpenRouterAdapter(OpenAICompatibleAdapter):
    """OpenRouter — one key for many providers' free ``:free`` models.

    Free tier, no card: 20 req/min, 50 req/day. 1,000/day only after a
    one-time $10 top-up — this build NEVER spends it and NEVER builds on
    1,000/day. The ``:free`` roster churns frequently and is read live
    from https://openrouter.ai/api/v1/models (public, no key) — never
    hard-code the roster as permanent. Default model below was verified
    live Dec 19, 2026 (18 zero-priced models on /models; the old
    ``meta/muse-ember-1.1:free`` slug now 404s "unavailable for free",
    while ``z-ai/glm-5.3:free`` answered a real generation, cost 0).
    Dec 23, 2026: the GLM default returned 429 "Provider returned
    error" in the provider health check while the ``openrouter/free``
    auto router answered 200 at cost 0, so James approved switching
    the default to ``openrouter/free``; GLM stays a fallback model.
    """

    name = "openrouter"
    display_name = "OpenRouter"
    capabilities = frozenset({"text"})
    default_models = {"text": "openrouter/free"}
    paid_only = False
    free_tier = ("Free :free models: 20 req/min, 50 req/day, no card. "
                 "1,000/day needs a one-time $10 top-up — never spent by this build")
    not_configured_note = ("Free :free models available (no card). "
                           "No API key configured — stub behaviour")

    def __init__(self) -> None:
        super().__init__(base_url="https://openrouter.ai/api/v1",
                         api_key=settings.OPENROUTER_API_KEY)

    def is_configured(self) -> bool:
        return bool(settings.OPENROUTER_API_KEY)

    def generate_text(self, prompt: str, model: str | None = None, **kwargs: Any) -> ProviderResult:
        # The free auto router can serve a reasoning model: on structured
        # prompts it can spend >4k completion tokens reasoning before it
        # emits any visible content (verified Dec 11, 2026 — the resume
        # prompt returned empty content at both 2048 and 4096 caps, and
        # real content at 8192). A larger cap does not force longer
        # answers; it only prevents a truncated, empty result.
        kwargs.setdefault("max_tokens", 8192)
        return super().generate_text(prompt, model=model, **kwargs)


# --------------------------------------------------------------------------
# NVIDIA NIM (OpenAI-compatible, free for prototyping)
# --------------------------------------------------------------------------


class NvidiaNimAdapter(OpenAICompatibleAdapter):
    """NVIDIA NIM (build.nvidia.com) — OpenAI-compatible chat.

    Free for PROTOTYPING / testing / evaluation ONLY — not production
    (trial terms; prompts may be recorded; phone verification required).
    No card: up to 40 RPM, 10,000 requests/day per account. The model
    list is public (GET /v1/models, no key); the default below was
    verified on the live list Dec 10, 2026 (33 models). Because the
    terms forbid production use, this adapter is a research/prototype
    path — never the default route for user-facing generation.
    """

    name = "nvidia-nim"
    display_name = "NVIDIA NIM"
    capabilities = frozenset({"text"})
    default_models = {"text": "nvidia/nemotron-3.5-lightning-30b-a3b"}
    # P0 Dec 20, 2026: prototyping-only terms bar production/user use,
    # so it is paid_only for routing — the gateway excludes it entirely
    # (owner skipped NVIDIA; never a user route).
    paid_only = True
    user_routable = False
    free_tier = ("Free for prototyping/testing only (NOT production), no card: "
                 "up to 40 RPM, 10,000 req/day; phone verification required")
    not_configured_note = ("Free prototyping tier available (no card). "
                           "No API key configured — stub behaviour")

    def __init__(self) -> None:
        super().__init__(base_url="https://integrate.api.nvidia.com/v1",
                         api_key=settings.NVIDIA_API_KEY)

    def is_configured(self) -> bool:
        return bool(settings.NVIDIA_API_KEY)



# --------------------------------------------------------------------------
# Cohere (OpenAI-compatible endpoint, free trial key)
# --------------------------------------------------------------------------


class CohereAdapter(OpenAICompatibleAdapter):
    """Cohere chat via its OpenAI-compatible endpoint.

    Added Dec 19, 2026 at owner direction with James's free trial key.
    Trial terms (honest label): rate-limited (~20 req/min, 1,000 API
    calls/month), no card, never billed by this build; production use
    beyond trial limits needs a paid Cohere plan, which this build
    never buys. Live-verified Dec 19, 2026: GET /v1/models 200 and a
    compatibility chat completion with command-a-03-2025 returned OK.
    Gateway quality places it behind Gemini/OpenRouter/Cloudflare and
    ahead of the keyless Pollinations fallback.
    """

    name = "cohere"
    display_name = "Cohere"
    capabilities = frozenset({"text"})
    default_models = {"text": "command-a-03-2025"}
    paid_only = False
    # Commercial guard (P0 Dec 20, 2026): trial-key terms are not a
    # commercial production licence — owner-only routing, never served
    # to regular users, and not a FREE_TEXT_PROVIDERS route.
    user_routable = False
    free_tier = ("Free trial key: rate-limited (~20 req/min, 1,000 calls/mo), "
                 "no card; never billed by this build")
    not_configured_note = ("Free trial key available (no card). "
                           "No API key configured — stub behaviour")

    def __init__(self) -> None:
        super().__init__(base_url="https://api.cohere.com/compatibility/v1",
                         api_key=settings.COHERE_API_KEY)

    def is_configured(self) -> bool:
        return bool(settings.COHERE_API_KEY)


# --------------------------------------------------------------------------
# Cloudflare Workers AI (REST API — NOT OpenAI-compatible)
# --------------------------------------------------------------------------


CLOUDFLARE_DEFAULT_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast"


class CloudflareAdapter(BaseProvider):
    """Cloudflare Workers AI via the REST API.

    ``POST /client/v4/accounts/{account_id}/ai/run/{model}`` with
    ``{"messages": [...]}``; the reply is ``{"result": {"response": "..."}}``.
    Free tier: 10,000 Neurons/day, no card.

    LIVE (Dec 10, 2026): the third token supplied verifies 200, the models
    list returns 200 (52 models), and a real inference run returned 200
    with a real reply ("Hi") using ``@cf/qwen/qwen2.5-coder-32b-instruct``
    (the default below). The model roster is read LIVE from the API
    (``list_models``) — never hard-code it: ``@cf/meta/llama-3-8b-instruct``
    and ``@cf/meta/llama-3.2-1b-instruct`` are deprecated (410), and some
    catalog models are not on the Workers Free plan (403). ``generate_text``
    retries once with a live-listed model when the requested model is
    deprecated or not on the free plan.
    """

    name = "cloudflare_workers_ai"
    display_name = "Cloudflare Workers AI"
    capabilities = frozenset({"text", "image"})
    default_models = {"text": CLOUDFLARE_DEFAULT_MODEL,
                      "image": "@cf/black-forest-labs/flux-1-schnell"}
    paid_only = False
    free_tier = ("Free: 10,000 Neurons/day, no card. Token must be a Workers AI "
                 "API token (dashboard: AI -> Workers AI -> REST API -> Create token)")
    not_configured_note = ("Cloudflare Workers AI not configured — set "
                           "CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID.")

    def is_configured(self) -> bool:
        return bool(settings.CLOUDFLARE_API_TOKEN and settings.CLOUDFLARE_ACCOUNT_ID)

    def list_models(self) -> list[dict[str, Any]]:
        """Live Workers AI model list for this account (id, name, task).
        The roster churns and some models are deprecated / not on the free
        plan — always read it live instead of hard-coding model names."""
        self.require_configured()
        with self._client() as client:
            resp = client.get(
                f"https://api.cloudflare.com/client/v4/accounts/"
                f"{settings.CLOUDFLARE_ACCOUNT_ID}/ai/models/search",
                headers={"Authorization": f"Bearer {settings.CLOUDFLARE_API_TOKEN}"},
                timeout=30.0)
        self._raise_for_response(resp, self.name)
        return [{"model_id": m.get("name"), "name": m.get("name"),
                 "task": (m.get("task") or {}).get("name")}
                for m in (resp.json().get("result") or [])]

    def resolve_model(self, model: str | None = None, exclude: str | None = None) -> str:
        """Pick a model to generate with: the requested one if given, else
        the verified default when the live list carries it, else the first
        live-listed text-generation model, else the default constant.
        ``exclude`` skips a model that just failed (410/403 retry).
        A stale live-list fetch never breaks generation — it falls back."""
        if model and model != exclude:
            return model
        try:
            live = [m["model_id"] for m in self.list_models() if m.get("model_id")]
        except Exception:  # noqa: BLE001 - live list is best-effort
            return CLOUDFLARE_DEFAULT_MODEL
        live = [m for m in live if m != exclude]
        if CLOUDFLARE_DEFAULT_MODEL in live:
            return CLOUDFLARE_DEFAULT_MODEL
        for candidate in live:
            if "llama-3.1-8b" in candidate or "qwen" in candidate:
                return candidate
        return live[0] if live else CLOUDFLARE_DEFAULT_MODEL

    def _probe(self) -> tuple[bool, str]:
        # Two steps, like the KeyForge tester: the token must be valid AND
        # able to use Workers AI on this account. A valid-but-unscoped
        # token (Dec 10, 2026: fresh cfut_ token verifies 200 but gets 403
        # on the models list) is NOT live.
        with self._client() as client:
            resp = client.get("https://api.cloudflare.com/client/v4/user/tokens/verify",
                              headers={"Authorization": f"Bearer {settings.CLOUDFLARE_API_TOKEN}"},
                              timeout=10.0)
        if resp.status_code != 200 or (resp.json().get("success") is not True):
            return False, f"GET /user/tokens/verify returned HTTP {resp.status_code}"
        with self._client() as client:
            resp2 = client.get(
                f"https://api.cloudflare.com/client/v4/accounts/{settings.CLOUDFLARE_ACCOUNT_ID}/ai/models/search",
                headers={"Authorization": f"Bearer {settings.CLOUDFLARE_API_TOKEN}"},
                timeout=10.0)
        if resp2.status_code != 200 or (resp2.json().get("success") is not True):
            return False, (f"token valid but Workers AI models search returned "
                           f"HTTP {resp2.status_code} (token needs Workers AI permission "
                           f"from the same account, or the Account ID is wrong)")
        return True, "Workers AI reachable (token valid + models listed)"

    def generate_text(self, prompt: str, model: str | None = None, **kwargs: Any) -> ProviderResult:
        self.require_configured()
        model = self.resolve_model(model)
        started = time.monotonic()
        url = (f"https://api.cloudflare.com/client/v4/accounts/"
               f"{settings.CLOUDFLARE_ACCOUNT_ID}/ai/run/{model}")
        cap = min(60.0, kwargs.get("timeout") or 60.0)
        with self._client(cap) as client:
            resp = client.post(url,
                               headers={"Authorization": f"Bearer {settings.CLOUDFLARE_API_TOKEN}",
                                        "Content-Type": "application/json"},
                               json={"messages": [{"role": "user", "content": prompt}]},
                               timeout=cap)
            if resp.status_code in (403, 410):
                # Deprecated model (410) or not on the Workers Free plan
                # (403): retry once with a different live-listed model.
                fallback = self.resolve_model(exclude=model)
                if fallback and fallback != model:
                    model = fallback
                    resp = client.post(
                        f"https://api.cloudflare.com/client/v4/accounts/"
                        f"{settings.CLOUDFLARE_ACCOUNT_ID}/ai/run/{model}",
                        headers={"Authorization": f"Bearer {settings.CLOUDFLARE_API_TOKEN}",
                                 "Content-Type": "application/json"},
                        json={"messages": [{"role": "user", "content": prompt}]},
                        timeout=60)
        self._raise_for_response(resp, self.name)
        result = resp.json().get("result") or {}
        raw = result.get("response")
        if raw is None:
            choices = result.get("choices") or []
            if choices:
                raw = (choices[0].get("message") or {}).get("content") or choices[0].get("text")
        # Some models return a bare number or JSON value instead of a
        # string (found live Dec 13, 2026: int/list crashed .strip()
        # downstream). Coerce to text, never crash.
        if isinstance(raw, str):
            text = raw
        elif raw is None:
            text = ""
        else:
            import json as _json
            text = _json.dumps(raw)
        return ProviderResult(provider=self.name, model=model, text=text,
                              cost_cents=0, cost_estimated=True,
                              latency_ms=int((time.monotonic() - started) * 1000),
                              usage={})

    def generate_image(self, prompt: str, model: str | None = None, **kwargs: Any) -> ProviderResult:
        """FLUX image on Workers AI free neurons (Round 2 primary image
        route ahead of Pollinations/AI Horde). Handles both binary and
        base64-JSON responses; honest ProviderError on anything else."""
        self.require_configured()
        model = model or self.default_models["image"]
        started = time.monotonic()
        cap = min(45.0, kwargs.get("timeout") or 45.0)
        url = (f"https://api.cloudflare.com/client/v4/accounts/"
               f"{settings.CLOUDFLARE_ACCOUNT_ID}/ai/run/{model}")
        with self._client(cap) as client:
            resp = client.post(url,
                               headers={"Authorization": f"Bearer {settings.CLOUDFLARE_API_TOKEN}",
                                        "Content-Type": "application/json"},
                               json={"prompt": prompt[:2000], "steps": 4},
                               timeout=cap)
        self._raise_for_response(resp, self.name)
        ctype = (resp.headers.get("content-type") or "").split(";")[0].strip()
        if ctype.startswith("image/") and resp.content:
            data, mime = resp.content, ctype
        else:
            try:
                b64 = (resp.json().get("result") or {}).get("image")
            except Exception:  # noqa: BLE001
                b64 = None
            if not b64:
                raise ProviderError("cloudflare FLUX returned no image data")
            data, mime = base64.b64decode(b64), "image/png"
        return ProviderResult(provider=self.name, model=model, data=data,
                              mime_type=mime, cost_cents=0, cost_estimated=True,
                              latency_ms=int((time.monotonic() - started) * 1000),
                              usage={})


# --------------------------------------------------------------------------
# fal.ai (image generation via the synchronous fal.run endpoint)
# --------------------------------------------------------------------------


class FalAdapter(BaseProvider):
    """fal.ai image models (FLUX family) via the synchronous fal.run API.

    PAID ONLY — no ongoing free tier (pay-per-output only). Never present
    it as a free dependency.
    """

    name = "fal.ai"
    display_name = "fal.ai"
    capabilities = frozenset({"image"})
    default_models = {"image": "fal-ai/flux/schnell"}
    paid_only = True
    not_configured_note = ("Paid only — no ongoing free tier (pay-per-output). "
                           "No API key configured — stub behaviour")
    _API = "https://fal.run"

    def is_configured(self) -> bool:
        return bool(settings.FAL_KEY)

    def _headers(self) -> dict[str, str]:
        return {"Authorization": f"Key {settings.FAL_KEY}"}

    def _probe(self) -> tuple[bool, str]:
        # fal.ai has no public unauthenticated status endpoint; any HTTP
        # response from the API host proves reachability (key not validated).
        with self._client() as client:
            resp = client.get(f"{self._API}/", timeout=10.0)
        return True, f"fal.run reachable (HTTP {resp.status_code}); key not validated by probe"

    def generate_image(self, prompt: str, model: str | None = None, **kwargs: Any) -> ProviderResult:
        self.require_configured()
        model = model or self.default_models["image"]
        started = time.monotonic()
        payload = {"prompt": prompt,
                   "image_size": kwargs.get("image_size", "square_hd"),
                   "num_images": 1}
        with self._client() as client:
            resp = client.post(f"{self._API}/{model}", headers=self._headers(), json=payload)
        self._raise_for_response(resp, self.name)
        images = resp.json().get("images") or []
        if not images:
            raise ProviderError("fal.ai returned no images")
        url = images[0].get("url")
        return ProviderResult(provider=self.name, model=model, text=url,
                              cost_cents=_flat_cost_cents(self.name, model),
                              latency_ms=int((time.monotonic() - started) * 1000),
                              usage={"image_url": url})


# --------------------------------------------------------------------------
# ElevenLabs v4 / v4 Turbo (TTS, voices, cloning)
# --------------------------------------------------------------------------

#: Default voice when none is chosen (Rachel — ElevenLabs' public sample voice).
ELEVENLABS_DEFAULT_VOICE_ID = "EXAVITQu4vr4xnSDxMaL"  # "Sarah" — a PREMADE voice.
# The previous default ("Rachel", 21m00Tcm4TlvDq8ikWAM) is a LIBRARY voice:
# free accounts get HTTP 402 "Free users cannot use library voices via the
# API" for it (verified live Dec 10, 2026). Premade voices work on the free
# plan. synthesize_speech / synthesize_speech_stream also fall back to the
# first premade voice if a 402 is ever returned for the default again.
ELEVENLABS_V4 = "eleven_v4"  # expressive / long-form: audiobook + voice studios
ELEVENLABS_V4_TURBO = "eleven_v4_turbo"  # realtime: assistant voice-out
#: v4 caps a single request at 10,000 characters (draft plan).
ELEVENLABS_MAX_CHARS_PER_REQUEST = 10_000


class ElevenLabsAdapter(BaseProvider):
    """ElevenLabs v4 / v4 Turbo text-to-speech, voice list and voice cloning.

    Free plan: 10,000 credits/mo (~10 min v4), non-commercial only, NO
    cloning — demo use only. Cloning needs a paid ElevenLabs plan AND the
    Creator plan here (callers must tier-gate first).
    """

    name = "elevenlabs"
    display_name = "ElevenLabs"
    capabilities = frozenset({"speech"})
    default_models = {"speech": ELEVENLABS_V4_TURBO}
    # Commercial guard (P0 Dec 20, 2026): the free plan is
    # non-commercial only — owner/demo routing only, never served to
    # regular users until a commercial licence is in place.
    user_routable = False
    free_tier = ("Free plan: 10,000 credits/mo (~10 min v4), non-commercial only, "
                 "no cloning — demo use only")
    _API = "https://api.elevenlabs.io/v1"

    def is_configured(self) -> bool:
        return bool(settings.ELEVENLABS_API_KEY)

    def _headers(self) -> dict[str, str]:
        return {"xi-api-key": settings.ELEVENLABS_API_KEY,
                "Content-Type": "application/json"}

    def _probe(self) -> tuple[bool, str]:
        with self._client() as client:
            resp = client.get(f"{self._API}/user",
                              headers={"xi-api-key": settings.ELEVENLABS_API_KEY},
                              timeout=10.0)
        if resp.status_code == 200:
            sub = resp.json().get("subscription", {}) or {}
            tier = sub.get("tier") or "unknown"
            return True, f"GET /user OK (subscription tier: {tier})"
        return False, f"GET /user returned HTTP {resp.status_code}"

    def resolve_model(self, long_form: bool = False, model: str | None = None) -> str:
        """v4 for long-form/audiobook, configured default (v4 Turbo) otherwise."""
        if model:
            return model
        if long_form:
            return ELEVENLABS_V4
        return settings.ELEVENLABS_VOICE_MODEL or ELEVENLABS_V4_TURBO

    def _first_premade_voice_id(self) -> str | None:
        """First premade voice on the account. Premade voices work on the
        free plan; library voices return 402 paid_plan_required for free
        accounts (verified live Dec 10, 2026)."""
        try:
            for v in self.list_voices():
                if v.get("category") == "premade" and v.get("voice_id"):
                    return v["voice_id"]
        except Exception:  # noqa: BLE001 - fallback is best-effort
            return None
        return None

    def _is_library_voice_402(self, resp: Any) -> bool:
        return resp.status_code == 402 and "paid_plan_required" in (resp.text or "")

    def synthesize_speech(self, text: str, voice_id: str | None = None,
                          model: str | None = None, **kwargs: Any) -> ProviderResult:
        self.require_configured()
        model = self.resolve_model(long_form=kwargs.get("long_form", False), model=model)
        voice_id = voice_id or ELEVENLABS_DEFAULT_VOICE_ID
        if len(text) > ELEVENLABS_MAX_CHARS_PER_REQUEST:
            raise ProviderError(
                f"ElevenLabs v4 caps one request at {ELEVENLABS_MAX_CHARS_PER_REQUEST} "
                f"characters (got {len(text)}); chunk the text first (see providers.chunk_text_for_tts)."
            )
        started = time.monotonic()
        payload = {"model_id": model, "text": text,
                   "output_format": kwargs.get("output_format", "mp3_44100_128")}
        with self._client() as client:
            resp = client.post(f"{self._API}/text-to-speech/{voice_id}",
                               headers=self._headers(), json=payload)
            if self._is_library_voice_402(resp):
                fallback = self._first_premade_voice_id()
                if fallback and fallback != voice_id:
                    voice_id = fallback
                    resp = client.post(f"{self._API}/text-to-speech/{voice_id}",
                                       headers=self._headers(), json=payload)
        self._raise_for_response(resp, self.name)
        return ProviderResult(provider=self.name, model=model, data=resp.content,
                              mime_type="audio/mpeg",
                              cost_cents=_chars_cost_cents(self.name, model, len(text)),
                              latency_ms=int((time.monotonic() - started) * 1000),
                              usage={"characters": len(text), "voice_id": voice_id})

    def synthesize_speech_stream(self, text: str, voice_id: str | None = None,
                                 model: str | None = None, **kwargs: Any) -> Iterator[bytes]:
        """Streaming TTS for the realtime assistant voice-out hook
        (``/ws/assistant`` — the FEATURES worker calls this helper).
        Yields MP3 byte chunks as they arrive."""
        self.require_configured()
        model = self.resolve_model(long_form=kwargs.get("long_form", False), model=model)
        voice_id = voice_id or ELEVENLABS_DEFAULT_VOICE_ID
        payload = {"model_id": model, "text": text,
                   "output_format": kwargs.get("output_format", "mp3_44100_128")}
        try:
            with self._client() as client:
                with client.stream("POST", f"{self._API}/text-to-speech/{voice_id}/stream",
                                   headers=self._headers(), json=payload) as resp:
                    if resp.status_code == 402:
                        # Library voice on a free account: read the error,
                        # then retry once with the first premade voice.
                        body = resp.read().decode("utf-8", "replace")
                        if "paid_plan_required" in body:
                            fallback = self._first_premade_voice_id()
                            if fallback and fallback != voice_id:
                                voice_id = fallback
                                resp.close()
                                stream_ctx = client.stream(
                                    "POST", f"{self._API}/text-to-speech/{voice_id}/stream",
                                    headers=self._headers(), json=payload)
                                resp = stream_ctx.__enter__()
                    self._raise_for_response(resp, self.name)
                    yield from resp.iter_bytes(chunk_size=4096)
        except httpx.HTTPError as exc:
            raise ProviderError(f"elevenlabs stream failed: {exc}") from exc

    def list_voices(self) -> list[dict[str, Any]]:
        """All voices on the account (id, name, category, labels)."""
        self.require_configured()
        with self._client() as client:
            resp = client.get(f"{self._API}/voices",
                              headers={"xi-api-key": settings.ELEVENLABS_API_KEY},
                              timeout=30.0)
        self._raise_for_response(resp, self.name)
        return [{"voice_id": v.get("voice_id"), "name": v.get("name"),
                 "category": v.get("category"), "labels": v.get("labels", {})}
                for v in resp.json().get("voices", [])]

    def create_voice_clone(self, name: str, audio_files: list[tuple[str, bytes]],
                           description: str = "") -> dict[str, Any]:
        """Clone a voice from audio samples (v4 cloning needs ~10s of audio).
        ``audio_files``: list of (filename, bytes). Returns the new voice record.
        Voice cloning is a Creator-plan feature — callers must tier-gate first —
        AND needs a paid ElevenLabs plan: the free plan has NO cloning.
        """
        self.require_configured()
        files = [("files", (fname, data, "audio/mpeg")) for fname, data in audio_files]
        with self._client() as client:
            resp = client.post(
                f"{self._API}/voices/add",
                headers={"xi-api-key": settings.ELEVENLABS_API_KEY},
                data={"name": name, "description": description},
                files=files, timeout=120.0)
        self._raise_for_response(resp, self.name)
        return resp.json()


def chunk_text_for_tts(text: str, max_chars: int = 9_000) -> list[str]:
    """Split long text (audiobooks) into <= ``max_chars`` chunks on sentence
    boundaries so each chunk fits one ElevenLabs v4 request."""
    import re

    sentences = re.split(r"(?<=[.!?])\s+", text.strip())
    chunks: list[str] = []
    current = ""
    for sentence in sentences:
        if len(current) + len(sentence) + 1 > max_chars and current:
            chunks.append(current)
            current = sentence
        else:
            current = f"{current} {sentence}".strip() if current else sentence
    if current:
        chunks.append(current)
    # Any single over-long sentence gets hard-split.
    out: list[str] = []
    for chunk in chunks:
        while len(chunk) > max_chars:
            out.append(chunk[:max_chars])
            chunk = chunk[max_chars:]
        if chunk:
            out.append(chunk)
    return out


def synthesize_speech_stream(text: str, voice_id: str | None = None,
                             model: str | None = None, **kwargs: Any) -> Iterator[bytes]:
    """Module-level helper for the realtime assistant voice-out hook
    (``/ws/assistant``). Streams MP3 chunks from ElevenLabs v4 Turbo.
    Raises :class:`ProviderUnavailableError` when no key is configured."""
    yield from ElevenLabsAdapter().synthesize_speech_stream(
        text, voice_id=voice_id, model=model, **kwargs)


# --------------------------------------------------------------------------
# Hugging Face Inference (router API)
# --------------------------------------------------------------------------


class HuggingFaceAdapter(BaseProvider):
    """Hugging Face Inference Providers — OpenAI-compatible chat + image models.

    PAID ONLY for inference — no free inference credits on Free accounts
    (calls return HTTP 402 until credits are bought). Never present it as
    a free dependency.
    """

    name = "huggingface"
    display_name = "Hugging Face"
    capabilities = frozenset({"text", "image"})
    default_models = {"text": "meta-llama/Llama-3.1-8B-Instruct",
                      "image": "black-forest-labs/FLUX.1-schnell"}
    paid_only = True
    not_configured_note = ("Paid only — no free inference credits on Free accounts "
                           "(calls 402 until credits are bought). "
                           "No token configured — stub behaviour")
    _ROUTER = "https://router.huggingface.co"

    def is_configured(self) -> bool:
        return bool(settings.HF_TOKEN)

    def _headers(self) -> dict[str, str]:
        return {"Authorization": f"Bearer {settings.HF_TOKEN}"}

    def _probe(self) -> tuple[bool, str]:
        with self._client() as client:
            resp = client.get("https://huggingface.co/api/models",
                              headers=self._headers(),
                              params={"limit": 1}, timeout=10.0)
        if resp.status_code == 200:
            return True, "GET /api/models OK"
        return False, f"GET /api/models returned HTTP {resp.status_code}"

    def generate_text(self, prompt: str, model: str | None = None, **kwargs: Any) -> ProviderResult:
        self.require_configured()
        model = model or self.default_models["text"]
        started = time.monotonic()
        payload = {"model": model, "messages": [{"role": "user", "content": prompt}],
                   "max_tokens": kwargs.get("max_tokens", 1024)}
        with self._client() as client:
            resp = client.post(f"{self._ROUTER}/v1/chat/completions",
                               headers=self._headers(), json=payload)
        self._raise_for_response(resp, self.name)
        body = resp.json()
        text = body["choices"][0]["message"]["content"] or ""
        usage = body.get("usage", {}) or {}
        cost, estimated = _token_cost_cents(self.name, model, usage, len(prompt))
        return ProviderResult(provider=self.name, model=model, text=text,
                              cost_cents=cost, cost_estimated=estimated,
                              latency_ms=int((time.monotonic() - started) * 1000),
                              usage={"prompt_tokens": usage.get("prompt_tokens"),
                                     "completion_tokens": usage.get("completion_tokens")})

    def generate_image(self, prompt: str, model: str | None = None, **kwargs: Any) -> ProviderResult:
        self.require_configured()
        model = model or self.default_models["image"]
        started = time.monotonic()
        with self._client() as client:
            resp = client.post(f"{self._ROUTER}/models/{model}",
                               headers=self._headers(), json={"inputs": prompt})
        self._raise_for_response(resp, self.name)
        return ProviderResult(provider=self.name, model=model, data=resp.content,
                              mime_type=resp.headers.get("content-type", "image/png"),
                              cost_cents=0, cost_estimated=True,
                              latency_ms=int((time.monotonic() - started) * 1000),
                              usage={"note": "HF Inference pricing varies by model; $0 estimate recorded"})


# --------------------------------------------------------------------------
# Ollama (local, free — no key; live only when the server runs)
# --------------------------------------------------------------------------


class OllamaAdapter(BaseProvider):
    """Local Ollama server. Free; ``is_configured`` only means a base URL is
    set — calls fail (and the gateway falls back) when no server runs."""

    name = "ollama"
    display_name = "Ollama (local)"
    capabilities = frozenset({"text"})
    default_models = {"text": "llama3.1"}
    free_tier = "Free local runtime — no key, no account"
    not_configured_note = ("Set OLLAMA_BASE_URL to enable local inference — "
                           "free, no key; live only while the server runs")

    def is_configured(self) -> bool:
        # The config default (http://localhost:11434) must NOT enable Ollama
        # by itself — otherwise every fresh install would try a local server
        # that isn't running and lose deterministic stub behaviour. Opt in
        # by explicitly setting OLLAMA_BASE_URL in the environment.
        import os

        return bool(os.environ.get("OLLAMA_BASE_URL"))

    def _base(self) -> str:
        return settings.OLLAMA_BASE_URL.rstrip("/")

    def _probe(self) -> tuple[bool, str]:
        try:
            with self._client() as client:
                resp = client.get(f"{self._base()}/api/tags", timeout=5.0)
        except httpx.ConnectError:
            return False, f"No Ollama server at {self._base()}"
        if resp.status_code == 200:
            models = [m.get("name") for m in resp.json().get("models", [])]
            return True, f"Ollama up; models: {', '.join(models) or 'none pulled'}"
        return False, f"GET /api/tags returned HTTP {resp.status_code}"

    def generate_text(self, prompt: str, model: str | None = None, **kwargs: Any) -> ProviderResult:
        self.require_configured()
        model = model or self.default_models["text"]
        started = time.monotonic()
        payload = {"model": model, "messages": [{"role": "user", "content": prompt}],
                   "stream": False}
        try:
            with self._client() as client:
                resp = client.post(f"{self._base()}/api/chat", json=payload)
        except httpx.ConnectError as exc:
            raise ProviderError(f"ollama not reachable at {self._base()}: {exc}") from exc
        self._raise_for_response(resp, self.name)
        body = resp.json()
        return ProviderResult(provider=self.name, model=model,
                              text=body.get("message", {}).get("content", ""),
                              cost_cents=0, cost_estimated=False,
                              latency_ms=int((time.monotonic() - started) * 1000),
                              usage={"eval_count": body.get("eval_count")})




class FreeModelsOnlyAdapter(OpenAICompatibleAdapter):
    """Spend guard (Dec 20, 2026): a configured key must never route a
    paid model. generate_text refuses any model outside the subclass
    FREE_MODELS allowlist (catalog-verified free/trial models only),
    so direct callers and gateway alternates alike cannot spend."""

    FREE_MODELS: frozenset[str] = frozenset()

    def generate_text(self, prompt: str, model: str | None = None, **kwargs: Any) -> ProviderResult:
        chosen = model or self.default_models["text"]
        if chosen not in self.FREE_MODELS:
            raise ProviderError(
                f"{self.name}: model {chosen!r} is not on the free-only "
                "allowlist; refusing to route a possibly-paid model "
                "(no-spending rule).")
        return super().generate_text(prompt, model=chosen, **kwargs)


class SiliconFlowAdapter(FreeModelsOnlyAdapter):
    """SiliconFlow free models (Dec 19, 2026) — permanently free small
    models (Qwen3-8B, GLM-4-9B), no card, OpenAI-compatible. Joins the
    gateway as a free text route behind Gemini/OpenRouter/Cloudflare.
    Only free models are defaulted so a key can never spend."""

    name = "siliconflow"
    display_name = "SiliconFlow (free models)"
    capabilities = frozenset({"text"})
    default_models = {"text": "Qwen/Qwen3-8B"}
    FREE_MODELS = frozenset({"Qwen/Qwen3-8B", "THUDM/GLM-4-9B-0414",
                             "Qwen/Qwen2.5-7B-Instruct",
                             "deepseek-ai/DeepSeek-R1-Distill-Qwen-7B"})
    paid_only = False
    free_tier = "Free models (Qwen3-8B etc.), no card; paid models never defaulted"
    not_configured_note = "Free: create key at cloud.siliconflow.com, set SILICONFLOW_API_KEY"

    def __init__(self):
        super().__init__(base_url="https://api.siliconflow.com/v1",
                         api_key=settings.SILICONFLOW_API_KEY)



class KiloAdapter(OpenAICompatibleAdapter):
    """Kilo Gateway free models (Dec 19, 2026) — anonymous :free lane,
    ~100-200 req/hr per IP, no signup/card. Verified live Dec 19, 2026
    (kilo-auto/free answered). Fallback only: prompts may train
    upstream, no SLA. v35 (Dec 24, 2026): KEYLESS BY DEFAULT — James
    puts in no key and no env flag; KILO_FREE_ENABLED=false is the
    only off switch. Anonymous requests must send NO Authorization
    header at all (the gateway 401s any carried key, even a made-up
    one). Only :free models, Google/Gemma/NVIDIA upstreams filtered
    — can never spend, never private data."""

    name = "kilo"
    display_name = "Kilo Gateway (free models)"
    capabilities = frozenset({"text"})
    default_models = {"text": "kilo-auto/free"}
    paid_only = False
    free_tier = "Free :free models anonymous ~100-200 req/hr/IP, no card"
    not_configured_note = "Keyless free lane (on by default; KILO_FREE_ENABLED=false disables)"

    def __init__(self):
        super().__init__(base_url="https://ai-gateway.kilo.ai/api/v1",
                         api_key=settings.KILO_API_KEY or "anonymous")

    def is_configured(self) -> bool:
        import os
        # v35: keyless on by default — zero keys/flags for James.
        return os.environ.get("KILO_FREE_ENABLED", "").strip().lower() not in ("0", "false", "no", "off")

    def _headers(self) -> dict[str, str]:
        # Anonymous Kilo rejects ANY carried key (401) — send none
        # unless a real optional key was already installed.
        return {"Authorization": f"Bearer {self.api_key}"} if getattr(settings, "KILO_API_KEY", "") else {}

    def generate_text(self, prompt: str, model: str | None = None, **kwargs: Any) -> ProviderResult:
        from . import keyless_ai as _kl
        chosen = model or self.default_models["text"]
        if not (chosen == "kilo-auto/free" or chosen.endswith(":free")) or not _kl.upstream_allowed(chosen):
            raise ProviderError(
                f"kilo: model {chosen!r} is not an allowed keyless :free "
                "non-Google/non-NVIDIA model; refusing (no-spending rule).")
        return super().generate_text(prompt, model=chosen, **kwargs)


class ZaiAdapter(FreeModelsOnlyAdapter):
    """Z.ai (Zhipu GLM) free models (Dec 19, 2026): GLM-4.7-Flash and
    GLM-4.5-Flash $0 permanently, no card, OpenAI-compatible. Key
    pending James signup. Only free Flash models defaulted."""

    name = "zai"
    display_name = "Z.ai GLM (free Flash)"
    capabilities = frozenset({"text"})
    default_models = {"text": "glm-4.7-flash"}
    FREE_MODELS = frozenset({"glm-4.7-flash", "glm-4.5-flash", "glm-4.6v-flash"})
    paid_only = False
    free_tier = "GLM-4.7-Flash / GLM-4.5-Flash free permanently, no card"
    not_configured_note = "Free: create key at z.ai, set ZAI_API_KEY"

    def __init__(self):
        super().__init__(base_url="https://api.z.ai/api/paas/v4",
                         api_key=settings.ZAI_API_KEY)

    def is_configured(self) -> bool:
        return bool(settings.ZAI_API_KEY)


class AgnesAdapter(FreeModelsOnlyAdapter):
    """Agnes AI (Round 2 research): agnes-3.0-flash text/image/video
    on a $0 trial tier, OpenAI-compatible. CAUTION: commercial-use
    terms are not stated by the provider, so this is wired as a
    low-quality TEXT FALLBACK only (behind every established free
    route), labelled with the caution wherever it surfaces. Image/
    video are deliberately not wired until terms are clear."""

    name = "agnes"
    display_name = "Agnes AI (trial — commercial terms unstated)"
    capabilities = frozenset({"text"})
    default_models = {"text": "agnes-3.0-flash"}
    FREE_MODELS = frozenset({"agnes-3.0-flash"})
    paid_only = False
    free_tier = ("$0 trial tier (agnes-3.0-flash); commercial-use terms "
                 "NOT stated — fallback only, use with caution")
    not_configured_note = "Free trial: set AGNES_API_KEY after signup"

    def __init__(self):
        super().__init__(base_url="https://apihub.agnes-ai.com/v1",
                         api_key=settings.AGNES_API_KEY)

    def is_configured(self) -> bool:
        return bool(settings.AGNES_API_KEY)


class OvhAdapter(OpenAICompatibleAdapter):
    """OVHcloud AI Endpoints (Round 2 research): anonymous keyless
    lane (~2 req/min) on open models. OPT-IN ONLY — configured only
    when OVH_AI_ENDPOINTS_ENABLED=true and OVH_BASE_URL + OVH_MODEL
    are set from the OVH console (endpoint shapes vary per model, so
    nothing is guessed). Optional OVH_API_KEY raises limits."""

    name = "ovh"
    display_name = "OVHcloud AI Endpoints (keyless, opt-in)"
    capabilities = frozenset({"text"})
    paid_only = False
    free_tier = "Anonymous keyless ~2 req/min (opt-in); key raises limits"
    not_configured_note = ("Opt-in: set OVH_AI_ENDPOINTS_ENABLED=true, "
                           "OVH_BASE_URL and OVH_MODEL")

    def __init__(self):
        super().__init__(base_url=settings.OVH_BASE_URL or "https://invalid.local/v1",
                         api_key=settings.OVH_API_KEY or "anonymous")
        self.default_models = {"text": settings.OVH_MODEL}

    def is_configured(self) -> bool:
        return (settings.OVH_AI_ENDPOINTS_ENABLED.strip().lower() in ("1", "true", "yes")
                and bool(settings.OVH_BASE_URL) and bool(settings.OVH_MODEL))


class GonkaAdapter(FreeModelsOnlyAdapter):
    """Gonka Broker (Dec 20, 2026): ~1M tokens/mo free, SMS verify,
    OpenAI-compatible. Only catalog free models defaulted."""
    name = "gonka"; display_name = "Gonka Broker (free tokens)"
    capabilities = frozenset({"text"})
    default_models = {"text": "zai-org/GLM-5.3-Flash"}
    FREE_MODELS = frozenset({"zai-org/GLM-5.3-Flash",
                             "deepseek-ai/DeepSeek-V4-Flash-0731",
                             "MiniMaxAI/MiniMax-M2.7"})
    paid_only = False
    free_tier = "~1M tokens/month free (SMS verification), 6 RPM"
    not_configured_note = "Free: signup at app.gonkabroker.com, set GONKA_BROKER_API_KEY"
    def __init__(self):
        super().__init__(base_url="https://proxy.gonkabroker.com/v1",
                         api_key=settings.GONKA_BROKER_API_KEY)
    def is_configured(self) -> bool:
        return bool(settings.GONKA_BROKER_API_KEY)


class Llm7Adapter(OpenAICompatibleAdapter):
    """LLM7.io (Dec 20, 2026): free token, turbo-tier models only
    (gemma4:31b, gpt-oss:20b, mistral-Nemo) — pro tier never defaulted,
    so a free token can never spend."""
    name = "llm7"; display_name = "LLM7.io (free turbo models)"
    capabilities = frozenset({"text"})
    default_models = {"text": "gemma4:31b"}
    paid_only = False
    free_tier = "Free token: turbo models, 60 RPM / 250 req/hr, no card"
    not_configured_note = "Free token at token.llm7.io, set LLM7_API_KEY"
    def __init__(self):
        super().__init__(base_url="https://api.llm7.io/v1",
                         api_key=settings.LLM7_API_KEY)
    def is_configured(self) -> bool:
        return bool(settings.LLM7_API_KEY)


class RequestyAdapter(FreeModelsOnlyAdapter):
    """Requesty (Dec 20, 2026): free plan 200 free-model req/day,
    20 RPM, no card. Only zero-priced models defaulted."""
    name = "requesty"; display_name = "Requesty (free plan)"
    capabilities = frozenset({"text"})
    default_models = {"text": "nvidia/nemotron-3-ultra-550b-a55b"}
    FREE_MODELS = frozenset({"nvidia/nemotron-3-ultra-550b-a55b",
                             "nvidia/nemotron-3.5-lightning-30b-a3b",
                             "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
                             "google/gemma-4-31b-it"})
    paid_only = False
    free_tier = "Free plan: 200 free-model requests/day, 20 RPM, no card"
    not_configured_note = "Free signup at requesty.ai, set REQUESTY_API_KEY"
    def __init__(self):
        super().__init__(base_url="https://router.requesty.ai/v1",
                         api_key=settings.REQUESTY_API_KEY)
    def is_configured(self) -> bool:
        return bool(settings.REQUESTY_API_KEY)


# --- More free LLM lanes (Dec 20, 2026 addendum) ---------------------
# One generic OpenAI-compatible adapter per lane in core/free_lanes.py.
# Spend-safe: default + alternate models come only from the catalog
# free/trial list; a key with no free allowance simply fails honestly
# and the gateway falls through. GrexLabs is keyless opt-in
# (GREXLABS_FREE_ENABLED=true, same rule as Kilo/Pollinations).
# P0 Dec 20, 2026: every lane adapter is a FreeModelsOnlyAdapter with
# FREE_MODELS = exactly its catalog models, so no caller (gateway
# alternates, reasoning/code picks, or direct calls) can route a
# non-catalog — possibly paid / trial-burning / card-charging — model
# through a lane key.
from .free_lanes import LANES as _FREE_LANES  # noqa: E402


def _make_lane_adapter(lane):
    name, display, base_url, env_var, access, limits, _q, models, url, caution = lane

    class _LaneAdapter(FreeModelsOnlyAdapter):
        pass

    _LaneAdapter.name = name
    _LaneAdapter.display_name = display
    _LaneAdapter.capabilities = frozenset({"text"})
    _LaneAdapter.default_models = {"text": models[0][0]}
    _LaneAdapter.FREE_MODELS = frozenset(model_id for model_id, _note in models)
    _LaneAdapter.paid_only = False
    _LaneAdapter.free_tier = limits + (f" {caution}" if caution else "")
    _LaneAdapter.not_configured_note = (
        "Keyless free lane; set GREXLABS_FREE_ENABLED=true"
        if name == "grexlabs" else
        f"Free signup at {url}, set {env_var} in Vercel env (never chat)")

    def __init__(self, _base=base_url, _env=env_var, _name=name):
        key = getattr(settings, _env, "") or ""
        if _name == "qwen_dashscope":  # QWEN_API_KEY alias slot
            key = key or getattr(settings, "QWEN_API_KEY", "") or ""
        OpenAICompatibleAdapter.__init__(
            self, base_url=_base, api_key=key or "anonymous")

    def is_configured(self, _env=env_var, _name=name):
        import os
        if _name == "grexlabs":
            return (os.environ.get("GREXLABS_FREE_ENABLED", "").strip().lower()
                    in ("1", "true", "yes")
                    or (getattr(settings, "GREXLABS_FREE_ENABLED", "") or "").strip().lower()
                    in ("1", "true", "yes")
                    or bool(getattr(settings, "GREXLABS_API_KEY", "")))
        if _name == "qwen_dashscope":
            return bool(getattr(settings, _env, "") or getattr(settings, "QWEN_API_KEY", ""))
        return bool(getattr(settings, _env, ""))

    _LaneAdapter.__init__ = __init__
    _LaneAdapter.is_configured = is_configured
    _LaneAdapter.__name__ = f"{name.title().replace('_', '')}Adapter"
    return _LaneAdapter


LANE_ADAPTERS = {lane[0]: _make_lane_adapter(lane) for lane in _FREE_LANES}
# $0 cost estimates for every free/trial lane (never a paid default).
for _lane_name in LANE_ADAPTERS:
    PRICING_USD[(_lane_name, "*")] = {"input_per_mtok": 0.0, "output_per_mtok": 0.0}


class PollinationsTextAdapter(BaseProvider):
    """Pollinations text generation — free, keyless (text.pollinations.ai).

    Added Dec 19, 2026 at owner direction ("use another AI provider"):
    Cerebras/Mistral free API tiers had ended by Dec 2026, so this
    truly keyless route is the new provider. v35 (Dec 24, 2026):
    KEYLESS BY DEFAULT — no key and no env flag for James;
    POLLINATIONS_TEXT_ENABLED=false is the only off switch. It is a
    labelled FREE fallback behind existing Cloudflare/OpenRouter and
    Kilo keyless, ahead of Gemini (Google = last fallback only).
    Anonymous limits: 1 request at a time, >=45s apart per IP,
    ~100 replies/day, prompt in URL + public cache caution — planet/
    story/tool content only, never private data. Past-limit 402 is
    a fallthrough signal; the paid x402 path is NEVER used.
    """

    name = "pollinations"
    display_name = "Pollinations (text)"
    capabilities = frozenset({"text"})
    default_models = {"text": "openai"}
    free_tier = "Free keyless text generation (text.pollinations.ai), anonymous rate limits"
    not_configured_note = ("Keyless free text route (on by default; POLLINATIONS_TEXT_ENABLED=false disables)")

    def is_configured(self) -> bool:
        import os

        # v35: keyless on by default — zero keys/flags for James.
        return os.environ.get("POLLINATIONS_TEXT_ENABLED", "").strip().lower() not in ("0", "false", "no", "off")

    def _probe(self) -> tuple[bool, str]:
        try:
            with self._client() as client:
                resp = client.get("https://text.pollinations.ai/models", timeout=10.0)
        except Exception as exc:  # noqa: BLE001
            return False, f"text.pollinations.ai unreachable: {exc}"
        return resp.status_code == 200, f"GET /models returned HTTP {resp.status_code}"

    def generate_text(self, prompt: str, model: str | None = None, **kwargs: Any) -> ProviderResult:
        self.require_configured()
        model = model or self.default_models["text"]
        if model not in ("openai", "openai-fast"):
            raise ProviderError(
                f"pollinations: model {model!r} is not a keyless Classic "
                "model; refusing (key-required models are never routed).")
        started = time.monotonic()
        import urllib.parse

        url = ("https://text.pollinations.ai/"
               + urllib.parse.quote(prompt[:4000])
               + f"?model={urllib.parse.quote(model)}")
        try:
            with self._client() as client:
                resp = client.get(url, timeout=min(45.0, kwargs.get("timeout") or 45.0))
        except httpx.HTTPError as exc:
            raise ProviderError(f"pollinations text request failed: {exc}") from exc
        self._raise_for_response(resp, self.name)
        text = resp.text.strip()
        if not text:
            raise ProviderError("pollinations text returned empty output")
        return ProviderResult(provider=self.name, model=model, text=text,
                              cost_cents=0, cost_estimated=False,
                              latency_ms=int((time.monotonic() - started) * 1000),
                              usage={})


# --------------------------------------------------------------------------
# Registry
# --------------------------------------------------------------------------

ADAPTERS: dict[str, type[BaseProvider]] = {
    "openai": OpenAICompatibleAdapter,
    "gemini": GeminiAdapter,
    "openrouter": OpenRouterAdapter,
    "nvidia-nim": NvidiaNimAdapter,
    "cloudflare_workers_ai": CloudflareAdapter,
    "fal.ai": FalAdapter,
    "elevenlabs": ElevenLabsAdapter,
    "huggingface": HuggingFaceAdapter,
    "ollama": OllamaAdapter,
    "pollinations": PollinationsTextAdapter,
    "cohere": CohereAdapter,
    "siliconflow": SiliconFlowAdapter,
    "kilo": KiloAdapter,
    "zai": ZaiAdapter,
    "agnes": AgnesAdapter,
    "ovh": OvhAdapter,
    "gonka": GonkaAdapter,
    "llm7": Llm7Adapter,
    "requesty": RequestyAdapter,
    **LANE_ADAPTERS,
    "custom": CustomOpenAIAdapter,
}

#: Stub route provider -> real adapter name (gateway routing-table mapping).
STUB_TO_REAL: dict[str, str] = {
    "openai-stub": "openai",
    "fal.ai-stub": "fal.ai",
    "elevenlabs-stub": "elevenlabs",
    # No real adapter yet: anthropic-stub, stability-stub, runway-stub.
}


def get_adapter(name: str) -> BaseProvider:
    """Adapter instance by registry name; raises KeyError for unknown names."""
    return ADAPTERS[name]()


def configured_adapters() -> dict[str, BaseProvider]:
    """Only the adapters whose credentials are set. Cloud Network only
    (Dec 19, 2026): the optional local Ollama path is excluded by
    default so no device ever needs to be connected to the app; every
    routed model runs in the cloud."""
    from core.config import settings as _settings
    return {name: cls() for name, cls in ADAPTERS.items()
            if cls().is_configured()
            and not (_settings.CLOUD_NETWORK_ONLY and name == "ollama")}


def provider_status() -> list[dict[str, Any]]:
    """Public provider status — configured true/false + model names only.
    NEVER includes key values or any part of a key."""
    return [cls().status() for cls in ADAPTERS.values()]


def health_check(name: str) -> dict[str, Any]:
    """Live health probe for one provider (by registry name)."""
    return get_adapter(name).health_check()


__all__ = [
    "ADAPTERS",
    "STUB_TO_REAL",
    "BaseProvider",
    "ProviderError",
    "ProviderNotSupportedError",
    "ProviderResult",
    "ProviderUnavailableError",
    "chunk_text_for_tts",
    "configured_adapters",
    "get_adapter",
    "health_check",
    "provider_status",
    "synthesize_speech_stream",
    "ELEVENLABS_DEFAULT_VOICE_ID",
    "ELEVENLABS_MAX_CHARS_PER_REQUEST",
    "ELEVENLABS_V4",
    "ELEVENLABS_V4_TURBO",
]
