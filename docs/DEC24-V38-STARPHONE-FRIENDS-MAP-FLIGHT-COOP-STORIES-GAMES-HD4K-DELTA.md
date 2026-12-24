# v38 — Starphone + Friends + Map Unlock/Teleport + Spaceship Exploration + Same-Planet Co-op + Inside Stories + 4 Playable Mini-Games/Planet + HD/4K Every Planet

James Dec 24, 2026 1:31–1:36 AM EST, folded into ONE v38 wave
(not a separate v39 — the phone/map/party, inside stories,
playable games and HD panels share planet surfaces and co-op
integration). Local build + integration verified; **not deployed, not live**.
Deploy approval is James's by version. v37 live proof returned
(commit cc8be2d, web/API READY, SW v37) and the deferred
integration below is now finished — v38 is deploy-ready.

## Sequence / v37 caution (honest status)

- v37 was approved by James for GitHub push + deploy at 1:31 AM
  EST. At v38 build time the only live fetch available here was a
  stale crawl (Dec 24 06:26 UTC) still showing v36, so v37 live
  proof had **not** returned to this worker.
- Therefore v38 deliberately did **not** edit the v37 exact-set
  shared files: `PlanetDetailPlusPanel.tsx`,
  `GenreFlagshipClient.tsx`, `lib/manual.ts`, `lib/version.ts`,
  `public/sw.js`, v37 tests. Local version/SW still read v37.
- **Integration finished after v37 proof** (see final section):
  manual v6, version/SW v38, flagship + world panel mounts,
  Theater party price unified at party_host base 2, neighbouring
  tests superseded to v38 truth, tests/audit/tsc/build re-run.
  v38 is **deploy-ready, not live** until James approves
  "Approve GitHub push and deploy v38".

## What was built

### Starphone (avatar phone) — `/starphone` + floating HUD
- Original name **Starphone**; floating 📱 HUD on every signed-in
  page (badge: incoming requests/invites/ringing, poll 45s) +
  full route with tabs Friends / Messages / Calls / Invites /
  My Map / Flight / Party / Settings. Sidebar + BottomNav entry;
  Phone Studio (`/phone`) unchanged and separate.
- Friends: add by username/name search or `STAR-XXXX-XXXX-XXXX`
  friend code or invite link (`/starphone?add=CODE`);
  accept/decline/unfriend free; block = mutual invisibility via
  existing `/v1/social/blocks` (never kick/ban); report via
  existing `/v1/social/report`. No email/phone/location exposed;
  blocked users 404/invisible in search, messages, calls,
  invites, party rosters.
- **QR: not faked.** No QR library in the bundle; UI says so and
  offers copy link/code. Local QR encoder is queued (never leak
  invite links to a third-party QR service).
- Invites: planet/party/home-galaxy/quest/mini-game/Theater,
  friend-only, 7-day expiry, accept/decline free, optional boost
  1 credit success-only. Accepting a party invite joins the
  party; planet invites note fly-first if new. Home-galaxy
  permission enforcement stays with the existing home-galaxy
  system (invite alone grants no co-build rights).
- Messages: friend-only text + voice-note transcript envelope
  (browser speech-recognition transcript, TTS playback, **no
  audio upload** — labelled honestly), safety filter blocks
  links/emails/phone-like/password/self-harm text, basic
  text/voice-note transcript is a plain free social exception.
- Calls: voice-to-voice across the Multiverse **through the
  Starphone only**; WebRTC audio peer-to-peer with authenticated
  API-polling signaling (offer/answer/ICE), STUN
  `stun:stun.cloudflare.com:3478`, **no TURN guarantee** —
  restrictive networks may fail, voice-note fallback offered.
  Caller charged only when callee accepts: 1 credit up to
  10 minutes (group 2), no silent per-minute meter;
  declined/missed/DND/stranger = no charge; callee never pays;
  owner 0. Friend-only default, stranger calls off, DND,
  call history. Group/party call roster + addressed signaling
  implemented; **shipped audio is proven 1:1 only** — extra
  party members use roster + party chat/voice notes until a
  3-browser mesh proof. Transport is **not yet two-browser
  proven**; James two-account eyeball is the proof step.
- Settings: DND, friend-only (locks stranger calls off),
  location sharing off / planet-level opt-in only. Exact real
  location is never shared; `User.location` never returned.
  No real phone numbers, no contacts scraping.

### Personal map unlock + teleport
- Map payload from the existing explored-planet ledger +
  favorites/history; layers planet→system→galaxy→multiverse,
  fog-of-war note over exact 1,000,153, unlocked search/list,
  home/ship pins always, flagship pins, friends-on-planets only
  for accepted friends who opted into planet-level sharing with
  fresh visible presence. Owner: all unlocked.
- Teleport only to unlocked planets (or own home/ship; flagship
  only if unlocked/favorite/owner): 1 credit shown first,
  idempotent, success-only, revisits never recount allowance.
  Locked planet = 403 "fly your spaceship there first", nothing
  charged (test-proven).
- Honest limit: existing direct preview/browser/fast-travel
  entry paths were not globally rewritten; the flight-first
  rule is enforced in Starphone teleport/flight validation.
  A universal entry-gate audit is queued — do not claim every
  legacy path enforces flight yet.

### Spaceship exploration (new planets)
- Flight start validates planet + allowance remaining first
  (nothing charged if blocked), charges `ship_travel` 1,
  generates 4 deterministic route events (asteroid ribbon /
  comet / star-lane / nebula / portal / solar wind /
  moon-shadow / aurora) with energy budget; scan 1 credit once
  per flight reveals seeded discovery (moons 0–5, suns 1–3,
  story hook); landing needs ≥3 events (owner exempt), then
  existing allowance ledger counts the distinct new planet
  once and the unlock ceremony adds it to the personal map.
  Abandon leaves it fogged. Anti-cheat honesty: server
  token/destination/allowance/credit validation; event
  completion is client attestation, not cryptographic proof.

### Same-planet co-op
- `PlanetCoopPanel` on every base-planet detail page + Party
  tab in Starphone: host party (base 2 credits, tier discounts
  apply), join by code free, each player pays own entry
  (quest/mini-game 1, boss 2, idempotent per party/activity),
  shared objective progress/checkpoint, member health/mana
  bars, down/revive (included), vitals, leave free, individual
  anti-farm rewards (claim-once per player per party), invite
  friends, Theater activity tie-in link. Party state is
  server-persisted and polled — **not** synchronized real-time
  board state; mini-game panel party mode is party-code tie-in
  + pass-and-play + labelled bot target. Cross-planet voice =
  Starphone; same-planet = presence/proximity panel + party.

### Inside stories — all planets
- `insideStoriesV38`: deterministic seeded package per planet
  layered on v37's 12-chapter main storyline: 4-act main plot,
  3 side-quest arcs × 4 beats, 5 featured inside arcs (Keeper,
  Rival/Villain, Citizen Teacher, Companion Guide, Faction
  Voice) + 6 sampled citizen inside arcs — each with
  backstory/secret/motivation/flaw/growth/family/relationship/
  3-step personal quest chain/twist/ending/dialogue opener/
  living-face emotion/chapter-two hook — faction/guild inside
  plot, villain/keeper/companion aliases, history/mystery lore
  (founding, mystery, 5-entry timeline, clues, choices,
  consequences), journal/timeline, spoiler toggle, read-aloud
  free. Every citizen seed can instantiate the same package
  when met; panel samples six for payload/LOD. Generated
  seeded combinations + handcrafted flagships — never claimed
  hand-authored millions. Avg ≈4,129 inside-story words/planet
  in audit (on top of v37 ≈1,314).

### Playable mini-games — 4 per planet (requirement ≥3)
- `playableGamesV38`: **4 actually playable full-detail
  instances/planet**, deterministically assigned and distinct
  per planet, from the **24-engine catalog** completed through
  **8 mechanic families** (pairs, sequence, hidden, timing,
  quiz, sort, number, target) — reported exactly that way,
  never "24 bespoke codebases". The earlier 15 playable
  engines in PlanetPackagePanel remain as well.
- Each instance: title/lore/how-to/4-step tutorial/3 levels/
  controls/scoring/timer-lives/health-mana/difficulty
  Gentle→Mythic + selector/reward/co-op-versus/bot target/
  pause-resume-checkpoint/accessibility (untimed/slow,
  colorblind-safe labels, captions/text, reduced-motion,
  optional sound off by default)/HD visuals/win-lose story
  beats/story clue/daily-weekly variant. Boards are really
  playable in `PlayableMiniGamesPanel` (card matching,
  sequence echo, hidden-object grid, timing gate, quiz,
  lantern sort, number trail, landmark target), voice
  pause/resume/hint where SpeechRecognition exists.
- Credits: preview/how-to free; play 1 credit/planet/game/day
  shown first, success-only, idempotent same-day replays
  included, owner 0, blocked start uncharged with store note.
  Checkpoint/reward-claim/best state on-device (labelled),
  reward claim-once/day anti-farm.

### HD + 4K detail — every planet
- `hdPlanetV38` + `HdPlanetPanel` on planet detail: 8 detail
  layers (hero/orb/surface; walkable parallax; sky
  moons/suns/stars; characters/citizens; avatar/companion/
  ship; story/quest/game/loot/checkpoint visuals;
  materials/textures/lighting/weather/particles/signage;
  fine-detail text), tier density table (micro-props, window
  lights, terrain speckle, outfit trim, emblem glyphs,
  celestial craters, stars, particles) scaling SVG density by
  tier with DOM caps, adaptive default from existing device
  signals (small screens never default 2160), tier picker
  480/720/1080/2160.
- Exports (planet poster, walkable scene, character portrait,
  spaceship, Theater frame, mini-game board): canvas render
  first, measured dimensions verified, then 1-credit
  `hd_4k_export` charge, download after successful charge,
  owner 0, blocked download uncharged. Labels exact:
  resolution-independent in-page; rendered-2160 only at
  verified 3840×2160; HD otherwise; **native 4K only verified
  full 2160p source/stream**; phone screen never claimed 4K.
  Viewing adaptive HD detail is a plain free exception.
  Flagship/home/Theater formula inputs covered; panel mounting
  there is in the pending-integration list above.

### Credits (server + web mirror, parity-locked in tests)
New: `planet_teleport` 1, `planet_scan` 1, `starphone_call` 1,
`starphone_group_call` 2, `invite_boost` 1, `hd_4k_export` 1.
Reused: `ship_travel` 1, `party_host` 2 base, `quest_play`/
`minigame_play` 1, `boss_fight` 2. Tier discounts/minimum 1
apply (trial party host pays 1 — test-asserted). Free
exceptions added both sides: friend add/accept/decline/
unfriend, basic friend text/voice-note transcript, invite
accept/decline, block/report/DND/safety settings, map viewing/
unlocked previews/adaptive HD viewing, game preview/how-to.
Everything else costs credits other than James (0/unlimited/
all unlocked); insufficient → store; locked blocked; no
refunds; Credit Pack Store on Starphone + every planet.

### Voice commands
"call [friend]", "open my map", "teleport to [planet]",
"fly to a new planet", "open Starphone" open the right tab
prefilled; consequential actions confirm on screen with cost
shown — voice never charges/buys/pays/withdraws; money refusal
and summon false-trigger guard preserved.

### Persistence
New tables via migration `0021_starphone_friends_party_flight`
(down_revision `0020_planet_presence_chat`): friend_links,
starphone_invites, starphone_calls, party_sessions,
party_members, flight_sessions. Settings in
`UserPreference.preferences["starphone"]`; messages reuse DM
conversations; unlocks reuse explored ledger; rewards reuse
AppEvent claim-once. Friend-code lookup scans active users
(scale limit noted; index/code column queued).

## Verification (local, this wave)
- Backend: new `test_dec24_v38_starphone_stories_games_hd.py`
  **3 passed** (source locks; friends/invites/messages/calls/
  DND/stranger/block-invisibility; locked-teleport denial,
  flight/scan/landing unlock + allowance once, teleport
  idempotent/no recount, party host/join/entry/vitals/revive/
  shared objectives/individual anti-farm rewards). One real
  bug found+fixed by tests: call index `created_at`→
  `started_at`. One neighbour wording fix: free-exceptions
  reworded so no generation action hides in the free list.
- Neighbours: v37+v38 **12 passed**; credits-everywhere v23 +
  v36 + v35 + v38 **38 passed**.
- Coverage audit (compiled libs, Node): 4,000 sampled planets
  across classes/genres/cartoon/horror + 11 boundary IDs
  (first/last each class, tv-50001 cartoon, game/movie-50008
  horror) + 10 flagship/homeworld inputs = 4,021 inputs,
  **0 fails**: inside arcs 12/planet (5 featured + 6 citizens +
  faction), side arcs 3, lore/journal present, story
  fingerprints 4,021/4,021, consecutive differ 4,020/4,020,
  avg 4,129 inside words; games 4/planet distinct, 24/24
  catalog engines seen, 8/8 mechanic families, simulated
  perfect-play wins 16,084/16,084 and zero-skill losses
  16,084/16,084, game-set fingerprints 4,021/4,021; HD
  8 layers/4 tiers/6 exports every input, dimension proof
  854×480 / 1280×720 / 1920×1080 not-4K and 3840×2160
  rendered-2160 only, HD fingerprints 4,020/4,021 (one
  sample/boundary ID overlap), consecutive differ 4,020/4,020;
  ≈0.66 ms/planet for story+games+HD generation.
- TypeScript `tsc --noEmit` clean. Production build passes;
  shared first-load JS unchanged **87.7 kB**; `/starphone`
  13.1 kB / 127 kB first load; `/planets/[id]` 44.3 kB /
  312 kB first load (panel payload — lazy-split queued).
  No ESLint config in repo; lint not claimed.
- Exact base unchanged **1,000,153**; no count inflation from
  moons/games/stories/parties. No spending, no new keys, no
  test charges, no HQ sync.

## Exact file set (27 paths)
New (15):
- `packages/db/db_models/starphone.py`
- `packages/db/alembic/versions/0021_starphone_friends_party_flight.py`
- `apps/api/routers/starphone.py`
- `apps/api/tests/test_dec24_v38_starphone_stories_games_hd.py`
- `apps/web/lib/insideStoriesV38.ts`
- `apps/web/lib/playableGamesV38.ts`
- `apps/web/lib/hdPlanetV38.ts`
- `apps/web/components/InsideStoriesPanel.tsx`
- `apps/web/components/PlayableMiniGamesPanel.tsx`
- `apps/web/components/HdPlanetPanel.tsx`
- `apps/web/components/PlanetCoopPanel.tsx`
- `apps/web/components/StarphoneHud.tsx`
- `apps/web/components/StarphoneClient.tsx`
- `apps/web/app/(user)/starphone/page.tsx`
- `docs/DEC24-V38-STARPHONE-FRIENDS-MAP-FLIGHT-COOP-STORIES-GAMES-HD4K-DELTA.md`
  (this file)
- (audit script ran from /tmp against compiled libs; method
  above, not a repo file)

Edited (12):
- `packages/db/db_models/models.py`,
  `packages/db/db_models/__init__.py`
- `apps/api/main.py` (router registration),
  `apps/api/core/credits.py`, `apps/api/routers/tools.py`
- `apps/web/lib/creditPolicy.ts`, `apps/web/lib/voiceCommands.ts`
- `apps/web/app/(user)/layout.tsx` (Starphone HUD),
  `apps/web/components/PlanetDetailClient.tsx` (4 panels),
  `apps/web/components/Sidebar.tsx`,
  `apps/web/components/BottomNav.tsx`,
  `apps/web/app/(user)/multiverse/page.tsx` (stale 50,153 copy
  fixed to 1,000,153 + personal-map/Starphone section)

Deferred pending v37 proof (not edited): `lib/manual.ts`,
`lib/version.ts`, `public/sw.js`,
`components/GenreFlagshipClient.tsx`,
`components/PlanetDetailPlusPanel.tsx`, v37 test files.

## Honest limits (do not overclaim)
WebRTC 1:1 audio implemented, not two-browser proven; no TURN
guarantee; group audio = roster/signaling + chat/voice-note
fallback until mesh proof. Voice notes are transcripts, not
audio files. No QR yet (labelled in UI). Party/co-op state
polled, not real-time synchronized boards; Royale human lobby
still queued, bots labelled. Flight event completion is client
attestation; legacy direct-entry paths may bypass flight-first
until the entry-gate audit. Games = 24 catalog engines via 8
mechanic families + 15 earlier engines, 4 playable instances/
planet — not 24 bespoke codebases. Stories/HD = seeded
generated packages + handcrafted flagships, not hand-authored
millions; rendered-2160 ≠ native 4K. Flagship inside/game/HD/
co-op panels + manual/version/SW pending v37 proof. Friend-code
lookup scans users (index queued). Game checkpoint/reward and
some loot/progress state on-device unless sync bridge covers
it. Theater party pricing: v38 party host base 2 vs earlier
Theater watch-party host 1 — reconcile copy before claiming one
unified price.

## Queued next waves (prioritized, "keep working on everything")
1. **v38 integration finish** on v37 proof: manual v6,
   version/SW v38, flagship/Theater/home panel mounts,
   neighbour-test updates, re-verify, then James approval
   "Approve GitHub push and deploy v38" → live proof → James
   two-account phone eyeball (friend/call/map/flight/teleport/
   party/games/HD export/credits/owner-0).
2. Transport proofs: two-browser WebRTC call, 3-browser group
   mesh or keep labelled fallback; free/keyless TURN only if
   it proves out with no spending/keys; local QR encoder.
3. Entry-gate audit: flight-first rule across legacy
   browser/fast-travel/Surprise/direct-explore paths without
   breaking previews/allowance; friend-code indexed lookup;
   party synchronized mini-game board state; Royale human
   lobby + party voice proof.
4. Payload: lazy-split planet-detail panels (312 kB first
   load), Starphone tab code-split; mobile/accessibility/
   contrast sweep; Studios/Starquest/My Realm walkable scene
   mounts; in-scene citizen talk/quest loop.
5. Depth waves: longer stories/twists, species/characters/
   citizens/clothing/emblems/living faces/movement/voice,
   celestial/galaxy/map journey routes, loot/powers/skills/
   checkpoints/health-mana binding to scenes, Theater rights
   catalog expansion + verified 2160p Original render,
   flagships/home/My Realm/ship/robot/hologram depth.
6. Systems waves: studios/tools/makers/80 skills/keyless AI/
   search/provider honesty, marketplace/creator 90-10/
   one-of-one, credits receipt sweep for remaining client-only
   tools, tiers/packs/allowance/lockout/no-refund copy parity,
   Sovereign/workforce/brain/ops dispatch+audit, sync/offline/
   conflict/anti-cheat E2E, security/privacy/moderation,
   PWA/install/update, manual/descriptions/pricing/legal,
   full scans + fixes each wave. Exact 1,000,153 base +
   James-published only; HQ public-only, James sync tap only.


## Integration finish (after v37 live proof cc8be2d)

- **Manual v6**: new Starphone chapter (friends/codes/invite
  link, QR not faked, friend-only calls caller-pays-on-accept
  1/group 2 up to 10 min, no TURN guarantee, voice-note
  transcripts no audio upload, map unlock/teleport 1, spaceship
  flight/scan/landing allowance-once, flight-first legacy
  entry-gate audit queued, co-op party host base 2 everywhere,
  inside stories, 4 playable games/planet, HD/4K labels) +
  Theater party price, quests playable-games truth, credits
  free-exception list updated both descriptions.
- **Version/SW together**:
  `v2026.12.24-starphone-friends-map-flight-coop-v38`,
  SW `v38-2026-12-24-starphone-friends-map-flight-coop`;
  no stale v37 markers in shipped code (grep clean).
- **Mounts**: GenreFlagshipClient all 4 panels (8 flagships
  incl. Heaven/Hell/Northern Gods); Magic Pot World + Team
  Magic Avenge full 4; Magic Theater Planet + Starwire Prime +
  Oracle Lantern co-op + HD; Magic Royale + home galaxy co-op.
  **Starquest queued** (14 clients, 315 kB first load already;
  lazy-split panels first) — locked in integration test so the
  queue stays honest. Base-planet detail already mounted all 4.
- **Invite/party slug fix**: flagship/world ids
  (KNOWN_WORLD_IDS = FLAGSHIP_PINS + my-galaxy) accepted by
  invite + party creation; invite route `/{slug}` for worlds,
  `/planets/{id}` for registry planets. Without this, flagship
  co-op invites would 404.
- **Theater party price unified**: host watch party now POSTs
  `/v1/starphone/party` (party_host base 2, tier discounts,
  trial pays 1, owner 0, real party code + Starphone invites);
  button/copy disclose base 2; `theater-party` removed from
  REAL_TOOL_IDS; creditPolicy/credits.py party_host surface
  "Planets, flagships, Theater". Joining free; each watcher
  pays own watch/ticket. Party state polled, not frame-synced.
- **Neighbour tests superseded stricter**: v37 manual/version
  test now asserts manual v6 + Starphone chapter + v38 markers
  while keeping v37 story truths; v33/v34, v35, v36 marker
  asserts bumped to v38 SW; theater test asserts theater-party
  retired. New integration test in v38 suite locks manual/
  version/mounts/Starquest-queue/unified price/slug allowance.
- **Re-verification**: backend isolated v38+v37+v36+v35+
  v33/v34+theater **55 passed**; v23 credits ×2 + v31/v32
  **21 passed** (76 total this integration run). Coverage
  audit re-run compiled libs: **4,024 inputs** (4,000 sampled
  + 8 class boundaries + cartoon/horror samples + 13 flagship/
  world slugs), **0 fails**, avg 4,130 inside words, story
  fingerprints 4,024/4,024, game-set 4,024/4,024, HD
  4,023/4,024 (one sample/boundary overlap), consecutive
  differ 4,023/4,023 all three, engines 24/24, mechanics 8/8,
  games 16,096, perfect-play wins 16,096/16,096, zero-skill
  losses 16,096/16,096, dimension proof 854×480/1280×720/
  1920×1080 not-4K + 3840×2160 rendered-2160 only,
  0.666 ms/planet. `tsc --noEmit` clean. Production build
  passes; shared first-load JS unchanged **87.7 kB**;
  flagships 235 kB first load (was 204 kB v37), Team Avenge
  264 kB, Starwire 254 kB, Oracle 252 kB, Starphone 127 kB,
  Starquest 315 kB unchanged. Secret + IP scans clean on
  integration files. No ESLint config; lint not claimed.
- **Exact final file set vs v37 head cc8be2d: 44 paths** =
  original 27 above + integration 17: `apps/web/lib/manual.ts`,
  `apps/web/lib/version.ts`, `apps/web/public/sw.js`,
  `apps/web/components/GenreFlagshipClient.tsx`,
  `apps/web/components/MagicTheaterClient.tsx`,
  `apps/web/app/(user)/magic-pot-world/page.tsx`,
  `apps/web/app/(user)/team-magic-avenge/page.tsx`,
  `apps/web/app/(user)/magic-theater-planet/page.tsx`,
  `apps/web/app/(user)/magic-royale/page.tsx`,
  `apps/web/app/(user)/my-galaxy/page.tsx`,
  `apps/web/app/(user)/starwire/page.tsx`,
  `apps/web/app/(user)/search-planet/page.tsx`,
  `apps/api/tests/test_dec24_v37_stories_everywhere.py`,
  `apps/api/tests/test_dec24_v36_species_flagships.py`,
  `apps/api/tests/test_dec24_v35_keyless_ai.py`,
  `apps/api/tests/test_dec24_v33_v34_credits_stories.py`,
  `apps/api/tests/test_dec24_theater_agent_org.py`.
  (creditPolicy/credits.py/tools.py/starphone.py/v38 test/
  delta already counted in the 27.) No local git repo in this
  workspace; deploy step must confirm remote head cc8be2d +
  sync record and push exactly these 44 paths, no force.
- **Approval ask**: "Approve GitHub push and deploy v38" —
  then Vercel READY + SW v38 + counts/planet/flagship/
  Starphone/manual/Theater-party/404/Sovereign verification,
  James two-account eyeball (friend/call/map/flight/teleport/
  party/games/HD export/credits/owner-0).

## Deploy fix (Dec 24, 2026, during James-approved v38 deploy)

First push a8b7f35: web deployment queued; API build failed in
`scripts/vercel_migrate.py` — migration 0021 index
`ix_starphone_calls_caller` referenced `created_at`, but
`starphone_calls` has `started_at` (model index already correct).
Transactional DDL rolled the migration back; production DB stayed
at 0020 and the previous API kept serving. Fix: index column
`created_at` → `started_at` in 0021 only, mechanically verified
every index column exists in its table (9 indexes, 0 bad), then
re-pushed as the v38 deploy fix commit. No manual prod DB change;
0021 applies through the normal build migration path.
