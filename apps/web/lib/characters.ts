/* ============================================================
   Characters — Character Forge / Avatar Maker shared types,
   option lists, defaults, placeholder art, and API client.

   - `appearance` is the single source of truth for a character's
     look (outfit, hair, shoes, voice, face, body, skin, colors,
     accessories, style). The same JSON drives the forge preview,
     the avatar, and the character sheet.
   - Live calls go to the FastAPI backend (`/characters`). When the
     backend is not configured/reachable, the client falls back to a
     local demo store (localStorage, clearly labelled demo) so the
     pages stay usable offline. Demo characters are ORIGINAL
     inventions (Mira Solen, Dax Venn) — never copyrighted ones.
   - Placeholder art is deterministic SVG (galaxy gradient + labelled
     silhouette) until an image provider key exists — never passed
     off as a real render.
   ============================================================ */

import { backendBase } from "./backend";

export interface Appearance {
  style: string;
  face: { shape: string; eyes: string; eye_color: string; eyebrows: string; nose: string; lips: string; facial_hair: string };
  body: { build: string; height: string; posture: string };
  skin: { tone: string; tone_hex: string };
  hair: { style: string; color: string; length: string };
  outfit: { top: string; bottom: string; outerwear: string; color: string; material: string };
  shoes: { style: string; color: string };
  colors: { primary: string; secondary: string; accent: string; hair: string; skin: string; outfit: string };
  accessories: string[];
  voice: { preset: string; pitch: string; speed: string; clone_voice_id: string | null; clone_requested: boolean };
  /** Signature special effect (see EFFECTS): { id, intensity 0..1 }. */
  effect: { id: string; intensity: number };
  advanced: { rigging: boolean; animation_clips: string[]; expressions_extra: string[] };
  [key: string]: unknown;
}

export interface CharacterSheet {
  character_name: string;
  turnaround_views: string[];
  expressions: string[];
  phonemes: string[];
  poses: string[];
  costume_details: { label: string; note: string }[];
  gear: { name: string; detail: string }[];
  palette: { name: string; hex: string }[];
  specs: Record<string, string>;
  [key: string]: unknown;
}

export interface CharacterItem {
  id: string;
  user_id?: string;
  name: string;
  aliases?: string[] | null;
  role?: string | null;
  alignment?: string | null;
  affiliation?: string | null;
  backstory?: string | null;
  height?: string | null;
  weight?: string | null;
  build?: string | null;
  age_range?: string | null;
  style_preset: string;
  appearance: Appearance | null;
  sheet: CharacterSheet | null;
  is_public?: boolean;
  created_at?: string;
  updated_at?: string;
  /** Local demo store only — true when this row is not from the backend. */
  demo?: boolean;
}

export interface StylePreset {
  id: string;
  name: string;
  description: string;
  use_for: string[];
  prompt_suffix: string;
  negative_prompt: string;
  recommended_aspect: string;
  recommended_model_notes: string;
  palette_hint: string[];
}

/* ------------------------------- options ------------------------------- */

export const OUTFIT_TOPS = ["tunic", "hoodie", "work shirt", "blouse", "armor plate", "robe", "jacket", "dress"];
export const OUTFIT_BOTTOMS = ["trousers", "cargo trousers", "skirt", "leggings", "armored greaves", "jeans"];
export const OUTFIT_OUTERWEAR = ["cloak", "star-chart cloak", "brown leather jacket", "trench coat", "cape", "parka", "none"];
export const OUTFIT_MATERIALS = ["leather", "cloth", "silk", "denim", "plate metal", "synth-weave"];
export const HAIRSTYLES = ["long wavy", "short cropped", "spiky", "bun", "braided", "curly afro", "bob", "ponytail", "bald", "mohawk"];
export const HAIR_COLORS = ["#2B1B12", "#111111", "#6B4A2F", "#C0C0C0", "#B5533C", "#8B5CF6", "#22D3EE", "#E8E8E8"];
export const SHOE_STYLES = ["boots", "work boots", "sneakers", "high-tops", "sandals", "armored boots", "heels"];
export const SKIN_TONES = [
  { name: "fair", hex: "#F1C9A5" },
  { name: "light", hex: "#E8B98D" },
  { name: "medium", hex: "#C68E5E" },
  { name: "tan", hex: "#A67C52" },
  { name: "deep", hex: "#8D5524" },
  { name: "dark", hex: "#5C3A21" },
];
export const EYE_COLORS = ["brown", "blue", "green", "violet", "hazel", "grey", "amber"];
export const FACE_SHAPES = ["oval", "round", "square", "heart", "long"];
export const BUILDS = ["slim", "lean", "athletic", "broad", "stocky"];
export const FACIAL_HAIR = ["none", "stubble", "full beard", "goatee", "mustache"];
export const ACCESSORY_OPTIONS = ["brass sextant", "star-chart satchel", "silver compass", "tool belt", "goggles", "welding gloves", "sword", "staff", "headphones", "scarf", "gloves", "belt & straps"];
export const VOICE_PRESETS = [
  { id: "warm-narrator", name: "Warm Narrator", note: "Storytelling, calm" },
  { id: "bright-hero", name: "Bright Hero", note: "Energetic, upbeat" },
  { id: "deep-commander", name: "Deep Commander", note: "Authoritative, low" },
  { id: "soft-storyteller", name: "Soft Storyteller", note: "Gentle, bedtime" },
  { id: "playful-scout", name: "Playful Scout", note: "Quick, cheeky" },
];
export const COLOR_SWATCHES = ["#1F1B2E", "#5C3A21", "#8B5CF6", "#22D3EE", "#E879F9", "#6B5B7A", "#111111", "#B5533C", "#2A2A33", "#E8B98D"];

/* ------------------------- signature effects --------------------------- */
/* Mirror of apps/api/core/effects.py (the API is the source of truth for
   availability; this mirror renders effects and works offline). */

export type EffectTier = "starter" | "creator";
export type ParticleKind = "sparkle" | "ember" | "crystal" | "leaf" | "star" | "feather" | "arc" | "wisp" | "bubble" | "dust" | "ribbon";
export type ParticleMotion = "rise" | "fall" | "drift" | "flicker" | "swirl";

export interface EffectDef {
  id: string;
  name: string;
  description: string;
  tier: EffectTier;
  archetypes: string[];
  colors: { aura: string; primary: string; secondary: string; glow: string };
  particles: { kind: ParticleKind; motion: ParticleMotion; count: number };
  swirl: boolean;
  available?: boolean;
}

export const EFFECTS: EffectDef[] = [
  { id: "arcane", name: "Arcane", description: "The wizard's signature: glowing violet aura, swirling magic, sparkles, runes and orb glow.", tier: "starter", archetypes: ["wizard", "mage", "sorcerer", "warlock", "arcane"], colors: { aura: "#8B5CF6", primary: "#A855F7", secondary: "#22D3EE", glow: "#7C3AED" }, particles: { kind: "sparkle", motion: "swirl", count: 14 }, swirl: true },
  { id: "fire", name: "Fire", description: "Embers rising through a warm flame aura — for warriors, smiths and hot tempers.", tier: "starter", archetypes: ["warrior", "smith", "berserker", "knight"], colors: { aura: "#F97316", primary: "#FB923C", secondary: "#EF4444", glow: "#EA580C" }, particles: { kind: "ember", motion: "rise", count: 14 }, swirl: false },
  { id: "ice", name: "Ice", description: "Falling crystals and frost mist in pale cyan — cold, precise, unhurried.", tier: "starter", archetypes: ["frost", "winter", "ranger", "assassin"], colors: { aura: "#67E8F9", primary: "#A5F3FC", secondary: "#FFFFFF", glow: "#0891B2" }, particles: { kind: "crystal", motion: "fall", count: 12 }, swirl: false },
  { id: "nature", name: "Nature", description: "Drifting leaves, petals and fireflies — druids, rangers and wild hearts.", tier: "starter", archetypes: ["druid", "ranger", "elf", "gardener", "wild"], colors: { aura: "#4ADE80", primary: "#86EFAC", secondary: "#F9A8D4", glow: "#16A34A" }, particles: { kind: "leaf", motion: "drift", count: 12 }, swirl: false },
  { id: "cosmic", name: "Cosmic", description: "Twinkling stars over a violet nebula — cartographers, dreamers and star-born.", tier: "starter", archetypes: ["cartographer", "star", "dreamer", "astral", "cosmic"], colors: { aura: "#A855F7", primary: "#E9D5FF", secondary: "#22D3EE", glow: "#6D28D9" }, particles: { kind: "star", motion: "flicker", count: 16 }, swirl: true },
  { id: "holy", name: "Holy Radiance", description: "Radiant gold light and falling white feathers — paladins, clerics and healers.", tier: "creator", archetypes: ["paladin", "cleric", "healer", "priest", "angel"], colors: { aura: "#FBBF24", primary: "#FDE68A", secondary: "#FFFFFF", glow: "#D97706" }, particles: { kind: "feather", motion: "fall", count: 12 }, swirl: false },
  { id: "lightning", name: "Lightning", description: "Crackling arcs and electric sparks — engineers, stormcallers and the very fast.", tier: "creator", archetypes: ["engineer", "storm", "sky", "inventor", "speed"], colors: { aura: "#FACC15", primary: "#FEF08A", secondary: "#67E8F9", glow: "#A16207" }, particles: { kind: "arc", motion: "flicker", count: 14 }, swirl: false },
  { id: "shadow", name: "Shadow", description: "Dark wisps and purple smoke curling upward — rogues, spies and night folk.", tier: "creator", archetypes: ["rogue", "spy", "night", "thief", "assassin"], colors: { aura: "#7E22CE", primary: "#C084FC", secondary: "#1E1B4B", glow: "#4C1D95" }, particles: { kind: "wisp", motion: "rise", count: 12 }, swirl: false },
  { id: "water", name: "Water", description: "Rising bubbles and flowing streams — sailors, tidecallers and the calm.", tier: "creator", archetypes: ["sailor", "pirate", "sea", "tide", "fisher"], colors: { aura: "#38BDF8", primary: "#BAE6FD", secondary: "#22D3EE", glow: "#0284C7" }, particles: { kind: "bubble", motion: "rise", count: 14 }, swirl: false },
  { id: "earth", name: "Earth", description: "Stone dust, drifting spores and green vines — wardens, builders and the grounded.", tier: "creator", archetypes: ["warden", "builder", "smith", "stone", "guardian"], colors: { aura: "#A16207", primary: "#D6A756", secondary: "#4ADE80", glow: "#78350F" }, particles: { kind: "dust", motion: "drift", count: 12 }, swirl: false },
  { id: "bloodmoon", name: "Bloodmoon", description: "Deep red glow and slow embers under a dark moon — hunters, cursed bloodlines, the feared.", tier: "creator", archetypes: ["hunter", "vampire", "cursed", "blood", "moon"], colors: { aura: "#DC2626", primary: "#FCA5A5", secondary: "#7F1D1D", glow: "#991B1B" }, particles: { kind: "ember", motion: "rise", count: 12 }, swirl: false },
  { id: "aurora", name: "Aurora", description: "Ribbons of green and violet light drifting like the northern sky — seers and sky-watchers.", tier: "creator", archetypes: ["seer", "oracle", "sky", "north", "aurora"], colors: { aura: "#34D399", primary: "#6EE7B7", secondary: "#A78BFA", glow: "#059669" }, particles: { kind: "ribbon", motion: "drift", count: 10 }, swirl: false },
  { id: "void", name: "Void", description: "Stars spiralling into a dark heart — voidwalkers and those who stare back.", tier: "creator", archetypes: ["void", "voidwalker", "abyss", "dark"], colors: { aura: "#6D28D9", primary: "#C4B5FD", secondary: "#0F0A1E", glow: "#4C1D95" }, particles: { kind: "star", motion: "swirl", count: 14 }, swirl: true },
  { id: "venom", name: "Venom", description: "Acid-green bubbles and drifting spores — alchemists, swamp witches and the toxic.", tier: "creator", archetypes: ["alchemist", "witch", "swamp", "poison", "venom"], colors: { aura: "#84CC16", primary: "#BEF264", secondary: "#166534", glow: "#4D7C0F" }, particles: { kind: "bubble", motion: "rise", count: 12 }, swirl: false },
];

export const STARTER_EFFECT_IDS = EFFECTS.filter((e) => e.tier === "starter").map((e) => e.id);

export function effectById(id: string | undefined | null): EffectDef {
  return EFFECTS.find((e) => e.id === id) ?? EFFECTS.find((e) => e.id === "cosmic")!;
}

/** Sensible default effect for a character archetype (user-changeable). */
export function suggestEffectFor(role?: string | null, backstory?: string | null): string {
  const haystack = `${role ?? ""} ${backstory ?? ""}`.toLowerCase();
  for (const effect of EFFECTS) {
    if (effect.archetypes.some((w) => haystack.includes(w))) return effect.id;
  }
  return "cosmic";
}

/* ------------------------------- defaults ------------------------------ */

export function defaultAppearance(): Appearance {
  return {
    style: "cinematic-realistic",
    face: { shape: "oval", eyes: "almond", eye_color: "brown", eyebrows: "natural", nose: "straight", lips: "full", facial_hair: "none" },
    body: { build: "athletic", height: "average", posture: "upright" },
    skin: { tone: "medium", tone_hex: "#C68E5E" },
    hair: { style: "long wavy", color: "#2B1B12", length: "long" },
    outfit: { top: "tunic", bottom: "trousers", outerwear: "cloak", color: "#1F1B2E", material: "leather" },
    shoes: { style: "boots", color: "#1A1512" },
    colors: { primary: "#1F1B2E", secondary: "#6B5B7A", accent: "#8B5CF6", hair: "#2B1B12", skin: "#C68E5E", outfit: "#1F1B2E" },
    accessories: [],
    voice: { preset: "warm-narrator", pitch: "medium", speed: "normal", clone_voice_id: null, clone_requested: false },
    effect: { id: "cosmic", intensity: 0.7 },
    advanced: { rigging: false, animation_clips: [], expressions_extra: [] },
  };
}

export const DEFAULT_EXPRESSIONS = ["neutral", "smile", "angry", "focused", "sad", "determined"];
export const DEFAULT_PHONEMES = ["A", "E", "I", "O", "U", "F/V", "TH", "L", "R", "B/M/P"];
export const DEFAULT_POSES = ["idle", "walking", "running", "sword draw", "battle stance", "defensive block", "casting command", "kneeling"];
export const TURNAROUND_VIEWS = ["front", "3/4 right", "side", "back", "3/4 left", "front"];

export function defaultSheet(appearance: Appearance | null, name: string): CharacterSheet {
  const colors = appearance?.colors ?? { primary: "#1F1B2E", secondary: "#6B5B7A", accent: "#8B5CF6", hair: "#2B1B12", skin: "#C68E5E", outfit: "#1F1B2E" };
  const outfit = appearance?.outfit;
  const shoes = appearance?.shoes;
  return {
    character_name: name,
    turnaround_views: [...TURNAROUND_VIEWS],
    expressions: [...DEFAULT_EXPRESSIONS],
    phonemes: [...DEFAULT_PHONEMES],
    poses: [...DEFAULT_POSES],
    costume_details: [
      { label: titleCase(outfit?.outerwear ?? "outerwear"), note: `${outfit?.material ?? "cloth"} · ${outfit?.color ?? ""}`.trim() },
      { label: titleCase(outfit?.top ?? "top"), note: `${outfit?.material ?? "cloth"} top` },
      { label: "Belt & straps", note: "fitted, utility" },
      { label: "Gloves", note: "fitted" },
      { label: titleCase(shoes?.style ?? "footwear"), note: shoes?.color ?? "" },
    ],
    gear: (appearance?.accessories ?? []).map((a) => ({ name: a, detail: "personal gear" })),
    palette: [
      { name: "primary", hex: colors.primary },
      { name: "secondary", hex: colors.secondary },
      { name: "accent", hex: colors.accent },
      { name: "hair", hex: colors.hair },
      { name: "skin", hex: colors.skin },
      { name: "outfit", hex: colors.outfit },
    ],
    specs: {
      game_ready: "optimized topology",
      pbr_materials: "metal / roughness",
      rigged: "full body & face",
      hair: "realistic strands",
      cloth_simulation: "cape & leather",
      compatible: "Unreal / Unity / Godot",
    },
  };
}

export function titleCase(s: string): string {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/* --------------------------- placeholder art --------------------------- */

/** Deterministic galaxy placeholder art for a sheet cell. Labelled as demo art. */
export function placeholderArt(kind: string, label: string, accent = "#8B5CF6"): string {
  const seed = Array.from(label).reduce((a, c) => a + c.charCodeAt(0), 0);
  const stars = Array.from({ length: 24 }, (_, i) => {
    const x = (seed * 37 + i * 97) % 300;
    const y = (seed * 53 + i * 61) % 380;
    return `<circle cx="${x}" cy="${y}" r="${1 + ((i * 7) % 3) * 0.5}" fill="#fff" opacity="${0.35 + ((i * 13) % 5) / 10}"/>`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="380" viewBox="0 0 300 380">
<defs><radialGradient id="g" cx="50%" cy="18%"><stop offset="0%" stop-color="${accent}" stop-opacity="0.55"/><stop offset="55%" stop-color="#171728"/><stop offset="100%" stop-color="#05060f"/></radialGradient></defs>
<rect width="300" height="380" fill="url(#g)"/>${stars}
<g opacity="0.9"><ellipse cx="150" cy="352" rx="62" ry="10" fill="#000" opacity="0.45"/>
<circle cx="150" cy="118" r="34" fill="#E8B98D"/><path d="M116 118 Q150 62 184 118 Q184 96 150 88 Q116 96 116 118" fill="#2B1B12"/>
<path d="M118 150 Q150 138 182 150 L196 240 Q196 268 182 268 L118 268 Q104 268 104 240 Z" fill="#1F1B2E"/>
<path d="M104 240 L96 330 L118 330 L122 268 Z" fill="#171728"/><path d="M196 240 L204 330 L182 330 L178 268 Z" fill="#171728"/>
<rect x="96" y="330" width="24" height="14" rx="4" fill="#1A1512"/><rect x="180" y="330" width="24" height="14" rx="4" fill="#1A1512"/></g>
<text x="150" y="30" text-anchor="middle" fill="#fff" font-size="13" font-family="sans-serif" font-weight="bold" opacity="0.9">${kind.toUpperCase()}</text>
<text x="150" y="52" text-anchor="middle" fill="#c4b5fd" font-size="12" font-family="sans-serif">${label}</text>
<text x="150" y="372" text-anchor="middle" fill="#94a3b8" font-size="9" font-family="sans-serif">Demo art — connect an image provider for real renders</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/* ------------------------------ API client ----------------------------- */

const DEMO_KEY = "acol-demo-characters-v1";

function demoCharacters(): CharacterItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(DEMO_KEY);
    if (raw) return JSON.parse(raw) as CharacterItem[];
  } catch { /* corrupted store — reseed below */ }
  const seeded: CharacterItem[] = [
    {
      id: "demo-mira-solen", name: "Mira Solen", aliases: ["The Star Cartographer"],
      role: "Rogue cartographer", alignment: "Chaotic Good", affiliation: "The Charted Reaches",
      backstory: "Maps stars that don't exist yet — and sells the charts before they appear.",
      height: "5'7\" (170 cm)", weight: "132 lbs (60 kg)", build: "lean", age_range: "26-30",
      style_preset: "cinematic-realistic",
      appearance: { ...defaultAppearance(), face: { ...defaultAppearance().face, eye_color: "violet" }, outfit: { ...defaultAppearance().outfit, outerwear: "star-chart cloak" }, accessories: ["brass sextant", "star-chart satchel", "silver compass"], effect: { id: "cosmic", intensity: 0.7 } },
      sheet: null, demo: true,
    },
    {
      id: "demo-dax-venn", name: "Dax Venn", aliases: ["The Skywright"],
      role: "Sky-ship engineer", alignment: "Lawful Good", affiliation: "Venn Foundry",
      backstory: "Builds airships from salvaged star-metal; every rivet placed by hand.",
      height: "6'1\" (185 cm)", weight: "198 lbs (90 kg)", build: "broad", age_range: "34-38",
      style_preset: "cinematic-realistic",
      appearance: { ...defaultAppearance(), face: { ...defaultAppearance().face, shape: "square", eye_color: "green", facial_hair: "full beard" }, skin: { tone: "deep", tone_hex: "#8D5524" }, hair: { style: "short cropped", color: "#111111", length: "short" }, outfit: { top: "work shirt", bottom: "cargo trousers", outerwear: "brown leather jacket", color: "#5C3A21", material: "leather" }, shoes: { style: "work boots", color: "#2A1D12" }, colors: { primary: "#5C3A21", secondary: "#2A2A33", accent: "#22D3EE", hair: "#111111", skin: "#8D5524", outfit: "#5C3A21" }, accessories: ["tool belt", "goggles", "welding gloves"], effect: { id: "lightning", intensity: 0.7 } },
      sheet: null, demo: true,
    },
  ];
  for (const c of seeded) c.sheet = defaultSheet(c.appearance, c.name);
  try { localStorage.setItem(DEMO_KEY, JSON.stringify(seeded)); } catch { /* ignore */ }
  return seeded;
}

function saveDemo(list: CharacterItem[]) {
  try { localStorage.setItem(DEMO_KEY, JSON.stringify(list)); } catch { /* ignore */ }
}

async function backendFetch<T>(path: string, init?: RequestInit): Promise<T | null> {
  const base = backendBase();
  if (!base) return null;
  try {
    const res = await fetch(`${base}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", Accept: "application/json", ...(init?.headers ?? {}) },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function listCharacters(): Promise<{ items: CharacterItem[]; live: boolean }> {
  const live = await backendFetch<CharacterItem[]>("/characters");
  if (live) return { items: live, live: true };
  return { items: demoCharacters(), live: false };
}

export async function getCharacter(id: string): Promise<{ item: CharacterItem | null; live: boolean }> {
  const live = await backendFetch<CharacterItem>(`/characters/${encodeURIComponent(id)}`);
  if (live) return { item: live, live: true };
  return { item: demoCharacters().find((c) => c.id === id) ?? null, live: false };
}

export async function createCharacter(
  payload: Partial<CharacterItem> & { name: string }
): Promise<{ item: CharacterItem | null; live: boolean; error?: string }> {
  const live = await backendFetch<CharacterItem>("/characters", { method: "POST", body: JSON.stringify(payload) });
  if (live) return { item: live, live: true };
  const item: CharacterItem = {
    id: `demo-${Date.now()}`, style_preset: payload.style_preset ?? "cinematic-realistic",
    appearance: (payload.appearance as Appearance) ?? defaultAppearance(),
    sheet: null, demo: true, ...payload,
  } as CharacterItem;
  item.sheet = payload.sheet ?? defaultSheet(item.appearance, item.name);
  const list = [...demoCharacters(), item];
  saveDemo(list);
  return { item, live: false };
}

export async function updateCharacter(
  id: string, payload: Partial<CharacterItem>
): Promise<{ item: CharacterItem | null; live: boolean }> {
  const live = await backendFetch<CharacterItem>(`/characters/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(payload) });
  if (live) return { item: live, live: true };
  const list = demoCharacters();
  const idx = list.findIndex((c) => c.id === id);
  if (idx < 0) return { item: null, live: false };
  const next = { ...list[idx], ...payload, appearance: (payload.appearance as Appearance) ?? list[idx].appearance };
  if (payload.appearance && !payload.sheet) next.sheet = defaultSheet(next.appearance, next.name);
  list[idx] = next;
  saveDemo(list);
  return { item: next, live: false };
}

export async function deleteCharacter(id: string): Promise<boolean> {
  const base = backendBase();
  if (base) {
    try {
      const res = await fetch(`${base}/characters/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (res.ok || res.status === 204) return true;
    } catch { /* fall through to demo store */ }
  }
  saveDemo(demoCharacters().filter((c) => c.id !== id));
  return true;
}

export async function listStylePresets(): Promise<StylePreset[]> {
  const live = await backendFetch<{ presets: StylePreset[] }>("/characters/styles/presets");
  if (live?.presets) return live.presets;
  return [
    { id: "cinematic-realistic", name: "Cinematic Realistic", description: "Film-still character renders: cinematic lighting, realistic detail, filmic color grade.", use_for: ["character", "character_sheet"], prompt_suffix: "cinematic film still, dramatic studio lighting, realistic detail, filmic color grade", negative_prompt: "cartoon, flat shading, outline, low detail, blurry", recommended_aspect: "3:4 portrait", recommended_model_notes: "fal.ai flux-pro / flux-schnell; stub until a provider key is connected.", palette_hint: ["#0a0a12", "#7c3aed", "#a855f7", "#22d3ee"] },
    { id: "stylized-cartoon", name: "Stylized Cartoon", description: "Bold-outline flat-shaded cartoon mascot / sticker art with Galaxy violet/cyan/pink glow. (The on-screen assistant follows the realistic Magic of AI wizard look.)", use_for: ["mascot", "avatar", "sticker"], prompt_suffix: "stylized cartoon character, bold clean outlines, flat cel shading, glowing violet and cyan rim light, deep-space starfield", negative_prompt: "photorealistic, realistic skin texture, blurry", recommended_aspect: "1:1 bust, 3:4 full body", recommended_model_notes: "fal.ai flux-schnell; the on-screen assistant is the procedural Three.js wizard.", palette_hint: ["#8b5cf6", "#22d3ee", "#e879f9", "#05060f"] },
  ];
}

/** Effects library from the API (with per-user availability); falls back
 * to the local mirror with all effects marked available when the backend
 * is not connected (the server still enforces tiers on save). */
export async function listEffects(): Promise<{ effects: EffectDef[]; live: boolean }> {
  const live = await backendFetch<{ tier: string; effects: EffectDef[] }>("/characters/effects");
  if (live?.effects) return { effects: live.effects, live: true };
  return { effects: EFFECTS.map((e) => ({ ...e, available: true })), live: false };
}
