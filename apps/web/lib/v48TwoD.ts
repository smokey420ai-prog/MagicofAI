/* v48 2D Redesign (Dec 28, 2026, James latest-wins): characters,
 * villagers/citizens, companion, avatar, robots and holograms
 * redesigned from scratch as rich layered 2D art — realistic detail
 * (faces/hair/clothing/materials/lighting) blended with expressive
 * animation style (living faces, subtle squash/stretch, motion,
 * emotes). Everything 2D instead of 3D, 4K HD quality via
 * resolution-independent vector layers + adaptive HD/4K-where-
 * measured honest labels. VR shell/screens/controls remain; world
 * art is 2D. Original Magic designs only, no copied IP. Seeded
 * generation: every identity deterministic and different, near full
 * detail / mid simplified / far silhouettes (LOD), never a claim of
 * hand-drawn millions or photoreal film CGI. */

export const V48_EXPRESSIONS = [
  "neutral", "happy", "excited", "curious", "thoughtful", "surprised",
  "worried", "sad", "determined", "playful", "proud", "embarrassed",
  "scared", "angry", "sleepy", "laughing",
] as const;
export type V48Expression = (typeof V48_EXPRESSIONS)[number];

export const V48_KINDS = [
  "villager", "citizen", "avatar", "companion", "robot", "hologram",
  "keeper", "villain", "merchant", "guardian",
] as const;
export type V48Kind = (typeof V48_KINDS)[number];

const SKIN = ["#f6cfae", "#eebd93", "#d99a68", "#b87748", "#8c5632", "#6b3f24",
  "#cfe3c0", "#b8d8e8", "#d8c8f0", "#f0c8d8", "#a8e0d0", "#e8d8a8"];
const HAIR = ["#2a1c12", "#4a2c18", "#7a4a22", "#b07838", "#d8b878", "#e8e4da",
  "#8a2c3a", "#3a5a8a", "#2c7a6a", "#6a3a8a", "#c85a2c", "#1c2430"];
const CLOTH = ["#7a3a8a", "#2c5a9a", "#2c8a6a", "#b04a3a", "#c8922c", "#3a3a6a",
  "#8a2c5a", "#2a7a8a", "#5a7a2c", "#6a4a2c", "#a03a6a", "#2c3a4a"];
const HAIR_STYLES = ["waves", "braid", "mohawk", "bun", "long", "spikes",
  "curls", "bob", "ponytail", "mane", "crest", "shaved-pattern"] as const;
const TRAITS = ["horns", "long-ears", "wings", "tail", "antennae", "fins",
  "antlers", "halo-ring", "crystal", "feather-crest", "none", "glow-markings"] as const;
const OUTFITS = ["layered robe + sash", "armored vest + cloak", "royal coat + trim",
  "sky-pirate jacket", "steampunk harness", "neon cyber suit", "storybook dress coat",
  "knight tabard", "merchant apron + satchel", "guardian mantle", "casual explorer",
  "festival embroidered set"] as const;
const EMBLEMS = ["orb", "moon", "star", "comet", "leaf", "wave", "flame",
  "crystal", "ring", "wing", "key", "lantern"] as const;
const WEATHERS = ["aurora drift", "golden rain of light", "nebula mist",
  "crystal snowfall", "ember petals", "starlight drizzle", "violet storm glow",
  "sunbeam shafts"] as const;
const SKYLINES = ["lit spire districts", "floating island terraces",
  "crystal tower rows", "storybook rooftops", "neon portal arches",
  "harbor lantern masts", "mushroom-cap cottages", "ringed observatories"] as const;

function hash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function pick<T>(arr: readonly T[], h: number, salt: number): T {
  return arr[Math.abs(Math.imul(h ^ salt, 2654435761)) % arr.length];
}

export interface V48Character {
  kind: V48Kind; skin: string; hair: string; cloth: string; accent: string;
  hairStyle: string; trait: string; outfit: string; emblem: string;
  expression: V48Expression; hue: number; fingerprint: string;
  breathSeconds: number; blinkSeconds: number;
}

export function v48Character(seed: string, kind: V48Kind = "citizen"): V48Character {
  const h = hash(seed + ":" + kind);
  const hue = h % 360;
  return {
    kind,
    skin: pick(SKIN, h, 11), hair: pick(HAIR, h, 23),
    cloth: pick(CLOTH, h, 37), accent: `hsl(${(hue + 140) % 360} 85% 68%)`,
    hairStyle: pick(HAIR_STYLES, h, 41), trait: pick(TRAITS, h, 53),
    outfit: pick(OUTFITS, h, 67), emblem: pick(EMBLEMS, h, 71),
    expression: pick(V48_EXPRESSIONS, h, 83), hue,
    fingerprint: h.toString(36),
    breathSeconds: 3.2 + (h % 17) / 10,
    blinkSeconds: 2.6 + (h % 29) / 10,
  };
}

export interface V48World {
  weather: string; skyline: string; crowd: string; palette: string;
  fingerprint: string; cast: V48Character[];
}

export function v48World(planetId: string): V48World {
  const h = hash(planetId + ":v48");
  const kinds: V48Kind[] = ["villager", "citizen", "keeper", "merchant", "companion", "guardian"];
  return {
    weather: pick(WEATHERS, h, 97), skyline: pick(SKYLINES, h, 101),
    crowd: "layered 2D crowd — near villagers full living faces, mid simplified, far painted silhouettes",
    palette: `nebula hue ${h % 360} with painted rim light and cinematic shadow`,
    fingerprint: h.toString(36),
    cast: kinds.map((k, i) => v48Character(`${planetId}:cast:${i}`, k)),
  };
}

export const V48_HONEST =
  "Layered 2D cinematic art, resolution-independent and adaptive HD/4K-where-measured (2160p only where a render/source truly measures 3840×2160; your phone screen is never claimed 4K). Realistic detail blended with expressive animation style; browser CPU render, not photoreal film CGI or headset VR. Video generation stays free/keyless CPU animated/WebM lanes, labelled — no fake studio-video integration.";

export interface V48Mission { kind: string; title: string; story: string; reward: string; }
const MISSION_KINDS = ["Main story chapter","Side quest arc","Citizen mini-quest","Faction mission","Exploration mission","Daily mission","Weekly mission","Companion mission"] as const;
const MISSION_VERBS = ["Restore","Guard","Discover","Rescue","Reunite","Decode","Harvest","Escort","Repair","Celebrate","Investigate","Awaken"] as const;
const MISSION_OBJECTS = ["the lantern shrine","the sky-market bell","the waterfall gate","the moon garden","the crystal archive","the harbor beacon","the festival stage","the echo cavern","the star orchard","the portal ring"] as const;
export function v48Missions(planetId: string): V48Mission[] {
  const h = hash(planetId + ":missions");
  return MISSION_KINDS.map((kind, i) => ({
    kind,
    title: `${pick(MISSION_VERBS, h, 201 + i * 7)} ${pick(MISSION_OBJECTS, h, 307 + i * 11)}`,
    story: `Part of this planet's own story — different than the last planet (seed ${h.toString(36)}-${i + 1}), told with its cast, districts and Three Hidden Moons clue.`,
    reward: ["XP + checkpoint shrine","loot + friendship","stars + emblem progress","reputation + cosmetic","map reveal + collectible","daily stars","weekly trophy progress","companion bond"][i],
  }));
}

const MICRO = ["lit-window patterns","carved door runes","embroidered trim","painted stone texture","lantern glow halos","waterfall mist","sparkle jewelry","hair strand highlights","clothing folds/shadow","emblem engraving","rooftop gardens","portal ring glyphs","crowd silhouettes","weather particles","ground reflections","signage lettering","prop clutter","sky gradient bands","moon crater shading","ship-lane lights"] as const;
export function v48MicroDetail(planetId: string): string[] {
  const h = hash(planetId + ":micro");
  return Array.from({length:8},(_,i)=>pick(MICRO,h,401+i*13));
}
