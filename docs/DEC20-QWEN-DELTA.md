# Qwen (Alibaba) — Dec 20, 2026
- DashScope Intl adapter (free_lanes qwen_dashscope, OpenAI-compatible), key-pending, finite trial ~1M tokens/model 90 days fallback-only. Models: qwen3.8-flash/plus/max, qwen3-coder-plus, qwen3-vl-plus. Slots DASHSCOPE_API_KEY + QWEN_API_KEY alias (KeyForge/registry/config, presence only).
- Routing: REASONING qwen3.8-max, CODE qwen3-coder-plus; Gody fast already Cloudflare @cf/qwen/qwen2.5-coder-32b; OVH keyless Qwen3.5-397B/VL-72B; SiliconFlow Qwen3-8B key-pending.
- OpenRouter: live-checked Dec 20, 2026 — no qwen :free models; paid catalogued never defaulted, drift detection in place.
- Hugging Face Qwen weights catalogued; HF inference paid-only, never routed as free.
- Catalog core/qwen.py, GET /qwen/catalog, owner page /owner/qwen. No signup/spending. Pricing/payouts unchanged, no refunds.

## Cerebras (same day)
Adapter via free_lanes cerebras, key-pending, Speed Core + Gody fast routing, catalog core/cerebras.py, GET /cerebras/catalog, /owner/cerebras. Honest: free tier requires payment card on file — James decision, no signup/spending.
