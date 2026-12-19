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

## 3. Adding keys/providers stays open-ended; brain keeps learning

Owner direction: "make it where we can still add keys and providers until
my AI learns off the models and can do its own stuff on its own."

- KeyForge remains the owner-only add-key path: catalog, encrypted vault
  secret storage, live tester (available only after a real successful
  call), enable/rotate/revoke, internal keys, audit log. Cloud-network
  changes do not lock the provider list.
- New generic **custom provider slot**: any OpenAI-compatible cloud API
  can be added with `CUSTOM_PROVIDER_BASE_URL` +
  `CUSTOM_PROVIDER_API_KEY` + `CUSTOM_PROVIDER_MODEL` (env or KeyForge
  catalog entry `custom` with a live `/models` tester) — no code change,
  no device. The gateway then routes text jobs to it like any other
  connected model; it is never presented as free (pricing is that
  provider's own).
- Brain learning verified intact after these changes: learn passes
  distill original-wording skills/knowledge from connected providers
  into the memory banks (knowledge/skills/experience banks +
  learned_capabilities + learning_events), accumulate rather than
  overwrite, retrieve with citations, and keep working if a provider
  expires. Original code only — never copied proprietary code/weights.
- Autonomy: brain cycles (2-hour self-update / 24-hour app-upgrade due
  intervals, daily Vercel Cron tick on the free plan) and builder agents
  remain intact within the standing hard bounds — pre-approved passing
  upgrades to Mar 7, 2027; no spending, no credential access, no
  auth/billing/security/financial changes, no data deletion, nothing
  published publicly without explicit approval. Targeted learning,
  KeyForge, and cycle tests pass (one stale cycle-copy assertion from
  the earlier cron change was updated to the current honest limit).

## 4. No-refunds policy — whole app

Owner direction: "Make it no refund policy for the whole app not just
the [subscriptions] for anything they pay for in the app there's a no
refund policy."

- Policy: **all sales are final** for everything paid in the app and
  website — subscriptions on all tiers ($5/$10/$20/$50), marketplace
  purchases, credits/packs, themes, and any other one-time or recurring
  payment. No refund-request flow exists anywhere.
- Text: new `/legal/refunds` No-Refunds Policy page (footer-linked),
  Terms of Service billing section rewritten, pricing page disclosure,
  subscription checkout disclosure ("All sales are final: no refunds.
  Cancel anytime to stop future billing."), marketplace disclosure.
  The 7-day free trial (no card, no charge) is the try-before-you-pay
  path; cancelling stops future billing with access to period end.
- Backend: `POST /finance/refunds` now refuses 403 with the policy;
  `finance_agent.request_refund` raises; the Financial Core no longer
  prepares/queues refund requests. Historical refund records remain
  readable owner-side for accounting. No automatic refunds are built;
  any owner-initiated exception is manual in the Stripe Dashboard only.
- Honest legal note: the policy states no voluntary refunds. Payment
  networks and law can still force chargebacks/refunds in some cases
  (fraud, duplicate/unauthorized charges, legal requirements), so the
  user-facing wording is firm but accurate and preserves those rights
  rather than promising something absolute Stripe/law would override.

## 8. Credits, Buy Credits, in-app purchases, withdrawal passkey (Dec 19, 2026)

- **Monthly free credits**: Starter 500 · Creator 1,500 · Pro 4,000 ·
  Studio 10,000 per month while subscribed. **7-day free trial:
  10,000 credits** — same amount as the $50 Studio tier, for the 7
  days. Owner: unlimited, free forever.
- Real ledger (`credit_ledger`, migration 0018): balance = sum of
  rows; grants idempotent per user/period (trial once, subscription
  monthly, ensured lazily); spends recorded (image maker 5, text
  maker 1, gateway job 1) integrated with existing daily caps;
  insufficient balance = honest 402 naming balance/cost/Buy Credits.
- **Buy Credits menu item** (Account section) -> `/credits`: balance,
  allowance, history, packs **1,000/$5, 3,000/$10, 10,000/$25** with
  real Stripe one-time Prices created Dec 19, 2026
  (price_1UoM6BRFDQPkDtbRttbCkOY0, price_1UoM6BRFDQPkDtbR0bhglEh0,
  price_1UoM6CRFDQPkDtbR9ZHQO5hp; env STRIPE_PRICE_CREDITS_* in
  Vercel + local .env). Credits granted ONLY on verified
  checkout.session.completed webhook (metadata kind=credit_pack,
  idempotent per session). No-refund disclosure before purchase.
  Owner never needs to buy (checkout refused, unlimited).
- **Purchase everything in-app**: subscriptions, credit packs, and
  marketplace items all check out inside the app/website; users never
  go to a Stripe dashboard/site manually — Stripe is only the
  invisible processor behind in-app checkout. Marketplace checkout
  converted from mock to real Stripe Checkout (price_data) launched
  from the app; order completes only on verified webhook, which
  writes the owner earnings ledger row. All revenue settles to the
  owner earnings pile: Stripe business account (daily settlement),
  business debit card spends from it, owner Withdrawals page with
  per-withdrawal approval. No PayPal anywhere. No-refund policy
  disclosed at each purchase surface.
- **Withdrawal passkey**: approving a withdrawal requires owner
  session + explicit approve click + passkey. Only a salted scrypt
  hash is stored (env WITHDRAWAL_PASSKEY_HASH, format
  scrypt$salt$hash; installed by main agent from the PIN James chose
  — PIN never stored/logged/returned, not in this doc). Constant-time
  compare, every attempt audit-logged, 5 failures/15 min locks
  approval 15 min, fail-closed when hash unset (approval blocked, no
  money moves). Both approve paths gated (brain withdrawals approve +
  owner PATCH approved/processing/completed); passkey field on owner
  Withdrawals page.
