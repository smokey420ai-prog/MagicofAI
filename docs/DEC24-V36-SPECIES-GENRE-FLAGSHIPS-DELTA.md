# v36 Delta — Species + Planet-Fit Characters + Character/Genre Research + Eight Flagships + Emblems/Costumes + Story Loot + Checkpoints/Health/Mana/Leveling + Species Homeworlds/Unique Clothing

Date: Dec 24, 2026 (James's stacked directions 12:53–1:08 AM EST)
Status: **LOCAL VERIFIED ONLY — not pushed, not deployed, not live.**
Live remains **v35 Keyless Free AI Everywhere + 4K HD Detail**.
Base count unchanged: **exactly 1,000,153 planets** (250,153 app/tool +
250,000 movie + 250,000 game + 250,000 TV incl. 80,000 TV Cartoon;
26,000 Horror; James-published additions 0). All eight flagships are
flagship slots inside the base. No spending, no keys, no test charges,
no HQ sync.

## What James asked (in order)

1. Monsters, aliens, vampires, fantasy/sci-fi characters; characters
   fit their planets, not just humans; mixed breeds; detailed/cool
   characters and citizens.
2. Storybook-musical, creature-adventure, heartfelt family-animation,
   bright superhero-team and moody guardian-detective planets, "just
   call it something else," genre-similar characters.
3. Our own logos and uniforms/costumes for superheroes and storybook
   characters alike.
4. Story play awards avatar/companion weapons, powers, special skills
   and items picked up through stories/side quests on every planet.
5. Storyline checkpoints; avatar health + mana bars; upgrade bars on
   level-up; everything still costs credits other than James.
6. Orc/goblin/leprechaun/elf/dragon/dragon-humanoid planets; be
   creative; every citizen/character looks different; planet themes;
   clothing different on each citizen/character.
7. Research all character types/genres (fantasy, cartoons, TV, movies)
   and make similar-but-own special characters/citizens per planet,
   all looking different.
8. Heaven planet (angels + God-like ruler, quests), hell planet
   (devil-like ruler, fight demons/ghouls), northern gods planet
   (original counterparts similar to the northern pantheon).

## Species + planet-fit characters (`apps/web/lib/speciesV36.ts`)

- **49 original coined species families**: Terran Human; Velkarin
  Nightfolk (vampire-kind, moon-tea, family-safe); Luparion
  Moonhowlers; Drakhari Emberkin (dragonkin); Sylvaris Star-Elves;
  Faelune Spritefolk; Brammok Deepdelvers; Tinkletop Geargnomes;
  Ghorath Stoneborn (orc-kind); Gribble Market Goblins; Mossback
  Bridgekeepers (troll-kind); Umbragon Shadewings; Zorvani Starfarers
  (aliens); K'Tharr Hivekind; Saurivane Dune Riders; Aquilon Deep
  Singers; Meralune Tidefolk; Centauris Starherders; Faunwick
  Panpipers; Minothane Labyrinth Wardens; Phoenixara Emberwings;
  Gryphane Skyguard; Glooper Slimefolk; Sporeling Mushroom Folk;
  Crystallon Prismfolk; Starwoven Celestials; Voidling Shadehush;
  Spectrelle Lantern Ghosts; Mechanox Robot Citizens; Cyberlyn
  Augmented; Kaijune Gentle Giants; Frostmane Icefolk; Dunewhisper
  Sandfolk; Thornbriar Plantfolk; Mothlume Lanternwings; Owlaris
  Night Scholars; Foxember Tricksterfolk; Bearmount Hearthfolk;
  Runebound Wizardfolk; Knightvale Oathbound; Seasalt Sky-Pirates;
  Gloomfang Cave Monsters; Patchwork Hearth Monsters; Cloverkin
  Luckfolk (leprechaun-kind, original, no mascot/caricature);
  Elderwyrm True Dragons (full dragon citizens); **Aurelune Dawnwing
  Angels; Emberfiend Ashcourt Demons; Cinderghoul Gate Wardens;
  Runestorm Skyborn (northern god-kind original counterparts)**.
- Each family: coined name, plain kind descriptor, realms, body plan
  (biped/quadruped/serpentine/floating/mech/blob), scare label
  (friendly/mild/scary), anatomy feature keys, covering, gait, voice,
  culture, greeting, balanced ability, palette hue, icon.
- Planet-fit mix from genre/setting/subcollection/tags (23 realms);
  humans plurality only on town/non-horror worlds; scary kinds
  suppressed outside horror; horror-leaning kinds suppressed on worlds
  they don't fit (no demons on creature-comedy isles).
- ~29% mixed-ancestry citizens (UI wording; James's "mixed breeds")
  blending two families' features, skin, culture, ability, palette.
- `planetTheme`: species **homeworld** (top share ≥30%), **majority**
  (≥22%) or **mixed-ancestry world**, minority districts named, coined
  theme name/motif/palette applied across citizens, clothing, emblems,
  architecture, props, story, loot, checkpoint shrines (displayed in
  SpeciesPanel; not yet literally re-rendering every subsystem).
- `SpeciesPortrait.tsx`: detailed parametric resolution-independent
  SVG by anatomy/body plan (wings/bat-wings, tails/fins, horns,
  antennae, mushroom cap, halo, 1–3 eyes, beak/snout/fangs/gills,
  scales/fur/feathers/crystal/robot/ghost/slime, claws/hooves).
- `SpeciesPanel.tsx` on **every planet detail**: homeworld banner,
  theme, mix bars, six featured citizens with portrait, emblem,
  anatomy, archetype, personality/gait/voice/culture/greeting/ability/
  quest hook, uniform + unique layered clothing + fingerprints.
- Walkable-scene citizens carry species label/icon; Avatar/Companion
  Creator offers all 49 families + mixed-ancestry blend.

## Character/genre research program (`apps/web/lib/characterResearchV36.ts`)

Research dimensions only: archetype/role, species/body plan,
silhouette/proportions, face/eyes/hair grammar, outfit/uniform layers,
emblem grammar, palette, art/animation style family, personality/
humor/values, generic voice style, powers/skills/tools, home/culture/
job/family, story function, genre/planet/biome fit.

**44 transformed archetype families across 40 genre labels**:
storybook musical/fairy tale (Songbook Royal, Oathbound Road Knight),
creature-comedy adventure (Reluctant Swamp Hero, Wisecrack Sidekick),
heartfelt family emotion animation (Feelings Lantern Guide, Wind-Up
Robot Learner), bright cosmic superhero team (Starshield Captain,
Workshop Armor Inventor, Storm Herald, Garden Powerhouse), noir/moody
guardian detective (Lantern Guardian Detective, Heartbeat Speedster,
Tide-Queen, Fallen-Star Dawn Champion), celestial mythology
(Dawnwing Angel Messenger, Radiant Sovereign), dark mythology
(Infernal Ember Sovereign, Ash Ghoul Warden), northern mythology
archetypes (One-Eyed Storm Sage, Thunder Prince of the Bell-Maul,
Quickgrin Trickster Kin, Bloomshield Love-and-War Guardian,
Fate-Thread Weaver Sister, Aurora Sky-Rider), space opera, cyberpunk,
steampunk, mecha/anime-grammar, kaiju, western, pirate, martial arts,
musical, sports/racing, slice-of-life, mystery, romance,
adult-satire family-safe transform, anime-inspired magical guardian,
underwater, ice, jungle, crystal, horror-lite.

Transformation rules (in code + manual): similar only at broad genre/
archetype/design-grammar level; coined names/species; distinct
silhouettes/faces/hair/outfits/colors/emblems/powers/props/homes; no
lookalike specific TV/movie/cartoon/fantasy characters, near-miss
names, mascots, costumes, logos, hairstyles as trade dress,
catchphrases, voices, homes, plots; no studio/franchise names in UI.
Rejected too-close concepts stay rejected (direct costume/emblem/
silhouette copies, mascot lookalikes, catchphrase lifts, scene
recreations). Every citizen gets a seeded planet-fit archetype shown
in SpeciesPanel; audit saw 44/44 archetypes across sampled planets.
No artwork/text scraped or copied; broad genre knowledge summarized
original.

## Eight original flagship planets (`genreFlagshipsV36.ts` + routes)

Each: core creator studio first, walkable scene, SpeciesPanel, story
loot, checkpoints/health/mana, emblem/costume forge, original cast
(4) with portraits/emblems/uniforms/living faces, villain with kind/
diplomacy/redemption ending, 5 chapters, side quest, citizen minis,
mini-game, Three Hidden Moons clue, Theater tie-in, Credit Pack
Store, nav (Sidebar + BottomNav) and voice routes. Flagship slots
inside exact 1,000,153.

1. **Storybook Crown Kingdom** `/storybook-crown-kingdom` — musical
   storybook kingdom; Songbook Musical Maker → `/music`; Princess
   Liora Songbloom, Sir Bramble Oathshield, Grandmother Tansy Rune,
   Pip Emberwhistle; Baroness Vexalia Thorn bottled the Festival Song
   because never invited — invite her to conduct the moonlight verse.
2. **Moonrise Adventure Isles** `/moonrise-adventure-isles` —
   creature-comedy; Creature Comedy Cartoon Maker → `/cartoons`; Bram
   Mossback, Zibby Quicktongue, Emberlyn Skysong, Captain Una
   Seasalt; Countess Mirella Gloom bottling laughter — unbottleable
   joke ending.
3. **Heartlight Animation Vale** `/heartlight-animation-vale` —
   heartfelt family emotion; Heartlight Family Film Maker → `/videos`;
   Tiko Windheart, Mabel Patchwork, Luma Starwoven, Bloop Junior;
   Forgettery Warden collecting happy memories — housewarming ending.
4. **Starshield Champions City** `/starshield-champions-city` — bright
   cosmic superhero team; Champions Comic & Movie Maker → `/comics`;
   Captain Astra Shieldheart, Milo Gearhart, Thalor Galehorn, Bruna
   Mossmount; Emperor Nullvane switching off the star-shield —
   citizens hold it together ending.
5. **Nightbanner Guardians Metropolis** `/nightbanner-guardians-metropolis`
   — moody guardian-detective; Guardian Detective Story Maker →
   `/stories`; Corvin Nightbanner, Vesper Quickstep, Queen Thalassa
   Tideblade, Solari Dawnkeeper; Madame Misdirection swapping signs/
   memories — honest-illusion stage ending.
6. **Aurelion Empyrean — Heaven Planet** `/aurelion-empyrean` (voice:
   "heaven planet") — radiant cloud cities, dawn gates, choir
   terraces, libraries of light; **The Radiant Sovereign** (fictional
   supreme celestial ruler — respectful fictional treatment, not a
   claim about any real faith, no scripture, no mockery), Seraphine
   Dawnwing messenger angel, Guardian Micah Lightshield, Healer
   Rafaela Sunhands; quests of kindness/healing/rescue/forgiveness;
   Gloom Herald dimming gates — redemption ending, Sovereign thanks
   it. Dawnlight Blessing & Story Maker → `/stories`. Seeded mix:
   Aurelune angels majority 29%.
7. **Emberfall Abyss — Hell Planet** `/emberfall-abyss` (voice: "hell
   planet") — volcanic obsidian cities, ember rivers, ash storms,
   portal customs; **Lord Ashvarok, Infernal Sovereign** (fictional
   devil-like ruler), Vexalia Embergrin bargain-broker, Old Cinderjaw
   ghoul warden, Pell Ashgarden redemption gardener; cartoon magic
   duels with demons/ghouls, rescue stranded travelers, close ash
   portals; Portal Thief villain — expose + honest-work redemption.
   No gore/torture/explicit/real occult instructions; horror-labelled,
   opt-in scary, reduced scares, instant exit. Ember Duel & Bargain
   Story Maker → `/stories`. Seeded mix: Emberfiend demons homeworld
   30%, Cinderghoul wardens 16% (angel minority district 14% reads as
   rescue-mission presence).
8. **Valstorm Reach — Northern Gods Planet** `/valstorm-reach`
   (voice: "northern gods planet") — aurora fjords, rune halls,
   original cosmic storm-tree; original counterparts: **Hrafnvald
   One-Eye** storm sage, **Sigurd Stormcaller** thunder prince of the
   bell-maul, **Fenrik Quickgrin** trickster, **Astrid Bloomshield**
   love-and-war guardian, fate-weaver sisters + aurora sky-riders in
   story; root-dragon withering the storm-tree — story-feast tribute
   diplomacy ending. Coined names/emblems/costumes/weapons/quests; no
   copied movie/game versions. Saga & Rune Tale Maker → `/stories`.
   Seeded mix: Runestorm Skyborn homeworld 36%.

IP grep (backend test): no studio/franchise/character names in UI
files incl. northern-god proper names; broad genre/mythology
archetypes only.

## Original emblems/logos + uniforms/costumes (`emblemCostumeV36.ts`)

16 emblem shapes × 16 glyphs, seeded name/palette/ring style/negative
space/fingerprint; costume generator with 8 wardrobe variants
(hero battle, civilian, stealth, formal, festival, work, rain,
storybook ball), cape/mask/material/trim/boots/belt/emblem placement,
**unique layered clothing** (top/bottom/hat/gloves/jewelry/pattern +
clothing fingerprint), species fit (wing slits, tail openings, horn
rests, fin panels/gill vents, antennae caps, hoof guards, claw tips,
crystal windows, mushroom rain hood). `EmblemBadge` SVG;
`EmblemCostumeForge` on flagships + Avatar Creator: preview free,
generate/save/export PNG 1024×1024 (HD, not labelled 4K) 1 credit
each via `emblem-forge`/`costume-forge` server receipts, trademark
blocked-word check, 24 on-device loadouts, one-of-one marketplace
90/10 note (publish flow not yet in forge; save is on-device).

## Story loot (`storyLootV36.ts` + `StoryLootPanel.tsx`)

Every planet + flagship: six-item seeded loot table across main
chapter / side quest / citizen mini-quest / exploration pickup /
boss-rival arc / mini-game; categories weapon, power, skill, armor,
costume, emblem, companion, consumable, relic, ship, home, material,
key; rarity Common→Mythic transparent, guaranteed story rewards,
claim-once anti-farm, avatar/companion pickup + companion fetch free,
equip/learn free, craft/upgrade 1 credit (`loot-upgrade`, `loot-craft`
receipt also registered), powers/skills account-bound, designated
unique tradable one-of-one 90/10, no gambling/paid loot boxes/
pay-to-win. Honest limits: claim buttons grant panel loot directly
(not yet verified against chapter completion state); inventory
on-device localStorage, not yet server-validated/account-synced;
trading/listing/material crafting not implemented beyond upgrade
receipt.

## Checkpoints + health/mana + leveling (`storyProgressV36.ts`)

Every planet + flagship: 8 checkpoint shrines (Prologue Shrine →
Resolution Epilogue Shrine), avatar + companion HUD health bars
(health) and mana bars (powers fuel), XP/level bars, numbers/icons/
progressbar aria, stat-point upgrades max health +20 / max mana +15
(free earned), chapter play 1 credit (`story-checkpoint`) with
first-time XP and duplicate-XP protection, power use 1 credit +
15 mana (`power-use`), keeper healing 1 credit (`heal-service`),
free short-rest regen, family-safe encounter + checkpoint respawn at
60%. Resume/stat choices included free — never double-charged.
Honest limits: progress on-device localStorage (no account sync/
anti-cheat yet); panel layer not yet bound to walkable-scene position/
quest state/enemy-party bars/status effects; owner bars show finite
values with 0-credit receipts (no special infinite-bar UI yet).

## Credits

Everything still costs credits other than James (owner always 0,
free/unlimited). Ambient species/archetype life, loot pickup/equip/
learn, checkpoint resume and earned stat choices free as described;
talk/quest/create/customize, emblem/costume generate/save/export,
loot craft/upgrade, chapter/power/healing 1 credit shown first,
success-only, idempotent receipts; insufficient opens that world's
Credit Pack Store; packs never raise allowance; no refunds.

## Audit (4,000 sampled planets × 3 citizens, all classes/genres)

- Species families 49, seen **49/49**; archetypes 44, seen **44/44**
  across 40 genre labels.
- Non-human **97.0%**, mixed-ancestry **28.9%**.
- Unique citizen fingerprints **12,000/12,000**; unique clothing
  fingerprints **12,000/12,000**; unique emblems **12,000/12,000**.
- World kinds: homeworld 1,823; majority 1,207; mixed 970.
- Consecutive planet theme/majority differ **3,980/3,999**.
- Loot: 24,000 items, unique **24,000/24,000**; rarity Common 42.3%,
  Uncommon 25.4%, Rare 17.7%, Epic 9.9%, Legendary 3.6%, Mythic 1.1%.
- Flagship mixes verified on-theme (Heaven angels 29% majority; Hell
  demons 30% homeworld + ghouls 16%; Valstorm runestorm 36%
  homeworld; Starshield starwoven-majority; Heartlight patchwork
  homeworld 37%).

## Verification

- Backend isolated suites: **v36 12 passed**, v35 keyless 12, v33/v34
  credits/stories 6, theater/agent-org 12, v31/v32 full scan 7 —
  **49 passed** total (`.venv-api/bin/pytest`, per-file isolation).
- Web `tsc --noEmit` clean.
- Production build pass: all 8 flagship routes present (166–167 B
  page, 179 kB first load), shared first-load JS **87.7 kB**
  unchanged. No ESLint config in repo; lint not claimed.
- Version markers: `APP_VERSION v2026.12.24-species-genre-flagships-v36`,
  SW `v36-2026-12-24-species-genre-flagships`, Manual v4 (species,
  research program, story-loot, checkpoints/health/mana, eight
  flagships incl. heaven/hell/northern gods chapters).
- Not done: signed-in phone eyeball, live deploy check, real credit
  charge, production provider call. Generated seeded detail +
  handcrafted flagships; LOD honest — not hand-authored citizens.

## Files

New: `apps/web/lib/speciesV36.ts`, `characterResearchV36.ts`,
`genreFlagshipsV36.ts`, `emblemCostumeV36.ts`, `storyLootV36.ts`,
`storyProgressV36.ts`; `apps/web/components/SpeciesPortrait.tsx`,
`SpeciesPanel.tsx`, `GenreFlagshipClient.tsx`, `EmblemBadge.tsx`,
`EmblemCostumeForge.tsx`, `StoryLootPanel.tsx`,
`StoryProgressPanel.tsx`; route pages for the 8 flagships under
`apps/web/app/(user)/`; `apps/api/tests/test_dec24_v36_species_flagships.py`;
this delta.
Edited: `PlanetDetailPlusPanel.tsx`, `planetScene.ts`,
`AvatarMovementStage.tsx`, `fineDetailV31.ts`,
`AvatarCompanionCreatorClient.tsx`, `Sidebar.tsx`, `BottomNav.tsx`,
`voiceCommands.ts`, `manual.ts`, `version.ts`, `public/sw.js`,
`apps/api/routers/tools.py` (receipts: emblem-forge, costume-forge,
loot-craft, loot-upgrade, story-checkpoint, power-use, heal-service),
v33/v34 + v35 test version markers.

## Approval ask

James: **"Approve GitHub push and deploy v36"** — then push exact v36
file set only, verify Vercel web/API READY at exact commit, `/update`
+ SW v36, exact 1,000,153 counts, flagship routes/species/loot/
checkpoint bundle evidence, manual chapters, invalid-planet 404,
pricing/legal/refunds, docs 404, Sovereign denials, Theater intact.
No checkout/test charge/spending/keys/HQ sync. Signed-in eyeball:
species panels/portraits/clothing/archetypes, eight flagship scenes/
cast/emblems (incl. Radiant Sovereign, Lord Ashvarok, Hrafnvald/
Sigurd), forge generate/save/export, loot claim/equip/upgrade,
checkpoint HUD/level upgrade, manual summon test.
