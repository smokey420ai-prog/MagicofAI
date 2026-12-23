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
    {"provider": "openrouter", "model": "nvidia/nemotron-3-ultra-550b-a55b:free", "capability": "text", "quality": 0.60, "note": "reasoning; upstream DEGRADED Dec 20 2026 health check (400), demoted until healthy again"},
    {"provider": "openrouter", "model": "z-ai/glm-5.3:free", "capability": "text", "quality": 0.85, "note": "fallback; 429 in Dec 23 2026 health check, demoted from default"},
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
    {"provider": "openrouter", "model": "openrouter/free", "capability": "text", "quality": 0.70, "note": "default auto free router since Dec 23 2026 (owner-approved switch after GLM 429)"},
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
    {"provider": "siliconflow", "model": "Qwen/Qwen3-8B", "capability": "text", "quality": 0.62, "note": "free, verified Dec 20 2026, Vercel paste pending"},
    {"provider": "siliconflow", "model": "THUDM/GLM-4-9B-0414", "capability": "text", "quality": 0.60, "note": "free, verified Dec 20 2026, Vercel paste pending"},
    {"provider": "siliconflow", "model": "Qwen/Qwen2.5-7B-Instruct", "capability": "text", "quality": 0.58, "note": "free, verified Dec 20 2026, Vercel paste pending"},
    {"provider": "siliconflow", "model": "deepseek-ai/DeepSeek-R1-Distill-Qwen-7B", "capability": "text", "quality": 0.60, "note": "free reasoning, verified Dec 20 2026"},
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
    {"provider": "zai", "model": "glm-4.7-flash", "capability": "text", "quality": 0.80, "note": "free permanently, verified Dec 20 2026"},
    {"provider": "zai", "model": "glm-4.5-flash", "capability": "text", "quality": 0.74, "note": "free permanently, verified Dec 20 2026"},
    {"provider": "zai", "model": "glm-4.6v-flash", "capability": "text", "quality": 0.76, "note": "free vision, verified Dec 20 2026"},
    # --- Round 2 (Dec 19, 2026 research) ---
    {"provider": "agnes", "model": "agnes-3.0-flash", "capability": "text", "quality": 0.60,
     "note": "$0 trial; commercial terms NOT stated — text fallback only, caution"},
    {"provider": "ovh", "model": "ovh-keyless-open-models", "capability": "text", "quality": 0.58,
     "note": "anonymous keyless ~2rpm, opt-in via OVH_* env; model set by owner"},
    # --- All-free-LLM round (Dec 20, 2026 research) ---
    {"provider": "gemini", "model": "gemini-helium", "capability": "text", "quality": 0.94, "note": "newest free, ~20/day"},
    {"provider": "gemini", "model": "gemini-4-hydrogen", "capability": "text", "quality": 0.93, "note": "free, ~20/day"},
    {"provider": "gemini", "model": "gemma-4-31b-it", "capability": "text", "quality": 0.78, "note": "open, 14,400/day, vision"},
    {"provider": "gemini", "model": "gemma-4-26b-a4b-it", "capability": "text", "quality": 0.74, "note": "open MoE, 14,400/day"},
    {"provider": "gemini", "model": "gemini-2.5-flash-lite", "capability": "text", "quality": 0.70, "note": "free lite, grounding lane"},
    {"provider": "cohere", "model": "command-a-plus-05-2026", "capability": "text", "quality": 0.80, "note": "trial, vision/reasoning"},
    {"provider": "cohere", "model": "north-mini-code-1.0", "capability": "text", "quality": 0.78, "note": "trial code, Apache-2.0"},
    {"provider": "cohere", "model": "command-a-reasoning-08-2025", "capability": "text", "quality": 0.76, "note": "trial reasoning"},
    {"provider": "cohere", "model": "command-a-vision-07-2025", "capability": "text", "quality": 0.74, "note": "trial vision"},
    {"provider": "cohere", "model": "command-r-plus-08-2024", "capability": "text", "quality": 0.70, "note": "trial RAG"},
    {"provider": "cohere", "model": "command-r-08-2024", "capability": "text", "quality": 0.66, "note": "trial RAG"},
    {"provider": "cohere", "model": "aya-expanse-32b", "capability": "text", "quality": 0.62, "note": "trial multilingual"},
    {"provider": "cloudflare_workers_ai", "model": "@cf/qwen/qwen3-30b-a3b-fp8", "capability": "text", "quality": 0.72, "note": "cheap MoE"},
    {"provider": "cloudflare_workers_ai", "model": "@cf/meta/llama-3.1-8b-instruct-fp8-fast", "capability": "text", "quality": 0.62, "note": "fast cheap"},
    {"provider": "cloudflare_workers_ai", "model": "@cf/meta/llama-3.2-3b-instruct", "capability": "text", "quality": 0.56, "note": "tiny cheap"},
    {"provider": "cloudflare_workers_ai", "model": "@cf/meta/llama-3.2-1b-instruct", "capability": "text", "quality": 0.50, "note": "tiny cheapest"},
    {"provider": "cloudflare_workers_ai", "model": "@cf/meta/llama-3.2-11b-vision-instruct", "capability": "text", "quality": 0.64, "note": "vision"},
    {"provider": "cloudflare_workers_ai", "model": "@cf/aisingapore/gemma-sea-lion-v4-27b-it", "capability": "text", "quality": 0.68, "note": "SEA languages"},
    {"provider": "kilo", "model": "upstage/solar-mini-4-5-free", "capability": "text", "quality": 0.66, "note": "keyless free"},
    {"provider": "kilo", "model": "prime-intellect/intellect-4:free", "capability": "text", "quality": 0.84, "note": "keyless 1M"},
    {"provider": "kilo", "model": "scaledown/toolcall:free", "capability": "text", "quality": 0.72, "note": "keyless tools"},
    {"provider": "kilo", "model": "scaledown/toolcall-fast:free", "capability": "text", "quality": 0.68, "note": "keyless tools fast"},
    {"provider": "kilo", "model": "recursive/flint-v1.1:free", "capability": "text", "quality": 0.80, "note": "keyless code"},
    {"provider": "kilo", "model": "~recursive/flint-latest:free", "capability": "text", "quality": 0.80, "note": "keyless code latest"},
    {"provider": "kilo", "model": "liquid/lfm-3-1.7b:free", "capability": "text", "quality": 0.55, "note": "keyless tiny"},
    {"provider": "kilo", "model": "nvidia/nemotron-3.5-super-vl:free", "capability": "text", "quality": 0.83, "note": "keyless vision"},
    {"provider": "kilo", "model": "nvidia/nemotron-3.5-lightning:free", "capability": "text", "quality": 0.82, "note": "keyless fast"},
    {"provider": "kilo", "model": "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free", "capability": "text", "quality": 0.76, "note": "keyless omni"},
    {"provider": "kilo", "model": "openrouter/free", "capability": "text", "quality": 0.70, "note": "keyless router"},
    {"provider": "gonka", "model": "zai-org/GLM-5.3-Flash", "capability": "text", "quality": 0.82, "note": "1M tok/mo free, verified Dec 20 2026"},
    {"provider": "gonka", "model": "deepseek-ai/DeepSeek-V4-Flash-0731", "capability": "text", "quality": 0.80, "note": "1M tok/mo free, verified Dec 20 2026"},
    {"provider": "gonka", "model": "MiniMaxAI/MiniMax-M2.7", "capability": "text", "quality": 0.78, "note": "1M tok/mo free, verified Dec 20 2026"},
    {"provider": "llm7", "model": "gemma4:31b", "capability": "text", "quality": 0.76, "note": "turbo free token, key pending"},
    {"provider": "llm7", "model": "gpt-oss:20b", "capability": "text", "quality": 0.72, "note": "turbo free token, key pending"},
    {"provider": "llm7", "model": "mistral-Nemo-Instruct-2407", "capability": "text", "quality": 0.62, "note": "turbo free token, key pending"},
    {"provider": "requesty", "model": "nvidia/nemotron-3-ultra-550b-a55b", "capability": "text", "quality": 0.88, "note": "free plan 200/day, verified Dec 20 2026"},
    {"provider": "requesty", "model": "nvidia/nemotron-3.5-lightning-30b-a3b", "capability": "text", "quality": 0.82, "note": "free plan, verified Dec 20 2026"},
    {"provider": "requesty", "model": "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning", "capability": "text", "quality": 0.76, "note": "free plan omni, verified Dec 20 2026"},
    {"provider": "requesty", "model": "google/gemma-4-31b-it", "capability": "text", "quality": 0.78, "note": "free plan vision, verified Dec 20 2026"},
    {"provider": "agnes", "model": "agnes-image-2.5-flash", "capability": "catalog_only", "quality": 0.70, "note": "$0 trial image catalog only; adapter text-only, caution"},
    {"provider": "agnes", "model": "agnes-video-2.5-flash", "capability": "catalog_only", "quality": 0.65, "note": "$0 trial video catalog only; adapter text-only, caution"},
    {"provider": "siliconflow", "model": "XingChenAGI/Xing4.0-29B", "capability": "catalog_only", "quality": 0.66, "note": "CN free only, real-name; NOT in adapter allowlist, never proposed as alternate"},
    {"provider": "kilo", "model": "stealth/glyph-cluster", "capability": "text", "quality": 0.78, "note": "keyless reasoning, prompts retained"},
    {"provider": "ovh", "model": "laguna-xs-2.1", "capability": "text", "quality": 0.72, "note": "keyless verified, code"},
    {"provider": "ovh", "model": "Qwen3.8-27B", "capability": "text", "quality": 0.76, "note": "keyless 2rpm"},
    {"provider": "ovh", "model": "DeepSeek-V4.1-Flash-1017", "capability": "text", "quality": 0.80, "note": "keyless 1M"},
    {"provider": "ovh", "model": "gpt-oss-120b", "capability": "text", "quality": 0.82, "note": "keyless reasoning"},
    {"provider": "ovh", "model": "gpt-oss-20b", "capability": "text", "quality": 0.72, "note": "keyless fast"},
    {"provider": "ovh", "model": "gemma-4-26b-a4b", "capability": "text", "quality": 0.74, "note": "keyless vision"},
    {"provider": "ovh", "model": "Mistral-Small-3.2-24B-Instruct-2506", "capability": "text", "quality": 0.70, "note": "keyless vision"},
    {"provider": "ovh", "model": "Meta-Llama-3_3-70B-Instruct", "capability": "text", "quality": 0.74, "note": "keyless"},
    {"provider": "ovh", "model": "Qwen3.5-397B-A17B", "capability": "text", "quality": 0.82, "note": "keyless big MoE"},
    {"provider": "ovh", "model": "Qwen2.5-VL-72B-Instruct", "capability": "text", "quality": 0.74, "note": "keyless vision"},
    {"provider": "pollinations", "model": "community/YoannDev90/vercel-nemotron-3.5-lightning:free", "capability": "text", "quality": 0.70, "note": "zero-price keyed, community"},
]


# --- More free LLM lanes (Dec 20, 2026 addendum, core/free_lanes.py) ---
from .free_lanes import LANES as _LANES  # noqa: E402
for _name, _disp, _base, _env, _access, _limits, _q, _models, _url, _caution in _LANES:
    for _i, (_mid, _note) in enumerate(_models):
        FREE_MODELS.append({"provider": _name, "model": _mid,
                            "capability": "text",
                            "quality": round(max(0.40, _q - 0.01 * _i), 2),
                            "note": _note + (f"; {_caution}" if _caution and _i == 0 else "")})

QUALITY_MAP: dict[tuple[str, str], float] = {
    (m["provider"], m["model"]): m["quality"] for m in FREE_MODELS
}

# Best free model per provider for a job flavour.
REASONING_MODELS = {
    "gemini": "gemini-3.8-flash",
    "openrouter": "openrouter/free",  # Dec 23, 2026 owner-approved: GLM default 429ed, auto router answered; GLM stays fallback
    "cloudflare_workers_ai": "@cf/openai/gpt-oss-120b",
    "siliconflow": "Qwen/Qwen3-8B",
    "kilo": "kilo-auto/free",
    "zai": "glm-4.7-flash",
    "gonka": "zai-org/GLM-5.3-Flash",
    "llm7": "gemma4:31b",
    "requesty": "nvidia/nemotron-3-ultra-550b-a55b",
    "agnes": "agnes-3.0-flash",
    "pollinations": "openai",
    "grexlabs": "zhipu/glm-5.3:free", "vaaya": "openai/gpt-oss-120b:free",
    "orcarouter": "z-ai/glm-5.3-flash-free", "aihubmix": "coding-glm-5.3-free",
    "nlp_cloud": "gpt-oss-120b", "qwen_dashscope": "qwen3.8-max", "cerebras": "gpt-oss-120b", "llmtr": "nvidia/nemotron-3-ultra-550b-a55b",
}
CODE_MODELS = {
    "cloudflare_workers_ai": "@cf/qwen/qwen2.5-coder-32b-instruct",
    "openrouter": "recursive/flint-v1.1:free",
    "gemini": "gemini-helium",
    "gonka": "deepseek-ai/DeepSeek-V4-Flash-0731",
    "aihubmix": "coding-glm-5.3-free", "grexlabs": "recursive/flint-v1.0:free",
    "hanzo": "zen-coder", "qwen_dashscope": "qwen3-coder-plus",
}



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

# --- All-free-LLM enrichment + live catalog (Dec 20, 2026) -------------
PROVIDER_META: dict[str, dict] = {
    "gemini": {"access": "key_present", "free_limits": "per-project; best ~20/day, Flash-Lite 500/day, Gemma 14,400/day"},
    "openrouter": {"access": "key_present", "free_limits": "20 RPM, 50 free req/day (no purchase)"},
    "cloudflare_workers_ai": {"access": "key_present", "free_limits": "10,000 Neurons/day shared, 300 RPM text"},
    "cohere": {"access": "key_present", "free_limits": "trial 20 RPM, 1,000 calls/month total"},
    "pollinations": {"access": "keyless", "free_limits": "anonymous rate limits; free-pollen models in live list"},
    "kilo": {"access": "keyless_opt_in", "free_limits": "~100-200 req/hr/IP anonymous"},
    "zai": {"access": "key_pending", "free_limits": "$0 Flash, ~1 concurrent request"},
    "siliconflow": {"access": "key_pending", "free_limits": "intl $1 starter credit only; CN $0 real-name only"},
    "agnes": {"access": "key_pending", "free_limits": "$0 Angel trial, ~20 RPM, terms unstated"},
    "ovh": {"access": "keyless_opt_in", "free_limits": "anonymous 2 RPM/IP/model"},
    "gonka": {"access": "key_pending", "free_limits": "~1M tokens/month, 6 RPM, SMS verify"},
    "llm7": {"access": "key_pending", "free_limits": "free token turbo, 60 RPM/250 req/hr"},
    "requesty": {"access": "key_pending", "free_limits": "free plan 200 free-model req/day, 20 RPM"},
    "ai_horde": {"access": "key_present", "free_limits": "community workers, kudos/queue based"},
    "voyage": {"access": "key_present", "free_limits": "free token grant, 3 RPM no payment method"},
    "elevenlabs": {"access": "key_present", "free_limits": "free plan credits/month"},
}
for _name, _disp, _base, _env, _access, _limits, _q, _models, _url, _caution in _LANES:
    PROVIDER_META[_name] = {"access": _access, "free_limits": _limits}
_CONTEXT = {"gemini-helium": 1048576, "gemini-4-hydrogen": 1048576,
            "gemini-3.8-flash": 1048576, "gemini-3.6-flash": 1048576,
            "gemini-3.5-flash-lite": 1048576, "gemini-3.1-flash-lite": 1048576,
            "gemma-4-31b-it": 262144, "gemma-4-26b-a4b-it": 262144,
            "glm-4.7-flash": 200000, "glm-4.5-flash": 128000,
            "agnes-3.0-flash": 512000, "command-a-03-2025": 256000,
            "north-mini-code-1.0": 256000}
_VERIFIED = {"openrouter", "kilo", "pollinations", "gemini",
             "cloudflare_workers_ai", "cohere", "grexlabs",
             # Dec 20, 2026 connector-verified (Vercel paste pending)
             "siliconflow", "zai", "gonka", "agnes", "requesty",
             "aihubmix"}


def _enrich(m: dict) -> dict:
    meta = PROVIDER_META.get(m["provider"], {})
    note = m.get("note", "")
    strengths = [w for w in ("reasoning", "code", "vision", "tools", "multimodal",
                             "fast", "image", "music", "RAG", "translation")
                 if w.lower() in note.lower()] or [m["capability"]]
    return {**m, "context": m.get("context") or _CONTEXT.get(m["model"]),
            "strengths": strengths, "free_limits": meta.get("free_limits", ""),
            "access": meta.get("access", "catalog"),
            "verified_responding": m["provider"] in _VERIFIED}


def alternates(provider: str, primary: str, job_type: str = "chat",
               tier: str = "standard", limit: int = 2) -> list[str]:
    """Next-best free text models for a provider (gateway fallback)."""
    rows = [m for m in FREE_MODELS if m["provider"] == provider
            and m["capability"] == "text" and m["model"] != primary]
    if job_type == "code":
        rows.sort(key=lambda m: ("code" not in m["note"], -m["quality"]))
    else:
        rows.sort(key=lambda m: -m["quality"])
    return [m["model"] for m in rows[:limit]]


def _live_rows(timeout: float = 12.0) -> tuple[list[dict], dict]:
    """Live public free lists, deduped by caller. Best-effort per source."""
    import httpx
    rows: list[dict] = []
    status: dict[str, str] = {}
    def grab(name, url, tmo=None):
        try:
            r = httpx.get(url, timeout=tmo or timeout, headers={"User-Agent": "MagicOfAI/1.0"})
            r.raise_for_status(); status[name] = "ok"; return r.json()
        except Exception as exc:  # noqa: BLE001
            status[name] = f"error: {str(exc)[:100]}"; return None
    d = grab("openrouter", "https://openrouter.ai/api/v1/models")
    if d:
        for m in d.get("data", []):
            pr = m.get("pricing", {})
            if m["id"].endswith(":free") or (str(pr.get("prompt")) == "0" and str(pr.get("completion")) == "0"):
                rows.append({"provider": "openrouter", "model": m["id"], "capability": "text",
                             "quality": 0.70, "note": "live free list",
                             "context": m.get("context_length")})
    d = grab("kilo", "https://ai-gateway.kilo.ai/api/v1/models")
    if d:
        for m in d.get("data", []):
            if ":free" in m["id"] or m["id"].endswith("/free") or m["id"].endswith("-free"):
                rows.append({"provider": "kilo", "model": m["id"], "capability": "text",
                             "quality": 0.70, "note": "live keyless free list",
                             "context": m.get("context_length")})
    d = grab("pollinations", "https://gen.pollinations.ai/text/models")
    if isinstance(d, list):
        for m in d:
            if str(m.get("name", "")).endswith(":free"):
                rows.append({"provider": "pollinations", "model": m["name"],
                             "capability": "text", "quality": 0.60,
                             "note": "zero-price keyed community model",
                             "context": m.get("context_length")})
    d = grab("ai_horde", "https://stablehorde.net/api/v2/status/models?type=text")
    if isinstance(d, list):
        for name in sorted({str(m.get("name", "")).strip() for m in d if m.get("name")}):
            rows.append({"provider": "ai_horde", "model": name, "capability": "text",
                         "quality": 0.55, "note": "community worker model (volatile)"})
    d = grab("llm7", "https://api.llm7.io/v1/models")
    if d:
        for m in d.get("data", []):
            if m.get("tier") == "turbo":
                rows.append({"provider": "llm7", "model": m["id"], "capability": "text",
                             "quality": 0.65, "note": "live turbo free-token list",
                             "context": (m.get("context_window") or {}).get("tokens")})
    d = grab("requesty", "https://router.requesty.ai/v1/models")
    if d:
        for m in d.get("data", []):
            if m.get("input_price") == 0 and m.get("output_price") == 0:
                rows.append({"provider": "requesty", "model": m["id"], "capability": "text",
                             "quality": 0.75, "note": "live zero-priced list",
                             "context": m.get("context_window")})
    d = grab("grexlabs", "https://api.grexlabs.in/v1/models", tmo=max(timeout, 30.0))
    if d:
        for m in d.get("data", []):
            pr = m.get("pricing", {})
            if m.get("free") is True and str(pr.get("prompt")) == "0" and str(pr.get("completion")) == "0":
                rows.append({"provider": "grexlabs", "model": m["id"],
                             "capability": "text", "quality": 0.70,
                             "note": "live keyless zero-price list",
                             "context": m.get("context_length")})
    return rows, status


def catalog(live: bool = False) -> dict:
    models = [_enrich(m) for m in FREE_MODELS]
    seen = {(m["provider"], m["model"]) for m in models}
    live_status = None
    if live:
        rows, live_status = _live_rows()
        for r in rows:
            if (r["provider"], r["model"]) not in seen:
                seen.add((r["provider"], r["model"])); models.append(_enrich(r))
    models.sort(key=lambda m: -m["quality"])
    by_provider: dict[str, int] = {}
    for m in models:
        by_provider[m["provider"]] = by_provider.get(m["provider"], 0) + 1
    return {"count": len(models), "by_provider": by_provider, "models": models,
            "paid_models_included": 0, "live": live, "live_status": live_status,
            "note": "All free-tier/keyless/free-credit; quality = routing estimate; "
                    "Horde live rows are queue-based community capacity, never paid-routed."}


def free_model_drift(timeout: float = 12.0) -> dict:
    """Brain-cycle drift: live free lists vs static catalog, all sources."""
    rows, status = _live_rows(timeout)
    live_set = {(r["provider"], r["model"]) for r in rows}
    ok_sources = {k for k, v in status.items() if v == "ok"}
    ours = {(m["provider"], m["model"]) for m in FREE_MODELS
            if m["provider"] in {"openrouter", "kilo", "llm7", "requesty", "grexlabs"}
            and m["provider"] in ok_sources}
    return {"checked": any(v == "ok" for v in status.values()), "sources": status,
            "live_free_count": len(live_set),
            "catalog_no_longer_free": sorted(f"{p}:{m}" for p, m in ours - live_set),
            "new_free_not_in_catalog": sorted(f"{p}:{m}" for p, m in live_set - ours)[:50]}
