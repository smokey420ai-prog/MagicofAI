"use client";
/* Orbit Life (Dec 23, 2026 feature-gap cycle) — life, learning &
 * planning world. Original Magic of AI Multiverse name/UI/copy/code.
 * Everything here is deterministic local logic (no fake AI): goals,
 * habits, journal, planner, tutor, meeting notes, second brain,
 * automation recipes, journey planner, family starship and a
 * what-if simulator. Data lives in localStorage on this device.
 * Local generations (life plan, tutor pack, meeting pack, journey
 * plan, simulation run) charge 1 credit via the Workbench/Wonder
 * Tools charge pattern (orbit-* ids, owner free, idempotent) only
 * after input validation and a successful local computation —
 * empty/failed runs and manual tracking are never charged.
 * Optional Gody AI lane uses chatAssistant with honest fallback. */
import { useEffect, useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import { chatAssistant } from "@/lib/api";
import { godPost } from "@/lib/god";

const TABS = [
  ["life", "🌌 Life OS"],
  ["tutor", "🎓 Tutor Orbit"],
  ["meeting", "🌙 Meeting Moon"],
  ["brain", "🧠 Knowledge Nebula"],
  ["recipes", "🛤️ Starlane Recipes"],
  ["journey", "🧭 Journey Planner"],
  ["family", "🚀 Family Starship"],
  ["sim", "🔮 What-If Simulator"],
] as const;
type Tab = (typeof TABS)[number][0];
type ChargeFn = (tool: string) => Promise<boolean>;
type AiFn = (p: string) => Promise<string>;
type MsgFn = (s: string) => void;

const IN = "w-full rounded-lg bg-black/40 px-3 py-2 text-slate-100 outline-none ring-1 ring-white/10 focus:ring-violet-500";
const BTN = "rounded-lg bg-violet-600 px-4 py-2 font-semibold text-white disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-violet-300";
const GHOST = "rounded-lg bg-white/10 px-3 py-1.5 text-sm text-white hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-violet-300";
const OUT = "mt-3 max-h-[32rem] overflow-auto whitespace-pre-wrap rounded-2xl bg-black/40 p-4 text-sm leading-relaxed text-slate-100 ring-1 ring-white/10";

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : lo));
const money = (n: number) => n.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const dateKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function download(name: string, content: string, type = "text/plain") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function copyText(text: string, setMsg: MsgFn) {
  try { await navigator.clipboard.writeText(text); setMsg("Copied to clipboard."); }
  catch { setMsg("Copy was blocked by the browser — select the text and copy it manually."); }
}

/** localStorage-backed state; loads after mount (no SSR mismatch),
 *  never overwrites saved data with the initial value. */
function useLocal<T>(key: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const [v, setV] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try { const raw = localStorage.getItem(key); if (raw) setV(JSON.parse(raw) as T); } catch { /* fresh */ }
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage full */ }
  }, [key, v, ready]);
  return [v, setV];
}

function Field({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block text-sm text-slate-300 ${className}`}>
      <span className="mb-1 block font-semibold text-slate-200">{label}</span>
      {children}
    </label>
  );
}
function Output({ text, name, setMsg }: { text: string; name: string; setMsg: MsgFn }) {
  if (!text) return null;
  return (
    <div>
      <div className={OUT} tabIndex={0} aria-label="Generated result">{text}</div>
      <div className="mt-2 flex flex-wrap gap-2">
        <button className={GHOST} onClick={() => download(name, text)}>⬇ Export</button>
        <button className={GHOST} onClick={() => copyText(text, setMsg)}>📋 Copy</button>
      </div>
    </div>
  );
}
function Portal({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="text-violet-300 underline underline-offset-2 hover:text-violet-200">{children}</Link>;
}

const STOP = new Set("the a an and or but if then else of at by for with about into through after over between out against during without before under around among is are was were be been being have has had do does did will would shall should can could may might must i you he she it we they this that these those as to in on from not no yes so than too very just also more most other some such only own same don should now".split(" "));
function keywords(text: string, n = 12): string[] {
  const freq = new Map<string, number>();
  for (const w of text.toLowerCase().match(/[a-z][a-z'-]{2,}/g) || []) {
    if (!STOP.has(w)) freq.set(w, (freq.get(w) || 0) + 1);
  }
  return Array.from(freq.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n).map(([w]) => w);
}
function sentencesOf(text: string): string[] {
  return text.replace(/\r/g, "").split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.replace(/^[-*#>\s]+/, "").trim()).filter((s) => s.length >= 12);
}
/** Deterministic seeded RNG (mulberry32) so simulations are repeatable. */
function seeded(seed: number) {
  let a = (Math.floor(Math.abs(seed)) || 1) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  return sorted[clamp(Math.floor((p / 100) * sorted.length), 0, sorted.length - 1)];
}

export default function LifeWorldClient() {
  const [tab, setTab] = useState<Tab>("life");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function charge(tool: string): Promise<boolean> {
    const key = `orbit:${tool}:${Date.now()}:${Math.random().toString(36).slice(2, 10)}`;
    const r = await godPost<{ ok: boolean; credits_charged: number }>(
      "tools/real-tool/charge", { tool, idempotency_key: key }, true);
    if (r.live && r.data?.ok) {
      setMsg(r.data.credits_charged > 0 ? "1 credit charged for this run." : "Owner/free: 0 credits charged.");
      return true;
    }
    setMsg(`${r.error || "Could not charge credits — sign in / check balance, then retry."} Nothing was charged and nothing was generated.`);
    return false;
  }
  async function ai(prompt: string): Promise<string> {
    setBusy(true);
    try {
      const r = await chatAssistant(prompt, []);
      const reply = (r.reply || "").trim();
      if (!reply || r.brain?.stub) {
        setMsg("Your avatar assistant's AI lane is unavailable right now — the local Orbit Life result still works and nothing extra was charged.");
        return "";
      }
      return reply;
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Orbit Life tools">
        {TABS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={`min-h-11 rounded-full px-4 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-violet-300 ${tab === id ? "bg-violet-600 text-white" : "bg-white/10 text-slate-300 hover:bg-white/20"}`}>
            {label}
          </button>
        ))}
      </div>
      {msg && <p className="rounded-lg bg-violet-500/15 px-4 py-2 text-sm text-violet-200" role="status" aria-live="polite">{msg}</p>}
      <div role="tabpanel">
        {tab === "life" && <LifeOsTab charge={charge} setMsg={setMsg} />}
        {tab === "tutor" && <TutorTab charge={charge} ai={ai} busy={busy} setMsg={setMsg} />}
        {tab === "meeting" && <MeetingTab charge={charge} setMsg={setMsg} />}
        {tab === "brain" && <BrainTab setMsg={setMsg} />}
        {tab === "recipes" && <RecipesTab setMsg={setMsg} />}
        {tab === "journey" && <JourneyTab charge={charge} setMsg={setMsg} />}
        {tab === "family" && <FamilyTab charge={charge} setMsg={setMsg} />}
        {tab === "sim" && <SimTab charge={charge} setMsg={setMsg} />}
      </div>
      <p className="text-xs text-slate-500">
        Orbit Life runs inside Magic of AI Multiverse. Manual tracking — goals, habits, journal, day planner, notes,
        recipes and family settings — is free and saved on this device only. Local generations (life plan,
        tutor pack, explain prompt, meeting pack, journey plan, family pack, simulation) cost 1 credit on success; owner always free.
        Optional avatar assistant AI help uses the normal chat cost. Export anything you want to keep beyond this device.
      </p>
    </div>
  );
}

/* ================= Life OS ================= */
type Milestone = { id: string; text: string; done: boolean };
type Goal = { id: string; title: string; why: string; milestones: Milestone[] };
type Habit = { id: string; name: string; days: Record<string, boolean> };
type JournalEntry = { id: string; at: string; mood: string; prompt: string; text: string };
type Block = { id: string; time: string; title: string; mins: number };

const PROMPTS = [
  "What is one small win from today, and what made it happen?",
  "What is taking up the most space in your mind right now? Name it plainly.",
  "What would tomorrow-you thank today-you for doing?",
  "Describe a moment today you want to remember in a year.",
  "What did you learn today — about the world, or about yourself?",
  "What is one thing you can let go of before sleep?",
  "Who helped you recently, and how could you return the favor?",
  "What does your ideal ordinary day look like, hour by hour?",
  "What are you avoiding, and what is the smallest first step into it?",
  "Write a kind note to yourself as if to a good friend.",
  "What surprised you today?",
  "If money and fear were quiet for one day, what would you try?",
];
const MOODS = ["😀 Great", "🙂 Good", "😐 Okay", "😔 Low", "😖 Stressed", "🤩 Excited", "😴 Tired", "🧘 Calm"];

function LifeOsTab({ charge, setMsg }: { charge: ChargeFn; setMsg: MsgFn }) {
  const [goals, setGoals] = useLocal<Goal[]>("moa-orbit-goals", []);
  const [habits, setHabits] = useLocal<Habit[]>("moa-orbit-habits", []);
  const [journal, setJournal] = useLocal<JournalEntry[]>("moa-orbit-journal", []);
  const [blocks, setBlocks] = useLocal<Block[]>("moa-orbit-blocks", []);
  const [days, setDays] = useState<string[]>([]);
  const [planDate, setPlanDate] = useState("");
  useEffect(() => {
    const out: string[] = [];
    for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); out.push(dateKey(d)); }
    setDays(out); setPlanDate(dateKey(new Date()));
  }, []);

  const [gTitle, setGTitle] = useState(""); const [gWhy, setGWhy] = useState(""); const [gMiles, setGMiles] = useState("");
  const [habitName, setHabitName] = useState("");
  const [mood, setMood] = useState(MOODS[1]); const [promptIdx, setPromptIdx] = useState(0); const [entry, setEntry] = useState("");
  const [bTime, setBTime] = useState("09:00"); const [bTitle, setBTitle] = useState(""); const [bMins, setBMins] = useState(60);
  const [focus, setFocus] = useState(""); const [weeks, setWeeks] = useState(8); const [mins, setMins] = useState(30);
  const [level, setLevel] = useState("starting out"); const [obstacle, setObstacle] = useState("");
  const [plan, setPlan] = useState("");

  function addGoal() {
    if (!gTitle.trim()) { setMsg("Give the goal a title first."); return; }
    const milestones = gMiles.split("\n").map((s) => s.trim()).filter(Boolean)
      .map((text) => ({ id: uid(), text, done: false }));
    setGoals((g) => [{ id: uid(), title: gTitle.trim(), why: gWhy.trim(), milestones }, ...g]);
    setGTitle(""); setGWhy(""); setGMiles(""); setMsg("Goal saved on this device (free).");
  }
  function streak(h: Habit): number {
    let n = 0; const d = new Date();
    if (!h.days[dateKey(d)]) d.setDate(d.getDate() - 1);
    while (h.days[dateKey(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  async function makePlan() {
    const f = focus.trim();
    if (!f) { setMsg("Name your focus first — empty runs are never charged."); return; }
    const w = clamp(Math.round(weeks), 1, 52), m = clamp(Math.round(mins), 5, 480);
    const learn = Math.max(5, Math.round(m * 0.5)), practice = Math.max(5, Math.round(m * 0.35));
    const review = Math.max(0, m - learn - practice);
    const phase = (i: number) =>
      i <= Math.ceil(w * 0.25) ? "Foundation — learn the basics, keep it easy enough to repeat daily"
      : i <= Math.ceil(w * 0.6) ? "Build — add difficulty/volume a little each week, track what works"
      : i <= Math.ceil(w * 0.85) ? "Deepen — focus on your weakest spot, teach or show someone what you know"
      : "Review & celebrate — test yourself, tidy notes, plan the next orbit";
    const lines = [
      `🪐 ORBIT LIFE PLAN — ${f}`,
      `Starting point: ${level} · ${w} week${w > 1 ? "s" : ""} · ${m} min/day (${learn} learn / ${practice} practice / ${review} review)`,
      obstacle.trim() ? `Watch-out: ${obstacle.trim()} → shrink the session on hard days instead of skipping; a 5-minute version still counts.` : "",
      "",
      ...Array.from({ length: w }, (_, i) => {
        const wk = i + 1;
        return `Week ${wk}: ${phase(wk)}${wk % 4 === 0 || wk === w ? `\n   ★ Checkpoint: measure progress on "${f}", write 3 lines in your journal, adjust next weeks.` : ""}${wk % 2 === 0 ? "\n   ↺ Spaced review: revisit week " + (wk - 1) + " material before new material." : ""}`;
      }),
      "",
      `Daily loop: ${learn} min learn → ${practice} min practice → ${review} min review/journal. Tick it in the habit grid above.`,
      "This plan was built locally from your inputs — adjust freely; it is guidance, not a guarantee.",
    ].filter(Boolean).join("\n");
    if (!(await charge("orbit-life"))) return;
    setPlan(lines);
  }
  function exportIcs() {
    if (!blocks.length || !planDate) { setMsg("Add at least one time block first."); return; }
    const escIcs = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
    const stamp = (time: string, addMins: number) => {
      const [h, mi] = time.split(":").map(Number);
      const d = new Date(`${planDate}T00:00:00`); d.setHours(h || 0, (mi || 0) + addMins, 0, 0);
      return `${dateKey(d).replace(/-/g, "")}T${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}00`;
    };
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Magic of AI Multiverse//Orbit Life//EN",
      ...[...blocks].sort((a, b) => a.time.localeCompare(b.time)).flatMap((b) => [
        "BEGIN:VEVENT", `UID:${b.id}@orbit-life`, `DTSTART:${stamp(b.time, 0)}`, `DTEND:${stamp(b.time, b.mins)}`,
        `SUMMARY:${escIcs(b.title)}`, "END:VEVENT",
      ]), "END:VCALENDAR"].join("\r\n");
    download(`orbit-life-${planDate}.ics`, ics, "text/calendar");
    setMsg("Calendar file exported — import it into any calendar app.");
  }
  const sortedBlocks = [...blocks].sort((a, b) => a.time.localeCompare(b.time));

  return (
    <div className="space-y-6">
      <Card title="🎯 Goals & milestones" sub="Free, saved on this device. One milestone per line.">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Goal title"><input className={IN} value={gTitle} onChange={(e) => setGTitle(e.target.value)} placeholder="e.g. Launch my first product" /></Field>
          <Field label="Why it matters"><input className={IN} value={gWhy} onChange={(e) => setGWhy(e.target.value)} placeholder="Your reason, in your words" /></Field>
          <Field label="Milestones (one per line)" className="sm:col-span-2">
            <textarea className={IN} rows={3} value={gMiles} onChange={(e) => setGMiles(e.target.value)} placeholder={"Research 3 competitors\nBuild a first version\nShow it to 5 people"} />
          </Field>
        </div>
        <button className={`${BTN} mt-3`} onClick={addGoal}>Add goal</button>
        <div className="mt-4 space-y-3">
          {goals.map((g) => {
            const done = g.milestones.filter((m) => m.done).length;
            const pct = g.milestones.length ? Math.round((done / g.milestones.length) * 100) : 0;
            return (
              <div key={g.id} className="rounded-xl bg-white/5 p-4 ring-1 ring-white/10">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div><p className="font-semibold text-white">{g.title}</p>{g.why && <p className="text-sm text-slate-400">{g.why}</p>}</div>
                  <button className={GHOST} aria-label={`Delete goal ${g.title}`} onClick={() => setGoals((x) => x.filter((y) => y.id !== g.id))}>Delete</button>
                </div>
                <div className="mt-2 h-2 rounded-full bg-white/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${g.title} progress`}>
                  <div className="h-2 rounded-full bg-violet-500" style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-1 text-xs text-slate-400">{done}/{g.milestones.length} milestones · {pct}%</p>
                <ul className="mt-2 space-y-1">
                  {g.milestones.map((m) => (
                    <li key={m.id}>
                      <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-200">
                        <input type="checkbox" checked={m.done} className="h-4 w-4 accent-violet-500"
                          onChange={() => setGoals((x) => x.map((y) => y.id === g.id ? { ...y, milestones: y.milestones.map((z) => z.id === m.id ? { ...z, done: !z.done } : z) } : y))} />
                        <span className={m.done ? "line-through opacity-60" : ""}>{m.text}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
          {!goals.length && <p className="text-sm text-slate-400">No goals yet — add your first one above.</p>}
        </div>
      </Card>

      <Card title="🪐 Life plan generator" sub="1 credit on success (owner free). Built locally from your inputs — no fake AI.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Focus"><input className={IN} value={focus} onChange={(e) => setFocus(e.target.value)} placeholder="e.g. Learn piano, get fit, grow my shop" /></Field>
          <Field label="Weeks"><input className={IN} type="number" min={1} max={52} value={weeks} onChange={(e) => setWeeks(Number(e.target.value))} /></Field>
          <Field label="Minutes per day"><input className={IN} type="number" min={5} max={480} value={mins} onChange={(e) => setMins(Number(e.target.value))} /></Field>
          <Field label="Starting point">
            <select className={IN} value={level} onChange={(e) => setLevel(e.target.value)}>
              {["starting out", "some experience", "intermediate", "advanced, refining"].map((o) => <option key={o}>{o}</option>)}
            </select>
          </Field>
          <Field label="Biggest obstacle (optional)" className="sm:col-span-2">
            <input className={IN} value={obstacle} onChange={(e) => setObstacle(e.target.value)} placeholder="e.g. I quit after week two" />
          </Field>
        </div>
        <button className={`${BTN} mt-3`} onClick={makePlan}>Generate life plan · 1 credit</button>
        <Output text={plan} name="orbit-life-plan.txt" setMsg={setMsg} />
      </Card>

      <Card title="🔥 Habits — last 7 days" sub="Free. Tap a day to tick it off; streaks count back from today (or yesterday).">
        <div className="flex flex-wrap gap-2">
          <input className={`${IN} min-w-48 flex-1`} value={habitName} onChange={(e) => setHabitName(e.target.value)}
            placeholder="New habit, e.g. Read 10 pages" aria-label="New habit name"
            onKeyDown={(e) => { if (e.key === "Enter" && habitName.trim()) { setHabits((h) => [...h, { id: uid(), name: habitName.trim(), days: {} }]); setHabitName(""); } }} />
          <button className={BTN} onClick={() => { if (!habitName.trim()) { setMsg("Name the habit first."); return; } setHabits((h) => [...h, { id: uid(), name: habitName.trim(), days: {} }]); setHabitName(""); }}>Add habit</button>
        </div>
        <div className="mt-4 space-y-3 overflow-x-auto">
          {habits.map((h) => {
            const weekDone = days.filter((d) => h.days[d]).length;
            return (
              <div key={h.id} className="flex min-w-[34rem] items-center gap-3 rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
                <div className="w-36 shrink-0">
                  <p className="truncate font-semibold text-white" title={h.name}>{h.name}</p>
                  <p className="text-xs text-slate-400">🔥 {streak(h)}-day streak · {weekDone}/7 this week</p>
                </div>
                <div className="flex gap-1.5" role="group" aria-label={`${h.name} last 7 days`}>
                  {days.map((d) => (
                    <button key={d} aria-pressed={!!h.days[d]} aria-label={`${h.name} on ${d}`}
                      title={d}
                      onClick={() => setHabits((x) => x.map((y) => y.id === h.id ? { ...y, days: { ...y.days, [d]: !y.days[d] } } : y))}
                      className={`flex h-11 w-11 flex-col items-center justify-center rounded-lg text-[10px] focus:outline-none focus:ring-2 focus:ring-violet-300 ${h.days[d] ? "bg-violet-600 text-white" : "bg-white/10 text-slate-400 hover:bg-white/20"}`}>
                      <span>{new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: "narrow" })}</span>
                      <span className="text-xs font-bold">{Number(d.slice(8))}</span>
                    </button>
                  ))}
                </div>
                <button className={GHOST} aria-label={`Delete habit ${h.name}`} onClick={() => setHabits((x) => x.filter((y) => y.id !== h.id))}>✕</button>
              </div>
            );
          })}
          {!habits.length && <p className="text-sm text-slate-400">No habits yet — small and daily beats big and rare.</p>}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="📓 Journal" sub="Free and private — entries never leave this device unless you export them.">
          <p className="rounded-lg bg-violet-500/10 px-3 py-2 text-sm text-violet-200">💭 {PROMPTS[promptIdx % PROMPTS.length]}</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Mood">
              <select className={IN} value={mood} onChange={(e) => setMood(e.target.value)}>
                {MOODS.map((m) => <option key={m}>{m}</option>)}
              </select>
            </Field>
            <div className="flex items-end"><button className={GHOST} onClick={() => setPromptIdx((i) => i + 1)}>↻ Another prompt</button></div>
          </div>
          <Field label="Entry" className="mt-3">
            <textarea className={IN} rows={4} value={entry} onChange={(e) => setEntry(e.target.value)} placeholder="Write freely — nobody grades a journal." />
          </Field>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className={BTN} onClick={() => {
              if (!entry.trim()) { setMsg("Write something first — even one honest line counts."); return; }
              setJournal((j) => [{ id: uid(), at: new Date().toLocaleString(), mood, prompt: PROMPTS[promptIdx % PROMPTS.length], text: entry.trim() }, ...j]);
              setEntry(""); setMsg("Journal entry saved on this device.");
            }}>Save entry</button>
            <button className={GHOST} disabled={!journal.length}
              onClick={() => download("orbit-life-journal.md", journal.map((j) => `## ${j.at} — ${j.mood}\n\n> ${j.prompt}\n\n${j.text}`).join("\n\n---\n\n"), "text/markdown")}>
              ⬇ Export journal (.md)
            </button>
          </div>
          <ul className="mt-4 max-h-72 space-y-3 overflow-auto">
            {journal.map((j) => (
              <li key={j.id} className="rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs text-slate-400">{j.at} · {j.mood}</p>
                  <button className="text-xs text-slate-400 hover:text-white" aria-label="Delete journal entry"
                    onClick={() => setJournal((x) => x.filter((y) => y.id !== j.id))}>Delete</button>
                </div>
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-200">{j.text}</p>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="🗓️ Day planner" sub="Free. Build time blocks, then export to your calendar (.ics) or as text.">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Date"><input className={IN} type="date" value={planDate} onChange={(e) => setPlanDate(e.target.value)} /></Field>
            <Field label="Start time"><input className={IN} type="time" value={bTime} onChange={(e) => setBTime(e.target.value)} /></Field>
            <Field label="Block title"><input className={IN} value={bTitle} onChange={(e) => setBTitle(e.target.value)} placeholder="e.g. Deep work, Gym, Family dinner" /></Field>
            <Field label="Minutes"><input className={IN} type="number" min={5} max={720} step={5} value={bMins} onChange={(e) => setBMins(Number(e.target.value))} /></Field>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className={BTN} onClick={() => {
              if (!bTitle.trim() || !bTime) { setMsg("Give the block a title and a start time."); return; }
              setBlocks((b) => [...b, { id: uid(), time: bTime, title: bTitle.trim(), mins: clamp(Math.round(bMins), 5, 720) }]);
              setBTitle("");
            }}>Add block</button>
            <button className={GHOST} onClick={exportIcs}>⬇ Export .ics</button>
            <button className={GHOST} disabled={!blocks.length}
              onClick={() => download(`orbit-life-day-${planDate}.txt`,
                `Orbit Life day plan — ${planDate}\n\n` + sortedBlocks.map((b) => `${b.time}  ${b.title} (${b.mins} min)`).join("\n"))}>
              ⬇ Export text
            </button>
          </div>
          <ul className="mt-4 space-y-2">
            {sortedBlocks.map((b) => (
              <li key={b.id} className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2 ring-1 ring-white/10">
                <span className="font-mono text-sm text-violet-300">{b.time}</span>
                <span className="flex-1 text-sm text-slate-100">{b.title}</span>
                <span className="text-xs text-slate-400">{b.mins} min</span>
                <button className="text-xs text-slate-400 hover:text-white" aria-label={`Delete block ${b.title}`}
                  onClick={() => setBlocks((x) => x.filter((y) => y.id !== b.id))}>Delete</button>
              </li>
            ))}
            {!blocks.length && <p className="text-sm text-slate-400">No blocks yet. Tip: plan the big rock first, then fill around it.</p>}
          </ul>
          {!!blocks.length && <p className="mt-2 text-xs text-slate-400">Planned: {blocks.reduce((s, b) => s + b.mins, 0)} minutes across {blocks.length} blocks.</p>}
        </Card>
      </div>
    </div>
  );
}

/* ================= Tutor Orbit ================= */
type QuizItem = { q: string; options: string[]; answer: string; kind: string };

function buildQuiz(notes: string, topic: string): QuizItem[] {
  const items: QuizItem[] = [];
  // Definition lines ("Term: meaning") make the cleanest MCQs.
  const defs = notes.split("\n").map((l) => l.match(/^\s*[-*]?\s*([^:—-]{2,60})\s*[:—]\s*(.{8,})$/))
    .filter((m): m is RegExpMatchArray => !!m).map((m) => ({ term: m[1].trim(), def: m[2].trim() }));
  defs.slice(0, 8).forEach((d, i) => {
    const others = defs.filter((x) => x.term !== d.term).map((x) => x.def);
    const distract = [0, 1, 2].map((k) => others[(i + k) % Math.max(1, others.length)]).filter(Boolean);
    const options = [...distract.slice(0, 3), d.def];
    const rot = options.length ? i % options.length : 0;
    items.push({
      kind: "Definition MCQ",
      q: `What does “${d.term}” mean${topic ? ` in ${topic}` : ""}?`,
      options: [...options.slice(rot), ...options.slice(0, rot)],
      answer: d.def,
    });
  });
  // Cloze from sentences: blank the most distinctive keyword.
  const kws = keywords(notes, 24);
  for (const s of sentencesOf(notes)) {
    if (items.length >= 12) break;
    const lower = s.toLowerCase();
    const kw = kws.find((k) => lower.includes(k) && k.length >= 4);
    if (!kw) continue;
    const blanked = s.replace(new RegExp(`\\b${kw}\\b`, "i"), "_____");
    if (blanked === s) continue;
    const distract = kws.filter((k) => k !== kw).slice(0, 3);
    if (distract.length < 2) continue;
    const options = [...distract, kw];
    const rot = items.length % options.length;
    items.push({
      kind: "Cloze MCQ",
      q: `Fill the blank: ${blanked}`,
      options: [...options.slice(rot), ...options.slice(0, rot)],
      answer: kw,
    });
  }
  return items;
}

function TutorTab({ charge, ai, busy, setMsg }: { charge: ChargeFn; ai: AiFn; busy: boolean; setMsg: MsgFn }) {
  const [topic, setTopic] = useState(""); const [notes, setNotes] = useState("");
  const [level, setLevel] = useState("school"); const [days, setDays] = useState(7); const [mins, setMins] = useState(45);
  const [plan, setPlan] = useState(""); const [socratic, setSocratic] = useState("");
  const [quiz, setQuiz] = useState<QuizItem[]>([]);
  const [picked, setPicked] = useState<Record<number, string>>({}); const [checked, setChecked] = useState(false);
  const [audience, setAudience] = useState("I'm 5"); const [explainPrompt, setExplainPrompt] = useState("");
  const [aiOut, setAiOut] = useState("");

  async function generate() {
    const t = topic.trim(), n = notes.trim();
    if (!t && n.length < 40) { setMsg("Add a topic, or paste at least a few sentences of notes — empty runs are never charged."); return; }
    const d = clamp(Math.round(days), 1, 60), m = clamp(Math.round(mins), 10, 480);
    const heads = n.split("\n").map((l) => l.trim()).filter((l) => /^#{1,3}\s/.test(l) || /^[A-Z][^.!?]{2,60}:$/.test(l))
      .map((l) => l.replace(/^#+\s*/, "").replace(/:$/, ""));
    const units = heads.length >= 2 ? heads
      : sentencesOf(n).length ? chunk(sentencesOf(n), Math.max(1, Math.ceil(sentencesOf(n).length / d)))
        .map((c, i) => `Notes part ${i + 1}: ${c[0].slice(0, 70)}…`)
      : [`Core ideas of ${t}`, `Key examples in ${t}`, `Common mistakes in ${t}`, `Practice problems: ${t}`, `Teach-back: explain ${t} aloud`];
    const learn = Math.round(m * 0.5), recall = Math.round(m * 0.3), review = m - learn - recall;
    const planLines = [
      `🎓 TUTOR ORBIT STUDY PLAN — ${t || "your notes"} (${level} level)`,
      `${d} day${d > 1 ? "s" : ""} · ${m} min/day = ${learn} learn / ${recall} active recall / ${review} spaced review`,
      "",
      ...Array.from({ length: d }, (_, i) => {
        const unit = units[i % units.length];
        const reviews = [i - 1, i - 3, i - 7].filter((x) => x >= 0).map((x) => `day ${x + 1}`).join(", ");
        return `Day ${i + 1}: ${unit}\n   • Learn (${learn} min): read/watch, underline what you can't yet explain.\n   • Recall (${recall} min): close the notes, write everything you remember, then check gaps.\n   • Review (${review} min): ${reviews ? `revisit ${reviews} (spaced repetition)` : "make flashcards for today's hardest ideas"}.`;
      }),
      "",
      "Golden rule: struggling to recall is where learning happens — rereading alone feels easy and sticks less.",
      "Turn these notes into flashcards in Memory Orbit (Galaxy Workbench).",
    ].join("\n");

    const kws = keywords(`${t} ${n}`, 8);
    const subject = t || kws[0] || "this topic";
    const templates: Record<string, string[]> = {
      school: [
        `What is ${subject} in your own words — no textbook phrases allowed?`,
        `Can you give a real-life example of ${kw(kws, 0, subject)}? What makes it an example?`,
        `What would happen if ${kw(kws, 1, subject)} suddenly disappeared or doubled?`,
        `How is ${kw(kws, 0, subject)} different from ${kw(kws, 2, "the thing it gets confused with")}?`,
        `What part of ${subject} is still fuzzy? What question would clear it up?`,
        `Teach ${subject} to a friend in 60 seconds. Where did you get stuck?`,
        `What is a common mistake people make with ${kw(kws, 3, subject)}, and why?`,
        `If you had to bet, what will the exam/teacher ask about ${subject}? Why that?`,
      ],
      teen: [
        `What's the core mechanism of ${subject} — what causes what?`,
        `Where does ${kw(kws, 0, subject)} show up outside the classroom?`,
        `What evidence would change your mind about ${kw(kws, 1, subject)}?`,
        `Compare ${kw(kws, 0, subject)} and ${kw(kws, 2, "its nearest rival")}: when does each win?`,
        `What's the strongest counter-argument to the standard view of ${subject}?`,
        `Design a tiny experiment or test that would check your understanding of ${kw(kws, 3, subject)}.`,
        `Which assumption in ${subject} is doing the most hidden work?`,
        `Explain ${subject} with an analogy, then say where the analogy breaks.`,
      ],
      expert: [
        `What are the boundary conditions where ${subject}'s standard model fails?`,
        `How does ${kw(kws, 0, subject)} interact with ${kw(kws, 1, "adjacent systems")} at scale?`,
        `What would a falsifiable prediction of your understanding of ${subject} look like?`,
        `Where do experts still disagree about ${kw(kws, 2, subject)}, and what data would settle it?`,
        `What trade-offs does ${kw(kws, 3, subject)} force, and who bears the cost?`,
        `If you had to rebuild ${subject} from first principles, what survives?`,
        `What second-order effects follow from changing ${kw(kws, 0, subject)}?`,
        `What is the most under-examined assumption in ${subject}?`,
      ],
    };
    const soc = [`🧭 SOCRATIC QUESTIONS — ${subject} (${level})`, "",
      ...(templates[level] || templates.school).map((q, i) => `${i + 1}. ${q}`),
      "", "Answer out loud or in your journal before looking anything up — the struggle is the study."].join("\n");
    const qz = buildQuiz(n, t);

    if (!(await charge("orbit-tutor"))) return;
    setPlan(planLines); setSocratic(soc); setQuiz(qz); setPicked({}); setChecked(false);
    if (!qz.length) setMsg("Study plan + questions ready. Quiz needs more notes — paste sentences or “Term: definition” lines and run again.");
  }
  async function buildExplain() {
    const t = topic.trim() || "this topic";
    const style: Record<string, string> = {
      "I'm 5": "Explain it like I'm 5: one everyday analogy, short sentences, no jargon. End with one question to check I got it.",
      "a teen": "Explain it like I'm a smart teen: real mechanism, one concrete example, name the common misconception, keep it under 250 words.",
      "an expert": "Explain it at expert level: precise terms, boundary conditions, trade-offs, and where experts disagree. No dumbing down.",
    };
    const built = `${style[audience]}\n\nTopic: ${t}${notes.trim() ? `\n\nUse only these notes as your source:\n${notes.trim().slice(0, 3000)}` : ""}`;
    if (!(await charge("orbit-explain"))) return;
    setExplainPrompt(built);
    setMsg("Explain-it prompt built locally — copy it anywhere, or ask your avatar below.");
  }
  const score = quiz.filter((q, i) => picked[i] === q.answer).length;

  return (
    <div className="space-y-6">
      <Card title="🎓 Tutor Orbit" sub="Paste a topic or your notes → study plan, Socratic questions and a quiz. 1 credit on success (owner free); built locally, no fake AI.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Topic" className="sm:col-span-2"><input className={IN} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Photosynthesis, French verbs, fractions" /></Field>
          <Field label="Level">
            <select className={IN} value={level} onChange={(e) => setLevel(e.target.value)}>
              <option value="school">School</option><option value="teen">Teen / college</option><option value="expert">Expert</option>
            </select>
          </Field>
          <Field label="Days"><input className={IN} type="number" min={1} max={60} value={days} onChange={(e) => setDays(Number(e.target.value))} /></Field>
          <Field label="Minutes / day"><input className={IN} type="number" min={10} max={480} value={mins} onChange={(e) => setMins(Number(e.target.value))} /></Field>
        </div>
        <Field label="Your notes (sentences or “Term: definition” lines make the best quiz)" className="mt-3">
          <textarea className={IN} rows={7} value={notes} onChange={(e) => setNotes(e.target.value)}
            placeholder={"Mitochondria: the organelle that produces most of a cell's ATP.\nPhotosynthesis converts light energy into chemical energy stored in glucose."} />
        </Field>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button className={BTN} onClick={generate}>Build study pack · 1 credit</button>
          <span className="text-sm text-slate-400">Flashcards live in <Portal href="/workbench">🃏 Memory Orbit (Galaxy Workbench)</Portal></span>
        </div>
        <Output text={plan} name="tutor-orbit-study-plan.txt" setMsg={setMsg} />
        <Output text={socratic} name="tutor-orbit-questions.txt" setMsg={setMsg} />
      </Card>

      {!!quiz.length && (
        <Card title="❓ Your quiz" sub="Pick an answer for each, then check. Made from your own notes, on this device.">
          <ol className="space-y-5">
            {quiz.map((q, i) => (
              <li key={i}>
                <p className="text-sm font-semibold text-white">{i + 1}. <span className="text-violet-300">[{q.kind}]</span> {q.q}</p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={`Question ${i + 1}`}>
                  {q.options.map((o) => {
                    const isPick = picked[i] === o, isRight = o === q.answer;
                    return (
                      <button key={o} role="radio" aria-checked={isPick}
                        onClick={() => { setPicked((p) => ({ ...p, [i]: o })); setChecked(false); }}
                        className={`min-h-11 rounded-lg px-3 py-2 text-left text-sm ring-1 focus:outline-none focus:ring-2 focus:ring-violet-300 ${
                          checked && isRight ? "bg-emerald-600/40 text-white ring-emerald-400"
                          : checked && isPick ? "bg-rose-600/40 text-white ring-rose-400"
                          : isPick ? "bg-violet-600 text-white ring-violet-400"
                          : "bg-white/5 text-slate-200 ring-white/10 hover:bg-white/10"}`}>
                        {o}
                      </button>
                    );
                  })}
                </div>
                {checked && picked[i] !== q.answer && <p className="mt-1 text-sm text-emerald-300">Correct answer: {q.answer}</p>}
              </li>
            ))}
          </ol>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button className={BTN} onClick={() => setChecked(true)}>Check answers</button>
            {checked && <p className="font-semibold text-white" role="status">Score: {score}/{quiz.length}{score === quiz.length ? " — perfect orbit! 🚀" : " — review the misses in your plan, then retry tomorrow."}</p>}
            <button className={GHOST} onClick={() => download("tutor-orbit-quiz.txt",
              quiz.map((q, i) => `${i + 1}. ${q.q}\n${q.options.map((o) => `   - ${o}`).join("\n")}\n   Answer: ${q.answer}`).join("\n\n"))}>
              ⬇ Export quiz + answers
            </button>
          </div>
        </Card>
      )}

      <Card title="💡 Explain it like…" sub="Builds a ready-to-use prompt locally (1 credit on success, owner free). Optionally send it to your avatar assistant's AI lane (normal chat cost; honest fallback if unavailable).">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Explain like I'm…">
            <select className={IN} value={audience} onChange={(e) => setAudience(e.target.value)}>
              <option>I'm 5</option><option>a teen</option><option>an expert</option>
            </select>
          </Field>
          <button className={BTN} onClick={() => void buildExplain()}>Build prompt · 1 credit</button>
          <button className={GHOST} disabled={busy || !explainPrompt}
            onClick={async () => { const out = await ai(explainPrompt); if (out) setAiOut(out); }}>
            {busy ? "Asking your avatar…" : "✨ Ask your avatar with this prompt"}
          </button>
        </div>
        <Output text={explainPrompt} name="tutor-orbit-explain-prompt.txt" setMsg={setMsg} />
        {aiOut && <><p className="mt-4 text-sm font-semibold text-violet-200">Your avatar assistant&apos;s explanation:</p>
          <Output text={aiOut} name="tutor-orbit-explanation.txt" setMsg={setMsg} /></>}
      </Card>
    </div>
  );
}
function kw(kws: string[], i: number, fallback: string) { return kws[i] || fallback; }
function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += Math.max(1, size)) out.push(arr.slice(i, i + Math.max(1, size)));
  return out.length ? out : [[]];
}

/* ================= Meeting Moon ================= */
function MeetingTab({ charge, setMsg }: { charge: ChargeFn; setMsg: MsgFn }) {
  const [title, setTitle] = useState(""); const [attendees, setAttendees] = useState("");
  const [text, setText] = useState(""); const [pack, setPack] = useState(""); const [email, setEmail] = useState("");

  async function generate() {
    const raw = text.trim();
    const sents = sentencesOf(raw);
    if (sents.length < 3) { setMsg("Paste a transcript or notes with at least 3 sentences — empty runs are never charged."); return; }
    // Extractive summary: keyword-frequency score + early-position bonus.
    const freq = new Map<string, number>();
    for (const w of raw.toLowerCase().match(/[a-z][a-z'-]{2,}/g) || []) if (!STOP.has(w)) freq.set(w, (freq.get(w) || 0) + 1);
    const scored = sents.map((s, i) => {
      const words = s.toLowerCase().match(/[a-z][a-z'-]{2,}/g) || [];
      const score = words.reduce((sum, w) => sum + (freq.get(w) || 0), 0) / Math.max(6, words.length)
        + (i < 3 ? 1.5 : 0) + (/decid|agree|action|will|deadline|budget|launch/i.test(s) ? 2 : 0);
      return { s, i, score };
    });
    const summary = [...scored].sort((a, b) => b.score - a.score)
      .slice(0, Math.min(6, Math.max(3, Math.ceil(sents.length / 6))))
      .sort((a, b) => a.i - b.i).map((x) => x.s);
    const units = Array.from(new Set([...raw.split("\n").map((l) => l.trim()).filter((l) => l.length >= 8), ...sents]));
    const decisions = units.filter((u) => /\b(decided|decision|agreed|agreement|approved|we'll go with|we will go with|chosen|final call|signed off)\b/i.test(u)).slice(0, 12);
    const actionRe = /\b(will|need to|needs to|must|action item|action:|todo|to-do|assign(?:ed)? to|follow up|follow-up|please send|please prepare|please review)\b/i;
    const seen = new Set<string>();
    const actions = units.filter((u) => actionRe.test(u) && !decisions.includes(u))
      .filter((u) => { const k = u.toLowerCase().slice(0, 90); if (seen.has(k)) return false; seen.add(k); return true; })
      .slice(0, 15)
      .map((u) => {
        const owner = u.match(/^([A-Z][a-z]+)\s+(?:will|needs? to|must)\b/)?.[1]
          || u.match(/assign(?:ed)? to\s+@?([A-Z][a-z]+|\w+)/i)?.[1]
          || u.match(/@(\w+)/)?.[1] || "Unassigned";
        const due = u.match(/\bby\s+((?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*|tomorrow|next week|end of (?:day|week|month)|\d{4}-\d{2}-\d{2}|[A-Z][a-z]+ \d{1,2}(?:st|nd|rd|th)?)/i)?.[1];
        return { task: u.replace(/^[-*•\s]+/, ""), owner, due: due || "no date mentioned" };
      });
    const name = title.trim() || "Meeting";
    const packText = [
      `🌙 MEETING MOON PACK — ${name}`,
      attendees.trim() ? `Attendees: ${attendees.trim()}` : "",
      `Built locally from ${sents.length} sentences (extractive summary — your words, ranked; nothing invented).`,
      "", "SUMMARY", ...summary.map((s) => `• ${s}`),
      "", "DECISIONS", ...(decisions.length ? decisions.map((d) => `• ${d}`) : ["• No explicit decisions detected — look for “decided / agreed / approved” phrasing, or add them manually."]),
      "", "ACTION ITEMS",
      ...(actions.length ? actions.map((a) => `☐ [${a.owner}] ${a.task} (due: ${a.due})`) : ["☐ No action items detected — try phrasing like “Sam will send… by Friday”."]),
      "", `Key themes: ${keywords(raw, 8).join(", ") || "—"}`,
    ].filter((l) => l !== "").join("\n");
    const emailText = [
      `Subject: ${name} — summary, decisions & next steps`, "",
      `Hi${attendees.trim() ? ` ${attendees.trim().split(/[,;]/)[0].trim()} and team` : " team"},`, "",
      `Thanks for the ${name.toLowerCase().includes("meeting") ? name : `${name} meeting`}. Quick recap:`, "",
      "Summary:", ...summary.map((s) => `- ${s}`), "",
      "Decisions:", ...(decisions.length ? decisions.map((d) => `- ${d}`) : ["- (none recorded)"]), "",
      "Action items:",
      ...(actions.length ? actions.map((a) => `- [${a.owner}] ${a.task} (due: ${a.due})`) : ["- (none recorded)"]), "",
      "Please reply if anything above doesn't match your notes.", "", "Best regards",
    ].join("\n");
    if (!(await charge("orbit-meeting"))) return;
    setPack(packText); setEmail(emailText);
  }

  return (
    <Card title="🌙 Meeting Moon" sub="Paste a transcript or rough notes → extractive summary, decisions, action items and a follow-up email draft. 1 credit on success (owner free); your text stays on this device.">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Meeting title"><input className={IN} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Weekly product sync" /></Field>
        <Field label="Attendees (optional)"><input className={IN} value={attendees} onChange={(e) => setAttendees(e.target.value)} placeholder="Sam, Priya, Alex" /></Field>
      </div>
      <Field label="Transcript / notes" className="mt-3">
        <textarea className={IN} rows={10} value={text} onChange={(e) => setText(e.target.value)}
          placeholder={"We decided to launch the beta next month. Sam will prepare the onboarding email by Friday. Priya needs to review the pricing page. We agreed the budget stays flat this quarter…"} />
      </Field>
      <button className={`${BTN} mt-3`} onClick={generate}>Build meeting pack · 1 credit</button>
      <Output text={pack} name="meeting-moon-pack.md" setMsg={setMsg} />
      {email && <>
        <p className="mt-5 text-sm font-semibold text-violet-200">✉️ Follow-up email draft (edit before sending — Orbit Life never sends mail for you):</p>
        <Output text={email} name="meeting-moon-followup.txt" setMsg={setMsg} />
      </>}
    </Card>
  );
}

/* ================= Knowledge Nebula (second brain) ================= */
type Note = { id: string; title: string; body: string; url: string; tags: string[]; at: string };

function BrainTab({ setMsg }: { setMsg: MsgFn }) {
  const [notes, setNotes] = useLocal<Note[]>("moa-orbit-notes", []);
  const [title, setTitle] = useState(""); const [body, setBody] = useState("");
  const [url, setUrl] = useState(""); const [tags, setTags] = useState("");
  const [query, setQuery] = useState(""); const [activeTag, setActiveTag] = useState("");
  const allTags = useMemo(() => Array.from(new Set(notes.flatMap((n) => n.tags))).sort(), [notes]);
  const shown = notes.filter((n) => {
    const q = query.trim().toLowerCase();
    const hit = !q || `${n.title} ${n.body} ${n.url} ${n.tags.join(" ")}`.toLowerCase().includes(q);
    return hit && (!activeTag || n.tags.includes(activeTag));
  });
  const related = (n: Note) => notes.filter((x) => x.id !== n.id && x.tags.some((t) => n.tags.includes(t))).slice(0, 3);

  function add() {
    if (!title.trim() && !body.trim()) { setMsg("Give the note a title or some body text first."); return; }
    const cleanUrl = url.trim();
    if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) { setMsg("Links must start with http:// or https:// — note not saved."); return; }
    setNotes((n) => [{
      id: uid(), title: title.trim() || body.trim().slice(0, 60), body: body.trim(), url: cleanUrl,
      tags: Array.from(new Set(tags.split(/[,\s]+/).map((t) => t.replace(/^#/, "").toLowerCase()).filter(Boolean))).slice(0, 10),
      at: new Date().toLocaleString(),
    }, ...n]);
    setTitle(""); setBody(""); setUrl(""); setTags(""); setMsg("Saved to your Knowledge Nebula — on this device only.");
  }
  const toMd = (list: Note[]) => list.map((n) =>
    `## ${n.title}\n\n${n.body}${n.url ? `\n\nSource: ${n.url}` : ""}\n\n${n.tags.map((t) => `#${t}`).join(" ")} · saved ${n.at}`).join("\n\n---\n\n");

  return (
    <div className="space-y-6">
      <Card title="🧠 Knowledge Nebula" sub="Your second brain: notes, links and tags, searchable and cross-linked by shared tags. Free, stored on this device only — export to Markdown anytime to own a copy.">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Title"><input className={IN} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Pricing idea from that podcast" /></Field>
          <Field label="Link (optional)"><input className={IN} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" inputMode="url" /></Field>
          <Field label="Tags (comma or space separated)"><input className={IN} value={tags} onChange={(e) => setTags(e.target.value)} placeholder="business, pricing, ideas" /></Field>
          <Field label="Search your nebula"><input className={IN} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search titles, text, links, tags…" /></Field>
        </div>
        <Field label="Note" className="mt-3">
          <textarea className={IN} rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Capture the thought now; organize with tags as you go." />
        </Field>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className={BTN} onClick={add}>Save note (free)</button>
          <button className={GHOST} disabled={!shown.length} onClick={() => download("knowledge-nebula.md", toMd(shown), "text/markdown")}>
            ⬇ Export {shown.length === notes.length ? "all" : "filtered"} as Markdown
          </button>
        </div>
        {!!allTags.length && (
          <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter by tag">
            <button aria-pressed={!activeTag} onClick={() => setActiveTag("")}
              className={`rounded-full px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 ${!activeTag ? "bg-violet-600 text-white" : "bg-white/10 text-slate-300"}`}>All</button>
            {allTags.map((t) => (
              <button key={t} aria-pressed={activeTag === t} onClick={() => setActiveTag(activeTag === t ? "" : t)}
                className={`rounded-full px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 ${activeTag === t ? "bg-violet-600 text-white" : "bg-white/10 text-slate-300 hover:bg-white/20"}`}>#{t}</button>
            ))}
          </div>
        )}
      </Card>
      <div className="grid gap-4 sm:grid-cols-2">
        {shown.map((n) => (
          <article key={n.id} className="rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-semibold text-white">{n.title}</h3>
              <button className="shrink-0 text-xs text-slate-400 hover:text-white" aria-label={`Delete note ${n.title}`}
                onClick={() => setNotes((x) => x.filter((y) => y.id !== n.id))}>Delete</button>
            </div>
            {n.body && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-300">{n.body}</p>}
            {n.url && <p className="mt-2 break-all text-sm"><a className="text-violet-300 underline" href={n.url} target="_blank" rel="noreferrer">{n.url}</a></p>}
            <p className="mt-2 text-xs text-slate-500">{n.tags.map((t) => `#${t}`).join(" ")} · {n.at}</p>
            {!!related(n).length && (
              <p className="mt-2 text-xs text-slate-400">🔗 Related by tag: {related(n).map((r) => r.title).join(" · ")}</p>
            )}
          </article>
        ))}
        {!shown.length && <p className="text-sm text-slate-400">{notes.length ? "Nothing matches that search/filter." : "Your nebula is empty — save your first note above. It lives on this device, so export regularly if it matters."}</p>}
      </div>
    </div>
  );
}

/* ================= Starlane Recipes ================= */
type RecipeStep = { id: string; text: string; href: string };
type Recipe = { id: string; name: string; trigger: string; output: string; steps: RecipeStep[] };
const PORTALS: [string, string][] = [
  ["/workbench", "🛠️ Galaxy Workbench"], ["/create", "✨ Create hub"], ["/images", "🖼️ Images"],
  ["/music", "🎵 Nebula Songforge"], ["/videos", "🎬 Videos"], ["/audiobooks", "📚 Lunachapter Tales"],
  ["/stories", "📖 Stories"], ["/business", "💼 Business"], ["/learning", "🎓 Learning"],
  ["/search", "🔎 Search"], ["/tools", "🧰 Tools"], ["/assistant", "🧙 your avatar assistant"],
  ["/my-realm", "👑 My Realm (agents/scheduler)"], ["/orbit-life", "🪐 Orbit Life"],
];
const step = (text: string, href: string): RecipeStep => ({ id: uid(), text, href });
const RECIPE_TEMPLATES: Omit<Recipe, "id">[] = [
  {
    name: "Content pipeline", trigger: "Every Monday morning (or when an idea lands)",
    output: "One published post + one short video + notes for next week",
    steps: [
      step("Brain-dump 5 ideas into Knowledge Nebula with tags", "/orbit-life"),
      step("Draft the strongest idea in Inkstar Canvas; ask your avatar to tighten it", "/workbench"),
      step("Make a cover image", "/images"),
      step("Turn the draft into a 30-second script and video", "/videos"),
      step("Post, then journal what worked in Life OS", "/orbit-life"),
    ],
  },
  {
    name: "Study routine", trigger: "Weeknights, 45 minutes",
    output: "Notes understood, quiz passed, flashcards queued for review",
    steps: [
      step("Paste today's notes into Tutor Orbit; build the study pack", "/orbit-life"),
      step("Answer the Socratic questions out loud before checking notes", "/orbit-life"),
      step("Take the quiz; note every miss", "/orbit-life"),
      step("Turn misses into flashcards in Memory Orbit", "/workbench"),
      step("Tick the study habit in Life OS", "/orbit-life"),
    ],
  },
  {
    name: "Business weekly", trigger: "Friday review, 60 minutes",
    output: "Numbers reviewed, one growth experiment chosen, next week planned",
    steps: [
      step("Review the week's numbers and customer messages", "/business"),
      step("Run Meeting Moon on any call notes; extract action items", "/orbit-life"),
      step("Pick ONE experiment for next week; write it as a goal with milestones", "/orbit-life"),
      step("Draft the announcement/content for the experiment", "/workbench"),
      step("Plan next week's day blocks and export the .ics", "/orbit-life"),
    ],
  },
];

function RecipesTab({ setMsg }: { setMsg: MsgFn }) {
  const [saved, setSaved] = useLocal<Recipe[]>("moa-orbit-recipes", []);
  const [name, setName] = useState(""); const [trigger, setTrigger] = useState(""); const [output, setOutput] = useState("");
  const [steps, setSteps] = useState<RecipeStep[]>([step("", "/workbench")]);

  function load(t: Omit<Recipe, "id">) {
    setName(t.name); setTrigger(t.trigger); setOutput(t.output);
    setSteps(t.steps.map((s) => ({ ...s, id: uid() })));
    setMsg(`Template “${t.name}” loaded — edit it, then save your version.`);
  }
  function current(): Recipe | null {
    const clean = steps.filter((s) => s.text.trim());
    if (!name.trim() || !clean.length) { setMsg("A recipe needs a name and at least one step."); return null; }
    return { id: uid(), name: name.trim(), trigger: trigger.trim() || "When I choose to run it", output: output.trim() || "A finished result I can check", steps: clean };
  }
  const move = (i: number, dir: -1 | 1) => setSteps((s) => {
    const j = i + dir; if (j < 0 || j >= s.length) return s;
    const next = [...s]; [next[i], next[j]] = [next[j], next[i]]; return next;
  });

  return (
    <div className="space-y-6">
      <Card title="🛤️ Starlane Recipes" sub="Plan repeatable workflows: trigger → steps → output, each step handing off to a Magic of AI Multiverse studio. Honest note: recipes plan and hand off — they don't run in the background by themselves. For scheduled/agent runs, see My Realm.">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Recipe templates">
          {RECIPE_TEMPLATES.map((t) => (
            <button key={t.name} className={GHOST} onClick={() => load(t)}>Load: {t.name}</button>
          ))}
          <Portal href="/my-realm">👑 My Realm — agents &amp; scheduling</Portal>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Field label="Recipe name"><input className={IN} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sunday content sprint" /></Field>
          <Field label="Trigger (when it starts)"><input className={IN} value={trigger} onChange={(e) => setTrigger(e.target.value)} placeholder="e.g. Every Sunday 10am" /></Field>
          <Field label="Output (what “done” looks like)"><input className={IN} value={output} onChange={(e) => setOutput(e.target.value)} placeholder="e.g. 3 posts scheduled" /></Field>
        </div>
        <ol className="mt-4 space-y-2">
          {steps.map((s, i) => (
            <li key={s.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-white/5 p-2 ring-1 ring-white/10">
              <span className="w-6 text-center font-bold text-violet-300" aria-hidden>{i + 1}</span>
              <input className={`${IN} min-w-48 flex-1`} value={s.text} aria-label={`Step ${i + 1} description`}
                placeholder="What happens in this step?"
                onChange={(e) => setSteps((x) => x.map((y) => y.id === s.id ? { ...y, text: e.target.value } : y))} />
              <select className={`${IN} w-auto`} value={s.href} aria-label={`Step ${i + 1} studio`}
                onChange={(e) => setSteps((x) => x.map((y) => y.id === s.id ? { ...y, href: e.target.value } : y))}>
                {PORTALS.map(([href, label]) => <option key={href} value={href}>{label}</option>)}
              </select>
              <button className={GHOST} aria-label={`Move step ${i + 1} up`} onClick={() => move(i, -1)}>↑</button>
              <button className={GHOST} aria-label={`Move step ${i + 1} down`} onClick={() => move(i, 1)}>↓</button>
              <button className={GHOST} aria-label={`Remove step ${i + 1}`}
                onClick={() => setSteps((x) => x.length > 1 ? x.filter((y) => y.id !== s.id) : x)}>✕</button>
            </li>
          ))}
        </ol>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className={GHOST} onClick={() => setSteps((s) => [...s, step("", "/workbench")])}>+ Add step</button>
          <button className={BTN} onClick={() => { const r = current(); if (r) { setSaved((x) => [r, ...x]); setMsg(`Recipe “${r.name}” saved on this device (free).`); } }}>Save recipe (free)</button>
          <button className={GHOST} onClick={() => { const r = current(); if (r) download(`${r.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`, JSON.stringify(r, null, 2), "application/json"); }}>⬇ Export JSON</button>
        </div>
      </Card>

      {!!saved.length && (
        <Card title="📚 Your saved recipes" sub="Tap a step's studio link to run that step now. Recipes themselves don't execute in the background.">
          <div className="space-y-4">
            {saved.map((r) => (
              <div key={r.id} className="rounded-xl bg-white/5 p-4 ring-1 ring-white/10">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-white">{r.name}</p>
                    <p className="text-sm text-slate-400">▶ Trigger: {r.trigger} · 🏁 Output: {r.output}</p>
                  </div>
                  <div className="flex gap-2">
                    <button className={GHOST} onClick={() => load(r)}>Edit copy</button>
                    <button className={GHOST} onClick={() => download(`${r.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`, JSON.stringify(r, null, 2), "application/json")}>⬇ JSON</button>
                    <button className={GHOST} aria-label={`Delete recipe ${r.name}`} onClick={() => setSaved((x) => x.filter((y) => y.id !== r.id))}>Delete</button>
                  </div>
                </div>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-200">
                  {r.steps.map((s) => (
                    <li key={s.id}>{s.text} — <Portal href={s.href}>{PORTALS.find(([h]) => h === s.href)?.[1] || "Open studio"} →</Portal></li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

/* ================= Journey Planner ================= */
const PACKING: Record<string, string[]> = {
  hot: ["Breathable tops", "Shorts / light trousers", "Sun hat & sunglasses", "Sunscreen SPF 50", "Sandals + walking shoes", "Reusable water bottle", "Light layer for air-conditioning"],
  warm: ["T-shirts & one smart outfit", "Light jacket", "Comfortable walking shoes", "Sunglasses", "Small umbrella", "Reusable water bottle"],
  cool: ["Layers: tees, sweater, warm jacket", "Long trousers", "Closed walking shoes", "Scarf", "Compact umbrella", "Moisturizer / lip balm"],
  cold: ["Thermal base layers", "Insulated coat", "Hat, gloves, scarf", "Waterproof boots", "Wool socks", "Hand warmers", "Lip balm & rich moisturizer"],
  rainy: ["Waterproof jacket with hood", "Waterproof shoe covers / spare shoes", "Compact umbrella", "Dry bag for electronics", "Quick-dry clothes", "Extra socks"],
  beach: ["Swimwear (2 sets)", "Beach towel", "Reef-safe sunscreen", "Flip-flops", "Dry bag", "Aloe / after-sun", "Snorkel mask if you have one"],
};
const SPLITS: Record<string, [string, number][]> = {
  budget: [["Lodging", 30], ["Food", 25], ["Transport", 20], ["Activities", 15], ["Shopping & buffer", 10]],
  balanced: [["Lodging", 35], ["Food", 25], ["Transport", 15], ["Activities", 15], ["Shopping & buffer", 10]],
  comfort: [["Lodging", 45], ["Food", 25], ["Transport", 12], ["Activities", 12], ["Shopping & buffer", 6]],
  adventure: [["Lodging", 25], ["Food", 20], ["Transport", 20], ["Activities", 28], ["Shopping & buffer", 7]],
};

function JourneyTab({ charge, setMsg }: { charge: ChargeFn; setMsg: MsgFn }) {
  const [mode, setMode] = useState("trip"); const [dest, setDest] = useState("");
  const [budget, setBudget] = useState(1000); const [days, setDays] = useState(4);
  const [travelers, setTravelers] = useState(2); const [style, setStyle] = useState("balanced");
  const [weather, setWeather] = useState("warm"); const [interests, setInterests] = useState("");
  const [out, setOut] = useState("");

  async function generate() {
    const place = dest.trim();
    if (!place) { setMsg("Name a destination (or shopping area / local spot) first — empty runs are never charged."); return; }
    const b = clamp(budget, 0, 1000000), d = clamp(Math.round(days), 1, 60), p = clamp(Math.round(travelers), 1, 50);
    const likes = interests.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
    const themes = mode === "shopping"
      ? ["Anchor stores & must-find list", "Local makers & markets", "Compare prices, revisit top 3", "Gifts & souvenirs sweep", "Returns/exchanges + pack smart"]
      : mode === "local"
        ? ["Neighborhood you never visit", "Best-rated local food crawl", "Park / viewpoint / golden-hour spot", "Museum, market or live event", "Slow morning + favorite repeat"]
        : ["Arrive, settle, orientation walk", "Headline sights early (beat crowds)", "Neighborhood deep-dive + local food", "Day trip or nature escape", "Hidden gems & souvenirs", "Slow morning, favorites encore, depart"];
    const dayLines = Array.from({ length: d }, (_, i) => {
      const theme = themes[Math.min(i, themes.length - 1)] && i < themes.length ? themes[i]
        : `${likes.length ? likes[i % likes.length] : "Free exploration"} focus`;
      const like = likes.length ? likes[i % likes.length] : null;
      return `Day ${i + 1} — ${theme}\n   Morning: ${i === 0 ? `arrive in ${place}, check in, short walk to get your bearings` : `start early in ${place}; ${like ? `prioritize ${like}` : "pick one anchor sight and give it real time"}`}.\n   Afternoon: ${mode === "shopping" ? "work your list, compare before buying, keep receipts together" : "second sight or neighborhood wander; leave one unplanned hour"}.\n   Evening: local dinner${i === d - 1 ? ", pack, confirm tomorrow's transport" : ", note tomorrow's first move in your journal"}.`;
    });
    const split = SPLITS[style] || SPLITS.balanced;
    const tops = Math.min(d, 7), bottoms = Math.max(1, Math.ceil(d / 3)), undies = Math.min(d + 1, 8);
    const text = [
      `🧭 JOURNEY PLAN — ${place} (${mode === "trip" ? "trip" : mode === "shopping" ? "shopping run" : "local adventure"})`,
      `${d} day${d > 1 ? "s" : ""} · ${p} traveler${p > 1 ? "s" : ""} · budget ${money(b)} total (${money(b / p)} per person · ${money(b / d)} per day · ${money(b / d / p)} per person/day)`,
      likes.length ? `Interests woven in: ${likes.join(", ")}` : "",
      "", "ITINERARY SKELETON (a frame to fill with real opening hours — verify before you go)",
      ...dayLines,
      "", `BUDGET SPLIT (${style} style — planning guide, not live prices)`,
      ...split.map(([k, pct]) => `• ${k}: ${pct}% = ${money((b * pct) / 100)} (${money(b * pct / 100 / d)}/day)`),
      "", `PACKING LIST (${weather} weather, ${d} days)`,
      `• ${tops} tops · ${bottoms} bottoms · ${undies} underwear/socks sets${d > 7 ? " (plan one laundry stop — packing for 7 days max keeps bags light)" : ""}`,
      ...(PACKING[weather] || PACKING.warm).map((x) => `• ${x}`),
      "• Phone charger + power bank · ID/passport copies (photo + paper) · meds in hand luggage · payment card + small cash",
      "", "Before you book anything: check real prices, opening hours and reviews — Orbit Life doesn't fetch live prices or book for you.",
      "Use Magic of AI Multiverse Search and Tools (links under this card) to research flights, stays and local spots.",
    ].filter(Boolean).join("\n");
    if (!(await charge("orbit-journey"))) return;
    setOut(text);
  }

  return (
    <Card title="🧭 Journey Planner" sub="Trip, shopping or local-day skeleton with packing list and budget split. 1 credit on success (owner free). No fake live prices, no booking — research links below.">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Mode">
          <select className={IN} value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="trip">✈️ Trip</option><option value="shopping">🛍️ Shopping run</option><option value="local">🏠 Local adventure</option>
          </select>
        </Field>
        <Field label="Destination / area"><input className={IN} value={dest} onChange={(e) => setDest(e.target.value)} placeholder="e.g. Lisbon, the mall district, my own city" /></Field>
        <Field label="Total budget (USD)"><input className={IN} type="number" min={0} value={budget} onChange={(e) => setBudget(Number(e.target.value))} /></Field>
        <Field label="Days"><input className={IN} type="number" min={1} max={60} value={days} onChange={(e) => setDays(Number(e.target.value))} /></Field>
        <Field label="Travelers"><input className={IN} type="number" min={1} max={50} value={travelers} onChange={(e) => setTravelers(Number(e.target.value))} /></Field>
        <Field label="Style">
          <select className={IN} value={style} onChange={(e) => setStyle(e.target.value)}>
            <option value="budget">Budget</option><option value="balanced">Balanced</option>
            <option value="comfort">Comfort</option><option value="adventure">Adventure</option>
          </select>
        </Field>
        <Field label="Expected weather">
          <select className={IN} value={weather} onChange={(e) => setWeather(e.target.value)}>
            {Object.keys(PACKING).map((w) => <option key={w} value={w}>{w[0].toUpperCase() + w.slice(1)}</option>)}
          </select>
        </Field>
        <Field label="Interests (comma separated)" className="sm:col-span-2">
          <input className={IN} value={interests} onChange={(e) => setInterests(e.target.value)} placeholder="food, history, beaches, live music" />
        </Field>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button className={BTN} onClick={generate}>Build journey plan · 1 credit</button>
        <span className="text-sm text-slate-400">
          Research: <Portal href="/search">🔎 Magic of AI Multiverse Search</Portal> · <Portal href="/tools?q=travel">🧰 Travel tools</Portal>
        </span>
      </div>
      <Output text={out} name="journey-plan.txt" setMsg={setMsg} />
    </Card>
  );
}

/* ================= Family Starship ================= */
const FAMILY_WORLDS: [string, string][] = [
  ["/audiobooks", "📚 Lunachapter Tales"], ["/stories", "📖 Stories"], ["/learning", "🎓 Learning"],
  ["/images", "🖼️ Images"], ["/music", "🎵 Music"], ["/games", "🎮 Games"], ["/orbit-life", "🪐 Orbit Life"],
];
const SAFETY_CHECKLIST = [
  "We create together / I can see the screen for younger kids",
  "Kids know: never share name, school, address or photos of themselves",
  "Prompts stay kind — no scary, mean or grown-up themes",
  "We preview stories and images before sharing them anywhere",
  "Session timer agreed (see reminder below) and breaks are normal",
  "Kids know to tell a grown-up if anything feels weird or upsetting",
  "Purchases/subscriptions are grown-up-only (account holder decides)",
  "We talk about AI: it can make things up, so we check facts together",
];

function FamilyTab({ charge, setMsg }: { charge: ChargeFn; setMsg: MsgFn }) {
  const [age, setAge] = useState("6-8"); const [theme, setTheme] = useState("a brave little comet");
  const [hero, setHero] = useState(""); const [value, setValue] = useState("kindness");
  const [out, setOut] = useState("");
  const [checks, setChecks] = useLocal<Record<string, boolean>>("moa-orbit-family-checks", {});
  const [allowed, setAllowed] = useLocal<Record<string, boolean>>("moa-orbit-family-worlds",
    Object.fromEntries(FAMILY_WORLDS.map(([h]) => [h, true])));
  const [sessionMins, setSessionMins] = useLocal<number>("moa-orbit-family-session", 30);
  const [reminderOn, setReminderOn] = useLocal<boolean>("moa-orbit-family-reminder", true);
  const doneCount = SAFETY_CHECKLIST.filter((c) => checks[c]).length;

  async function generate() {
    const t = theme.trim() || "a brave little comet";
    const h = hero.trim() || "Nova";
    const seedNum = t.split("").reduce((s, c) => s + c.charCodeAt(0), 0);
    const a = 2 + (seedNum % 8), b = 2 + ((seedNum >> 3) % 8);
    const quiz: Record<string, string[]> = {
      "3-5": [
        `Count with ${h}: if ${h} finds ${a} stars, then ${b} more, how many stars altogether? (Answer: ${a + b})`,
        `What sound does “${t.split(" ").pop()}” start with? Say it together, loud then whisper-quiet.`,
        `Point to something in the room that is the same color as your favorite part of the story.`,
        `Act it out: show me how ${h} moves when feeling ${value === "courage" ? "brave" : "happy"}.`,
      ],
      "6-8": [
        `${h} collects ${a} moon pebbles each day for ${b} days. How many pebbles in total? (Answer: ${a * b})`,
        `Why do you think ${h} chose ${value} in the story? What would you have done?`,
        `Write or say one sentence continuing the story: “The next morning, ${h}…”`,
        `Word hunt: find a word in the story that means the opposite of “dark”. Use it in a sentence.`,
      ],
      "9-12": [
        `${h} travels ${a * 10} km per hour for ${b} hours, then rests. How far did ${h} go? (Answer: ${a * b * 10} km)`,
        `What was the hardest choice in the story, and what were the trade-offs?`,
        `Rewrite the ending so ${value} wins in a completely different way — 5 sentences.`,
        `Research together: one real fact about space/nature that connects to “${t}”. How do you know it's true?`,
      ],
    };
    const built = [
      `🚀 FAMILY STARSHIP — ages ${age}`,
      "",
      "📖 STORY PROMPT (paste into Lunachapter Tales or Stories):",
      `“Write a gentle, family-safe chapter story for ages ${age} about ${t}. The hero is ${h}. ` +
      `The heart of the story is ${value}. Keep it warm and funny, no scary villains — problems are solved with cleverness and teamwork. ` +
      `End the chapter with a choice for the reader: two kind, brave options. Use simple, vivid language a ${age}-year-old loves.”`,
      "",
      "🎨 IMAGE PROMPT (paste into Images):",
      `“Cozy children's book illustration of ${t} with hero ${h}, soft galaxy colors, friendly and safe, no text.”`,
      "",
      "❓ FAMILY QUIZ (answers in brackets — grown-ups peek, kids guess):",
      ...(quiz[age] || quiz["6-8"]).map((q, i) => `${i + 1}. ${q}`),
      "",
      "Made locally from your theme. Preview everything together before sharing.",
    ].join("\n");
    if (!(await charge("orbit-family"))) return;
    setOut(built);
    setMsg("Family pack ready. Story time lives in Lunachapter Tales — link below.");
  }

  return (
    <div className="space-y-6">
      <Card title="🚀 Family Starship" sub="Family-safe creation prompts and a kids' quiz, generated locally (1 credit on success, owner free). Full narrated chapter stories live in Lunachapter Tales.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Age band">
            <select className={IN} value={age} onChange={(e) => setAge(e.target.value)}>
              <option>3-5</option><option>6-8</option><option>9-12</option>
            </select>
          </Field>
          <Field label="Theme"><input className={IN} value={theme} onChange={(e) => setTheme(e.target.value)} placeholder="a brave little comet" /></Field>
          <Field label="Hero name"><input className={IN} value={hero} onChange={(e) => setHero(e.target.value)} placeholder="Nova" /></Field>
          <Field label="Heart of the story">
            <select className={IN} value={value} onChange={(e) => setValue(e.target.value)}>
              {["kindness", "courage", "curiosity", "teamwork", "patience", "honesty", "gratitude"].map((v) => <option key={v}>{v}</option>)}
            </select>
          </Field>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button className={BTN} onClick={() => void generate()}>Make family pack · 1 credit</button>
          <span className="text-sm text-slate-400">Next stop: <Portal href="/audiobooks">📚 Lunachapter Tales</Portal> · <Portal href="/stories">📖 Stories</Portal></span>
        </div>
        <Output text={out} name="family-starship-pack.txt" setMsg={setMsg} />
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="🛡️ Parental controls checklist" sub={`${doneCount}/${SAFETY_CHECKLIST.length} done. Saved on this device.`}>
          <ul className="space-y-2">
            {SAFETY_CHECKLIST.map((c) => (
              <li key={c}>
                <label className="flex cursor-pointer items-start gap-2 text-sm text-slate-200">
                  <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-violet-500" checked={!!checks[c]}
                    onChange={() => setChecks((x) => ({ ...x, [c]: !x[c] }))} />
                  <span className={checks[c] ? "line-through opacity-60" : ""}>{c}</span>
                </label>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="⚙️ Family settings (this device)" sub="Stored locally in your browser as a family agreement and reminder aid. Honest note: these settings don't lock other devices or accounts — pair them with your device's own parental controls.">
          <p className="text-sm font-semibold text-slate-200">Worlds our family uses:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {FAMILY_WORLDS.map(([href, label]) => (
              <button key={href} aria-pressed={!!allowed[href]}
                onClick={() => setAllowed((x) => ({ ...x, [href]: !x[href] }))}
                className={`min-h-11 rounded-full px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 ${allowed[href] ? "bg-violet-600 text-white" : "bg-white/10 text-slate-400 line-through"}`}>
                {label}
              </button>
            ))}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label="Session length (minutes)">
              <input className={IN} type="number" min={5} max={240} step={5} value={sessionMins}
                onChange={(e) => setSessionMins(clamp(Number(e.target.value), 5, 240))} />
            </Field>
            <label className="flex cursor-pointer items-end gap-2 pb-2 text-sm text-slate-200">
              <input type="checkbox" className="h-4 w-4 accent-violet-500" checked={reminderOn}
                onChange={() => setReminderOn(!reminderOn)} />
              Remind us to take a break
            </label>
          </div>
          <p className="mt-3 rounded-lg bg-violet-500/10 px-3 py-2 text-sm text-violet-200" role="status">
            {reminderOn
              ? `⏰ Family agreement: about ${sessionMins} minutes of creating, then a break to move, snack and tell someone what we made.`
              : "Break reminder is off — flip it on anytime."}
          </p>
          <p className="mt-2 text-sm text-slate-400">
            Allowed worlds right now: {FAMILY_WORLDS.filter(([h]) => allowed[h]).map(([, l]) => l).join(" · ") || "none selected"}.
            Open one together: <Portal href="/audiobooks">📚 Lunachapter Tales</Portal>
          </p>
        </Card>
      </div>
    </div>
  );
}

/* ================= What-If Simulator ================= */
function SimTab({ charge, setMsg }: { charge: ChargeFn; setMsg: MsgFn }) {
  const [mode, setMode] = useState("savings");
  const [seed, setSeed] = useState(42);
  const [start, setStart] = useState(1000); const [monthly, setMonthly] = useState(200);
  const [ret, setRet] = useState(6); const [vol, setVol] = useState(12); const [years, setYears] = useState(10);
  const [minsDay, setMinsDay] = useState(20); const [growth, setGrowth] = useState(2); const [months, setMonths] = useState(12);
  const [tasks, setTasks] = useState("Design, 3, 7\nBuild, 5, 14\nTest & fix, 2, 6\nLaunch, 1, 3");
  const [out, setOut] = useState("");
  const [bars, setBars] = useState<{ label: string; value: number }[]>([]);

  async function run() {
    const rng = seeded(seed);
    const normal = () => {
      let u = 0, v = 0;
      while (!u) u = rng(); while (!v) v = rng();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    };
    let text = ""; let chart: { label: string; value: number }[] = [];

    if (mode === "savings") {
      const y = clamp(Math.round(years), 1, 50), m = clamp(monthly, 0, 1000000), s0 = clamp(start, 0, 100000000);
      if (s0 <= 0 && m <= 0) { setMsg("Add a starting amount or a monthly amount first — empty runs are never charged."); return; }
      const mu = clamp(ret, -20, 30) / 100 / 12, sigma = clamp(vol, 0, 60) / 100 / Math.sqrt(12);
      const yearly: number[] = []; let bal = s0;
      for (let yr = 1; yr <= y; yr++) {
        for (let mo = 0; mo < 12; mo++) bal = (bal + m) * (1 + mu);
        yearly.push(bal);
      }
      const finals: number[] = [];
      for (let runI = 0; runI < 500; runI++) {
        let b = s0;
        for (let mo = 0; mo < y * 12; mo++) b = Math.max(0, (b + m) * (1 + mu + sigma * normal()));
        finals.push(b);
      }
      finals.sort((a, b) => a - b);
      const contributed = s0 + m * 12 * y;
      chart = yearly.map((v, i) => ({ label: `Y${i + 1}`, value: Math.round(v) }));
      text = [
        `🔮 WHAT-IF: SAVINGS GROWTH (seed ${seed} — same seed, same result)`,
        `Start ${money(s0)} + ${money(m)}/month for ${y} years at an assumed ${ret}%/yr average return, ${vol}% volatility.`,
        `You put in: ${money(contributed)}`,
        `Steady-growth path (no ups/downs): ${money(yearly[yearly.length - 1])}`,
        "",
        "Monte-Carlo range (500 simulated paths with random ups & downs):",
        `• Pessimistic (10th percentile): ${money(percentile(finals, 10))}`,
        `• Middle (median):              ${money(percentile(finals, 50))}`,
        `• Optimistic (90th percentile): ${money(percentile(finals, 90))}`,
        "",
        "Year-by-year (steady path): " + yearly.map((v, i) => `Y${i + 1} ${money(v)}`).join(" · "),
        "",
        "⚠️ Education only, not financial advice. Real returns vary, can be negative, and fees/taxes/inflation aren't included. Talk to a qualified adviser for personal decisions.",
      ].join("\n");
    } else if (mode === "habit") {
      const d = clamp(minsDay, 1, 1440), g = clamp(growth, 0, 20) / 100, mo = clamp(Math.round(months), 1, 120);
      const scenario = (adherence: number) => {
        let minutes = 0, index = 0;
        for (let i = 0; i < mo; i++) {
          const monthMins = d * 30.4 * adherence;
          minutes += monthMins;
          index += (monthMins / 60) * Math.pow(1 + g, i); // compounding skill index (illustrative)
        }
        return { minutes, index };
      };
      const rows = [0.5, 0.8, 1].map((a) => ({ a, ...scenario(a) }));
      chart = rows.map((r) => ({ label: `${Math.round(r.a * 100)}% days`, value: Math.round(r.minutes / 60) }));
      text = [
        `🔮 WHAT-IF: HABIT COMPOUND (seed ${seed})`,
        `${d} min/day for ${mo} months, assuming each month's practice is worth ${(g * 100).toFixed(1)}% more than the last as skill builds (illustrative model).`,
        "",
        ...rows.map((r) => `• Showing up ${Math.round(r.a * 100)}% of days → ${Math.round(r.minutes).toLocaleString()} minutes (${(r.minutes / 60).toFixed(1)} hours), skill index ${r.index.toFixed(1)}`),
        "",
        `The gap between 50% and 100% consistency is ${(rows[2].minutes / Math.max(1, rows[0].minutes)).toFixed(1)}× the practice — consistency compounds more than intensity.`,
        "Track it for real in Life OS habits. Wellness note: rest days are part of a sustainable habit, not a failure.",
        "⚠️ Illustrative estimate for motivation/education — not a health or performance guarantee.",
      ].join("\n");
    } else {
      const parsed = tasks.split("\n").map((l) => {
        const m = l.match(/^\s*(.+?)[,:]?\s+(\d+(?:\.\d+)?)\s*[-,]\s*(\d+(?:\.\d+)?)\s*$/)
          || l.match(/^\s*(.+?),\s*(\d+(?:\.\d+)?),\s*(\d+(?:\.\d+)?)\s*$/);
        return m ? { name: m[1].trim(), low: Math.min(+m[2], +m[3]), high: Math.max(+m[2], +m[3]) } : null;
      }).filter((t): t is { name: string; low: number; high: number } => !!t && t.high > 0);
      if (!parsed.length) { setMsg("Add tasks as “Name, lowDays, highDays” (one per line) — empty runs are never charged."); return; }
      const triangular = (lo: number, hi: number) => {
        const modeV = (lo + hi) / 2, u = rng(), c = (modeV - lo) / (hi - lo || 1);
        return u < c ? lo + Math.sqrt(u * (hi - lo) * (modeV - lo))
          : hi - Math.sqrt((1 - u) * (hi - lo) * (hi - modeV));
      };
      const totals: number[] = [];
      for (let runI = 0; runI < 1000; runI++) totals.push(parsed.reduce((s, t) => s + triangular(t.low, t.high), 0));
      totals.sort((a, b) => a - b);
      const best = parsed.reduce((s, t) => s + t.low, 0), worst = parsed.reduce((s, t) => s + t.high, 0);
      chart = [10, 50, 80, 90].map((p) => ({ label: `P${p}`, value: Math.round(percentile(totals, p) * 10) / 10 }));
      text = [
        `🔮 WHAT-IF: PROJECT TIMELINE (seed ${seed} — 1,000 simulated runs, triangular estimates)`,
        ...parsed.map((t) => `• ${t.name}: ${t.low}–${t.high} days`),
        "",
        `Absolute best case (everything at low): ${best} days · worst case: ${worst} days`,
        `• P10 (very lucky):  ${percentile(totals, 10).toFixed(1)} days`,
        `• P50 (median):      ${percentile(totals, 50).toFixed(1)} days — plan around this`,
        `• P80 (safer bet):   ${percentile(totals, 80).toFixed(1)} days — promise this date`,
        `• P90 (buffered):    ${percentile(totals, 90).toFixed(1)} days`,
        "",
        `Suggested buffer over the median: ${(percentile(totals, 80) - percentile(totals, 50)).toFixed(1)} days.`,
        "Assumes tasks run one after another and estimates are honest. Parallel work shortens it; surprises lengthen it.",
        "⚠️ Planning estimate, not a promise — re-run as real progress replaces guesses.",
      ].join("\n");
    }
    if (!(await charge("orbit-sim"))) return;
    setOut(text); setBars(chart);
  }
  const maxBar = Math.max(1, ...bars.map((b) => b.value));

  return (
    <Card title="🔮 What-If Simulator" sub="Seeded, repeatable estimates — savings growth, habit compounding, project timelines. 1 credit per run (owner free). Education only, never financial advice.">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Scenario">
          <select className={IN} value={mode} onChange={(e) => { setMode(e.target.value); setOut(""); setBars([]); }}>
            <option value="savings">💰 Savings growth</option>
            <option value="habit">🔥 Habit compound</option>
            <option value="project">🗂️ Project timeline</option>
          </select>
        </Field>
        <Field label="Seed (same seed = same result)">
          <input className={IN} type="number" value={seed} onChange={(e) => setSeed(Number(e.target.value))} />
        </Field>
      </div>

      {mode === "savings" && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="Starting amount ($)"><input className={IN} type="number" min={0} value={start} onChange={(e) => setStart(Number(e.target.value))} /></Field>
          <Field label="Monthly add ($)"><input className={IN} type="number" min={0} value={monthly} onChange={(e) => setMonthly(Number(e.target.value))} /></Field>
          <Field label="Assumed return %/yr"><input className={IN} type="number" step="0.5" value={ret} onChange={(e) => setRet(Number(e.target.value))} /></Field>
          <Field label="Volatility %/yr"><input className={IN} type="number" min={0} max={60} value={vol} onChange={(e) => setVol(Number(e.target.value))} /></Field>
          <Field label="Years"><input className={IN} type="number" min={1} max={50} value={years} onChange={(e) => setYears(Number(e.target.value))} /></Field>
        </div>
      )}
      {mode === "habit" && (
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <Field label="Minutes per day"><input className={IN} type="number" min={1} max={1440} value={minsDay} onChange={(e) => setMinsDay(Number(e.target.value))} /></Field>
          <Field label="Skill growth %/month"><input className={IN} type="number" min={0} max={20} step="0.5" value={growth} onChange={(e) => setGrowth(Number(e.target.value))} /></Field>
          <Field label="Months"><input className={IN} type="number" min={1} max={120} value={months} onChange={(e) => setMonths(Number(e.target.value))} /></Field>
        </div>
      )}
      {mode === "project" && (
        <Field label="Tasks — one per line: Name, lowDays, highDays" className="mt-3">
          <textarea className={IN} rows={5} value={tasks} onChange={(e) => setTasks(e.target.value)} />
        </Field>
      )}
      <button className={`${BTN} mt-4`} onClick={run}>Run simulation · 1 credit</button>

      {!!bars.length && (
        <div className="mt-5 space-y-1.5" role="img"
          aria-label={`Bar chart: ${bars.map((b) => `${b.label} ${b.value.toLocaleString()}`).join(", ")}`}>
          {bars.map((b) => (
            <div key={b.label} className="flex items-center gap-2 text-xs text-slate-300">
              <span className="w-16 shrink-0 text-right">{b.label}</span>
              <div className="h-4 rounded bg-gradient-to-r from-violet-600 to-fuchsia-500" style={{ width: `${Math.max(2, (b.value / maxBar) * 70)}%` }} />
              <span>{b.value.toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}
      <Output text={out} name="what-if-simulation.txt" setMsg={setMsg} />
    </Card>
  );
}
