"use client";
/* Deep Avatar + Companion Creator (Dec 23, 2026 — James: "make it
 * where they can make their avatars and companions look like whatever
 * they want" — virtual-world freedom feeling, original designs only:
 * no film/game/anime character copies, costumes-as-trade-dress,
 * logos or names in presets/UI).
 * Free core customization generous; premium cosmetics via stars/
 * credits in marketplace, success-only, no pay-to-win; owner James
 * all looks/parts free. Family-safe defaults, no real-person
 * likeness impersonation, name moderation for trademark terms.
 * Looks persist on device and travel the open universe (avatar/
 * companion identity across galaxies/planets/ship/studios). */
import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Card from "@/components/Card";
import { useIsOwner } from "@/lib/useIsOwner";
import { CREATOR_SPECIES_OPTIONS } from "@/lib/speciesV36";
import EmblemCostumeForge from "@/components/EmblemCostumeForge";

/* v40 AI labels: lazy chunk at the look export/share point.
 * No new free image export is added here — the panel gives the
 * platform label steps + caption for screenshots/renders of the
 * look; the emblem forge below embeds disclosure in its paid
 * PNG export. */
/* v45 Living Avatar Studio: lazy chunk mounted at the top so the
 * breathing/blinking/lip-syncing avatar leads the creator. It saves
 * only the device look key; the synced looks below are untouched. */
const LivingAvatarStudio = dynamic(
  () => import("@/components/LivingAvatarStudio"),
  { ssr: false, loading: () => (
    <p role="status" className="text-sm text-slate-300">
      ✨ Waking your living avatar…
    </p>) });

/* v45 Companion Agent Studio: lazy chunk — fully customize or swap
 * the companion agent (any created agent/robot/character). Saves are
 * device-only under its own keys; synced looks below are untouched. */
const CompanionAgentStudio = dynamic(
  () => import("@/components/CompanionAgentStudio"),
  { ssr: false, loading: () => (
    <p role="status" className="text-sm text-slate-300">
      🤖 Waking your companion agents…
    </p>) });

const AiLabelSharePanel = dynamic(
  () => import("@/components/AiLabelSharePanel"),
  { ssr: false, loading: () => (
    <p role="status" className="mt-3 text-sm text-slate-300">
      🏷️ Summoning AI-label share steps…
    </p>) });


const AVATAR_FORMS = ["Human", "Star Elf (original)", "Android", "Crystal Being", "Shadow Spirit", "Animal-Person", "Nebula Alien", "Elemental", "Mech Suit", "Hologram", "Dragon-Kin (original)", "Plant Spirit", ...CREATOR_SPECIES_OPTIONS];
const COMPANION_FORMS = ["Moon Pup", "Pocket Dragon (original)", "Robot Buddy", "Fairy Sprite", "Elemental Orb", "Mini Mech", "Alien Critter", "Talking Lantern", "Crystal Fox", "Cloud Whale Calf", "Mushroom Sage", "Star Turtle", ...CREATOR_SPECIES_OPTIONS];
const BODIES = ["Slim", "Athletic", "Curvy", "Chibi", "Tall & Regal", "Stocky Hero", "Floating", "Quadruped"];
const HAIR = ["Starfall Long", "Nebula Mohawk", "Crystal Spikes", "Moon Buns", "Aurora Waves", "Buzz Comet", "Braided Vines", "Flame Crown", "Ice Shards", "Bald & Glowing", "Twin Tails", "Antennae Lights"];
const OUTFITS = ["Galaxy Royal Robes", "Neon Cyber Jacket", "Steampunk Brass Coat", "Crystal Armor", "Wizard Starcloak", "Space Suit Deluxe", "Pirate Captain", "Samurai-Inspired Gi (original)", "Candy Pop Streetwear", "Forest Ranger", "Void Knight Plate", "Ocean Pearl Gown", "Mech Pilot Suit", "Cozy Hoodie & Sneakers"];
const ACCESSORIES = ["None", "Orbit Halo", "Dragon Wings", "Crystal Horns", "Fox Ears + Tail", "Wizard Hat", "Mech Visor", "Flower Crown", "Star Glasses", "Shadow Cloak", "Angel-Light Wings", "Pirate Hat", "Antenna Bobbles", "Gem Crown"];
const EFFECTS = ["Cosmic", "Fire", "Ice", "Lightning", "Nature", "Shadow", "Gold", "Water", "Earth", "Aurora", "Starlight", "Void"];
const EMOTES = ["Wave", "Dance", "Bow", "Spin", "Heart Hands", "Hero Pose", "Giggle", "Meditate", "Victory Jump", "Blow Kiss"];
const VOICES = ["Warm Hero", "Bright Sprite", "Deep Guardian", "Soft Dreamer", "Zippy Scout", "Regal Royal", "Gravelly Mentor", "Melodic Singer"];
const PERSONALITIES = ["Brave & Kind", "Mischievous", "Wise Mentor", "Shy Dreamer", "Bold Explorer", "Gentle Healer", "Witty Inventor", "Calm Guardian"];
const BLOCKED = ["batman", "superman", "spider-man", "spiderman", "mario", "sonic", "pikachu", "pokemon", "mickey", "elsa", "naruto", "goku", "iron man", "deadpool", "harley", "joker", "vader", "yoda", "hermione", "harry potter"];
export const CREATOR_COMBINATIONS =
  AVATAR_FORMS.length * BODIES.length * HAIR.length * OUTFITS.length *
  ACCESSORIES.length * EFFECTS.length * EMOTES.length * VOICES.length *
  PERSONALITIES.length * 24 * 24 * 24;

interface Look {
  kind: "avatar" | "companion"; name: string; title: string; form: string;
  body: string; hair: string; outfit: string; accessory: string;
  effect: string; emote: string; voice: string; personality: string;
  skin: string; hairColor: string; outfitColor: string; glow: string;
}
const DEFAULT_LOOK: Look = {
  kind: "avatar", name: "Nova Wanderer", title: "Explorer of the 1,000,153 Planets",
  form: AVATAR_FORMS[0], body: BODIES[1], hair: HAIR[0], outfit: OUTFITS[0],
  accessory: ACCESSORIES[1], effect: EFFECTS[0], emote: EMOTES[0],
  voice: VOICES[0], personality: PERSONALITIES[0],
  skin: "#f2c9a0", hairColor: "#7c3aed", outfitColor: "#312e81", glow: "#f59e0b",
};
const PRESETS: Partial<Look>[] = [
  { name: "Crystal Empress", form: "Crystal Being", outfit: "Ocean Pearl Gown", accessory: "Gem Crown", effect: "Ice", skin: "#bae6fd", hairColor: "#e0f2fe", outfitColor: "#0369a1", glow: "#7dd3fc" },
  { name: "Neon Runner", form: "Android", outfit: "Neon Cyber Jacket", accessory: "Mech Visor", effect: "Lightning", skin: "#cbd5e1", hairColor: "#ec4899", outfitColor: "#111827", glow: "#22d3ee" },
  { name: "Forest Guardian", form: "Plant Spirit", outfit: "Forest Ranger", accessory: "Flower Crown", effect: "Nature", skin: "#bbf7d0", hairColor: "#166534", outfitColor: "#365314", glow: "#84cc16" },
  { name: "Void Knight", form: "Shadow Spirit", outfit: "Void Knight Plate", accessory: "Shadow Cloak", effect: "Shadow", skin: "#a5b4fc", hairColor: "#1e1b4b", outfitColor: "#111827", glow: "#8b5cf6" },
  { name: "Pocket Dragon Pal", kind: "companion", form: "Pocket Dragon (original)", outfit: "Candy Pop Streetwear", accessory: "Star Glasses", effect: "Fire", skin: "#fda4af", hairColor: "#f43f5e", outfitColor: "#7f1d1d", glow: "#fb923c" },
  { name: "Moon Pup Buddy", kind: "companion", form: "Moon Pup", outfit: "Cozy Hoodie & Sneakers", accessory: "Orbit Halo", effect: "Starlight", skin: "#fde68a", hairColor: "#f59e0b", outfitColor: "#78350f", glow: "#fde68a" },
];

function Preview({ look }: { look: Look }) {
  const robot = /Android|Mech|Robot/.test(look.form);
  const ears = /Elf|Animal|Fox|Pup|Dragon/.test(look.form) || look.accessory.includes("Ears");
  const wings = look.accessory.includes("Wings");
  const horns = look.accessory.includes("Horns") || look.form.includes("Dragon");
  const halo = look.accessory.includes("Halo");
  const crown = look.accessory.includes("Crown");
  const hat = look.accessory.includes("Hat");
  const chibi = look.body === "Chibi" || look.kind === "companion";
  const headR = chibi ? 52 : 42;
  return (
    <svg viewBox="0 0 300 340" className="w-full" role="img"
      aria-label={`${look.name}, ${look.form}, wearing ${look.outfit}, ${look.effect} effect`}>
      <defs>
        <radialGradient id="ac-glow" cx="50%" cy="38%">
          <stop offset="0%" stopColor={look.glow} stopOpacity=".55" />
          <stop offset="100%" stopColor={look.glow} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="150" cy="160" rx="140" ry="150" fill="url(#ac-glow)" />
      {wings && (<>
        <path d="M118 170 Q30 110 22 40 Q95 70 126 140 Z" fill={look.glow} opacity=".75" />
        <path d="M182 170 Q270 110 278 40 Q205 70 174 140 Z" fill={look.glow} opacity=".75" />
      </>)}
      {halo && <ellipse cx="150" cy="42" rx="42" ry="10" fill="none" stroke={look.glow} strokeWidth="6" />}
      {/* body / outfit */}
      <path d={chibi ? "M92 300 Q96 210 150 205 Q204 210 208 300 Z" : "M84 322 Q92 196 150 190 Q208 196 216 322 Z"}
        fill={look.outfitColor} />
      <path d="M118 322 Q150 240 182 322 Z" fill={look.glow} opacity=".35" />
      {/* arms by emote */}
      <path d={look.emote === "Wave" || look.emote === "Victory Jump"
        ? "M96 225 Q52 180 44 128" : "M96 225 Q64 265 58 300"}
        stroke={look.skin} strokeWidth="17" strokeLinecap="round" fill="none" />
      <path d={look.emote === "Heart Hands" ? "M204 225 Q168 200 152 178" : "M204 225 Q236 265 242 300"}
        stroke={look.skin} strokeWidth="17" strokeLinecap="round" fill="none" />
      {/* head */}
      {ears && (<>
        <path d={`M${150 - headR} 108 L${150 - headR - 16} 52 L${150 - headR + 26} 84 Z`} fill={look.skin} />
        <path d={`M${150 + headR} 108 L${150 + headR + 16} 52 L${150 + headR - 26} 84 Z`} fill={look.skin} />
      </>)}
      {horns && (<>
        <path d="M116 76 Q96 34 74 30 Q102 58 106 88 Z" fill={look.glow} />
        <path d="M184 76 Q204 34 226 30 Q198 58 194 88 Z" fill={look.glow} />
      </>)}
      <circle cx="150" cy="118" r={headR} fill={look.skin} />
      {/* hair */}
      {!look.hair.includes("Bald") && (
        <path d={`M${150 - headR} 116 Q${150 - headR - 4} ${118 - headR - 22} 150 ${112 - headR} Q${150 + headR + 4} ${118 - headR - 22} ${150 + headR} 116 Q${150 + headR - 14} ${118 - headR + 16} 150 ${104 - headR + 22} Q${150 - headR + 14} ${118 - headR + 16} ${150 - headR} 116 Z`}
          fill={look.hairColor} />
      )}
      {robot && <><line x1="150" y1="62" x2="150" y2="34" stroke={look.glow} strokeWidth="5" /><circle cx="150" cy="30" r="8" fill={look.glow} /></>}
      {crown && <path d="M116 66 L126 38 L142 60 L150 34 L160 60 L176 38 L186 66 Z" fill="#fbbf24" />}
      {hat && <><ellipse cx="150" cy="72" rx="58" ry="10" fill={look.outfitColor} /><path d="M122 72 L150 8 L180 72 Z" fill={look.outfitColor} /></>}
      {/* face */}
      <circle cx="132" cy="120" r="6" fill="#1f2937" /><circle cx="168" cy="120" r="6" fill="#1f2937" />
      <circle cx="134" cy="118" r="2" fill="#fff" /><circle cx="170" cy="118" r="2" fill="#fff" />
      <path d={look.emote === "Giggle" ? "M132 140 Q150 160 168 140" : "M136 142 Q150 154 164 142"}
        stroke="#1f2937" strokeWidth="4" fill="none" strokeLinecap="round" />
      <circle cx="118" cy="138" r="7" fill="#f9a8d4" opacity=".65" />
      <circle cx="182" cy="138" r="7" fill="#f9a8d4" opacity=".65" />
      {/* effect sparkles */}
      {[[52, 90], [248, 80], [40, 220], [262, 230], [88, 40], [216, 36]].map(([x, y]) => (
        <text key={`${x}-${y}`} x={x} y={y} fontSize="22" fill={look.glow}>✦</text>
      ))}
    </svg>
  );
}

const SEL = "w-full rounded-lg bg-black/40 px-3 py-2.5 text-sm text-slate-100 outline-none ring-1 ring-white/10 focus:ring-violet-500";
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block text-xs font-semibold text-slate-300">{label}<span className="mt-1 block">{children}</span></label>;
}
function Options({ value, options, onChange, label }: { value: string; options: string[]; onChange: (v: string) => void; label: string }) {
  return (
    <select aria-label={label} className={SEL} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}

export default function AvatarCompanionCreatorClient() {
  const isOwner = useIsOwner();
  const [look, setLook] = useState<Look>(DEFAULT_LOOK);
  const [history, setHistory] = useState<Look[]>([]);
  const [saved, setSaved] = useState<Look[]>([]);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    try {
      setSaved(JSON.parse(localStorage.getItem("magic-avatar-looks") || "[]"));
      const cur = localStorage.getItem("magic-avatar-current");
      if (cur) setLook({ ...DEFAULT_LOOK, ...JSON.parse(cur) });
    } catch { /* ignore */ }
  }, []);
  const set = (patch: Partial<Look>) => {
    setHistory((h) => [...h.slice(-19), look]);
    setLook({ ...look, ...patch });
  };
  const forms = look.kind === "avatar" ? AVATAR_FORMS : COMPANION_FORMS;
  const randomize = () => {
    const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
    const color = () => `#${Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, "0")}`;
    set({
      form: pick(forms), body: pick(BODIES), hair: pick(HAIR), outfit: pick(OUTFITS),
      accessory: pick(ACCESSORIES), effect: pick(EFFECTS), emote: pick(EMOTES),
      voice: pick(VOICES), personality: pick(PERSONALITIES),
      skin: color(), hairColor: color(), outfitColor: color(), glow: color(),
    });
    setMsg("🎲 Random look rolled — tweak anything, it's yours.");
  };
  const save = () => {
    const lower = look.name.toLowerCase();
    if (BLOCKED.some((b) => lower.includes(b))) {
      setMsg("That name matches a famous character — pick an original name so your look stays copyright-safe and truly yours.");
      return;
    }
    const next = [...saved.filter((s) => s.name !== look.name), look].slice(-24);
    setSaved(next);
    try {
      localStorage.setItem("magic-avatar-looks", JSON.stringify(next));
      localStorage.setItem("magic-avatar-current", JSON.stringify(look));
    } catch { /* ignore */ }
    setMsg(`💾 ${look.name} saved (${next.length} look${next.length === 1 ? "" : "s"}). This ${look.kind} travels with you across all 1,000,153 planets, your ship and studios.`);
  };
  const exportCard = () => {
    const blob = new Blob([JSON.stringify(look, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${look.name.replace(/\s+/g, "-").toLowerCase()}-look.json`;
    a.click(); URL.revokeObjectURL(a.href);
    setMsg("📇 Look card exported. Sell outfit/look designs in the creator marketplace at 90/10 (moderated, originals only).");
  };
  const combos = useMemo(() => CREATOR_COMBINATIONS.toLocaleString(), []);

  return (
    <div className="space-y-4">
    <LivingAvatarStudio />
    <Card title="🧑‍🚀 Avatar & Companion Creator — look like whatever you want">
      <p className="text-sm text-slate-300">
        Virtual-world freedom, Magic of AI Multiverse originals: <b className="text-white">{combos} combinations</b> of
        form, body, hair, outfit, accessories, effects, emotes, voice and personality.
        Free core customization is generous{isOwner ? "; 👑 owner: every look and part free" : "; premium cosmetics via stars/credits in the marketplace, never pay-to-win"}.
        Your avatar and companion keep their identity across every galaxy, planet, ship and studio.
      </p>
      <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(260px,380px)_1fr]">
        <div className="rounded-3xl border border-white/10 bg-black/40 p-3">
          <Preview look={look} />
          <p className="text-center text-base font-black text-white">{look.name}</p>
          <p className="text-center text-xs text-violet-300">{look.title}</p>
          <p className="mt-1 text-center text-[11px] text-slate-400">
            {look.form} · {look.outfit} · {look.effect} effect · {look.emote} · {look.voice} voice · {look.personality}
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={randomize} className="btn-ghost min-h-[44px] px-3 text-sm">🎲 Randomize</button>
            <button type="button" disabled={!history.length}
              onClick={() => { const prev = history[history.length - 1]; setHistory(history.slice(0, -1)); if (prev) setLook(prev); }}
              className="btn-ghost min-h-[44px] px-3 text-sm disabled:opacity-40">↩ Undo</button>
            <button type="button" onClick={save} className="btn-primary min-h-[44px] px-4 text-sm font-bold">💾 Save look</button>
            <button type="button" onClick={exportCard} className="btn-ghost min-h-[44px] px-3 text-sm">📇 Export card</button>
          </div>
          {saved.length > 0 && (
            <div className="mt-3 flex flex-wrap justify-center gap-1.5" aria-label="Saved looks">
              {saved.map((s) => (
                <button key={s.name} type="button" onClick={() => set(s)}
                  className="min-h-[40px] rounded-full bg-white/10 px-3 text-xs font-bold text-white hover:bg-white/20">
                  {s.kind === "avatar" ? "🧑‍🚀" : "🐾"} {s.name}
                </button>
              ))}
            </div>
          )}
        </div>
        <div>
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Creator kind">
            {(["avatar", "companion"] as const).map((k) => (
              <button key={k} type="button" role="tab" aria-selected={look.kind === k}
                onClick={() => set({ kind: k, form: k === "avatar" ? AVATAR_FORMS[0] : COMPANION_FORMS[0] })}
                className={`min-h-[48px] rounded-full px-4 text-sm font-bold ${look.kind === k ? "bg-amber-400 text-black" : "bg-white/10 text-white hover:bg-white/20"}`}>
                {k === "avatar" ? "🧑‍🚀 My Avatar" : "🐾 My Companion"}
              </button>
            ))}
            {PRESETS.map((p) => (
              <button key={p.name} type="button" onClick={() => set(p)}
                className="min-h-[48px] rounded-full bg-violet-500/20 px-3 text-xs font-bold text-violet-100 hover:bg-violet-500/35">
                ✨ {p.name}
              </button>
            ))}
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Name (original — famous character names blocked)">
              <input aria-label="Character name" className={SEL} value={look.name}
                onChange={(e) => set({ name: e.target.value })} />
            </Field>
            <Field label="Title">
              <input aria-label="Character title" className={SEL} value={look.title}
                onChange={(e) => set({ title: e.target.value })} />
            </Field>
            <Field label={look.kind === "avatar" ? "Species / form" : "Companion species / form"}>
              <Options label="Form" value={look.form} options={forms} onChange={(v) => set({ form: v })} />
            </Field>
            <Field label="Body type"><Options label="Body" value={look.body} options={BODIES} onChange={(v) => set({ body: v })} /></Field>
            <Field label="Hair / crest"><Options label="Hair" value={look.hair} options={HAIR} onChange={(v) => set({ hair: v })} /></Field>
            <Field label="Outfit"><Options label="Outfit" value={look.outfit} options={OUTFITS} onChange={(v) => set({ outfit: v })} /></Field>
            <Field label="Accessory"><Options label="Accessory" value={look.accessory} options={ACCESSORIES} onChange={(v) => set({ accessory: v })} /></Field>
            <Field label="Signature effect"><Options label="Effect" value={look.effect} options={EFFECTS} onChange={(v) => set({ effect: v })} /></Field>
            <Field label="Emote / pose"><Options label="Emote" value={look.emote} options={EMOTES} onChange={(v) => set({ emote: v })} /></Field>
            <Field label="Voice"><Options label="Voice" value={look.voice} options={VOICES} onChange={(v) => set({ voice: v })} /></Field>
            <Field label="Personality"><Options label="Personality" value={look.personality} options={PERSONALITIES} onChange={(v) => set({ personality: v })} /></Field>
            <div className="grid grid-cols-4 gap-2">
              {([["skin", "Skin/form"], ["hairColor", "Hair"], ["outfitColor", "Outfit"], ["glow", "Glow"]] as const).map(([key, label]) => (
                <label key={key} className="block text-xs font-semibold text-slate-300">{label}
                  <input type="color" aria-label={`${label} color`} value={look[key]}
                    onChange={(e) => set({ [key]: e.target.value } as Partial<Look>)}
                    className="mt-1 h-11 w-full cursor-pointer rounded-lg bg-black/40 ring-1 ring-white/10" />
                </label>
              ))}
            </div>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
            Try looks on planet scenes, your ship bridge, photo mode and CGI cutscenes. Per-planet
            outfit themes adapt style without losing identity. Companions evolve forms through
            friendship and quests; collect many, adventure with an active party. Family-safe
            defaults; no real-person likeness impersonation; marketplace looks moderated.
          </p>
          {msg && <p className="mt-2 text-sm font-semibold text-amber-100" aria-live="polite">{msg}</p>}
        </div>
      </div>
      <AiLabelSharePanel
        title={`${look.name} (${look.kind})`}
        exportHint="Posting a screenshot or render of this look? Use the exact AI-label step for that app above and paste the caption line — both free. PNG exports from the Emblem Forge below and HD planet exports embed the disclosure in the file itself."
      />
    </Card>
    <CompanionAgentStudio />
    <EmblemCostumeForge context={`${look.kind} ${look.form}`} />
    </div>
  );
}
