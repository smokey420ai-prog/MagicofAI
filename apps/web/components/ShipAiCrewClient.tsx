"use client";
/* Ship AI Crew + Hologram Personal Assistant (Dec 23, 2026 5:48 PM
 * EST — James: ships where users make own AI agents with faces and
 * features like little robots; AI personal assistant for each user
 * inside their spaceship as a hologram they design).
 * Original designs only — no copied robot/assistant characters,
 * designs or names from films/games. Tier caps: Starter 3 …
 * Multiverse 1,000 agents; creation/action credits success-only,
 * no owner approval for credit-paid actions, owner-spend gate.
 * User agents/assistants NEVER access owner assistant/workforce/
 * brain/financials. Owner James: unlimited + free. */
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Card from "@/components/Card";
import { brainForCharacter } from "@/lib/characterBrain";

const BOT_BODIES = ["Hover Bot", "Wheeled Buddy", "Mini Mech", "Drone", "Crystal Bot", "Animal Bot", "Humanoid Android", "Floating Orb"];
const FACES = ["Round Eyes", "Star Eyes", "Heart Eyes", "Visor Smile", "Pixel Face", "Cat Face", "Sleepy Eyes", "Hero Mask"];
const ROLES = ["Pilot", "Engineer", "Navigator", "Researcher", "Creator", "Trader", "Medic", "Storyteller", "Quest Scout"];
const PERSONALITIES = ["Cheerful", "Calm", "Witty", "Brave", "Gentle", "Curious", "Formal Butler", "Silly"];
const VOICES = ["Bright & Quick", "Warm & Slow", "Deep & Steady", "Soft Whisper", "Robotic Beeps", "Storyteller"];
const HOLO_FORMS = ["Humanoid Guide", "Wizard-like Sage (original)", "Robot Butler", "Fairy Sprite", "Animal Spirit", "Constellation Orb", "Crystal Figure", "Star Captain"];
const HOLO_STYLES = ["Classic Blue Hologram", "Golden Light", "Nebula Swirl", "Crystal Prism", "Retro Scanlines", "Solid-Light"];
const STATIONS = ["Bridge Helm", "Engineering Bay", "Navigation Dome", "Research Lab", "Creator Studio", "Trading Post", "Med Bay", "Story Lounge", "Scout Deck"];
const BLOCKED_NAMES = ["r2", "c-3po", "c3po", "jarvis", "cortana", "wall-e", "walle", "bb-8", "data", "hal 9000", "skynet", "terminator", "optimus"];

type Agent = { name: string; body: string; face: string; role: string; personality: string; voice: string; color: string; station: string };
type Holo = { name: string; form: string; style: string; personality: string; voice: string; color: string };

const PRESET_AGENTS: Agent[] = [
  { name: "Beep Nova", body: "Hover Bot", face: "Star Eyes", role: "Navigator", personality: "Cheerful", voice: "Bright & Quick", color: "#22d3ee", station: "Navigation Dome" },
  { name: "Wrenchlet", body: "Wheeled Buddy", face: "Visor Smile", role: "Engineer", personality: "Witty", voice: "Robotic Beeps", color: "#f59e0b", station: "Engineering Bay" },
  { name: "Petal Medic", body: "Crystal Bot", face: "Heart Eyes", role: "Medic", personality: "Gentle", voice: "Soft Whisper", color: "#f472b6", station: "Med Bay" },
];

function BotPreview({ agent }: { agent: Agent }) {
  const eyes = agent.face.includes("Heart") ? "♥ ♥" : agent.face.includes("Star") ? "★ ★" : agent.face.includes("Sleepy") ? "– –" : "● ●";
  return (
    <div className="flex flex-col items-center" aria-label={`${agent.name} preview`}>
      <svg viewBox="0 0 120 120" className="h-28 w-28" role="img" aria-label={`${agent.body} with ${agent.face}`}>
        <ellipse cx="60" cy="108" rx="26" ry="5" fill="rgba(103,232,249,0.25)" />
        {agent.body === "Drone" && <><rect x="18" y="34" width="84" height="8" rx="4" fill={agent.color} opacity="0.7" /></>}
        {agent.body === "Animal Bot" && <><path d="M38 34 L46 16 L56 32 Z" fill={agent.color} /><path d="M82 34 L74 16 L64 32 Z" fill={agent.color} /></>}
        {agent.body === "Crystal Bot" && <path d="M60 10 L88 44 L74 100 L46 100 L32 44 Z" fill={agent.color} opacity="0.75" />}
        {agent.body !== "Crystal Bot" && <rect x="32" y="30" width="56" height="52" rx="18" fill={agent.color} opacity="0.9" />}
        <rect x="40" y="42" width="40" height="30" rx="12" fill="#0b1026" />
        <text x="60" y="60" textAnchor="middle" fontSize="13" fill="#a5f3fc">{eyes}</text>
        <path d="M50 67 Q60 73 70 67" stroke="#a5f3fc" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <line x1="60" y1="30" x2="60" y2="16" stroke={agent.color} strokeWidth="3" />
        <circle cx="60" cy="13" r="5" fill="#fde68a" />
        {agent.body === "Wheeled Buddy" && <><circle cx="42" cy="96" r="10" fill="#334155" /><circle cx="78" cy="96" r="10" fill="#334155" /></>}
        {agent.body === "Hover Bot" && <ellipse cx="60" cy="94" rx="22" ry="6" fill="#67e8f9" opacity="0.6" />}
        {(agent.body === "Mini Mech" || agent.body === "Humanoid Android") && <><rect x="20" y="46" width="10" height="34" rx="5" fill={agent.color} /><rect x="90" y="46" width="10" height="34" rx="5" fill={agent.color} /><rect x="44" y="84" width="10" height="20" rx="4" fill="#475569" /><rect x="66" y="84" width="10" height="20" rx="4" fill="#475569" /></>}
      </svg>
      <p className="text-xs font-bold text-white">{agent.name}</p>
      <p className="text-[10px] text-slate-300">{agent.body} · {agent.role} · {agent.station}</p>
    </div>
  );
}

export default function ShipAiCrewClient() {
  const [agents, setAgents] = useState<Agent[]>(PRESET_AGENTS);
  const [draft, setDraft] = useState<Agent>({ name: "Nova Helper", body: BOT_BODIES[0], face: FACES[0], role: ROLES[3], personality: PERSONALITIES[0], voice: VOICES[0], color: "#a78bfa", station: STATIONS[0] });
  const [holo, setHolo] = useState<Holo>({ name: "Aurora", form: HOLO_FORMS[0], style: HOLO_STYLES[0], personality: "Calm", voice: "Warm & Slow", color: "#38bdf8" });
  const [log, setLog] = useState<string[]>([]);
  const [command, setCommand] = useState("");
  const combos = useMemo(() => BOT_BODIES.length * FACES.length * ROLES.length * PERSONALITIES.length * VOICES.length * 24, []);

  useEffect(() => {
    try {
      const a = localStorage.getItem("magic-ship-agents");
      if (a) setAgents(JSON.parse(a));
      const h = localStorage.getItem("magic-holo-assistant");
      if (h) setHolo(JSON.parse(h));
    } catch { /* ignore */ }
  }, []);
  const saveAgents = (next: Agent[]) => { setAgents(next); try { localStorage.setItem("magic-ship-agents", JSON.stringify(next)); } catch { /* ignore */ } };
  const saveHolo = (next: Holo) => { setHolo(next); try { localStorage.setItem("magic-holo-assistant", JSON.stringify(next)); } catch { /* ignore */ } };
  const nameBlocked = BLOCKED_NAMES.some((b) => draft.name.toLowerCase().includes(b)) || BLOCKED_NAMES.some((b) => holo.name.toLowerCase().includes(b));

  const createAgent = () => {
    if (nameBlocked || !draft.name.trim()) return;
    saveAgents([...agents, { ...draft, station: STATIONS[ROLES.indexOf(draft.role)] || STATIONS[0] }]);
    setLog([`🤖 ${draft.name} powered on at the ${STATIONS[ROLES.indexOf(draft.role)]}! Creation = 10 credits on success (tier discounts apply, owner 0). Say hello speech-to-speech or give a task.`, ...log]);
  };
  const runCommand = () => {
    const c = command.trim(); if (!c) return;
    const reply = /planet|travel|fly|jump/i.test(c)
      ? `${holo.name} (hologram): "Plotting a mixed-universe route — app planet, then a movie world, then TV. Preview free, landing counts allowance once. Confirm?"`
      : /quest/i.test(c)
        ? `${holo.name}: "Quest log open: planet quest + mini-game ready, Three Hidden Moons clue rumor from a market citizen. Your crew is standing by."`
        : /credit|allowance|earning/i.test(c)
          ? `${holo.name}: "Briefing: check Pricing for your plan's credits/planet allowance; your own creator earnings (90/10) live in Creator Commission — private to you."`
          : `${holo.name}: "On it — I'll use your tools/studios and ask approval before anything consequential. Credit-paid actions need no owner approval."`;
    setLog([`🧑‍🚀 You: ${c}`, reply, ...log].slice(0, 8));
    setCommand("");
  };
  const speak = (text: string) => {
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.rate = holo.voice.includes("Quick") ? 1.1 : holo.voice.includes("Slow") ? 0.85 : 1;
      window.speechSynthesis.speak(u);
    } catch { /* voice optional */ }
  };
  const selectCls = "min-h-[48px] w-full rounded-2xl border border-white/15 bg-black/60 px-3 text-sm text-white";

  return (
    <div className="space-y-4">
      <Card title="🛸 Ship AI Crew — build your own little robot agents">
        <p className="text-sm text-slate-300">
          Every spaceship gets an <b className="text-white">Agent Forge aboard</b>: design AI agents with
          faces and features — {BOT_BODIES.length} robot bodies × {FACES.length} faces × {ROLES.length} crew
          roles × personalities × voices × colors = <b className="text-white">{combos.toLocaleString()}+ looks</b> before
          accessories. They live at ship stations, hover around the bridge, follow you on planets, talk
          speech-to-speech solo or as a group, and do real tasks in your tools/studios.
        </p>
        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <section aria-label="Create a robot agent" className="rounded-3xl border border-cyan-300/25 bg-cyan-500/5 p-4">
            <div className="flex items-start gap-4">
              <BotPreview agent={draft} />
              <div className="grid flex-1 gap-2 sm:grid-cols-2">
                <label className="text-xs font-bold text-slate-200">Name
                  <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    className="mt-1 min-h-[48px] w-full rounded-2xl border border-white/15 bg-black/60 px-3 text-sm text-white" aria-label="Agent name" /></label>
                <label className="text-xs font-bold text-slate-200">Robot body
                  <select value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} className={`mt-1 ${selectCls}`}>{BOT_BODIES.map((b) => <option key={b}>{b}</option>)}</select></label>
                <label className="text-xs font-bold text-slate-200">Face
                  <select value={draft.face} onChange={(e) => setDraft({ ...draft, face: e.target.value })} className={`mt-1 ${selectCls}`}>{FACES.map((f) => <option key={f}>{f}</option>)}</select></label>
                <label className="text-xs font-bold text-slate-200">Crew role
                  <select value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value })} className={`mt-1 ${selectCls}`}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select></label>
                <label className="text-xs font-bold text-slate-200">Personality
                  <select value={draft.personality} onChange={(e) => setDraft({ ...draft, personality: e.target.value })} className={`mt-1 ${selectCls}`}>{PERSONALITIES.map((p) => <option key={p}>{p}</option>)}</select></label>
                <label className="text-xs font-bold text-slate-200">Voice
                  <select value={draft.voice} onChange={(e) => setDraft({ ...draft, voice: e.target.value })} className={`mt-1 ${selectCls}`}>{VOICES.map((v) => <option key={v}>{v}</option>)}</select></label>
                <label className="text-xs font-bold text-slate-200">Shell color
                  <input type="color" value={draft.color} onChange={(e) => setDraft({ ...draft, color: e.target.value })}
                    className="mt-1 h-[48px] w-full rounded-2xl border border-white/15 bg-black/60" aria-label="Agent shell color" /></label>
              </div>
            </div>
            {nameBlocked && <p className="mt-2 text-xs font-bold text-rose-300">That name belongs to a famous film/game robot or assistant — pick your own original name.</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={createAgent} disabled={nameBlocked}
                className="btn-primary min-h-[52px] px-4 text-sm font-bold disabled:opacity-40">
                🤖 Power on agent · 10 credits on success (owner free)
              </button>
              <button type="button" onClick={() => setDraft({ ...draft, body: BOT_BODIES[Math.floor(Math.random() * BOT_BODIES.length)], face: FACES[Math.floor(Math.random() * FACES.length)], role: ROLES[Math.floor(Math.random() * ROLES.length)] })}
                className="btn-ghost min-h-[52px] px-4 text-sm">🎲 Randomize</button>
            </div>
            <p className="mt-2 text-[11px] text-slate-400">
              Agent caps by plan: Starter 3 · Creator 20 · Pro 50 · Studio 200 · Universe 500 ·
              Multiverse 1,000 · owner unlimited free. Tasks cost credits on success only; your agents
              use only your memory/tools (tenant-isolated) and can never reach owner systems.
              Designs can be sold in the creator marketplace 90/10 with moderation.
            </p>
          </section>
          <section aria-label="Your ship crew at stations" className="rounded-3xl border border-white/10 bg-black/40 p-4">
            <p className="text-sm font-black text-white">🚀 Your crew aboard ({agents.length})</p>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {agents.map((a, i) => (
                <div key={`${a.name}-${i}`} className="rounded-2xl border border-white/10 bg-white/5 p-2">
                  <BotPreview agent={a} />
                  <button type="button" onClick={() => { speak(`Hi! I'm ${a.name}, your ${a.role}. Ready at the ${a.station}!`); setLog([`🤖 ${a.name} (${a.role}, ${a.personality.toLowerCase()}): "Ready at the ${a.station} — give me a task or take me planet-side!"`, ...log].slice(0, 8)); }}
                    className="btn-ghost mt-1 min-h-[40px] w-full px-2 text-[11px]">💬 Talk</button>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-slate-400">
              Crew stations: {STATIONS.join(" · ")}. Agents walk/hover the bridge and rooms, join
              avatar + companion group talk, and scout quests. Full agent brains run through Familiar
              Forge / My Realm — this forge designs their bodies, faces and ship roles.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Link href="/my-realm" className="btn-ghost inline-flex min-h-[48px] items-center px-4 text-sm">👑 My Realm — agent team &amp; memory</Link>
              <Link href="/starquest#shipyard" className="btn-ghost inline-flex min-h-[48px] items-center px-4 text-sm">🛠️ Shipyard — 50 ships + build your own</Link>
            </div>
          </section>
        </div>
      </Card>
      <Card title="✨ Hologram Personal Assistant — your assistant, your design, aboard your ship">
        <div className="grid gap-3 lg:grid-cols-2">
          <section aria-label="Customize hologram assistant" className="rounded-3xl border border-sky-300/25 bg-sky-500/5 p-4">
            <div className="flex items-start gap-4">
              <div className="flex flex-col items-center" aria-label="Hologram preview">
                <svg viewBox="0 0 120 140" className="h-36 w-28" role="img" aria-label={`${holo.form} hologram in ${holo.style}`}>
                  <ellipse cx="60" cy="130" rx="30" ry="6" fill={holo.color} opacity="0.35" />
                  <circle cx="60" cy="38" r="20" fill={holo.color} opacity="0.55" />
                  <path d="M60 58 C38 72 34 104 42 126 L78 126 C86 104 82 72 60 58Z" fill={holo.color} opacity="0.4" />
                  <circle cx="53" cy="36" r="3" fill="#fff" /><circle cx="67" cy="36" r="3" fill="#fff" />
                  <path d="M52 46 Q60 52 68 46" stroke="#fff" strokeWidth="2.5" fill="none" strokeLinecap="round" />
                  {holo.style.includes("Scanlines") && [70, 84, 98, 112].map((y) => <line key={y} x1="36" y1={y} x2="84" y2={y} stroke="#fff" strokeWidth="1" opacity="0.5" />)}
                  {holo.form.includes("Fairy") && <><ellipse cx="30" cy="70" rx="16" ry="7" fill={holo.color} opacity="0.5" transform="rotate(-24 30 70)" /><ellipse cx="90" cy="70" rx="16" ry="7" fill={holo.color} opacity="0.5" transform="rotate(24 90 70)" /></>}
                  {holo.form.includes("Wizard") && <path d="M38 30 L60 2 L82 30 Q60 20 38 30Z" fill={holo.color} opacity="0.8" />}
                  {holo.form.includes("Orb") && <><circle cx="60" cy="66" r="30" fill="none" stroke={holo.color} strokeWidth="2" opacity="0.7" /><circle cx="34" cy="50" r="3" fill="#fff" /><circle cx="88" cy="82" r="3" fill="#fff" /></>}
                </svg>
                <p className="text-xs font-bold" style={{ color: holo.color }}>{holo.name}</p>
                <p className="text-[10px] text-slate-300">{holo.form} · {holo.style}</p>
              </div>
              <div className="grid flex-1 gap-2 sm:grid-cols-2">
                <label className="text-xs font-bold text-slate-200">Assistant name
                  <input value={holo.name} onChange={(e) => saveHolo({ ...holo, name: e.target.value })}
                    className="mt-1 min-h-[48px] w-full rounded-2xl border border-white/15 bg-black/60 px-3 text-sm text-white" aria-label="Hologram assistant name" /></label>
                <label className="text-xs font-bold text-slate-200">Hologram form
                  <select value={holo.form} onChange={(e) => saveHolo({ ...holo, form: e.target.value })} className={`mt-1 ${selectCls}`}>{HOLO_FORMS.map((f) => <option key={f}>{f}</option>)}</select></label>
                <label className="text-xs font-bold text-slate-200">Projection style
                  <select value={holo.style} onChange={(e) => saveHolo({ ...holo, style: e.target.value })} className={`mt-1 ${selectCls}`}>{HOLO_STYLES.map((s) => <option key={s}>{s}</option>)}</select></label>
                <label className="text-xs font-bold text-slate-200">Personality
                  <select value={holo.personality} onChange={(e) => saveHolo({ ...holo, personality: e.target.value })} className={`mt-1 ${selectCls}`}>{PERSONALITIES.map((p) => <option key={p}>{p}</option>)}</select></label>
                <label className="text-xs font-bold text-slate-200">Voice
                  <select value={holo.voice} onChange={(e) => saveHolo({ ...holo, voice: e.target.value })} className={`mt-1 ${selectCls}`}>{VOICES.map((v) => <option key={v}>{v}</option>)}</select></label>
                <label className="text-xs font-bold text-slate-200">Light color
                  <input type="color" value={holo.color} onChange={(e) => saveHolo({ ...holo, color: e.target.value })}
                    className="mt-1 h-[48px] w-full rounded-2xl border border-white/15 bg-black/60" aria-label="Hologram light color" /></label>
              </div>
            </div>
            {(() => { const brain = brainForCharacter({ planet: "Your Spaceship", name: holo.name || "Aurora", role: "hologram personal assistant", personality: holo.personality, theme: "ship command, travel, quests, tools" });
              return (
                <p className="mt-2 rounded-2xl border border-cyan-300/25 bg-cyan-500/5 p-3 text-[11px] leading-relaxed text-cyan-100">
                  🧠 {holo.name || "Your assistant"}&apos;s personal AI brain — customized by you above
                  (name, form, personality, voice) and completed by their brain profile: {brain.traits.join(" · ")} ·
                  values {brain.values.join("; ")} · quirk: {brain.quirk} · goal: {brain.goal} ·
                  decides {brain.decisionStyle} · catchphrase: “{brain.catchphrase}”. Every robot agent
                  likewise carries its own brain seeded from its name, role and personality. Personal
                  brains never access owner finances/users/systems.
                </p>); })()}
            <p className="mt-2 text-[11px] text-slate-400">
              Look like whatever you want — face, outfit, colors, projection. Same assistant across ship,
              planets and studios (My Realm integration), memory under your control (view/forget/export).
              Owner's hologram + agents unlimited free; user assistants have no path to owner systems.
            </p>
          </section>
          <section aria-label="Talk to hologram assistant" className="rounded-3xl border border-white/10 bg-black/40 p-4">
            <p className="text-sm font-black text-white">🎙️ Command your ship by talking to {holo.name}</p>
            <p className="mt-1 text-xs text-slate-300">
              Travel, planet search, quests, tools/studios, library, reminders, briefings (credits,
              allowance, quests, creations, your own creator earnings). Approvals before consequential
              actions; group talk with avatar + companion + crew.
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {["Fly me to a TV planet", "What's my next quest?", "Brief me on credits", "Open a music studio"].map((q) => (
                <button key={q} type="button" onClick={() => setCommand(q)} className="min-h-[40px] rounded-full border border-white/15 bg-white/5 px-3 text-[11px] font-semibold text-slate-100">{q}</button>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <input value={command} onChange={(e) => setCommand(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && runCommand()}
                placeholder={`Talk to ${holo.name}…`} aria-label="Hologram assistant command"
                className="min-h-[52px] flex-1 rounded-2xl border border-white/15 bg-black/60 px-3 text-sm text-white" />
              <button type="button" onClick={runCommand} className="btn-primary min-h-[52px] px-4 text-sm font-bold">Send</button>
              <button type="button" onClick={() => speak(`Hello explorer, I'm ${holo.name}, your hologram assistant. Where shall we fly?`)}
                className="btn-ghost min-h-[52px] px-4 text-sm">🔊 Voice</button>
            </div>
            <div className="mt-2 space-y-1" aria-live="polite">
              {log.map((l, i) => <p key={i} className="rounded-2xl border border-white/10 bg-white/5 p-2 text-xs text-slate-200">{l}</p>)}
            </div>
          </section>
        </div>
      </Card>
    </div>
  );
}
