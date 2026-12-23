# Dec 23, 2026 — Deep Detail + Magic of AI Multiverse rename + Uniqueness

James directions (6:44–6:47 PM EST): more detail/features/skills in
everything incl. characters/citizens, then completely build/polish
app+website with lots of detail in each character/citizen/planet;
"really really good details in everything" and call it
**Magic of AI Multiverse**; each planet/character/citizen different
than the last.

## Rename: Magic of AI Multiverse

- 320 occurrences across 147 web files renamed: browser title/meta/
  OG/Twitter, PWA manifest (`name` = Magic of AI Multiverse,
  `short_name` install label = Magic Multiverse, description updated
  to 200,153 planets), sign-in/register, home, pricing/FAQ/legal/
  terms/refunds/creator terms, help/support, studios/worlds/Starwire
  copy, Gody/Sovereign/hologram dialogue references in web copy.
- API user-facing strings: APP_NAME, welcome/reset email subjects,
  creator commission terms title, promo APP_NAME/share title, owner
  assistant title.
- Audit: zero standalone "Magic of AI" remaining in web
  app/components/lib/public user-facing code. Exceptions by design:
  URLs/domain/repo/Stripe IDs unchanged (no spending), historical
  docs/deltas, internal API comments/brain knowledge, legal entity.
- HQ inside Muse: public-only update queued to show James before
  sync (agents cannot sync public link).

## Phase 1 — deep detail everywhere

- `apps/web/lib/deepDetail.ts`: deterministic seeded deep detail.
  - Citizen/character: species/build/face/hair/eyes/skin/pattern/
    outfit layers/accessory/signature effect/art-coherent look,
    voice, home address/rooms/decor/household, family tree (3),
    relationships (3 with states), 6-phase daily schedule,
    profession rank/level + 4 skills with levels + teaches,
    inventory, pet, emotes, dialogue topics, reputation.
  - Planet: district-by-district guide with landmarks, landmarks,
    biomes, creatures, flora, climate/seasons/day cycle, culture/
    language/greeting/kindness law, history beats, economy,
    institutions, factions/guilds, festival calendar, collectibles,
    photo/movie spots, transport, arrival moment.
  - More features: +12 app-feature and +8 tool-feature variants
    (Comics, Cartoons, CGI Stage, Character Atelier, Learning
    School, Social Maker, App Builder Dock, Wallpapers, Voice
    Booth, Story Desk, Games Port, Marketplace Stall; Planning,
    Memory Vault, Projects, RAG Shelf, Rewards Ledger, Discover
    Radar, Business Desk, Rig Lab) — each planet surfaces 3 extra
    app + 2 extra tool features linking real routes, on top of its
    existing app+tool feature pair.
  - Skill depth: learning paths for planet skills — sub-skills by
    taxonomy group, 4 levels (Spark→Maker→Guide→Master), citizen-
    teacher learn quest per skill.
- `apps/web/components/PlanetDeepGuide.tsx`: deep planet guide +
  extra features + skill paths + featured cast deep profiles;
  per-citizen "Deep profile" toggle in citizen directory with
  uniqueness fingerprint. Wired via PlanetPackagePanel into scene
  worlds, TV worlds, app/tool planet sheet, Magic Pot World, Team
  Magic Avenge, Starwire Prime.

## Uniqueness engine (different than the last)

- Fingerprints: planet fingerprint (class/genre/landmarks/biomes/
  economy/culture/arrival) and citizen fingerprint (identity +
  appearance + home + pet + voice) shown in UI.
- Audit (compiled libs): citizens 5,000/5,000 fingerprints unique
  on a city planet; full names 4,243/5,000 unique (name repeats
  always differ in full identity); back-to-back same
  job+personality+quest-kind = 0; global sample 100 planets × 50
  citizens = 5,000/5,000 fingerprints unique.
- Planets sampled 5,000 across classes: 5,000/5,000 fingerprints
  unique; consecutive planets differ in class/theme 4,999/4,999,
  mini-game 4,610/4,999, palette 4,599/4,999.
- Citizen detail audit: 5,000 citizens, 0 invalid, 5,000 distinct
  full-detail combos, 4,242 distinct looks; deterministic
  byte-identical regeneration. Planet sample 2,000: 0 invalid,
  2,000 distinct deep combos, all 20 extra-feature variants used.
- Featured cast sample fingerprints all distinct.

## Phase 2 — complete build/polish pass (this wave)

- Version marker `v2026.12.23 Deep Detail`, service worker v16,
  `/update` rescue preserved. TypeScript clean, production build
  passes (150 pages). Accessibility already present verified:
  skip-link, main landmark, aria labels/expanded/live regions on
  new sections, 44px+ touch targets, reduced-motion-safe (no
  required animation), mobile-first grids.
- Honest limits: generated deep-detail combinations + handcrafted
  flagships (not 200,153 hand-authored worlds); quest/friendship/
  journal/brain memory still on-device this slice — server sync +
  real-time multiplayer presence remain next infrastructure wave,
  ghost presence labelled, never faked. Full legacy smoke suite
  not rerun; targeted audits + build + live checks this wave.
- Rules preserved: 200,153 exact (no inflation), credits actions
  cost shown/success-only, James only everything-free, allowances,
  lapse/trial lockout, no refunds, one-of-one marketplace
  (non-app 100% seller credits, app/website 90/10), Sovereign-only
  finances/revenue/users/withdrawals, main-planet creation
  James-only, home galaxy 15/3/2 invite-only, personal block
  invisibility, original IP only, free/cloud, no spending.
