# Dec 23, 2026 — OpenRouter default switched to openrouter/free

Owner-approved routing change (James, Dec 23, 2026 ~9:06 AM EST).

## Why

The Dec 23 provider health check found the configured OpenRouter
default `z-ai/glm-5.3:free` returning 429 "Provider returned error"
(first failure; verified live Dec 19, 2026), while the
`openrouter/free` auto-router fallback answered 200. OpenRouter quota
was 1,000/1,000 free remaining. James chose switching the default to
`openrouter/free` over rechecking GLM tomorrow.

Pre-deploy probe (Dec 23, 2026, one tiny completion, max_tokens=8):
`openrouter/free` → HTTP 200, cost 0, served by
`nvidia/nemotron-3-ultra-550b-a55b:free` (reasoning tokens consumed
the 8-token probe cap; the app's 8192 cap is unchanged).

## What changed

Default is now `openrouter/free` everywhere it was set:

- `apps/api/core/providers.py` — `OpenRouterAdapter.default_models`
- `apps/api/core/free_models.py` — `REASONING_MODELS["openrouter"]`,
  catalog notes (router = default, GLM = fallback)
- `apps/api/core/assistant_brain.py` — `FAST_MODELS["openrouter"]`
  (Gody fast mode)
- `apps/api/core/brain_openrouter.py` — OpenRouter brain core calls
  the router first, falls back to `z-ai/glm-5.3:free` when it is on
  the live roster and the router call fails
- `apps/api/core/brain_speed.py` — provider label
- `apps/api/core/gateway.py` — explicit quality entry for the router
  (0.70); GLM quality entry kept (0.85) for fallback ordering
- `apps/api/core/keyforge.py` — model catalog seed gains a verified
  `openrouter/free` default entry; GLM entry kept, note amended to
  fallback
- Tests: two `test_smoke.py` assertions updated to the new default;
  new `tests/test_openrouter_default_dec23.py` pins default-everywhere
  + GLM-kept-as-fallback

GLM capability is NOT deleted: `z-ai/glm-5.3:free` remains in the
free-model catalog, gateway quality map, KeyForge seed, and gateway
alternates. The separate Z.ai GLM-4.5-Flash lane (key-pending) is
untouched. No Groq/SambaNova, no credential changes, no keys printed.

## Verification

- Probe above: 200 / cost 0 before deploying.
- Tests: `test_openrouter_default_dec23` + `test_all_free_llm` +
  `test_free_models_eval` 9 passed; `test_smoke` selected
  (new_free_adapters, intelligence_gateway_cascade) 2 passed;
  `test_brain_runtime` + `test_key_health` 10 passed.
- Secret scan on changed files: clean. Compile check: clean.
- Live verification after deploy recorded in the sync record /
  provider-health state: API health ok/prod, home/features 401 free
  tools, pricing 200 with no workforce mention, /docs 404.

## Hard bounds unchanged

Catalog stays 401 free tools; pricing $5/$10/$20/$50/$70, credits,
7 credit packs, earnings/payouts, no-refunds, owner-free and
owner-only separation untouched; public docs stay 404; no spending,
no top-ups (OpenRouter free tier only — the $10 top-up for
1,000/day is still never spent).
