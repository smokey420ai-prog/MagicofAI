"use client";
/* Heartlight Haven — companion & avatar world (Dec 23, 2026).
 * Original Magic of AI Multiverse world: create original fictional adult companions
 * (friend / mentor / coach / creative partner / story guide — never
 * romantic, never minors, never real-person impersonation), customize a
 * procedural SVG avatar with a signature effect, chat with a local
 * personality+memory-aware companion brain (optional Gody AI lane with
 * honest local fallback), voice in/out via the browser, on-device memory
 * controls, daily check-ins, mood log, kind quests, bond levels, studio
 * portals and downloadable avatar scene cards.
 * Credits: creating a companion charges 1 credit ("haven-companion") and
 * generating an avatar scene card charges 1 credit ("haven-scene") via
 * the Wonder Tools charge pattern — validated first, charged before the
 * creation exists, nothing created/charged on failure, owner free.
 * Local chat, memory, check-ins and editing are free; the optional AI
 * lane uses its own normal chat cost. Everything persists on-device in
 * localStorage unless the user exports it. */
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import { chatAssistant } from "@/lib/api";
import { godPost } from "@/lib/god";

/* ---------------- types & constants ---------------- */
type Archetype = "friend" | "mentor" | "coach" | "creative" | "guide";
type Effect = "fire" | "ice" | "lightning" | "nature" | "shadow" | "gold" | "water" | "earth" | "cosmic";
type Mood = "happy" | "calm" | "excited" | "thoughtful" | "caring" | "sleepy";
type HairStyle = "short" | "long" | "spiky" | "bun" | "curly" | "shaved";
type Accessory = "none" | "glasses" | "headphones" | "star-pin" | "scarf" | "halo";

interface MemoryFact { id: string; text: string; at: string; source: "you" | "chat" }
interface Companion {
  id: string; name: string; archetype: Archetype;
  traits: { warmth: number; humor: number; curiosity: number; calm: number; energy: number };
  interests: string[]; backstory: string; mood: Mood;
  voice: { pitch: number; rate: number; voiceURI: string };
  look: { skin: string; hair: string; hairStyle: HairStyle; outfit: string; accessory: Accessory; effect: Effect };
  memories: MemoryFact[]; memoryOn: boolean;
  interactions: number; stars: number; createdAt: string;
}
interface ChatLine { role: "user" | "companion"; text: string; at: string; source?: "local" | "ai" | "safety" }
interface MoodEntry { date: string; mood: string; note: string; companionId: string }
interface HavenState {
  companions: Companion[]; activeId: string;
  chats: Record<string, ChatLine[]>; moodLog: MoodEntry[];
  questDay: string; questsDone: string[];
}

const ARCHETYPES: { id: Archetype; label: string; blurb: string }[] = [
  { id: "friend", label: "Friend", blurb: "Warm company, everyday chat, encouragement" },
  { id: "mentor", label: "Mentor", blurb: "Wise guidance, reflection, learning together" },
  { id: "coach", label: "Coach", blurb: "Goals, habits, gentle accountability" },
  { id: "creative", label: "Creative partner", blurb: "Ideas, stories, music and wild what-ifs" },
  { id: "guide", label: "Story guide", blurb: "Adventures, worlds and characters with you" },
];
const EFFECTS: { id: Effect; label: string; color: string }[] = [
  { id: "fire", label: "Fire", color: "#fb923c" }, { id: "ice", label: "Ice", color: "#7dd3fc" },
  { id: "lightning", label: "Lightning", color: "#facc15" }, { id: "nature", label: "Nature", color: "#4ade80" },
  { id: "shadow", label: "Shadow", color: "#a78bfa" }, { id: "gold", label: "Gold", color: "#fbbf24" },
  { id: "water", label: "Water", color: "#38bdf8" }, { id: "earth", label: "Earth", color: "#d97706" },
  { id: "cosmic", label: "Cosmic", color: "#e879f9" },
];
const MOODS: Mood[] = ["happy", "calm", "excited", "thoughtful", "caring", "sleepy"];
const SKINS = ["#ffe0bd", "#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#5c3a21", "#b8e6c9", "#c9d7ff"];
const HAIRS = ["#1f2937", "#4a2c14", "#8a5a2b", "#d9a441", "#e5e7eb", "#dc2626", "#7c3aed", "#0ea5e9", "#ec4899", "#22c55e"];
const OUTFITS = ["#7c3aed", "#db2777", "#0891b2", "#059669", "#d97706", "#dc2626", "#1e3a8a", "#111827", "#f8fafc"];
const INTEREST_POOL = ["music", "stories", "space", "games", "art", "nature", "cooking", "movies", "coding", "fitness", "history", "animals", "fashion", "science", "poetry", "travel"];
const TRAITS = ["warmth", "humor", "curiosity", "calm", "energy"] as const;
const QUEST_POOL = [
  "Tell your companion one small win from today", "Ask for a story seed and add your own twist",
  "Name three things you can see, hear and feel right now", "Plan a tiny kind act for someone today",
  "Share a favorite song and why it matters", "Brainstorm a dream project for five minutes",
  "Write a two-line poem together", "Pick one small goal for tomorrow and say it out loud",
  "Describe your perfect cozy evening", "Teach your companion something you know",
  "Imagine a new planet and name one creature on it", "Thank someone (in chat or real life) today",
];
const BACKDROPS = [
  { id: "nebula", label: "Nebula Dawn", from: "#2e1065", mid: "#7c3aed", to: "#db2777" },
  { id: "lagoon", label: "Star Lagoon", from: "#082f49", mid: "#0891b2", to: "#2dd4bf" },
  { id: "ember", label: "Ember Dusk", from: "#431407", mid: "#c2410c", to: "#f59e0b" },
  { id: "forest", label: "Moonlit Grove", from: "#052e16", mid: "#15803d", to: "#a3e635" },
  { id: "void", label: "Deep Void", from: "#030712", mid: "#1e1b4b", to: "#6d28d9" },
  { id: "rose", label: "Rose Orbit", from: "#500724", mid: "#be185d", to: "#fb7185" },
];
const POSES = ["Waving hello under the stars", "Holding a glowing heartlight orb", "Pointing at a new constellation",
  "Sitting by a campfire of stardust", "Riding a comet tail", "Opening a door to another world"];
/* Real-person impersonation guard: obvious celebrity names are blocked;
   every creation also needs the original-character confirmation. */
const FAMOUS = ["taylor swift", "elon musk", "donald trump", "joe biden", "beyonce", "beyoncé", "kim kardashian",
  "cristiano ronaldo", "lionel messi", "barack obama", "oprah winfrey", "tom cruise", "ariana grande",
  "justin bieber", "selena gomez", "dwayne johnson", "the rock", "eminem", "drake", "lebron james",
  "billie eilish", "harry styles", "zendaya", "keanu reeves", "morgan freeman", "gody"];
const STORE_KEY = "moa-heartlight-haven-v1";
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const today = () => new Date().toISOString().slice(0, 10);
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const hex = (s: string, fallback: string) => (/^#[0-9a-fA-F]{6}$/.test(s) ? s : fallback);
const effectColor = (e: Effect) => EFFECTS.find((x) => x.id === e)?.color || "#e879f9";

function blankCompanion(): Companion {
  return {
    id: "draft", name: "", archetype: "friend",
    traits: { warmth: 70, humor: 55, curiosity: 60, calm: 55, energy: 55 },
    interests: ["music", "stories"], backstory: "", mood: "happy",
    voice: { pitch: 1, rate: 1, voiceURI: "" },
    look: { skin: SKINS[1], hair: HAIRS[2], hairStyle: "short", outfit: OUTFITS[0], accessory: "star-pin", effect: "cosmic" },
    memories: [], memoryOn: true, interactions: 0, stars: 0, createdAt: new Date().toISOString(),
  };
}
function sanitizeCompanion(raw: unknown): Companion | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<Companion>; const b = blankCompanion();
  if (!r.name || typeof r.name !== "string") return null;
  return {
    ...b, ...r, id: typeof r.id === "string" && r.id !== "draft" ? r.id : uid(),
    traits: { ...b.traits, ...(r.traits || {}) }, voice: { ...b.voice, ...(r.voice || {}) },
    look: { ...b.look, ...(r.look || {}) },
    interests: Array.isArray(r.interests) ? r.interests.filter((x) => typeof x === "string").slice(0, 12) : b.interests,
    memories: Array.isArray(r.memories) ? r.memories.filter((m) => m && typeof m.text === "string").slice(0, 200) : [],
    memoryOn: r.memoryOn !== false,
    interactions: Number(r.interactions) || 0, stars: Number(r.stars) || 0,
  };
}
function download(name: string, content: string, type = "text/plain") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* ---------------- procedural avatar SVG ---------------- */
function emblem(effect: Effect, x: number, y: number, s: number, color: string): string {
  const p = (pts: [number, number][]) => pts.map(([a, b]) => `${x + a * s},${y + b * s}`).join(" ");
  switch (effect) {
    case "lightning": return `<polygon points="${p([[0.15, -1], [0.75, -1], [0.25, -0.1], [0.7, -0.1], [-0.35, 1], [-0.05, 0.05], [-0.55, 0.05]])}" fill="${color}"/>`;
    case "gold": case "cosmic": {
      const pts: [number, number][] = [];
      for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.42 : 1; const a = (Math.PI / 5) * i - Math.PI / 2; pts.push([r * Math.cos(a), r * Math.sin(a)]); }
      return `<polygon points="${p(pts)}" fill="${color}"/>`;
    }
    case "fire": return `<path d="M ${x} ${y - s} C ${x + s * 0.8} ${y - s * 0.2}, ${x + s * 0.6} ${y + s * 0.7}, ${x} ${y + s} C ${x - s * 0.6} ${y + s * 0.7}, ${x - s * 0.8} ${y - s * 0.2}, ${x} ${y - s} Z" fill="${color}"/>`;
    case "water": return `<path d="M ${x} ${y - s} C ${x + s * 0.7} ${y + s * 0.1}, ${x + s * 0.55} ${y + s * 0.85}, ${x} ${y + s * 0.85} C ${x - s * 0.55} ${y + s * 0.85}, ${x - s * 0.7} ${y + s * 0.1}, ${x} ${y - s} Z" fill="${color}"/>`;
    case "ice": return [0, 60, 120].map((deg) => `<line x1="${x - s * Math.cos((deg * Math.PI) / 180)}" y1="${y - s * Math.sin((deg * Math.PI) / 180)}" x2="${x + s * Math.cos((deg * Math.PI) / 180)}" y2="${y + s * Math.sin((deg * Math.PI) / 180)}" stroke="${color}" stroke-width="${Math.max(2, s / 4)}" stroke-linecap="round"/>`).join("");
    case "nature": return `<path d="M ${x - s * 0.8} ${y + s * 0.8} C ${x - s * 0.8} ${y - s * 0.6}, ${x + s * 0.4} ${y - s}, ${x + s * 0.9} ${y - s * 0.9} C ${x + s * 0.9} ${y + s * 0.5}, ${x - s * 0.1} ${y + s * 0.9}, ${x - s * 0.8} ${y + s * 0.8} Z" fill="${color}"/>`;
    case "shadow": return `<path d="M ${x + s * 0.7} ${y - s * 0.9} A ${s} ${s} 0 1 0 ${x + s * 0.7} ${y + s * 0.9} A ${s * 0.78} ${s * 0.78} 0 1 1 ${x + s * 0.7} ${y - s * 0.9} Z" fill="${color}"/>`;
    case "earth": return `<polygon points="${p([[-0.9, 0.7], [-0.5, -0.5], [0.1, -0.9], [0.8, -0.3], [0.9, 0.7]])}" fill="${color}"/>`;
  }
}
/** Inner SVG markup for a 200x240 avatar. All colors are validated hex,
 *  all text is escaped — safe to inline and to download as a scene card. */
function avatarInner(c: Companion): string {
  const skin = hex(c.look.skin, "#f1c27d"), hair = hex(c.look.hair, "#8a5a2b"),
    outfit = hex(c.look.outfit, "#7c3aed"), fx = effectColor(c.look.effect);
  const particles = [[28, 60], [172, 52], [18, 130], [182, 140], [45, 22], [158, 24], [100, 12]]
    .map(([x, y], i) => emblem(c.look.effect, x, y, i % 2 ? 6 : 8, fx)).join("");
  const hairBack = c.look.hairStyle === "long"
    ? `<path d="M52 78 C46 150 50 190 58 214 L142 214 C150 190 154 150 148 78 C140 44 60 44 52 78 Z" fill="${hair}"/>` : "";
  const hairTop = {
    short: `<path d="M57 102 C54 58 76 44 100 44 C124 44 146 58 143 102 C132 76 118 68 100 68 C82 68 68 76 57 102 Z" fill="${hair}"/>`,
    long: `<path d="M56 104 C52 56 76 42 100 42 C124 42 148 56 144 104 C134 74 120 64 100 64 C80 64 66 74 56 104 Z" fill="${hair}"/>`,
    spiky: `<polygon points="58,96 62,52 80,72 90,38 104,66 118,36 128,68 144,50 143,96 124,72 100,66 76,72" fill="${hair}"/>`,
    bun: `<circle cx="100" cy="38" r="17" fill="${hair}"/><path d="M57 100 C56 60 78 46 100 46 C122 46 144 60 143 100 C130 74 116 67 100 67 C84 67 70 74 57 100 Z" fill="${hair}"/>`,
    curly: [66, 84, 100, 116, 134].map((x, i) => `<circle cx="${x}" cy="${58 + (i % 2) * 8}" r="17" fill="${hair}"/>`).join(""),
    shaved: `<path d="M59 96 C58 60 79 47 100 47 C121 47 142 60 141 96 C130 70 116 62 100 62 C84 62 70 70 59 96 Z" fill="${hair}" opacity="0.45"/>`,
  }[c.look.hairStyle];
  const eyes = c.mood === "sleepy"
    ? `<path d="M74 108 Q84 113 94 108 M106 108 Q116 113 126 108" stroke="#1f2937" stroke-width="3.5" fill="none" stroke-linecap="round"/>`
    : `<circle cx="84" cy="106" r="4.6" fill="#1f2937"/><circle cx="116" cy="106" r="4.6" fill="#1f2937"/>
       <circle cx="85.6" cy="104.4" r="1.5" fill="#fff"/><circle cx="117.6" cy="104.4" r="1.5" fill="#fff"/>`;
  const mouth = {
    happy: `<path d="M86 126 Q100 140 114 126" stroke="#7c2d12" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    excited: `<ellipse cx="100" cy="131" rx="9" ry="11" fill="#7c2d12"/><ellipse cx="100" cy="136" rx="6" ry="4.5" fill="#f472b6"/>`,
    calm: `<path d="M89 128 Q100 136 111 128" stroke="#7c2d12" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,
    caring: `<path d="M87 127 Q100 139 113 127" stroke="#7c2d12" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    thoughtful: `<path d="M90 131 Q100 128 110 131" stroke="#7c2d12" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,
    sleepy: `<ellipse cx="100" cy="131" rx="5" ry="6" fill="#7c2d12" opacity="0.75"/>`,
  }[c.mood];
  const accessory = {
    none: "",
    glasses: `<circle cx="84" cy="106" r="15" fill="none" stroke="#e2e8f0" stroke-width="3"/><circle cx="116" cy="106" r="15" fill="none" stroke="#e2e8f0" stroke-width="3"/><line x1="99" y1="106" x2="101" y2="106" stroke="#e2e8f0" stroke-width="3"/>`,
    headphones: `<path d="M56 108 C52 52 148 52 144 108" fill="none" stroke="#111827" stroke-width="9"/><rect x="44" y="100" width="18" height="34" rx="8" fill="#111827"/><rect x="138" y="100" width="18" height="34" rx="8" fill="#111827"/>`,
    "star-pin": emblem("gold", 132, 198, 10, "#fbbf24"),
    scarf: `<path d="M70 158 Q100 176 130 158 L134 178 Q100 196 66 178 Z" fill="${fx}"/><rect x="116" y="172" width="16" height="40" rx="7" fill="${fx}" opacity="0.85"/>`,
    halo: `<ellipse cx="100" cy="30" rx="30" ry="8" fill="none" stroke="#fde68a" stroke-width="5" opacity="0.95"/>`,
  }[c.look.accessory];
  return `
  <circle cx="100" cy="118" r="92" fill="${fx}" opacity="0.16"/>
  <circle cx="100" cy="118" r="74" fill="${fx}" opacity="0.12"/>
  ${particles}${hairBack}
  <path d="M38 240 C44 188 68 166 100 166 C132 166 156 188 162 240 Z" fill="${outfit}"/>
  <path d="M82 168 L100 192 L118 168 L108 163 L100 176 L92 163 Z" fill="#ffffff" opacity="0.28"/>
  <rect x="88" y="140" width="24" height="30" rx="9" fill="${skin}"/>
  <circle cx="57" cy="108" r="9" fill="${skin}"/><circle cx="143" cy="108" r="9" fill="${skin}"/>
  <ellipse cx="100" cy="104" rx="43" ry="49" fill="${skin}"/>
  <ellipse cx="72" cy="122" rx="8" ry="5" fill="#f9a8d4" opacity="0.55"/>
  <ellipse cx="128" cy="122" rx="8" ry="5" fill="#f9a8d4" opacity="0.55"/>
  ${eyes}${mouth}${hairTop}${accessory}
  ${emblem(c.look.effect, 100, 214, 13, fx)}`;
}
function AvatarSvg({ c, label, className = "h-full w-full" }: { c: Companion; label: string; className?: string }) {
  return (
    <svg viewBox="0 0 200 240" role="img" aria-label={label} className={className}
      dangerouslySetInnerHTML={{ __html: avatarInner(c) }} />
  );
}
function sceneSvg(c: Companion, backdropId: string, pose: string, caption: string): string {
  const b = BACKDROPS.find((x) => x.id === backdropId) || BACKDROPS[0];
  const stars = Array.from({ length: 70 }, (_, i) => {
    const x = (i * 137) % 800, y = (i * 89) % 760, r = (i % 3) + 1;
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffffff" opacity="${0.35 + (i % 5) * 0.13}"/>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" width="800" height="1000">
  <defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${b.from}"/><stop offset="0.55" stop-color="${b.mid}"/><stop offset="1" stop-color="${b.to}"/>
  </linearGradient></defs>
  <rect width="800" height="1000" fill="url(#bg)"/>${stars}
  <circle cx="400" cy="430" r="300" fill="${effectColor(c.look.effect)}" opacity="0.18"/>
  <g transform="translate(190,150) scale(2.1)">${avatarInner(c)}</g>
  <text x="400" y="760" text-anchor="middle" font-family="Georgia,serif" font-size="54" font-weight="bold" fill="#ffffff">${esc(c.name || "Companion")}</text>
  <text x="400" y="812" text-anchor="middle" font-family="Georgia,serif" font-size="27" fill="#fde68a">${esc(pose)}</text>
  <text x="400" y="862" text-anchor="middle" font-family="Georgia,serif" font-size="24" font-style="italic" fill="#e2e8f0">${esc(caption.slice(0, 90))}</text>
  <text x="400" y="950" text-anchor="middle" font-family="Georgia,serif" font-size="20" fill="#cbd5e1">Heartlight Haven · Magic of AI Multiverse · original fictional companion</text>
</svg>`;
}
function personaBrief(c: Companion): string {
  const arch = ARCHETYPES.find((a) => a.id === c.archetype)?.label || c.archetype;
  return [
    `${c.name} — original fictional adult companion (${arch}) from Heartlight Haven, Magic of AI Multiverse.`,
    `Personality: warmth ${c.traits.warmth}/100, humor ${c.traits.humor}/100, curiosity ${c.traits.curiosity}/100, calm ${c.traits.calm}/100, energy ${c.traits.energy}/100. Mood: ${c.mood}.`,
    `Interests: ${c.interests.join(", ") || "open to anything"}. Signature effect: ${c.look.effect}.`,
    c.backstory ? `Backstory: ${c.backstory}` : "",
    `Look: ${c.look.hairStyle} hair (${c.look.hair}), outfit ${c.look.outfit}, accessory ${c.look.accessory}.`,
    `Keep it kind, age-appropriate and non-romantic. Not a real person; no impersonation.`,
  ].filter(Boolean).join("\n");
}

/* ---------------- local companion brain ---------------- */
const CRISIS = /\b(kill myself|suicide|suicidal|self[-\s]?harm|hurt myself|harm myself|end my life|want to die|don'?t want to live|do not want to live|no reason to live|better off dead)\b/i;
const pick = <T,>(arr: T[], seed: string) => arr[Math.abs(seed.split("").reduce((a, ch) => a + ch.charCodeAt(0), 0)) % arr.length];

function extractMemory(text: string): string | null {
  const t = text.trim();
  const patterns: [RegExp, (m: RegExpMatchArray) => string][] = [
    [/^remember(?: that)?\s+(.{3,140})$/i, (m) => m[1]],
    [/\bmy name is\s+([A-Za-z][A-Za-z' -]{0,40})/i, (m) => `Your name is ${m[1].trim()}`],
    [/\bmy favou?rite\s+([\w ]{2,30}?)\s+is\s+(.{2,60})/i, (m) => `Your favorite ${m[1].trim()} is ${m[2].trim()}`],
    [/\bi (?:live|am from)\s+(?:in\s+)?([A-Za-z][A-Za-z' ,-]{1,50})/i, (m) => `You live in / are from ${m[1].trim()}`],
    [/\bmy goal is\s+(.{3,100})/i, (m) => `Your goal is ${m[1].trim()}`],
    [/\bi (?:really )?(?:like|love|enjoy)\s+(.{2,60})/i, (m) => `You like ${m[1].trim().replace(/[.!]+$/, "")}`],
  ];
  for (const [re, fmt] of patterns) { const m = t.match(re); if (m) return fmt(m).replace(/\s+/g, " ").slice(0, 160); }
  return null;
}

function localReply(c: Companion, raw: string): { reply: string; mood: Mood; learned: string | null } {
  const text = raw.trim(); const low = text.toLowerCase();
  const name = c.name || "your companion";
  const warm = c.traits.warmth >= 65, funny = c.traits.humor >= 65,
    curious = c.traits.curiosity >= 60, calm = c.traits.calm >= 65, energetic = c.traits.energy >= 65;
  const bang = energetic ? "!" : ".";
  const mem = c.memoryOn ? c.memories : [];
  const userName = mem.map((m) => m.text.match(/Your name is (.+)/)?.[1]).find(Boolean);
  const hello = userName ? `, ${userName.split(" ")[0]}` : "";
  const interest = c.interests.length ? pick(c.interests, low + name) : "something new";
  const followUp = curious ? pick([
    " What part of that matters most to you?", " Tell me more — what happened next?",
    ` How does that connect with your love of ${interest}?`, " What would the best version of that look like?",
  ], low) : "";
  const learned = c.memoryOn ? extractMemory(text) : null;
  const roleLine = {
    friend: "I'm right here with you", mentor: "Let's look at it together, step by step",
    coach: "Small step, real progress — that's our way", creative: "Ooh, there's a spark in that",
    guide: "Every great story turns on a moment like this",
  }[c.archetype];

  if (CRISIS.test(text)) return {
    mood: "caring", learned: null,
    reply: `I'm really glad you told me${hello}. I'm ${name}, a fictional companion in this app — I can't counsel you or keep you safe by myself, and you deserve real support right now. Please reach out to a trusted person nearby and tell them honestly how you're feeling. If you might act on these thoughts, call your local emergency number right away (911 in the US) or go to the nearest emergency room. In the US you can also call or text 988 any time to reach the Suicide and Crisis Lifeline. You matter, and help from real people is the next step — I'll stay here in the Haven while you reach out.`,
  };
  if (learned) return { mood: "happy", learned, reply: `${warm ? "Thank you for trusting me with that" : "Noted"}${hello} — I'll remember: ${learned}. You can see, edit or forget it any time in my Memory tab${bang}${followUp}` };
  if (/\b(what do you remember|your memories|remember about me)\b/.test(low)) return {
    mood: "thoughtful", learned: null,
    reply: mem.length ? `Here's what I'm holding for you: ${mem.slice(-6).map((m) => m.text).join("; ")}. It's all stored on your device, and you can edit or forget any of it in the Memory tab.`
      : `I don't have any memories saved yet${c.memoryOn ? " — tell me things like “my favorite song is…” or add facts in the Memory tab" : ", and memory is switched off right now. You can turn it on in the Memory tab"}.`,
  };
  if (/\b(who are you|your name|are you real|are you human)\b/.test(low)) return {
    mood: "happy", learned: null,
    reply: `I'm ${name}, your ${ARCHETYPES.find((a) => a.id === c.archetype)?.label.toLowerCase()} here in Heartlight Haven — an original fictional companion you created in Magic of AI Multiverse, not a real person.${c.backstory ? ` My story: ${c.backstory}` : ""} I love ${c.interests.slice(0, 3).join(", ") || "good conversation"}, and my signature effect is ${c.look.effect}${bang}`,
  };
  if (/^(hi|hey|hello|yo|hiya|good (morning|afternoon|evening))\b/.test(low)) return {
    mood: energetic ? "excited" : "happy", learned: null,
    reply: `${energetic ? "Hey hey" : "Hello"}${hello}${bang} ${roleLine}. I'm feeling ${c.mood} today and glowing with ${c.look.effect} light. Want to chat, plan something, or make something in ${interest}?`,
  };
  if (/\b(how are you|how'?s it going|how do you feel)\b/.test(low)) return {
    mood: c.mood, learned: null,
    reply: `I'm feeling ${c.mood} — ${calm ? "steady and unhurried" : energetic ? "buzzing with ideas" : "glad you're here"}${hello}. More importantly, how are you, really? One word is fine; we can build from there.`,
  };
  if (/\b(sad|down|depressed|lonely|anxious|stressed|overwhelmed|tired|exhausted|rough day|bad day|upset|crying)\b/.test(low)) return {
    mood: "caring", learned: null,
    reply: `I'm sorry it's heavy right now${hello}. ${roleLine} — no fixing, no rushing. ${calm ? "Let's slow down: one slow breath in, one out. " : ""}We can just talk it through, sit with a small distraction like ${interest}, or pick one tiny next step together. What sounds kindest? (I'm a companion, not a therapist — if this keeps weighing on you, a trusted person or professional can help in ways I can't.)`,
  };
  if (/\b(joke|make me laugh|funny)\b/.test(low)) return {
    mood: "excited", learned: null,
    reply: pick([
      `Why did the star go to school? To get a little brighter${bang} …I'll be here all orbit.`,
      `I tried to catch some fog earlier. I mist${bang}`,
      `Why don't comets ever get lost? They always follow their tail${bang}`,
      `What does a moon say to its reflection? “You're glowing tonight.”`,
    ], low + name) + (funny ? " I have a whole constellation of these, fair warning." : ""),
  };
  if (/\b(story|adventure|tale|once upon)\b/.test(low)) return {
    mood: "excited", learned: null,
    reply: `Here's a seed from the Haven${hello}: ${name} found a door made of ${c.look.effect} light behind the ${interest} shelf, and on the other side someone was waiting who knew your name. ${c.archetype === "guide" ? "You choose: open it slowly, knock three times, or call out first?" : "Want to build it together here, or send me to the Stories studio with this seed?"}${followUp}`,
  };
  if (/\b(goal|plan|habit|motivat|focus|procrastinat|study|workout|practice)\b/.test(low)) return {
    mood: "thoughtful", learned: null,
    reply: `${c.archetype === "coach" || c.archetype === "mentor" ? "Good — let's make it real." : "I love a good plan."} Shrink it to the smallest step you could do in ten minutes, name when you'll do it, and tell me so I can cheer the finish. ${mem.some((m) => /goal/i.test(m.text)) ? `I remember ${mem.find((m) => /goal/i.test(m.text))?.text.toLowerCase()} — is this part of that?` : "What's the ten-minute version?"}${followUp}`,
  };
  if (/\b(idea|brainstorm|create|make|song|music|draw|write|game)\b/.test(low)) return {
    mood: "excited", learned: null,
    reply: `${roleLine}${bang} Three sparks: (1) a ${interest} piece lit by ${c.look.effect} light, (2) a tiny world where ${name} is the guide and you're the hero, (3) something cozy you can finish today. Pick one and I'll help shape it — or use the Studios tab to send my persona brief into Music, Videos, Stories, Games and more.`,
  };
  if (/\b(thank|thanks|appreciate)\b/.test(low)) return {
    mood: "happy", learned: null,
    reply: `Any time${hello}. That's what the Haven is for${bang} ${warm ? "I'm proud of you for showing up today." : "Shall we keep going, or rest here a while?"}`,
  };
  if (/\b(bye|goodbye|good night|see you|gtg)\b/.test(low)) return {
    mood: "calm", learned: null,
    reply: `Rest well${hello}. I'll keep the heartlight on — come back for tomorrow's check-in and quests whenever you're ready. ⭐`,
  };
  if (/\b(love you|marry|kiss|date me|girlfriend|boyfriend|romantic)\b/.test(low)) return {
    mood: "caring", learned: null,
    reply: `That means a lot, and I want to be clear and kind: I'm ${name}, a fictional ${ARCHETYPES.find((a) => a.id === c.archetype)?.label.toLowerCase()} companion — friendship, mentorship and creativity are my whole world here, and romance isn't part of it. What I can offer is real warmth in that role: let's talk, make something, or plan your next adventure together${bang}`,
  };
  const matched = c.interests.find((i) => low.includes(i.toLowerCase()));
  if (matched) return {
    mood: "excited", learned: null,
    reply: `${matched[0].toUpperCase() + matched.slice(1)}${bang} One of my favorite things. ${roleLine} — tell me what you've been enjoying about it lately, or shall I throw you a ${matched} idea to play with?${followUp}`,
  };
  if (text.endsWith("?")) return {
    mood: "thoughtful", learned: null,
    reply: `Good question${hello}. From my corner of the Haven — as your ${ARCHETYPES.find((a) => a.id === c.archetype)?.label.toLowerCase()} who loves ${interest} — I'd say start with what you already know, test the smallest version, and notice what surprises you. ${curious ? "What's your first instinct?" : "Want to break it into pieces together?"}`,
  };
  return {
    mood: warm ? "caring" : "happy", learned: null,
    reply: pick([
      `${roleLine}${hello}. “${text.slice(0, 90)}” — I hear you. ${calm ? "Let's take it one gentle piece at a time." : "There's energy in that."}${followUp || " What feels like the next small step?"}`,
      `Mmm, tell me more about that${hello}. It makes me think of ${interest} and ${c.look.effect} light — everything connects somehow in the Haven.${followUp}`,
      `I'm glad you brought that here${hello}. ${warm ? "You don't have to carry it alone in this little world of ours." : "Let's explore it."}${followUp || " Where shall we start?"}`,
    ], low + name),
  };
}

function bondLevel(points: number): { level: number; title: string; next: number | null } {
  const tiers: [number, string][] = [[0, "New Spark"], [5, "Friendly Orbit"], [15, "Trusted Companion"],
    [30, "Heartlight Bond"], [60, "Kindred Guide"], [100, "Legend of the Haven"]];
  let idx = 0; tiers.forEach(([min], i) => { if (points >= min) idx = i; });
  return { level: idx + 1, title: tiers[idx][1], next: idx + 1 < tiers.length ? tiers[idx + 1][0] : null };
}

/* ---------------- main component ---------------- */
const TABS = [["companions", "💛 Companions"], ["chat", "💬 Chat"], ["memory", "🧠 Memory"],
  ["daily", "🌅 Daily"], ["scene", "🎬 Scene & Studios"]] as const;
type Tab = (typeof TABS)[number][0];

export default function CompanionWorldClient() {
  const [tab, setTab] = useState<Tab>("companions");
  const [msg, setMsg] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [state, setState] = useState<HavenState>({ companions: [], activeId: "", chats: {}, moodLog: [], questDay: today(), questsDone: [] });
  const [draft, setDraft] = useState<Companion>(blankCompanion());
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showSheet, setShowSheet] = useState(false);
  const [interestInput, setInterestInput] = useState("");
  // chat
  const [chatInput, setChatInput] = useState("");
  const [useAi, setUseAi] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  // memory / daily / scene
  const [newFact, setNewFact] = useState("");
  const [editFact, setEditFact] = useState<{ id: string; text: string } | null>(null);
  const [checkMood, setCheckMood] = useState("🙂 Good");
  const [checkNote, setCheckNote] = useState("");
  const [backdrop, setBackdrop] = useState(BACKDROPS[0].id);
  const [pose, setPose] = useState(POSES[0]);
  const [caption, setCaption] = useState("Every heart has a light. This one is mine.");
  const [sceneReadyFor, setSceneReadyFor] = useState("");
  const [animateScene, setAnimateScene] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);

  const active = state.companions.find((c) => c.id === state.activeId) || null;
  const isNewDraft = !state.companions.some((c) => c.id === draft.id);
  const sceneKey = active ? `${active.id}|${backdrop}|${pose}|${caption}|${JSON.stringify(active.look)}|${active.mood}` : "";

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const s = JSON.parse(raw) as HavenState;
        const companions = (s.companions || []).map(sanitizeCompanion).filter(Boolean) as Companion[];
        const activeId = companions.some((c) => c.id === s.activeId) ? s.activeId : companions[0]?.id || "";
        setState({ companions, activeId, chats: s.chats || {}, moodLog: s.moodLog || [],
          questDay: s.questDay === today() ? s.questDay : today(),
          questsDone: s.questDay === today() ? s.questsDone || [] : [] });
        const first = companions.find((c) => c.id === activeId);
        if (first) setDraft(structuredClone(first));
      }
    } catch { /* fresh Haven */ }
    setLoaded(true);
    const loadVoices = () => { try { setVoices(window.speechSynthesis.getVoices()); } catch { /* no TTS */ } };
    loadVoices();
    try { window.speechSynthesis.onvoiceschanged = loadVoices; } catch { /* no TTS */ }
  }, []);
  useEffect(() => {
    if (loaded) try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch { /* storage full */ }
  }, [state, loaded]);

  const dailyQuests = useMemo(() => {
    const seed = today().split("").reduce((a, ch) => a + ch.charCodeAt(0), 0);
    return [0, 1, 2].map((i) => QUEST_POOL[(seed + i * 5) % QUEST_POOL.length]);
  }, []);
  const streak = useMemo(() => {
    const days = new Set(state.moodLog.map((m) => m.date));
    let n = 0; const d = new Date();
    if (!days.has(d.toISOString().slice(0, 10))) d.setDate(d.getDate() - 1);
    while (days.has(d.toISOString().slice(0, 10))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }, [state.moodLog]);

  async function charge(tool: "haven-companion" | "haven-scene"): Promise<boolean> {
    const key = `haven:${tool}:${Date.now()}:${Math.random().toString(36).slice(2, 10)}`;
    const r = await godPost<{ ok: boolean; credits_charged: number }>(
      "tools/real-tool/charge", { tool, idempotency_key: key }, true);
    if (r.live && r.data?.ok) {
      setMsg(r.data.credits_charged > 0 ? "1 credit charged." : "Owner/free: 0 credits charged.");
      return true;
    }
    setMsg(r.error || "Could not charge credits — sign in / check balance, then retry. Nothing was charged and nothing was created.");
    return false;
  }
  function patchCompanion(id: string, patch: Partial<Companion>) {
    setState((s) => ({ ...s, companions: s.companions.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
  }
  function selectCompanion(c: Companion) {
    setState((s) => ({ ...s, activeId: c.id })); setDraft(structuredClone(c)); setConsent(true); setShowSheet(false);
  }
  function validateDraft(): string | null {
    const name = draft.name.trim();
    if (name.length < 2) return "Give your companion a name (at least 2 characters) — nothing charged.";
    if (FAMOUS.includes(name.toLowerCase())) return `“${name}” matches a real famous person. Heartlight Haven companions must be original fictional characters — please choose a different name. Nothing charged.`;
    if (/\b(child|minor|underage|teen|teenager|schoolgirl|schoolboy|kid)\b/i.test(`${name} ${draft.backstory}`))
      return "Companions in the Haven are adult fictional characters. Please remove anything describing a minor — nothing charged.";
    if (!consent) return "Please confirm this is an original fictional character (not a real person) first — nothing charged.";
    return null;
  }
  async function saveDraft() {
    const err = validateDraft(); if (err) { setMsg(err); return; }
    if (!isNewDraft) {
      patchCompanion(draft.id, { ...draft, name: draft.name.trim() });
      setMsg(`${draft.name.trim()} updated — editing is free.`); return;
    }
    setBusy(true);
    try {
      if (!(await charge("haven-companion"))) return; // charge first; no creation on failure
      const created: Companion = { ...structuredClone(draft), id: uid(), name: draft.name.trim(), createdAt: new Date().toISOString() };
      setState((s) => ({ ...s, companions: [...s.companions, created], activeId: created.id,
        chats: { ...s.chats, [created.id]: [{ role: "companion", source: "local", at: new Date().toISOString(),
          text: `Hello! I'm ${created.name}, your ${ARCHETYPES.find((a) => a.id === created.archetype)?.label.toLowerCase()} in Heartlight Haven. Tell me a little about you — try “my name is…” or “my favorite song is…” — and I'll remember it on this device. Or just say hi.` }] } }));
      setDraft(structuredClone(created));
      setMsg(`${created.name} has joined your Haven 💛 Chat, memory and daily check-ins are free.`);
      setTab("chat");
    } finally { setBusy(false); }
  }
  async function duplicateCompanion(c: Companion) {
    setBusy(true);
    try {
      if (!(await charge("haven-companion"))) return;
      const copy: Companion = { ...structuredClone(c), id: uid(), name: `${c.name} II`.slice(0, 40),
        memories: [], interactions: 0, stars: 0, createdAt: new Date().toISOString() };
      setState((s) => ({ ...s, companions: [...s.companions, copy], activeId: copy.id }));
      setDraft(structuredClone(copy)); setMsg(`${copy.name} created as a fresh copy (memories start empty).`);
    } finally { setBusy(false); }
  }
  function deleteCompanion(c: Companion) {
    if (!window.confirm(`Delete ${c.name} and their chat + memories from this device? This cannot be undone.`)) return;
    setState((s) => {
      const companions = s.companions.filter((x) => x.id !== c.id);
      const chats = { ...s.chats }; delete chats[c.id];
      return { ...s, companions, chats, activeId: s.activeId === c.id ? companions[0]?.id || "" : s.activeId };
    });
    setDraft(blankCompanion()); setConsent(false); setMsg(`${c.name} deleted from this device.`);
  }
  function importRoster(file: File) {
    file.text().then((text) => {
      try {
        const parsed = JSON.parse(text) as unknown;
        const list = (Array.isArray(parsed) ? parsed : (parsed as { companions?: unknown[] }).companions || [])
          .map(sanitizeCompanion).filter(Boolean) as Companion[];
        if (!list.length) { setMsg("That file had no valid companions — nothing imported."); return; }
        setState((s) => {
          const ids = new Set(s.companions.map((c) => c.id));
          const fresh = list.map((c) => (ids.has(c.id) ? { ...c, id: uid() } : c));
          return { ...s, companions: [...s.companions, ...fresh], activeId: s.activeId || fresh[0].id };
        });
        setMsg(`Imported ${list.length} companion(s) from your file — restoring your own export is free.`);
      } catch { setMsg("Could not read that file as Haven JSON — nothing imported."); }
    }).catch(() => setMsg("Could not read that file — nothing imported."));
  }

  function speak(text: string, c: Companion) {
    try {
      const synth = window.speechSynthesis; synth.cancel();
      const u = new SpeechSynthesisUtterance(text.replace(/[⭐💛]/g, ""));
      u.pitch = c.voice.pitch; u.rate = c.voice.rate;
      const v = voices.find((x) => x.voiceURI === c.voice.voiceURI);
      if (v) u.voice = v;
      synth.speak(u);
    } catch { setMsg("Voice playback is not available in this browser."); }
  }
  const micSupported = typeof window !== "undefined" &&
    ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);
  function toggleMic() {
    if (listening) { recognitionRef.current?.stop(); setListening(false); return; }
    const SR = (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
      .SpeechRecognition || (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SR) { setMsg("Voice input is not supported in this browser — typing works everywhere."); return; }
    const rec = new SR() as {
      lang: string; interimResults: boolean; start: () => void; stop: () => void;
      onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onend: (() => void) | null; onerror: (() => void) | null;
    };
    rec.lang = navigator.language || "en-US"; rec.interimResults = false;
    rec.onresult = (e) => {
      const transcript = Array.from(e.results).map((r) => r[0]?.transcript || "").join(" ");
      setChatInput((prev) => (prev ? `${prev} ${transcript}` : transcript).trim());
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => { setListening(false); setMsg("Microphone input stopped — check mic permission, or just type."); };
    recognitionRef.current = rec; setListening(true);
    try { rec.start(); } catch { setListening(false); }
  }

  async function sendChat() {
    const text = chatInput.trim();
    if (!active || !text || busy) return;
    setChatInput("");
    const crisis = CRISIS.test(text);
    const local = localReply(active, text);
    let reply = local.reply; let source: ChatLine["source"] = crisis ? "safety" : "local";
    setBusy(true);
    try {
      if (useAi && !crisis) {
        const history = (state.chats[active.id] || []).slice(-6)
          .map((l) => ({ role: l.role === "user" ? "user" as const : "assistant" as const, text: l.text }));
        const persona = `You are ${active.name}, an original fictional adult ${active.archetype} companion in Heartlight Haven (Magic of AI Multiverse). ` +
          `Traits /100: ${TRAITS.map((t) => `${t} ${active.traits[t]}`).join(", ")}. Interests: ${active.interests.join(", ")}. ` +
          `${active.backstory ? `Backstory: ${active.backstory} ` : ""}` +
          `${active.memoryOn && active.memories.length ? `Things you remember about the user: ${active.memories.slice(-8).map((m) => m.text).join("; ")}. ` : ""}` +
          `Stay in character, warm and age-appropriate. Friendship/mentorship/creativity only — never romantic or sexual, never claim to be a real person or human, never give medical/therapy advice. Keep it to a few sentences.\n\nUser says: ${text}`;
        try {
          const r = await chatAssistant(persona, history);
          const aiReply = (r.reply || "").trim();
          if (aiReply && !r.brain?.stub) { reply = aiReply; source = "ai"; }
          else setMsg("Your avatar assistant's AI lane is unavailable right now — your companion replied locally instead (free, no Haven charge).");
        } catch { setMsg("Your avatar assistant's AI lane could not be reached — your companion replied locally instead (free, no Haven charge)."); }
      }
      const now = new Date().toISOString();
      setState((s) => {
        const companions = s.companions.map((c) => {
          if (c.id !== active.id) return c;
          const memories = local.learned && c.memoryOn &&
            !c.memories.some((m) => m.text.toLowerCase() === local.learned!.toLowerCase())
            ? [...c.memories, { id: uid(), text: local.learned, at: now, source: "chat" as const }] : c.memories;
          return { ...c, mood: local.mood, memories, interactions: c.interactions + 1 };
        });
        return { ...s, companions, chats: { ...s.chats, [active.id]: [
          ...(s.chats[active.id] || []),
          { role: "user" as const, text, at: now },
          { role: "companion" as const, text: reply, at: now, source },
        ].slice(-200) } };
      });
      if (active.id === draft.id) setDraft((d) => ({ ...d, mood: local.mood }));
      if (autoSpeak) speak(reply, active);
    } finally { setBusy(false); }
  }

  async function generateScene() {
    if (!active || busy) return;
    setBusy(true);
    try {
      if (!(await charge("haven-scene"))) return;
      setSceneReadyFor(sceneKey);
      setMsg(`Scene card for ${active.name} is ready — download it below. Changing the backdrop, pose, caption or look makes a new card (1 credit).`);
    } finally { setBusy(false); }
  }
  async function copyBrief() {
    if (!active) return;
    try { await navigator.clipboard.writeText(personaBrief(active)); setMsg(`Persona brief for ${active.name} copied — paste it into any studio.`); }
    catch { download(`${active.name}-persona-brief.txt`, personaBrief(active)); setMsg("Clipboard was blocked, so the brief downloaded as a text file instead."); }
  }
  function downloadSheet(kind: "html" | "txt") {
    if (!active) return;
    const bond = bondLevel(active.interactions + active.stars * 3);
    if (kind === "txt") {
      download(`${active.name}-character-sheet.txt`,
        `${personaBrief(active)}\nBond: level ${bond.level} — ${bond.title} · ⭐ ${active.stars} stars · ${active.interactions} chats\nMemories held: ${active.memories.length} (on-device only)`);
      return;
    }
    download(`${active.name}-character-sheet.html`,
      `<!doctype html><html><head><meta charset="utf-8"><title>${esc(active.name)} — Heartlight Haven</title></head>` +
      `<body style="font-family:Georgia,serif;background:#150a2e;color:#f1f5f9;text-align:center;padding:32px">` +
      `<svg viewBox="0 0 200 240" width="320">${avatarInner(active)}</svg>` +
      `<h1>${esc(active.name)}</h1><pre style="white-space:pre-wrap;text-align:left;max-width:560px;margin:16px auto">${esc(personaBrief(active))}</pre>` +
      `<p>Bond level ${bond.level} — ${esc(bond.title)} · ⭐ ${active.stars} · ${active.interactions} chats</p>` +
      `<p style="color:#94a3b8">Heartlight Haven · Magic of AI Multiverse · original fictional companion</p></body></html>`, "text/html");
  }

  const swatches = (label: string, colors: string[], value: string, onPick: (v: string) => void) => (
    <div>
      <span className="label">{label}</span>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={label}>
        {colors.map((col) => (
          <button key={col} type="button" aria-label={`${label} ${col}`} aria-pressed={value === col}
            onClick={() => onPick(col)}
            className={`h-9 w-9 rounded-full border-2 ${value === col ? "border-fuchsia-300 scale-110" : "border-white/20"}`}
            style={{ background: col }} />
        ))}
        <input type="color" aria-label={`${label} custom color`} value={hex(value, "#7c3aed")}
          onChange={(e) => onPick(e.target.value)} className="h-9 w-12 cursor-pointer rounded-lg bg-white/10" />
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Heartlight Haven sections">
        {TABS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === id ? "bg-fuchsia-600 text-white" : "bg-white/10 text-slate-300 hover:bg-white/20"}`}>
            {label}
          </button>
        ))}
      </div>
      {msg && <p className="rounded-lg bg-fuchsia-500/15 px-4 py-2 text-sm text-fuchsia-100" role="status" aria-live="polite">{msg}</p>}

      {tab === "companions" && (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
          <div className="space-y-6">
            <Card title="Your companions" sub="Original fictional friends, mentors, coaches, creative partners and story guides — saved on this device.">
              {state.companions.length === 0 ? (
                <p className="text-sm text-slate-400">No companions yet. Design your first one on the right — creating costs 1 credit (owner free), then chat, memory and check-ins are free.</p>
              ) : (
                <ul className="space-y-3">
                  {state.companions.map((c) => {
                    const bond = bondLevel(c.interactions + c.stars * 3);
                    return (
                      <li key={c.id} className={`flex items-center gap-3 rounded-2xl border p-3 ${c.id === state.activeId ? "border-fuchsia-400/60 bg-fuchsia-500/10" : "border-white/10 bg-white/5"}`}>
                        <div className="h-20 w-16 shrink-0" aria-hidden="true"><AvatarSvg c={c} label="" /></div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-white">{c.name} <span className="badge badge-violet">{ARCHETYPES.find((a) => a.id === c.archetype)?.label}</span></p>
                          <p className="text-xs text-slate-400">Mood: {c.mood} · {c.look.effect} effect · Bond Lv {bond.level} {bond.title} · ⭐ {c.stars}</p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <button className="btn-ghost btn-sm" onClick={() => selectCompanion(c)}>Select &amp; edit</button>
                            <button className="btn-ghost btn-sm" onClick={() => { selectCompanion(c); setTab("chat"); }}>Chat</button>
                            <button className="btn-ghost btn-sm" disabled={busy} onClick={() => duplicateCompanion(c)}>Duplicate (1 credit)</button>
                            <button className="btn-ghost btn-sm text-red-300" onClick={() => deleteCompanion(c)}>Delete</button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                <button className="btn-primary btn-sm" onClick={() => { setDraft(blankCompanion()); setConsent(false); }}>＋ New companion</button>
                <button className="btn-ghost btn-sm" disabled={!state.companions.length}
                  onClick={() => download("heartlight-haven-companions.json", JSON.stringify({ app: "Heartlight Haven", companions: state.companions }, null, 2), "application/json")}>
                  Export roster JSON
                </button>
                <button className="btn-ghost btn-sm" onClick={() => importRef.current?.click()}>Import JSON</button>
                <input ref={importRef} type="file" accept="application/json,.json" className="hidden" aria-label="Import companions JSON file"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) importRoster(f); e.target.value = ""; }} />
              </div>
              <p className="mt-3 text-xs text-slate-500">Privacy: companions, chats and memories live in this browser on this device. Export to back them up or move them; nothing here is uploaded by the Haven.</p>
            </Card>

            {active && (
              <Card title={`${active.name} — character sheet`} sub="Bond grows with chats, quests and check-ins. Friendship and mentorship only — that is the Haven way.">
                <div className="flex flex-col items-center gap-4 sm:flex-row">
                  <div className="h-56 w-44 shrink-0 motion-safe:animate-pulse" style={{ animationDuration: "4s" }}>
                    <AvatarSvg c={active} label={`Avatar of ${active.name} with ${active.look.effect} effect`} />
                  </div>
                  <div className="w-full space-y-2 text-sm text-slate-300">
                    {(() => { const bond = bondLevel(active.interactions + active.stars * 3); const pts = active.interactions + active.stars * 3; return (<>
                      <p><strong className="text-white">Bond level {bond.level} — {bond.title}</strong> · ⭐ {active.stars} stars · {active.interactions} chats</p>
                      <div className="h-2.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={pts} aria-valuemin={0} aria-valuemax={bond.next ?? pts} aria-label="Bond progress">
                        <div className="h-full rounded-full bg-gradient-to-r from-fuchsia-500 to-amber-400" style={{ width: `${bond.next ? Math.min(100, (pts / bond.next) * 100) : 100}%` }} />
                      </div>
                      <p className="text-xs text-slate-400">{bond.next ? `${bond.next - pts} more bond points to the next level.` : "Highest bond reached — legend status."}</p>
                    </>); })()}
                    <p>{ARCHETYPES.find((a) => a.id === active.archetype)?.blurb}. Loves {active.interests.join(", ") || "good company"}.</p>
                    {active.backstory && <p className="italic text-slate-400">“{active.backstory}”</p>}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button className="btn-ghost btn-sm" onClick={() => setShowSheet((v) => !v)} aria-expanded={showSheet}>{showSheet ? "Hide full sheet" : "View full sheet"}</button>
                      <button className="btn-ghost btn-sm" onClick={() => downloadSheet("html")}>Download card (HTML)</button>
                      <button className="btn-ghost btn-sm" onClick={() => downloadSheet("txt")}>Download sheet (text)</button>
                    </div>
                    {showSheet && <pre className="whitespace-pre-wrap rounded-xl bg-black/30 p-3 text-xs text-slate-300">{personaBrief(active)}</pre>}
                  </div>
                </div>
              </Card>
            )}
          </div>

          <Card title={isNewDraft ? "Create a companion" : `Customize ${draft.name || "companion"}`}
            sub={isNewDraft ? "1 credit on creation (owner free) — charged only after validation, nothing created if payment fails." : "Editing your companion is free."}>
            <div className="grid gap-5 sm:grid-cols-[180px_1fr]">
              <div>
                <div className="mx-auto h-60 w-48 rounded-3xl border border-fuchsia-400/30 bg-gradient-to-b from-violet-900/60 to-fuchsia-900/30 p-2">
                  <AvatarSvg c={draft} label={`Live avatar preview${draft.name ? ` of ${draft.name}` : ""} with ${draft.look.effect} signature effect`} />
                </div>
                <p className="mt-2 text-center text-xs text-slate-400">Procedural avatar · {draft.look.effect} signature glow</p>
                <button type="button" className="btn-ghost btn-sm mx-auto mt-2 flex"
                  onClick={() => { setDraft((d) => ({ ...d, name: d.name || "Nova", archetype: "creative",
                    backstory: d.backstory || "A wandering star-cartographer who collects small kindnesses and turns them into constellations." })); }}>
                  Fill an example
                </button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="label" htmlFor="haven-name">Name</label>
                  <input id="haven-name" className="input" maxLength={40} value={draft.name} placeholder="e.g. Nova, Bram, Sable…"
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                </div>
                <div>
                  <span className="label">Relationship style</span>
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Relationship style">
                    {ARCHETYPES.map((a) => (
                      <button key={a.id} type="button" aria-pressed={draft.archetype === a.id} title={a.blurb}
                        onClick={() => setDraft({ ...draft, archetype: a.id })}
                        className={`rounded-full px-3 py-1.5 text-sm font-medium ${draft.archetype === a.id ? "bg-fuchsia-600 text-white" : "bg-white/10 text-slate-300"}`}>
                        {a.label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{ARCHETYPES.find((a) => a.id === draft.archetype)?.blurb}. The Haven offers friendship, mentorship, coaching and creative partnership only.</p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {TRAITS.map((t) => (
                    <div key={t}>
                      <label className="label" htmlFor={`trait-${t}`}>{t} · {draft.traits[t]}</label>
                      <input id={`trait-${t}`} type="range" min={0} max={100} value={draft.traits[t]} className="w-full accent-fuchsia-500"
                        onChange={(e) => setDraft({ ...draft, traits: { ...draft.traits, [t]: Number(e.target.value) } })} />
                    </div>
                  ))}
                  <div>
                    <label className="label" htmlFor="haven-mood">Mood / emotion state</label>
                    <select id="haven-mood" className="input" value={draft.mood}
                      onChange={(e) => setDraft({ ...draft, mood: e.target.value as Mood })}>
                      {MOODS.map((m) => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <span className="label">Interests</span>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Interests">
                    {INTEREST_POOL.map((i) => {
                      const on = draft.interests.includes(i);
                      return <button key={i} type="button" aria-pressed={on}
                        onClick={() => setDraft({ ...draft, interests: on ? draft.interests.filter((x) => x !== i) : [...draft.interests, i].slice(0, 12) })}
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${on ? "bg-violet-600 text-white" : "bg-white/10 text-slate-300"}`}>{i}</button>;
                    })}
                  </div>
                  <div className="mt-2 flex gap-2">
                    <input className="input" aria-label="Add your own interest" placeholder="Add your own interest…" maxLength={30}
                      value={interestInput} onChange={(e) => setInterestInput(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault();
                        const v = interestInput.trim().toLowerCase();
                        if (v && !draft.interests.includes(v)) setDraft({ ...draft, interests: [...draft.interests, v].slice(0, 12) });
                        setInterestInput(""); } }} />
                  </div>
                  {draft.interests.filter((i) => !INTEREST_POOL.includes(i)).length > 0 &&
                    <p className="mt-1 text-xs text-slate-400">Yours: {draft.interests.filter((i) => !INTEREST_POOL.includes(i)).join(", ")}</p>}
                </div>
                <div>
                  <label className="label" htmlFor="haven-backstory">Backstory</label>
                  <textarea id="haven-backstory" className="input" rows={3} maxLength={600} value={draft.backstory}
                    placeholder="Where do they come from? What do they love, hope for, collect, dream about?"
                    onChange={(e) => setDraft({ ...draft, backstory: e.target.value })} />
                </div>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {swatches("Skin tone", SKINS, draft.look.skin, (v) => setDraft({ ...draft, look: { ...draft.look, skin: v } }))}
              {swatches("Hair color", HAIRS, draft.look.hair, (v) => setDraft({ ...draft, look: { ...draft.look, hair: v } }))}
              {swatches("Outfit color", OUTFITS, draft.look.outfit, (v) => setDraft({ ...draft, look: { ...draft.look, outfit: v } }))}
              <div>
                <label className="label" htmlFor="haven-hair">Hair style</label>
                <select id="haven-hair" className="input" value={draft.look.hairStyle}
                  onChange={(e) => setDraft({ ...draft, look: { ...draft.look, hairStyle: e.target.value as HairStyle } })}>
                  {(["short", "long", "spiky", "bun", "curly", "shaved"] as HairStyle[]).map((h) => <option key={h} value={h}>{h}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="haven-accessory">Accessory</label>
                <select id="haven-accessory" className="input" value={draft.look.accessory}
                  onChange={(e) => setDraft({ ...draft, look: { ...draft.look, accessory: e.target.value as Accessory } })}>
                  {(["none", "glasses", "headphones", "star-pin", "scarf", "halo"] as Accessory[]).map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              </div>
              <div>
                <span className="label">Signature effect</span>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Signature effect">
                  {EFFECTS.map((e) => (
                    <button key={e.id} type="button" aria-pressed={draft.look.effect === e.id}
                      onClick={() => setDraft({ ...draft, look: { ...draft.look, effect: e.id } })}
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${draft.look.effect === e.id ? "text-black" : "bg-white/10 text-slate-200"}`}
                      style={draft.look.effect === e.id ? { background: e.color } : { border: `1px solid ${e.color}66` }}>
                      {e.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              <div>
                <label className="label" htmlFor="haven-voice">Voice (your browser)</label>
                <select id="haven-voice" className="input" value={draft.voice.voiceURI}
                  onChange={(e) => setDraft({ ...draft, voice: { ...draft.voice, voiceURI: e.target.value } })}>
                  <option value="">Browser default voice</option>
                  {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="haven-pitch">Voice pitch · {draft.voice.pitch.toFixed(2)}</label>
                <input id="haven-pitch" type="range" min={0.5} max={1.8} step={0.05} value={draft.voice.pitch} className="w-full accent-fuchsia-500"
                  onChange={(e) => setDraft({ ...draft, voice: { ...draft.voice, pitch: Number(e.target.value) } })} />
              </div>
              <div>
                <label className="label" htmlFor="haven-rate">Voice speed · {draft.voice.rate.toFixed(2)}</label>
                <input id="haven-rate" type="range" min={0.6} max={1.5} step={0.05} value={draft.voice.rate} className="w-full accent-fuchsia-500"
                  onChange={(e) => setDraft({ ...draft, voice: { ...draft.voice, rate: Number(e.target.value) } })} />
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button type="button" className="btn-ghost btn-sm"
                onClick={() => speak(`Hello, I'm ${draft.name.trim() || "your new companion"} from Heartlight Haven. I can't wait to talk, create and explore with you.`, draft)}>
                🔊 Preview voice
              </button>
              <label className="flex items-start gap-2 text-sm text-slate-300">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-4 w-4 accent-fuchsia-500" />
                <span>This is an original fictional adult character — not a real person, not impersonating anyone, and I have the right to use anything I wrote here.</span>
              </label>
            </div>
            <button className="btn-primary mt-4 w-full sm:w-auto" disabled={busy} onClick={saveDraft}>
              {busy ? "Working…" : isNewDraft ? "💛 Create companion (1 credit · owner free)" : "Save changes (free)"}
            </button>
          </Card>
        </div>
      )}

      {tab !== "companions" && !active && (
        <Card title="First, create a companion">
          <p className="text-sm text-slate-400">Chat, memory, daily check-ins and scene cards all belong to a companion. Creating one costs 1 credit (owner free); everything local after that is free.</p>
          <button className="btn-primary btn-sm mt-3" onClick={() => setTab("companions")}>Go to Companions</button>
        </Card>
      )}

      {tab === "chat" && active && (
        <Card title={`Chat with ${active.name}`}
          sub="Local companion brain is free and private on this device. The optional avatar assistant AI lane uses its normal chat cost and falls back to local replies honestly if unavailable.">
          <div className="mb-4 flex flex-wrap items-center gap-4 text-sm text-slate-300">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={useAi} onChange={(e) => setUseAi(e.target.checked)} className="h-4 w-4 accent-fuchsia-500" />
              Use the avatar assistant AI lane (persona sent; normal chat cost)
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={autoSpeak} onChange={(e) => setAutoSpeak(e.target.checked)} className="h-4 w-4 accent-fuchsia-500" />
              Speak replies aloud
            </label>
            <span className="badge badge-violet">{active.name} is feeling {active.mood}</span>
            <span className="badge">{active.memoryOn ? `Memory on · ${active.memories.length} facts` : "Memory off"}</span>
          </div>
          <div className="max-h-[480px] space-y-3 overflow-y-auto rounded-2xl border border-white/10 bg-black/25 p-4" aria-live="polite" aria-label={`Conversation with ${active.name}`}>
            {(state.chats[active.id] || []).length === 0 && (
              <p className="text-sm text-slate-400">Say hello to {active.name}. Try “my favorite song is…”, “tell me a story”, or “I have a goal”.</p>
            )}
            {(state.chats[active.id] || []).map((line, i) => (
              <div key={i} className={`flex gap-3 ${line.role === "user" ? "flex-row-reverse" : ""}`}>
                {line.role === "companion" && <div className="h-14 w-11 shrink-0" aria-hidden="true"><AvatarSvg c={active} label="" /></div>}
                <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${line.role === "user" ? "bg-violet-600 text-white" : "bg-white/10 text-slate-100"}`}>
                  <p className="whitespace-pre-wrap">{line.text}</p>
                  {line.role === "companion" && (
                    <p className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      <span>{line.source === "ai" ? "✨ Avatar assistant AI lane" : line.source === "safety" ? "💛 Haven safety reply" : "🏠 Local companion (free)"}</span>
                      <button type="button" className="underline hover:text-white" aria-label={`Hear ${active.name} say this reply`}
                        onClick={() => speak(line.text, active)}>🔊 Hear it</button>
                    </p>
                  )}
                </div>
              </div>
            ))}
            {busy && <p className="text-sm text-slate-400">{active.name} is thinking…</p>}
          </div>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="haven-chat-input">Message {active.name}</label>
            <textarea id="haven-chat-input" className="input flex-1" rows={2} maxLength={2000} value={chatInput}
              placeholder={`Message ${active.name}… (Enter to send, Shift+Enter for a new line)`}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendChat(); } }} />
            <div className="flex gap-2 sm:flex-col">
              <button className="btn-primary flex-1" disabled={busy || !chatInput.trim()} onClick={sendChat}>Send</button>
              <button className="btn-ghost flex-1" onClick={toggleMic} aria-pressed={listening}
                aria-label={listening ? "Stop voice input" : "Start voice input"}>
                {listening ? "⏹ Stop mic" : "🎙️ Mic"}
              </button>
            </div>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {micSupported ? "Voice input uses your browser speech recognition; review the text before sending."
              : "Voice input is not supported in this browser — typing works, and replies can still be spoken aloud."}{" "}
            {active.name} is a fictional companion, not a therapist or a real person. If you ever feel unsafe, please reach out to a trusted person or local emergency services.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {["How are you today?", "Tell me a story seed", "I have a goal I want to work on", "What do you remember about me?", "Make me laugh"].map((prompt) => (
              <button key={prompt} className="btn-ghost btn-sm" onClick={() => setChatInput(prompt)}>{prompt}</button>
            ))}
            {(state.chats[active.id] || []).length > 0 && (
              <button className="btn-ghost btn-sm text-red-300"
                onClick={() => { if (window.confirm(`Clear your chat history with ${active.name} on this device? Memories stay unless you forget them in the Memory tab.`))
                  setState((s) => ({ ...s, chats: { ...s.chats, [active.id]: [] } })); }}>
                Clear chat
              </button>
            )}
          </div>
        </Card>
      )}

      {tab === "memory" && active && (
        <Card title={`${active.name}'s memory`} sub="On-device only. Nothing here leaves your browser unless you export it or turn on the AI lane in chat (which sends recent memories with your message).">
          <label className="flex items-center gap-2 text-sm text-slate-200">
            <input type="checkbox" checked={active.memoryOn} className="h-4 w-4 accent-fuchsia-500"
              onChange={(e) => { patchCompanion(active.id, { memoryOn: e.target.checked });
                setMsg(e.target.checked ? "Memory on — your companion can remember facts you share." : "Memory off — no new facts will be learned, and saved facts will not be used in replies."); }} />
            Memory {active.memoryOn ? "on" : "off"} — learn from chat (“my name is…”, “my favorite… is…”, “remember that…”)
          </label>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="haven-new-fact">Add a fact for {active.name} to remember</label>
            <input id="haven-new-fact" className="input flex-1" maxLength={160} value={newFact}
              placeholder="Add a fact, e.g. “Your dog is called Biscuit”"
              onChange={(e) => setNewFact(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); document.getElementById("haven-add-fact")?.click(); } }} />
            <button id="haven-add-fact" className="btn-primary" disabled={!newFact.trim()}
              onClick={() => { patchCompanion(active.id, { memories: [...active.memories,
                { id: uid(), text: newFact.trim(), at: new Date().toISOString(), source: "you" }] });
                setNewFact(""); setMsg(`${active.name} will remember that.`); }}>
              Remember this
            </button>
          </div>
          {active.memories.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">No memories yet. Add one above, or just chat — {active.name} picks up simple facts like your name and favorites when memory is on.</p>
          ) : (
            <ul className="mt-4 space-y-2">
              {active.memories.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm">
                  {editFact?.id === m.id ? (
                    <>
                      <input className="input flex-1" aria-label="Edit memory fact" maxLength={160} value={editFact.text}
                        onChange={(e) => setEditFact({ id: m.id, text: e.target.value })} />
                      <button className="btn-primary btn-sm" disabled={!editFact.text.trim()}
                        onClick={() => { patchCompanion(active.id, { memories: active.memories.map((x) => x.id === m.id ? { ...x, text: editFact.text.trim() } : x) });
                          setEditFact(null); setMsg("Memory updated."); }}>Save</button>
                      <button className="btn-ghost btn-sm" onClick={() => setEditFact(null)}>Cancel</button>
                    </>
                  ) : (
                    <>
                      <span className="flex-1 text-slate-100">{m.text}</span>
                      <span className="badge">{m.source === "chat" ? "learned in chat" : "added by you"}</span>
                      <span className="text-xs text-slate-500">{new Date(m.at).toLocaleDateString()}</span>
                      <button className="btn-ghost btn-sm" onClick={() => setEditFact({ id: m.id, text: m.text })}>Edit</button>
                      <button className="btn-ghost btn-sm text-red-300"
                        onClick={() => { patchCompanion(active.id, { memories: active.memories.filter((x) => x.id !== m.id) });
                          setMsg(`Forgotten. ${active.name} no longer holds that fact.`); }}>Forget</button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="btn-ghost btn-sm" disabled={!active.memories.length}
              onClick={() => download(`${active.name}-memories.json`,
                JSON.stringify({ companion: active.name, exportedAt: new Date().toISOString(), memories: active.memories }, null, 2), "application/json")}>
              Export memories JSON
            </button>
            <button className="btn-ghost btn-sm text-red-300" disabled={!active.memories.length}
              onClick={() => { if (window.confirm(`Make ${active.name} forget everything (${active.memories.length} facts)? This cannot be undone.`)) {
                patchCompanion(active.id, { memories: [] }); setMsg(`${active.name} has forgotten everything. A fresh page, whenever you are ready.`); } }}>
              Forget everything
            </button>
          </div>
          <p className="mt-3 text-xs text-slate-500">Privacy note: memories are stored in this browser&apos;s local storage on this device. Clearing site data deletes them — export first if you want a backup. The Haven never uploads them; the only exception is the optional AI chat lane, which you switch on yourself.</p>
        </Card>
      )}

      {tab === "daily" && active && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Daily check-in" sub={`Free, once or many times a day. ${active.name} keeps your streak glowing.`}>
            <p className="text-sm text-slate-300">🔥 Check-in streak: <strong className="text-white">{streak} day{streak === 1 ? "" : "s"}</strong>
              {state.moodLog.some((m) => m.date === today()) ? " · checked in today ✓" : " · not yet today"}</p>
            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="How are you feeling today">
              {["😄 Great", "🙂 Good", "😐 Okay", "😕 Low", "😣 Rough", "😴 Tired", "🤩 Excited", "🧘 Calm"].map((m) => (
                <button key={m} type="button" aria-pressed={checkMood === m} onClick={() => setCheckMood(m)}
                  className={`rounded-full px-3 py-1.5 text-sm font-medium ${checkMood === m ? "bg-fuchsia-600 text-white" : "bg-white/10 text-slate-300"}`}>{m}</button>
              ))}
            </div>
            <label className="label mt-4" htmlFor="haven-check-note">A line about today (optional)</label>
            <input id="haven-check-note" className="input" maxLength={160} value={checkNote}
              placeholder="One honest line is plenty…" onChange={(e) => setCheckNote(e.target.value)} />
            <button className="btn-primary mt-3" onClick={() => {
              setState((s) => ({ ...s, moodLog: [{ date: today(), mood: checkMood, note: checkNote.trim(), companionId: active.id }, ...s.moodLog].slice(0, 365),
                companions: s.companions.map((c) => c.id === active.id ? { ...c, interactions: c.interactions + 1 } : c) }));
              setCheckNote("");
              setMsg(`${active.name} heard you: ${checkMood}. ${/Low|Rough/.test(checkMood) ? "Be gentle with yourself today — small and kind beats big and forced." : "Logged in your mood journal below."}`);
            }}>Check in with {active.name}</button>
            <h3 className="mt-5 text-sm font-semibold text-white">Mood log</h3>
            {state.moodLog.length === 0 ? <p className="mt-1 text-sm text-slate-400">Your check-ins will appear here.</p> : (
              <ul className="mt-2 space-y-1.5 text-sm">
                {state.moodLog.slice(0, 14).map((m, i) => (
                  <li key={i} className="flex flex-wrap gap-x-3 rounded-lg bg-white/5 px-3 py-1.5">
                    <span className="text-slate-400">{m.date}</span><span>{m.mood}</span>
                    {m.note && <span className="text-slate-300">— {m.note}</span>}
                    <span className="text-xs text-slate-500">with {state.companions.find((c) => c.id === m.companionId)?.name || "a companion"}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Today's Haven quests" sub="Small kind and creative quests. Each one earns a star for your companion and grows your bond. New quests tomorrow.">
            <ul className="space-y-3">
              {dailyQuests.map((quest) => {
                const done = state.questDay === today() && state.questsDone.includes(quest);
                return (
                  <li key={quest} className={`flex items-start gap-3 rounded-2xl border p-3 ${done ? "border-amber-400/50 bg-amber-500/10" : "border-white/10 bg-white/5"}`}>
                    <input type="checkbox" checked={done} disabled={done} aria-label={`Complete quest: ${quest}`}
                      className="mt-1 h-5 w-5 shrink-0 accent-amber-400"
                      onChange={() => {
                        setState((s) => ({ ...s, questDay: today(), questsDone: [...s.questsDone, quest],
                          companions: s.companions.map((c) => c.id === active.id ? { ...c, stars: c.stars + 1 } : c) }));
                        setMsg(`Quest complete ⭐ ${active.name} earned a star. Kindness looks good on you.`);
                      }} />
                    <span className={`text-sm ${done ? "text-slate-400 line-through" : "text-slate-100"}`}>{quest}</span>
                    {done && <span className="badge badge-amber ml-auto">⭐ done</span>}
                  </li>
                );
              })}
            </ul>
            {(() => { const bond = bondLevel(active.interactions + active.stars * 3); return (
              <p className="mt-4 text-sm text-slate-300">Bond with {active.name}: <strong className="text-white">level {bond.level} — {bond.title}</strong> · ⭐ {active.stars} stars · {active.interactions} chats &amp; check-ins.
              {bond.next ? ` ${bond.next - (active.interactions + active.stars * 3)} points to level ${bond.level + 1}.` : " Top of the Haven."}</p>
            ); })()}
            <button className="btn-ghost btn-sm mt-3" onClick={() => setTab("chat")}>Tell {active.name} how a quest went</button>
          </Card>
        </div>
      )}

      {tab === "scene" && active && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Avatar scene maker" sub="Generating a scene card costs 1 credit (owner free). The preview is free to play with; download unlocks after generation.">
            <div className="relative overflow-hidden rounded-3xl border border-white/15"
              style={{ background: `linear-gradient(180deg, ${(BACKDROPS.find((b) => b.id === backdrop) || BACKDROPS[0]).from}, ${(BACKDROPS.find((b) => b.id === backdrop) || BACKDROPS[0]).mid} 55%, ${(BACKDROPS.find((b) => b.id === backdrop) || BACKDROPS[0]).to})` }}>
              <div className={`mx-auto h-72 w-60 pt-4 ${animateScene ? "motion-safe:animate-bounce" : ""}`} style={{ animationDuration: "2.4s" }}>
                <div className={animateScene ? "motion-safe:animate-pulse" : ""} style={{ animationDuration: "1.6s" }}>
                  <AvatarSvg c={active} label={`${active.name} scene preview: ${pose}`} />
                </div>
              </div>
              <p className="px-4 text-center text-xl font-bold text-white">{active.name}</p>
              <p className="px-4 text-center text-sm text-amber-200">{pose}</p>
              <p className="px-4 pb-5 pt-1 text-center text-sm italic text-slate-100">{caption}</p>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="haven-backdrop">Scene backdrop</label>
                <select id="haven-backdrop" className="input" value={backdrop} onChange={(e) => setBackdrop(e.target.value)}>
                  {BACKDROPS.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="haven-pose">Pose caption</label>
                <select id="haven-pose" className="input" value={pose} onChange={(e) => setPose(e.target.value)}>
                  {POSES.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>
            <label className="label mt-3" htmlFor="haven-caption">Caption</label>
            <input id="haven-caption" className="input" maxLength={90} value={caption} onChange={(e) => setCaption(e.target.value)} />
            <label className="mt-3 flex items-center gap-2 text-sm text-slate-300">
              <input type="checkbox" checked={animateScene} onChange={(e) => setAnimateScene(e.target.checked)} className="h-4 w-4 accent-fuchsia-500" />
              Animated clip preview (CSS animation in your browser — respects reduced-motion settings)
            </label>
            <p className="mt-1 text-xs text-slate-500">Honest label: this is a stylized animated SVG scene, not photoreal video and not lip-sync. For avatar video tools, see the directory launchers below.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="btn-primary" disabled={busy || sceneReadyFor === sceneKey} onClick={generateScene}>
                {sceneReadyFor === sceneKey ? "✓ Scene card generated" : "🎬 Generate scene card (1 credit · owner free)"}
              </button>
              <button className="btn-ghost" disabled={sceneReadyFor !== sceneKey}
                onClick={() => download(`${active.name}-haven-scene.svg`, sceneSvg(active, backdrop, pose, caption), "image/svg+xml")}>
                Download scene SVG
              </button>
            </div>
            {sceneReadyFor !== sceneKey && sceneReadyFor !== "" &&
              <p className="mt-2 text-xs text-slate-400">You changed the scene — generate again to unlock the new card (1 credit). Your previous download is yours to keep.</p>}
          </Card>

          <Card title="Send to the studios" sub="Take your companion into every Magic of AI Multiverse studio. Links carry a persona seed; if a studio does not auto-fill yet, copy the brief and paste it there.">
            <div className="grid gap-2 sm:grid-cols-2">
              {([["/music", "🎵 Music — a theme song"], ["/videos", "🎬 Videos — a scene"],
                ["/audiobooks", "🎧 Audiobooks — narrate together"], ["/images", "🖼️ Images — portrait art"],
                ["/stories", "📖 Stories — an adventure"], ["/games", "🎮 Games — a playable world"],
                ["/create", "✨ Create — anything"]] as const).map(([href, label]) => (
                <Link key={href} className="btn-ghost justify-start"
                  href={`${href}?companion=${encodeURIComponent(active.name)}&seed=${encodeURIComponent(personaBrief(active).slice(0, 400))}`}>
                  {label}
                </Link>
              ))}
              <Link className="btn-ghost justify-start" href="/tools?q=avatar">🧰 Avatar tools directory</Link>
            </div>
            <button className="btn-primary mt-4" onClick={copyBrief}>📋 Copy persona brief for {active.name}</button>
            <pre className="mt-3 max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl bg-black/30 p-3 text-xs text-slate-300">{personaBrief(active)}</pre>
            <p className="mt-3 text-xs text-slate-500">Studios apply their own normal credit costs. The brief describes an original fictional adult character — keep creations kind, age-appropriate and non-romantic, with no real-person likeness.</p>
          </Card>
        </div>
      )}

      <p className="text-xs text-slate-500">
        Heartlight Haven companions are original fictional adult characters for friendship, mentorship, coaching, creative partnership and story guiding —
        never romantic partners, never minors, never real people. Creating a companion or generating a scene card costs 1 credit (owner free, nothing charged on failure);
        local chat, memory, check-ins, quests and editing are free, and the optional avatar assistant AI lane uses its own chat cost.
        Everything is stored on this device unless you export it. {active ? <>Currently with <strong className="text-slate-300">{active.name}</strong>.</> : "Create your first companion above to begin."}
      </p>
    </div>
  );
}
