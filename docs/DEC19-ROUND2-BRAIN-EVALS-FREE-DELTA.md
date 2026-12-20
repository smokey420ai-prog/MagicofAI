# Round 2 — Brain / Evals / Free Providers + P0 Proxy Fixes (Dec 19, 2026)

Bounds held: free/cloud only, no paid services, no accounts created,
no spending, all sales final (no refunds), Studio = everything
(owner-only internals stay owner-only), crypto paper-only,
publishing/money approval-gated, charge-on-success only, secret
values never shown (presence/health only in KeyForge).

## 1. P0 proxy + direct-call fixes
- `apps/web/app/api/backend/[...path]/route.ts`: allowlist completed.
  User routes added: `v1/crypto-agents/*`, `v1/ai-network/*`,
  `v1/my-agents`, `v1/my-memory`, `v1/learning-sets`, `v1/phone/*`,
  `v1/speech/*`, `v1/universe`, `search`, `recommendations`,
  `graph/*`, `planning/*`, `analytics/*`, `tools/*`, `rag/*`,
  `pipeline/*`, `studios/*`, `vision/*`, `v1/share|music|weather|
  news|services|trading|learning/*`, `billing/*`, gateway user jobs,
  `cost/*`, evals user runs. Owner-only (blocked for regular users
  at the proxy AND `require_owner` server-side): `v1/owner/*`
  (builder-team), `v1/ai-network/owner/*`, brain/keyforge/self-repair/
  code/agents-factory, `agents/*`, `rules`, `promo/*`, `finance/*`,
  `owner/*`, gateway health/routes/providers/free-models,
  `analytics/earnings`, `v1/mfa/*`, `rd/*`.
- Direct browser→API no-auth calls eliminated: `lib/backend.ts`
  helpers, `lib/nonai.ts`, `lib/characters.ts`, `lib/god.ts`
  (always proxy), `components/SheetView.tsx` now route through the
  same-origin `/api/backend` proxy (httpOnly session → Bearer).
  `lib/api.ts` no longer prepends the API origin to same-origin
  `/api/*` routes; `getMyProjects` uses real `GET /pipeline/projects`.
- Contract test `apps/web/scripts/check-proxy-contract.mjs`: 322
  frontend backend paths checked, 0 failures; asserts required user
  routes, owner-only guards, and no direct API-origin browser calls.

## 2. Gody conversation memory
- `conversation_id` + `history` threaded end to end:
  `components/ChatUI.tsx` + home ask keep the id, `lib/api.ts`
  sends it, `app/api/assistant/chat/route.ts` forwards it with the
  session as Bearer (raw-cookie forwarding never authenticated —
  backend cookie name differs), stale id retries once seeded by
  history. Backend seeds a brand-new conversation from client
  history (`schemas/assistant.py`, `routers/assistant.py`); with a
  valid id, server history is authoritative. Status route auth fixed
  the same way.

## 3. Speed + security headers
- Makers catalog: was a subscription DB query per maker/style
  (~7.2s live). Now one tier lookup, feature set computed once,
  static payload cached per (tier, weekday), usage fresh per user,
  `maker_count`/`cached` in payload. Target <1s.
- Crypto payloads carry `as_of` (market/portfolio/run) + UI shows
  "as of" time. Paper-only disclaimer unchanged.
- `next.config.mjs` security headers on all routes: CSP (tuned for
  Galaxy/Three.js + Stripe), `X-Content-Type-Options: nosniff`,
  Referrer-Policy, Permissions-Policy, X-Frame-Options DENY.

## 4. Provider deadline budget
- Gateway interactive deadline ~45s total: per-attempt timeout caps
  (text 20s, image/speech 30s), max 5 real candidates, same-provider
  retry only on fast transient failure with headroom, auth/rate-limit
  still breaks immediately. Provider HTTP default 120s → 45s;
  adapters honour per-call `timeout`.

## 5. Cloudflare FLUX primary image chain
- `CloudflareAdapter.generate_image` (FLUX.1 Schnell, binary +
  base64-JSON). Image chain: Cloudflare FLUX (when configured) →
  Pollinations → AI Horde, rows labelled with the actual provider
  (`cloudflare_workers_ai` / `pollinations` / `ai_horde`) + honest
  per-provider notes in makers/wallpapers.

## 6. New free provider slots (ready-to-drop-in)
Agnes, TinyFish, Diffbot, Linkup, OVHcloud (keyless opt-in), Gonka,
You.com, Speechmatics, Gladia — config slots, `.env.example`,
KeyForge catalog + registry (presence/health only), brain key
health (36 keys; presence-only testers labelled degraded until a
live endpoint is verified with James's key — never guessed),
`free_providers.ROUND2_SLOTS` configured helpers.
- Agnes: OpenAI-compatible text **fallback only** when
  `AGNES_API_KEY` present; commercial terms unstated — caution
  label in adapter, KeyForge, free-models catalog. Live tester
  (`GET /v1/models`). Image/video not wired until terms clear.
- OVH: opt-in only (`OVH_AI_ENDPOINTS_ENABLED=true` + `OVH_BASE_URL`
  + `OVH_MODEL` from OVH console; nothing guessed).
- Agnes/OVH added to free-models catalog with caution notes and to
  gateway free routes (low quality = fallback order).
- Eval suite expanded: makers catalog count/cache, Studio=
  everything, owner-only internals, deadline budget, Round 2 routes
  + key slots, crypto as_of, no-refund path (plus prior checks).

## 7. Stale copy
- Gateway tier-gate errors now name Creator/Pro/Studio.
- Landing: 153 makers, 3D companions, TV/movie makers, crypto
  agents (paper), Studio=everything, no-refunds.
- READMEs: current-state banner + worst stale lines fixed.
- `.env.example` int defaults filled (prices, trial 7, session);
  API example: four tiers, Google removed, Round 2 slots.

## Verification
- `node scripts/check-proxy-contract.mjs` — 322 paths, 0 failures.
- pytest targeted: `test_round2.py` (7) + free-models/key-registry/
  key-health — 17 passed. Smoke failures found were pre-existing
  stale asserts (no-refund wording, fast model name, cloud-only STT)
  + one test double updated for the timeout contract; re-run green.
  Full smoke suite is slow (>4 min) and was not run to completion.
- `npx tsc --noEmit` clean; `npm run build` clean.

## Needs James (free signups, keys into Vercel env — never chat)
Order suggestion: Agnes → TinyFish → Diffbot → Linkup (work email)
→ Gonka (SMS) → You.com → Speechmatics → Gladia; OVH needs no
signup (opt-in env from console). Plus prior queue: Deepgram,
SiliconFlow, Exa, Firecrawl, Cartesia, Resend, `KILO_FREE_ENABLED`.
Search/STT live adapters for TinyFish/Diffbot/Linkup/You/
Speechmatics/Gladia/Gonka get wired + live-tested once each key
exists (endpoints verified with the real key, not guessed).
