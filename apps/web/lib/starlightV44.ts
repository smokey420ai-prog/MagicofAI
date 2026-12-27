/* Starlight Immersion v44 — original Magic of AI Multiverse look.
 * Dense, glowing, planet-hopping game-world feeling in Magic's own
 * style: neon-galaxy hub plaza, portal districts, cinematic fly-ins,
 * avatar glow identity, Three Hidden Moons key-ring HUD, and two
 * original flagship scenes (Comet Circuit race world, Aurora Drift
 * zero-g club). Everything here is an original Magic creation —
 * broad genre feeling only, no copied film names, characters,
 * scenes, vehicles, props, logos or trade dress.
 * Flagships live INSIDE the exact 1,000,153 base planets; this file
 * adds no planets and inflates no count. */

export interface PortalDistrict {
  id: string;
  name: string;
  icon: string;
  href: string;
  blurb: string;
  hue: number; // portal glow hue
  x: number; // plaza position 0..100
  y: number;
}

export const PORTAL_DISTRICTS: PortalDistrict[] = [
  { id: "planets", name: "Planet Portal Ring", icon: "🪐", href: "/planets", blurb: "Step through to 1,000,153 planets — app/tool, movie, game and TV worlds.", hue: 265, x: 50, y: 14 },
  { id: "starquest", name: "Starquest Nexus Gate", icon: "🌌", href: "/starquest", blurb: "The center-galaxy hub: quests, ships, avatar travel and the Three Hidden Moons arc.", hue: 210, x: 16, y: 30 },
  { id: "royale", name: "Magic Royale Drop Gate", icon: "👑", href: "/magic-royale", blurb: "Human lobby, party fill, labelled bot backfill — drop in together.", hue: 45, x: 84, y: 30 },
  { id: "theater", name: "Magic Theater Marquee", icon: "🎬", href: "/magic-theater-planet", blurb: "Legal-free classics, Magic Originals and watch parties under the marquee lights.", hue: 330, x: 12, y: 62 },
  { id: "race", name: "Comet Circuit Speedway", icon: "🏁", href: "/comet-circuit", blurb: "Original anti-grav comet racing through ring gates and nebula straights.", hue: 160, x: 88, y: 62 },
  { id: "club", name: "Aurora Drift Zero-G Club", icon: "🪩", href: "/aurora-drift-club", blurb: "Float, dance and drift through aurora ribbons in gentle zero gravity.", hue: 300, x: 30, y: 86 },
  { id: "studios", name: "Creator Studios Arcade", icon: "🎨", href: "/studios", blurb: "24 studios and 154 makers glowing down one neon arcade.", hue: 190, x: 70, y: 86 },
  { id: "home", name: "Home Galaxy Dock", icon: "🏡", href: "/my-galaxy", blurb: "Your invite-only home galaxy — 15 planets, host 3, each friend 2.", hue: 120, x: 50, y: 92 },
];

export const GLOW_IDENTITIES = [
  { id: "violet", name: "Nebula Violet", color: "#a78bfa" },
  { id: "cyan", name: "Portal Cyan", color: "#22d3ee" },
  { id: "rose", name: "Marquee Rose", color: "#f472b6" },
  { id: "gold", name: "Comet Gold", color: "#fbbf24" },
  { id: "mint", name: "Aurora Mint", color: "#34d399" },
  { id: "ember", name: "Ember Orange", color: "#fb923c" },
] as const;

export type GlowId = (typeof GLOW_IDENTITIES)[number]["id"];
export const GLOW_STORAGE_KEY = "moa-starlight-glow-v44";

export function loadGlow(): GlowId {
  try {
    const v = window.localStorage.getItem(GLOW_STORAGE_KEY);
    if (v && GLOW_IDENTITIES.some((g) => g.id === v)) return v as GlowId;
  } catch { /* private mode */ }
  return "violet";
}

export function glowColor(id: GlowId): string {
  return GLOW_IDENTITIES.find((g) => g.id === id)?.color ?? "#a78bfa";
}

/* Deterministic seed so a planet's fly-in skyline is stable per visit. */
export function starlightSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

export function seededRand(seedText: string) {
  let s = Math.floor(starlightSeed(seedText) * 2147483647) || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/* Device-power LOD: dense layers on strong phones, gentle on weak
 * ones, still frame under reduced-motion / data-saver. */
export interface ImmersionTier { stars: number; buildings: number; ships: number; particles: number; label: string }

export function immersionTier(): ImmersionTier {
  if (typeof window === "undefined") return { stars: 90, buildings: 42, ships: 5, particles: 26, label: "balanced" };
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const saver = !!nav.connection?.saveData;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = nav.deviceMemory || 4;
  if (reduced || saver) return { stars: 40, buildings: 22, ships: 2, particles: 0, label: "gentle (reduced-motion / data-saver)" };
  if (cores >= 8 && mem >= 6) return { stars: 220, buildings: 96, ships: 12, particles: 70, label: "cinematic" };
  if (cores >= 6) return { stars: 150, buildings: 64, ships: 8, particles: 44, label: "rich" };
  return { stars: 90, buildings: 42, ships: 5, particles: 26, label: "balanced" };
}

export const RACE_FLAGSHIP = {
  name: "Comet Circuit",
  tagline: "Anti-grav comet racing through ring gates, nebula straights and skyline chicanes.",
  cast: [
    { name: "Vela Slipstream", role: "Circuit champion", line: "The rings remember every racer who threads them clean." },
    { name: "Pico Throttle", role: "Pit sprite engineer", line: "Glow-trail tuned, mana cells warm — she'll sing through the chicane." },
    { name: "Marshal Aurora Venn", role: "Race marshal", line: "Kind racing wins here. Bump a rival kindly, never cruelly." },
  ],
  quests: [
    "Thread the Twelve Rings — main quest: qualify, race the skyline circuit, earn the Comet Key clue.",
    "Pit Crew Panic — side quest: help Pico rebuild a rival's sled before the final heat.",
    "Ghost Lap — citizen mini-quest: chase the lantern ghost's best lap through the fog straight.",
  ],
};

export const CLUB_FLAGSHIP = {
  name: "Aurora Drift Club",
  tagline: "A gentle zero-g dance club inside a hollowed comet — aurora ribbons, floating lanterns, slow orbits.",
  cast: [
    { name: "DJ Lumen Drift", role: "Resident orbit DJ", line: "Every song is an orbit. Drift with it, don't fight it." },
    { name: "Sora Weightless", role: "Dance instructor", line: "In zero-g, grace is just falling together slowly." },
    { name: "Old Comet Keeper Bram", role: "Club keeper", line: "This comet has danced around three suns. Mind the lanterns." },
  ],
  quests: [
    "The Slow Orbit Waltz — main quest: learn the drift steps and light the aurora chandelier.",
    "Lantern Roundup — side quest: gather escaped floating lanterns before they drift to the ring.",
    "Silent Disco Signals — citizen mini-quest: decode the light-pulse messages across the dance sphere.",
  ],
};
