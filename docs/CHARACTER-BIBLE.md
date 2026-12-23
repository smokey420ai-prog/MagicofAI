# Magic of AI Character Bible

James (Dec 23, 2026 5:38 PM EST): "Design the characters for each
planet yourself and give them your own names." Full creative
authorship with responsibility: every character is a Magic of AI
original — name, design, personality, voice. No famous character,
celebrity, film/game/book/anime or trademarked names, and no
near-miss spellings, in UI or presets.

## Naming & design system
- Featured casts are handcrafted: pronounceable coined names with
  surname/title/epithet fitting planet culture + role + personality
  (storybook for Magic Pot World, heroic-cosmic for Team Magic
  Avenge, dreamy-galaxy for studios/center galaxy).
- Procedural citizens (PlanetCast.tsx): deterministic seeded
  generation per planet — 32 first names × 20 surnames × 16 species
  × 12 style families × 10 roles × traits/effects/outfits/
  accessories/voice profiles. Same planet always regenerates the
  same cast; names unique within planet (guard loop); cast shares
  the planet's art-style family with per-character variation, so
  worlds feel culturally distinct.
- Style families (12): Soft Cinematic Storybook, Clay-Sculpted
  Tale, Watercolor Tale, Neon Cosmic, Crystal Prism, Retro Cartoon,
  Steampunk Brass, Forest Spirit, Ocean Pearl, Candy Nebula,
  Paper-Cut Collage, Voxel Quest.
- Role balance per planet: Guide & Host, Maker & Crafter, Helper &
  Tutor, Explorer & Scout, Keeper & Librarian, Merchant & Creator,
  Guardian & Safety Keeper, Musician & Storyteller, Engineer &
  Fixer, Dreamer & Quest Giver (3–5 directory planets, 7–10
  featured/studio/movie/game worlds).
- Each character: species/body, portrait palette, outfit,
  accessory, signature effect, traits, greeting, voice profile
  (pitch/rate/label), speech-to-speech with transcript/text
  fallback, befriend/recruit, family-safe defaults, crisis-safe
  completion, no owner/workforce/financial access.

## Featured cast — Magic Pot World (8, storybook cinematic)
| Name | Role | Voice |
|---|---|---|
| Headmistress Luma Starwell | Head of academy, quest giver | warm, wise |
| Professor Thistledown | Potion master, tutor | dry, kind |
| Madame Quillfeather | Enchanted librarian | hushed, theatrical |
| Keeper Bramble | Creature garden keeper | gentle rumble |
| Rival Rowan | Friendly rival student | cocky, good-hearted |
| Willa the Wisp | Friendly spirit guide | echoing giggle |
| Shopkeeper Sorrel | Village market potions & robes | cheerful haggle |
| Groundskeeper Gulliver | Sky-race coach, ship dock master | booming laugh |

Houses (original star virtues): House Comet (courage), House
Nebula (curiosity), House Tidepool (kindness), House Emberwood
(creativity). Spells original: Lumora, Bubblina, Featherfall,
Echochime, Bloomara, Snugwarm.

## Featured cast — Team Magic Avenge (10, heroic cosmic)
| Name | Role | Power / voice |
|---|---|---|
| Captain Aurora Vale | Team captain | Starlight shield, rally call · bold, warm |
| Professor Gizmo Hart | Inventor | Tech armor, gadget drones · fast, witty |
| Tova Thunderpeak | Thunder guardian | Storm hammer of the sky forge · booming laugh |
| Doctor Lumen | Mystic | Portal rings, time echoes · calm, mysterious |
| Wren Arrowood | Archer scout | Trick star-arrows · dry, loyal |
| Bruno Boulderheart | Powerhouse | Gentle giant strength · soft rumble |
| Captain Comet Reyes | Cosmic traveler | Starship + blasters · cocky, kind |
| Pip Starling | Young hero | Star-silk swings · eager, funny |
| The Shard Collector | Villain | Seeks Star Shards to unmake galaxies · velvet menace |
| Elder Starforge | Mentor | Forges hero gear from starlight · ancient warmth |

## Center galaxy + studios
- Gody: realistic cinematic wizard flagship guide (owner direction).
- Sovereign Steward: James-only owner personal assistant.
- Starquest Nexus: 10,240-character registry (64 featured leads +
  10,176 citizens, unique names audited 10,240/10,240, 16 roles,
  16 species, 12 style families, ~160 per internal game planet).
- Studio/world casts 7–10 featured each; directory planets 3–5.
- Audited totals (prior wave): 49,725 directory planets with cast,
  missing 0, 198,886 directory characters; featured/studio casts
  on top. Scene worlds (100,000 generated) carry 3–5 cast each by
  the same seeded system.

## Uniqueness & collision audit
- Featured Magic Pot + Team Magic Avenge casts: 18 names, 18
  unique, 0 duplicates (script-extracted from components).
- Procedural sample (prior wave): 1,344 planets, 0 within-planet
  duplicate character names; all 12 style families present.
- Trademark grep clean in featured components (no film/book/game
  titles, character/house/spell names). User-created names
  moderated against famous-character lists in Avatar Creator and
  ship naming.
- Roadmap: owner-panel character search/counts, full-registry
  duplicate sweep across scene-world citizens, character quest
  chains per featured planet.

## Villains (original roster + generator)
Featured: The Shard Collector + Masked Ruler (Team Magic Avenge),
Rival Rowan + tournament rivals (Magic Pot World), center-galaxy
nemesis arc (Starquest). Procedural per planet: 12 villain types
(Trickster, Collector, Corrupted Guardian, Rival Champion, Shadow
Echo, Greedy Merchant, Rogue Robot, Storm Spirit, Puzzle Keeper,
Jealous Creator, Cosmic Tyrant, Misunderstood Creature) × 3 coined
names each = 36 named villain personas, seeded per planet with
motivation/weakness/boss pattern; 26 quest objective types
(rescue→boss battle) combined with 12 quest themes × 3 mini-game
engines so objective+villain+mechanic differ across planets.
Family-safe sparkle duels with diplomacy/trickery alternatives,
redemption paths for corrupted/misunderstood villains, team roles
(shield/healer/scout/speaker), solo always completable.
