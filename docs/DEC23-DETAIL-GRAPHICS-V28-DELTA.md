# v28 Detail + Graphics — Phase E upgrade (Dec 23, 2026)

James: "Keep building and upgrading everything and improving
everything with more detail and more graphics and keep building
everything." Phase E (one more upgrade) after v27 Million
Planets; Phase F (another full fix sweep) follows.

## Coordination / exact status

- v27 verified LIVE during this wave: web SW
  `v27-2026-12-23-million-planets`, API counts exactly
  **1,000,153** (250,153 app/tool + 250,000 movie + 250,000 game
  + 250,000 TV), cartoon browse total 80,000, horror 26,000,
  search "wizard" 25,114, invalid planet HTTP 404, pricing 200,
  API docs 404, Sovereign revenue 401 signed-out.
- v28 built locally on top of live v27; **not pushed/deployed**
  pending James's approval. Marker prepared:
  `v28-2026-12-23-detail-graphics`.
- No count inflation, spending, charges, test checkout, keys,
  HQ sync, pricing/allowance/pack/rule changes.

## What v28 adds

### Graphics — original generated artwork on every planet
- `lib/planetVisuals.ts` — deterministic Visual Genome for all
  1,000,153 base planets + James additions: 24 palette families,
  24 biomes, terrain, atmosphere, sky phenomenon, weather kind,
  day phase, festival, art style, architecture, flora, fauna,
  transport, soundscape, scent, ground feel, ring, 1–3 named
  moons, continent blobs, city-light density, portal hue, ship
  lanes, star density, district scenes, fingerprint + signature.
  Cartoon mood = bold outlines/halftone; horror mood = desaturated
  fog palette; epic/cozy/neon/storybook/cosmic moods distinct.
- `components/PlanetVisualHero.tsx` — SVG hero (nebula, seeded
  stars, continent planet + terminator, ring front/back, moons
  with orbits, portal ring, spaceship lanes, district lights,
  weather layer, labels toggle, pause motion) + `PlanetVisualOrb`
  compact card art. Pure CPU SVG/CSS, no GPU, no external assets,
  no copyrighted designs/lookalikes.
- `components/CharacterPortraitPlus.tsx` — original deterministic
  citizen/character portraits (species/body/face/hair/outfit/
  accessory/pattern/signature effect), every seed different.
- `components/GalaxyCanvas.tsx` — CPU canvas galaxy (spiral
  nebula arms, orbiting mixed planets, portal ring, labels),
  device-power quality tiers (cores/data-saver), pause, static
  under reduced motion, text list fallback with links.
- Wiring: planet detail pages render the detail-plus panel after
  the Credit Pack Store (core first + store prominence preserved);
  registry cards show the visual orb; Mixed Universe surfaces
  (Starquest, TV Worlds) show the galaxy canvas.

### Detail — second generated layer per planet
- `lib/planetDetailPlus.ts` + `components/PlanetDetailPlusPanel.tsx`:
  arrival scene, sensory portrait (sky/sound/scent/ground),
  ecology web (stewardship/migration/conservation mini-quest),
  district postcards, 4 story chapter beats for the planet's own
  mini storyline, Three Hidden Moons clue echo (never reveals a
  location), 4 speech-to-speech story characters with portraits,
  names, dialogue openers and topics, and a Gentle→Mythic
  challenge ladder with safeguards.
- Honest labels: generated combinations + handcrafted flagships;
  preview/detail free; talking/actions cost credits shown first,
  success-only, owner free; browser voice labelled, key-pending
  lanes never faked; horror intensity/reduced-scares/exit kept.

### Accessibility / performance guardrails
- `prefers-reduced-motion` auto-pause, data-saver detection,
  manual pause buttons (44px targets), labels toggle, aria-label
  + caption + text fallback for every visual, no autoplay audio,
  no flashing, contrast-safe white-on-deep-sky text.
- Genome generation measured ~0.01ms/planet (10,000 in 100ms);
  no per-planet assets; shared first-load JS unchanged at
  87.7 kB in production build.

## Verification (local)
- TypeScript typecheck clean; production build passed.
- New `test_dec23_detail_graphics_v28.py` 6 passed + v27 million
  suite = **19 passed** combined.
- Compiled-genome audit: 9,000 sampled planets across all classes
  + new ranges + horror = **9,000 unique fingerprints**, 8,939
  unique signatures; consecutive mixed planets differ
  **12,000/12,000**; 5,000 citizen portraits = 5,000 unique
  fingerprints and visual combinations; cartoon/horror mood
  routing correct on `tv-50001` / `game-50008`.
- Build chunk proof: "District postcards", "Original generated
  artwork", "Pause galaxy" present in production chunks.
- IP/skipped-provider grep clean on all new surfaces (no
  franchise names, no Groq/SambaNova/Pexels/Freesound/DeepL).

## Exact v28 file set (13 paths)
New (7 code/test): `apps/web/lib/planetVisuals.ts`,
`apps/web/lib/planetDetailPlus.ts`,
`apps/web/components/PlanetVisualHero.tsx`,
`apps/web/components/CharacterPortraitPlus.tsx`,
`apps/web/components/GalaxyCanvas.tsx`,
`apps/web/components/PlanetDetailPlusPanel.tsx`,
`apps/api/tests/test_dec23_detail_graphics_v28.py`,
plus this delta doc (8 new total).
Edited (5): `apps/web/components/PlanetDetailClient.tsx`,
`apps/web/components/PlanetRegistryClient.tsx`,
`apps/web/components/MixedUniverseClient.tsx`,
`apps/web/lib/version.ts`, `apps/web/public/sw.js`.

## Approval needed
"Approve GitHub push and deploy v28" — push only the 13 paths
above (8 new + 5 edited), verify Vercel web/API READY,
`/update` + SW v28, counts exactly 1,000,153, visual hero +
detail-plus on sample planets (movie-1, game-50008 horror,
tv-50001 cartoon, app-tool-250153), orb on registry cards,
galaxy canvas on Starquest/TV Worlds, invalid 404, cartoon
80,000 / horror 26,000 totals, pricing/legal, docs 404,
Sovereign denials, Credit Pack Store intact. No checkout/test
charge. Signed-in phone eyeball remains final visual check.

## Phase F fix-sweep checklist (next, per James's sequence)
1. Full sweep: backend per-file suites, web typecheck/build,
   route smoke, counts/genre/cartoon/horror/skill totals,
   search performance at 1,000,153, sitemap shards, 404s.
2. Credits/store audit: every action gated or labelled free
   exception, shortfall store dispatch, client-only tool server
   receipts, pack checkout return paths, locked/owner states.
3. Brain/servers/databases: provider health labels, RAG/canon
   depth, logical store/index budgets, sync/offline/conflict,
   presence/chat/block/report hardening, suite isolation.
4. Graphics/detail QA: signed-in visual pass, mobile spacing,
   reduced-motion/data-saver, contrast, payload/lazy loading,
   flagship/home/studio visual consistency, Gody/Sovereign.
5. Royale human lobby + party voice, FFmpeg.wasm/ONNX only if
   free/safe/size/licence/performance prove out; bots/ghost/CPU
   labels preserved.
6. James steps: HQ sync after review, 16 provider keys + R2/B2
   secure Vercel paste (Brave prepay $0), Stripe Connect,
   Gody voice licence decision, Use AI other-account email.
