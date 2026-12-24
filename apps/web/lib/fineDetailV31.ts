/* Finer detail + finer graphics layer (v31, Dec 24, 2026, James:
 * "another upgrade ... with finer details and finer graphics and
 * everything updated and upgraded ... add more detail to anything
 * that needs more detail").
 *
 * Deterministic seeded micro-detail for every walkable scene
 * (planets, flagships, home, ship, studios, Theater): layered
 * foreground/midground/background, lit-window grids, ground
 * texture + paths, signage glyphs, particles, lighting, weather,
 * soundscape — plus flagship/home/ship/studio walkable scenes so
 * movement + living faces + companion commands work there too,
 * not only on planet detail pages.
 *
 * Pure CPU SVG/CSS, no external/copyrighted assets, original
 * generated designs only. LOD: near full, far summarized;
 * reduced-motion renders static. Generated seeded detail +
 * handcrafted flagships, honestly labelled. */
import { seedHash } from "@/lib/livingFace";
import type { PlanetScene, SceneCitizen } from "@/lib/planetScene";
import { citizenSpecies } from "@/lib/speciesV36";
import type { Expression } from "@/lib/livingFace";

const pick = <T,>(seed: string, salt: string, arr: readonly T[]): T =>
  arr[Math.floor(seedHash(seed + ":" + salt) * arr.length) % arr.length];
const num = (seed: string, salt: string, lo: number, hi: number) =>
  lo + seedHash(seed + ":" + salt) * (hi - lo);
const int = (seed: string, salt: string, lo: number, hi: number) =>
  Math.floor(num(seed, salt, lo, hi + 1));

export interface SceneFineDetail {
  /** Foreground props row (near layer silhouettes + close-ups). */
  foreground: { icon: string; x: number; scale: number; label: string }[];
  /** Midground building silhouettes with lit-window density. */
  buildings: { x: number; w: number; h: number; hue: number; lit: number }[];
  /** Background ridge/skyline points for parallax depth. */
  ridge: { x: number; y: number }[];
  /** Drifting particles (fireflies/petals/snow/embers/motes). */
  particles: { x: number; y: number; r: number; delay: number }[];
  groundPattern: string;
  pathStyle: string;
  lighting: string;
  weather: string;
  soundscape: string;
  signage: string;
  textureNotes: string[];
  fingerprint: string;
}

const FOREGROUND: [string, string][] = [
  ["🌿", "glow fern cluster"], ["🏮", "paper lantern post"],
  ["🪨", "carved path stone"], ["🌸", "petal shrub"],
  ["🍄", "glowcap mushrooms"], ["🪵", "story stump seat"],
  ["🌾", "singing reed tuft"], ["🕯️", "candle shrine"],
  ["🧺", "market basket"], ["🎐", "wind chime pole"],
  ["🪴", "potted star-plant"], ["🦋", "prism butterfly"],
];
const GROUND = ["moss-and-stone mosaic", "warm sand with shell inlay",
  "dark slate with glowing seams", "clover lawn with stepping discs",
  "crystal gravel sparkle", "wooden boardwalk planks",
  "checker marble plaza", "soft nebula grass"];
const PATHS = ["curving lantern path", "stepping-stone trail",
  "brass-inlay promenade", "petal-strewn walkway",
  "glowing rune trail (original glyphs)", "canal-side boardwalk"];
const LIGHTING = ["golden-hour god-rays", "violet dusk with lantern pools",
  "aurora shimmer overhead", "moonlit silver wash",
  "festival string-light glow", "soft dawn mist light",
  "neon market reflections (original glyphs)", "candlelit warm pools"];
const WEATHER = ["gentle comet sparkles", "warm trade-wind petals",
  "slow silver rain shimmer", "snow-globe flurries",
  "electric firefly drift", "rolling low fog banks",
  "clear starfield calm", "aurora veils"];
const SOUND = ["distant chimes + crowd murmur", "fountain splash + soft strings",
  "night crickets + owl calls", "market bustle + hand drums",
  "wind through crystal reeds", "harbor bells + gull cries",
  "library hush + page turns", "festival drums far away"];
const SIGNAGE = ["carved wooden way-signs", "glowing glyph banners (original)",
  "mosaic district plaques", "hanging lantern signs",
  "painted story murals", "brass compass roses in the plaza floor"];

export function sceneFineDetail(seed: string): SceneFineDetail {
  const foreground = Array.from({ length: 7 }, (_, i) => {
    const [icon, label] = FOREGROUND[
      Math.floor(seedHash(`${seed}:fg${i}`) * FOREGROUND.length) % FOREGROUND.length];
    return {
      icon, label,
      x: 4 + i * 14 + num(seed, `fgx${i}`, -3, 3),
      scale: num(seed, `fgs${i}`, 0.8, 1.5),
    };
  });
  const buildings = Array.from({ length: 9 }, (_, i) => ({
    x: i * 11.5 + num(seed, `bx${i}`, -2, 2),
    w: num(seed, `bw${i}`, 6, 11),
    h: num(seed, `bh${i}`, 14, 38),
    hue: int(seed, `bhue${i}`, 0, 359),
    lit: num(seed, `blit${i}`, 0.25, 0.9),
  }));
  const ridge = Array.from({ length: 9 }, (_, i) => ({
    x: i * 12.5, y: num(seed, `ry${i}`, 18, 42),
  }));
  const particles = Array.from({ length: 22 }, (_, i) => ({
    x: num(seed, `px${i}`, 1, 99), y: num(seed, `py${i}`, 4, 70),
    r: num(seed, `pr${i}`, 0.8, 2.4), delay: num(seed, `pd${i}`, 0, 6),
  }));
  return {
    foreground, buildings, ridge, particles,
    groundPattern: pick(seed, "ground", GROUND),
    pathStyle: pick(seed, "path", PATHS),
    lighting: pick(seed, "light", LIGHTING),
    weather: pick(seed, "weather", WEATHER),
    soundscape: pick(seed, "sound", SOUND),
    signage: pick(seed, "sign", SIGNAGE),
    textureNotes: [
      `Ground: ${pick(seed, "ground", GROUND)} with ${pick(seed, "path", PATHS)}`,
      `Light: ${pick(seed, "light", LIGHTING)}; weather: ${pick(seed, "weather", WEATHER)}`,
      `Sound (labelled, no autoplay): ${pick(seed, "sound", SOUND)}`,
      `Signage: ${pick(seed, "sign", SIGNAGE)}`,
      "Layers: foreground props → citizens/avatar → lit-window midground → ridge/skyline → sky, moons, ship lanes (parallax depth, LOD by device power)",
    ],
    fingerprint: Math.floor(seedHash(seed + ":fine-v31") * 1e12).toString(36),
  };
}

/* ---- Flagship / home / ship / studio walkable scenes (v31) ---- */

export type FlagshipSceneKind =
  | "magic-pot" | "team-avenge" | "magic-royale" | "starwire"
  | "oracle" | "home-galaxy" | "ship-dock" | "studios"
  | "starquest" | "my-realm";

const FLAGSHIP: Record<FlagshipSceneKind, {
  title: string; sky: string;
  places: [string, string][]; citizens: [string, string, Expression][];
  keeper: string; lines: string[]; objects: [string, string, boolean][];
  obstacles: string[]; crowd: string;
}> = {
  "magic-pot": {
    title: "🚶 Walk Magic Pot World — academy plaza",
    sky: "linear-gradient(180deg,#1e1b4b 0%,#4c1d95 45%,#14532d 100%)",
    places: [["market", "🧪"], ["library", "📚"], ["portal", "🌀"], ["garden", "🌿"], ["keeper", "🧙"]],
    citizens: [["Headmistress Luma Starwell", "academy head", "proud"],
      ["Professor Thistledown", "potion teacher", "curious"],
      ["Rival Rowan", "rival student", "playful"],
      ["Pippa Moonberry", "creature caretaker", "happy"],
      ["Ansel Lanternwick", "archive guide", "thoughtful"],
      ["Wren Cometfall", "sky-race coach", "excited"]],
    keeper: "Headmistress Luma Starwell",
    lines: ["Headmistress Luma: “The academy plaza is yours to walk. Mind the potion stalls, greet the citizens — each has a mini-quest.”",
      "Headmistress Luma: “A missing Moon Page still echoes the Three Hidden Moons. Collect the Star Crystal and ask me again.”",
      "Headmistress Luma: “Voice, touch, keys or controller — and your companion can fetch what rolls under the library steps.”"],
    objects: [["Star Crystal", "💎", true], ["Moon Page", "📄", true], ["Glow Apple", "🍎", false], ["Potion Flask", "🧪", false]],
    obstacles: ["Moon fountain", "Story tree", "Crystal rock"],
    crowd: "Near academy citizens show full living faces; the wider student crowd is summarized for phone performance (LOD).",
  },
  "team-avenge": {
    title: "🚶 Walk Team Magic Avenge — hero sky-city plaza",
    sky: "linear-gradient(180deg,#0c1445 0%,#7c2d12 55%,#1e293b 100%)",
    places: [["market", "🛡️"], ["arena", "⚔️"], ["portal", "🌀"], ["garden", "🌿"], ["keeper", "🦸"]],
    citizens: [["Captain Aurora Vale", "team captain", "determined"],
      ["Tova Thunderpeak", "storm hero", "proud"],
      ["Sprocket Vale", "gadget keeper", "curious"],
      ["Mira Solace", "medic hero", "happy"],
      ["Old Bram Harbor", "citizen elder", "thoughtful"],
      ["Kiko Prismvale", "young hero", "excited"]],
    keeper: "Captain Aurora Vale",
    lines: ["Captain Aurora: “Heroes walk the plaza before they fly. Greet the citizens — their mini-quests rebuild the city.”",
      "Captain Aurora: “The Shard Collector's trail echoes the Three Hidden Moons. Bring me a Star Shard clue.”",
      "Captain Aurora: “Command your companion like a teammate: follow, fetch, guard, scout.”"],
    objects: [["Star Shard", "✨", true], ["Moon Key", "🗝️", true], ["Hero Snack", "🍩", false], ["Signal Lantern", "🏮", false]],
    obstacles: ["Hero statue", "Shield monument", "Crystal rock"],
    crowd: "Near heroes/citizens show full living faces; the sky-city crowd is summarized for phone performance (LOD).",
  },
  "magic-royale": {
    title: "🚶 Walk Magic Royale AI — arena lobby island",
    sky: "linear-gradient(180deg,#111827 0%,#581c87 50%,#065f46 100%)",
    places: [["market", "🎒"], ["arena", "🏟️"], ["portal", "🌀"], ["garden", "🌿"], ["keeper", "🎭"]],
    citizens: [["Madame Mirage", "arena announcer", "excited"],
      ["Captain Comet", "trainer", "determined"],
      ["Sprocket", "loot keeper", "playful"],
      ["Queen Coralline", "season keeper", "proud"],
      ["Pippa Gale", "fan citizen", "happy"],
      ["Old Finn Tidewalker", "map keeper", "curious"]],
    keeper: "Madame Mirage",
    lines: ["Madame Mirage: “Welcome to the lobby island, darling. Warm up, meet the hosts, collect a crystal before you drop.”",
      "Madame Mirage: “Opponents in matches are labelled AI bots today — human lobbies land when they're truly ready, never faked.”",
      "Madame Mirage: “Your companion can fetch lobby loot. Say: companion, fetch.”"],
    objects: [["Star Crystal", "💎", true], ["Moon Key", "🗝️", true], ["Glow Apple", "🍎", false], ["Star Popcorn", "🍿", false]],
    obstacles: ["Trophy fountain", "Starlight wall", "Crystal rock"],
    crowd: "Near hosts/fans show full living faces; lobby crowds are summarized for phone performance (LOD). Bots are always labelled.",
  },
  starwire: {
    title: "🚶 Walk Starwire Prime — Mega-Screen Plaza",
    sky: "linear-gradient(180deg,#020617 0%,#1e3a8a 50%,#312e81 100%)",
    places: [["market", "📰"], ["studio", "🎥"], ["portal", "🌀"], ["garden", "🌿"], ["keeper", "🎙️"]],
    citizens: [["Anchor Nova Reelwright", "news anchor", "proud"],
      ["Reporter Ivo Galewind", "field reporter", "curious"],
      ["Camera Bot Cami", "camera crew", "happy"],
      ["Archivist Uma Prismvale", "archive guide", "thoughtful"],
      ["Fan Della Sparklemere", "showcase fan", "excited"],
      ["Editor Quill Fogkeeper", "news editor", "determined"]],
    keeper: "Anchor Nova Reelwright",
    lines: ["Anchor Nova: “Everything published in the Multiverse screens here. Walk the plaza, check the ticker, greet the press crew.”",
      "Anchor Nova: “Verify before you amplify — the Rumor Trickster loves a rushed headline. A crystal buys my next clue.”",
      "Anchor Nova: “Top-user screens show real opt-in creators only. No fake leaders, ever.”"],
    objects: [["Story Reel", "🎞️", true], ["Moon Key", "🗝️", true], ["Press Pass Snack", "🥐", false], ["Signal Lantern", "🏮", false]],
    obstacles: ["Ticker tower", "Screen monument", "Crystal rock"],
    crowd: "Near press crew show full living faces; plaza crowds are summarized for phone performance (LOD).",
  },
  oracle: {
    title: "🚶 Walk Oracle Lantern — Library of Web plaza",
    sky: "linear-gradient(180deg,#082f2e 0%,#134e4a 50%,#1e293b 100%)",
    places: [["market", "🔎"], ["library", "📚"], ["portal", "🌀"], ["garden", "🌿"], ["keeper", "🦉"]],
    citizens: [["Librarian Ondine Tidewalker", "head librarian", "thoughtful"],
      ["Scholar Ansel Crystalpine", "researcher", "curious"],
      ["Source Scout Yara Nebulane", "fact checker", "determined"],
      ["Map Keeper Tillo Orbitelle", "cartographer", "happy"],
      ["Student Koda Dreamharbor", "student citizen", "excited"],
      ["Archivist Runa Willowshade", "archive guide", "proud"]],
    keeper: "Librarian Ondine Tidewalker",
    lines: ["Librarian Ondine: “Every answer here carries its sources. Walk the plaza and ask the scholars anything.”",
      "Librarian Ondine: “A claim with no birthday taught us: check the source, then the date, then believe.”",
      "Librarian Ondine: “Search by voice, touch or typing — summon with: Magic of AI summon.”"],
    objects: [["Star Crystal", "💎", true], ["Story Scroll", "📜", true], ["Glow Apple", "🍎", false], ["Quest Map", "🗺️", false]],
    obstacles: ["Moon fountain", "Story tree", "Lantern arch"],
    crowd: "Near scholars show full living faces; library crowds are summarized for phone performance (LOD).",
  },
  "home-galaxy": {
    title: "🚶 Walk your Home Galaxy — arrival meadow",
    sky: "linear-gradient(180deg,#312e81 0%,#7c3aed 45%,#166534 100%)",
    places: [["market", "🛒"], ["workshop", "🛠️"], ["portal", "🌀"], ["garden", "🌿"], ["keeper", "🏡"]],
    citizens: [["Host Guide Luma", "galaxy guide", "happy"],
      ["Builder Bram Petalforge", "co-builder", "determined"],
      ["Gardener Uma Willowshade", "garden tender", "playful"],
      ["Quest Smith Koda Emberlyn", "quest maker", "curious"],
      ["Neighbor Pippa Moonberry", "invited friend", "excited"],
      ["Archivist Solace Prismvale", "memory keeper", "thoughtful"]],
    keeper: "Host Guide Luma",
    lines: ["Guide Luma: “Your galaxy, your rules: 15 planets, you build 3, each invited friend adds 2. Invite-only, always.”",
      "Guide Luma: “Walk the meadow, place collectibles, and let guests tour by your permission levels.”",
      "Guide Luma: “Building costs credits shown first, success-only. Your host wallet sponsors guests only if you choose.”"],
    objects: [["Star Crystal", "💎", true], ["Moon Key", "🗝️", true], ["Story Scroll", "📜", false], ["Glow Apple", "🍎", false]],
    obstacles: ["Moon fountain", "Story tree", "Festival stage"],
    crowd: "Near guests/citizens show full living faces; wider home crowds summarize for phone performance (LOD). Private galaxy — never on public maps.",
  },
  "ship-dock": {
    title: "🚶 Walk the Ship Dock — your spaceship berth",
    sky: "linear-gradient(180deg,#020617 0%,#0f172a 45%,#334155 100%)",
    places: [["market", "🧰"], ["workshop", "🛠️"], ["portal", "🌀"], ["garden", "🌿"], ["keeper", "🚀"]],
    citizens: [["Dockmaster Vesper Galewind", "dockmaster", "determined"],
      ["Shipwright Mica Crystalpine", "shipwright", "curious"],
      ["Crew Bot Bolt", "robot crew", "happy"],
      ["Navigator Yara Orbitelle", "navigator", "proud"],
      ["Cargo Keeper Tillo Harbor", "cargo keeper", "thoughtful"],
      ["Painter Kiko Prismvale", "hull artist", "playful"]],
    keeper: "Dockmaster Vesper Galewind",
    lines: ["Dockmaster Vesper: “Your ship berths here — hull panels, ring dock, engine glow, crew stations. Walk the dock and inspect her.”",
      "Dockmaster Vesper: “Build your own for 10 credits or pick a prebuilt; cosmetics and rooms only, never pay-to-win.”",
      "Dockmaster Vesper: “Your hologram assistant and robot crew wait aboard. Companion can fetch dock cargo.”"],
    objects: [["Star Crystal", "💎", true], ["Dock Key", "🗝️", true], ["Cargo Snack", "🍩", false], ["Signal Lantern", "🏮", false]],
    obstacles: ["Docking ring", "Cargo pods", "Crystal rock"],
    crowd: "Near crew show full living faces (robot face screens included); dock crowds summarize for phone performance (LOD).",
  },
  studios: {
    title: "🚶 Walk Creator Studios — maker plaza",
    sky: "linear-gradient(180deg,#3b0764 0%,#86198f 50%,#164e63 100%)",
    places: [["market", "🎨"], ["workshop", "🛠️"], ["portal", "🌀"], ["garden", "🌿"], ["keeper", "🎬"]],
    citizens: [["Songforge Muse Della", "music maker", "playful"],
      ["Starframe Director Ivo", "film maker", "determined"],
      ["Inkstar Poet Runa", "writing guide", "thoughtful"],
      ["Canvas Painter Yara", "image maker", "happy"],
      ["Code Wizard Ansel", "spellcode guide", "curious"],
      ["Premiere Host Nova", "showcase host", "excited"]],
    keeper: "Premiere Host Nova",
    lines: ["Host Nova: “Every studio opens from this plaza — music, film, images, writing, code. Publish a movie and it premieres on Magic Theater Planet.”",
      "Host Nova: “Creations are yours; monetized media pays 90% creator / 10% James, shown before you publish.”",
      "Host Nova: “Walk, talk to the makers, collect a crystal — then go make something epic.”"],
    objects: [["Star Crystal", "💎", true], ["Story Reel", "🎞️", true], ["Star Popcorn", "🍿", false], ["Quest Map", "🗺️", false]],
    obstacles: ["Premiere fountain", "Story tree", "Crystal rock"],
    crowd: "Near makers show full living faces; studio crowds summarize for phone performance (LOD).",
  },
  starquest: {
    title: "🚶 Walk Starquest Nexus — center galaxy hub",
    sky: "linear-gradient(180deg,#0b0620 0%,#4c1d95 50%,#0f766e 100%)",
    places: [["market", "🛡️"], ["arena", "⚔️"], ["portal", "🌀"], ["garden", "🌿"], ["keeper", "🧙"]],
    citizens: [["Quest Keeper Luma", "quest giver", "proud"],
      ["Zone Scout Zephyr", "explorer", "excited"],
      ["Mini-game Host Pippa", "game host", "playful"],
      ["Lore Sage Ansel", "storyteller", "thoughtful"],
      ["Ship Captain Vesper", "captain", "determined"],
      ["Citizen Teacher Uma", "skill teacher", "happy"]],
    keeper: "Quest Keeper Luma",
    lines: ["Keeper Luma: “Center galaxy hub: zones, quests, mini-games and portals in every direction. Walk it like you own it — you kind of do.”",
      "Keeper Luma: “Three Hidden Moons clues echo through every zone. A crystal starts the next thread.”",
      "Keeper Luma: “Summon help anytime: I summon Magic of AI.”"],
    objects: [["Star Crystal", "💎", true], ["Moon Key", "🗝️", true], ["Glow Apple", "🍎", false], ["Quest Map", "🗺️", false]],
    obstacles: ["Moon fountain", "Portal ring", "Crystal rock"],
    crowd: "Near citizens show full living faces; hub crowds summarize for phone performance (LOD).",
  },
  "my-realm": {
    title: "🚶 Walk My Realm — your personal world plaza",
    sky: "linear-gradient(180deg,#1e1b4b 0%,#9d174d 50%,#14532d 100%)",
    places: [["market", "🛒"], ["workshop", "🛠️"], ["portal", "🌀"], ["garden", "🌿"], ["keeper", "👑"]],
    citizens: [["Realm Guide Solace", "realm guide", "happy"],
      ["Memory Keeper Runa", "memory keeper", "thoughtful"],
      ["Builder Koda Petalforge", "world builder", "determined"],
      ["Companion Host Pippa", "companion host", "playful"],
      ["Archivist Uma Prismvale", "archive guide", "curious"],
      ["Festival Host Della", "festival host", "excited"]],
    keeper: "Realm Guide Solace",
    lines: ["Guide Solace: “Your realm, your story — agents, memory, creations and companions, private by default.”",
      "Guide Solace: “Walk the plaza, greet your citizens, collect a crystal for the next chapter.”",
      "Guide Solace: “Publish when ready; private drafts never list anywhere.”"],
    objects: [["Star Crystal", "💎", true], ["Moon Key", "🗝️", true], ["Story Scroll", "📜", false], ["Glow Apple", "🍎", false]],
    obstacles: ["Moon fountain", "Story tree", "Festival stage"],
    crowd: "Near citizens show full living faces; realm crowds summarize for phone performance (LOD). Private by default.",
  },
};

export function flagshipScene(kind: FlagshipSceneKind): PlanetScene {
  const f = FLAGSHIP[kind];
  const seed = `flagship|${kind}`;
  const spots = [{ x: 14, y: 14 }, { x: 86, y: 12 }, { x: 88, y: 50 },
    { x: 14, y: 50 }, { x: 58, y: 30 }];
  const places: PlanetScene["places"] = {};
  f.places.forEach(([name, icon], i) => { places[name] = { ...spots[i], icon }; });
  const citizens: SceneCitizen[] = f.citizens.map(([name, role, expression], i) => {
    const sp = citizenSpecies(
      { id: seed, name: f.title, genre: f.title },
      `flagship-citizen|${i}|${name}`);
    return {
      name, role, expression,
      x: 12 + seedHash(`${seed}:cx${i}`) * 76,
      y: 16 + seedHash(`${seed}:cy${i}`) * 40,
      seed: `${seed}|citizen|${i}|${name}`,
      speciesLabel: sp.label, speciesIcon: sp.family.icon,
    };
  });
  return {
    title: f.title, sky: f.sky, places,
    obstacles: f.obstacles.map((label, i) => ({
      x: 26 + seedHash(`${seed}:ox${i}`) * 48,
      y: 14 + seedHash(`${seed}:oy${i}`) * 34,
      r: 4 + seedHash(`${seed}:or${i}`) * 2.5, label,
    })),
    objects: f.objects.map(([name, icon, questItem], i) => ({
      id: `flag-${i}`, name, icon, questItem,
      x: 20 + seedHash(`${seed}:wx${i}`) * 62,
      y: 24 + seedHash(`${seed}:wy${i}`) * 30,
    })),
    citizens, keeperName: f.keeper, keeperLines: f.lines,
    seedPrefix: seed, crowdNote: f.crowd,
  };
}

/** Micro-detail lines for character/citizen/ship cards (v31). */
export function microDetailLines(seed: string, kind: "character" | "ship" | "planet"): string[] {
  if (kind === "character") return [
    `Hair: ${pick(seed, "hairmicro", ["individual strand highlights + rim light", "braided cords with bead charms", "soft curls with star clips", "sleek sweep with aurora sheen"])}`,
    `Eyes: ${pick(seed, "eyemicro", ["iris rings + catchlights that track gaze", "star-shaped highlights when excited", "sleepy lids + warm under-glow", "bright rings that widen when surprised"])}`,
    `Outfit stitching: ${pick(seed, "stitch", ["gold thread constellation seams", "patched elbows with story badges", "layered hems with tiny bells", "embossed sigil buttons"])}`,
    `Idle life: blink/breathe/gaze + ${pick(seed, "idle", ["occasional smile", "sky glances", "gentle sway hum", "one-brow raises"])}`,
  ];
  if (kind === "ship") return [
    `Hull micro-detail: ${pick(seed, "hullmicro", ["rivet lines + panel seams + window rows", "etched star-chart art (original glyphs)", "mosaic tile plating + brass seams", "scale plating + emblem crest"])}`,
    `Docked state: ${pick(seed, "dock", ["ring dock locked, status lights green, cargo pods open", "launch rails lit, crew at stations", "garden dome open, companion perch ready"])}`,
    `Interior: bridge holo table, lounge story shelves, workshop bench, companion quarters, trophy wall (Moons clue board, no locations)`,
    `States: docked/launching/cruising/landing/shield shimmer/engine glow — cosmetic only, no pay-to-win`,
  ];
  return [
    `Terrain micro-detail: ${pick(seed, "terrainmicro", ["path stones + lantern posts + flora close-ups", "tide pools + arch rocks + shell inlay", "crystal gravel + carved way-signs", "boardwalk planks + canal reflections"])}`,
    `City micro-detail: ${pick(seed, "citymicro", ["lit-window grids + banner poles + market awnings", "sky-bridges + dome glass + clock spires", "canal steps + mosaic doors + tiled roofs"])}`,
    `Sky micro-detail: ${pick(seed, "skymicro", ["ship lanes + portal ring + moon phases", "aurora veils + comet sparkles", "nebula depth + terminator shadow"])}`,
  ];
}
