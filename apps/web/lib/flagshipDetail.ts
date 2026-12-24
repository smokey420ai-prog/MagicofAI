/* v20 flagship handcrafted depth (Dec 23, 2026).
 * Original Magic of AI Multiverse lore only. These records deepen the
 * seven named flagships without changing the exact 1,000,153 base count.
 * Generated planet/citizen systems remain labelled as generated; the
 * scenes, districts and cast beats below are handcrafted flagship text. */

export type FlagshipId =
  | "magic-pot-world"
  | "team-magic-avenge"
  | "magic-royale"
  | "starwire-prime"
  | "oracle-lantern"
  | "starquest-nexus"
  | "three-stars";

export interface FlagshipDetail {
  id: FlagshipId;
  name: string;
  arrival: string;
  sensory: string;
  districts: { name: string; detail: string; route: string }[];
  castMoments: { who: string; moment: string; teaches: string }[];
  quest: { title: string; hook: string; diplomacy: string; reward: string };
  miniGame: { title: string; how: string; accessibility: string };
  lore: string;
  network: { label: string; href: string }[];
  honesty: string;
}

export const FLAGSHIP_DETAIL: Record<FlagshipId, FlagshipDetail> = {
  "magic-pot-world": {
    id: "magic-pot-world",
    name: "Magic Pot World",
    arrival:
      "Your sky-boat docks through lavender cloud, potion bubbles rise like slow lanterns, and Willa the Wisp circles your companion once before pointing toward the Great Hall.",
    sensory:
      "Cinnamon steam, rain on slate, distant sky-race bells, and corridors that smell faintly of mint, parchment and warm honey.",
    districts: [
      { name: "Potion Towers", detail: "Color-changing chimneys, ingredient balconies and Professor Thistledown's safety-first brewing balconies.", route: "Step-free lift from Sky Dock · 4 min" },
      { name: "Enchanted Library", detail: "Whispering shelves, map tables and Madame Quillfeather's citation lanterns for every spell claim.", route: "Quiet route via Cloister Garden · 6 min" },
      { name: "Creature Gardens", detail: "Mooncalf meadows, singing ponds and Keeper Bramble's rescue pens for gentle sky creatures.", route: "Lantern path · 5 min" },
      { name: "Village Market", detail: "Sorrel's robe-and-potion stall, student craft booths and festival bunting over cobbled star lanes.", route: "Sky-boat shuttle · 3 min" },
    ],
    castMoments: [
      { who: "Headmistress Luma Starwell", moment: "She asks what kind of creator you want to become, then remembers your answer at the celebration.", teaches: "Goal setting and reflection" },
      { who: "Rival Rowan", moment: "Rowan challenges you to a potion-timing duel, then quietly shares the stirring rhythm if you lose twice.", teaches: "Practice, humility and rematch etiquette" },
      { who: "Keeper Bramble", moment: "A shy cloud-fox hides behind Bramble until your companion sits down and waits.", teaches: "Creature care and patience" },
    ],
    quest: {
      title: "The Library's Missing Moon Page",
      hook: "A page that predicts festival weather has fluttered into the creature gardens, and every house wants credit for finding it.",
      diplomacy: "Interview each house, compare footprints and ink, then let all four houses present the page together.",
      reward: "Moon Page bookmark, library friendship and a festival weather forecast for your home galaxy.",
    },
    miniGame: {
      title: "Potion Timing Rings",
      how: "Tap, click or press Space when each ingredient ring crosses the golden stir line; three calm rounds build a safe color-change brew.",
      accessibility: "Large targets, captions for every chime, no flashing, and a no-timer practice mode.",
    },
    lore: "The academy was founded by four traveling makers who disagreed about everything except one rule: wonder must be shared, checked and made safe enough for beginners.",
    network: [
      { label: "Oracle Lantern research", href: "/search-planet" },
      { label: "Starwire festival screens", href: "/starwire" },
      { label: "Home Galaxy builder", href: "/my-galaxy" },
    ],
    honesty: "Handcrafted flagship scene layer over the generated citizen/package systems; the Potion Lab and Spellbook core stays usable without quest gating.",
  },
  "team-magic-avenge": {
    id: "team-magic-avenge",
    name: "Team Magic Avenge",
    arrival:
      "Your ship crosses a ring of rescue beacons as Captain Aurora Vale opens a comm channel: “Good timing. The city needs builders as much as heroes today.”",
    sensory: "Warm metal, rain-polished sky bridges, distant forge bells and the clean ozone smell after a shield test.",
    districts: [
      { name: "Hero Headquarters", detail: "Mission table, training decks, memorial garden and a public rescue-status wall.", route: "Dock lift · 3 min" },
      { name: "Forge of Stars", detail: "Citizen smiths turn reclaimed sky-metal into shields, tools and neighborhood repair kits.", route: "Forge tram · 7 min" },
      { name: "Jungle Shrine", detail: "Ancient star-root guardians protect a shard vault beneath bioluminescent canopy.", route: "Guided canopy walk · 9 min" },
      { name: "Portal Plain", detail: "Evacuation lanes, field kitchens and team rally circles prepared before any battle begins.", route: "Rescue shuttle · 5 min" },
    ],
    castMoments: [
      { who: "Captain Aurora Vale", moment: "Aurora assigns roles by strengths, not fame, and checks that every citizen district has an evacuation buddy.", teaches: "Team leadership and planning" },
      { who: "Tova Thunderpeak", moment: "Tova turns a broken lightning rod into a festival power source after the storm passes.", teaches: "Repair, reuse and calm under pressure" },
      { who: "The Shard Collector", moment: "The Collector offers a shortcut that would save one district by abandoning another; the team must answer together.", teaches: "Ethics, negotiation and consequences" },
    ],
    quest: {
      title: "Rebuild Before the Victory Parade",
      hook: "The armada is gone, but three neighborhoods need bridges, lights and a working market before celebration can mean anything.",
      diplomacy: "Let district councils choose repair order, publish the plan on Starwire, and invite former rivals to crew the work teams.",
      reward: "Rebuilder emblem, Hero Forge material pack and citizen friendship across three districts.",
    },
    miniGame: {
      title: "Shield Timing Relay",
      how: "Raise shields in sequence to protect repair crews from falling sparks; teammates and companions can cover different lanes.",
      accessibility: "Color-plus-shape cues, adjustable speed, captions, and solo AI teammate assistance clearly labelled.",
    },
    lore: "The team keeps a Hall of Helpers beside its trophy wall, because the planet's founding charter says rescue and rebuilding count as heroic acts equal to battle.",
    network: [
      { label: "Magic Royale training", href: "/magic-royale" },
      { label: "Starwire rescue board", href: "/starwire" },
      { label: "Ship AI crew bay", href: "/ship-ai" },
    ],
    honesty: "Original hero-team flagship; battle opponents and assists are game systems, while real-user co-op follows the live presence rules and is never faked.",
  },
  "magic-royale": {
    id: "magic-royale",
    name: "Magic Royale AI",
    arrival:
      "Drop bells ring over a rotating island while Madame Mirage announces the map, the weather and the family-safe rule: outplay, outbuild, outlast — nobody gets humiliated.",
    sensory: "Crystal grass under boots, candy-nebula wind, distant build chimes and the low hum of the Nebula Collapse ring.",
    districts: [
      { name: "Crystal Forest", detail: "Reflective trees, hidden star chests and quiet lanes for careful rotations.", route: "Drop lane A" },
      { name: "Neon Ruins", detail: "Vertical loot towers, grapple points and build-heavy final circles.", route: "Drop lane B" },
      { name: "Sky Islands", detail: "Wing routes, bounce blooms and high-risk legendary crates.", route: "Drop lane C" },
      { name: "Training Range", detail: "Captain Comet's target, build and movement drills with personal bests.", route: "Always open from lobby" },
    ],
    castMoments: [
      { who: "Madame Mirage", moment: "Mirage narrates clever plays, not eliminations, and reminds spectators to cheer good sportsmanship.", teaches: "Commentary and kindness" },
      { who: "Captain Comet", moment: "Comet breaks a losing replay into one fixable habit instead of a lecture.", teaches: "Deliberate practice" },
      { who: "Sprocket", moment: "The loot keeper explains exactly what every item does before a match; no mystery paid power.", teaches: "Fair loadouts" },
    ],
    quest: {
      title: "Season of the Kind Champion",
      hook: "Win placement points, rescue training bots, build shelters for spectators and finish a match without taunting anyone.",
      diplomacy: "Form a temporary truce to escape the collapsing ring, then settle placement in the final build duel.",
      reward: "Kind Champion banner, arena friendship and a cosmetic trail; no pay-to-win stats.",
    },
    miniGame: {
      title: "Starlight Build Sprint",
      how: "Build a wall, ramp and lookout against the clock, then defend a training crystal from spark drones.",
      accessibility: "Aim assist, remappable-style large buttons, reduced screen shake, captions and colorblind-safe ring cues.",
    },
    lore: "The arena was built from retired festival stages so every season can rebuild the island without destroying a living planet.",
    network: [
      { label: "Starquest Nexus hub", href: "/starquest" },
      { label: "Team Magic Avenge", href: "/team-magic-avenge" },
      { label: "Avatar creator", href: "/avatar-creator" },
    ],
    honesty: "Opponents are labelled AI bots in the current slice. Human lobbies and party voice ship only if a free, safe transport proves out; stranger voice stays off by default.",
  },
  "starwire-prime": {
    id: "starwire-prime",
    name: "Starwire Prime",
    arrival:
      "Your ship passes beneath the Ticker Ring as screens welcome new explorers, announce a citizen festival and point to the Universal Published Index.",
    sensory: "Warm plaza stone, camera-bot chimes, paper programs, roasted moon-nuts and a thousand soft screen glows.",
    districts: [
      { name: "Mega-Screen Plaza", detail: "Universe counts, featured planets, event countdowns and opt-in top-user monuments.", route: "Central dock · 2 min" },
      { name: "Creator Showcase Hall", detail: "Published apps, songs, films, quests, ships and designs with creator attribution and provenance.", route: "Portal Ring east · 4 min" },
      { name: "Press Studios", detail: "News Studio desks, interview booths, fact-check library and youth reporter classroom.", route: "Ticker Tower lift · 5 min" },
      { name: "Archive Vault", detail: "Sold one-of-one items remain as provenance records, clearly marked not purchasable.", route: "Quiet archive route · 6 min" },
    ],
    castMoments: [
      { who: "Anchor Nova Quill", moment: "Nova reads corrections on air before headlines, modelling how trustworthy news behaves.", teaches: "Media literacy" },
      { who: "Camera Bot Pip", moment: "Pip asks permission before filming your avatar and blurs bystanders who opt out.", teaches: "Consent and privacy" },
      { who: "Rumor Trickster", moment: "The Trickster spreads a harmless but false festival time; citizens must trace the original source.", teaches: "Verification before amplification" },
    ],
    quest: {
      title: "Trace the Ticker Rumor",
      hook: "Three screens show three different festival times. Interview citizens, inspect timestamps and publish a correction.",
      diplomacy: "Give the Trickster a supervised comedy slot if they help correct every screen they confused.",
      reward: "Verified Reporter badge, News Studio template and citizen trust.",
    },
    miniGame: {
      title: "Source Detective",
      how: "Match claims to sources, spot missing dates and choose which headline the evidence actually supports.",
      accessibility: "Text-first mode, no countdown pressure, screen-reader labels and high-contrast cards.",
    },
    lore: "Starwire's first screen was a hand-painted board outside a dock cafe. Its charter still requires corrections to be as visible as mistakes.",
    network: [
      { label: "Universal planet browser", href: "/planets" },
      { label: "Oracle Lantern sources", href: "/search-planet" },
      { label: "Marketplace", href: "/marketplace" },
    ],
    honesty: "Top-user and activity screens use real opt-in/public data only. Private home galaxies, finances, revenue and all-users data never appear here.",
  },
  "oracle-lantern": {
    id: "oracle-lantern",
    name: "Oracle Lantern",
    arrival:
      "A lantern of indexed starlight unfolds into district signs: Library of Web, News Observatory, Image Nebula, Video Vista and Scholar Towers.",
    sensory: "Old paper, rain on glass domes, soft keyboard rain, telescope gears and tea from the citation cafe.",
    districts: [
      { name: "Library of Web", detail: "Cited answers, source trails, saved collections and librarians who show their work.", route: "Lantern steps · 2 min" },
      { name: "News Observatory", detail: "Time-filtered headlines, correction notices and side-by-side source comparison.", route: "Observatory lift · 4 min" },
      { name: "Image Nebula", detail: "Licensed stock, generated-image tools and attribution cards on every result.", route: "Gallery tram · 5 min" },
      { name: "Video Vista", detail: "Stock video, animated render tools and CPU Studio presets with honest render labels.", route: "Vista deck · 5 min" },
    ],
    castMoments: [
      { who: "Chief Librarian Sable Index", moment: "Sable answers with three sources, one uncertainty and a better follow-up question.", teaches: "Research and citations" },
      { who: "Oracle Ivo Lantern", moment: "Ivo refuses to pretend a guess is a fact and labels confidence in plain language.", teaches: "Epistemic honesty" },
      { who: "Archivist Mina Vale", moment: "Mina shows how a photo's licence and creator travel with every download.", teaches: "Attribution and copyright" },
    ],
    quest: {
      title: "The Claim With No Birthday",
      hook: "A viral claim has no date, author or original source. Trace it through archives before the Misinformation Trickster amplifies it.",
      diplomacy: "Publish a calm correction with the Trickster's audience invited to inspect the evidence themselves.",
      reward: "Citation Lantern cosmetic, research friendship and a saved source collection template.",
    },
    miniGame: {
      title: "Keyword Constellation",
      how: "Connect better search terms, filters and source types to narrow a vague question into a reliable answer.",
      accessibility: "Keyboard and touch play, spoken prompts optional, no tiny drag targets.",
    },
    lore: "Every lantern on the planet carries a tiny brass plate: “A source you can inspect beats a certainty you cannot.”",
    network: [
      { label: "Starwire corrections desk", href: "/starwire" },
      { label: "Planet browser", href: "/planets" },
      { label: "Galaxy Workbench", href: "/workbench" },
    ],
    honesty: "Search lanes are labelled by real provider availability; key-pending lanes and degraded fallbacks are shown honestly. Image/video modes appear only when a real lane serves them.",
  },
  "starquest-nexus": {
    id: "starquest-nexus",
    name: "Starquest Nexus",
    arrival:
      "Portal rings bloom over the center-galaxy hub as your avatar, companion and ship crew sync into one journey board.",
    sensory: "Warm arcade light, nebula rain on glass, distant race engines and the hum of sixty-four district portals.",
    districts: [
      { name: "Avatar Atelier", detail: "Forms, outfits, effects, emotes and companion fitting rooms with saveable looks.", route: "Hub ring west · 3 min" },
      { name: "Quest Colosseum", detail: "Generated quest board, boss practice, guild rally circles and Three Stars rumor desk.", route: "Hub ring north · 4 min" },
      { name: "Creator Workshop", detail: "Publish rooms, quests, items and episodes into the Starwire index with moderation.", route: "Hub ring east · 4 min" },
      { name: "Shipwright Dock", detail: "Fifty prebuilt ships, build-your-own bay, robot crew stations and hologram assistant fitting.", route: "Dock lift · 6 min" },
    ],
    castMoments: [
      { who: "Guide Captain Lumen", moment: "Lumen turns a vague dream into a three-stop journey across app, movie and game planets.", teaches: "Journey planning" },
      { who: "Quest Keeper Brindle", moment: "Brindle scales a boss quest down to a practice version without removing its story.", teaches: "Difficulty and confidence" },
      { who: "Shipwright Oona Spark", moment: "Oona lets your companion test every cockpit seat before you spend a single credit.", teaches: "Preview before purchase" },
    ],
    quest: {
      title: "Three Doors, One Dream",
      hook: "Create something in a studio, carry it through a movie-scene quest, then defend it in a mini-game final.",
      diplomacy: "Invite a rival creator to co-sign the work and split showcase credit fairly.",
      reward: "Nexus Journey badge, companion emote and a Starwire showcase slot if published.",
    },
    miniGame: {
      title: "Portal Rhythm Run",
      how: "Step through portal rings on the beat, collect star notes and choose the next district at each chorus.",
      accessibility: "Visual beat rings, captions, reduced flashing, one-button mode and practice speed.",
    },
    lore: "The Nexus is less a capital than a promise: every kind of planet can be reached from one welcoming hub, and no creator has to travel alone.",
    network: [
      { label: "Multiverse Network", href: "/network" },
      { label: "Magic Royale AI", href: "/magic-royale" },
      { label: "Ship AI crew", href: "/ship-ai" },
    ],
    honesty: "Center-galaxy citizens and quests combine handcrafted flagship beats with generated catalogs. Ghost presence is labelled; live presence is opt-in on planet pages.",
  },
  "three-stars": {
    id: "three-stars",
    name: "The Three Stars",
    arrival:
      "No map pin appears. A companion looks up, a citizen repeats an old rhyme, and three distant lights answer in sequence.",
    sensory: "Cold starlight, quiet stone, a far-off choir of ship bells and the feeling of a door that only opens for earned stories.",
    districts: [
      { name: "Hall of Legends", detail: "Opt-in Star holders, creator spotlights and guild honors without private earnings.", route: "Center galaxy · public" },
      { name: "Clue Constellation", detail: "Riddles, citizen referrals and quest echoes gathered across app, movie, game and TV planets.", route: "Your journal · private" },
      { name: "Mentor Circle", detail: "Creator, explorer and harmony mentors who give progressive hints without selling answers.", route: "Starquest Nexus · 5 min" },
      { name: "Hidden Moons", detail: "Tiny concealed moons whose locations are never published in search, screens or public APIs.", route: "Earned discovery only" },
    ],
    castMoments: [
      { who: "Keeper of the First Light", moment: "The Keeper asks what you made, who it helped and what you learned when it failed.", teaches: "Creation with purpose" },
      { who: "Keeper of the Far Road", moment: "A map with no destination teaches route craft, patience and turning back safely.", teaches: "Exploration" },
      { who: "Keeper of the Open Hand", moment: "Harmony milestones are witnessed by people you helped, never bought or self-declared.", teaches: "Community" },
    ],
    quest: {
      title: "Star of Creation",
      hook: "Design an app, build it in Magic of AI Multiverse, publish under creator terms, market honestly and earn first genuine verified net profit.",
      diplomacy: "Collaborate with creators, credit contributors and resolve customer issues without fake sales or self-purchases.",
      reward: "Legendary title, unique ship/planet cosmetics, creator spotlight and secret-galaxy access.",
    },
    miniGame: {
      title: "Constellation Riddle Locks",
      how: "Arrange clue stars from completed quests into a pattern; hints unlock progressively and accessibility alternatives bypass timing.",
      accessibility: "No pay-to-win hints, text descriptions for every visual clue, and untimed solving.",
    },
    lore: "The Three Stars were lit by the first explorer, maker and mediator who proved a universe grows stronger when creation, discovery and kindness travel together.",
    network: [
      { label: "Starquest Nexus mentors", href: "/starquest" },
      { label: "Creator commission", href: "/creator-commission" },
      { label: "App Builder", href: "/app-builder" },
    ],
    honesty: "Moon locations stay hidden. Profit and harmony milestones are ledger/activity verified; self-purchases, refunds and external self-reports do not count.",
  },
};

export const FLAGSHIP_IDS = Object.keys(FLAGSHIP_DETAIL) as FlagshipId[];
