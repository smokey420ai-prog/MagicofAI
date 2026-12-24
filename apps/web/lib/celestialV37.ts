/* Celestial Multiverse (v37 addition, Dec 24, 2026 — James:
 * "And also add moons and suns and different stars in the
 * galaxies all in my multiverse").
 *
 * Deterministic seeded CELESTIAL SYSTEM for every one of the
 * exact 1,000,153 base planets (+ James-published additions):
 *  - 0–5 named moons: size, color, rings, craters, ice / volcanic
 *    / forest / crystal / ocean / desert surfaces, moon cities,
 *    phases, eclipses, tides, moonrise calendar, moon quests,
 *    loot and checkpoint shrines, species/culture festivals and
 *    myths tied to the moon cycle.
 *  - 1–3 suns: yellow / red / blue / white dwarf / giant, binary
 *    and trinary systems, sunrise/sunset colors, seasons and day
 *    length, solar storms and aurora.
 *  - Starfield density and colors, 3 named bright stars and
 *    constellations with original lore, nebula, comet, meteor
 *    showers, asteroid belt / ring system, nearby planets and
 *    the galaxy-arm view from the surface.
 *  - Galaxy placement across the Multiverse: spiral / barred /
 *    elliptical / irregular / ring / dwarf / colliding galaxies,
 *    named galaxy + sector + star cluster, map layers
 *    planet → system → galaxy → multiverse, travel lanes,
 *    portals and ship routes, galaxy theme and event arc.
 *    Starquest center galaxy, home galaxies and flagship
 *    galaxies stay distinct.
 *  - Story integration: moon phases unlock quests/games/loot,
 *    eclipse events, comet festivals, star-map puzzles,
 *    constellation clues, solar-storm rescues. The Three Hidden
 *    Moons remain hidden and special, distinct from ordinary
 *    moons — locations never revealed, clues only.
 *
 * HONEST COUNTS: celestial bodies are a generated/seeded catalog
 * layered on the exact 1,000,153 planet base — moons, suns,
 * stars and galaxies do NOT inflate the planet count. Moons are
 * visitable as scenes/quests where labelled, not counted as base
 * planets unless James publishes them. Viewing sky/map previews
 * is free; travel, moon quests, games and actions cost credits
 * shown first, charged only on success; owner James always
 * 0/unlimited; Credit Pack Store on every planet/flagship;
 * packs never raise allowance; no refunds. Original coined
 * names and lore throughout. */
import type { PlanetVisualInput } from "@/lib/planetVisuals";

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
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const NAME_A = ["Aurel", "Bel", "Cor", "Dawn", "El", "Fen", "Gal", "Hal", "Ith",
  "Jor", "Kel", "Lum", "Mir", "Nor", "Ost", "Pel", "Quel", "Rin", "Sel", "Tor",
  "Ul", "Vel", "Wyn", "Yar", "Zel", "Ash", "Bri", "Cas", "Del", "Ember"] as const;
const NAME_B = ["une", "ara", "ion", "eth", "ora", "is", "une", "ath", "iel",
  "ora", "une", "aris", "eth", "ora", "une", "ia", "on", "ara", "une", "is"] as const;
const MOON_SURFACES = ["ice", "volcanic", "forest", "crystal", "ocean", "desert",
  "cratered stone", "mushroom glow", "coral ring", "storm cloud", "golden dust",
  "frost flower"] as const;
const MOON_CITIES = ["a lantern-lit crater city", "dome villages under the ice",
  "treehouse ports in the moon-forest", "crystal spire observatories",
  "floating harbor towns", "no cities — a protected wild moon",
  "a single keeper's lighthouse and shrine", "festival grounds used one week a year",
  "underground glow-cavern markets", "sky-tram stations ringing the equator"] as const;
const MOON_MYTHS = ["citizens say it watches over travelers and blinks at liars",
  "grandmothers plant by its phases and argue about it happily",
  "its eclipse is the one night the district drums stop",
  "children leave ribbons for it at the checkpoint shrine",
  "sailors swear its tides carry messages from lost ships",
  "its full phase is when apologies are traditionally delivered",
  "the festival mask is carved to match its crescent",
  "companion creatures howl, sing or glow back at it in chorus",
  "its dark side holds the archive of unfinished stories",
  "lovers and rivals both make wishes on its first rising"] as const;
const SUN_TYPES = [
  { kind: "yellow sun", hue: 48, note: "warm golden daylight, classic blue-to-amber sunsets" },
  { kind: "red dwarf sun", hue: 12, note: "long crimson evenings, plants lean ruby and bronze" },
  { kind: "blue giant sun", hue: 215, note: "brilliant azure noon, violet shadows, short fierce summers" },
  { kind: "white dwarf sun", hue: 200, note: "small fierce pearl of light, crisp shadows, aurora often" },
  { kind: "orange giant sun", hue: 28, note: "huge amber disc, honeyed light, slow majestic seasons" },
  { kind: "rose sun", hue: 340, note: "pink-gold dawns, cotton-candy cloud decks at dusk" },
  { kind: "teal sun", hue: 175, note: "sea-glass daylight, emerald sunsets over the districts" },
  { kind: "violet sun", hue: 275, note: "lavender noon, silver-violet twilight, glowing flora" },
] as const;
const CONSTELLATION_SHAPES = ["a lantern keeper raising a light", "a companion creature mid-leap",
  "a ship with ribbon sails", "a story tree with five branches", "a dragon curled around a pearl",
  "a festival drum and two sticks", "a key turning in a starry lock", "a grandmother's rocking chair",
  "a kite with a comet tail", "a bridge of stepping-stone stars", "a teapot pouring the milky way",
  "a crown of small courages", "a whale carrying a city", "a dancer with a moon for a partner"] as const;
const CONSTELLATION_LORE = ["citizens navigate home by it and teach it to children first",
  "its brightest star is named for the planet's first keeper",
  "when it stands upright, the festival route is redrawn",
  "sailors and sky-couriers swear it points at safe harbor",
  "its story is told differently in every district, all of them true",
  "lovers meet under it; rivals pretend not to",
  "its fading at dawn is the signal to open the night bazaar stalls",
  "the archive keeps one page for every star in it, updated yearly"] as const;
const NEBULAE = ["a rose-and-gold nebula shaped like a festival banner",
  "a teal nebula threaded with silver star-rivers", "a violet nebula with a bright heart-star",
  "an amber nebula that glows after sunset like embers", "a green aurora-nebula curtain",
  "a blue nebula shaped like a sleeping dragon", "a pink nebula nursery of newborn stars",
  "no nebula — crystal-clear deep space and sharp stars"] as const;
const GALAXY_TYPES = ["spiral galaxy", "barred spiral galaxy", "elliptical galaxy",
  "irregular galaxy", "ring galaxy", "dwarf galaxy", "colliding galaxy pair",
  "lenticular galaxy"] as const;
const GALAXY_THEMES = ["lantern-lit star lanes and courier guilds",
  "ancient keeper archives and slow, kind politics", "festival circuits hopping planet to planet",
  "wild frontier sectors with uncharted moons", "crystal trade routes and prism shipyards",
  "story-tree worlds linked by root-portals", "aurora seas and sky-whale migrations",
  "quiet garden worlds and seed-ship caravans", "heroic team-up sectors and rescue beacons",
  "mystery sectors where maps gain streets"] as const;
const SECTORS = ["Lantern Reach", "Comet Shoals", "the Ribbon Arm", "Keeper's Vigil",
  "Festival Drift", "the Quiet Deep", "Aurora Verge", "Story-Tree Roots",
  "the Second-Chance Lanes", "Bell Chorus Expanse", "the Extra-Street Sector",
  "Moonberry Cluster"] as const;
const PHASES = ["new", "waxing crescent", "first quarter", "waxing gibbous",
  "full", "waning gibbous", "last quarter", "waning crescent"] as const;
const CELESTIAL_QUESTS = [
  "Moonrise rescue: guide a stranded sky-cart home by moonlight before the phase turns",
  "Eclipse festival: keep the district lanterns lit through totality, together",
  "Star-map puzzle: connect the constellation clues to find the hidden district gate",
  "Comet festival: catch comet-tail ribbons for the parade banner (catch-and-release sparkles)",
  "Solar-storm rescue: shield the harbor beacons while aurora dances overhead",
  "Moon-city delivery: carry the fragile parcel to the crater city shrine",
  "Meteor shower watch: catalog falling stars with citizen astronomers for the archive",
  "Tide festival: surf, sail or stroll the moon-pulled tide to the festival island",
  "Constellation clue hunt: each bright star hides one line of the Three Hidden Moons echo",
  "Binary sunset ceremony: help two districts celebrate both sunsets in one evening",
  "Ring-shard gathering: collect safe ring ice for the festival lanterns",
  "Aurora choir: sing with companion creatures under the solar-storm lights",
] as const;
const CELESTIAL_GAMES = [
  "Moon-phase memory pairs", "Constellation connect-the-stars puzzle",
  "Comet-tail ribbon race", "Eclipse lantern defense (kindly)",
  "Star-map hidden objects", "Meteor catalog rhythm taps",
  "Binary-sunset photo hunt", "Ring-shard crafting bench",
] as const;

export interface Moon {
  name: string; sizeKm: number; hue: number; surface: string;
  ringed: boolean; craters: string; cities: string; phase: string;
  phaseDay: number; cycleDays: number; tide: string; myth: string;
  visitable: string; x: number; y: number; r: number;
}
export interface Sun {
  name: string; kind: string; hue: number; note: string;
  x: number; y: number; r: number;
}
export interface Constellation { name: string; shape: string; lore: string; brightStar: string }
export interface CelestialSystem {
  moons: Moon[]; suns: Sun[]; systemLabel: string;
  starDensity: string; starColors: string;
  constellations: Constellation[];
  nebula: string; comet: string; meteorShower: string;
  asteroids: string; nearbyPlanets: string; galaxyArmView: string;
  galaxy: { name: string; type: string; sector: string; cluster: string;
    theme: string; eventArc: string; travel: string };
  calendar: string[]; eclipse: string; seasons: string; dayLength: string;
  quests: string[]; games: string[];
  culture: string; hiddenMoonsNote: string;
  fingerprint: string; signature: string; creditsNote: string;
}

const coined = (r: () => number) => pick(r, NAME_A) + pick(r, NAME_B);

export function celestialSystem(p: PlanetVisualInput): CelestialSystem {
  const name = p.name ?? "this planet";
  const r = rng(`${p.id}|celestial-v37`);
  /* Moons 0–5: weighted so most planets have 1–3, some none, some five. */
  const moonRoll = r();
  const moonCount = moonRoll < 0.08 ? 0 : moonRoll < 0.3 ? 1
    : moonRoll < 0.58 ? 2 : moonRoll < 0.8 ? 3 : moonRoll < 0.93 ? 4 : 5;
  const moons: Moon[] = Array.from({ length: moonCount }, (_, i) => {
    const surface = pick(r, MOON_SURFACES);
    const cycleDays = 18 + Math.floor(r() * 30);
    const phaseDay = Math.floor(r() * cycleDays);
    return {
      name: coined(r) + (i === 0 ? "" : ` ${["Minor", "the Younger", "Far", "Little", "the Fifth"][i - 1] ?? ""}`.trimEnd()),
      sizeKm: 400 + Math.floor(r() * 4200),
      hue: Math.floor(r() * 360),
      surface,
      ringed: r() < 0.22,
      craters: pick(r, ["smooth and bright", "lightly cratered", "ancient crater seas",
        "one great heart-shaped crater", "crater chains like footprints"]),
      cities: pick(r, MOON_CITIES),
      phase: PHASES[Math.floor((phaseDay / cycleDays) * 8) % 8],
      phaseDay, cycleDays,
      tide: pick(r, ["gentle double tides", "strong festival tides",
        "slow silver tides", "tides that hum through the harbor bells",
        "barely-there tides, mostly for poets"]),
      myth: pick(r, MOON_MYTHS),
      visitable: "visitable as a moon scene/quest (checkpoint shrine + loot), " +
        "labelled a moon — not counted in the 1,000,153 base planets",
      x: 8 + Math.floor(r() * 84), y: 8 + Math.floor(r() * 40),
      r: 3 + Math.floor(r() * 6),
    };
  });
  const sunCount = r() < 0.62 ? 1 : r() < 0.85 ? 2 : 3;
  const sunDefs = Array.from({ length: sunCount }, () => pick(r, SUN_TYPES));
  const suns: Sun[] = sunDefs.map((d, i) => ({
    name: coined(r) + (sunCount > 1 ? ` ${["Prime", "Second", "Third"][i]}` : ""),
    kind: d.kind, hue: d.hue, note: d.note,
    x: 12 + i * 34 + Math.floor(r() * 14), y: 14 + Math.floor(r() * 22),
    r: 6 + Math.floor(r() * 7),
  }));
  const systemLabel = sunCount === 1 ? `Single ${suns[0].kind} system`
    : sunCount === 2 ? `Binary sun system — ${suns.map((s) => s.kind).join(" + ")}`
    : `Trinary sun system — ${suns.map((s) => s.kind).join(" + ")}`;
  const constellations: Constellation[] = Array.from({ length: 3 }, () => ({
    name: `the ${cap(coined(r))} ${pick(r, ["Lantern", "Ribbon", "Keeper", "Drum", "Bridge", "Crown", "Whale", "Kite"])}`,
    shape: pick(r, CONSTELLATION_SHAPES),
    lore: pick(r, CONSTELLATION_LORE),
    brightStar: coined(r),
  }));
  const galaxyName = `${coined(r)} ${pick(r, ["Reach", "Drift", "Crown", "Veil", "Harbor", "Spiral", "Garden", "Vigil"])}`;
  const galaxyType = pick(r, GALAXY_TYPES);
  const calendar = moons.length
    ? moons.map((m) => `${m.name}: ${m.phase} tonight (day ${m.phaseDay + 1} of ${m.cycleDays}); ` +
        `full in ${((m.cycleDays - m.phaseDay + Math.floor(m.cycleDays / 2)) % m.cycleDays)} nights; ` +
        `moonrise ${pick(r, ["at dusk over the harbor", "late, over the observatory steps",
          "before dawn, silver and quiet", "with the festival drums", "behind the story tree"])}`)
    : ["No moons — citizens keep a star calendar instead, and the night bazaar never closes for moonrise"];
  const signature = [
    `${moonCount}moons`, moons.map((m) => `${m.name}:${m.surface}`).join(","),
    systemLabel, galaxyName, galaxyType,
    constellations.map((c) => c.name).join(","),
  ].join(" · ").slice(0, 220);
  return {
    moons, suns, systemLabel,
    starDensity: pick(r, ["sparse and sharp — every star named by somebody",
      "rich starfield, milky river overhead", "dense glittering sky, constellations crowded and friendly",
      "moderate stars with one brilliant galactic band", "deep dark sky, few stars, each one famous"]),
    starColors: pick(r, ["white, gold and ice-blue stars", "amber and rose stars with blue-white giants",
      "mostly silver stars, a few red elders", "rainbow starfield — teal, violet, gold and white",
      "warm gold stars over cool nebula light"]),
    constellations,
    nebula: pick(r, NEBULAE),
    comet: `${coined(r)}'s Comet returns every ${7 + Math.floor(r() * 40)} years; ` +
      pick(r, ["its tail is braided with festival ribbons by tradition",
        "citizens make one wish each and one promise each",
        "sky-couriers race its shadow for the parade banner",
        "its passing opens the comet festival and a star-map quest"]),
    meteorShower: pick(r, ["the Lantern Rain shower, peak during festival week",
      "silver meteor showers on clear autumn nights", "rare golden showers citizens catalog for the archive",
      "gentle nightly shooting stars, one wish per citizen by custom"]),
    asteroids: pick(r, ["a friendly asteroid belt mined for lantern glass",
      "a thin ring system of ice and crystal shards", "scattered shepherd asteroids with tiny shrines",
      "no belt — open lanes straight to the portal ring", "a double ring, one gold, one silver"]),
    nearbyPlanets: `${2 + Math.floor(r() * 6)} neighbor planets share this system; ` +
      pick(r, ["the nearest is a sister world with a trade festival",
        "a gas giant with ring cities anchors the outer lanes",
        "an ocean world and a desert world argue happily over tides",
        "a tiny garden world supplies the district markets"]),
    galaxyArmView: pick(r, ["the galaxy arm arcs overhead like a river of lanterns",
      "the galactic core glows beyond the observatory steps",
      "a neighboring galaxy hangs like a pearl in the dawn sky",
      "star clusters glitter along the arm, each a future journey"]),
    galaxy: {
      name: galaxyName, type: galaxyType,
      sector: pick(r, SECTORS),
      cluster: `${coined(r)} Star Cluster`,
      theme: pick(r, GALAXY_THEMES),
      eventArc: pick(r, ["the Lantern Lane Festival circuit arrives this season",
        "a comet caravan crosses the sector, quests in every port",
        "the sector keeper summit needs citizen delegates",
        "aurora seas are migrating — sky-whale watching quests open",
        "a mystery street has appeared on three planets at once"]),
      travel: "Map layers: planet → system → galaxy → multiverse. Ship lanes, " +
        "portal rings and fast-travel to visited worlds; Starquest Nexus is " +
        "the center galaxy hub, home galaxies stay invite-only and distinct, " +
        "flagship galaxies keep their own themes.",
    },
    calendar,
    eclipse: moons.length
      ? `Next eclipse: ${moons[0].name} crosses ${suns[0].name} in ${3 + Math.floor(r() * 60)} days — ` +
        "lantern festival, eclipse quest and checkpoint shrine blessing; photosensitivity-safe, reduced-motion static mode."
      : "No moons, so no lunar eclipses — citizens celebrate star-occultations instead, with the same lantern festival.",
    seasons: pick(r, ["four gentle seasons tuned by the sun's tilt",
      "two long seasons — festival bright and lantern cozy",
      "five seasons, the fifth being comet season",
      "mild seasons with one storm month citizens prepare for together",
      "aurora winter, bloom spring, long golden summer, harvest of names"]),
    dayLength: `${18 + Math.floor(r() * 16)}-hour days` +
      (sunCount > 1 ? `, with ${sunCount} sunsets citizens celebrate separately` : ""),
    quests: Array.from({ length: 4 }, (_, i) =>
      CELESTIAL_QUESTS[(Math.floor(r() * CELESTIAL_QUESTS.length) + i * 3) % CELESTIAL_QUESTS.length]),
    games: Array.from({ length: 3 }, (_, i) =>
      CELESTIAL_GAMES[(Math.floor(r() * CELESTIAL_GAMES.length) + i * 2) % CELESTIAL_GAMES.length]),
    culture: `Citizen clothing, emblems and calendars carry ${moons.length ? moons[0].name + "'s crescent" : "star charts"}; ` +
      `${suns[0].kind} colors trim uniforms and banners; health/mana checkpoint shrines ` +
      "glow brighter under moonrise and eclipse, and companion creatures react to phases.",
    hiddenMoonsNote:
      "The Three Hidden Moons are NOT among these ordinary moons — they stay " +
      "hidden in a dark place, inside a dark room, inside a dark place. " +
      "Constellation clues and eclipse echoes point onward only, never to " +
      "where a Hidden Moon sleeps. Progressive free hints, no pay-to-win.",
    fingerprint: `celestial-${hash(`${p.id}|${signature}`).toString(16).padStart(8, "0")}`,
    signature,
    creditsNote:
      "Viewing the sky, moons, suns, stars and galaxy map previews is free. " +
      "Travel, moon quests, celestial games and actions cost credits shown " +
      "first, charged only on real success, owner James always free/unlimited. " +
      "Moons/suns/stars/galaxies are a seeded celestial catalog layered on " +
      "the exact 1,000,153 base planets — they never inflate the planet " +
      "count. Insufficient credits opens this planet's Credit Pack Store; " +
      "packs never raise planet allowance; no refunds.",
  };
}

export const CELESTIAL_COUNTS = {
  moonsPerPlanet: "0–5", sunsPerPlanet: "1–3",
  constellationsPerPlanet: 3, galaxyTypes: GALAXY_TYPES.length,
  sunTypes: SUN_TYPES.length, moonSurfaces: MOON_SURFACES.length,
};
