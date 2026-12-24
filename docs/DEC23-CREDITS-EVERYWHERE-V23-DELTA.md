# v23 Credits Everywhere + Credit Pack Store on Every World — Dec 23, 2026

James direction (10:08 PM EST): "Keep working and building on to the
app and wabsit make sure everything's cost credits and there are
credits pack stores on every world so users can buy credits on
every world."

Status: built + verified locally. Live at build time: v22 Truth
Scrub (SW `v22-2026-12-23-truth-scrub`, counts exact 200,153).
v23 marker `v23-2026-12-23-credits-everywhere` applied locally only
after v22 live proof. Push/deploy needs James's approval; nothing
below is claimed live until deployed + verified.

## Credit Pack Store on every world

One shared `CreditPackStore` component:

- Planet-detail template → all 200,153 base planets (app/tool,
  movie, game, TV) + James-published additions, return-to
  `/planets/<id>`.
- Flagships: Magic Pot World, Team Magic Avenge, Magic Royale AI,
  Starwire Prime, Oracle Lantern, Starquest Nexus (incl. Three
  Stars section), Scene Worlds (incl. Three Stars).
- Home galaxy, My Realm, Heartlight Haven, Orbit Life, World
  Maker, Movie-Scene Planets, TV-Show Worlds, Ship AI (spaceship),
  Multiverse Map, Creator Studios.
- Shows balance, tier, planet allowance remaining/reset (owner:
  unlimited/free, checkout disabled; locked: renew-subscription-first,
  packs disabled; signed-out: sign-in + pack preview).
- Exact ten packs: 500/$3, 1,000/$5, 3,000/$10, 5,000/$15,
  10,000/$25, 25,000/$50, 50,000/$90, 75,000/$125, 100,000/$160,
  200,000/$300. Prices exclude tax (Stripe calculates at checkout);
  all sales final / no refunds; packs refill credits only, never
  planet allowance; grant only after verified Stripe webhook.
- Existing Stripe pack checkout/prices/webhook reused — no new
  prices/products, no test charge. `return_to` validated server-side
  (internal path only, no open redirect) so checkout returns to the
  exact world (`?credits=bought|canceled` banner). Duplicate clicks
  disabled client-side + per-pack/world idempotency key forwarded as
  Stripe `Idempotency-Key` (scoped per user server-side).
- Collapsible, lazy status fetch on first open, 44px targets,
  aria-expanded/labels, keyboard/screen-reader friendly, no autoplay.
- Insufficient-credit UX: `openCreditStoreForShortfall(label, cost)`
  event opens the current world's store with cost/balance/shortfall,
  Buy Credits + upgrade-tier + cancel paths. Server 402 detail also
  names cost, balance and the pack path. No silent charges.

## Everything costs credits — audit

Registry: `apps/web/lib/creditPolicy.ts` CREDIT_ACTION_REGISTRY
mirrors `apps/api/core/credits.py` CREDIT_COSTS +
CREDIT_ACTION_SURFACES (test-asserted parity; every server cost has
a surface). Costs shown before action, tier-discounted (Starter
100%, Creator 90%, Pro 75%, Studio 50%, Universe/trial 25%,
Multiverse 15%, minimum 1), charged only on real success/handoff,
ledger-backed, idempotent where keyed, locked 403 / insufficient
402 uncharged, owner always 0. `GET /v1/credits` now also returns
`action_registry` (base + your cost + surface), `free_exceptions`,
and `pack_store_note`.

Already gated before v23 (verified in code): planet enter/travel/
Surprise Jump, directory open/launch/download, internet + media
search, image generation, makers (text/image/music/video/audiobook/
comic/code/app/TV/movie/game), character/companion/avatar creation,
agent/assistant create+run, hologram redesign, robot create, ship
buy/build/travel, home-galaxy planet create/contribute/customize/
AI-draft, quest/mini-game create+play, citizen brain chat, boss/
party, marketplace list + one-of-one buy, Starwire report publish,
creation proposals, workflow plans, launch kits, Wonder/creator
tools, voice, research, crypto agent runs, gateway jobs (real
provider success only), wallpaper, learning via makers/gateway.

Newly gated in v23 (were ungated leaks):

| Action | Cost (base) | Where |
|---|---|---|
| Create a world | `world` 10 | `routers/worlds.py` (cost existed, never charged) |
| Ingest learning document | `learning` 2 | `routers/learning.py` |
| Create a lesson | `learning` 2 | `routers/learning.py` |
| Add to personal memory (RAG ingest) | `memory_ingest` 1 (new) | `routers/rag.py`; duplicate re-ingest not charged |
| Memory search | `search` 1 | `routers/rag.py`; empty search not charged |
| Create a plan | `workflow_plan` 2 | `routers/planning.py` |
| Publish a feed post | `publish_creation` 1 | `routers/feed.py` |
| Schedule a post | `publish_creation` 1 once | `routers/feed.py`; later publish not re-charged |

All precheck → success → spend; owner 0; locked/insufficient
blocked uncharged. Stale copy fixed: tiers policy no longer says
"talk with their cast for free" after allowance; my-galaxy metadata
count corrected to 200,153 base.

## Only free exceptions (labelled in store + API)

Sign-in/register/reset; pricing/FAQ/legal viewing; own
balance/account/library viewing; checkout itself; support;
report/block/safety; export/delete own data; map/search/planet
previews before entering; ambient citizen life; presence,
proximity/party/guild chat, emotes, likes, comments (social safety
layer); favoriting, revisits, own home-galaxy visits.

## Honest remaining ungated / not-charged (next queue)

- Own-data CRUD edits/deletes (stories sub-entities — story/
  character/location/episode/scene creation inside World Maker,
  canon entities/relations, plan/task updates, lesson progress,
  settings/preferences, sync/favorites/history): treated as
  account/library management today; story sub-entity creation is
  the clearest next charge candidate.
- Business/services/nexus/trading/rules CRUD (catalog, orders,
  paper-trading watchlists/orders, automation rules): cash orders
  settle via Stripe/marketplace rules; paper/CRUD actions not yet
  credit-gated — needs a pricing decision per surface.
- Simulated studio jobs: never charged by integrity rule (only real
  generation may spend); real studio generation paths charge via
  makers/gateway/voice. Charging for labelled simulations would be
  dishonest — left as-is, labelled.
- Gody local deterministic info/support answers: real gateway
  answers charge `gateway_job`; canned local answers (plans, help)
  are not charged — support/info exception in practice.
- Client-side-only local tools (CPU Studio render/edit on-device,
  some local makers): several charge via local credit ids; a full
  client-action sweep with server receipts remains queued.
- Insufficient-credit event helper is wired into the store; not yet
  every action caller dispatches it (server 402 copy already names
  cost/balance/pack path everywhere credits.precheck is used).

## Verification

- `tests/test_dec23_credits_everywhere_v23.py`: 11 passed —
  exact packs, registry parity, free-exception scope, store wiring
  coverage (planet template + 17 world surfaces), newly-charged
  sites, return-path safety (open-redirect rejects), owner 0 +
  owner checkout refused, locked spend/buy 403 uncharged,
  insufficient 402 + idempotent replay, pack grant idempotent +
  allowance unchanged, status registry/copy/tier math.
- Affected suites: `test_backend_features.py` + `test_depth_live.py`
  20 passed; `test_credit_economy.py` +
  `test_dec23_planet_allowance_approval_policy.py` passed in the
  combined run (56 passed + 1 copy-assertion fixed, then green).
- Web `npm run typecheck` passed; `npm run build` passed
  (154 static pages, shared first-load 87.7 kB, planet detail
  6.4 kB / 174 kB first load). Trademark + secret greps clean on
  new files.
- Live spot-checks (v22 serving): counts exact 200,153, pricing /
  refunds / planet detail 200, API docs + openapi 404, owner
  revenue 401 signed-out, billing plans six tiers.

## Approval needed

"Approve GitHub push and deploy v23" — exact file set in the
handoff report. After approval: push only those files, verify
Vercel web/API READY, `/update` + SW v23, counts exact 200,153,
store renders on sample planet + flagship + home galaxy (signed-in
eyeball by James), pricing/legal correct, docs 404, Sovereign
denials intact. No live checkout creation / test charge.
