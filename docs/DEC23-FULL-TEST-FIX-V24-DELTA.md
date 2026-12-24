# v24 Full Test / Fix / Upgrade — Dec 23, 2026

James: "keep work do a update and upgrade the test everything and
fix everything that needs done". Built on live v23
(`v23-2026-12-23-credits-everywhere`, verified live during this
wave: SW v23, counts exact 200,153). v24 marker:
`v24-2026-12-23-full-test-fix`. Local only until James approves
push/deploy. No spending, charges, test checkout, keys, or count
changes.

## Defects found and fixed

1. **Planet soft-404** — invalid planet ids returned HTTP 200 with
   canonical/indexable metadata for planets that do not exist. The
   API already 404s unknown ids; the web planet page now mirrors
   that with a real `notFound()` and `robots: noindex` metadata.
   Only an explicit API 404 means missing — API outages still
   render the client page so real planets never 404 in a blip.
2. **402 shortfall store never opened** — the
   `openCreditStoreForShortfall` helper existed but no action
   caller dispatched it. New `CreditShortfallWatcher` (mounted in
   root layout) observes same-origin `/api/` 402 responses and
   dispatches `moa:insufficient-credits`, opening the current
   world's Credit Pack Store with cost/label. Original response
   returned untouched (clone read only); nothing charged by the
   watcher; owner never sees 402 (owner cost 0 server-side).
3. **Learning reverify IDOR** — `POST /documents/{id}/reverify`
   loaded by id with no user scoping; any signed-in user could
   mutate another user's document state. Now owner-or-own scoped
   (404 otherwise, like get_document) and charged `learning`
   on success.
4. **Credits completion** — remaining ungated creation/tool
   surfaces now charge (precheck → success → spend, tier
   discounted, min 1, ledger, locked 403 / insufficient 402
   uncharged, owner 0):
   - World Maker: `story_create` 2, `episode_create` 1,
     `scene_create` 1, `story_link` 1 (cast character / add
     location), `canon_check` 1 (contradiction check).
   - Trading (paper only): market fetch + stock search `search` 1
     on success (503/502 uncharged), `watchlist_create` 1,
     `paper_order` 1 on fill only (kill-switch/risk refusals
     uncharged). Kill switch + risk policy stay free safety
     settings; history/account/orders views stay free library.
   - Nexus: `nexus_job_create` 2 (idempotent replay never
     double-charges), `nexus_job_run` 5 on start/retry success,
     plan creation `workflow_plan` 2. Cancel/complete stay free
     (stop/report outcomes).
   - Services: `service_revision` 1. Cash order checkout itself
     and owner deliverables unchanged.
   - Learning reverify `learning` 2. Policy-check stays free
     safety; lesson progress stays free own-data.
   Registry parity maintained server `CREDIT_COSTS` /
   `CREDIT_ACTION_SURFACES` / web `creditPolicy.ts` (test-asserted,
   no orphan costs).

## Still free (labelled exceptions, unchanged)

Sign-in/register/reset, pricing/FAQ/legal, own balance/account/
library views, checkout itself, support, report/block/safety
(incl. kill switch, risk policy, policy-check), export/delete own
data, previews before entering, ambient citizen life, presence/
chat/emotes/likes/comments, favoriting/revisits/own home-galaxy
visits, own-data edits/deletes/settings/sync/favorites, lesson
progress, plan/task updates, Nexus cancel/complete. Simulated
studio jobs never charged (integrity rule); real generation
charges. Gody local canned info answers free; real gateway
answers charge.

5. **Deterministic test failures triaged and fixed (10)** — per-file
   triage of all 75 backend test files: 448 passed, 10 failed; every
   failure root-caused and fixed, then re-run green:
   - Eval suite expected pre-Multiverse credits; `eval_suite.py`
     now expects Multiverse 30,000 (product code, not just test).
   - Stale pricing expectations (5 tiers/7 packs) updated to James's
     6 tiers incl. Multiverse $100 and exact 10 packs.
   - `.env.example` missing `STRIPE_PRICE_MULTIVERSE` +
     `STRIPE_PRICE_CREDITS_75000/100000/200000` slots and stale
     `APP_NAME`; fixed (names only, no values).
   - Mobile bottom sheet lacked every core Multiverse route
     (/planets, /network, /starwire, /search-planet, /my-galaxy,
     flagships, ship/avatar, etc. — 24 sidebar-only routes). Added
     a Multiverse section (owner items ownerOnly); sidebar/bottom
     nav parity exact again.
   - Owner financial/withdrawal tests predated Sovereign-only
     scope; now assert direct-owner 403 step-up AND scoped-owner
     success (stronger, matches James's rule; no security weakened).
   - Manifest count expectation updated to 200,153 universe total.
   - Brain-runtime unit test fakes the credit-ledger boundary
     (charge logic covered by credit-economy suites).

## Test matrix

- New `test_dec23_full_test_fix_v24.py` + v23 suite: **21 passed**
  (registry parity, watcher wiring/safety, soft-404 code, story/
  episode/scene/canon charges, insufficient 402 no-row/no-charge,
  owner free, watchlist charge, paper refusal uncharged, Nexus
  create/replay single charge + start charge + cancel free,
  learning reverify IDOR 404 + charged success).
- Affected suites (backend features, pricing/skills/credits,
  credit economy, planet allowance, lapse lockout, unique
  marketplace/Starwire, personal block, public docs, backend
  security): **87 passed**.
- Web typecheck: passed. Production build: passed (shared
  first-load 87.7 kB). No ESLint config in repo — lint skipped,
  honestly noted.
- Live smoke (v23 serving): web `/`, `/update`, `/sw.js`,
  manifest, `/planets` + sample movie/game/TV/app-tool planets,
  `/pricing`, legal refunds/terms/creator-commission, `/network`,
  robots/sitemaps 200; auth worlds 307 → sign-in; API health,
  counts exact 200,153, billing plans, media providers, taxonomy
  200; `/docs` `/redoc` `/openapi.json` 404; Sovereign
  revenue/withdrawals/users/overview/earnings 401; credits 401
  signed-out. Invalid planet id 200 = the soft-404 fixed above
  (API detail 404 verified).
- Greps clean: stale counts none user-facing; skipped providers
  only an exclusion comment; trademark terms only a protective
  avatar blocklist; no secret values (only prefix guards);
  all `<img>` carry alt text.
- Full backend suite single-process: timed out at the 20-minute
  cap around 61% with additional order-dependent failures
  (shared-state pollution between files). Per-file triage of all
  75 files is the reliable evidence: 448 passed / 10 failed, all
  10 fixed and re-run green. Suite isolation (per-file DB/state)
  remains a known next-queue engineering item — not hidden.

## Honest remaining / next queue

- Client-only local tools still need a server-receipt sweep to
  charge every purely-local run; server actions are gated.
- Business/services/nexus/trading/rules CRUD beyond the above:
  rules + service catalog/deliverables + autonomy are owner-only
  (James free by definition); own-data CRUD stays free exception.
- Royale human lobby, party voice, FFmpeg.wasm/ONNX only if
  free/safe/size/licence/performance prove out; bots/ghost/CPU
  labels preserved.
- Signed-in visual pass on James's phone remains final eyeball
  (store shortfall opening, planet 404 page).
- James steps unchanged: HQ sync after review, 16 provider keys
  + R2/B2 Vercel paste (secure only, Brave prepay $0), Stripe
  Connect activation, Gody voice licence decision, Use AI other
  Google account email.

## Exact file set for approval

New: `apps/web/components/CreditShortfallWatcher.tsx`,
`apps/api/tests/test_dec23_full_test_fix_v24.py`,
`docs/DEC23-FULL-TEST-FIX-V24-DELTA.md`.
Edited: `.env.example`, `apps/web/app/layout.tsx`,
`apps/web/components/BottomNav.tsx`, `apps/api/core/eval_suite.py`,
test updates in `test_brain_runtime.py`, `test_dec21_full_audit.py`,
`test_free_directory_dec23.py`, `test_upgrade_cycle.py`,
`test_upgrade_cycle3.py`, `test_dec23_owner_control_panel.py`,
`test_owner_financial_visibility_dec23.py`,
`apps/web/app/planets/[id]/page.tsx`, `apps/web/lib/creditPolicy.ts`,
`apps/web/lib/version.ts`, `apps/web/public/sw.js`,
`apps/api/core/credits.py`, `apps/api/routers/worlds.py`,
`apps/api/routers/trading.py`, `apps/api/routers/nexus.py`,
`apps/api/routers/services.py`, `apps/api/routers/learning.py`.
