# All Free LLM API Models — Dec 20, 2026

James: "Get all free llmapi models." Free/cloud only, no paid, no
refunds, Studio = everything, owner-only internals. Groq/SambaNova
(owner-dropped) and NVIDIA (owner-skipped) excluded from routing.

## Catalog

- Static curated catalog (`core/free_models.py`): **108 models**
  Gemini 13, OpenRouter 18, Cloudflare Workers AI 27, Cohere 9,
  Kilo 13, SiliconFlow 5, Requesty 4, Z.ai 3, Gonka 3, LLM7 3,
  Agnes 3, Pollinations 3, OVH 1, Voyage 1, ElevenLabs 2.
  Every entry enriched: context, strengths, free limits,
  access (key present / keyless / key pending), verified flag.
- Live merged catalog (`GET /gateway/free-models?live=true`,
  owner-only): **~160 models** verified Dec 20, 2026 — static plus live public
  free lists deduped: AI Horde text 38
  (community workers, volatile), OpenRouter 18 zero-priced,
  Kilo 13 keyless, LLM7 turbo 3, Requesty zero-priced 4.
  All 6 live sources OK; drift check: 0 catalog models no longer free.
- Top models: Gemini Helium / 4 Hydrogen / 3.8 Flash (free, ~20/day),
  Nemotron 3 Ultra 550B :free (1M), GLM-5.3 :free (1M),
  Intellect-4 :free (1M), Agnes 3.0 Flash ($0 trial, 512K),
  Z.ai GLM-4.7-Flash ($0, 200K), GPT-OSS 120B (Cloudflare),
  Cohere Command A Plus / North Mini Code (trial).

## Routing

- New adapters: **Gonka** (~1M tokens/mo free), **LLM7** (turbo
  free-token models only), **Requesty** (free plan 200/day,
  zero-priced models only) — spend-safe defaults, only catalog
  free models, in `FREE_TEXT_PROVIDERS`.
- Alternate-model fallback: gateway now tries up to 2 next-best
  free models for the same provider (quality/code ranked) before
  giving up on that provider; cooldowns unchanged.
- Brain cycle drift generalized: `free_model_drift()` checks
  OpenRouter + Kilo + LLM7 + Requesty live lists every cycle;
  a model that stops being free is detected, never spent on.
- KeyForge + registry: LLM7/Requesty entries added (Gonka already
  present); presence + health only, values in Vercel env.

## Honest limits / not counted

- SiliconFlow international = $1 starter credit only (CN $0 models
  real-name/region locked). Mistral API pay-as-you-go, Cerebras
  needs payment method, Hugging Face inference needs credits —
  none counted as free routes. Cohere = trial (1,000 calls/mo).
  Agnes = $0 trial promotion, commercial terms unstated, fallback.
  Pollinations Classic anonymous = openai-fast only (100/day);
  keyed paid_only=false rows are Pollen-priced, NOT free — only
  :free zero-price rows cataloged. Lyria $0 tokens but
  $0.04-0.10/song — removed, not free. AI Horde queue/kudos. Free lanes may train on
  prompts (Gemini free, Kilo/OpenRouter free) — no private data.

## Signup needs (James, free, keys into Vercel never chat)

Prior six: Deepgram, Exa, Firecrawl, Cartesia, Resend (+ SiliconFlow
$1-credit caution) and `KILO_FREE_ENABLED=true`. New: Z.ai
`ZAI_API_KEY`, Gonka `GONKA_BROKER_API_KEY` (SMS), LLM7
`LLM7_API_KEY` (token.llm7.io), Requesty `REQUESTY_API_KEY`,
Agnes `AGNES_API_KEY`.

## Verification

Tests: `test_all_free_llm.py` + `test_free_models_eval.py` 7 passed;
key registry/health 6 passed; eval suite green. Live catalog fetch
293 models, 6/6 sources OK. Push/deploy/live-verify recorded below.
