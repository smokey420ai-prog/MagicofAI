/* v47 Depth & Polish (local, Dec 28 2026) — deterministic seeded
 * depth layer inherited by every planet: cinematic ambience,
 * citizen micro-routines, studio/theater building variants, story
 * beats, quest twists, mini-game variants, Royale daily mutator.
 * Original Magic names only. Preview free; actions keep existing
 * credit rules (success-only, owner James 0). Seeded generated
 * detail + handcrafted flagships — never hand-authored millions. */

function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed: number) {
  let a = seed || 1;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = <T,>(r: () => number, arr: readonly T[]): T => arr[Math.floor(r() * arr.length)];

const AMBIENCE = ["aurora ribbons over lit rooftops","low mist curling through lantern streets","comet trails reflected in canal water","firefly constellations in the market square","golden-hour haze on crystal spires","moonlit rain that sparkles but never soaks","petal snow drifting past neon signs","distant whale-song from the sky docks","ember motes rising from festival braziers","prism dew on every window at dawn"] as const;
const SOUNDSCAPE = ["soft chime winds and distant choir pads","market chatter, fountain bells, gentle strings","night crickets layered under a warm synth hum","harbor gulls, rope creaks, accordion far away","rain on awnings with a mellow piano motif","festival drums fading into evening birdsong"] as const;
const ROUTINES = ["opens the bakery shutters and waves at early flyers","tunes a street instrument while citizens gather","walks a pocket dragon around the fountain twice","repairs a neighbor's hover-cart for free","paints today's sky colors on the district board","teaches three youngsters a kindness-law greeting","tends rooftop gardens and shares the harvest","rehearses a festival dance with the theater troupe"] as const;
const STUDIO_FORMS = ["storybook cottage with a glowing round window","sleek business tower with a skybridge studio","crystal greenhouse workshop","retro diner converted into a sound stage","treehouse studio with rope-bridge editing bay","lighthouse studio overlooking the district","castle turret studio with banner screens","hover-barge studio docked at the canal"] as const;
const THEATER_FORMS = ["velvet-domed mini theater with marquee stars","open-air amphitheater under a hologram moon","cozy barn theater with string-light lobby","crystal palace cinema with prism screen","sky-dock drive-in for hover chairs","underground grotto theater with echo acoustics"] as const;
const STORY_BEATS = ["a lost festival lantern holds a clue only kindness reveals","two rival guilds must co-host the district parade","the oldest citizen remembers a door that was never built","a shy performer needs a brave first audience","the market clock runs backward for one magical hour","a visiting sky-pirate trades maps for stories, not gold"] as const;
const QUEST_TWISTS = ["the villain is protecting the district from a bigger storm","the treasure is a recipe everyone already half-remembers","your companion recognizes the stranger's song","the shortcut works only when you help someone first","the final door opens to music you made in a studio"] as const;
const GAME_VARIANTS = ["Lantern Relay: pass the glow before the mist closes in","Rooftop Garden Rush: plant, water, and defend from giggle-gusts","Echo Choir: repeat the district melody in harmony","Star Cartographer: chart three constellations against the clock","Kindness Courier: deliver parcels and compliments across town"] as const;
const MUTATORS = [
  { name: "Comet Shower", rule: "Supply comets fall twice as often; everyone hears the chime." },
  { name: "Low-Gravity Lanes", rule: "Jump higher in marked lanes; fall damage stays family-safe (none)." },
  { name: "Lantern Fog", rule: "Soft fog rolls in; lanterns and companion scouts shine brighter." },
  { name: "Double Harvest", rule: "Starwood, stone, and crystal nodes yield double materials." },
  { name: "Shield Bloom", rule: "Shield pickups also grant a short speed bloom." },
  { name: "Quiet Storm", rule: "Nebula Storm shrinks slower; final circle rewards patience." },
] as const;

export interface V47Depth {
  ambience: string; soundscape: string; citizenRoutine: string;
  studioForm: string; theaterForm: string; storyBeat: string;
  questTwist: string; gameVariant: string; fingerprint: string;
}

export function v47DepthFor(planetId: string, day = new Date().toISOString().slice(0, 10)): V47Depth {
  const r = rng(hashSeed(`v47:${planetId}:${day}`));
  const d: V47Depth = {
    ambience: pick(r, AMBIENCE), soundscape: pick(r, SOUNDSCAPE),
    citizenRoutine: pick(r, ROUTINES), studioForm: pick(r, STUDIO_FORMS),
    theaterForm: pick(r, THEATER_FORMS), storyBeat: pick(r, STORY_BEATS),
    questTwist: pick(r, QUEST_TWISTS), gameVariant: pick(r, GAME_VARIANTS),
    fingerprint: "",
  };
  d.fingerprint = hashSeed(JSON.stringify(d)).toString(16).slice(0, 8);
  return d;
}

export function v47RoyaleMutator(day = new Date().toISOString().slice(0, 10)) {
  const r = rng(hashSeed(`v47-royale:${day}`));
  return pick(r, MUTATORS);
}
