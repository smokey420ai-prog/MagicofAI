# v39 — Reliability Core + Full Scan of Everything

James Dec 24, 2026 1:54 AM EST "Keep working on the app and
website" + 2:08 AM EST "Do a full scan of everything". Built on
live v38 (commit b7a7089, web/API READY, SW v38, migration 0021
applied, exact 1,000,153 base). **Local verified, NOT deployed,
NOT live.** Deploy approval is James's by version:
"Approve GitHub push and deploy v39".
Rules held: exact 1,000,153 + James-published only; everything
costs credits other than James (0/unlimited/all unlocked);
failed call/action not charged; free/cloud/CPU/keyless; no
spending/keys/test charges/HQ sync; original IP; legal media;
true-4K labels; honest call/co-op/sync labels. Never perfect —
scan below lists pass/fail/fixed/queued with severity.

## Phone / signaling / calls (reliability)

- **Append-only signaling**: new `starphone_signals` table,
  unique+index `(call_id, seq)`; seq assigned under call-row
  `SELECT … FOR UPDATE` on Postgres, unique-retry on sqlite;
  offers/answers/candidates can never clobber each other.
  `GET /calls/{id}/signals?since=N` ordered + `next_since`,
  participants only, addressed signals only to recipient/sender.
  Legacy signal mirror kept capped for compat.
- **Validation**: kinds offer/answer/ice/ice-restart/
  ice-restart-request/join/leave/bye/connected/failed; 20KB
  payload cap (413), 2,000 signals/call flood cap (429);
  status machine ringing→accepted/declined/missed/ended/failed,
  accepted→connected/ended/failed, connected→ended/failed,
  terminal immutable except idempotent repeat; participants
  only. `failed`/`bye` signals drive status + reversal.
- **Charge finalize-on-connect**: accept is FREE;
  `POST /calls/{id}/connected` (either/both sides, idempotent)
  charges caller 1 / group host 2 once, sets `connected_at`,
  `expires_at = +10min`, returns `expires_at`/`remaining_seconds`.
  Fail/end before connect uncharged; failure ≤30s after connect
  auto-reverses once (ledger reversal via
  `reverse_spend_idempotent`, explicitly not a refund path for
  completed work; owner 0). Past cap: signal/status 410, call
  ended `end_reason=time_cap`. Client countdown + auto-end,
  copy everywhere "only when voice actually connects".
- **Client RTC** (`lib/starphoneRtc.ts`): `SignalSequencer`
  seq dedupe/ordering/`skipTo`; per-peer `CandidateBuffer`
  (ICE before remoteDescription queued, ordered flush);
  since-polling 1.5s + backoff cap 20s; ICE restart max 3
  (1s/2s/4s, disconnected 4s grace, watchdog), polite/impolite
  glare rollback, "Reconnecting… attempt X of 3" UI; final
  failure posts `/failed` with honest uncharged/auto-reverse
  copy. Group: dead peer drops, call continues.
- **Group mesh cap 4**: `peersRef` Map, per-peer audio, roster
  chips `n/4`; creation `members[]` friend-only, over-cap 409;
  `POST /join` (invited/party/friend), full mesh 409, server
  appends broadcast `join` signal — existing members offer to
  newcomer, host does not offer to first callee; join UI
  "Join group call (max 4, you pay nothing)"; `POST /leave`
  appends `leave`, host/1:1 leave ends call (no host transfer
  yet — queued low).
- **Local QR**: vendored MIT byte-mode encoder
  (`lib/qrCode.ts`, EC-M, versions 1–10, ≤213 UTF-8 bytes,
  Nayuki algorithm-design attribution), dynamic `import()` only
  on "Show QR code" tap (separate chunk, verified sole
  reference), SVG render, copy link/code retained, over-capacity
  falls back honestly. No third-party QR service. Verified by
  decode-back (format BCH, unmask, deinterleave, RS syndrome 0,
  payload round-trip incl. unicode + 213-byte v10); real phone
  scan still the remaining proof.
- **Fake-media harness** `scripts/starphone-fake-media-harness.mjs`:
  16 automated checks pass (sequencer/buffer/QR/backoff/cap/
  countdown); `--serve` page mirrors v39 signaling contract for
  2–3 real browsers with fake-mic flags. **Not two-browser
  proven from the VM**; STUN-only, **no TURN guarantee**,
  voice-note transcript fallback labelled.

## Friends / entry gate / map / flight

- **Friend-code lookup**: user scan deleted; indexed
  `starphone_friend_codes` table (migration 0022 backfills same
  id-derived algorithm), exact + prefix-range query, min 4 hex
  chars, per-user token bucket 20 burst / 20-per-min → 429 on
  search/code lookup. Queued medium: limiter in-process per
  serverless instance; codes for post-migration users created
  lazily on first Starphone open.
- **Entry gate**: `canonical_planet_id` — aliases/casing/
  leading zeros 422; out-of-range incl. one-past-end
  (`app-tool-250154`, `movie/game/tv-250001`) 404; ranges
  app-tool 1..250153, movie/game/tv 1..250000; published
  `james-` allowed. **Favorite ≠ unlock, preview ≠ landed**:
  teleport requires landed/explored ledger only (favorite/
  preview/history → 403 `flight_required`, uncharged); map
  returns separate `landed`/`previewed`/`favorites`.
- **Surprise/fast-travel/voice reconciliation**:
  `POST /map/surprise`, `/map/fast-travel`, `/map/fasttravel`
  route through the same gate — new planet → 200
  flight-required + free preview route, 0 charged; landed →
  1-credit teleport. Flight/invite/party planet ids
  canonical-validated.
- **Stable teleport idempotency**: receipts stored
  (`starphone_teleport_receipts`); same key replays original
  receipt, no double charge (incl. owner 0); different key
  charges again. Revisits never recount allowance.

## Party co-op anti-cheat

- `PartySession.version` increments every mutation;
  `GET /party/{code}?since_version=N` → `{unchanged, version}`
  or full state. Row lock on Postgres; objective progress
  monotonic + goal-clamped; reward claim-once per
  member+objective via unique `party_reward_claims` (legacy
  AppEvent claims honored); vitals clamped health/mana 0..100,
  non-numeric 422. Party state still polled, not real-time
  synchronized boards; objective increments client-attested
  (monotonic/clamped/claim-once server-side, not gameplay
  proof) — queued.
- Migration `0022_v39_reliability_core` (down_revision 0021):
  4 tables (`starphone_signals`, `starphone_friend_codes`,
  `party_reward_claims`, `starphone_teleport_receipts`) +
  indexes/uniques, call columns
  members/connected_at/expires_at/end_reason/credits_reversed,
  party version, friend-code + call-member backfill. Sqlite
  upgrade/downgrade/backfill round-trip tested; production
  apply happens through normal deploy path only.

## Performance / scenes / citizen talk

- **Lazy-split** (production build First Load JS):
  `/planets/[id]` 312→**168 kB**, `/starquest` 315→**115 kB**,
  `/studios` **109 kB**, `/my-realm` **119 kB**,
  `/starphone` 132 kB, shared 87.7→88.5 kB. Planet header/
  core-first/store/hero stay first-load; 8 detail panels + 6
  PlusPanel panels dynamic `ssr:false` with `role="status"`
  placeholders. Lazy chunks download after mount (not
  IntersectionObserver-gated) — first paint/hydration improved,
  total bytes similar. Queued: IO-gating, citizen sprite
  overlap roster fallback on narrow screens.
- **Starquest panels mounted** (v38 queue closed):
  InsideStories/PlayableMiniGames/HdPlanet/PlanetCoop +
  walkable scene via `StarquestSectionsClient`, planet
  `starquest-nexus`.
- **Studios + My Realm scenes mounted**:
  `flagshipScene("studios"/"my-realm")` defined since v31,
  now mounted via lazy `WalkableSceneMount`.
- **In-scene citizen talk/quest** (`AvatarMovementStage`):
  citizens are ≥44px buttons with ❗/⏳/✅ badges + aria-labels;
  tap walks avatar over, dialogue with spoken opener,
  🎙️ speech-to-speech reply (browser STT→deterministic citizen
  response→TTS, captions always), typed reply, preview free.
  Accept mini-quest **1 credit shown first, owner 0** via
  existing allowlisted `chargeLocalTool("avatar-talk")` receipt
  (failure uncharged; distinct ledger id needs backend
  allowlist entry — queued low). Objective collect + report-back
  claim-once, clue-echo reward, per-scene localStorage labelled
  on-device, no server quest row claimed. Works in every scene
  mount.

## Full scan of everything — matrix

Static scan `scripts/full-scan-v39.mjs` (re-runnable, `--strict`
exits 1 on fail) + `test_dec24_v39_full_scan.py` (10 source-lock
tests) + live v38 read-only checks (counts API exact
1,000,153 split/cartoon 80k/horror 26k/skills 80/inside
200,614/launch 49,539; /update serves v38). Snapshot
mid-integration was 38 pass / 1 fail / 9 queued; the 1 fail
(stale `50,153` comment) fixed in v39, scan `--strict` now
green. Queued = static evidence cannot prove live/signed-in/
device behaviour. **Not perfect.**

| area | scanned | result | queued (severity) |
|---|---|---|---|
| Routes + internal hrefs | 164 pages + 12 API routes, 962 hrefs, 172 targets | 0 missing | signed-in reachability (low) |
| Counts / stale copy | 436 user-facing files | exact strings present; stale 50,153-as-total fixed (18 edits + home/directory/tools/quest-layer) | computed catalog label contexts clarified; re-grep at deploy |
| PWA manifest/SW/update | manifest+icons+7 shortcuts resolve; SW v39 matches version.ts; /update exists | pass | phone install/offline proof (low) |
| Public docs + gates | docs/redoc/openapi conditional-None in main.py; middleware + layout gates | pass static | live 404/denial re-verify at deploy (medium) |
| Credit registry parity | 80 actions web vs server | sets identical, 0 cost diffs, party_host=2 | receipt sweep for remaining local tools (medium) |
| Tiers/packs | 6 tiers 500..10000¢, credits/allowance agree, 10 packs identical | pass | live Stripe proof = first real charge only (medium, no test charge) |
| Theater | legal 13, true-4K 1 Sintel, Originals 8/10 playable, networks 14=12 launch+2 inside, party base-2 consistent | pass | verified 2160p Original render; rights expansion (medium) |
| Flagship routes | 19/19 exist (Heaven/Hell/Norse/storybook/superhero/Theater/Starwire/Oracle/Starquest/Pot/Avenge/Royale/Starphone/manual/pricing/legal…) | pass | signed-in eyeball (low) |
| Sovereign/secrets | owner routes require_owner ×24 + scoped deps; secrets scan 788 files 0 hits | pass | live denial re-verify at deploy (medium) |
| IP/trademark | 436 UI files, 7 hits all BLOCKED-list/disclaimer, 0 user-facing; Odin/Thor/DC/Fortnite 0 | pass | legal judgement (low) |
| Accessibility heuristic | 29 imgs 0 missing alt; 589 aria-labels; reduced-motion 86 hits | pass heuristic | 85/1,048 buttons possibly nameless — human/AT pass (medium); PlanetCoopPanel aria-labels thin (low) |
| DB migrations | 22 files, single head 0022, chain intact | pass | live apply at deploy (medium) |
| Planets/stories/games/HD | v37/v38 audits stand (12ch, twists, inside arcs, 4 playable/planet, HD layers); panels lazy-mounted planet+flagships+Starquest | pass sampled | bespoke engines, sync/anti-cheat E2E (medium) |
| Studios/skills/keyless AI | v35 lanes/manual v7 reliability chapter; Google-last unchanged | pass static | provider live health at deploy (low) |
| Avatar/ship/home/My Realm/robots/hologram | scenes mounted Studios/My Realm/Starquest; home 15/3/2 unchanged | pass static | signed-in eyeball; robot/hologram depth (low) |
| Marketplace/90-10/one-of-one | terms/ledger unchanged; parity scan pass | pass static | Stripe Connect not enabled — payables only (medium, James step) |
| Sync/offline/conflicts | existing bridge unchanged; party versioned polling new | partial | story/loot/quest server sync + anti-cheat E2E (medium) |
| Mobile/perf payload | build table above; placeholders aria/min-height | pass | IO-gated lazy, sprite overlap (low) |

Fixed in v39 from scan: stale-copy sweep (features/faq/
sign-in/update/home/directory/tools/V11/AudioSuite/Harmony/
Worlds/StarquestGalaxy/MoviePlanets/Starwire/tiers/
PlanetQuestLayer → 250,153 app/tool = 200,614 inside +
49,539 launch-only truth), Starquest/Studios/My-Realm mounts,
citizen talk/quest, signaling/entry-gate/party reliability,
manual v7 + version/SW v39 markers.
Queued v40+ by severity: **medium** — two/three-browser call +
group mesh proof, free/keyless TURN only if proven no-spend,
Royale human lobby + party voice transport, synchronized
party boards, entry-gate legacy direct-entry audit beyond
Starphone surfaces, distributed rate limiting, friend-code
lazy-row share-before-open, a11y button-name AT pass, credit
receipt sweep, sync/anti-cheat E2E, Theater verified-2160p
Original + rights expansion, Stripe Connect (James),
HQ public-only update + James Sync tap; **low** — QR phone
scan proof, citizen-mini-quest ledger id, host transfer,
flagship-slug flight guidance, IO-gated panels, sprite roster
fallback, PlanetCoop aria labels, signed-in eyeballs.

## Verification

- Backend isolated: **86 passed** — v39 reliability 10 +
  full-scan 10 + v38 4 + v37/v36/v35/v33-34 + theater +
  owner-separation/financial-visibility/credits-owner-only
  neighbours (Sovereign/org/ops/credits denials unchanged).
  Neighbour source-locks superseded stricter to v39 (manual v7,
  SW v39, charge-on-connect, local QR, Starquest mounts).
- Harness: **16/16 checks pass** incl. QR decode-back;
  serve smoke seq/since verified.
- Full scan: `node scripts/full-scan-v39.mjs --strict` green
  after stale fix; live v38 counts/update read-only exact.
- `tsc --noEmit` clean whole web app. Production build pass:
  165/165 static pages, payload table above, shared 88.5 kB.
  No ESLint config — lint not claimed.
- Secret/IP scans clean (0 secret hits; IP hits blocked-list
  only). Sampled+boundary audits from v37/v38 stand; v39
  entry-gate 12-id canonical matrix + 4 class-end ids,
  signaling zero-loss seq, party duplicate-reward single-claim
  in tests.

## Exact file set vs live v38 head b7a7089: 45 paths

New (9): `packages/db/alembic/versions/0022_v39_reliability_core.py`,
`apps/api/tests/test_dec24_v39_reliability.py`,
`apps/api/tests/test_dec24_v39_full_scan.py`,
`apps/web/lib/qrCode.ts`, `apps/web/lib/starphoneRtc.ts`,
`apps/web/components/StarquestSectionsClient.tsx`,
`apps/web/components/WalkableSceneMount.tsx`,
`scripts/full-scan-v39.mjs`,
`scripts/starphone-fake-media-harness.mjs`, plus this delta (10).
Edited (35): `apps/api/routers/starphone.py`,
`apps/api/core/credits.py`, `packages/db/db_models/starphone.py`,
`apps/web/components/StarphoneClient.tsx`,
`apps/web/components/StarphoneHud.tsx`,
`apps/web/components/PlanetDetailClient.tsx`,
`apps/web/components/PlanetDetailPlusPanel.tsx`,
`apps/web/components/AvatarMovementStage.tsx`,
`apps/web/app/(user)/starquest/page.tsx`,
`apps/web/app/(user)/studios/page.tsx`,
`apps/web/app/(user)/my-realm/page.tsx`,
stale-copy: `apps/web/app/page.tsx`, `app/features/page.tsx`,
`app/faq/page.tsx`, `app/sign-in/page.tsx`, `app/update/page.tsx`,
`components/FreeDirectoryClient.tsx`, `components/FreeToolsClient.tsx`,
`components/V11Clients.tsx`, `components/AudioSuiteClient.tsx`,
`components/HarmonyRouter.tsx`, `components/Worlds.tsx`,
`components/StarquestGalaxyClient.tsx`,
`components/MoviePlanetsClient.tsx`,
`components/StarwirePrimeClient.tsx`,
`components/PlanetQuestLayer.tsx`, `lib/tiers.ts`,
`lib/manual.ts`, `lib/version.ts`, `public/sw.js`,
tests superseded: `test_dec24_v38_starphone_stories_games_hd.py`,
`test_dec24_v37_stories_everywhere.py`,
`test_dec24_v36_species_flagships.py`,
`test_dec24_v35_keyless_ai.py`,
`test_dec24_v33_v34_credits_stories.py`.
(Count: 10 new incl. delta + 35 edited = 45. Deploy step must
confirm remote head b7a7089 + sync record, push exactly these,
no force; migration 0022 applies via normal deploy path.)

## Honest limits

WebRTC 1:1 + mesh cap4 implemented, **not two/three-browser
proven**; no TURN guarantee; group host leaving ends call;
voice notes transcripts; QR decode-back verified, phone scan
pending; party polled not real-time, objectives client-attested
clamped/claim-once; entry gate enforced on Starphone
teleport/surprise/fast-travel/flight/invite/party — legacy
direct-entry paths elsewhere still queued audit; rate limiter
in-process; citizen dialogue deterministic + on-device quest
state; lazy panels download after mount; stories/games/HD
seeded generated + handcrafted flagships; rendered-2160 ≠
native 4K; Theater networks launch-only, true 4K exactly
Sintel; own media on-device (R2/B2 prior queue); first real
Stripe charge unproven; Stripe Connect not enabled; HQ behind,
public-only, James Sync tap only.

**Approval ask: "Approve GitHub push and deploy v39"** — then
exact-45-path push, migration 0022, Vercel READY + SW v39 +
counts/planet/flagship/Starphone/manual/Theater/404/Sovereign
verification, James two-account eyeball (friend QR/call
connect-charge/map/flight/teleport/party/citizen talk/games/
HD export/credits/owner-0). Queued v40: Royale human lobby +
party voice, two-browser proof/TURN, synchronized boards,
sync/anti-cheat E2E, a11y AT pass, Theater 2160p Original.
