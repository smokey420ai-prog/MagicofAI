/* Planet Visual Genome (v28 Detail + Graphics wave, Dec 23, 2026 —
 * James: "more detail and more graphics and keep building
 * everything").
 *
 * Every one of the 1,000,153 base planets (+ James-published
 * additions) resolves a deterministic, original visual identity
 * from its id/genre/class — no per-planet image assets, no
 * copyrighted art, no lookalike characters or trade dress. The
 * same planet always renders the same world; consecutive planets
 * differ in palette, biome, terrain, sky, weather, art style and
 * fingerprint. Rendering is pure SVG/CSS on CPU (no GPU required,
 * no autoplay audio, reduced-motion and data-saver respected by
 * the components that consume this genome).
 *
 * HONEST: generated visual combinations + handcrafted flagships.
 * Graphics are decorative previews; the usable core, quests,
 * citizens, Credit Pack Store and credit rules are unchanged. */

export interface PlanetVisualInput {
  id: string;
  name?: string;
  cls?: string;
  genre?: string;
  setting?: string;
  subcollection?: string;
  cartoon_family?: string;
  horror_family?: string;
  art_style?: string;
  hue?: number;
  genre_tags?: string[];
  districts?: string[];
}

export interface VisualMoon {
  name: string;
  size: number;      // relative radius 4–14
  orbit: number;     // orbit radius factor 1.15–1.9
  angle: number;     // degrees
  hue: number;
  cratered: boolean;
}

export interface ContinentBlob {
  cx: number; cy: number; rx: number; ry: number; rotate: number;
  kind: "land" | "ice" | "desert" | "crystal" | "forest" | "lava" | "city";
}

export interface PlanetVisualGenome {
  fingerprint: string;
  mood: "cartoon" | "horror" | "epic" | "cozy" | "neon" | "storybook" | "cosmic";
  paletteName: string;
  palette: {
    skyDeep: string; skyMid: string; nebulaA: string; nebulaB: string;
    ocean: string; land: string; landAlt: string; accent: string;
    glow: string; textOnSky: string;
  };
  biome: string;
  terrain: string;
  atmosphere: string;
  skyPhenomenon: string;
  weather: string;
  weatherKind: "clear" | "rain" | "snow" | "petals" | "embers" | "fog" | "aurora" | "meteors";
  dayPhase: string;
  festival: string;
  artStyle: string;
  architecture: string;
  flora: string;
  fauna: string;
  transport: string;
  soundscape: string;
  scent: string;
  groundFeel: string;
  ring: { present: boolean; tilt: number; width: number; hue: number; icy: boolean };
  moons: VisualMoon[];
  continents: ContinentBlob[];
  cityLightDensity: number; // 0–1
  portalHue: number;
  shipLaneCount: number;
  starDensity: number;      // 40–220 seeded stars in hero
  outlineWeight: number;    // cartoon bold outlines vs soft storybook
  districtScenes: { district: string; scene: string; landmark: string; light: string }[];
  signature: string;        // consecutive-diversity signature
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed: string) {
  let a = hash(seed) || 1;
  return () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return ((a >>> 0) % 100000) / 100000; };
}
const pick = <T,>(r: () => number, arr: readonly T[]): T =>
  arr[Math.floor(r() * arr.length) % arr.length];
const hsl = (h: number, s: number, l: number) => `hsl(${Math.round(((h % 360) + 360) % 360)} ${s}% ${l}%)`;

const PALETTES: { name: string; base: number; spread: number; sat: number }[] = [
  { name: "Nebula Violet", base: 268, spread: 70, sat: 82 },
  { name: "Aurora Reef", base: 168, spread: 80, sat: 78 },
  { name: "Ember Dusk", base: 18, spread: 55, sat: 85 },
  { name: "Crystal Glacier", base: 198, spread: 45, sat: 72 },
  { name: "Candy Comet", base: 322, spread: 65, sat: 88 },
  { name: "Verdant Storybook", base: 128, spread: 60, sat: 70 },
  { name: "Golden Observatory", base: 42, spread: 40, sat: 84 },
  { name: "Midnight Harbor", base: 222, spread: 50, sat: 76 },
  { name: "Rose Nebula", base: 344, spread: 50, sat: 80 },
  { name: "Solar Meadow", base: 82, spread: 55, sat: 74 },
  { name: "Ultraviolet Circuit", base: 258, spread: 90, sat: 92 },
  { name: "Peach Cloudscape", base: 24, spread: 70, sat: 76 },
  { name: "Deep-Sea Lantern", base: 188, spread: 55, sat: 84 },
  { name: "Autumn Archive", base: 32, spread: 45, sat: 72 },
  { name: "Frostberry Dawn", base: 286, spread: 75, sat: 68 },
  { name: "Volcanic Glass", base: 8, spread: 35, sat: 88 },
  { name: "Moonlit Library", base: 244, spread: 40, sat: 62 },
  { name: "Tropical Portal", base: 152, spread: 95, sat: 86 },
  { name: "Desert Mirage", base: 38, spread: 60, sat: 78 },
  { name: "Stormglass Coast", base: 205, spread: 65, sat: 70 },
  { name: "Berry Nebula", base: 300, spread: 60, sat: 84 },
  { name: "Mint Observatory", base: 160, spread: 45, sat: 66 },
  { name: "Crimson Carnival", base: 352, spread: 55, sat: 86 },
  { name: "Silver Moon Garden", base: 230, spread: 35, sat: 48 },
];

const BIOMES = [
  "floating-island archipelago", "crystal pine forest", "aurora tundra",
  "lantern-lit canal city", "singing dune sea", "mushroom lantern woods",
  "coral sky-reef", "clockwork brass terraces", "moonberry meadows",
  "obsidian canyon rivers", "cloud shepherd highlands", "glass desert oases",
  "emerald waterfall cliffs", "star-chart observatory hills", "paper lantern village",
  "frostfire geyser fields", "violet savanna", "tidal mirror flats",
  "ancient root-cathedral forest", "neon rain districts", "candy nebula orchards",
  "deep-sea bubble domes", "windmill comet plains", "library mountain terraces",
] as const;
const TERRAINS = [
  "spiral mountain rings", "terraced crater lakes", "braided glowing rivers",
  "floating stepping-stone isles", "crystal ridge spines", "soft dune waves",
  "checkerboard garden districts", "canyon bridges of light", "volcanic glass beaches",
  "snowcap storybook peaks", "maze-like hedge continents", "ring-shaped harbor bays",
] as const;
const ATMOSPHERES = [
  "thin aurora veil", "golden hour haze", "sparkling pollen drift",
  "low nebula mist", "crisp starlit air", "warm lantern glow",
  "electric storm shimmer", "soft cloud sea", "crystal dust sparkle",
  "moonlit silver fog",
] as const;
const SKY = [
  "twin comet trails", "aurora ribbons", "a slow meteor garden",
  "ring-shadow eclipse bands", "floating lantern constellations",
  "nebula whale silhouettes", "portal aurora arcs", "three-moon rumor glow",
  "shooting-star rain", "rainbow cloud bridges",
] as const;
const WEATHERS: { label: string; kind: PlanetVisualGenome["weatherKind"] }[] = [
  { label: "clear starlight", kind: "clear" },
  { label: "gentle silver rain", kind: "rain" },
  { label: "slow storybook snow", kind: "snow" },
  { label: "drifting blossom petals", kind: "petals" },
  { label: "warm ember motes", kind: "embers" },
  { label: "low rolling fog", kind: "fog" },
  { label: "aurora shimmer", kind: "aurora" },
  { label: "quiet meteor shower", kind: "meteors" },
];
const DAY_PHASES = [
  "dawn arrival", "golden morning", "bright midday festival",
  "amber afternoon", "violet dusk", "lantern-lit night",
  "deep starlight", "moonrise hush",
] as const;
const FESTIVALS = [
  "Lantern Launch Night", "Comet Market Day", "First Blossom Parade",
  "Moonberry Harvest Fair", "Portal Ring Regatta", "Storyteller's Bonfire",
  "Crystal Choir Dawn", "Sky-Whale Watching Week", "Maker's Moon Exhibition",
  "Kindness Bell Ceremony", "Aurora Kite Festival", "Three Moons Rumor Night",
] as const;
const ART_STYLES = [
  "soft cinematic storybook", "clay-sculpted tale", "watercolor nebula",
  "neon cosmic HUD", "crystal prism facets", "retro cartoon ink",
  "steampunk brass etching", "forest-spirit gouache", "ocean-pearl glow",
  "candy nebula pop", "paper-cut collage", "voxel quest blocks",
  "gothic ink wash", "solarpunk poster", "dreamy pastel anime-inspired original",
  "chalk constellation sketch",
] as const;
const ARCHITECTURE = [
  "spiral observatory towers", "mushroom-cap cottages", "crystal dome halls",
  "canal bridge houses", "floating pagoda docks", "brass gearwork arcades",
  "treehouse lantern lofts", "shell-spiral theaters", "cloud-anchor castles",
  "neon sign bazaars", "stone story-circle plazas", "glass greenhouse libraries",
] as const;
const FLORA = [
  "glowcap mushrooms", "moonberry vines", "singing crystal reeds",
  "aurora pine trees", "floating lotus lanterns", "comet-tail ferns",
  "starfruit orchards", "whispering silver grass", "ember blossom shrubs",
  "tidepool pearl flowers",
] as const;
const FAUNA = [
  "aurora moths", "comet cats", "lantern fireflies", "cloud shepherd dogs",
  "crystal deer", "nebula owls", "tide turtles", "paper cranes",
  "ember dragonlings", "moon foxes", "starlight koi", "brass songbirds",
] as const;
const TRANSPORT = [
  "portal-ring ferries", "sky-boat lanes", "hover tram ribbons",
  "crystal elevator towers", "comet-tail gondolas", "lantern balloon docks",
  "root-bridge walkways", "starlight rail loops", "cloud-sail harbors",
  "teleport flower gates",
] as const;
const SOUNDSCAPES = [
  "distant crystal chimes and market chatter", "soft wind through singing reeds",
  "harbor bells and sky-boat horns", "library hush with page-turn rain",
  "festival drums far away", "aurora hum and owl calls",
  "canal water and lantern festival music", "workshop clinks and cheerful robots",
] as const;
const SCENTS = [
  "rain on warm stone and moonberries", "cedar, honey and starfruit",
  "sea salt and lantern oil", "old paper and vanilla nebula dust",
  "blossom petals after rain", "spiced festival bread",
  "pine resin and crystal dust", "cocoa, cinnamon and comet sugar",
] as const;
const GROUND = [
  "springy moss paths", "warm smooth plaza stone", "cool crystal gravel",
  "soft storybook grass", "sand that sparkles underfoot",
  "wooden boardwalks over glowing water", "velvet leaf carpets",
  "polished observatory marble",
] as const;
const MOON_NAMES = [
  "Pale Lantern", "Little Comet", "Moonberry", "Quiet Bell", "Silver Seed",
  "Dream Harbor", "Ember Dot", "Frost Pearl", "Story Stone", "Aurora Pup",
  "Velvet Orbit", "Crystal Acorn",
] as const;
const LANDMARK_KINDS = [
  "spiral lighthouse", "singing fountain", "portal arch", "observatory dome",
  "story tree", "crystal bridge", "festival stage", "keeper's tower",
  "market canopy", "moon gate", "sky dock", "memory library",
] as const;
const SCENE_VERBS = [
  "citizens hang lanterns for tonight's gathering",
  "a storyteller rehearses beside the fountain",
  "makers test a tiny parade float",
  "children race paper comets along the lane",
  "the keeper chalks a new clue-rumor on the board",
  "musicians tune crystal reeds under the awning",
  "a merchant sorts glowing souvenirs by color",
  "gardeners water the moonberry vines",
  "explorers compare star charts over cocoa",
  "a friendly robot sweeps sparkles into neat piles",
] as const;

function moodFor(input: PlanetVisualInput): PlanetVisualGenome["mood"] {
  const hay = `${input.subcollection ?? ""} ${input.cartoon_family ?? ""} ${input.horror_family ?? ""} ${input.genre ?? ""} ${(input.genre_tags ?? []).join(" ")}`.toLowerCase();
  if (hay.includes("horror") || hay.includes("haunted") || hay.includes("dread")) return "horror";
  if (hay.includes("cartoon") || hay.includes("animated") || hay.includes("satire")) return "cartoon";
  if (hay.includes("comedy") || hay.includes("cozy") || hay.includes("kids") || hay.includes("family")) return "cozy";
  if (hay.includes("cyber") || hay.includes("neon") || hay.includes("sci-fi") || hay.includes("space")) return "neon";
  if (input.cls === "game" || hay.includes("epic") || hay.includes("action") || hay.includes("adventure")) return "epic";
  if (hay.includes("fantasy") || hay.includes("fairy") || hay.includes("wizard") || hay.includes("story")) return "storybook";
  return "cosmic";
}

export function planetVisualGenome(input: PlanetVisualInput): PlanetVisualGenome {
  const seed = `v28-visual|${input.id}|${input.genre ?? ""}|${input.cls ?? ""}`;
  const r = rng(seed);
  const mood = moodFor(input);
  const pal = pick(r, PALETTES);
  const baseHue = typeof input.hue === "number" && Number.isFinite(input.hue)
    ? input.hue : pal.base + Math.floor(r() * 40) - 20;
  const dark = mood === "horror";
  const sat = dark ? Math.max(28, pal.sat - 34) : mood === "cartoon" ? Math.min(96, pal.sat + 10) : pal.sat;
  const palette = {
    skyDeep: hsl(baseHue + pal.spread, sat, dark ? 6 : 10),
    skyMid: hsl(baseHue, sat, dark ? 13 : 22),
    nebulaA: hsl(baseHue + pal.spread, sat, dark ? 24 : 42),
    nebulaB: hsl(baseHue - pal.spread, sat, dark ? 18 : 38),
    ocean: hsl(baseHue + 24, sat, dark ? 20 : 38),
    land: hsl(baseHue + pal.spread * 0.6, sat, dark ? 30 : 52),
    landAlt: hsl(baseHue - pal.spread * 0.5, sat, dark ? 24 : 46),
    accent: hsl(baseHue + 150, Math.min(96, sat + 12), dark ? 58 : 68),
    glow: hsl(baseHue + 90, 95, dark ? 55 : 74),
    textOnSky: "#ffffff",
  };
  const weatherPool = mood === "horror"
    ? WEATHERS.filter((w) => ["fog", "rain", "clear", "meteors"].includes(w.kind))
    : mood === "cartoon"
      ? WEATHERS.filter((w) => ["clear", "petals", "snow", "meteors"].includes(w.kind))
      : WEATHERS;
  const weather = pick(r, weatherPool);
  const moonCount = 1 + Math.floor(r() * 3);
  const moons: VisualMoon[] = Array.from({ length: moonCount }, (_, i) => ({
    name: pick(r, MOON_NAMES),
    size: 4 + Math.floor(r() * 11),
    orbit: 1.18 + r() * 0.72,
    angle: Math.floor(r() * 360) + i * 47,
    hue: (baseHue + 60 + Math.floor(r() * 180)) % 360,
    cratered: r() > 0.35,
  }));
  const kinds: ContinentBlob["kind"][] = dark
    ? ["land", "forest", "crystal", "city", "ice"]
    : ["land", "forest", "desert", "crystal", "ice", "city", "lava"];
  const continents: ContinentBlob[] = Array.from(
    { length: 5 + Math.floor(r() * 5) }, () => ({
      cx: 18 + r() * 64, cy: 20 + r() * 60,
      rx: 7 + r() * 17, ry: 5 + r() * 12,
      rotate: Math.floor(r() * 180),
      kind: pick(r, kinds),
    }));
  const districtNames = (input.districts && input.districts.length
    ? input.districts.slice(0, 4)
    : ["Arrival Plaza", "Maker's Quarter", "Story Gardens", "Portal Docks"]);
  const districtScenes = districtNames.map((district, i) => {
    const dr = rng(`${seed}|district|${district}|${i}`);
    return {
      district,
      scene: pick(dr, SCENE_VERBS),
      landmark: pick(dr, LANDMARK_KINDS),
      light: pick(dr, ["lantern gold", "aurora teal", "nebula violet", "festival rose", "moon silver", "ember amber"] as const),
    };
  });
  const biome = pick(r, BIOMES);
  const artStyle = input.art_style && input.art_style.trim()
    ? input.art_style
    : mood === "cartoon" ? pick(r, ["retro cartoon ink", "paper-cut collage", "candy nebula pop"] as const)
    : mood === "horror" ? pick(r, ["gothic ink wash", "chalk constellation sketch", "watercolor nebula"] as const)
    : pick(r, ART_STYLES);
  const fingerprint = hash(seed).toString(16).padStart(8, "0");
  const signature = [
    mood, pal.name, biome, weather.kind, artStyle,
    `moons${moonCount}`, `ring${r() > 0.45 ? 1 : 0}`,
  ].join("|");
  return {
    fingerprint,
    mood,
    paletteName: pal.name,
    palette,
    biome,
    terrain: pick(r, TERRAINS),
    atmosphere: pick(r, ATMOSPHERES),
    skyPhenomenon: pick(r, SKY),
    weather: weather.label,
    weatherKind: weather.kind,
    dayPhase: pick(r, DAY_PHASES),
    festival: pick(r, FESTIVALS),
    artStyle,
    architecture: pick(r, ARCHITECTURE),
    flora: pick(r, FLORA),
    fauna: pick(r, FAUNA),
    transport: pick(r, TRANSPORT),
    soundscape: pick(r, SOUNDSCAPES),
    scent: pick(r, SCENTS),
    groundFeel: pick(r, GROUND),
    ring: {
      present: signature.includes("ring1"),
      tilt: -24 + Math.floor(r() * 30),
      width: 5 + Math.floor(r() * 9),
      hue: (baseHue + 120) % 360,
      icy: r() > 0.5,
    },
    moons,
    continents,
    cityLightDensity: Math.round(r() * 100) / 100,
    portalHue: (baseHue + 170) % 360,
    shipLaneCount: 1 + Math.floor(r() * 3),
    starDensity: 40 + Math.floor(r() * 180),
    outlineWeight: mood === "cartoon" ? 3.2 : mood === "horror" ? 1.4 : 1.8,
    districtScenes,
    signature,
  };
}

/* Seeded star field points for heroes/cards (percent coords). */
export function seededStars(seed: string, count: number) {
  const r = rng(`stars|${seed}`);
  return Array.from({ length: Math.max(0, Math.min(240, count)) }, () => ({
    x: Math.round(r() * 1000) / 10,
    y: Math.round(r() * 1000) / 10,
    s: 0.6 + r() * 1.9,
    o: 0.35 + r() * 0.65,
    twinkle: r() > 0.72,
  }));
}

/* Character visual genome — original portrait parameters so every
 * citizen/character looks different from the last. Distinct body,
 * face, hair/headgear, outfit, accessory and signature effect;
 * never a lookalike of any existing character. */
export interface CharacterVisual {
  fingerprint: string;
  species: string;
  body: "round" | "tall" | "small" | "sturdy" | "floaty" | "robot" | "fox" | "owl";
  skinHue: number; hairHue: number; outfitHue: number; accentHue: number;
  hairStyle: string; eyes: string; expression: string;
  outfit: string; accessory: string; effect: string;
  pattern: "stars" | "stripes" | "dots" | "moons" | "waves" | "plain";
}
const SPECIES = ["star sprite", "moon fox", "comet cat", "nebula owl", "crystal deer",
  "cloud shepherd", "brass robot", "forest sprite", "ocean pearl spirit",
  "paper crane keeper", "voxel knight", "aurora moth", "tide turtle",
  "ember dragonling", "mushroom sage", "lantern keeper"] as const;
const HAIR = ["comet swoop", "moonbun", "crystal spikes", "cloud curls", "aurora braid",
  "star-chart cap", "leafy crown", "brass antennae", "nebula afro puff",
  "tide-wave bob", "wizard-star hood", "mushroom cap"] as const;
const EYES = ["bright round", "sleepy crescent", "starry sparkle", "wise narrow",
  "curious wide", "merry wink"] as const;
const EXPRESSIONS = ["warm grin", "curious smile", "brave determination",
  "gentle calm", "playful smirk", "wonderstruck awe"] as const;
const OUTFITS = ["orbit cloak", "moonlit apron", "star-chart vest", "aurora scarf",
  "crystal armor", "explorer satchel", "storyteller robe", "maker overalls",
  "pearl tidecoat", "brass-button jacket", "festival sash", "keeper uniform"] as const;
const ACCESSORIES = ["tiny telescope", "glowing orb", "map scroll", "music flute",
  "crystal key", "star compass", "lantern", "quill pen", "orbit ring",
  "seed pouch", "moon bell", "storybook"] as const;
const EFFECTS = ["fire", "ice", "lightning", "nature", "shadow", "gold",
  "water", "earth", "cosmic", "starlight"] as const;

export function characterVisual(seedKey: string): CharacterVisual {
  const r = rng(`v28-char|${seedKey}`);
  const bodies: CharacterVisual["body"][] =
    ["round", "tall", "small", "sturdy", "floaty", "robot", "fox", "owl"];
  const patterns: CharacterVisual["pattern"][] =
    ["stars", "stripes", "dots", "moons", "waves", "plain"];
  return {
    fingerprint: hash(`v28-char|${seedKey}`).toString(16).padStart(8, "0"),
    species: pick(r, SPECIES),
    body: pick(r, bodies),
    skinHue: Math.floor(r() * 360),
    hairHue: Math.floor(r() * 360),
    outfitHue: Math.floor(r() * 360),
    accentHue: Math.floor(r() * 360),
    hairStyle: pick(r, HAIR),
    eyes: pick(r, EYES),
    expression: pick(r, EXPRESSIONS),
    outfit: pick(r, OUTFITS),
    accessory: pick(r, ACCESSORIES),
    effect: pick(r, EFFECTS),
    pattern: pick(r, patterns),
  };
}
