# Dec 23, 2026 — Planet Packages + Citizen Mini-Quests depth wave

James directions (6:26 PM, 6:28 PM, 6:30 PM EST): continue building
characters/quests/movie+TV+game themes/mini-games on every planet,
add app features + skills and tool features + skills to planets;
mini-quests on all planets for the citizens; **every citizen has
their own little mini-quest**.

## What shipped (web only, no API/pricing/Stripe changes)

- `apps/web/lib/planetPackage.ts` — deterministic complete package
  for any of the 200,153 planets from its seed:
  - app feature + skills and tool feature + skills (26 app-feature
    variants across classes, 10 tool features; all link to real
    in-app surfaces, core stays front-and-center, never gated)
  - skill chips from the real 66-skill taxonomy (mirror of
    `apps/api/core/tool_skills.py`), genre-mapped so skills match
    the planet theme; app/tool planets use their real sheet labels
  - coherent theme: genre/setting/art style (12 families)/palette/
    ambience/music/culture/festival/weather
  - cast life: home/family/job/hobby/routine per character
  - quest chain: main (26 objective types × 12 villain kinds,
    diplomacy path) + side + emergent; arc label per class
    (scene/episode-season/level/app-task)
  - assigned playable mini-game from 12 new engines (trivia,
    hidden stars, sorting, rhythm, pattern lock, target, number,
    story choice, builder, companion care, maze, hover race) —
    15 engines universe-wide with the existing reaction/memory/word
  - population tier 500+/1,000+/2,500+/5,000+ with 5 districts
  - living encounter rotating by visit day
  - **citizen mini-quest board**: 3 rotating daily quests from
    named citizens (14 kinds: delivery, lost pet, repair, festival
    prep, market help, creature care, teaching, mediation,
    ingredients, lost item, app help, exploration errand, garden,
    story swap); accept = 1 credit `quest_play` via allowlisted
    charge endpoint (idempotent, success-only, owner 0, shown
    before start); completion = stars + friendship + journal
  - **every citizen's own mini-quest**: `citizenIdentity` +
    `citizenOwnQuest` — citizen seed (planet + index) → identity
    (name ≈14,400 combos, job/home/family/personality/hobby/mood/
    district) → personal quest + dialogue; chapter+1 quest after
    completion as their life evolves
- `apps/web/components/PlanetPackagePanel.tsx` — renders package +
  playable mini-game + citizen board + citizen directory
  (browse/search/filter citizens needing help, talk dialogue with
  optional spoken voice, accept/complete, chapter renewal).
  Progress/friendship/journal device-saved this slice (server sync
  queued, labelled in UI).
- Wired into: scene worlds (movie/game detail, now with real
  PlanetCast speech-to-speech instead of text-only cast), TV worlds,
  app/tool directory planet sheet, Magic Pot World, Team Magic
  Avenge, Starwire Prime. Home-galaxy Quest Builder gained citizen
  mini-quest templates.
- Version marker `v2026.12.23 Planet Packages`, service worker v15;
  `/update` rescue unchanged.

## Coverage audit (compiled lib, all seeds)

- 200,153/200,153 planets resolve complete packages;
  missing app feature / tool feature / skills(≥4) / theme / quest
  chain / citizen board / mini-game / population / cast-life = **0**
  in every category.
- Mini-game engines distributed ~16.4k–16.9k planets each (12).
- Citizen board kinds distributed ~42.7k–43.2k each (14 kinds × 3
  per planet). Rotation: board changed next day for 1,000/1,000
  sampled planets.
- Population tiers: 500+ ×90,294 · 1,000+ ×59,975 · 2,500+ ×35,813 ·
  5,000+ ×14,071 → **minimum 265,009,500 citizens universe-wide,
  each with their own chapter-1 mini-quest** (generator model,
  instantiated when met — never claimed handcrafted or
  simultaneously simulated).
- Per-citizen audit (full citizen ranges, sample planets per
  class): 500/500, 1,000/1,000, 2,500/2,500, 5,000/5,000 valid
  quests, 0 invalid; distinct giver+kind+title ≥99% at city scale;
  chapter-2 ids distinct from chapter-1.
- Skills used in synthetic audit: 59/66 (real app/tool sheet labels
  cover more in production).

## Honest limits / next queue

- Generated packages + handcrafted flagships; not 200,153
  handcrafted worlds. Citizen quests are generator combinations
  seeded by identity, not individually authored stories.
- Quest/citizen progress, friendship, journal, chapters persist
  on-device this slice; server sync is the next wave (same queue
  as home galaxy/ship/avatar sync). Credit charges are real
  server ledger actions.
- Real-time multiplayer presence still roadmap; ghost presence
  labelled. Mini-game practice free; citizen quest accept charges
  1 credit; feature actions charge per existing cost table.
- Rules preserved: credits-everything, owner James only
  everything-free, allowances, lapse lockout, no refunds,
  one-of-one marketplace, Sovereign-only finances/users/revenue/
  withdrawals, main-planet creation James-only, public counts
  exact (200,153 unchanged — no catalog inflation).

## Addendum — personal AI brain per character/citizen (6:32 PM)

- `apps/web/lib/characterBrain.ts`: seeded brain profile for every
  citizen (500+/planet), featured cast, and personal character
  (avatar persona/companion/hologram/robot/home-galaxy cast):
  traits, values, quirk, humor, mood, goal/dream/fear, backstory,
  home/family/job/hobby/routine, knowledge scope, speech style,
  original catchphrase, decision style, quest motivation, voice.
  Same citizen → same brain every session (audited byte-identical).
- Activation: citizen brain chat in the directory (1 credit
  `character_brain_chat`, new API allowlist kind, owner 0, shown
  before send) → shared free AI lanes via `/api/assistant/chat`
  with brain context + memory; deterministic in-character engine
  fallback labelled in UI. Greeting/preview talk free.
- Memory deltas (friendship/visits/topics) device-persisted,
  forget-able; server sync queued. Brains deflect owner/finance/
  credit-grant probes; crisis-safe replies.
- Brain profile shown on citizen cards, PlanetCast active
  character, and Ship AI hologram (user customization leads traits).
- Audit: 5,000 citizens, 0 invalid brains, 4,999 distinct
  trait+goal+quirk+catchphrase combos; same question to 50
  citizens → 50 distinct answers. Honest model: personal brain
  profile + activation on interaction, never 500+ simultaneous
  LLM instances per planet.
