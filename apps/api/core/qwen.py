"""Qwen (Alibaba) — Dec 20, 2026, James request.

Routes, honest free status:
- DashScope Intl (Alibaba Model Studio): OpenAI-compatible adapter via
  free_lanes qwen_dashscope, key-pending. Free = finite trial
  (~1M tokens/model, 90 days, Singapore intl) — fallback only, never
  presented as permanent free. Key: DASHSCOPE_API_KEY (alias
  QWEN_API_KEY) in Vercel env, never chat. No signup/spending done.
- OpenRouter: checked live Dec 20, 2026 — NO qwen :free models exist
  (all Qwen rows paid). Catalogued only; drift check re-detects if a
  :free Qwen appears, then it joins routing automatically via catalog.
- Hugging Face: Qwen weights catalogued; HF inference is paid-only
  (402 on free accounts) — never routed as free.
- Already-free Qwen routes live in routing: Cloudflare Workers AI
  @cf/qwen/qwen2.5-coder-32b-instruct (Gody fast + coding), OVH
  keyless Qwen3.5-397B / Qwen2.5-VL-72B, SiliconFlow Qwen3-8B
  (key-pending).
"""
from __future__ import annotations
import os

DASHSCOPE_MODELS = [
    ("qwen3.8-flash", "trial fast — Gody/brain"),
    ("qwen3.7-plus", "trial general"),
    ("qwen3.8-max", "trial reasoning"),
    ("qwen3-coder-plus", "trial coding"),
    ("qwen3-vl-plus", "trial vision"),
    ("text-embedding-v4", "trial embeddings"),
]
OPENROUTER_QWEN = {
    "free_models_live_checked_2026_12_20": [],
    "note": "No qwen :free on OpenRouter as of Dec 20, 2026; paid rows catalogued, never defaulted. Drift check: free_models.openrouter_free_drift().",
    "paid_catalog_examples": ["qwen/qwen3-coder", "qwen/qwen3-235b-a22b-2507", "qwen/qwen2.5-vl-72b-instruct"],
}
HUGGINGFACE_QWEN = {
    "models": ["Qwen/Qwen3-8B", "Qwen/Qwen3-Coder-30B-A3B-Instruct", "Qwen/Qwen2.5-VL-72B-Instruct"],
    "note": "Open weights (Apache-2.0 for most); HF inference paid-only, catalogued never routed as free.",
}
FREE_ROUTES_LIVE = [
    {"provider": "cloudflare_workers_ai", "model": "@cf/qwen/qwen2.5-coder-32b-instruct", "role": "Gody fast + coding", "access": "key_present"},
    {"provider": "ovh", "model": "Qwen3.5-397B-A17B", "role": "brain reasoning", "access": "keyless"},
    {"provider": "ovh", "model": "Qwen2.5-VL-72B-Instruct", "role": "vision", "access": "keyless"},
    {"provider": "siliconflow", "model": "Qwen/Qwen3-8B", "role": "general", "access": "key_pending"},
    {"provider": "qwen_dashscope", "model": "qwen3.8-flash", "role": "Gody/brain/coding trial fallback", "access": "key_pending"},
]

def catalog() -> dict:
    return {
        "family": "Qwen (Alibaba)",
        "dashscope": {"base_url": "https://dashscope-intl.aliyuncs.com/compatible-mode/v1",
                      "slots": ["DASHSCOPE_API_KEY", "QWEN_API_KEY"],
                      "configured": bool(os.getenv("DASHSCOPE_API_KEY") or os.getenv("QWEN_API_KEY")),
                      "free_terms": "Finite trial ~1M tokens/model, 90 days, intl; fallback only",
                      "models": [{"id": m, "note": n} for m, n in DASHSCOPE_MODELS]},
        "openrouter": OPENROUTER_QWEN,
        "huggingface": HUGGINGFACE_QWEN,
        "free_routes": FREE_ROUTES_LIVE,
        "honest": "No signup or spending done. DashScope key goes in Vercel env, never chat.",
    }
