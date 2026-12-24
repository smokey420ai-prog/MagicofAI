/* Epic fine-detail generator (Dec 23, 2026, James: "really fine
 * details and really really depth ... every character and citizen
 * ... even the spaceships and everything ... Make it epic looking").
 *
 * Deterministic seeded detail layers for planets, characters/
 * citizens, and spaceships — original designs only, CPU SVG/CSS,
 * LOD-friendly (near full detail, mid simplified, far silhouette).
 * Generated seeded detail + handcrafted flagships, honestly
 * labelled; no external or copyrighted assets/lookalikes. */
import { seedHash } from "@/lib/livingFace";

const pick = <T,>(seed: string, salt: string, arr: T[]): T =>
  arr[Math.floor(seedHash(seed + ":" + salt) * arr.length) % arr.length];
const range = (seed: string, salt: string, lo: number, hi: number) =>
  lo + seedHash(seed + ":" + salt) * (hi - lo);
const int = (seed: string, salt: string, lo: number, hi: number) =>
  Math.floor(range(seed, salt, lo, hi + 1));

export interface PlanetFineDetail {
  terrain: string; coastline: string; mountains: string;
  forests: string; cities: string; architecture: string;
  materials: string; atmosphere: string; weather: string;
  flora: string; fauna: string; lights: string; transport: string;
  layers: { name: string; depth: string; detail: string }[];
  fingerprint: string;
}

export function planetFineDetail(seed: string): PlanetFineDetail {
  const terrain = pick(seed, "terrain", ["terraced crystal highlands",
    "braided river deltas", "floating-isle chains", "obsidian canyon mazes",
    "luminous mushroom forests", "golden steppe seas", "frost-glass tundra",
    "coral atoll rings", "volcanic garden terraces", "mirror-lake basins"]);
  const cities = pick(seed, "cities", ["spire cities with sky-bridges",
    "domed harbor towns", "treehouse canopy districts",
    "ring-walled market cities", "cliff-carved lantern villages",
    "floating dock neighborhoods", "underground crystal boroughs"]);
  return {
    terrain,
    coastline: pick(seed, "coast", ["glowing tide pools and arch rocks",
      "black-sand crescents", "mangrove labyrinths", "ice-shelf harbors",
      "pearl-shell beaches", "cliff stair ports"]),
    mountains: pick(seed, "mountains", ["aurora-capped peaks with beacon towers",
      "hollow singing mountains", "terraced observatory ridges",
      "crystal-spire ranges", "cloud-sea island peaks"]),
    forests: pick(seed, "forests", ["bioluminescent canopy layers",
      "giant fern cathedrals", "silver-leaf groves", "singing bamboo seas",
      "ember-pine highlands", "floating seed gardens"]),
    cities,
    architecture: pick(seed, "arch", ["arched windows, tiled roofs, mosaic doors",
      "spiral towers with ring balconies", "stained-glass domes and clock spires",
      "carved stone facades with banner poles", "glasshouse arcades and canal steps"]),
    materials: pick(seed, "materials", ["polished starstone and brass inlay",
      "woven light-fiber and cedar", "frosted crystal and copper seams",
      "glazed ceramic and dark timber", "pearl composite and gold trim"]),
    atmosphere: pick(seed, "atmo", ["violet nebula haze with drifting motes",
      "golden dawn mist", "teal aurora veils", "rose storm light",
      "clear starfield noon", "silver rain shimmer"]),
    weather: pick(seed, "weather", ["gentle comet showers", "warm trade winds",
      "singing rain", "snow-globe flurries", "electric firefly nights",
      "slow rolling fog banks"]),
    flora: pick(seed, "flora", ["lantern orchids and moon ferns",
      "crystal succulents", "singing reed beds", "starfruit vines",
      "glowcap mushrooms", "aurora pines"]),
    fauna: pick(seed, "fauna", ["tiny dragonflies with prism wings",
      "round moon-moths", "river otters in scarves (original critters)",
      "cloud sheep", "lantern beetles", "tidepool starfish choirs"]),
    lights: pick(seed, "lights", ["warm window grids and harbor beacons",
      "portal-ring glow and street lanterns", "firefly lanes and tower eyes",
      "neon market signs (original glyphs)", "candlelit bridges"]),
    transport: pick(seed, "transport", ["sky-boat canals and portal rings",
      "hover tram loops", "dragonfly gliders", "crystal cable cars",
      "sail barges and starship docks"]),
    layers: [
      { name: "Foreground", depth: "near", detail: `${terrain.split(" ")[0]} silhouettes, flora close-ups, path stones, lantern posts` },
      { name: "Midground", depth: "mid", detail: `${cities}, bridges, markets, district lights, citizens in motion` },
      { name: "Background", depth: "far", detail: "mountain/skyline haze, moons and rings, ship lanes, nebula depth" },
      { name: "Atmosphere", depth: "air", detail: "clouds, weather particles, god-rays, terminator shadow, atmospheric perspective" },
    ],
    fingerprint: Math.floor(seedHash(seed + ":planet-fine") * 1e9).toString(36),
  };
}

export interface CharacterFineDetail {
  outfitLayers: string; fabric: string; emblem: string;
  accessories: string; prop: string; posture: string;
  gesture: string; effect: string; fingerprint: string;
}

export function characterFineDetail(seed: string): CharacterFineDetail {
  return {
    outfitLayers: pick(seed, "outfit", [
      "layered robe with sash, shoulder mantle, and hem embroidery",
      "patched explorer jacket over star-chart tee, utility belt, knee boots",
      "ceremonial armor plates over quilted tunic, cape clasp, gauntlets",
      "cozy knit layers, scarf, fingerless gloves, story satchel",
      "sleek flight suit with harness rings, patches, and glow trim",
      "festival coat with ribbon tails, brocade vest, polished shoes"]),
    fabric: pick(seed, "fabric", ["woven light-fiber with subtle star pattern",
      "brushed velvet with brass thread", "weathered canvas and leather straps",
      "iridescent scale-mail cloth", "soft cloud-wool with stitched constellations"]),
    emblem: pick(seed, "emblem", ["crescent-and-comet sigil", "open book star",
      "ringed planet badge", "lantern flame mark", "wave-and-moon crest",
      "three-stars triangle (Moon clue motif)"]),
    accessories: pick(seed, "acc", ["star earring and braided cord bracelet",
      "crystal circlet and moon pin", "glow glasses and pocket orrery",
      "feather charm and ring of keys", "tiny planet charm necklace"]),
    prop: pick(seed, "prop", ["orb staff with swirling galaxy core",
      "story scroll case", "brass telescope", "lantern of captured dawn",
      "hover sketchbook", "compass that points to stories"]),
    posture: pick(seed, "posture", ["confident stride, chin up",
      "curious lean, head tilted", "guardian stance, feet planted",
      "playful bounce on toes", "calm scholar poise, hands clasped"]),
    gesture: pick(seed, "gesture", ["talks with sweeping hand arcs",
      "counts points on fingers", "taps chin while thinking",
      "waves both hands when excited", "gentle palm-up storytelling gestures"]),
    effect: pick(seed, "effect", ["gold sparkle trail", "ice crystal motes",
      "ember wisps", "leaf swirl", "cosmic star dust", "water droplet orbit",
      "shadow ribbon", "lightning hairline arcs"]),
    fingerprint: Math.floor(seedHash(seed + ":char-fine") * 1e9).toString(36),
  };
}

export interface ShipFineDetail {
  name: string; registry: string; hull: string; panels: string;
  cockpit: string; wings: string; engines: string; trail: string;
  materials: string; colors: { hull: number; accent: number; glow: number };
  interior: string[]; states: string; fingerprint: string;
}

const SHIP_A = ["Aurora", "Nebula", "Comet", "Moonlit", "Starforge",
  "Velvet", "Crystal", "Ember", "Lumen", "Driftwood"];
const SHIP_B = ["Voyager", "Lantern", "Harbor", "Compass", "Garden",
  "Archive", "Meadow", "Beacon", "Cartographer", "Storyteller"];

export function shipFineDetail(seed: string): ShipFineDetail {
  const name = `${pick(seed, "shipa", SHIP_A)} ${pick(seed, "shipb", SHIP_B)}`;
  return {
    name,
    registry: `MOA-${int(seed, "reg", 100, 999)}-${int(seed, "reg2", 10, 99)}`,
    hull: pick(seed, "hull", ["swept teardrop hull with ring dock",
      "cathedral-arch hull with side sails", "rounded lantern hull with dome bridge",
      "manta-wing hull with twin tails", "spiral shell hull with garden dome"]),
    panels: pick(seed, "panels", ["seamed armor panels, rivet lines, glowing window rows",
      "mosaic tile plating with brass seams", "smooth pearl composite with light strips",
      "etched star-chart hull art (original glyphs)", "layered scale plating with emblem crest"]),
    cockpit: pick(seed, "cockpit", ["panoramic crystal bridge with holo star table",
      "cozy brass-and-glass cockpit with story shelves",
      "garden dome bridge with telescope perch"]),
    wings: pick(seed, "wings", ["swept fins with aurora membranes",
      "ring wing with portal glow", "layered feather sails",
      "crystal shard wings", "retractable solar petals"]),
    engines: pick(seed, "engines", ["twin nebula thrusters with ring nozzles",
      "triple comet engines with swirl intakes",
      "single great lantern drive with orbiting sparks"]),
    trail: pick(seed, "trail", ["gold sparkle wake", "violet nebula ribbon",
      "ice crystal contrail", "ember comet tail", "rainbow soap-bubble stream"]),
    materials: pick(seed, "shipmat", ["starstone composite and brass",
      "pearl ceramic and dark timber", "frosted crystal and copper",
      "woven light-fiber sails over alloy ribs"]),
    colors: {
      hull: int(seed, "hullhue", 0, 359),
      accent: int(seed, "acchue", 0, 359),
      glow: int(seed, "glowhue", 0, 359),
    },
    interior: [
      "Bridge: captain chair, holo star table, crew stations with face-screen consoles",
      "Lounge: story shelves, planet-view window, companion perch",
      "Workshop: maker bench, tool wall, prototype shelf",
      "Companion quarters: nest bed, toy chest, snack dispenser",
      "Trophy wall: quest badges, Three Hidden Moons clue board (no locations)",
      "Docking ring: airlock with status lights, cargo pods, launch rails",
    ],
    states: "Docked / launching / cruising / landing / shield shimmer / engine glow — cosmetic states only, no pay-to-win stats.",
    fingerprint: Math.floor(seedHash(seed + ":ship-fine") * 1e9).toString(36),
  };
}
