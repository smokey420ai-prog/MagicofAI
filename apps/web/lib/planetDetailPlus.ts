/* Planet Detail Plus (v28 Detail + Graphics wave, Dec 23, 2026).
 *
 * Adds a second, visual-first layer of generated detail on top of
 * the v27 planet package: arrival scene, sensory portrait,
 * ecology web, district postcards, story chapter beats, dialogue
 * openers for speech-to-speech characters, an extreme-challenge
 * ladder, and a Three Hidden Moons clue echo that never reveals
 * a location. Deterministic per planet id; original wording;
 * generated combinations + handcrafted flagships, labelled as
 * such in the UI. No credit rules change: preview/detail free,
 * actions inside cost credits shown first on success, owner 0. */
import {
  planetVisualGenome, type PlanetVisualGenome, type PlanetVisualInput,
} from "@/lib/planetVisuals";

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

export interface PlanetDetailPlus {
  visual: PlanetVisualGenome;
  arrival: string;
  sensory: { sky: string; sound: string; scent: string; ground: string };
  ecology: { stewardship: string; migration: string; conservationQuest: string };
  chapters: { title: string; beat: string }[];
  dialogueOpeners: { role: string; line: string; topic: string }[];
  challengeLadder: { tier: string; challenge: string; safeguard: string }[];
  moonEcho: string;
  graphicsNote: string;
  accessibilityNote: string;
}

const ARRIVALS = [
  "Your ship slips through a portal ring and the whole horizon lights up at once",
  "The landing dock bell rings three times as lanterns rise to meet you",
  "Clouds part over the arrival plaza and a parade of tiny sky-boats escorts you down",
  "A keeper waves from the observatory steps while festival banners unfurl",
  "You step off the tram ribbon into warm light, music, and the smell of festival bread",
  "The portal closes behind you with a soft chime and the district lights blink hello",
] as const;
const STEWARDSHIP = [
  "Citizens rotate garden duty so every district keeps a green heart",
  "Keepers log crystal growth and prune only fallen shards for crafting",
  "Harbor crews clear sky-lanes of drifting sparkle-ice each dawn",
  "Story trees are watered with collected rain and recorded memories",
  "Night crews dim non-essential lights so nocturnal fauna can rest",
] as const;
const MIGRATIONS = [
  "Aurora moths cross the districts at dusk, carrying pollen between gardens",
  "Starlight koi follow the canal moon-cycle from harbor to library steps",
  "Cloud shepherds move their flocks along the high terraces each season",
  "Paper cranes migrate to the festival roof before the first snow",
  "Ember dragonlings circle the warm vents, then nap in the observatory eaves",
] as const;
const CONSERVATION = [
  "Help replant a moonberry terrace before the harvest fair",
  "Guide lost lantern fireflies back to the whispering grass",
  "Repair a cracked canal gate with the maker crew",
  "Chart a safe sky-lane around the nesting crystal deer",
  "Restore a faded story mural with the keeper's pigments",
] as const;
const CHAPTER_TITLES = [
  "Arrival of the Stranger", "The Keeper's Request", "A Rumor in the Market",
  "The District That Forgot", "Choice at the Portal", "The Festival Turns",
  "What the Citizens Knew", "The Rival's Bargain", "A Light in the Dark Room",
  "The Road Between Districts", "The Moon Echo", "Homecoming Parade",
] as const;
const BEATS = [
  "A small kindness in the arrival plaza changes who trusts you later",
  "The quest giver hides a worry behind a joke; listening unlocks the true objective",
  "Two districts disagree about the festival route, and your choice reshapes the parade",
  "A citizen mini-quest reveals the shortcut the main quest never mentions",
  "The rival offers power without patience; the keeper offers patience without power",
  "A lost keepsake, returned, becomes the key to a locked story door",
  "The mini-game champion knows a rumor about a door that only opens in darkness",
  "Weather turns mid-quest and the citizens improvise a lantern-lit detour",
  "An old mural shows this planet's founder making the same choice you face now",
  "The epilogue festival names a new dish, dance, or star after your decision",
] as const;
const OPENERS: { role: string; line: string; topic: string }[] = [
  { role: "Quest Giver", line: "You arrived on the right tide. Our story needs a brave listener first, and a hero second.", topic: "the planet's mini storyline" },
  { role: "Keeper", line: "Mind the dark room behind the archive. Some doors are rumors until the moons agree.", topic: "Three Hidden Moons clues" },
  { role: "Citizen Teacher", line: "Pick a skill moon and I will teach you the first spark, step by step.", topic: "learning paths" },
  { role: "Companion Guide", line: "I know every district shortcut and most of the snack stalls. Where shall we wander?", topic: "districts and secrets" },
  { role: "Rival", line: "Beat my challenge fairly and I will tell you what the festival lights are hiding.", topic: "extreme challenges" },
  { role: "Maker", line: "Bring me an idea and we will build it right here on this planet.", topic: "creating with credits" },
];
const CHALLENGES = [
  { tier: "Gentle", challenge: "Story walk with citizen helpers and no timer", safeguard: "Free hints, skip-to-story option" },
  { tier: "Adventurer", challenge: "District puzzle chain with one optional race", safeguard: "Checkpoints at every district" },
  { tier: "Heroic", challenge: "Boss or rival duel with diplomacy alternative", safeguard: "Kindness path always available" },
  { tier: "Elite", challenge: "Timed multi-stage trial across three districts", safeguard: "Progressive free hints, anti-farming caps" },
  { tier: "Nightmare", challenge: "Survival night: weather, fog and a keeper's riddle", safeguard: "Reduced-scares mode, instant exit" },
  { tier: "Mythic — Extremely Difficult", challenge: "Optional extreme gauntlet: boss phases + puzzle chain + creation trial", safeguard: "Cost/reward shown first, checkpoints, no pay-to-win, owner free" },
] as const;
const MOON_ECHOES = [
  "A mural here shows three moons reflected in a door that has no handle",
  "Citizens hum a lullaby about a dark room inside a darker hill, then laugh it off",
  "The keeper's ledger lists a moon that only appears in other planets' stories",
  "A festival lantern is always left unlit, 'for the moon that hides'",
  "Star charts here mark a blank circle where no telescope has ever found a moon",
  "An old citizen mini-quest ends with a key shaped like a crescent, fitting nothing here",
] as const;

export function planetDetailPlus(input: PlanetVisualInput): PlanetDetailPlus {
  const visual = planetVisualGenome(input);
  const r = rng(`v28-detail|${input.id}`);
  const name = input.name ?? "this planet";
  const chapterIdx = new Set<number>();
  while (chapterIdx.size < 4) chapterIdx.add(Math.floor(r() * CHAPTER_TITLES.length));
  const chapters = Array.from(chapterIdx).map((i) => ({
    title: CHAPTER_TITLES[i],
    beat: `${pick(r, BEATS)} — here on ${name}, among the ${visual.biome}.`,
  }));
  const openerIdx = new Set<number>();
  while (openerIdx.size < 4) openerIdx.add(Math.floor(r() * OPENERS.length));
  return {
    visual,
    arrival: `${pick(r, ARRIVALS)} — ${visual.dayPhase} over the ${visual.biome}, ` +
      `${visual.weather}, ${visual.skyPhenomenon} overhead.`,
    sensory: {
      sky: `${visual.atmosphere}; ${visual.skyPhenomenon}; ${visual.moons.length} moon${visual.moons.length > 1 ? "s" : ""} (${visual.moons.map((m) => m.name).join(", ")})`,
      sound: visual.soundscape,
      scent: visual.scent,
      ground: visual.groundFeel,
    },
    ecology: {
      stewardship: pick(r, STEWARDSHIP),
      migration: pick(r, MIGRATIONS),
      conservationQuest: pick(r, CONSERVATION),
    },
    chapters,
    dialogueOpeners: Array.from(openerIdx).map((i) => OPENERS[i]),
    challengeLadder: CHALLENGES.map((c) => ({ ...c })),
    moonEcho: `${pick(r, MOON_ECHOES)}. It points onward in the Three Hidden Moons ` +
      `main arc and never reveals where the moons hide.`,
    graphicsNote:
      `Original generated ${visual.artStyle} artwork in the ${visual.paletteName} palette — ` +
      `${visual.terrain}, ${visual.architecture}, ${visual.flora}, ${visual.fauna}, ` +
      `${visual.transport}. Pure SVG/CSS on CPU, no GPU required, no copyrighted assets.`,
    accessibilityNote:
      "Motion pauses automatically with reduced-motion settings; labels and text " +
      "descriptions carry every visual detail; horror planets keep intensity labels, " +
      "reduced-scares and instant exit; no autoplay audio, no flashing effects.",
  };
}
