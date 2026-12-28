"use client";
/* LivingAvatarStudio (v45): dress-up studio for the living avatar.
 * Every look field is editable with a live breathing/blinking preview,
 * a talk test with lip-sync + expression cycling, walk/run gait and
 * emotes. Includes 24 Avatar Creator starter categories × 3 original
 * presets, Randomize + Mix Two Categories, and multiple named looks in
 * localStorage (magic-avatar-looks-v45) with load/delete. Saving the
 * worn look writes only the device look key (magic-avatar-look-v45);
 * existing avatar/companion sync is untouched.
 * The free core is generous; premium AI generation elsewhere costs
 * credits charged only on success, and owner James is always 0 —
 * nothing is charged in this studio. */
import { useEffect, useId, useRef, useState } from "react";
import Card from "@/components/Card";
import LivingAvatar, {
  ACCESSORIES, AVATAR_FORMS, EMBLEMS, EXPRESSIONS, HAIR_STYLES, OUTFIT_STYLES,
  PATTERNS, DEFAULT_LIVING_AVATAR_LOOK, loadLivingAvatarLook, normalizeLivingAvatarLook,
  saveLivingAvatarLook,
  type AccessoryStyle, type AvatarForm, type EmblemStyle, type Emote, type Expression,
  type HairStyle, type LivingAvatarLook, type OutfitStyle, type PatternStyle,
} from "@/components/LivingAvatar";

const SKIN_SWATCHES = ["#ffe0bd", "#f2c9a0", "#d99e6a", "#a96b3f", "#6f4525", "#bae6fd", "#bbf7d0", "#fda4af", "#c4b5fd", "#cbd5e1"];
const HAIR_SWATCHES = ["#1f2937", "#7c3aed", "#ec4899", "#f59e0b", "#dc2626", "#2563eb", "#16a34a", "#e0f2fe", "#f8fafc", "#78350f"];
const OUTFIT_SWATCHES = ["#312e81", "#7f1d1d", "#065f46", "#111827", "#0369a1", "#9d174d", "#b45309", "#4c1d95", "#0f766e", "#f8fafc"];
const AURA_SWATCHES = ["#a855f7", "#22d3ee", "#f59e0b", "#f43f5e", "#84cc16", "#38bdf8", "#fbbf24", "#e879f9", "#34d399", "#f8fafc"];
const TALK_LINES = [
  "Hi! I breathe, blink and look around.",
  "Watch my mouth move while I talk!",
  "Try Walk, then Run — see my stride?",
  "Wave, dance, bow, cheer — pick an emote!",
  "Make me look however you dream. ✨",
];
const TALK_EXPRESSIONS: Expression[] = ["happy", "excited", "wink", "love", "laugh", "proud"];
const EMOTES: { value: Emote; label: string }[] = [
  { value: "wave", label: "👋 Wave" },
  { value: "dance", label: "💃 Dance" },
  { value: "bow", label: "🙇 Bow" },
  { value: "cheer", label: "🎉 Cheer" },
  { value: "none", label: "🧍 Idle" },
];

/* ---- Avatar Creator starter categories (v45) ----
 * 24 categories × 3 original Magic starter presets. Every preset only
 * sets look fields that already exist on LivingAvatarLook, so after
 * tapping one, every part stays fully customizable with the controls
 * below. Horror presets are family-safe spooky (no gore) and carry a
 * Mild / Scary intensity label. All starter presets are free core;
 * premium AI generation elsewhere costs credits charged only on
 * success, and owner James is always 0. */
const SAVED_LOOKS_KEY = "magic-avatar-looks-v45";

interface StarterPreset {
  name: string;
  look: LivingAvatarLook;
  intensity?: "Mild" | "Scary";
}
interface StarterCategory {
  id: string;
  label: string;
  blurb: string;
  presets: StarterPreset[];
}
interface SavedLook {
  id: string;
  name: string;
  look: LivingAvatarLook;
}

const p = (
  name: string, form: AvatarForm, skin: string, hairStyle: HairStyle, hairColor: string,
  outfit: OutfitStyle, outfitColor: string, pattern: PatternStyle, accessory: AccessoryStyle,
  aura: string, emblem: EmblemStyle, expression: Expression, intensity?: "Mild" | "Scary",
): StarterPreset => ({
  name, intensity,
  look: { form, skin, hairStyle, hairColor, outfit, outfitColor, pattern, accessory, aura, emblem, expression },
});

const STARTER_CATEGORIES: StarterCategory[] = [
  { id: "fantasy", label: "Fantasy", blurb: "Enchanted wanderers and spellbinders.", presets: [
    p("Thistledawn Wanderer", "elf", "#f2c9a0", "long", "#16a34a", "fantasy", "#065f46", "runes", "cape", "#84cc16", "leaf", "happy"),
    p("Embervale Spellbinder", "human", "#d99e6a", "curly", "#dc2626", "robes", "#7f1d1d", "flames", "none", "#f59e0b", "gem", "proud"),
    p("Moonfen Ranger", "elf", "#bae6fd", "spiky", "#e0f2fe", "fantasy", "#312e81", "stars", "cape", "#38bdf8", "moon", "calm"),
  ]},
  { id: "sci-fi", label: "Sci-Fi", blurb: "Star pilots, chart-makers and orbit engineers.", presets: [
    p("Nova Drift Pilot", "human", "#a96b3f", "spiky", "#2563eb", "sci-fi", "#0369a1", "stripes", "none", "#22d3ee", "bolt", "cool"),
    p("Quasar Cartographer", "alien", "#bbf7d0", "bald", "#e0f2fe", "sci-fi", "#4c1d95", "stars", "cape", "#a855f7", "spiral", "thinking"),
    p("Orbit-Nine Engineer", "robot", "#cbd5e1", "bald", "#f8fafc", "sci-fi", "#111827", "dots", "none", "#f59e0b", "gem", "happy"),
  ]},
  { id: "horror", label: "Horror", blurb: "Family-safe spooky only — no gore, ever. Intensity labelled Mild or Scary.", presets: [
    p("Pumpkin Hollow Greeter", "human", "#ffe0bd", "curly", "#f59e0b", "casual", "#7f1d1d", "dots", "none", "#f59e0b", "moon", "wink", "Mild"),
    p("Velvet Crypt Keeper", "elf", "#cbd5e1", "long", "#1f2937", "robes", "#111827", "runes", "cape", "#a855f7", "moon", "calm", "Mild"),
    p("Lantern Wraith", "elemental", "#cbd5e1", "bald", "#f8fafc", "robes", "#111827", "waves", "cape", "#38bdf8", "spiral", "cool", "Scary"),
  ]},
  { id: "funny", label: "Funny Looking", blurb: "Silly, giggly and proudly goofy.", presets: [
    p("Bumblesnort Giggler", "beast", "#fda4af", "buns", "#ec4899", "casual", "#f59e0b", "dots", "tail", "#f43f5e", "heart", "laugh"),
    p("Professor Picklehat", "human", "#f2c9a0", "curly", "#16a34a", "formal", "#065f46", "stripes", "none", "#84cc16", "leaf", "surprised"),
    p("Wobbleboot Jester", "fairy", "#ffe0bd", "buns", "#7c3aed", "fantasy", "#9d174d", "diamonds", "wings", "#e879f9", "star", "excited"),
  ]},
  { id: "crazy", label: "Crazy Looking", blurb: "Wild colors and wonderfully upside-down style.", presets: [
    p("Zigzag Zoodle", "human", "#bbf7d0", "mohawk", "#ec4899", "neon", "#7c3aed", "stripes", "horns", "#22d3ee", "bolt", "excited"),
    p("Rainbow Ruckus", "fairy", "#fda4af", "curly", "#f59e0b", "casual", "#2563eb", "dots", "wings", "#f43f5e", "spiral", "laugh"),
    p("Topsy-Turvy Tornado", "elemental", "#bae6fd", "spiky", "#dc2626", "cyber", "#111827", "waves", "cape", "#e879f9", "spiral", "wink"),
  ]},
  { id: "epic", label: "Epic Looking", blurb: "Legend-sized heroes with glowing auras.", presets: [
    p("Dawnbreaker Champion", "human", "#d99e6a", "long", "#f59e0b", "armor", "#b45309", "flames", "cape", "#fbbf24", "star", "proud"),
    p("Starforge Champion", "elf", "#f2c9a0", "spiky", "#e0f2fe", "armor", "#312e81", "stars", "cape", "#a855f7", "star", "proud"),
    p("Tempest Crownbearer", "elemental", "#bae6fd", "mohawk", "#2563eb", "fantasy", "#0369a1", "waves", "horns", "#38bdf8", "bolt", "excited"),
  ]},
  { id: "superhero", label: "Superhero", blurb: "Original Magic heroes — capes, emblems and kind hearts.", presets: [
    p("Cometheart Guardian", "human", "#a96b3f", "spiky", "#1f2937", "fantasy", "#2563eb", "stars", "cape", "#22d3ee", "heart", "proud"),
    p("Sunshield Sentinel", "human", "#ffe0bd", "curly", "#78350f", "armor", "#dc2626", "none", "cape", "#fbbf24", "star", "happy"),
    p("Moonbeam Rescuer", "elf", "#f2c9a0", "long", "#7c3aed", "sci-fi", "#4c1d95", "stars", "cape", "#e879f9", "moon", "calm"),
  ]},
  { id: "storybook", label: "Storybook", blurb: "Cozy tale-tellers from a bedtime-story village.", presets: [
    p("Bramblebrook Baker", "human", "#f2c9a0", "buns", "#78350f", "casual", "#b45309", "dots", "none", "#f59e0b", "heart", "happy"),
    p("Willowwick Storyteller", "elf", "#d99e6a", "long", "#16a34a", "robes", "#065f46", "runes", "none", "#84cc16", "leaf", "calm"),
    p("Teacup Trail Guide", "fairy", "#ffe0bd", "curly", "#ec4899", "fantasy", "#9d174d", "stars", "wings", "#f43f5e", "star", "wink"),
  ]},
  { id: "cartoon", label: "Cartoon", blurb: "Bouncy, bright and big-expression fun.", presets: [
    p("Bounceberry Buddy", "human", "#ffe0bd", "spiky", "#dc2626", "casual", "#2563eb", "stripes", "none", "#f43f5e", "heart", "excited"),
    p("Doodlepop Pal", "fairy", "#bae6fd", "buns", "#f59e0b", "casual", "#ec4899", "dots", "wings", "#fbbf24", "star", "laugh"),
    p("Sprinkle Sprintster", "beast", "#fda4af", "mohawk", "#22d3ee", "neon", "#7c3aed", "diamonds", "tail", "#84cc16", "bolt", "wink"),
  ]},
  { id: "robot", label: "Robot/Cyborg", blurb: "Friendly bots and part-machine inventors.", presets: [
    p("Boltberry Helper", "robot", "#cbd5e1", "bald", "#f8fafc", "casual", "#0369a1", "dots", "none", "#22d3ee", "heart", "happy"),
    p("Circuit Sage", "robot", "#bae6fd", "bald", "#e0f2fe", "robes", "#312e81", "runes", "cape", "#a855f7", "spiral", "thinking"),
    p("Gearheart Guardian", "human", "#d99e6a", "spiky", "#2563eb", "cyber", "#111827", "stripes", "none", "#38bdf8", "gem", "cool"),
  ]},
  { id: "alien", label: "Alien", blurb: "Kind visitors from far-off star systems.", presets: [
    p("Zylora Star Visitor", "alien", "#bbf7d0", "bald", "#e0f2fe", "sci-fi", "#065f46", "stars", "none", "#84cc16", "spiral", "happy"),
    p("Nebula Noodle", "alien", "#c4b5fd", "curly", "#ec4899", "neon", "#4c1d95", "waves", "none", "#e879f9", "moon", "wink"),
    p("Craterlight Emissary", "alien", "#bae6fd", "bald", "#f8fafc", "formal", "#312e81", "diamonds", "cape", "#38bdf8", "gem", "calm"),
  ]},
  { id: "monster", label: "Monster", blurb: "Cuddly creatures — more giggles than growls.", presets: [
    p("Marshmallow Maw", "beast", "#fda4af", "curly", "#f8fafc", "casual", "#9d174d", "dots", "horns", "#f43f5e", "heart", "laugh"),
    p("Gigglefang Greeter", "dragonkin", "#bbf7d0", "spiky", "#16a34a", "fantasy", "#065f46", "stripes", "horns", "#84cc16", "leaf", "happy"),
    p("Snorehorn Snuggler", "beast", "#c4b5fd", "buns", "#7c3aed", "casual", "#312e81", "stars", "tail", "#a855f7", "moon", "sleepy"),
  ]},
  { id: "dragon", label: "Dragon", blurb: "Dragonkin dreamers of ember, frost and forest.", presets: [
    p("Emberwing Hatchling", "dragonkin", "#fda4af", "spiky", "#dc2626", "fantasy", "#7f1d1d", "flames", "wings", "#f59e0b", "gem", "excited"),
    p("Frostscale Dreamer", "dragonkin", "#bae6fd", "long", "#e0f2fe", "robes", "#0369a1", "waves", "wings", "#38bdf8", "moon", "calm"),
    p("Verdant Skywyrm", "dragonkin", "#bbf7d0", "mohawk", "#16a34a", "fantasy", "#065f46", "runes", "tail", "#84cc16", "leaf", "proud"),
  ]},
  { id: "wizard-knight", label: "Wizard/Knight", blurb: "Spellweavers, shield-bearers and battlemages.", presets: [
    p("Starcloak Spellweaver", "human", "#f2c9a0", "long", "#e0f2fe", "robes", "#312e81", "stars", "cape", "#a855f7", "star", "thinking"),
    p("Dawnshield Knight", "human", "#a96b3f", "spiky", "#1f2937", "armor", "#b45309", "none", "cape", "#fbbf24", "crown", "proud"),
    p("Runehelm Battlemage", "elf", "#d99e6a", "bald", "#78350f", "armor", "#4c1d95", "runes", "horns", "#e879f9", "gem", "cool"),
  ]},
  { id: "sky-pirate", label: "Sky-Pirate", blurb: "Cloud-sailing captains and map-finders.", presets: [
    p("Cloudhook Captain", "human", "#d99e6a", "long", "#dc2626", "fantasy", "#7f1d1d", "stripes", "cape", "#f59e0b", "star", "wink"),
    p("Zephyr Mapfinder", "elf", "#f2c9a0", "spiky", "#16a34a", "casual", "#065f46", "waves", "none", "#84cc16", "spiral", "happy"),
    p("Stormsail Lookout", "fairy", "#bae6fd", "mohawk", "#2563eb", "steampunk", "#0369a1", "diamonds", "wings", "#38bdf8", "bolt", "excited"),
  ]},
  { id: "royal", label: "Royal", blurb: "Regents, heralds and garden monarchs.", presets: [
    p("Velvet Crown Regent", "human", "#a96b3f", "long", "#1f2937", "royal", "#7f1d1d", "diamonds", "cape", "#fbbf24", "crown", "proud"),
    p("Sapphire Court Herald", "elf", "#f2c9a0", "buns", "#2563eb", "formal", "#312e81", "stars", "none", "#38bdf8", "gem", "calm"),
    p("Golden Garden Monarch", "fairy", "#ffe0bd", "curly", "#f59e0b", "royal", "#065f46", "dots", "wings", "#fbbf24", "leaf", "happy"),
  ]},
  { id: "steampunk", label: "Steampunk", blurb: "Brass, gears and steam-cloud airships.", presets: [
    p("Brasswhirl Inventor", "human", "#f2c9a0", "curly", "#78350f", "steampunk", "#b45309", "stripes", "none", "#f59e0b", "gem", "thinking"),
    p("Cogwhistle Engineer", "robot", "#d99e6a", "bald", "#f8fafc", "steampunk", "#78350f", "dots", "none", "#fbbf24", "bolt", "happy"),
    p("Steamcloud Airship Captain", "human", "#6f4525", "long", "#1f2937", "steampunk", "#7f1d1d", "diamonds", "cape", "#f59e0b", "crown", "proud"),
  ]},
  { id: "cyber-neon", label: "Cyber/Neon", blurb: "Glow-lit runners, DJs and coders.", presets: [
    p("Neon Alley Runner", "human", "#d99e6a", "mohawk", "#22d3ee", "cyber", "#111827", "stripes", "none", "#22d3ee", "bolt", "cool"),
    p("Pixel Pulse DJ", "human", "#f2c9a0", "buns", "#ec4899", "neon", "#4c1d95", "dots", "none", "#e879f9", "spiral", "excited"),
    p("Glitchgarden Coder", "elf", "#bbf7d0", "spiky", "#16a34a", "cyber", "#065f46", "runes", "none", "#84cc16", "leaf", "thinking"),
  ]},
  { id: "animal-beast", label: "Animal/Beast", blurb: "Wild-hearted scouts and moonlit prowlers.", presets: [
    p("Briarpaw Scout", "beast", "#d99e6a", "spiky", "#78350f", "fantasy", "#065f46", "stripes", "tail", "#84cc16", "leaf", "happy"),
    p("Sunmane Roamer", "beast", "#f2c9a0", "curly", "#f59e0b", "casual", "#b45309", "flames", "tail", "#fbbf24", "star", "proud"),
    p("Moonwhisker Prowler", "beast", "#cbd5e1", "long", "#1f2937", "fantasy", "#312e81", "stars", "tail", "#a855f7", "moon", "cool"),
  ]},
  { id: "elemental", label: "Elemental", blurb: "Living flame, tide and storm.", presets: [
    p("Emberheart Phoenixkin", "elemental", "#fda4af", "spiky", "#dc2626", "fantasy", "#7f1d1d", "flames", "wings", "#f59e0b", "gem", "excited"),
    p("Tidecaller Spirit", "elemental", "#bae6fd", "long", "#2563eb", "robes", "#0369a1", "waves", "none", "#38bdf8", "spiral", "calm"),
    p("Stormbloom Warden", "elemental", "#c4b5fd", "mohawk", "#7c3aed", "armor", "#312e81", "runes", "horns", "#e879f9", "bolt", "proud"),
  ]},
  { id: "ghost-spirit", label: "Ghost/Spirit", blurb: "Gentle moonmist wanderers and candlelight spirits.", presets: [
    p("Moonmist Wanderer", "elemental", "#cbd5e1", "long", "#e0f2fe", "robes", "#312e81", "waves", "cape", "#38bdf8", "moon", "calm"),
    p("Candlelight Spirit", "fairy", "#ffe0bd", "buns", "#f59e0b", "robes", "#f8fafc", "stars", "wings", "#fbbf24", "heart", "happy"),
    p("Echo Lantern Keeper", "elemental", "#bae6fd", "bald", "#f8fafc", "fantasy", "#4c1d95", "runes", "cape", "#a855f7", "spiral", "thinking"),
  ]},
  { id: "cute", label: "Cute", blurb: "Original chibi-feeling sweetness — buns, pastels and hearts.", presets: [
    p("Puddingpuff Pal", "fairy", "#ffe0bd", "buns", "#ec4899", "casual", "#fda4af", "dots", "wings", "#f43f5e", "heart", "love"),
    p("Marshmallow Moonbun", "human", "#f2c9a0", "buns", "#c4b5fd", "casual", "#f8fafc", "stars", "none", "#e879f9", "moon", "happy"),
    p("Berrybutton Buddy", "beast", "#fda4af", "curly", "#dc2626", "casual", "#9d174d", "dots", "tail", "#f59e0b", "heart", "excited"),
  ]},
  { id: "realistic-human", label: "Realistic Human", blurb: "Natural, everyday people — just like you.", presets: [
    p("Everyday Explorer", "human", "#d99e6a", "spiky", "#1f2937", "casual", "#0369a1", "none", "none", "#38bdf8", "star", "happy"),
    p("City Creative", "human", "#6f4525", "curly", "#1f2937", "formal", "#111827", "none", "none", "#a855f7", "gem", "cool"),
    p("Garden Neighbor", "human", "#f2c9a0", "long", "#78350f", "casual", "#065f46", "none", "none", "#84cc16", "leaf", "calm"),
  ]},
  { id: "mixed-blend", label: "Mixed/Blend", blurb: "Two worlds in one look — or tap Mix Two Categories below.", presets: [
    p("Dragonbot Dreamer", "robot", "#bbf7d0", "bald", "#f8fafc", "fantasy", "#065f46", "flames", "horns", "#84cc16", "gem", "excited"),
    p("Royal Star Pirate", "human", "#a96b3f", "long", "#7c3aed", "royal", "#312e81", "stars", "cape", "#fbbf24", "crown", "wink"),
    p("Neon Forest Sprite", "fairy", "#bbf7d0", "spiky", "#22d3ee", "cyber", "#065f46", "runes", "wings", "#84cc16", "leaf", "excited"),
  ]},
];
const STARTER_PRESET_COUNT = STARTER_CATEGORIES.reduce((n, c) => n + c.presets.length, 0);

const pretty = (v: string) => v.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const SELECT = "min-h-[48px] w-full rounded-xl bg-black/40 px-3 text-sm text-slate-100 outline-none ring-1 ring-white/15 focus:ring-violet-400";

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
  id, label, value, swatches, onChange,
}: { id: string; label: string; value: string; swatches: string[]; onChange: (v: string) => void }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-slate-300">{label}</label>
      <div className="flex flex-wrap items-center gap-1.5">
        {swatches.map((c) => (
          <button key={c} type="button" aria-label={`${label} ${c}`} aria-pressed={value === c}
            onClick={() => onChange(c)}
            className={`min-h-[44px] min-w-[44px] rounded-full ring-2 ${value === c ? "ring-white" : "ring-white/20"}`}
            style={{ backgroundColor: c }} />
        ))}
        <input id={id} type="color" aria-label={`${label} — pick any color`} value={value}
          onChange={(e) => onChange(e.target.value)}
          className="min-h-[44px] min-w-[56px] cursor-pointer rounded-xl bg-black/40 p-1 ring-1 ring-white/15" />
      </div>
    </div>
  );
}

export default function LivingAvatarStudio() {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [look, setLook] = useState<LivingAvatarLook>(DEFAULT_LIVING_AVATAR_LOOK);
  const [savedLook, setSavedLook] = useState<LivingAvatarLook | null>(null);
  const [talking, setTalking] = useState(false);
  const [talkStep, setTalkStep] = useState(0);
  const [pace, setPace] = useState<"idle" | "walk" | "run">("idle");
  const [emote, setEmote] = useState<Emote>("none");
  const [msg, setMsg] = useState("");
  const [categoryId, setCategoryId] = useState(STARTER_CATEGORIES[0].id);
  const [savedLooks, setSavedLooks] = useState<SavedLook[]>([]);
  const [lookName, setLookName] = useState("");
  const talkTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const stored = loadLivingAvatarLook();
    setLook(stored);
    setSavedLook(stored);
    try {
      const raw: unknown = JSON.parse(localStorage.getItem(SAVED_LOOKS_KEY) || "[]");
      if (Array.isArray(raw)) {
        setSavedLooks(raw.flatMap((entry) => {
          const e = entry as { id?: unknown; name?: unknown; look?: unknown };
          return typeof e?.name === "string" && e.name.trim()
            ? [{ id: typeof e.id === "string" ? e.id : `${Date.now()}-${e.name}`,
                 name: e.name, look: normalizeLivingAvatarLook(e.look) }]
            : [];
        }));
      }
    } catch { /* saved-looks list unavailable — studio still works */ }
  }, []);

  useEffect(() => {
    if (!talking) return;
    talkTimer.current = setInterval(() => setTalkStep((s) => s + 1), 1400);
    return () => { if (talkTimer.current) clearInterval(talkTimer.current); };
  }, [talking]);

  const set = (patch: Partial<LivingAvatarLook>) => setLook((l) => ({ ...l, ...patch }));
  const dirty = savedLook !== null && JSON.stringify(look) !== JSON.stringify(savedLook);
  const previewExpression = talking ? TALK_EXPRESSIONS[talkStep % TALK_EXPRESSIONS.length] : look.expression;

  const randomize = () => {
    const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
    const color = () => `#${Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, "0")}`;
    setLook({
      form: pick(AVATAR_FORMS), skin: pick(SKIN_SWATCHES), hairStyle: pick(HAIR_STYLES),
      hairColor: pick(HAIR_SWATCHES), outfit: pick(OUTFIT_STYLES), outfitColor: color(),
      pattern: pick(PATTERNS), accessory: pick(ACCESSORIES), aura: pick(AURA_SWATCHES),
      emblem: pick(EMBLEMS), expression: pick(EXPRESSIONS),
    });
    setMsg("🎲 Random living look rolled — tweak anything, then save it to this device.");
  };

  const save = () => {
    saveLivingAvatarLook(look);
    setSavedLook(look);
    setMsg("💾 Saved on this device. Your living avatar now wears this look everywhere it appears here; your existing avatar & companion sync below is untouched.");
  };

  const activeCategory = STARTER_CATEGORIES.find((c) => c.id === categoryId) ?? STARTER_CATEGORIES[0];

  const applyPreset = (category: StarterCategory, preset: StarterPreset) => {
    setLook({ ...preset.look });
    setMsg(`✨ ${preset.name} (${category.label}) applied — now customize every part with the controls below, then save it to this device.`);
  };

  const mixTwoCategories = () => {
    const pickFrom = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
    const first = pickFrom(STARTER_CATEGORIES);
    let second = pickFrom(STARTER_CATEGORIES);
    while (second.id === first.id) second = pickFrom(STARTER_CATEGORIES);
    const a = pickFrom(first.presets).look;
    const b = pickFrom(second.presets).look;
    const blend = <T,>(x: T, y: T): T => (Math.random() < 0.5 ? x : y);
    setLook({
      form: blend(a.form, b.form), skin: blend(a.skin, b.skin),
      hairStyle: blend(a.hairStyle, b.hairStyle), hairColor: blend(a.hairColor, b.hairColor),
      outfit: blend(a.outfit, b.outfit), outfitColor: blend(a.outfitColor, b.outfitColor),
      pattern: blend(a.pattern, b.pattern), accessory: blend(a.accessory, b.accessory),
      aura: blend(a.aura, b.aura), emblem: blend(a.emblem, b.emblem),
      expression: blend(a.expression, b.expression),
    });
    setMsg(`🌀 Mixed ${first.label} + ${second.label} into one blend — tweak any part, then save it.`);
  };

  const persistSavedLooks = (next: SavedLook[]) => {
    setSavedLooks(next);
    try { localStorage.setItem(SAVED_LOOKS_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
  };

  const saveNamedLook = () => {
    const name = lookName.trim() || `My Look ${savedLooks.length + 1}`;
    persistSavedLooks([...savedLooks, { id: `${Date.now()}`, name, look: { ...look } }]);
    setLookName("");
    setMsg(`💾 “${name}” added to your saved looks on this device (${SAVED_LOOKS_KEY}). Load or delete it anytime below.`);
  };

  const loadSavedLook = (entry: SavedLook) => {
    setLook({ ...entry.look });
    setMsg(`✨ Loaded “${entry.name}” into the preview — customize any part, or tap Save look to wear it everywhere on this device.`);
  };

  const deleteSavedLook = (entry: SavedLook) => {
    persistSavedLooks(savedLooks.filter((s) => s.id !== entry.id));
    setMsg(`🗑️ Deleted saved look “${entry.name}” from this device.`);
  };

  return (
    <Card title="✨ Living Avatar Studio — alive, expressive, yours">
      <p className="text-sm text-slate-300">
        Your avatar <b className="text-white">breathes, blinks, glances around, lip-syncs while talking,
        walks and runs with a real stride, and emotes</b> — in an original Magic of AI Multiverse style.
        The free core is generous: every form, hairstyle, outfit, pattern, accessory, aura, emblem and
        expression below is free to mix. Premium AI generation elsewhere costs credits charged only on
        success (owner James always 0) — <b className="text-white">nothing is charged in this studio</b>.
      </p>

      {/* Avatar Creator starter categories */}
      <section aria-label="Avatar Creator starter categories" className="mt-4 rounded-3xl border border-white/10 bg-black/30 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-white">🎭 Avatar Creator — starter categories</h3>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={randomize} className="btn-ghost min-h-[48px] px-4 text-sm">🎲 Randomize</button>
            <button type="button" onClick={mixTwoCategories} className="btn-ghost min-h-[48px] px-4 text-sm">🌀 Mix Two Categories</button>
          </div>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-slate-300">
          All {STARTER_PRESET_COUNT} starter presets across {STARTER_CATEGORIES.length} categories are{" "}
          <b className="text-white">free core</b> — tap one to apply it, then fully customize every part
          (form, outfit, hairstyle, colors, accessory, aura, expression and more) with the controls below.
          Horror starters are family-safe spooky with Mild/Scary intensity labels and no gore.
          Premium AI generation elsewhere costs credits charged only on success (owner James always 0) —
          these starter presets charge nothing.
        </p>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter starter presets by category">
          {STARTER_CATEGORIES.map((c) => (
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
        <div className="mt-2 grid gap-3 sm:grid-cols-3">
          {activeCategory.presets.map((preset) => (
            <button key={preset.name} type="button"
              onClick={() => applyPreset(activeCategory, preset)}
              aria-label={`Apply starter preset ${preset.name} from ${activeCategory.label}${preset.intensity ? `, ${preset.intensity} intensity` : ""}`}
              className="flex min-h-[44px] flex-col items-center rounded-3xl border border-white/10 bg-black/40 p-3 text-center transition hover:border-violet-400/60 hover:bg-white/5 focus:outline-none focus:ring-2 focus:ring-violet-400">
              <LivingAvatar size={104} lookOverride={preset.look}
                label={`${preset.name} starter preset preview`} />
              <span className="mt-1 text-sm font-bold text-white">{preset.name}</span>
              <span className="text-[11px] text-slate-400">
                {activeCategory.label}
                {preset.intensity ? ` • ${preset.intensity} intensity` : ""}
                {" • "}{pretty(preset.look.form)} • {pretty(preset.look.outfit)}
              </span>
              <span className="mt-1 text-[11px] font-semibold text-cyan-200">Tap to apply, then customize every part</span>
            </button>
          ))}
        </div>
        {msg && <p className="mt-2 text-sm font-semibold text-amber-100">{msg}</p>}
      </section>

      <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(260px,360px)_1fr]">
        {/* live preview */}
        <div className="rounded-3xl border border-white/10 bg-black/40 p-3">
          <div className="flex justify-center">
            <LivingAvatar
              size={240}
              talking={talking}
              moving={pace !== "idle"}
              speed={pace === "run" ? 1.9 : 1}
              emote={emote}
              lookOverride={{ ...look, expression: previewExpression }}
              label={`Living avatar preview: ${pretty(look.form)} in ${pretty(look.outfit)}, ${previewExpression} expression`}
            />
          </div>
          <p aria-live="polite" className="min-h-[44px] rounded-2xl bg-black/40 px-3 py-2 text-center text-sm text-cyan-100">
            {talking ? `💬 “${TALK_LINES[talkStep % TALK_LINES.length]}”` : "Captions: press Talk test and I’ll speak here."}
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            <button type="button" aria-pressed={talking}
              onClick={() => { setTalking((t) => !t); setTalkStep(0); }}
              className={`min-h-[48px] rounded-full px-4 text-sm font-bold text-white ${talking ? "bg-red-500" : "bg-cyan-600"}`}>
              {talking ? "⏹ Stop talking" : "🗣️ Talk test"}
            </button>
            {(["walk", "run"] as const).map((p) => (
              <button key={p} type="button" aria-pressed={pace === p}
                onClick={() => setPace((cur) => (cur === p ? "idle" : p))}
                className={`min-h-[48px] rounded-full px-4 text-sm font-bold ${pace === p ? "bg-amber-400 text-black" : "bg-white/10 text-white hover:bg-white/20"}`}>
                {p === "walk" ? "🚶 Walk" : "🏃 Run"}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap justify-center gap-2" role="group" aria-label="Emotes">
            {EMOTES.map((e) => (
              <button key={e.value} type="button" aria-pressed={emote === e.value}
                onClick={() => setEmote(e.value)}
                className={`min-h-[48px] rounded-full px-3 text-sm font-bold ${emote === e.value ? "bg-violet-500 text-white" : "bg-white/10 text-white hover:bg-white/20"}`}>
                {e.label}
              </button>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={randomize}
              className="btn-ghost min-h-[48px] px-4 text-sm">🎲 Randomize</button>
            <button type="button" onClick={save}
              className="btn-primary min-h-[48px] px-4 text-sm font-bold">
              💾 Save look{dirty ? " •" : ""}
            </button>
          </div>
          <p className="mt-2 text-center text-[11px] text-slate-400">
            {dirty
              ? "Unsaved changes — preview only until you save."
              : "Device-saved look: stored on this device only, labelled as such; account sync below is separate and untouched."}
          </p>
          {msg && <p className="mt-2 text-center text-sm font-semibold text-amber-100" aria-live="polite">{msg}</p>}
        </div>

        {/* controls for every look field */}
        <div className="grid content-start gap-3 sm:grid-cols-2">
          <SelectField id={`la-form-${uid}`} label="Form" value={look.form} options={AVATAR_FORMS}
            onChange={(v) => set({ form: v })} />
          <SelectField id={`la-expression-${uid}`} label="Expression (16)" value={look.expression} options={EXPRESSIONS}
            onChange={(v) => set({ expression: v })} />
          <SelectField id={`la-hair-${uid}`} label="Hair style" value={look.hairStyle} options={HAIR_STYLES}
            onChange={(v) => set({ hairStyle: v })} />
          <SelectField id={`la-outfit-${uid}`} label="Outfit" value={look.outfit} options={OUTFIT_STYLES}
            onChange={(v) => set({ outfit: v })} />
          <SelectField id={`la-pattern-${uid}`} label="Outfit pattern" value={look.pattern} options={PATTERNS}
            onChange={(v) => set({ pattern: v })} />
          <SelectField id={`la-accessory-${uid}`} label="Accessory" value={look.accessory} options={ACCESSORIES}
            onChange={(v) => set({ accessory: v })} />
          <SelectField id={`la-emblem-${uid}`} label="Chest emblem" value={look.emblem} options={EMBLEMS}
            onChange={(v) => set({ emblem: v })} />
          <div className="rounded-2xl bg-white/5 p-3 text-xs leading-relaxed text-slate-300">
            <b className="text-white">Alive details:</b> breathing chest, blinking eyelids, wandering gaze,
            lip-sync mouth, arm/leg gait, idle sway and emote moves — all pause automatically if your
            device asks for reduced motion.
          </div>
          <ColorField id={`la-skin-${uid}`} label="Skin / form color" value={look.skin}
            swatches={SKIN_SWATCHES} onChange={(v) => set({ skin: v })} />
          <ColorField id={`la-haircolor-${uid}`} label="Hair color" value={look.hairColor}
            swatches={HAIR_SWATCHES} onChange={(v) => set({ hairColor: v })} />
          <ColorField id={`la-outfitcolor-${uid}`} label="Outfit color" value={look.outfitColor}
            swatches={OUTFIT_SWATCHES} onChange={(v) => set({ outfitColor: v })} />
          <ColorField id={`la-aura-${uid}`} label="Aura / glow color" value={look.aura}
            swatches={AURA_SWATCHES} onChange={(v) => set({ aura: v })} />
        </div>
      </div>

      {/* multiple named looks, device-local */}
      <section aria-label="My saved looks" className="mt-4 rounded-3xl border border-white/10 bg-black/30 p-3">
        <h3 className="text-base font-bold text-white">💾 My Saved Looks</h3>
        <p className="mt-1 text-xs leading-relaxed text-slate-300">
          Save as many named looks as you like on this device
          (<code className="text-cyan-200">{SAVED_LOOKS_KEY}</code>), then load or delete them anytime.
          Loading puts a look in the preview above so you can keep customizing every part; tap
          “Save look” in the preview to wear it everywhere on this device. Saving looks is free core —
          premium AI generation elsewhere costs credits charged only on success (owner James always 0).
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <div className="min-w-[220px] flex-1">
            <label htmlFor={`la-lookname-${uid}`} className="mb-1 block text-xs font-semibold text-slate-300">
              Name this look
            </label>
            <input id={`la-lookname-${uid}`} type="text" value={lookName} maxLength={48}
              onChange={(e) => setLookName(e.target.value)}
              placeholder={`My Look ${savedLooks.length + 1}`}
              className="min-h-[48px] w-full rounded-xl bg-black/40 px-3 text-sm text-slate-100 outline-none ring-1 ring-white/15 focus:ring-violet-400" />
          </div>
          <button type="button" onClick={saveNamedLook}
            className="btn-primary min-h-[48px] px-4 text-sm font-bold">💾 Save Look</button>
          <button type="button" onClick={mixTwoCategories}
            className="btn-ghost min-h-[48px] px-4 text-sm">🌀 Mix Two Categories</button>
        </div>
        {savedLooks.length === 0 ? (
          <p className="mt-3 text-sm text-slate-400">
            No saved looks yet — apply a starter preset or mix two categories, make it yours, then tap Save Look.
          </p>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {savedLooks.map((entry) => (
              <div key={entry.id} className="flex items-center gap-3 rounded-3xl border border-white/10 bg-black/40 p-3">
                <LivingAvatar size={64} lookOverride={entry.look} label={`Saved look ${entry.name} preview`} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-white">{entry.name}</p>
                  <p className="text-[11px] text-slate-400">
                    {pretty(entry.look.form)} • {pretty(entry.look.outfit)} • {pretty(entry.look.expression)}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-2">
                    <button type="button" onClick={() => loadSavedLook(entry)}
                      aria-label={`Load saved look ${entry.name}`}
                      className="min-h-[44px] rounded-full bg-violet-500 px-4 text-sm font-bold text-white">Load</button>
                    <button type="button" onClick={() => deleteSavedLook(entry)}
                      aria-label={`Delete saved look ${entry.name}`}
                      className="min-h-[44px] rounded-full bg-white/10 px-4 text-sm font-bold text-white hover:bg-white/20">Delete</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </Card>
  );
}
