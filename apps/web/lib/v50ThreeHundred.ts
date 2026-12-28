/* v50 Three Hundred Planets (Dec 28, 2026, James approved 7:02 AM EST):
   300 bigger planets x 20 walk-in worlds = 6,000 worlds, replacing the
   million-planet registry. App/tool/skill catalog capped at exactly
   200,000 entries distributed across the worlds (150,461 run/open inside
   + 49,539 launch-only official handoffs; paid tools stay out).
   Seeded generation: every planet/world different story/quests/graphics,
   same quality. Legacy million-era ids map deterministically onto the
   new planet/world so old links/favorites/history keep working. */
export const V50_PLANETS = 300;
export const V50_WORLDS_PER_PLANET = 20;
export const V50_WORLDS = 6000;
export const V50_CATALOG_TOTAL = 200000;
export const V50_CATALOG_INSIDE = 150461;
export const V50_CATALOG_LAUNCH_ONLY = 49539;
export const V50_ALLOWANCES: Record<string, number | null> = {
  starter: 10, creator: 30, pro: 75, studio: 150,
  universe: 225, trial: 225, multiverse: null, owner: null,
};
export const V50_GRAPHICS = [
  "Console-quality textures + material grain", "Dynamic spotlight shadows",
  "Anisotropic-style crisp angled surfaces", "Realistic reflections",
  "Zero pop-in streamed LOD", "Enhanced rendering toggle (HD+ profiles)",
  "Detailed terrain + massive draw distance", "Volumetric lighting + atmospheric particles",
  "Tactile diegetic gear (wrist phone, artifacts)", "Detailed architecture + dense NPC crowds",
  "Render scale up to 200% + sharpening", "90/120Hz where display supports, IPD sweet-spot guide",
  "PCVR streaming guidance", "Adaptive HD/4K where measured, honest labels",
  "Plain free tools + similar features/skills from other apps, original Magic names/designs, within 200,000 cap",
  "PBR-style materials: albedo/normal/roughness/metallic/AO simulated layered gradients + texture grain",
  "Baked-lighting gradients + simulated reflection probes, subtle bloom/color grade/tone map",
  "MSAA-style edge smoothing + supersampling, foveated center sharp / edges lighter",
  "Mip/aniso-style texture scaling, ASTC-like compression guidance, standalone vs PCVR profiles",
  "90-120Hz adaptive, no motion blur / depth-of-field sickness effects",
  "All free AI systems/tools + non-AI tools/features/skills/apps/websites, free/keyless first, no paid/trial/card, similar-not-exact",
  "Realistic movie-like 4K HD: cinematic letterbox cutscenes, filmic lighting/color, adaptive HD/4K-where-measured",
  "AI animation/VFX: lifelike characters, hyper-real environments, cinematic effects, motion prediction, secondary hair/cloth/physics, facial/lip-sync",
  "Studios: rotoscope/cleanup/tracking/compositing concepts, virtual production/XR, rendering/asset acceleration",
  "Reference look: dragon/brain/hologram/robot-hand VFX, spire city waterfalls, surreal creator world, wizard robot lightning orb",
  "Coral river sunset, cozy companion room, expressive creature waterfall bokeh, black dragon scales/eye, alpine lake reflections",
  "Surface texture everywhere: PBR-style grain/normal/roughness on ground, buildings, clothing, props and UI, LOD/FPS scaled",
];
const A = ["Velvet","Starlit","Ember","Crystal","Aurora","Nebula","Golden","Silent","Crimson","Lunar","Solar","Misty","Radiant","Shadow","Coral","Ivory","Obsidian","Amber","Zephyr","Onyx"];
const B = ["Harbor","Kingdom","Isles","Vale","Citadel","Garden","Reach","Depths","Spires","Meadows","Forge","Archive","Lagoon","Summit","Hollow","Market","Temple","Drift","Crown","Wilds"];
const GENRES = ["Fantasy","Sci-Fi","Horror","Comedy","Adventure","Mystery","Superhero","Storybook","Cyberpunk","Steampunk","Western","Musical","Romance","Noir","Kaiju","Underwater","Space Opera","Martial Arts","Cartoon","Cosmic"];
const WORLD_KINDS = ["Arrival Plaza","Studio District","Mini Theater Row","Quest Board Terrace","Citizen Homes","Market & Outfitter","Arena & Mini-Games","Library Archive","Ship Docks","Garden Sanctuary","Workshop Quarter","Festival Grounds","Hidden Clue Shrine","Companion Grove","Creator Showcase","Search Observatory","Home Galaxy Portal","Royale Training Grounds","Story Chapter Hall","Starlight Lookout"];
function hash(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function v50Planet(n: number) {
  const i = ((n - 1) % 300) + 1; const h = hash("planet-" + i);
  const genre = GENRES[h % GENRES.length];
  return { n: i, id: `planet-${i}`, name: `${A[h % 20]} ${B[(h >> 5) % 20]}`, genre,
    hue: h % 360, battleRoyale: i === 300,
    story: `Chapter saga of ${A[h % 20]} ${B[(h >> 5) % 20]}: a ${genre.toLowerCase()} main story with side arcs, citizen mini-quests, faction, exploration, daily and weekly missions — different from every other planet.`,
    catalogEntries: Math.floor(V50_CATALOG_TOTAL / V50_PLANETS) + (i <= V50_CATALOG_TOTAL % V50_PLANETS ? 1 : 0) };
}
export function v50Worlds(planetN: number) {
  const p = v50Planet(planetN);
  return WORLD_KINDS.map((kind, w) => { const h = hash(`${p.id}-world-${w + 1}`);
    return { n: w + 1, kind, name: `${kind} of ${p.name}`, hue: (p.hue + w * 18) % 360,
      story: `${kind} storyline ${w + 1}/20 on ${p.name}: own quests, missions, cast and mini-games.`,
      catalogEntries: Math.floor(V50_CATALOG_TOTAL / V50_WORLDS) + (((p.n - 1) * 20 + w) < V50_CATALOG_TOTAL % V50_WORLDS ? 1 : 0),
      fingerprint: h.toString(16) }; });
}
/** Legacy million-era id -> new planet/world (deterministic, stable). */
export function legacyToV50(id: string) {
  const m = /^(app-tool|movie|game|tv)-(\d+)$/.exec((id || "").toLowerCase());
  const pm = /^planet-(\d+)$/.exec((id || "").toLowerCase());
  if (pm) { const n = Number(pm[1]); return n >= 1 && n <= 300 ? { planet: v50Planet(n), world: 1, legacy: false } : null; }
  if (!m) return null;
  const num = Number(m[2]); const clsOffset = { "app-tool": 0, movie: 75, game: 150, tv: 225 }[m[1]] ?? 0;
  const planetN = clsOffset + ((num - 1) % 75) + 1;
  return { planet: v50Planet(planetN), world: ((num - 1) % 20) + 1, legacy: true };
}
