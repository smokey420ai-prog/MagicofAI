/* Planet scene generator (v30, Dec 24, 2026).
 * Deterministic walkable scene for EVERY planet detail page:
 * seeded districts/places, obstacles, collectibles, living-face
 * citizens, keeper lines, palette — derived from planet id/name/
 * genre/subcollection so cartoon, horror, movie, game, TV and
 * app/tool planets each feel different, consecutive planets differ,
 * and no per-planet assets are stored. Pure CPU, no GPU, original
 * generated content only. Movement itself is free; collecting a
 * quest item / talking costs 1 credit on success (owner free) via
 * the movement stage's server receipt. */
import type { Obstacle, WorldObject } from "@/lib/avatarMovement";
import type { Expression } from "@/lib/livingFace";
import { citizenSpecies } from "@/lib/speciesV36";

export interface SceneCitizen {
  name: string; role: string; x: number; y: number;
  expression: Expression; seed: string;
  speciesLabel: string; speciesIcon: string;
}
export interface PlanetScene {
  title: string;
  sky: string;
  places: Record<string, { x: number; y: number; icon: string }>;
  obstacles: Obstacle[];
  objects: WorldObject[];
  citizens: SceneCitizen[];
  keeperName: string;
  keeperLines: string[];
  seedPrefix: string;
  crowdNote: string;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed: number) {
  let a = seed || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T,>(r: () => number, arr: readonly T[]) => arr[Math.floor(r() * arr.length)];

const FIRST = ["Astra", "Briar", "Cosmo", "Della", "Ember", "Fable", "Glimmer", "Halo",
  "Ivo", "Juniper", "Koda", "Luma", "Mica", "Nova", "Ondine", "Pippa", "Quill", "Runa",
  "Solace", "Tillo", "Uma", "Vesper", "Wren", "Yara", "Zephyr", "Ansel", "Bramble", "Cinder"];
const LAST = ["Starwhistle", "Moonberry", "Galewind", "Petalforge", "Comettail", "Lanternwick",
  "Nebulane", "Orbitelle", "Crystalpine", "Dreamharbor", "Sparklemere", "Tidewalker",
  "Emberlyn", "Willowshade", "Prismvale", "Fogkeeper", "Reelwright", "Dioramawick"];
const ROLES = ["market keeper", "citizen teacher", "quest giver", "storyteller",
  "shipwright", "garden tender", "archive guide", "festival host", "mini-quest giver",
  "creature caretaker", "portal warden", "song keeper"];
const EXPRESSIONS: Expression[] = ["happy", "curious", "excited", "playful", "proud",
  "thoughtful", "determined", "surprised"];
const HORROR_EXPRESSIONS: Expression[] = ["worried", "determined", "curious", "thoughtful", "surprised"];

const PLACE_SETS: Record<string, [string, string][]> = {
  cartoon: [["market", "🛒"], ["schoolhouse", "🏫"], ["portal", "🌀"], ["diner", "🍔"], ["keeper", "🎨"]],
  horror: [["market", "🕯️"], ["library", "📚"], ["portal", "🌑"], ["chapel yard", "⛪"], ["keeper", "🗝️"]],
  movie: [["market", "🎟️"], ["cinema", "🎬"], ["portal", "🌀"], ["garden", "🌿"], ["keeper", "🎭"]],
  game: [["market", "🛡️"], ["arena", "⚔️"], ["portal", "🌀"], ["training yard", "🎯"], ["keeper", "🧙"]],
  tv: [["market", "📺"], ["studio", "🎥"], ["portal", "🌀"], ["diner", "☕"], ["keeper", "🎙️"]],
  app: [["market", "🛒"], ["workshop", "🛠️"], ["portal", "🌀"], ["garden", "🌿"], ["keeper", "🧙"]],
};
const OBSTACLE_LABELS = ["Moon fountain", "Story tree", "Crystal rock", "Lantern arch",
  "Old starship hull", "Singing stone", "Festival stage", "Clockwork well"];
const QUEST_ITEMS: [string, string][] = [["Star Crystal", "💎"], ["Moon Key", "🗝️"],
  ["Hidden Moon Fragment", "🌑"], ["Story Reel", "🎞️"], ["Comet Shard", "☄️"]];
const CARRY_ITEMS: [string, string][] = [["Story Scroll", "📜"], ["Glow Apple", "🍎"],
  ["Star Popcorn", "🍿"], ["Moon Soda", "🥤"], ["Lantern", "🏮"], ["Quest Map", "🗺️"]];

export function planetScene(input: {
  id: string; name: string; cls?: string; genre?: string;
  subcollection?: string | null; hue?: number; districts?: string[];
}): PlanetScene {
  const r = rng(hash(`scene|${input.id}|${input.name}`));
  const kind = input.subcollection === "TV Cartoon Planets" ? "cartoon"
    : input.subcollection === "Horror Planets" ? "horror"
    : input.cls === "movie" ? "movie" : input.cls === "game" ? "game"
    : input.cls === "tv" ? "tv" : "app";
  const hue = input.hue ?? Math.floor(r() * 360);
  const sky = kind === "horror"
    ? "linear-gradient(180deg,#0b0f1e 0%,#1c2338 45%,#14251c 100%)"
    : kind === "cartoon"
      ? `linear-gradient(180deg,hsl(${hue} 85% 62%) 0%,hsl(${(hue + 50) % 360} 85% 55%) 45%,hsl(140 65% 38%) 100%)`
      : `linear-gradient(180deg,hsl(${hue} 70% 16%) 0%,hsl(${(hue + 40) % 360} 65% 30%) 45%,hsl(${(hue + 120) % 360} 45% 22%) 100%)`;
  const spots = [{ x: 14, y: 14 }, { x: 86, y: 12 }, { x: 88, y: 50 }, { x: 14, y: 50 }, { x: 58, y: 30 }];
  const places: PlanetScene["places"] = {};
  PLACE_SETS[kind].forEach(([name, icon], i) => { places[name] = { ...spots[i], icon }; });
  const obstacles: Obstacle[] = [0, 1, 2].map((i) => ({
    x: 24 + r() * 52, y: 12 + r() * 38, r: 4 + r() * 2.5,
    label: OBSTACLE_LABELS[(hash(input.id) + i * 3) % OBSTACLE_LABELS.length],
  }));
  const quest = QUEST_ITEMS[hash(input.id + "q") % QUEST_ITEMS.length];
  const quest2 = QUEST_ITEMS[(hash(input.id + "q2") + 1) % QUEST_ITEMS.length];
  const carry = CARRY_ITEMS[hash(input.id + "c") % CARRY_ITEMS.length];
  const carry2 = CARRY_ITEMS[(hash(input.id + "c2") + 2) % CARRY_ITEMS.length];
  const objects: WorldObject[] = [
    { id: "quest-1", name: quest[0], icon: quest[1], x: 34 + r() * 20, y: 40 + r() * 14, questItem: true },
    { id: "quest-2", name: quest2[0], icon: quest2[1], x: 70 + r() * 18, y: 22 + r() * 16, questItem: true },
    { id: "carry-1", name: carry[0], icon: carry[1], x: 18 + r() * 16, y: 28 + r() * 14 },
    { id: "carry-2", name: carry2[0], icon: carry2[1], x: 54 + r() * 20, y: 46 + r() * 10 },
  ];
  const exprs = kind === "horror" ? HORROR_EXPRESSIONS : EXPRESSIONS;
  const citizens: SceneCitizen[] = Array.from({ length: 6 }, (_, i) => {
    const name = `${pick(r, FIRST)} ${pick(r, LAST)}`;
    const sp = citizenSpecies(
      { id: input.id, name: input.name, cls: input.cls, genre: input.genre,
        subcollection: input.subcollection ?? undefined },
      `scene-citizen|${i}|${name}`);
    return {
      name, role: pick(r, ROLES),
      x: 10 + r() * 80, y: 16 + r() * 40,
      expression: exprs[Math.floor(r() * exprs.length)],
      seed: `${input.id}|citizen|${i}|${name}`,
      speciesLabel: sp.label, speciesIcon: sp.family.icon,
    };
  });
  const keeperName = `Keeper ${pick(r, FIRST)}`;
  const district = input.districts?.[0] ?? "the arrival plaza";
  const keeperLines = [
    `${keeperName}: “Welcome to ${input.name}. ${district} is alive today — every citizen here has their own mini-quest and story.”`,
    `${keeperName}: “This planet's storyline echoes the Three Hidden Moons, hidden in a dark place inside a dark room inside a dark place. Collect the ${quest[0]} and I'll share the next clue.”`,
    `${keeperName}: “Walk, run, tap, steer with a controller, or just tell your avatar and companion what to do. Say: companion, fetch.”`,
  ];
  return {
    title: `🚶 Walk ${input.name} — avatar, companion & citizens`,
    sky, places, obstacles, objects, citizens, keeperName, keeperLines,
    seedPrefix: input.id,
    crowdNote: kind === "horror"
      ? "Near citizens show full living faces (blink, breathe, expressions); the wider crowd is summarized for performance. Horror intensity labels and reduced-scares/exit controls stay in the planet package above."
      : "Near citizens show full living faces (blink, breathe, gaze, expressions); mid/far crowd is summarized for phone performance (LOD) — never claimed as every citizen fully animated at once.",
  };
}
