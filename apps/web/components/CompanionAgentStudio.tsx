"use client";
/* Companion Agent Studio (v45): fully customize your companion agent —
 * or swap it for any agent, robot or character you create. Original
 * Magic of AI Multiverse categories and presets only; Horror is
 * family-safe spooky (no gore). Look editing reuses the LivingAvatar
 * lookOverride preview, so the companion breathes, blinks, lip-syncs
 * and moves with a human-like gait while you design it.
 * Agents save on this device only (magic-agents-v45) and the active
 * companion is stored as a full snapshot (magic-companion-active-v45),
 * labelled device-saved — nothing is charged in this studio. Creating
 * a companion agent in the account forges costs 10 credits, shown
 * before you create and charged only on success; owner James is
 * always 0 and unlimited. Existing tier caps apply to account agents:
 * Starter 3 · Creator 20 · Pro 50 · Studio 200 · Universe 500 ·
 * Multiverse 1,000 · James unlimited. */
import { useEffect, useId, useState } from "react";
import Card from "@/components/Card";
import { useIsOwner } from "@/lib/useIsOwner";
import LivingAvatar, {
  ACCESSORIES, AVATAR_FORMS, EMBLEMS, EXPRESSIONS, HAIR_STYLES, OUTFIT_STYLES,
  PATTERNS, DEFAULT_LIVING_AVATAR_LOOK, normalizeLivingAvatarLook,
  type LivingAvatarLook,
} from "@/components/LivingAvatar";

export const AGENTS_STORAGE_KEY = "magic-agents-v45";
export const ACTIVE_COMPANION_STORAGE_KEY = "magic-companion-active-v45";

const BRAINS = [
  { id: "friendly", label: "💛 Friendly Brain", blurb: "Warm chat, encouragement and everyday help." },
  { id: "builder", label: "🛠️ Builder Brain", blurb: "Plans, makes and fixes — apps, worlds and projects." },
  { id: "explorer", label: "🧭 Explorer Brain", blurb: "Curious guide for planets, quests and discoveries." },
  { id: "guardian", label: "🛡️ Guardian Brain", blurb: "Watchful protector: safety, reminders and calm backup." },
  { id: "teacher", label: "📚 Teacher Brain", blurb: "Patient lessons, quizzes and step-by-step learning." },
] as const;
type BrainId = (typeof BRAINS)[number]["id"];

const PERSONALITIES = [
  "Brave & Kind", "Mischievous", "Wise Mentor", "Shy Dreamer", "Bold Explorer",
  "Gentle Healer", "Witty Inventor", "Calm Guardian", "Silly Giggler",
  "Spooky-Sweet", "Regal & Proud", "Curious Scientist",
] as const;
const VOICES = [
  "Warm Hero", "Bright Sprite", "Deep Guardian", "Soft Dreamer", "Zippy Scout",
  "Regal Royal", "Gravelly Mentor", "Melodic Singer", "Friendly Robot Beeps",
  "Whispery Moonlight", "Booming Storyteller", "Bubbly Giggler",
] as const;
const SKILLS = [
  "Quest Guide", "World Builder", "Storyteller", "Homework Helper", "Music Maker",
  "Artist", "Coder Buddy", "Map Scout", "Treasure Hunter", "Healer",
  "Shield Guard", "Joke Teller", "Language Coach", "Chef Helper", "Star Navigator",
  "Puzzle Solver", "Dance Partner", "Dream Keeper",
] as const;

export interface CompanionAgent {
  id: string;
  name: string;
  category: string;
  look: LivingAvatarLook;
  personality: string;
  voice: string;
  brain: BrainId;
  skills: string[];
}

interface Preset {
  name: string;
  look: LivingAvatarLook;
  personality: (typeof PERSONALITIES)[number];
  voice: (typeof VOICES)[number];
  brain: BrainId;
  skills: string[];
  intensity?: "Mild" | "Scary";
}
interface Category { id: string; label: string; blurb: string; presets: Preset[] }

const L = (patch: Partial<LivingAvatarLook>): LivingAvatarLook =>
  ({ ...DEFAULT_LIVING_AVATAR_LOOK, ...patch });

const CATEGORIES: Category[] = [
  { id: "fantasy", label: "Fantasy", blurb: "Enchanted companions and spellbound friends.", presets: [
    { name: "Thistledawn Sprite", personality: "Brave & Kind", voice: "Bright Sprite", brain: "explorer",
      skills: ["Quest Guide", "Map Scout", "Healer"],
      look: L({ form: "fairy", skin: "#f2c9a0", hairStyle: "long", hairColor: "#16a34a", outfit: "fantasy", outfitColor: "#065f46", pattern: "runes", accessory: "wings", aura: "#84cc16", emblem: "leaf", expression: "happy" }) },
    { name: "Embervale Familiar", personality: "Wise Mentor", voice: "Gravelly Mentor", brain: "teacher",
      skills: ["Storyteller", "Puzzle Solver", "Dream Keeper"],
      look: L({ form: "dragonkin", skin: "#fda4af", hairStyle: "spiky", hairColor: "#dc2626", outfit: "robes", outfitColor: "#7f1d1d", pattern: "flames", accessory: "wings", aura: "#f59e0b", emblem: "gem", expression: "proud" }) },
  ]},
  { id: "sci-fi", label: "Sci-Fi", blurb: "Starship sidekicks and orbit-smart helpers.", presets: [
    { name: "Orbit-Nine Bot", personality: "Curious Scientist", voice: "Friendly Robot Beeps", brain: "builder",
      skills: ["Coder Buddy", "Star Navigator", "World Builder"],
      look: L({ form: "robot", skin: "#cbd5e1", hairStyle: "bald", hairColor: "#f8fafc", outfit: "sci-fi", outfitColor: "#111827", pattern: "dots", accessory: "none", aura: "#f59e0b", emblem: "gem", expression: "happy" }) },
    { name: "Nebula Navigator", personality: "Bold Explorer", voice: "Zippy Scout", brain: "explorer",
      skills: ["Star Navigator", "Map Scout", "Treasure Hunter"],
      look: L({ form: "alien", skin: "#bbf7d0", hairStyle: "bald", hairColor: "#e0f2fe", outfit: "sci-fi", outfitColor: "#4c1d95", pattern: "stars", accessory: "cape", aura: "#a855f7", emblem: "spiral", expression: "thinking" }) },
  ]},
  { id: "horror", label: "Horror (family-safe)", blurb: "Spooky-sweet only — no gore, ever. Intensity labelled Mild or Scary.", presets: [
    { name: "Pumpkin Hollow Pal", personality: "Spooky-Sweet", voice: "Whispery Moonlight", brain: "friendly",
      skills: ["Storyteller", "Joke Teller", "Dream Keeper"], intensity: "Mild",
      look: L({ form: "human", skin: "#ffe0bd", hairStyle: "curly", hairColor: "#f59e0b", outfit: "casual", outfitColor: "#7f1d1d", pattern: "dots", accessory: "none", aura: "#f59e0b", emblem: "moon", expression: "wink" }) },
    { name: "Lantern Wraith Friend", personality: "Calm Guardian", voice: "Deep Guardian", brain: "guardian",
      skills: ["Shield Guard", "Quest Guide", "Dream Keeper"], intensity: "Scary",
      look: L({ form: "elemental", skin: "#cbd5e1", hairStyle: "bald", hairColor: "#f8fafc", outfit: "robes", outfitColor: "#111827", pattern: "waves", accessory: "cape", aura: "#38bdf8", emblem: "spiral", expression: "cool" }) },
  ]},
  { id: "funny", label: "Funny", blurb: "Giggly goofballs who keep every quest light.", presets: [
    { name: "Bumblesnort Buddy", personality: "Silly Giggler", voice: "Bubbly Giggler", brain: "friendly",
      skills: ["Joke Teller", "Dance Partner", "Chef Helper"],
      look: L({ form: "beast", skin: "#fda4af", hairStyle: "buns", hairColor: "#ec4899", outfit: "casual", outfitColor: "#f59e0b", pattern: "dots", accessory: "tail", aura: "#f43f5e", emblem: "heart", expression: "laugh" }) },
    { name: "Professor Picklehat", personality: "Witty Inventor", voice: "Booming Storyteller", brain: "teacher",
      skills: ["Homework Helper", "Puzzle Solver", "Joke Teller"],
      look: L({ form: "human", skin: "#f2c9a0", hairStyle: "curly", hairColor: "#16a34a", outfit: "formal", outfitColor: "#065f46", pattern: "stripes", accessory: "none", aura: "#84cc16", emblem: "leaf", expression: "surprised" }) },
  ]},
  { id: "crazy", label: "Crazy", blurb: "Wild colors and wonderfully upside-down energy.", presets: [
    { name: "Zigzag Zoodle", personality: "Mischievous", voice: "Zippy Scout", brain: "explorer",
      skills: ["Treasure Hunter", "Dance Partner", "Artist"],
      look: L({ form: "human", skin: "#bbf7d0", hairStyle: "mohawk", hairColor: "#ec4899", outfit: "neon", outfitColor: "#7c3aed", pattern: "stripes", accessory: "horns", aura: "#22d3ee", emblem: "bolt", expression: "excited" }) },
    { name: "Rainbow Ruckus", personality: "Silly Giggler", voice: "Melodic Singer", brain: "friendly",
      skills: ["Music Maker", "Artist", "Dance Partner"],
      look: L({ form: "fairy", skin: "#fda4af", hairStyle: "curly", hairColor: "#f59e0b", outfit: "casual", outfitColor: "#2563eb", pattern: "dots", accessory: "wings", aura: "#f43f5e", emblem: "spiral", expression: "laugh" }) },
  ]},
  { id: "epic", label: "Epic", blurb: "Legend-sized companions with glowing auras.", presets: [
    { name: "Dawnbreaker Champion", personality: "Brave & Kind", voice: "Warm Hero", brain: "guardian",
      skills: ["Shield Guard", "Quest Guide", "Healer"],
      look: L({ form: "human", skin: "#d99e6a", hairStyle: "long", hairColor: "#f59e0b", outfit: "armor", outfitColor: "#b45309", pattern: "flames", accessory: "cape", aura: "#fbbf24", emblem: "star", expression: "proud" }) },
    { name: "Starforge Sentinel", personality: "Regal & Proud", voice: "Regal Royal", brain: "builder",
      skills: ["World Builder", "Shield Guard", "Star Navigator"],
      look: L({ form: "elf", skin: "#f2c9a0", hairStyle: "spiky", hairColor: "#e0f2fe", outfit: "armor", outfitColor: "#312e81", pattern: "stars", accessory: "cape", aura: "#a855f7", emblem: "star", expression: "proud" }) },
  ]},
  { id: "robot", label: "Robot", blurb: "Friendly bots with big hearts and bigger toolkits.", presets: [
    { name: "Boltberry Helper", personality: "Gentle Healer", voice: "Friendly Robot Beeps", brain: "friendly",
      skills: ["Healer", "Homework Helper", "Chef Helper"],
      look: L({ form: "robot", skin: "#cbd5e1", hairStyle: "bald", hairColor: "#f8fafc", outfit: "casual", outfitColor: "#0369a1", pattern: "dots", accessory: "none", aura: "#22d3ee", emblem: "heart", expression: "happy" }) },
    { name: "Circuit Sage", personality: "Wise Mentor", voice: "Soft Dreamer", brain: "teacher",
      skills: ["Coder Buddy", "Language Coach", "Puzzle Solver"],
      look: L({ form: "robot", skin: "#bae6fd", hairStyle: "bald", hairColor: "#e0f2fe", outfit: "robes", outfitColor: "#312e81", pattern: "runes", accessory: "cape", aura: "#a855f7", emblem: "spiral", expression: "thinking" }) },
  ]},
  { id: "dragon", label: "Dragon", blurb: "Dragonkin dreamers of ember, frost and forest.", presets: [
    { name: "Emberwing Hatchling", personality: "Bold Explorer", voice: "Bright Sprite", brain: "explorer",
      skills: ["Treasure Hunter", "Map Scout", "Quest Guide"],
      look: L({ form: "dragonkin", skin: "#fda4af", hairStyle: "spiky", hairColor: "#dc2626", outfit: "fantasy", outfitColor: "#7f1d1d", pattern: "flames", accessory: "wings", aura: "#f59e0b", emblem: "gem", expression: "excited" }) },
    { name: "Frostscale Dreamer", personality: "Shy Dreamer", voice: "Whispery Moonlight", brain: "friendly",
      skills: ["Dream Keeper", "Storyteller", "Healer"],
      look: L({ form: "dragonkin", skin: "#bae6fd", hairStyle: "long", hairColor: "#e0f2fe", outfit: "robes", outfitColor: "#0369a1", pattern: "waves", accessory: "wings", aura: "#38bdf8", emblem: "moon", expression: "calm" }) },
  ]},
  { id: "superhero", label: "Superhero", blurb: "Original Magic heroes — capes, emblems, kind hearts.", presets: [
    { name: "Cometheart Guardian", personality: "Brave & Kind", voice: "Warm Hero", brain: "guardian",
      skills: ["Shield Guard", "Healer", "Quest Guide"],
      look: L({ form: "human", skin: "#a96b3f", hairStyle: "spiky", hairColor: "#1f2937", outfit: "fantasy", outfitColor: "#2563eb", pattern: "stars", accessory: "cape", aura: "#22d3ee", emblem: "heart", expression: "proud" }) },
    { name: "Moonbeam Rescuer", personality: "Calm Guardian", voice: "Soft Dreamer", brain: "guardian",
      skills: ["Shield Guard", "Map Scout", "Dream Keeper"],
      look: L({ form: "elf", skin: "#f2c9a0", hairStyle: "long", hairColor: "#7c3aed", outfit: "sci-fi", outfitColor: "#4c1d95", pattern: "stars", accessory: "cape", aura: "#e879f9", emblem: "moon", expression: "calm" }) },
  ]},
  { id: "cute", label: "Cute", blurb: "Pastels, buns and heart-melting sweetness.", presets: [
    { name: "Puddingpuff Pal", personality: "Gentle Healer", voice: "Bubbly Giggler", brain: "friendly",
      skills: ["Healer", "Music Maker", "Chef Helper"],
      look: L({ form: "fairy", skin: "#ffe0bd", hairStyle: "buns", hairColor: "#ec4899", outfit: "casual", outfitColor: "#fda4af", pattern: "dots", accessory: "wings", aura: "#f43f5e", emblem: "heart", expression: "love" }) },
    { name: "Berrybutton Buddy", personality: "Silly Giggler", voice: "Bright Sprite", brain: "friendly",
      skills: ["Joke Teller", "Dance Partner", "Treasure Hunter"],
      look: L({ form: "beast", skin: "#fda4af", hairStyle: "curly", hairColor: "#dc2626", outfit: "casual", outfitColor: "#9d174d", pattern: "dots", accessory: "tail", aura: "#f59e0b", emblem: "heart", expression: "excited" }) },
  ]},
  { id: "royal", label: "Royal", blurb: "Regents and heralds who travel in style.", presets: [
    { name: "Velvet Crown Regent", personality: "Regal & Proud", voice: "Regal Royal", brain: "builder",
      skills: ["World Builder", "Storyteller", "Language Coach"],
      look: L({ form: "human", skin: "#a96b3f", hairStyle: "long", hairColor: "#1f2937", outfit: "royal", outfitColor: "#7f1d1d", pattern: "diamonds", accessory: "cape", aura: "#fbbf24", emblem: "crown", expression: "proud" }) },
    { name: "Golden Garden Monarch", personality: "Gentle Healer", voice: "Melodic Singer", brain: "teacher",
      skills: ["Healer", "Homework Helper", "Artist"],
      look: L({ form: "fairy", skin: "#ffe0bd", hairStyle: "curly", hairColor: "#f59e0b", outfit: "royal", outfitColor: "#065f46", pattern: "dots", accessory: "wings", aura: "#fbbf24", emblem: "leaf", expression: "happy" }) },
  ]},
  { id: "elemental", label: "Elemental", blurb: "Living flame, tide and storm at your side.", presets: [
    { name: "Emberheart Phoenixkin", personality: "Bold Explorer", voice: "Booming Storyteller", brain: "explorer",
      skills: ["Quest Guide", "Treasure Hunter", "Shield Guard"],
      look: L({ form: "elemental", skin: "#fda4af", hairStyle: "spiky", hairColor: "#dc2626", outfit: "fantasy", outfitColor: "#7f1d1d", pattern: "flames", accessory: "wings", aura: "#f59e0b", emblem: "gem", expression: "excited" }) },
    { name: "Tidecaller Spirit", personality: "Calm Guardian", voice: "Soft Dreamer", brain: "teacher",
      skills: ["Storyteller", "Language Coach", "Dream Keeper"],
      look: L({ form: "elemental", skin: "#bae6fd", hairStyle: "long", hairColor: "#2563eb", outfit: "robes", outfitColor: "#0369a1", pattern: "waves", accessory: "none", aura: "#38bdf8", emblem: "spiral", expression: "calm" }) },
  ]},
];

const pretty = (v: string) => v.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const SELECT = "min-h-[48px] w-full rounded-xl bg-black/40 px-3 text-sm text-slate-100 outline-none ring-1 ring-white/15 focus:ring-violet-400";

function normalizeAgent(raw: unknown): CompanionAgent | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.name !== "string" || !r.name.trim()) return null;
  const brain = BRAINS.some((b) => b.id === r.brain) ? (r.brain as BrainId) : "friendly";
  return {
    id: typeof r.id === "string" && r.id ? r.id : `${Date.now()}-${r.name}`,
    name: r.name,
    category: typeof r.category === "string" ? r.category : "fantasy",
    look: normalizeLivingAvatarLook(r.look),
    personality: typeof r.personality === "string" ? r.personality : PERSONALITIES[0],
    voice: typeof r.voice === "string" ? r.voice : VOICES[0],
    brain,
    skills: Array.isArray(r.skills)
      ? r.skills.filter((s): s is string => typeof s === "string" && (SKILLS as readonly string[]).includes(s))
      : [],
  };
}

function SelectField<T extends string>({
  id, label, value, options, onChange,
}: { id: string; label: string; value: T; options: readonly T[]; onChange: (v: T) => void }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-slate-300">{label}</label>
      <select id={id} className={SELECT} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => <option key={o} value={o}>{pretty(o)}</option>)}
      </select>
    </div>
  );
}

function ColorField({
  id, label, value, onChange,
}: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-slate-300">{label}</label>
      <input id={id} type="color" aria-label={`${label} — pick any color`} value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-[48px] w-full cursor-pointer rounded-xl bg-black/40 p-1 ring-1 ring-white/15" />
    </div>
  );
}

const DEFAULT_DRAFT: CompanionAgent = {
  id: "", name: "Nova Companion", category: "fantasy",
  look: { ...DEFAULT_LIVING_AVATAR_LOOK },
  personality: PERSONALITIES[0], voice: VOICES[0], brain: "friendly",
  skills: ["Quest Guide", "Storyteller"],
};

export default function CompanionAgentStudio() {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const isOwner = useIsOwner();
  const [draft, setDraft] = useState<CompanionAgent>(DEFAULT_DRAFT);
  const [agents, setAgents] = useState<CompanionAgent[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState(CATEGORIES[0].id);
  const [talking, setTalking] = useState(false);
  const [moving, setMoving] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    try {
      const raw: unknown = JSON.parse(localStorage.getItem(AGENTS_STORAGE_KEY) || "[]");
      if (Array.isArray(raw)) {
        setAgents(raw.flatMap((e) => {
          const a = normalizeAgent(e);
          return a ? [a] : [];
        }));
      }
      const active = normalizeAgent(
        JSON.parse(localStorage.getItem(ACTIVE_COMPANION_STORAGE_KEY) || "null"));
      if (active) {
        setActiveId(active.id);
        setDraft(active);
        setCategoryId(CATEGORIES.some((c) => c.id === active.category) ? active.category : CATEGORIES[0].id);
      }
    } catch { /* device storage unavailable — studio still works */ }
  }, []);

  const persistAgents = (next: CompanionAgent[]) => {
    setAgents(next);
    try { localStorage.setItem(AGENTS_STORAGE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  };
  const setActive = (agent: CompanionAgent) => {
    setActiveId(agent.id);
    try { localStorage.setItem(ACTIVE_COMPANION_STORAGE_KEY, JSON.stringify(agent)); } catch { /* ignore */ }
  };

  const set = (patch: Partial<CompanionAgent>) => setDraft((d) => ({ ...d, ...patch }));
  const setLook = (patch: Partial<LivingAvatarLook>) =>
    setDraft((d) => ({ ...d, look: { ...d.look, ...patch } }));
  const toggleSkill = (skill: string) =>
    set({ skills: draft.skills.includes(skill)
      ? draft.skills.filter((s) => s !== skill)
      : [...draft.skills, skill] });

  const activeCategory = CATEGORIES.find((c) => c.id === categoryId) ?? CATEGORIES[0];
  const editing = draft.id !== "" && agents.some((a) => a.id === draft.id);

  const applyPreset = (preset: Preset) => {
    setDraft((d) => ({
      ...d, id: "", name: preset.name, category: activeCategory.id,
      look: { ...preset.look }, personality: preset.personality,
      voice: preset.voice, brain: preset.brain, skills: [...preset.skills],
    }));
    setMsg(`✨ ${preset.name} (${activeCategory.label}) loaded — customize every part below, then save and swap it in as your companion.`);
  };

  const saveAgent = (swapIn: boolean) => {
    const name = draft.name.trim() || "Nova Companion";
    const agent: CompanionAgent = {
      ...draft, name,
      id: editing ? draft.id : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    };
    persistAgents(editing
      ? agents.map((a) => (a.id === agent.id ? agent : a))
      : [...agents, agent]);
    setDraft(agent);
    if (swapIn || activeId === agent.id) setActive(agent);
    setMsg(swapIn
      ? `🔁 ${name} saved on this device and swapped in as your active companion agent.`
      : `💾 ${name} saved on this device (${AGENTS_STORAGE_KEY}). Tap “Swap in” anytime to make it your companion.`);
  };

  const loadAgent = (agent: CompanionAgent) => {
    setDraft({ ...agent, look: { ...agent.look }, skills: [...agent.skills] });
    setCategoryId(CATEGORIES.some((c) => c.id === agent.category) ? agent.category : CATEGORIES[0].id);
    setMsg(`✏️ Editing ${agent.name} — change anything, then Save to update it${activeId === agent.id ? " (it stays your active companion)" : ""}.`);
  };

  const deleteAgent = (agent: CompanionAgent) => {
    persistAgents(agents.filter((a) => a.id !== agent.id));
    if (activeId === agent.id) {
      setActiveId(null);
      try { localStorage.removeItem(ACTIVE_COMPANION_STORAGE_KEY); } catch { /* ignore */ }
    }
    if (draft.id === agent.id) setDraft(DEFAULT_DRAFT);
    setMsg(`🗑️ Deleted ${agent.name} from this device.`);
  };

  const newAgent = () => {
    setDraft({ ...DEFAULT_DRAFT, look: { ...DEFAULT_LIVING_AVATAR_LOOK }, skills: [...DEFAULT_DRAFT.skills] });
    setMsg("🆕 Fresh companion draft — pick a category preset or build from scratch.");
  };

  return (
    <Card title="🤖 Companion Agent Studio — make, edit & swap your companion">
      <p className="text-sm text-slate-300">
        Fully customize your companion agent — or swap it for <b className="text-white">any agent,
        robot or character you create</b>. Pick a category and preset, then change the form, outfit,
        hairstyle, colors, accessory, aura, expression, name, personality, voice, brain and skills.
        Your companion has a <b className="text-white">living face: it breathes, blinks, lip-syncs
        while talking, and moves with a human-like stride</b> in the preview.
      </p>
      <p className="mt-2 rounded-2xl bg-white/5 px-3 py-2 text-xs leading-relaxed text-slate-300">
        💳 Creating a companion agent costs <b className="text-white">10 credits</b> — the cost is
        shown before you create and charged only on success; owner James is always{" "}
        <b className="text-white">0</b>. <b className="text-white">Nothing is charged in this
        studio:</b> agents here are <b className="text-white">device-saved only</b> (
        <code className="text-cyan-200">{AGENTS_STORAGE_KEY}</code>), and your active companion is
        stored on this device (<code className="text-cyan-200">{ACTIVE_COMPANION_STORAGE_KEY}</code>).
        Existing agent caps by plan: Starter 3 · Creator 20 · Pro 50 · Studio 200 · Universe 500 ·
        Multiverse 1,000 · James unlimited{isOwner ? " (that's you 👑)" : ""}.
        You have {agents.length} device-saved agent{agents.length === 1 ? "" : "s"}.
      </p>

      {/* categories + presets */}
      <section aria-label="Companion agent categories and presets" className="mt-4 rounded-3xl border border-white/10 bg-black/30 p-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter companion presets by category">
          {CATEGORIES.map((c) => (
            <button key={c.id} type="button" aria-pressed={categoryId === c.id}
              onClick={() => setCategoryId(c.id)}
              className={`min-h-[44px] rounded-full px-4 text-sm font-bold ${categoryId === c.id ? "bg-violet-500 text-white" : "bg-white/10 text-white hover:bg-white/20"}`}>
              {c.label}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-slate-300">
          <b className="text-white">{activeCategory.label}:</b> {activeCategory.blurb}
        </p>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {activeCategory.presets.map((preset) => (
            <button key={preset.name} type="button" onClick={() => applyPreset(preset)}
              aria-label={`Load companion preset ${preset.name} from ${activeCategory.label}${preset.intensity ? `, ${preset.intensity} intensity` : ""}`}
              className="flex min-h-[44px] items-center gap-3 rounded-3xl border border-white/10 bg-black/40 p-3 text-left transition hover:border-violet-400/60 hover:bg-white/5 focus:outline-none focus:ring-2 focus:ring-violet-400">
              <LivingAvatar size={72} lookOverride={preset.look} wristPhone={false}
                label={`${preset.name} companion preset preview`} />
              <span className="min-w-0">
                <span className="block text-sm font-bold text-white">{preset.name}</span>
                <span className="block text-[11px] text-slate-400">
                  {activeCategory.label}
                  {preset.intensity ? ` • ${preset.intensity} intensity` : ""}
                  {" • "}{pretty(preset.look.form)} • {preset.personality}
                </span>
                <span className="block text-[11px] font-semibold text-cyan-200">
                  Tap to load, then customize every part
                </span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(260px,360px)_1fr]">
        {/* living preview */}
        <div className="rounded-3xl border border-white/10 bg-black/40 p-3">
          <div className="flex justify-center">
            <LivingAvatar size={240} talking={talking} moving={moving}
              lookOverride={draft.look} wristPhone={false}
              label={`Companion preview: ${draft.name || "unnamed"}, ${pretty(draft.look.form)} in ${pretty(draft.look.outfit)}, ${draft.look.expression} expression`} />
          </div>
          <p className="text-center text-base font-black text-white">{draft.name || "Unnamed companion"}</p>
          <p className="text-center text-xs text-violet-300">
            {BRAINS.find((b) => b.id === draft.brain)?.label} · {draft.personality} · {draft.voice} voice
          </p>
          <p aria-live="polite" className="mt-2 min-h-[44px] rounded-2xl bg-black/40 px-3 py-2 text-center text-sm text-cyan-100">
            {talking
              ? `💬 “Hi, I'm ${draft.name || "your companion"} — I breathe, blink and move like a person!”`
              : "Captions: press Talk and your companion speaks here."}
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            <button type="button" aria-pressed={talking} onClick={() => setTalking((t) => !t)}
              className={`min-h-[48px] rounded-full px-4 text-sm font-bold text-white ${talking ? "bg-red-500" : "bg-cyan-600"}`}>
              {talking ? "⏹ Stop talking" : "🗣️ Talk"}
            </button>
            <button type="button" aria-pressed={moving} onClick={() => setMoving((m) => !m)}
              className={`min-h-[48px] rounded-full px-4 text-sm font-bold ${moving ? "bg-amber-400 text-black" : "bg-white/10 text-white hover:bg-white/20"}`}>
              🚶 {moving ? "Stop moving" : "Walk / move"}
            </button>
          </div>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => saveAgent(false)}
              className="btn-ghost min-h-[48px] px-4 text-sm font-bold">
              💾 {editing ? "Save changes" : "Save agent"}
            </button>
            <button type="button" onClick={() => saveAgent(true)}
              className="btn-primary min-h-[48px] px-4 text-sm font-bold">
              🔁 Save &amp; swap in as companion
            </button>
            <button type="button" onClick={newAgent}
              className="btn-ghost min-h-[48px] px-4 text-sm">🆕 New agent</button>
          </div>
          {msg && <p className="mt-2 text-center text-sm font-semibold text-amber-100" aria-live="polite">{msg}</p>}
        </div>

        {/* customization controls */}
        <div className="grid content-start gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor={`ca-name-${uid}`} className="mb-1 block text-xs font-semibold text-slate-300">
              Companion name (original names only)
            </label>
            <input id={`ca-name-${uid}`} type="text" value={draft.name} maxLength={48}
              onChange={(e) => set({ name: e.target.value })}
              className="min-h-[48px] w-full rounded-xl bg-black/40 px-3 text-sm text-slate-100 outline-none ring-1 ring-white/15 focus:ring-violet-400" />
          </div>
          <SelectField id={`ca-personality-${uid}`} label="Personality" value={draft.personality as (typeof PERSONALITIES)[number]}
            options={PERSONALITIES} onChange={(v) => set({ personality: v })} />
          <SelectField id={`ca-voice-${uid}`} label="Voice" value={draft.voice as (typeof VOICES)[number]}
            options={VOICES} onChange={(v) => set({ voice: v })} />
          <div>
            <label htmlFor={`ca-brain-${uid}`} className="mb-1 block text-xs font-semibold text-slate-300">Brain</label>
            <select id={`ca-brain-${uid}`} className={SELECT} value={draft.brain}
              onChange={(e) => set({ brain: e.target.value as BrainId })}>
              {BRAINS.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
            </select>
            <p className="mt-1 text-[11px] text-slate-400">
              {BRAINS.find((b) => b.id === draft.brain)?.blurb}
            </p>
          </div>
          <SelectField id={`ca-form-${uid}`} label="Form (agent / robot / character)" value={draft.look.form}
            options={AVATAR_FORMS} onChange={(v) => setLook({ form: v })} />
          <SelectField id={`ca-outfit-${uid}`} label="Outfit" value={draft.look.outfit}
            options={OUTFIT_STYLES} onChange={(v) => setLook({ outfit: v })} />
          <SelectField id={`ca-hair-${uid}`} label="Hairstyle" value={draft.look.hairStyle}
            options={HAIR_STYLES} onChange={(v) => setLook({ hairStyle: v })} />
          <SelectField id={`ca-accessory-${uid}`} label="Accessory" value={draft.look.accessory}
            options={ACCESSORIES} onChange={(v) => setLook({ accessory: v })} />
          <SelectField id={`ca-expression-${uid}`} label="Expression (living face)" value={draft.look.expression}
            options={EXPRESSIONS} onChange={(v) => setLook({ expression: v })} />
          <SelectField id={`ca-pattern-${uid}`} label="Outfit pattern" value={draft.look.pattern}
            options={PATTERNS} onChange={(v) => setLook({ pattern: v })} />
          <SelectField id={`ca-emblem-${uid}`} label="Chest emblem" value={draft.look.emblem}
            options={EMBLEMS} onChange={(v) => setLook({ emblem: v })} />
          <ColorField id={`ca-skin-${uid}`} label="Skin / form color" value={draft.look.skin}
            onChange={(v) => setLook({ skin: v })} />
          <ColorField id={`ca-haircolor-${uid}`} label="Hair color" value={draft.look.hairColor}
            onChange={(v) => setLook({ hairColor: v })} />
          <ColorField id={`ca-outfitcolor-${uid}`} label="Outfit color" value={draft.look.outfitColor}
            onChange={(v) => setLook({ outfitColor: v })} />
          <ColorField id={`ca-aura-${uid}`} label="Aura / glow color" value={draft.look.aura}
            onChange={(v) => setLook({ aura: v })} />
          <fieldset className="sm:col-span-2">
            <legend className="mb-1 text-xs font-semibold text-slate-300">
              Skills (tap to toggle — {draft.skills.length} chosen)
            </legend>
            <div className="flex flex-wrap gap-2">
              {SKILLS.map((skill) => {
                const on = draft.skills.includes(skill);
                return (
                  <button key={skill} type="button" aria-pressed={on}
                    aria-label={`Skill ${skill}${on ? ", chosen" : ""}`}
                    onClick={() => toggleSkill(skill)}
                    className={`min-h-[44px] rounded-full px-4 text-sm font-bold ${on ? "bg-violet-500 text-white" : "bg-white/10 text-white hover:bg-white/20"}`}>
                    {on ? "✓ " : ""}{skill}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>
      </div>

      {/* saved agents: load / edit / swap / delete */}
      <section aria-label="My saved companion agents" className="mt-4 rounded-3xl border border-white/10 bg-black/30 p-3">
        <h3 className="text-base font-bold text-white">🐾 My Agents — load, edit, swap or delete</h3>
        <p className="mt-1 text-xs leading-relaxed text-slate-300">
          Device-saved agents live in <code className="text-cyan-200">{AGENTS_STORAGE_KEY}</code> on
          this device. <b className="text-white">Swap in</b> makes any saved agent, robot or character
          your active companion instantly; the active one is marked ⭐.
        </p>
        {agents.length === 0 ? (
          <p className="mt-3 text-sm text-slate-400">
            No saved agents yet — load a preset above, make it yours, then tap “Save &amp; swap in as companion”.
          </p>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {agents.map((agent) => {
              const isActive = activeId === agent.id;
              return (
                <div key={agent.id}
                  className={`flex items-center gap-3 rounded-3xl border bg-black/40 p-3 ${isActive ? "border-amber-300/60" : "border-white/10"}`}>
                  <LivingAvatar size={64} lookOverride={agent.look} wristPhone={false}
                    label={`Saved agent ${agent.name} preview`} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-white">
                      {isActive ? "⭐ " : ""}{agent.name}
                      {isActive && <span className="ml-1 text-[11px] font-semibold text-amber-200">active companion</span>}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {pretty(agent.category)} • {pretty(agent.look.form)} •{" "}
                      {BRAINS.find((b) => b.id === agent.brain)?.label} • {agent.skills.length} skills
                    </p>
                    <div className="mt-1 flex flex-wrap gap-2">
                      <button type="button" disabled={isActive}
                        onClick={() => { setActive(agent); setMsg(`🔁 ${agent.name} is now your active companion agent.`); }}
                        aria-label={`Swap in ${agent.name} as your active companion`}
                        className="min-h-[44px] rounded-full bg-amber-400 px-4 text-sm font-bold text-black disabled:opacity-40">
                        🔁 Swap in
                      </button>
                      <button type="button" onClick={() => loadAgent(agent)}
                        aria-label={`Load and edit agent ${agent.name}`}
                        className="min-h-[44px] rounded-full bg-violet-500 px-4 text-sm font-bold text-white">
                        ✏️ Load / edit
                      </button>
                      <button type="button" onClick={() => deleteAgent(agent)}
                        aria-label={`Delete agent ${agent.name}`}
                        className="min-h-[44px] rounded-full bg-white/10 px-4 text-sm font-bold text-white hover:bg-white/20">
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </Card>
  );
}
