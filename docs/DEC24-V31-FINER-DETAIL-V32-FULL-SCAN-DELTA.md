# v31 Finer Detail/Graphics + v32 Full Detailed Scan — LOCAL, ready for James deploy approval

Dec 24, 2026. James: "do another upgrade and improving the app and
website with finer details and finer graphics and everything updated
and upgraded then do a full scan fix anything that needs fixed and do
anything that needs done and add more detail to anything that needs
more detail. Do a full scan detailed scan on every design feature.
skill and every detail and aspect of the app and website after the
last upgrade you're about to do."

Combined into ONE release (cleaner): Phase 1 upgrade + Phase 2
scan-fix, one deploy approval. Live remains v30 (1,000,153 base +
James additions) until James approves and live verification passes.
No spending, test charges, keys, HQ sync, count inflation.

## Phase 1 — v31 finer detail + finer graphics + upgrade everything

- NEW `apps/web/lib/fineDetailV31.ts`: deterministic seeded
  micro-detail for every walkable scene — 7 foreground props
  (lanterns, glow ferns, mushrooms, chimes…), 9 lit-window
  midground buildings, parallax ridge, 22 drifting particles,
  ground pattern, path style, lighting, weather, labelled
  soundscape, signage, texture notes, unique fingerprint.
  Plus `flagshipScene()` walkable scenes for 10 surfaces and
  `microDetailLines()` for character/ship/planet cards.
- `AvatarMovementStage` renders the finer layers on EVERY scene
  (all 1,000,153 planet pages + Theater + flagships): ridge
  polygon, lit-window grids, winding lantern path, animated
  particles (static under reduced-motion), foreground prop row,
  and a collapsible "✨ Finer detail here" panel (ground/light/
  weather/sound/signage/fingerprint, 44px summary, text fallback).
- Walkable flagship/home/ship scenes mounted with living-face
  casts, keepers, collectibles, companion commands:
  Magic Pot World academy plaza, Team Magic Avenge sky-city,
  Magic Royale lobby island (bots labelled), Starwire Mega-Screen
  Plaza, Oracle Lantern Library of Web, Home Galaxy meadow
  (15/3/2 + invite-only stated), Ship Dock (docked-ship detail,
  build 10 credits, no pay-to-win). Studios/Starquest/My Realm
  scenes defined in the lib, mountable next wave.
- Manual v2: finer-detail + walkable-flagship chapters updated.
- Audit: 4,000 sampled planet seeds = 4,000 unique fine-detail
  fingerprints, consecutive differ 3,999/3,999, ~6ms total.
  Pure CPU SVG/CSS, LOD/reduced-motion/data-saver honest,
  generated seeded detail + handcrafted flagships, original only.

## Phase 2 — v32 full detailed scan + fix + more detail

Scanned: every design/feature/skill/tool surface reachable in code —
156 web routes vs 625 internal hrefs (**0 missing**), planet counts,
80-skill taxonomy, tier prices, ten credit packs web↔API parity,
Theater legal catalog rights/true-4K, Free Networks boundary,
agent org counts/ops board, summon phrases presence, Credit Pack
Store coverage (planet template + 17 world surfaces), stale counts,
franchise names in UI (only in the blocked-names list), skipped
providers (Groq/SambaNova/Pexels/Freesound/DeepL: none in UI),
http links, console.log, img alt, target=_blank rel, secret
patterns (none), TODO/placeholder copy (none user-facing).

Fixed:
1. **Stale count**: Open Universe destination said "Tool
   Multiverse (50,153 planets)" → "250,153 app/tool planets".
2. Manual accuracy for v31 surfaces (above).
3. Version/SW bumped together: `v32-2026-12-24-finer-detail-full-scan`
   (label carries v31+v32 summary; /update force-refresh preserved).

Verified true (regression-locked in
`apps/api/tests/test_dec24_v31_v32_full_scan.py`, 7 tests):
- Counts exact: 1,000,153 = 250,153 + 250,000×3.
- Skills exactly 80. Tiers $5/$10/$20/$50/$70/$100 exact cents.
- Ten packs exact (500/$3 … 200,000/$300), web↔API parity.
- Theater legal catalog 13 titles, license/rights/attribution/
  https source each, archive.org/wikimedia only, true 4K = 1
  (Sintel, 2160p at source). No piracy/restream hosts.
- Free Networks 14 = 12 launch-only official handoffs (Tubi,
  Roku, Pluto, Plex, Xumo, Sling, Prime free, PBS, Kanopy,
  hoopla, Samsung TV Plus, LG Channels) + 2 inside sources;
  Crackle excluded (defunct); all https official URLs.
- Agent org 12 Theater / 8 personal / 4 architects; ops board
  25 areas, planning states only with approval gates + next
  actions, no fake completed work.

Verification: backend new 7 + theater/agent 12 = **19 passed**;
web `tsc --noEmit` clean; **production build passes**, shared
first-load JS **87.7 kB unchanged**; v31 strings present in
production chunks; stale-count and secret greps clean after fix.

## Exact file set (15 paths)

New: `apps/web/lib/fineDetailV31.ts`,
`apps/api/tests/test_dec24_v31_v32_full_scan.py`, this delta.
Edited: `apps/web/components/AvatarMovementStage.tsx`,
`MagicPotWorldClient.tsx`, `TeamMagicAvengeClient.tsx`,
`MagicRoyaleClient.tsx`, `StarwirePrimeClient.tsx`,
`SearchPlanetClient.tsx`, `PersonalGalaxyClient.tsx`,
`ShipBuilderClient.tsx`, `OpenUniverseClient.tsx`,
`apps/web/lib/manual.ts`, `apps/web/lib/version.ts`,
`apps/web/public/sw.js`.

## Honest limits / next queue

- Local only — not pushed/deployed/live. Signed-in phone eyeball
  remains James's final check (scene layers, flagship walks,
  particle motion, detail panel).
- Generated seeded detail + handcrafted flagships; near citizens
  full living faces, far crowds summarized (LOD) — never claimed
  simultaneous billions. Movement scenes are plaza slices per
  surface, not full 3D worlds.
- Studios/Starquest/My Realm flagship scenes defined, mounting
  queued; in-scene citizen talk/quest loop, more PD TV episodes,
  verified 2160p full Original render, ops dispatch+audit,
  sync/presence/block E2E, brain/search/provider depth after key
  paste, icon/UI + contrast/payload sweeps remain queued.
- James-only unchanged: deploy approval, Use AI other Google
  account, Vercel keys + R2/B2 paste (Brave prepay $0), Stripe
  Connect, HQ sync after review, Shopify owner sign-in, Gody
  voice licence, first real charge.

## Deploy verification plan (after James approval)

Push exact 15 paths, no force; Vercel web/API READY at exact
commit; /update + SW v32; counts 1,000,153 split, cartoon 80k,
horror 26k, skills 80; planet samples movie-1/game-50008/
tv-50001/app-tool-250153 with finer-detail bundle evidence;
flagship routes signed-out gate + bundle evidence; Theater API
catalog 13/networks 14/originals/store; /manual summon phrases +
v2; invalid planet real 404; pricing/legal/refunds; docs 404;
Sovereign/org/ops denials; credits 401; API health/plans.
No checkout/test charge/spending/keys/HQ sync/count inflation/
piracy/restream/fake 4K.
