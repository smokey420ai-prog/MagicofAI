# Cloud Network only + Pro $20 / Studio $50 (Dec 19, 2026)

Owner direction: "Make all the new model in the cloud no devices connected
make it all cloud Network so no device needs to be connected to my app and
add two new subscription models a $20 model and a $50 model keep the 5 and
10 and the 7 day free trial and owner free forever."

## 1. Cloud Network only

Audit findings: the live experience was already cloud-hosted (Vercel web +
API, Neon database, cloud AI providers), but local/device paths still
existed in routing and copy: Ollama local models (core #24, gateway,
assistant fast-mode, motherboard registry, KeyForge), local faster-whisper
as first speech-to-text path, and "local-first" voice/vision labels.

Changes:
- `CLOUD_NETWORK_ONLY=true` is the default (`core/config.py`). All models
  run in the cloud: Gemini, OpenRouter, Cloudflare Workers AI, Cohere,
  Pollinations, Tavily, Jina, Serper, ElevenLabs, AI Horde, Hugging Face,
  Unsplash, Jamendo, AssemblyAI, OpenWeather, CoinGecko, Alpha Vantage,
  NewsAPI, Voyage. Data in Neon, hosting on Vercel.
- `providers.configured_adapters()` excludes the optional local Ollama
  adapter in cloud-only mode, so it can never be routed to. The adapter
  code remains only as an optional legacy path if cloud-only mode is
  explicitly turned off for self-hosted dev; it is never required and
  never blocks anything. `OLLAMA_BASE_URL` default is now empty.
- Core #24 is now the **Cloud Models Core** (id `local_models` kept for
  compatibility): runs cloud models via OpenRouter / Cloudflare / Gemini
  through the motherboard. No local server, no connected device.
- Assistant fast-mode providers are cloud only (Gemini, OpenRouter,
  Cloudflare, Cohere, Pollinations).
- Voice: AssemblyAI (cloud) is the speech-to-text path, ElevenLabs
  (cloud) text-to-speech. Local faster-whisper runs only if cloud-only
  mode is explicitly off. Status copy says no device needs connecting.
- Vision, motherboard technology list, KeyForge, brain roster, and web
  Brain Core UI relabeled to cloud network. Pricing page states
  everything runs in the cloud network.
- All existing keys/env untouched; only additive settings
  (`STRIPE_PRICE_PRO`, `STRIPE_PRICE_STUDIO`, `CLOUD_NETWORK_ONLY`).

## 2. New subscription tiers

Kept: Starter $5/mo, Creator $10/mo, 7-day free trial with full Creator
access, owner free forever (all features, uncapped, checkout refused).

Added:
- **Pro — $20/mo**: everything in Creator plus much higher caps
  (150 image + 300 text maker generations/day, 50 personal agents,
  500 agent runs/day, 150 wallpaper generations/day, 5,000 memory
  items), priority cloud queue ahead of Creator, early access to new
  makers, commercial-use license entitlement.
- **Studio — $50/mo**: everything in Pro plus studio-scale caps
  (500 image + 1,000 text maker generations/day, 200 personal agents,
  2,000 agent runs/day, 500 wallpaper generations/day, 20,000 memory
  items), highest priority queue, team workspace / bulk generation /
  API access entitlements.

Implemented in the data-driven tier registry (`core/plans.py`
`TIER_DEFINITIONS`, `PLANS`, `LIMITS`, feature sets), entitlements,
`/subscriptions/plans` + `/billing/plans` (now four tiers), checkout and
change-plan through the existing Stripe path, webhook plan handling
(plan id from checkout metadata), analytics/finance MRR
($5/$10/$20/$50), Gody pricing answer, pricing page (trial + four
tiers), subscription manager, and owner subscriptions page.

Stripe: real live Prices created Dec 19, 2026 with the installed
restricted key on the existing Magic of AI product —
Pro `price_1UoLvxRFDQPkDtbRKkeg10g1` (2000¢/mo),
Studio `price_1UoLvyRFDQPkDtbRTtDb4Ze3` (5000¢/mo).
Installed as `STRIPE_PRICE_PRO` / `STRIPE_PRICE_STUDIO` in Vercel
(magic-of-ai-api, production/preview/development) and local `.env`.
No charge or test purchase was made.

## Verification

- Targeted smoke tests pass: plans (four tiers, prices, 7-day trial),
  billing plans, Pro/Studio stub checkout + webhook activation +
  entitlements/caps, cloud-only routing (Ollama not configured/routed,
  assistant fast providers cloud only), subscriptions full flow, owner
  free forever (Studio checkout refused), register trial exactly
  7 days, tier registry/caps, change/cancel/reactivate.
- Stripe price-id mapping for pro/studio verified (mocked values).
- Web `npx tsc --noEmit` clean.
- Live verification recorded below after deploy.
