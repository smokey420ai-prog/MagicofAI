"use client";
/* Planet Cast system (Dec 23, 2026 — James: 3–10 original
 * characters per planet/object/studio/maker/system, talk to them
 * speech-to-speech, different character style per planet).
 * Deterministic procedural generation: same planet always
 * regenerates the same cast, no per-planet assets at 50k scale.
 * Original Magic of AI Multiverse characters in a lush cinematic
 * family-animation feeling — no copied studio characters, faces,
 * outfits, scenes or names. Voice: browser STT/TTS lanes with
 * per-character voice profiles, text fallback always; replies are
 * planet-scoped local guidance (labelled), never owner/workforce/
 * financial access. Family-safe defaults + crisis-safe completion. */
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { brainForCharacter, loadBrainMemory } from "@/lib/characterBrain";

export const CAST_STYLE_FAMILIES = [
  "Soft Cinematic Storybook", "Clay-Sculpted Tale", "Watercolor Tale",
  "Neon Cosmic", "Crystal Prism", "Retro Cartoon", "Steampunk Brass",
  "Forest Spirit", "Ocean Pearl", "Candy Nebula", "Paper-Cut Collage",
  "Voxel Quest",
] as const;

const ROLES = [
  ["Guide & Host", "welcomes you and maps the planet"],
  ["Maker & Crafter", "shows how things get made here"],
  ["Helper & Tutor", "teaches step by step, kindly"],
  ["Explorer & Scout", "finds related planets and shortcuts"],
  ["Keeper & Librarian", "remembers skills, files and lore"],
  ["Merchant & Creator", "explains publishing and earning fairly"],
  ["Guardian & Safety Keeper", "keeps the world safe and honest"],
  ["Musician & Storyteller", "turns visits into songs and tales"],
  ["Engineer & Fixer", "troubleshoots and tunes the machinery"],
  ["Dreamer & Quest Giver", "offers quests and big ideas"],
] as const;
const FIRST = ["Astra","Briar","Cosmo","Della","Ember","Fable","Glimmer","Halo","Ivo","Juniper","Koda","Luma","Mica","Nova","Ondine","Pippa","Quill","Runa","Solace","Tillo","Uma","Vesper","Wren","Xan","Yara","Zephyr","Alto","Bibi","Clover","Dario","Elowen","Fenwick"];
const LAST = ["Starwhistle","Moonberry","Galewind","Petalforge","Comettail","Lanternwick","Nebulane","Orbitelle","Crystalpine","Dreamharbor","Sparklemere","Tidewalker","Emberlyn","Quasarill","Willowshade","Prismvale","Cloudsinger","Stardustle","Meadowlark","Voidbloom"];
const SPECIES = ["star sprite","moon fox","comet cat","nebula owl","crystal deer","cloud shepherd","brass robot","forest sprite","ocean pearl spirit","paper crane keeper","voxel knight","candy nebula baker","aurora moth","tide turtle","ember dragonling","mushroom sage"];
const TRAITS = ["warm","curious","brave","gentle","witty","patient","bold","dreamy","precise","playful","wise","cheerful"];
const EFFECTS = ["fire","ice","lightning","nature","shadow","gold","water","earth","cosmic","starlight"] as const;
const OUTFITS = ["orbit cloak","moonlit apron","star-chart vest","aurora scarf","crystal armor","explorer satchel","storyteller robe","maker overalls","pearl tidecoat","brass-button jacket"];
const ACCESSORIES = ["tiny telescope","glowing orb","map scroll","music flute","crystal key","star compass","lantern","quill pen","orbit ring","seed pouch"];
const GREETINGS = [
  "Welcome to our little world — mind the sparkles, they tickle.",
  "You stepped through the portal! I saved you the best view.",
  "Every planet has a story. Ours starts with you arriving.",
  "Boots on, heart open — let me show you around.",
  "The moons told me a creator was coming. They were right.",
];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed: string) {
  let a = hash(seed) || 1;
  return () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return ((a >>> 0) % 100000) / 100000; };
}
const pick = <T,>(r: () => number, arr: readonly T[]): T => arr[Math.floor(r() * arr.length) % arr.length];

export interface PlanetCharacter {
  id: string; name: string; role: string; roleBlurb: string;
  species: string; style: string; traits: string[]; effect: string;
  outfit: string; accessory: string; greeting: string;
  hue: number; hue2: number; variant: number;
  voice: { pitch: number; rate: number; label: string };
}

export function castForPlanet(planet: string, galaxy: string, featured = false): PlanetCharacter[] {
  const r = rng(`${planet}|${galaxy}|cast-v1`);
  const count = featured ? 7 + Math.floor(r() * 4) : 3 + Math.floor(r() * 3); // 7–10 / 3–5
  const styleBase = Math.floor(r() * CAST_STYLE_FAMILIES.length);
  const usedNames = new Set<string>();
  const cast: PlanetCharacter[] = [];
  for (let i = 0; i < count; i++) {
    const cr = rng(`${planet}|${galaxy}|char-${i}`);
    let name = `${pick(cr, FIRST)} ${pick(cr, LAST)}`;
    let guard = 0;
    while (usedNames.has(name) && guard++ < 20) name = `${pick(cr, FIRST)} ${pick(cr, LAST)}`;
    usedNames.add(name);
    const [role, roleBlurb] = ROLES[i % ROLES.length];
    const hue = Math.floor(cr() * 360);
    cast.push({
      id: `${planet}-${i}`.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      name, role, roleBlurb,
      species: pick(cr, SPECIES),
      // Different style per planet; cast shares planet style family
      // with per-character variation in palette/outfit/effect.
      style: CAST_STYLE_FAMILIES[(styleBase + (i === count - 1 && count > 4 ? 1 : 0)) % CAST_STYLE_FAMILIES.length],
      traits: [pick(cr, TRAITS), pick(cr, TRAITS)].filter((v, ix, a) => a.indexOf(v) === ix),
      effect: pick(cr, EFFECTS),
      outfit: pick(cr, OUTFITS),
      accessory: pick(cr, ACCESSORIES),
      greeting: pick(cr, GREETINGS),
      hue, hue2: (hue + 60 + Math.floor(cr() * 90)) % 360,
      variant: Math.floor(cr() * 6),
      voice: {
        pitch: Math.round((0.7 + cr() * 0.9) * 100) / 100,
        rate: Math.round((0.85 + cr() * 0.35) * 100) / 100,
        label: pick(cr, ["warm storyteller","bright explorer","soft lullaby","cheerful maker","calm keeper","playful scout"]),
      },
    });
  }
  return cast;
}

function Portrait({ c, size = 92 }: { c: PlanetCharacter; size?: number }) {
  const skin = `hsl(${c.hue} 75% 72%)`, deep = `hsl(${c.hue} 70% 38%)`;
  const cloth = `hsl(${c.hue2} 80% 52%)`, glow = `hsl(${(c.hue + 160) % 360} 95% 72%)`;
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img"
      aria-label={`${c.name}, ${c.species}, ${c.role}, ${c.style} style, ${c.effect} effect`}
      className="shrink-0">
      <defs>
        <radialGradient id={`pc-${c.id}`} cx="38%" cy="30%" r="85%">
          <stop offset="0%" stopColor={`hsl(${c.hue2} 95% 82%)`} />
          <stop offset="55%" stopColor={cloth} />
          <stop offset="100%" stopColor={`hsl(${c.hue} 85% 22%)`} />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="56" fill={`url(#pc-${c.id})`} opacity="0.9" />
      {Array.from({ length: 10 }).map((_, i) => (
        <circle key={i} cx={(hash(c.id + i) * 37) % 120} cy={(hash(c.id + "y" + i) * 53) % 120}
          r={i % 3 === 0 ? 1.8 : 1.1} fill="#fff" opacity="0.75" />
      ))}
      <ellipse cx="60" cy="104" rx="30" ry="18" fill={cloth} />
      <path d="M38 104 Q60 88 82 104 L82 118 L38 118Z" fill={deep} opacity="0.85" />
      {c.variant === 0 && <><path d="M38 38 L30 14 L50 28Z" fill={skin} /><path d="M82 38 L90 14 L70 28Z" fill={skin} /></>}
      {c.variant === 1 && <><path d="M44 30 Q38 8 28 6 Q42 20 50 26Z" fill={glow} /><path d="M76 30 Q82 8 92 6 Q78 20 70 26Z" fill={glow} /></>}
      {c.variant === 2 && <><line x1="60" y1="26" x2="60" y2="8" stroke={glow} strokeWidth="3" strokeLinecap="round" /><circle cx="60" cy="7" r="5" fill={glow} /></>}
      {c.variant === 3 && <path d="M34 34 Q60 6 86 34 L92 26 Q60 -2 28 26Z" fill={deep} />}
      {c.variant === 4 && <><circle cx="36" cy="30" r="10" fill={skin} /><circle cx="84" cy="30" r="10" fill={skin} /><circle cx="36" cy="30" r="5" fill={cloth} /><circle cx="84" cy="30" r="5" fill={cloth} /></>}
      {c.variant === 5 && <path d="M36 36 Q44 12 60 18 Q76 12 84 36 Q72 26 60 30 Q48 26 36 36Z" fill={glow} />}
      <circle cx="60" cy="56" r="27" fill={skin} />
      <ellipse cx="49" cy="54" rx="4.6" ry="6" fill="#1b1030" />
      <ellipse cx="71" cy="54" rx="4.6" ry="6" fill="#1b1030" />
      <circle cx="50.6" cy="51.5" r="1.7" fill="#fff" /><circle cx="72.6" cy="51.5" r="1.7" fill="#fff" />
      <ellipse cx="42" cy="65" rx="6" ry="3.6" fill={`hsl(${(c.hue + 330) % 360} 90% 72% / .65)`} />
      <ellipse cx="78" cy="65" rx="6" ry="3.6" fill={`hsl(${(c.hue + 330) % 360} 90% 72% / .65)`} />
      <path d="M50 68 Q60 77 70 68" stroke="#5b2340" strokeWidth="3" fill="none" strokeLinecap="round" />
      <circle cx="92" cy="88" r="7" fill={glow} opacity="0.95" />
      <path d="M92 76 l2.4 6 6 2.4 -6 2.4 -2.4 6 -2.4 -6 -6 -2.4 6 -2.4Z" fill="#fff" opacity="0.9" />
    </svg>
  );
}

interface Msg { who: "you" | "char"; text: string }

export default function PlanetCast({ planet, galaxy, skills = [], description = "",
  runsInside = false, equivalent = "/create", featured = false }: {
  planet: string; galaxy: string; skills?: string[]; description?: string;
  runsInside?: boolean; equivalent?: string; featured?: boolean;
}) {
  const cast = useMemo(() => castForPlanet(planet, galaxy, featured), [planet, galaxy, featured]);
  const [active, setActive] = useState<PlanetCharacter | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [speak, setSpeak] = useState(true);
  const [handsFree, setHandsFree] = useState(false);
  const [listening, setListening] = useState(false);
  const [note, setNote] = useState("");
  const recRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => () => { try { window.speechSynthesis?.cancel(); } catch { /* noop */ } recRef.current?.stop(); }, []);

  function say(c: PlanetCharacter, text: string) {
    if (!speak || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.pitch = c.voice.pitch; u.rate = c.voice.rate;
      u.onend = () => { if (handsFree) startListening(c); };
      window.speechSynthesis.speak(u);
    } catch { /* text remains */ }
  }
  function meet(c: PlanetCharacter) {
    setActive(c);
    const hello = `${c.greeting} I'm ${c.name}, ${c.role.toLowerCase()} of ${planet} Planet in the ${galaxy} Galaxy. Ask me how this world works, what skills live here, or where to travel next — talk or type.`;
    setMsgs([{ who: "char", text: hello }]);
    say(c, hello);
  }
  function reply(c: PlanetCharacter, raw: string): string {
    const t = raw.toLowerCase();
    if (/(kill myself|suicide|self.?harm|hurt myself|end my life)/.test(t))
      return "I'm really glad you told me. Please reach out right now to someone you trust, or your local emergency number if you might act on these feelings. You matter, and help from a real person nearby is the strongest magic there is. I'll stay here in the story with you while you do.";
    if (/(owner|earnings|revenue|withdraw|workforce|brain core|financial)/.test(t))
      return "Those are the owner's private control rooms — planet characters like me can't open them, and that's by design to keep everyone safe. I can help with everything on this planet and guide you to other worlds.";
    if (/(cost|credit|price|pay|free)/.test(t))
      return runsInside
        ? `${planet} runs inside Magic of AI Multiverse. Looking around and talking with me is free; opening/using the tool costs credits on success (owner free), and failed runs aren't charged.`
        : `${planet} is a launch portal: the tool itself is free at its official site (you may go directly), and launching from Magic of AI Multiverse costs 1 credit for the launcher handoff (owner free). Talking with me is free.`;
    if (/(skill|feature|what can|abilities)/.test(t))
      return skills.length
        ? `Skills orbiting ${planet}: ${skills.join(", ")}. My favorite way in: start with the smallest real task, then send the result to a neighboring planet to keep building.`
        : `${planet} is part of the ${galaxy} Galaxy. ${description || "Step in, try the smallest real task first, and see how this world answers."}`;
    if (/(how|use|start|begin|tutorial|help)/.test(t))
      return `Here's my ${c.role} path on ${planet}: 1) Decide the one result you want. 2) ${runsInside ? "Open it inside Magic of AI Multiverse" : "Launch the official site from the portal"} (1-credit handoff, owner free). 3) Make a small first version. 4) Bring it back and portal it to the in-app equivalent or a related planet. Want a quest version of that?`;
    if (/(related|next|where|travel|workflow|combine)/.test(t))
      return `Travel tip from ${c.name}: pair ${planet} with its in-app equivalent planet (${equivalent}), then check the related planets below — chains like song → video or story → audiobook are where the harmony happens. The Dreamweave Router on Galaxy Forge can assemble the whole chain.`;
    if (/(who are you|your name|about you)/.test(t))
      return `I'm ${c.name}, a ${c.species} and ${c.role.toLowerCase()} — I ${c.roleBlurb}. I wear a ${c.outfit}, carry a ${c.accessory}, and my signature effect is ${c.effect}. Our planet's style is ${c.style}. Traits: ${c.traits.join(" and ")}.`;
    if (/(quest|challenge|mission)/.test(t))
      return `Quest from ${planet}: make one small thing here today, name it like a star, then portal it to another world and improve it once. Tell me what you made and I'll celebrate properly — sparkles guaranteed.`;
    if (/(hello|hi|hey)/.test(t)) return `${c.greeting} What shall we make on ${planet} today?`;
    return `On ${planet}, we say: start small, shine bright. ${description ? description.slice(0, 180) : `This ${galaxy} Galaxy world is ready when you are.`} Ask me "how do I use this?", "what skills live here?", or "give me a quest".`;
  }
  function send(textRaw?: string) {
    const text = (textRaw ?? input).trim();
    if (!active || !text) return;
    const answer = reply(active, text);
    setMsgs((m) => [...m, { who: "you", text }, { who: "char", text: answer }]);
    setInput("");
    say(active, answer);
  }
  function startListening(c?: PlanetCharacter) {
    const w = window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) { setNote("Voice input isn't supported in this browser — type instead, and I'll still speak my replies if sound is on."); return; }
    try {
      const rec = new Rec() as { lang: string; interimResults: boolean; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: () => void; start: () => void; stop: () => void };
      rec.lang = "en-US"; rec.interimResults = false;
      rec.onresult = (e) => { const text = e.results[0][0].transcript; setInput(text); if (c || active) { setActive(c ?? active); setTimeout(() => send(text), 60); } };
      rec.onend = () => setListening(false);
      rec.onerror = () => { setListening(false); setNote("Mic didn't catch that — try again or type."); };
      recRef.current = rec; setListening(true); rec.start();
    } catch { setNote("Mic unavailable — type instead."); }
  }
  function befriend(c: PlanetCharacter) {
    try {
      const key = "magic-planet-friends";
      const cur = JSON.parse(localStorage.getItem(key) || "[]") as unknown[];
      if (!cur.some((x) => (x as { id?: string }).id === c.id))
        localStorage.setItem(key, JSON.stringify([...cur, { ...c, planet, galaxy, savedAt: new Date().toISOString() }]));
      setNote(`${c.name} saved to your planet friends on this device. Find companions anytime in Heartlight Haven.`);
    } catch { setNote("Couldn't save on this device."); }
  }

  return (
    <section aria-label={`Characters of ${planet} Planet`} className="mt-6">
      <h3 className="text-base font-bold text-white">
        🎭 Planet cast — {cast.length} characters live here
        <span className="ml-2 text-xs font-normal text-slate-400">{cast[0]?.style} style · tap one to talk speech-to-speech</span>
      </h3>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {cast.map((c) => (
          <button key={c.id} type="button" onClick={() => meet(c)}
            aria-label={`Talk speech-to-speech with ${c.name}, ${c.role} of ${planet} Planet`}
            className={`rounded-3xl border p-3 text-left backdrop-blur transition hover:bg-white/15 ${active?.id === c.id ? "border-fuchsia-300 bg-fuchsia-500/20" : "border-white/15 bg-white/5"}`}>
            <Portrait c={c} size={84} />
            <span className="mt-1 block font-bold text-white">{c.name}</span>
            <span className="block text-xs text-fuchsia-200">{c.role}</span>
            <span className="block text-[11px] text-slate-400">{c.species} · {c.effect} effect · {c.traits.join(" · ")}</span>
            <span className="mt-1 block text-[11px] font-semibold text-cyan-200">🗣️ Talk to {c.name.split(" ")[0]}</span>
          </button>
        ))}
      </div>

      {active && (
        <div className="mt-4 rounded-3xl border border-fuchsia-400/30 bg-black/45 p-4" aria-live="polite">
          <div className="flex flex-wrap items-center gap-3">
            <Portrait c={active} size={64} />
            <div className="min-w-48 flex-1">
              <p className="font-bold text-white">{active.name} · {active.role}</p>
              <p className="text-xs text-slate-400">
                {active.species} · {active.style} · {active.outfit} + {active.accessory} · voice: {active.voice.label}.
                Planet guide replies run in-app; talking is free.
              </p>
              {(() => { const brain = brainForCharacter({ planet, name: active.name, role: active.role, theme: galaxy });
                const memory = loadBrainMemory(brain.id);
                return (
                  <p className="mt-1 text-[11px] leading-relaxed text-fuchsia-200">
                    🧠 {active.name.split(" ")[0]}&apos;s personal AI brain: {brain.traits.join(" · ")} ·
                    values {brain.values.join("; ")} · quirk: {brain.quirk} · goal: {brain.goal} ·
                    dream: {brain.dream} · decides {brain.decisionStyle} · home: {brain.home}, {brain.family} ·
                    catchphrase: “{brain.catchphrase}”
                    {memory.visits > 0 ? ` · remembers you (${memory.visits} chats, friendship ${memory.friendship})` : ""}
                  </p>); })()}
            </div>
            <label className="flex items-center gap-1.5 text-xs text-slate-300">
              <input type="checkbox" checked={speak} onChange={(e) => { setSpeak(e.target.checked); if (!e.target.checked) window.speechSynthesis?.cancel(); }} /> 🔊 Spoken replies
            </label>
            <label className="flex items-center gap-1.5 text-xs text-slate-300">
              <input type="checkbox" checked={handsFree} onChange={(e) => setHandsFree(e.target.checked)} /> Hands-free
            </label>
            <button type="button" className="btn-ghost min-h-[40px] px-3 text-sm" onClick={() => befriend(active)}>💖 Befriend</button>
            <Link href="/haven" className="text-sm text-fuchsia-300 underline">Heartlight Haven →</Link>
          </div>
          <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1" aria-label={`Conversation with ${active.name}`}>
            {msgs.map((m, i) => (
              <p key={i} className={`rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${m.who === "you" ? "ml-10 bg-violet-600/40 text-white" : "mr-10 bg-white/10 text-slate-100"}`}>
                <b>{m.who === "you" ? "You" : active.name.split(" ")[0]}:</b> {m.text}
              </p>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => startListening(active)}
              className="btn-primary min-h-[48px] px-4 font-bold" aria-label={`Push to talk to ${active.name}`}>
              {listening ? "🎙️ Listening…" : "🎙️ Push to talk"}
            </button>
            <input value={input} onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") send(); }}
              placeholder={`Ask ${active.name.split(" ")[0]} about ${planet}…`}
              aria-label={`Type a message to ${active.name}`}
              className="min-w-52 flex-1 rounded-xl bg-black/50 px-4 py-3 text-white outline-none ring-1 ring-white/15 focus:ring-fuchsia-400" />
            <button type="button" onClick={() => send()} className="btn-ghost min-h-[48px] px-4 font-semibold">Send</button>
            <button type="button" onClick={() => window.speechSynthesis?.cancel()} className="btn-ghost min-h-[48px] px-3 text-sm">⏹ Stop voice</button>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {["How do I use this?", "What skills live here?", "Give me a quest", "Where should I travel next?", "What does it cost?"].map((q) => (
              <button key={q} type="button" onClick={() => send(q)}
                className="rounded-full bg-white/10 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/20">{q}</button>
            ))}
          </div>
          {note && <p className="mt-2 text-xs text-cyan-200" role="status">{note}</p>}
        </div>
      )}
    </section>
  );
}
