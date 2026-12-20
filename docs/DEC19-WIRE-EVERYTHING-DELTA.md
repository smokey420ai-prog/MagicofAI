# Dec 19, 2026 — Wire-everything build

Owner direction: wire everything up, audit everything that needs done in
the app + website and do it all; no paid services for now (free/cloud
only, zero spending). This pass closed the audit list that free/cloud
work could close, and lists honestly what still needs James or paid
services/hardware below. Pricing unchanged ($5/$10/$20/$50, 7-day
trial, 10,000 trial credits, owner free forever). No charges made.

## Done in this build

### Backend security (fail-closed)
- Production fail-closed: unset ENV defaults to prod; demo/header
  identity and Stripe mocks are impossible on Vercel/serverless/prod.
  Stripe mock requires explicit `STRIPE_MOCK_ENABLED=true` AND explicit
  local dev (`core.deps.stripe_mock_enabled()`), now used by
  subscriptions AND marketplace checkout/mock-confirm.
- Placeholder/missing `SECRET_KEY` in prod fails closed (auth 503)
  instead of signing forgeable sessions. Verified `SECRET_KEY` and the
  Stripe env var names are present in the Vercel API project (names
  only checked, values never read).
- Legacy billing routes return 410 Gone (Stripe-only, in-app checkout).
- Public user schema: profile/search/followers return public fields
  only — never email, role, or trial state. Email search is owner-only.
- Gateway and CloudMine surfaces are owner-only, enforced server-side.
- Auth rate limits on register/login/reset endpoints.
- Block enforcement: a block in either direction hides the profile and
  blocks follow (404, no existence leak), via
  `core.social_safety.is_blocked_either`; feed/comments/likes/saves
  already consulted it, follow/profile now do too.

### Backend features
- Social blocks end-to-end (block/unblock, follow rows removed both
  ways, hidden authors in feed).
- Marketplace delivery: entitlement grant on verified webhook,
  asset/library access for buyers only, duplicate digital purchase
  prevented (409), pagination.
- Promo publish_state (draft/approved/published; nothing auto-posts
  without owner approval).
- Crypto agents kill-switch + Decimal money math (paper only, no real
  money or live orders — unchanged).
- Credit refunds: a failed generation refunds its credit exactly once
  (idempotent per spend entry); successful makers still charge once.
- TV/movie template output honestly labeled as template/storyboard.
- Companions CRUD; member notifications (welcome, trial credits,
  social, marketplace); scheduled posts; moderation appeals.

### Frontend
- Settings/profile/discover wired to real API data; messages clearly
  labeled demo until real messaging ships.
- Service-worker cache fix (no stale app shell after deploys).
- Studios honesty labels (template vs real generation).
- Login `next` redirect preserved safely (open-redirect guarded).
- TopBar fixes; orphan nav routes linked or removed.
- Pricing copy: four tiers with monthly credits, tax-exclusive note,
  no-refund disclosure.
- SEO/OG: metadata, Open Graph image, robots/sitemap.

### Also kept (concurrent work, not reverted)
- Six new free providers wired ready-to-drop-in (SiliconFlow, Exa,
  Firecrawl, Deepgram, Cartesia fallback-only, Resend) — KeyForge,
  routing, testers, health; commit 5991f3c. Keys not yet added (see
  needs-James).

### Tests
- `test_backend_security` 8 passed; `test_backend_features` 11 passed;
  key registry 3 passed (zero missing, `STRIPE_MOCK_ENABLED` documented
  in `.env.example` as a non-credential flag); smoke subset 90 passed
  (incl. updated single-charge/refund expectation).
- Web: `tsc --noEmit` clean; production build clean.

## Needs James (free, his steps)
- **Six new free provider signups tomorrow** (order: Deepgram,
  SiliconFlow, Exa, Firecrawl, Cartesia, Resend). Keys go into Vercel
  env by James via secure entry — never pasted in chat. Cartesia free
  plan has no commercial license: fallback only until licensed/paid.
- **Jamendo licensing**: commercial/monetized use needs the licensing
  step (contact licensing@jamendo.com and/or select commercial status,
  add published app link + contact info). Draft/checklist ready,
  nothing sent.
- **Social linking**: link TikTok/YouTube/etc. accounts before Promo
  can actually post; until then it produces ready-to-upload packages
  and nothing auto-posts.
- **Credential hygiene**: revoke chat-shared Gmail app passwords;
  rotate Brevo/AI Horde/Gemini again eventually (replacements were
  pasted in chat Dec 19); delete old keys in provider dashboards.
- **Owner-session tests**: flows only the owner account can prove
  (owner page controls, withdrawal passkey approval, KeyForge health
  run) need James signed in as owner to verify end-to-end.
- **Real-charge proof**: checkout sessions are verified unpaid only;
  the first real subscription/credit purchase is the proof live
  charging works. No test charge was made.
- **Custom domain**: still on the Vercel subdomain; buying/connecting
  a domain is James's call (purchase needs his explicit approval).
- **Action-clip #15**: still owed from the earlier action-clip list.

## Needs paid services / hardware (not built; "no hardware, all cloud")
- Cloud GPU fleet; CloudMine hardware/pool; private-network tunnels.
- Persistent video rendering / 15-minute episodes; 3D rigging;
  duplex (real-time two-way) voice.
- Paid provider tiers when free limits bite: Hugging Face inference
  credits, OpenAI, fal, and similar.
- Vercel free limits: 60s function cap, cold starts, 100
  deployments/day; brain scheduler runs on the daily free cron, not
  every 2 hours. Upgrading is a paid decision for James.
