# v30 — Planet Scenes, Theater Networks/Originals, Agent Ops, Research+Graphics Audit (Dec 24, 2026)

**Status: LOCAL only, not pushed/deployed.** Live remains v29 commit
`d9c4bfc`, exactly **1,000,153 base planets + James-published additions**.
Deploy needs James: **“Approve GitHub push and deploy v30”**.
No spending, test charges, keys, HQ sync. All standing rules preserved:
Credit Pack Store every planet, credits shown first/success-only, James
free/unlimited, allowances/lockout, no refunds, creator 90/10, one-of-one
marketplace, Sovereign-only finance/users/revenue/withdrawals, main
creation James-only, home galaxy 15/3/2, block invisibility, CPU/free/cloud,
original IP, legal media only.

## 1. Movement / faces / epic detail → every planet scene

- New `apps/web/lib/planetScene.ts`: deterministic walkable scene per
  planet from id/name/class/subcollection/hue/districts — 5 places
  (class-flavored: cartoon schoolhouse/diner, horror chapel yard/library,
  movie cinema, game arena/training yard, TV studio, app workshop),
  3 obstacles, 4 collectibles (2 quest items), **6 living-face citizens**
  (name/role/expression/seed), keeper name + planet-story lines, palette
  sky (cartoon bright / horror desaturated fog / cosmic gradient).
- `AvatarMovementStage` now takes a `scene` prop (default plaza unchanged
  on avatar-creator): avatar walk/run/pickup/carry/drop/talk by **voice,
  tap-to-move, joystick, WASD/arrows, gamepad**; companion
  follow/stay/come/fetch/scout/guard/emote/talk; citizens render with
  LivingFace blink/breathe/gaze/expressions; layered epic backdrop
  (seeded stars, district skyline with lit windows, hills parallax,
  crescent moon) pure SVG/CPU, static under reduced motion.
- Mounted on **every planet detail page** (all 1,000,153 + James additions,
  after detail-plus, core/store prominence unchanged) and on
  **Magic Theater Planet**. Movement/navigation free; quest collect +
  keeper talk 1 credit success-only via server receipt, owner 0,
  insufficient → Credit Pack Store watcher.
- Story-character cards (detail-plus) now pair portrait + **LivingFace**
  with expression + lip-sync talking text.
- Audit (node, TS-transpiled generator): **4,000 sampled planets across
  app/movie/game/TV/cartoon/horror = 4,000 unique scenes, 24,000 unique
  citizen seeds, consecutive differ 3,999/3,999, 0.027 ms/planet**.
  LOD honest: 6 near citizens full faces; wider crowd summarized, never
  claimed billions simultaneously animated.

## 2. Magic Theater Planet expansion

- **Legal inside catalog 10 → 13 titles**, per-title rights/resolution:
  + *The General* (1926, US PD by term expiry, IA `TheGeneral_201312`),
  + *Metropolis* (1927, US PD since Jan 1 2023; EU/Germany protected to
  2047 + restoration/score caveats stated, IA `Metropolis1927EnglishVersion`),
  + **first legal TV**: *The Beverly Hillbillies — The Garden Party*
  S2E11 (PD, copyright not renewed; 55 early episodes PD, series
  trademarks remain CBS — caveat in rights basis; Wikimedia Commons
  PD file, honest **240p archival**, download not offered).
  True 4K inside catalog still **exactly 1 (Sintel)**. Downloads still
  CC-BY only. Direct media files (.ogv/.mp4/.webm) now play in a real
  `<video>` element; source label shows actual source (Archive/Wikimedia).
- **Magic Originals 8 → 10 slate, playable 4 → 8** (Velvet Comet,
  Paper-Diorama Snow Village, Glass Garden Detectives, Ember Choir now
  premiere canvas_animation with seeds/captions/720p truth + 2160p queued;
  +2 new in-pipeline: Tide-Clock Circus, Starforge Heist — honestly
  not playable, stage shown).
- **2160p truth path**: `theater_production.verify_render(w,h,upscaled_from,
  full_stream)` — native 4K badge **only** for verified ≥3840×2160 full
  stream; frame proof and AI-upscale labelled, never badged. Owner-only
  `POST /v1/theater/agent-studio/render-proof`. Client Originals player:
  **“Render 2160p frame proof”** renders a real 3840×2160 CPU canvas
  frame, downloads PNG, reports measured dimensions, states frame-proof
  ≠ film 4K badge.
- Agent auto-publish without per-title approval unchanged (gates mandatory);
  user premieres/own media/watch party/store unchanged and regression-tested.

## 3. Free Networks hub (James: Tubi, Roku Channel, “take all their movies/TV”)

**Legal boundary (researched Dec 24, 2026):** Tubi/Roku/Pluto/Plex/Xumo/
Sling/Prime-free/PBS/Kanopy/hoopla/Samsung TV Plus/LG Channels are
licensed ad-supported (or library/public) networks. No public embed/API/
partner route was verified that permits playing their catalogs inside
Theater; copying/scraping/ripping/restreaming, ad-stripping, DRM/geo/
account bypass would be infringement and account-risk. **Crackle excluded:
defunct** (site/apps gone, Dec 2026 checks). Therefore:

- **14 networks** in `theater.FREE_NETWORKS`, served in catalog response,
  hub UI on Magic Theater Planet with search/filter + save-network
  (localStorage watchlist):
  - **12 launch-only official handoffs**: Tubi (tubitv.com), The Roku
    Channel (app.roku.com web), Pluto TV (pluto.tv), Plex
    (watch.plex.tv), Xumo Play (play.xumo.com, US), Sling Freestream
    (watch.sling.com), Prime Video free section (Amazon account),
    PBS, Kanopy + hoopla (library card, ad-free), Samsung TV Plus,
    LG Channels (device built-ins).
  - **2 inside-watchable sources**: Internet Archive, Wikimedia Commons
    (the rights-audited inside catalog plays in Theater).
- Text cards only (nominative names, **no logos/brand assets**), best-for,
  genres, **ads/account/region disclosed before tap**, resolution theirs/
  adaptive never claimed 4K, terms note per card. **Launch click FREE**
  (content is free/ad-supported there; never charge for a click or a
  failed/blocked launch). Account linking only on each network's official
  sign-in — never credential scraping/storage. Return = same tab stays.
- Inside vs launch counts surfaced in UI + API (`free_network_counts`).

Research sources (checked Dec 24, 2026; availability/terms change):
techweed.net free-streaming test (Oct 24 2026), pointerclicker.com legal
free sites (Dec 2026, incl. Crackle gone, Roku app.roku.com, Xumo
play.xumo.com), itechguides.com (Aug 2026), documentarytube.com (Nov 2026,
Samsung/LG/PBS/Kanopy/hoopla), devices4home.com (Oct 15 2026),
Wikimedia Commons PD episode file page, Wikidata PD-movies IA identifiers,
RightsAtlas Metropolis US-PD analysis. Sources live in this doc only —
app UI carries no competitor catalogs/copy; network names are nominative
launch labels James explicitly requested.

## 4. Agent organization operations

- `agent_org.ops_board()`: **25-area standing queue** (area/division/
  commander/next action/status/approval/concurrency), approval-gated
  areas flagged (security, money, promo, main-publish), planning states
  only — **no completed work claimed**. Owner-only `GET /owner-assistant/org/ops`
  (require_owner; regular user 403, signed-out 401/403 — tested).
- Sovereign command center UI: operations board section (queue, gates,
  honest standby/pooled concurrency). Theater teammates (12), personal
  team (8), architects/spawn lifecycle unchanged.
- Backend **suite isolation runner** `scripts/run_backend_tests_isolated.py`:
  each test file own subprocess + temp DB, honest pass/fail matrix —
  the Phase F single-process shared-state fix path.

## 5. Research + details + graphics audit — everything (fixed vs queued)

| Area | State audited | v30 fixed | Queued next waves |
|---|---|---|---|
| Planets/classes/genres/cartoon/horror | 1,000,153 exact, 48 tags, 80k cartoon, 26k horror | Walkable scene every planet | Scene interiors, district maps, weather/time-of-day in scene |
| Movement/faces/detail | Plaza slice + faces on select surfaces | Planet+Theater scenes, citizens, story-cast faces, epic backdrop | Flagship/home/ship/studio scenes, citizen talk-in-scene, avatar look sync into scene |
| Characters/citizens/stories/quests | Deep packages, mini-quests, Moons arc | Keeper/citizen scene presence | In-scene quest accept/complete loop, citizen schedules in scene |
| Theater | 10 legal, 4 playable originals | 13 legal incl. TV, 8 playable, networks hub, 2160p proof path | More PD TV episodes per-episode audit, verified 2160p full renders, watch-party sync playback |
| Studios/tools/skills/features | 428 in-app, 80 skills, credit receipts | — (regression only) | Client-tool receipt sweep remainder, studio scene backdrops |
| Avatar/companion/ship/home | Creator, ship AI, home 15/3/2 | Scene companion commands everywhere | Ship interior scene, home-galaxy walkable planets, avatar outfit in scene |
| Marketplace/Sovereign/agents | 90/10, one-of-one, org 12/8/4+5,000 | Ops board + endpoint + UI | Ops dispatch actions w/ audit, spawn eval depth, briefing digest |
| Manual/summon/PWA | 3 phrases, 9 chapters, install/shortcuts | Manual: networks, scenes, frame-proof truth | Summon command coverage audit, onboarding practice analytics-free check |
| Search/media/brain/providers | Honest lanes, key-pending labelled | — | Key paste (James), RAG depth, provider health re-verify |
| Databases/servers/sync/presence/block | 15 logical stores, opt-in presence | Suite isolation runner | Sync conflict E2E, presence shard load test, block matrix re-audit |
| Credits/store/pricing/legal | Store every planet, 10 packs, no refunds | Launch-free rule stated | First real charge proof (James), Stripe Connect (James) |
| Performance/accessibility | 87.7 kB shared, reduced-motion | Scene 0.027 ms/planet gen, static backdrop, aria labels | Mobile payload audit per route, contrast sweep, gamepad absence UX |

Graphics pass this wave: planet-scene layered backdrop (stars/skyline/
windows/hills/moon parallax), citizen living faces in scene, story-cast
faces, Theater hub cards. Remaining graphics queue: flagship/home/ship
scene backdrops, spaceship detail in scene (docked ship), studio/UI icon
consistency sweep, transition polish — all CPU SVG/CSS/canvas, LOD,
reduced-motion, contrast, payload budgets.

## 6. Verification (local)

- Backend isolated runner: `test_dec24_theater_agent_org.py` **12 passed**
  (rights/4K truth, publish→Theater+Starwire, 90/10, gates, org owner-only,
  + v30: legal TV per-episode rights, verify_render truth matrix,
  ops board + owner gates, free-networks boundary/counts/Crackle excluded).
- Web `tsc --noEmit` clean; **production build passes**, shared first-load
  JS **87.7 kB unchanged**.
- Scene audit: 4,000/4,000 unique, consecutive 3,999/3,999 (above).
- Version/SW bumped together: `v30-2026-12-24-movement-theater-ops`;
  `/update` force-update path retained.
- Not claimed: live deploy, signed-in phone eyeball, background wake-word,
  native 4K originals, network catalogs inside Theater, simultaneous
  thousands of agents/citizens.

## 7. Exact file set (v30)

New: `apps/web/lib/planetScene.ts`,
`scripts/run_backend_tests_isolated.py`, this delta.
Edited: `apps/web/components/AvatarMovementStage.tsx`,
`PlanetDetailClient.tsx`, `PlanetDetailPlusPanel.tsx`,
`MagicTheaterClient.tsx`, `AgentOrgPanel.tsx`, `apps/web/lib/manual.ts`,
`apps/web/lib/version.ts`, `apps/web/public/sw.js`,
`apps/api/core/theater.py`, `apps/api/core/theater_production.py`,
`apps/api/core/agent_org.py`, `apps/api/routers/theater.py`,
`apps/api/routers/agent_org.py`,
`apps/api/tests/test_dec24_theater_agent_org.py` (stale counts → v30 truth
+ 4 new tests).

## 8. Next waves queue (keep building, deploy approval each release)

v31 candidates: flagship/home/ship/studio walkable scenes + docked-ship
detail; in-scene citizen talk/quest loop; more per-episode PD TV +
open-movie catalog; verified 2160p full-render pipeline for one Original;
ops dispatch actions with audit; sync/presence/block hardening E2E;
search/brain/provider depth after James key paste; graphics icon/UI sweep;
mobile payload/contrast audit. James-only unchanged: deploy approval,
Use AI other Google account, Vercel key paste + R2/B2, Stripe Connect,
HQ sync, Shopify owner sign-in, Gody voice licence, first real charge.
