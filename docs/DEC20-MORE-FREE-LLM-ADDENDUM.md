# More Free LLM Providers — Dec 20, 2026 Addendum

James: "Is there any more?" Yes. Free/cloud only, no paid/spending,
no refunds, Studio = everything, owner-only internals.
Groq/SambaNova/NVIDIA stay out. Spend-safe: only catalog
free/trial models are ever defaulted or used as alternates.

Single source of truth: `apps/api/core/free_lanes.py` (30 lanes,
117 models) feeding the catalog (`core/free_models.py`), gateway
adapters (`core/providers.py` generic OpenAI-compatible lane
adapters), `FREE_TEXT_PROVIDERS`, KeyForge catalog + health
testers, key registry (113 entries / 143 env vars) and brain
key-health (68 keys). Presence-only; keys pending James signup
into Vercel env, never chat.

## Counts

- Static catalog: **234 models / 45 providers** (was 117).
- Live merged catalog (`GET /gateway/free-models?live=true`,
  owner-only): **274 models**, 7/7 live sources OK
  (OpenRouter, Kilo, Pollinations, AI Horde, LLM7, Requesty,
  GrexLabs). Drift check now ignores a source whose fetch failed
  (no false "no longer free"); only pre-existing drift:
  `kilo:stealth/glyph-cluster`.
- New: **30 providers / 117 models** routed lanes + 4 slot-only.

## Verified live

- **GrexLabs keyless** (`GREXLABS_FREE_ENABLED=true` opt-in, like
  Kilo; optional `GREXLABS_API_KEY`): `POST
  https://api.grexlabs.in/v1/chat/completions` model `auto:free`,
  no auth, replied OK (parent + this build, through the adapter).
  `/v1/models`: 304 total, **30 zero-price `free:true`** — all 30
  cataloged, live-merged and drift-checked. Fair-use unlimited,
  anon ~100/day/IP reported. Fallback only (young aggregator,
  prompts may be retained upstream).

## Permanent / renewable no-card lanes (key pending signup)

Vaaya (30 RPM, 200k tok/day; vaaya/free, gpt-oss-120b:free,
deepseek-v4-flash:free, gemma-4-26b:free) · SEA-LION AI Singapore
(10 RPM; Qwen-SEA-LION-v4.5-27B, Llama-SEA-LION-v3.5-70B —
**commercial terms check**) · OpenTyphoon (200 RPM;
typhoon-v2.5-30b-a3b-instruct) · OrcaRouter (10 RPM -free models)
· AIHubMix (5 RPM coding-*-free) · Routeway (5 RPM/200 day
minimax-m3.1-flash:free) · Mixlayer (qwen3.5-4b-free) ·
NLP Cloud (gpt-oss-120b, finetuned-llama-3-70b, chatdolphin) ·
Plugsky (100/day, 50k tok/day; plugsky-lite/micro) · LLM.kiwi
(auto router + 3) · FreeInference Harvard SEAS (research/education,
prompts logged — fallback, no private data) · Kado (ad-funded $0 —
**sponsored offers may inject into context**, low fallback) ·
Hanzo (~50/day; zen/zen-coder/zen-vl) · Inferbase ($0.50/day
managed, keep balance $0 + credit fallback OFF) · MegaNova
(Tier 1 50–500/day; manta models only, RP/uncensored excluded) ·
LLMTR (zero-balance daily allowance) · BazaarLink (10 RPM,
60 units/day) · Token Harbor (rolling 7-day) · SimpleLLM
(free- models) · Inpherio (25 calls/20k tok/day, email+2FA;
cloud signups may get no free models) · AetherComputee (30 RPM)
· Kiosapi.id (5 RPM).

## Credit / trial lanes (labeled, fallback only, finite)

Vercel AI Gateway ($5/mo free-tier credit, `AI_GATEWAY_API_KEY`;
**stops once credits are bought — never top up**; free-tier
models only) · Scaleway 1M tokens · Inception Labs 100M tokens
Mercury · Qwen DashScope intl ~1M/model 90d · Fireworks starter ·
Baseten trial · Friendli trial. Slot-only (not routed):
Upstage $10 (no verified model yet), Vertex express 90d
(not OpenAI-compatible).

## Rejected / not routed (with reasons)

- **Mistral Studio Free mode**: verified Dec 20 — Free mode has
  **no API access** (change early Nov 2026; keys return 402
  without prepaid credits/pay-as-you-go). Slot only, never routed.
- **Ollama Cloud**: free starter usage **ended** Dec 2026 (402 on
  old free key; pay-per-token now). Slot only, never routed.
- Card required: Nous, Aion, Sail, IBM watsonx, AxForge, Cerebras,
  Tencent TokenHub.
- Phone/region locked: ModelScope, AMD Radeon Cloud, Moark,
  iFlytek Spark, SenseNova, Zhipu CN, SiliconFlow CN.
- Uncensored/abliterated (moderation/commercial risk):
  UncensoredLabs, BF16, apisfreellm.
- Resale/wrapper, dubious: Poixe, CheapLLM, KeylessAI.
- OpenCode Zen (free only inside OpenCode, 429 elsewhere),
  Novita (no signup credit), Replicate/Cerebrium (no real free),
  Hyperbolic/Sarvam/Volcengine (phone).

## Signup list for James (ranked, keys into Vercel never chat)

1. `GREXLABS_FREE_ENABLED=true` (no signup — keyless, do first)
2. Vaaya `VAAYA_API_KEY` · OrcaRouter `ORCAROUTER_API_KEY` ·
   AIHubMix `AIHUBMIX_API_KEY` (strong free models, generous)
3. Vercel AI Gateway `AI_GATEWAY_API_KEY` (already has Vercel;
   do not buy credits) · OpenTyphoon `OPENTYPHOON_API_KEY` (200 RPM)
4. LLMTR, BazaarLink, Token Harbor, AetherComputee, LLM.kiwi,
   Hanzo, Inferbase, NLP Cloud, Routeway, Kiosapi
5. SEA-LION (check commercial terms), Plugsky, MegaNova,
   SimpleLLM, Mixlayer, Inpherio, FreeInference (research),
   Kado (ad-funded caution)
6. Trial (finite, fallback): Inception 100M, Scaleway 1M,
   Qwen DashScope, Fireworks, Baseten, Friendli, Upstage, Vertex

## Verification

Tests: `test_more_free_llm.py` (new) + all-free/eval/registry/
key-health/round2 — 24 passed. GrexLabs adapter health + real
`auto:free` reply OK locally. Live catalog merge locally:
274 models, 7/7 sources OK.

Pushed to GitHub main `b444b77`. **Deploy BLOCKED Dec 20, 2026:**
Vercel free limit hit — `402 payment_required ... more than 100,
code: api-deployments-free-per-day`, retry in 24 hours. No
auto-deployment was created for this commit; live API remains on
the previous commit (`6fde728`, health 200 prod,
`/gateway/free-models` unauthenticated 401 owner gate intact).
Redeploy `magic-of-ai-api` from main once the daily limit resets,
then set `GREXLABS_FREE_ENABLED=true` in Vercel env and verify
owner catalog count 234 static / ~274 live.
