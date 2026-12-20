"""Free model catalog (Dec 19, 2026 — owner: brain updates/upgrades,
evaluations, all more free AI models and free AI keys; no paid services).

Every model here is reachable through a key James already has (or a
keyless route) on a genuinely free tier. Quality scores are relative
routing estimates (0-1), not benchmark claims. OpenRouter entries were
verified against the public https://openrouter.ai/api/v1/models list
on Dec 19, 2026 (18 zero-priced models); the brain cycle re-fetches
that list each run and records drift in cycle findings, so a model
that stops being free is detected instead of silently spending.
Paid-only providers/models are never listed here and never routed.
"""
from __future__ import annotations

# (provider, model, capability, quality, note)
FREE_MODELS: list[dict] = [
    # Gemini free tier (existing key)
    {"provider": "gemini", "model": "gemini-3.8-flash", "capability": "text", "quality": 0.92, "note": "reasoning tier"},
    {"provider": "gemini", "model": "gemini-3.5-flash-lite", "capability": "text", "quality": 0.80, "note": "fast default"},
    {"provider": "gemini", "model": "gemini-2.5-flash-image", "capability": "image", "quality": 0.85, "note": "image"},
    # OpenRouter :free (existing key, verified Dec 19 2026 public list)
    {"provider": "openrouter", "model": "nvidia/nemotron-3-ultra-550b-a55b:free", "capability": "text", "quality": 0.90, "note": "reasoning"},
    {"provider": "openrouter", "model": "z-ai/glm-5.3:free", "capability": "text", "quality": 0.85, "note": "default"},
    {"provider": "openrouter", "model": "~z-ai/glm-latest:free", "capability": "text", "quality": 0.85, "note": "latest alias"},
    {"provider": "openrouter", "model": "prime-intellect/intellect-4:free", "capability": "text", "quality": 0.84, "note": "1M context"},
    {"provider": "openrouter", "model": "nvidia/nemotron-3.5-super-vl:free", "capability": "text", "quality": 0.83, "note": "vision-language"},
    {"provider": "openrouter", "model": "nvidia/nemotron-3.5-lightning:free", "capability": "text", "quality": 0.82, "note": "fast"},
    {"provider": "openrouter", "model": "recursive/flint-v1.1:free", "capability": "text", "quality": 0.80, "note": "code/tools"},
    {"provider": "openrouter", "model": "~recursive/flint-latest:free", "capability": "text", "quality": 0.80, "note": "code/tools latest"},
    {"provider": "openrouter", "model": "google/gemma-4-31b-it:free", "capability": "text", "quality": 0.78, "note": "open weights"},
    {"provider": "openrouter", "model": "google/gemma-4-26b-a4b-it:free", "capability": "text", "quality": 0.74, "note": "open weights fast"},
    {"provider": "openrouter", "model": "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free", "capability": "text", "quality": 0.76, "note": "reasoning small"},
    {"provider": "openrouter", "model": "scaledown/toolcall:free", "capability": "text", "quality": 0.72, "note": "tool calling"},
    {"provider": "openrouter", "model": "scaledown/toolcall-fast:free", "capability": "text", "quality": 0.68, "note": "tool calling fast"},
    {"provider": "openrouter", "model": "liquid/lfm-3-1.7b:free", "capability": "text", "quality": 0.55, "note": "tiny fast"},
    {"provider": "openrouter", "model": "openrouter/free", "capability": "text", "quality": 0.70, "note": "auto free router"},
    # Cloudflare Workers AI (existing key, free neurons/day)
    {"provider": "cloudflare_workers_ai", "model": "@cf/openai/gpt-oss-120b", "capability": "text", "quality": 0.84, "note": "reasoning"},
    {"provider": "cloudflare_workers_ai", "model": "@cf/meta/llama-3.3-70b-instruct-fp8-fast", "capability": "text", "quality": 0.74, "note": "default"},
    {"provider": "cloudflare_workers_ai", "model": "@cf/qwen/qwen2.5-coder-32b-instruct", "capability": "text", "quality": 0.72, "note": "code"},
    {"provider": "cloudflare_workers_ai", "model": "@cf/openai/gpt-oss-20b", "capability": "text", "quality": 0.72, "note": "fast reasoning"},
    {"provider": "cloudflare_workers_ai", "model": "@cf/deepseek-ai/deepseek-r1-distill-qwen-32b", "capability": "text", "quality": 0.76, "note": "reasoning distill"},
    {"provider": "cloudflare_workers_ai", "model": "@cf/mistralai/mistral-small-3.1-24b-instruct", "capability": "text", "quality": 0.70, "note": "multimodal"},
    {"provider": "cloudflare_workers_ai", "model": "@cf/google/gemma-3-12b-it", "capability": "text", "quality": 0.66, "note": "open weights"},
    {"provider": "cloudflare_workers_ai", "model": "@cf/meta/llama-3.1-8b-instruct", "capability": "text", "quality": 0.60, "note": "fast"},
    {"provider": "cloudflare_workers_ai", "model": "@cf/black-forest-labs/flux-1-schnell", "capability": "image", "quality": 0.75, "note": "image"},
    {"provider": "cloudflare_workers_ai", "model": "@cf/openai/whisper-large-v3-turbo", "capability": "transcribe", "quality": 0.80, "note": "STT"},
    {"provider": "cloudflare_workers_ai", "model": "@cf/baai/bge-m3", "capability": "embedding", "quality": 0.75, "note": "embeddings"},
    # Cohere trial (existing key)
    {"provider": "cohere", "model": "command-a-03-2025", "capability": "text", "quality": 0.72, "note": "trial"},
    {"provider": "cohere", "model": "command-r7b-12-2024", "capability": "text", "quality": 0.64, "note": "trial fast"},
    # SiliconFlow permanently free (key pending James signup)
    {"provider": "siliconflow", "model": "Qwen/Qwen3-8B", "capability": "text", "quality": 0.62, "note": "free, key pending"},
    {"provider": "siliconflow", "model": "THUDM/GLM-4-9B-0414", "capability": "text", "quality": 0.60, "note": "free, key pending"},
    {"provider": "siliconflow", "model": "Qwen/Qwen2.5-7B-Instruct", "capability": "text", "quality": 0.58, "note": "free, key pending"},
    {"provider": "siliconflow", "model": "deepseek-ai/DeepSeek-R1-Distill-Qwen-7B", "capability": "text", "quality": 0.60, "note": "free reasoning, key pending"},
    # Pollinations keyless
    {"provider": "pollinations", "model": "openai", "capability": "text", "quality": 0.55, "note": "keyless"},
    {"provider": "pollinations", "model": "openai-fast", "capability": "text", "quality": 0.55, "note": "keyless fast"},
    {"provider": "pollinations", "model": "sana", "capability": "image", "quality": 0.65, "note": "keyless image"},
    # Voyage embeddings free grant (existing key)
    {"provider": "voyage", "model": "voyage-3-lite", "capability": "embedding", "quality": 0.78, "note": "RAG embeddings"},
    # ElevenLabs free tier voices (existing key)
    {"provider": "elevenlabs", "model": "eleven_v4_turbo", "capability": "speech", "quality": 0.90, "note": "TTS"},
    {"provider": "elevenlabs", "model": "eleven_v4", "capability": "speech", "quality": 0.95, "note": "TTS expressive"},
    # --- Newest free models (Dec 19, 2026 research) ---
    {"provider": "gemini", "model": "gemini-3.6-flash", "capability": "text", "quality": 0.88, "note": "new free"},
    {"provider": "gemini", "model": "gemini-3.1-flash-lite", "capability": "text", "quality": 0.76, "note": "new free lite"},
    {"provider": "gemini", "model": "gemini-3-flash-preview", "capability": "text", "quality": 0.86, "note": "preview free"},
    {"provider": "gemini", "model": "gemini-embedding-001", "capability": "embedding", "quality": 0.80, "note": "free embeddings"},
    {"provider": "gemini", "model": "gemini-3.8-flash-tts", "capability": "speech", "quality": 0.85, "note": "free TTS"},
    {"provider": "openrouter", "model": "google/lyria-4", "capability": "music", "quality": 0.85, "note": "free music gen"},
    {"provider": "openrouter", "model": "google/lyria-3-pro-preview", "capability": "music", "quality": 0.80, "note": "free music"},
    {"provider": "openrouter", "model": "google/lyria-3-clip-preview", "capability": "music", "quality": 0.72, "note": "free music clip"},
    {"provider": "cloudflare_workers_ai", "model": "@cf/google/gemma-4-26b-a4b-it", "capability": "text", "quality": 0.74, "note": "new"},
    {"provider": "cloudflare_workers_ai", "model": "@cf/qwen/qwen3.8-27b", "capability": "text", "quality": 0.78, "note": "new"},
    {"provider": "cloudflare_workers_ai", "model": "@cf/meta/llama-4-scout-17b-16e-instruct", "capability": "text", "quality": 0.76, "note": "new multimodal"},
    {"provider": "cloudflare_workers_ai", "model": "@cf/zai-org/glm-4.7-flash", "capability": "text", "quality": 0.74, "note": "new GLM flash"},
    {"provider": "cloudflare_workers_ai", "model": "@cf/ibm-granite/granite-4.0-h-micro", "capability": "text", "quality": 0.62, "note": "new tiny"},
    {"provider": "cloudflare_workers_ai", "model": "@cf/black-forest-labs/flux-2-klein-9b", "capability": "image", "quality": 0.82, "note": "new image"},
    {"provider": "cloudflare_workers_ai", "model": "@cf/deepgram/nova-3", "capability": "transcribe", "quality": 0.85, "note": "STT on CF free neurons"},
    {"provider": "cloudflare_workers_ai", "model": "@cf/deepgram/aura-2-en", "capability": "speech", "quality": 0.80, "note": "TTS on CF"},
    {"provider": "cloudflare_workers_ai", "model": "@cf/google/embeddinggemma-300m", "capability": "embedding", "quality": 0.72, "note": "embeddings"},
    {"provider": "cloudflare_workers_ai", "model": "@cf/meta/m2m100-1.2b", "capability": "translation", "quality": 0.70, "note": "100-language translation"},
    {"provider": "kilo", "model": "kilo-auto/free", "capability": "text", "quality": 0.78, "note": "keyless free router, verified live"},
    {"provider": "kilo", "model": "nvidia/nemotron-3-ultra-550b-a55b:free", "capability": "text", "quality": 0.88, "note": "keyless lane"},
    {"provider": "zai", "model": "glm-4.7-flash", "capability": "text", "quality": 0.80, "note": "free permanently, key pending"},
    {"provider": "zai", "model": "glm-4.5-flash", "capability": "text", "quality": 0.74, "note": "free permanently, key pending"},
    {"provider": "zai", "model": "glm-4.6v-flash", "capability": "text", "quality": 0.76, "note": "free vision, key pending"},
    # --- Round 2 (Dec 19, 2026 research) ---
    {"provider": "agnes", "model": "agnes-3.0-flash", "capability": "text", "quality": 0.60,
     "note": "$0 trial; commercial terms NOT stated — text fallback only, caution"},
    {"provider": "ovh", "model": "ovh-keyless-open-models", "capability": "text", "quality": 0.58,
     "note": "anonymous keyless ~2rpm, opt-in via OVH_* env; model set by owner"},
]

QUALITY_MAP: dict[tuple[str, str], float] = {
    (m["provider"], m["model"]): m["quality"] for m in FREE_MODELS
}

# Best free model per provider for a job flavour.
REASONING_MODELS = {
    "gemini": "gemini-3.8-flash",
    "openrouter": "nvidia/nemotron-3-ultra-550b-a55b:free",
    "cloudflare_workers_ai": "@cf/openai/gpt-oss-120b",
    "cohere": "command-a-03-2025",
    "siliconflow": "Qwen/Qwen3-8B",
    "kilo": "kilo-auto/free",
    "zai": "glm-4.7-flash",
}
CODE_MODELS = {
    "cloudflare_workers_ai": "@cf/qwen/qwen2.5-coder-32b-instruct",
    "openrouter": "recursive/flint-v1.1:free",
    "gemini": "gemini-3.8-flash",
}


def catalog() -> dict:
    by_provider: dict[str, int] = {}
    for m in FREE_MODELS:
        by_provider[m["provider"]] = by_provider.get(m["provider"], 0) + 1
    return {"count": len(FREE_MODELS), "by_provider": by_provider,
            "models": FREE_MODELS, "paid_models_included": 0,
            "note": "All free-tier/keyless; quality = relative routing estimate."}


def openrouter_free_drift(timeout: float = 15.0) -> dict:
    """Compare catalog OpenRouter entries with the live public free list.
    Best-effort; never raises. Detects models that stopped being free."""
    import httpx
    ours = {m["model"] for m in FREE_MODELS if m["provider"] == "openrouter"}
    try:
        r = httpx.get("https://openrouter.ai/api/v1/models", timeout=timeout)
        data = r.json().get("data", [])
        live_free = {m["id"] for m in data
                     if m["id"].endswith(":free")
                     or (m.get("pricing", {}).get("prompt") == "0"
                         and m.get("pricing", {}).get("completion") == "0")}
    except Exception as exc:  # noqa: BLE001
        return {"checked": False, "detail": str(exc)[:160]}
    return {"checked": True, "live_free_count": len(live_free),
            "catalog_still_free": sorted(ours & live_free),
            "catalog_no_longer_free": sorted(ours - live_free),
            "new_free_not_in_catalog": sorted(live_free - ours)}
