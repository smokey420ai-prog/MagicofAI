"use client";
/* Galaxy Workbench (Dec 23, 2026 QA + feature-gap cycle).
 * Similar-not-exact feature patterns researched from AI writing-canvas,
 * slide-deck, study, brand-kit, data-chart, code-playground and
 * accessibility apps — original Magic of AI Multiverse names/UI/copy/code.
 * Client-side tools run in-browser; AI edits use the existing Gody
 * chat lane (credits server-side, owner free). Local generations
 * charge 1 credit via the Wonder Tools charge pattern, only after
 * input validation; empty/failed runs are never charged. */
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import { chatAssistant } from "@/lib/api";
import { godPost } from "@/lib/god";
import { summarizeText, grammarCheck, makeFlashcards, makeSubtitles, readabilityTone } from "@/lib/realTools";

const TABS = [
  ["write", "✍️ Inkstar Canvas"],
  ["slides", "🖥️ Nova Deck"],
  ["data", "📊 Comet Charts"],
  ["study", "🃏 Memory Orbit"],
  ["campaign", "📣 Starbrand Kit"],
  ["code", "💻 Spellcode Playground"],
  ["access", "♿ Open Galaxy Access"],
  ["templates", "🧩 Templates"],
] as const;
type Tab = (typeof TABS)[number][0];

function download(name: string, content: string | Blob, type = "text/plain") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export default function WorkbenchClient() {
  const [tab, setTab] = useState<Tab>("write");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function charge(tool: string): Promise<boolean> {
    const key = `wb:${tool}:${Date.now()}:${Math.random().toString(36).slice(2, 10)}`;
    const r = await godPost<{ ok: boolean; credits_charged: number }>(
      "tools/real-tool/charge", { tool, idempotency_key: key }, true);
    if (r.live && r.data?.ok) {
      setMsg(r.data.credits_charged > 0 ? "1 credit charged for this run." : "Owner/free: 0 credits charged.");
      return true;
    }
    setMsg(r.error || "Could not charge credits — sign in / check balance, then retry. Nothing was charged.");
    return false;
  }
  async function ai(prompt: string): Promise<string> {
    setBusy(true);
    try {
      const r = await chatAssistant(prompt, []);
      const reply = (r.reply || "").trim();
      if (!reply || r.brain?.stub) { setMsg("Your avatar assistant's AI lane is unavailable right now — nothing extra charged by Workbench. Local tools still work."); return ""; }
      return reply;
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Galaxy Workbench tools">
        {TABS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === id ? "bg-violet-600 text-white" : "bg-white/10 text-slate-300 hover:bg-white/20"}`}>
            {label}
          </button>
        ))}
      </div>
      {msg && <p className="rounded-lg bg-violet-500/15 px-4 py-2 text-sm text-violet-200" role="status">{msg}</p>}
      {tab === "write" && <WriteTab ai={ai} busy={busy} charge={charge} setMsg={setMsg} />}
      {tab === "slides" && <SlidesTab ai={ai} busy={busy} charge={charge} setMsg={setMsg} />}
      {tab === "data" && <DataTab charge={charge} setMsg={setMsg} />}
      {tab === "study" && <StudyTab charge={charge} setMsg={setMsg} />}
      {tab === "campaign" && <CampaignTab ai={ai} busy={busy} setMsg={setMsg} />}
      {tab === "code" && <CodeTab ai={ai} busy={busy} setMsg={setMsg} />}
      {tab === "access" && <AccessTab charge={charge} setMsg={setMsg} />}
      {tab === "templates" && <TemplatesTab setTab={setTab} />}
      <p className="text-xs text-slate-500">
        Galaxy Workbench runs inside Magic of AI Multiverse. Manual editing, presenting, flipping cards and read-aloud are free;
        local generations cost 1 credit on success and AI edits use your avatar assistant&apos;s normal chat cost. Owner always free.
        Your drafts save on this device only unless you export or publish them.
      </p>
    </div>
  );
}

type AiFn = (p: string) => Promise<string>;

/* ---------------- Inkstar Canvas ---------------- */
function WriteTab({ ai, busy, charge, setMsg }: { ai: AiFn; busy: boolean; charge: (t: string) => Promise<boolean>; setMsg: (s: string) => void }) {
  const [title, setTitle] = useState("Untitled draft");
  const [doc, setDoc] = useState("");
  const [versions, setVersions] = useState<{ at: string; text: string }[]>([]);
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    try {
      const raw = localStorage.getItem("moa-workbench-doc");
      if (raw) { const d = JSON.parse(raw); setTitle(d.title || title); setDoc(d.doc || ""); setVersions(d.versions || []); }
    } catch { /* fresh */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    try { localStorage.setItem("moa-workbench-doc", JSON.stringify({ title, doc, versions })); } catch { /* full */ }
  }, [title, doc, versions]);
  const words = doc.trim() ? doc.trim().split(/\s+/).length : 0;
  const read = useMemo(() => (doc.trim().length > 80 ? readabilityTone(doc) : null), [doc]);

  function snapshot(text = doc) {
    if (!text.trim()) return;
    setVersions((v) => [{ at: new Date().toLocaleTimeString(), text }, ...v].slice(0, 12));
  }
  async function editSelection(action: string) {
    const el = ref.current; if (!el) return;
    const sel = doc.slice(el.selectionStart, el.selectionEnd) || doc;
    if (!sel.trim()) { setMsg("Write or paste some text first — empty edits are never charged."); return; }
    const instruction: Record<string, string> = {
      rewrite: "Rewrite this text clearly, keeping the meaning and facts. Return only the rewritten text.",
      shorten: "Shorten this text by about half, keeping key facts. Return only the shortened text.",
      expand: "Expand this text with helpful detail and examples, no invented facts. Return only the expanded text.",
      friendly: "Rewrite this text in a warm, friendly tone. Return only the rewritten text.",
      professional: "Rewrite this text in a polished professional tone. Return only the rewritten text.",
      simple: "Rewrite this text in plain simple language a kid could follow. Return only the rewritten text.",
    };
    const out = await ai(`${instruction[action]}\n\n---\n${sel.slice(0, 6000)}`);
    if (!out) return;
    snapshot();
    const start = doc.indexOf(sel);
    setDoc(start >= 0 ? doc.slice(0, start) + out + doc.slice(start + sel.length) : out);
    setMsg("AI edit applied. Previous version saved below — restore any time.");
  }
  async function localFix() {
    if (!doc.trim()) { setMsg("Write or paste some text first."); return; }
    const r = grammarCheck(doc);
    if (!(await charge("workbench-grammar"))) return;
    snapshot();
    setDoc(r.fixed);
    setMsg("Local clarity fixes: " + r.issues.join("; "));
  }
  async function localSummarize() {
    if (!doc.trim()) { setMsg("Write or paste some text first."); return; }
    const out = summarizeText(doc, 5);
    if (!out.trim()) { setMsg("Nothing to summarize yet — add a few sentences first. Nothing charged."); return; }
    if (!(await charge("workbench-summarize"))) return;
    snapshot();
    setDoc(out);
    setMsg("Extractive summary applied — original saved in versions.");
  }
  function speak() {
    if (!doc.trim()) return;
    speechSynthesis.cancel();
    speechSynthesis.speak(new SpeechSynthesisUtterance(doc.slice(0, 4000)));
  }
  return (
    <Card title="✍️ Inkstar Canvas" sub="Draft beside AI: select text, then rewrite / shorten / expand / change tone. Versions auto-save on this device.">
      <input value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Document title"
        className="mb-3 w-full rounded-lg bg-black/40 px-3 py-2 text-lg font-bold text-white outline-none ring-1 ring-white/10 focus:ring-violet-500" />
      <div className="mb-3 flex flex-wrap gap-2">
        {[["rewrite", "Rewrite"], ["shorten", "Shorten"], ["expand", "Expand"], ["friendly", "Friendly"], ["professional", "Professional"], ["simple", "Plain & simple"]].map(([a, l]) => (
          <button key={a} disabled={busy} onClick={() => void editSelection(a)}
            className="rounded-lg bg-violet-600 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Working…" : `${l} selection`}</button>
        ))}
        <button onClick={() => void localFix()} className="rounded-lg bg-white/10 px-3 py-1.5 text-sm text-white">Fix clarity (local) · 1 credit</button>
        <button onClick={() => void localSummarize()}
          className="rounded-lg bg-white/10 px-3 py-1.5 text-sm text-white">Summarize (local) · 1 credit</button>
      </div>
      <textarea ref={ref} value={doc} onChange={(e) => setDoc(e.target.value)} rows={14}
        placeholder="Start writing, or paste a draft. Select any part and use the buttons above — with nothing selected, the whole draft is edited."
        className="w-full rounded-lg bg-black/40 px-3 py-2 text-slate-100 outline-none ring-1 ring-white/10 focus:ring-violet-500" />
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-slate-400">{words} words{read ? ` · ${read.split("\n")[0]}` : ""}</span>
        <span className="flex-1" />
        <button onClick={speak} className="rounded-lg bg-white/10 px-3 py-1.5 text-white">🔊 Read aloud</button>
        <button onClick={() => download(`${title || "draft"}.md`, `# ${title}\n\n${doc}`, "text/markdown")} className="rounded-lg bg-white/10 px-3 py-1.5 text-white">Export .md</button>
        <button onClick={() => download(`${title || "draft"}.txt`, doc)} className="rounded-lg bg-white/10 px-3 py-1.5 text-white">Export .txt</button>
        <button onClick={() => { const w = window.open("", "_blank"); if (w) { w.document.write(`<title>${esc(title)}</title><body style="font-family:Georgia,serif;max-width:720px;margin:40px auto;line-height:1.6"><h1>${esc(title)}</h1>${doc.split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("")}</body>`); w.document.close(); w.print(); } }}
          className="rounded-lg bg-white/10 px-3 py-1.5 text-white">Print / PDF</button>
      </div>
      {versions.length > 0 && (
        <div className="mt-4">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">Version history (this device)</h3>
          <ul className="mt-2 space-y-1">
            {versions.map((v, i) => (
              <li key={i} className="flex items-center gap-3 text-sm text-slate-300">
                <span>{v.at} · {v.text.trim().split(/\s+/).length} words</span>
                <button className="text-violet-300 underline" onClick={() => { snapshot(); setDoc(v.text); }}>Restore</button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

/* ---------------- Nova Deck ---------------- */
interface Slide { title: string; bullets: string[]; notes: string }
const THEMES = [
  ["Nebula", "from-violet-900 via-indigo-950 to-black", "#a78bfa"],
  ["Solar", "from-amber-600 via-orange-900 to-black", "#fbbf24"],
  ["Ocean", "from-cyan-800 via-blue-950 to-black", "#22d3ee"],
  ["Rose", "from-pink-800 via-rose-950 to-black", "#f472b6"],
] as const;
function parseDeck(text: string): Slide[] {
  const slides: Slide[] = [];
  for (const block of text.split(/\n\s*\n/)) {
    const lines = block.split(/\n/).map((l) => l.replace(/^#+\s*/, "").trim()).filter(Boolean);
    if (!lines.length) continue;
    const [title, ...rest] = lines;
    slides.push({ title: title.replace(/^slide\s*\d+[:.-]?\s*/i, ""), bullets: rest.map((l) => l.replace(/^[-*•]\s*/, "")), notes: "" });
  }
  return slides.slice(0, 30);
}
function SlidesTab({ ai, busy, charge, setMsg }: { ai: AiFn; busy: boolean; charge: (t: string) => Promise<boolean>; setMsg: (s: string) => void }) {
  const [topic, setTopic] = useState("");
  const [outline, setOutline] = useState("My Big Idea\n- The problem\n- Why now\n\nThe Solution\n- How it works\n- What makes it different\n\nNext Steps\n- Try it\n- Share feedback");
  const [slides, setSlides] = useState<Slide[]>(() => parseDeck(outline));
  const [theme, setTheme] = useState(0);
  const [present, setPresent] = useState(-1);
  async function aiOutline() {
    if (!topic.trim()) { setMsg("Give the deck a topic first."); return; }
    const out = await ai(`Write a slide deck outline about: ${topic}. 6-8 slides. Format exactly: slide title on its own line, then 3-4 bullet lines starting with "- ", blank line between slides. No numbering, no extra commentary.`);
    if (!out) return;
    setOutline(out); setSlides(parseDeck(out)); setMsg("Deck built — edit any slide card, pick a theme, then Present or export.");
  }
  async function buildLocal() {
    if (!outline.trim()) { setMsg("Add an outline first — empty runs are never charged."); return; }
    if (!(await charge("workbench-slides"))) return;
    setSlides(parseDeck(outline));
  }
  function exportHtml() {
    const [, , accent] = THEMES[theme];
    const body = slides.map((s, i) => `<section style="min-height:92vh;display:flex;flex-direction:column;justify-content:center;padding:6vw;background:linear-gradient(135deg,#150826,#05010f);color:#fff;font-family:system-ui"><p style="color:${accent};letter-spacing:.2em">${i + 1} / ${slides.length}</p><h1 style="font-size:clamp(28px,5vw,56px);margin:.2em 0">${esc(s.title)}</h1><ul style="font-size:clamp(16px,2.4vw,26px);line-height:1.7">${s.bullets.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>${s.notes ? `<aside style="opacity:.6">Notes: ${esc(s.notes)}</aside>` : ""}</section>`).join("");
    download("magic-of-ai-deck.html", `<!doctype html><meta charset="utf-8"><title>${esc(slides[0]?.title || "Deck")}</title>${body}`, "text/html");
  }
  if (present >= 0 && slides[present]) {
    const s = slides[present];
    return (
      <div className={`fixed inset-0 z-50 flex flex-col justify-center bg-gradient-to-br ${THEMES[theme][1]} p-8 text-white sm:p-16`}
        onClick={() => setPresent((p) => (p + 1 < slides.length ? p + 1 : -1))}>
        <p className="text-sm tracking-[.3em] text-slate-300">{present + 1} / {slides.length} · tap for next · Esc in browser to exit fullscreen</p>
        <h2 className="mt-4 text-4xl font-black sm:text-6xl">{s.title}</h2>
        <ul className="mt-6 list-disc space-y-3 pl-6 text-xl sm:text-3xl">{s.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>
        <div className="mt-10 flex gap-3" onClick={(e) => e.stopPropagation()}>
          <button className="rounded-lg bg-white/15 px-4 py-2" onClick={() => setPresent((p) => Math.max(0, p - 1))}>← Back</button>
          <button className="rounded-lg bg-white/15 px-4 py-2" onClick={() => setPresent(-1)}>Exit present</button>
        </div>
      </div>
    );
  }
  return (
    <Card title="🖥️ Nova Deck Studio" sub="Outline first, then editable slide cards, themes, present mode and export. AI outline uses your avatar assistant's chat cost; building from your own outline is 1 credit.">
      <div className="flex flex-wrap gap-2">
        <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Deck topic — e.g. Pitch my bakery app to investors"
          className="min-w-64 flex-1 rounded-lg bg-black/40 px-3 py-2 text-white outline-none ring-1 ring-white/10 focus:ring-violet-500" />
        <button disabled={busy} onClick={() => void aiOutline()} className="rounded-lg bg-violet-600 px-4 py-2 font-semibold text-white disabled:opacity-50">{busy ? "Writing…" : "AI outline → deck"}</button>
      </div>
      <textarea value={outline} onChange={(e) => setOutline(e.target.value)} rows={7} aria-label="Deck outline"
        className="mt-3 w-full rounded-lg bg-black/40 px-3 py-2 font-mono text-sm text-slate-100 outline-none ring-1 ring-white/10 focus:ring-violet-500" />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button onClick={() => void buildLocal()} className="rounded-lg bg-white/10 px-4 py-2 font-semibold text-white">Build deck from outline · 1 credit</button>
        {THEMES.map(([name], i) => (
          <button key={name} onClick={() => setTheme(i)} aria-pressed={theme === i}
            className={`rounded-full px-3 py-1.5 text-sm ${theme === i ? "bg-fuchsia-600 text-white" : "bg-white/10 text-slate-300"}`}>{name}</button>
        ))}
        <span className="flex-1" />
        <button disabled={!slides.length} onClick={() => setPresent(0)} className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white disabled:opacity-50">▶ Present</button>
        <button disabled={!slides.length} onClick={exportHtml} className="rounded-lg bg-white/10 px-4 py-2 text-white disabled:opacity-50">Export HTML deck</button>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {slides.map((s, i) => (
          <div key={i} className={`rounded-2xl bg-gradient-to-br ${THEMES[theme][1]} p-5 ring-1 ring-white/15`}>
            <p className="text-xs tracking-[.25em] text-slate-300">{i + 1} / {slides.length}</p>
            <input value={s.title} aria-label={`Slide ${i + 1} title`}
              onChange={(e) => setSlides(slides.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))}
              className="mt-1 w-full bg-transparent text-2xl font-black text-white outline-none" />
            <textarea value={s.bullets.join("\n")} rows={Math.max(2, s.bullets.length)} aria-label={`Slide ${i + 1} bullets, one per line`}
              onChange={(e) => setSlides(slides.map((x, j) => (j === i ? { ...x, bullets: e.target.value.split("\n") } : x)))}
              className="mt-2 w-full bg-transparent text-slate-100 outline-none" />
            <input value={s.notes} placeholder="Speaker notes…" aria-label={`Slide ${i + 1} speaker notes`}
              onChange={(e) => setSlides(slides.map((x, j) => (j === i ? { ...x, notes: e.target.value } : x)))}
              className="mt-2 w-full rounded bg-black/30 px-2 py-1 text-sm text-slate-300 outline-none placeholder:text-slate-500" />
            <div className="mt-3 flex gap-2 text-sm">
              <button aria-label={`Move slide ${i + 1} up`} className="rounded bg-white/15 px-2 py-1 text-white" disabled={i === 0}
                onClick={() => { const n = [...slides]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; setSlides(n); }}>↑</button>
              <button aria-label={`Move slide ${i + 1} down`} className="rounded bg-white/15 px-2 py-1 text-white" disabled={i === slides.length - 1}
                onClick={() => { const n = [...slides]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; setSlides(n); }}>↓</button>
              <button className="rounded bg-white/15 px-2 py-1 text-white"
                onClick={() => setSlides([...slides.slice(0, i + 1), { title: "New slide", bullets: ["Point one"], notes: "" }, ...slides.slice(i + 1)])}>+ Slide</button>
              <button className="rounded bg-red-500/30 px-2 py-1 text-white"
                onClick={() => setSlides(slides.filter((_, j) => j !== i))}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

/* ---------------- Comet Charts ---------------- */
function parseCsv(text: string): string[][] {
  return text.trim().split(/\r?\n/).filter(Boolean).map((line) => {
    const cells: string[] = []; let cur = "", q = false;
    for (const ch of line) {
      if (ch === '"') q = !q;
      else if (ch === "," && !q) { cells.push(cur.trim()); cur = ""; }
      else cur += ch;
    }
    cells.push(cur.trim()); return cells;
  });
}
function DataTab({ charge, setMsg }: { charge: (t: string) => Promise<boolean>; setMsg: (s: string) => void }) {
  const [csv, setCsv] = useState("Month,Sales,Costs\nJan,120,80\nFeb,180,95\nMar,150,90\nApr,240,110\nMay,210,105");
  const [rows, setRows] = useState<string[][]>([]);
  const [col, setCol] = useState(1);
  const [kind, setKind] = useState<"bar" | "line" | "donut">("bar");
  async function build() {
    const parsed = parseCsv(csv);
    if (parsed.length < 2 || parsed[0].length < 2) { setMsg("Paste CSV with a header row and at least one data row — empty runs are never charged."); return; }
    if (!(await charge("workbench-data"))) return;
    setRows(parsed); setCol(Math.min(1, parsed[0].length - 1));
  }
  const data = rows.slice(1).map((r) => ({ label: r[0] || "", value: Number(String(r[col]).replace(/[^0-9.-]/g, "")) || 0 }));
  const max = Math.max(...data.map((d) => d.value), 1);
  const sum = data.reduce((a, d) => a + d.value, 0);
  const COLORS = ["#a78bfa", "#22d3ee", "#f472b6", "#fbbf24", "#34d399", "#fb7185", "#60a5fa", "#e879f9"];
  const chart = (() => {
    if (!data.length) return null;
    if (kind === "donut") {
      let acc = 0; const R = 90, C = 2 * Math.PI * R;
      return (
        <svg viewBox="0 0 260 260" className="mx-auto w-64" role="img" aria-label="Donut chart">
          {data.map((d, i) => {
            const frac = sum ? d.value / sum : 0; const off = acc; acc += frac;
            return <circle key={i} cx="130" cy="130" r={R} fill="none" stroke={COLORS[i % COLORS.length]} strokeWidth="42"
              strokeDasharray={`${frac * C} ${C}`} strokeDashoffset={-off * C} transform="rotate(-90 130 130)" />;
          })}
          <text x="130" y="126" textAnchor="middle" fill="#fff" fontSize="22" fontWeight="800">{sum.toLocaleString()}</text>
          <text x="130" y="148" textAnchor="middle" fill="#94a3b8" fontSize="12">total</text>
        </svg>
      );
    }
    const W = 640, H = 300, pad = 36, bw = (W - pad * 2) / Math.max(data.length, 1);
    const pts = data.map((d, i) => [pad + bw * i + bw / 2, H - pad - (d.value / max) * (H - pad * 2)] as const);
    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${kind} chart`}>
        {kind === "bar" && data.map((d, i) => (
          <g key={i}>
            <rect x={pad + bw * i + 4} y={H - pad - (d.value / max) * (H - pad * 2)} width={Math.max(bw - 8, 4)}
              height={(d.value / max) * (H - pad * 2)} rx="5" fill={COLORS[i % COLORS.length]} />
            <text x={pad + bw * i + bw / 2} y={H - pad - (d.value / max) * (H - pad * 2) - 6} textAnchor="middle" fill="#e2e8f0" fontSize="13">{d.value}</text>
          </g>
        ))}
        {kind === "line" && <>
          <polyline fill="none" stroke="#a78bfa" strokeWidth="3" points={pts.map((p) => p.join(",")).join(" ")} />
          {pts.map((p, i) => <g key={i}><circle cx={p[0]} cy={p[1]} r="5" fill="#22d3ee" />
            <text x={p[0]} y={p[1] - 10} textAnchor="middle" fill="#e2e8f0" fontSize="13">{data[i].value}</text></g>)}
        </>}
        {data.map((d, i) => <text key={`l${i}`} x={pad + bw * i + bw / 2} y={H - 10} textAnchor="middle" fill="#94a3b8" fontSize="12">{d.label.slice(0, 10)}</text>)}
      </svg>
    );
  })();
  return (
    <Card title="📊 Comet Charts" sub="Paste or upload CSV → table, stats and a chart you can download. Runs on your device; 1 credit per build.">
      <textarea value={csv} onChange={(e) => setCsv(e.target.value)} rows={7} aria-label="CSV data"
        className="w-full rounded-lg bg-black/40 px-3 py-2 font-mono text-sm text-slate-100 outline-none ring-1 ring-white/10 focus:ring-violet-500" />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button onClick={() => void build()} className="rounded-lg bg-violet-600 px-4 py-2 font-semibold text-white">Build chart · 1 credit</button>
        <label className="cursor-pointer rounded-lg bg-white/10 px-4 py-2 text-white">
          Upload .csv
          <input type="file" accept=".csv,text/csv,text/plain" className="hidden"
            onChange={async (e) => { const f = e.target.files?.[0]; if (f) setCsv(await f.text()); }} />
        </label>
        {rows.length > 0 && <>
          <select value={col} onChange={(e) => setCol(Number(e.target.value))} aria-label="Value column"
            className="rounded-lg bg-black/60 px-3 py-2 text-white ring-1 ring-white/10">
            {rows[0].map((h, i) => i > 0 && <option key={i} value={i}>{h}</option>)}
          </select>
          {(["bar", "line", "donut"] as const).map((k) => (
            <button key={k} onClick={() => setKind(k)} aria-pressed={kind === k}
              className={`rounded-full px-3 py-1.5 text-sm capitalize ${kind === k ? "bg-fuchsia-600 text-white" : "bg-white/10 text-slate-300"}`}>{k}</button>
          ))}
        </>}
      </div>
      {rows.length > 0 && (
        <div className="mt-5 space-y-4">
          <div className="rounded-2xl bg-black/40 p-4 ring-1 ring-white/10">{chart}
            <div className="mt-2 flex flex-wrap gap-3 text-sm text-slate-300">
              {data.map((d, i) => <span key={i}><span className="mr-1 inline-block h-3 w-3 rounded" style={{ background: COLORS[i % COLORS.length] }} />{d.label}: {d.value}</span>)}
            </div>
          </div>
          <p className="text-sm text-slate-300">
            {rows[0][col]} — total <b className="text-white">{sum.toLocaleString()}</b> · average{" "}
            <b className="text-white">{data.length ? (sum / data.length).toFixed(1) : 0}</b> · high{" "}
            <b className="text-white">{Math.max(...data.map((d) => d.value))}</b> · low{" "}
            <b className="text-white">{Math.min(...data.map((d) => d.value))}</b> · {data.length} rows
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr>{rows[0].map((h, i) => <th key={i} className="border-b border-white/15 px-2 py-1 text-slate-300">{h}</th>)}</tr></thead>
              <tbody>{rows.slice(1, 51).map((r, i) => (
                <tr key={i}>{r.map((c, j) => <td key={j} className="border-b border-white/5 px-2 py-1 text-slate-200">{c}</td>)}</tr>
              ))}</tbody>
            </table>
          </div>
          <button className="rounded-lg bg-white/10 px-4 py-2 text-white"
            onClick={() => download("cleaned-data.csv", rows.map((r) => r.join(",")).join("\n"), "text/csv")}>Download cleaned CSV</button>
        </div>
      )}
    </Card>
  );
}

/* ---------------- Memory Orbit ---------------- */
interface StudyCard { q: string; a: string; due: number; box: number }
function StudyTab({ charge, setMsg }: { charge: (t: string) => Promise<boolean>; setMsg: (s: string) => void }) {
  const [notes, setNotes] = useState("Photosynthesis: plants turn sunlight, water and CO2 into oxygen and energy\nGravity is the force that pulls objects toward each other\nMitochondria: the part of the cell that makes most of its energy");
  const [cards, setCards] = useState<StudyCard[]>([]);
  const [idx, setIdx] = useState(0);
  const [flip, setFlip] = useState(false);
  useEffect(() => {
    try { const raw = localStorage.getItem("moa-study-deck"); if (raw) setCards(JSON.parse(raw)); } catch { /* fresh */ }
  }, []);
  useEffect(() => { try { localStorage.setItem("moa-study-deck", JSON.stringify(cards)); } catch { /* full */ } }, [cards]);
  async function build() {
    if (!notes.trim()) { setMsg("Paste notes first (Term: definition lines work best) — empty runs are never charged."); return; }
    const made = makeFlashcards(notes);
    if (!made.length) { setMsg("No cards could be made from that text — try Term: definition lines. Nothing charged."); return; }
    if (!(await charge("workbench-study"))) return;
    setCards(made.map((c) => ({ ...c, due: Date.now(), box: 0 }))); setIdx(0); setFlip(false);
    setMsg(`${made.length} cards made. Grade yourself honestly — cards you miss come back sooner (spaced repetition).`);
  }
  const due = cards.filter((c) => c.due <= Date.now());
  const current = due[Math.min(idx, Math.max(due.length - 1, 0))];
  function grade(know: boolean) {
    if (!current) return;
    const box = know ? Math.min(current.box + 1, 5) : 0;
    const days = [0, 1, 2, 4, 7, 14][box];
    setCards(cards.map((c) => (c === current ? { ...c, box, due: Date.now() + days * 86400000 + (know ? 0 : 60000) } : c)));
    setFlip(false); setIdx(0);
  }
  return (
    <Card title="🃏 Memory Orbit" sub="Your notes → flashcards with spaced repetition. Deck saves on this device. Topic decks live in Flashcards & Quizzes.">
      <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={6} aria-label="Study notes"
        className="w-full rounded-lg bg-black/40 px-3 py-2 text-slate-100 outline-none ring-1 ring-white/10 focus:ring-violet-500" />
      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={() => void build()} className="rounded-lg bg-violet-600 px-4 py-2 font-semibold text-white">Make cards from notes · 1 credit</button>
        <Link href="/learning-sets" className="rounded-lg bg-white/10 px-4 py-2 text-white">Topic decks & quizzes →</Link>
        {cards.length > 0 && <button className="rounded-lg bg-white/10 px-4 py-2 text-white"
          onClick={() => download("study-deck.tsv", cards.map((c) => `${c.q}\t${c.a}`).join("\n"))}>Export TSV (flashcard apps)</button>}
      </div>
      {cards.length > 0 && (
        <div className="mt-5">
          <p className="text-sm text-slate-300">{cards.length} cards · <b className="text-white">{due.length} due now</b></p>
          {current ? (
            <div className="mt-3">
              <button onClick={() => setFlip(!flip)} aria-label="Flip card"
                className="flex min-h-44 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-violet-900 to-black p-8 text-center text-2xl font-bold text-white ring-1 ring-violet-500/40">
                {flip ? current.a : current.q}
              </button>
              <p className="mt-2 text-center text-xs text-slate-500">Tap card to {flip ? "see question" : "reveal answer"}</p>
              <div className="mt-3 flex justify-center gap-3">
                <button onClick={() => grade(false)} className="rounded-lg bg-rose-600 px-5 py-2 font-semibold text-white">Still learning</button>
                <button onClick={() => grade(true)} className="rounded-lg bg-emerald-600 px-5 py-2 font-semibold text-white">I know this</button>
              </div>
            </div>
          ) : <p className="mt-3 rounded-lg bg-emerald-500/15 px-4 py-3 text-emerald-200">🎉 All caught up — next cards come due on their schedule. Come back tomorrow.</p>}
        </div>
      )}
    </Card>
  );
}

/* ---------------- Starbrand Kit ---------------- */
function CampaignTab({ ai, busy, setMsg }: { ai: AiFn; busy: boolean; setMsg: (s: string) => void }) {
  const [brand, setBrand] = useState({ name: "", offer: "", audience: "", voice: "bold and friendly", color: "#a78bfa" });
  const [out, setOut] = useState("");
  useEffect(() => {
    try { const raw = localStorage.getItem("moa-brand-profile"); if (raw) setBrand(JSON.parse(raw)); } catch { /* fresh */ }
  }, []);
  useEffect(() => { try { localStorage.setItem("moa-brand-profile", JSON.stringify(brand)); } catch { /* full */ } }, [brand]);
  async function generate() {
    if (!brand.name.trim() || !brand.offer.trim()) { setMsg("Add your brand name and what you're offering first."); return; }
    const text = await ai(
      `Create a mini campaign kit. Brand: ${brand.name}. Offer: ${brand.offer}. Audience: ${brand.audience || "general"}. Voice: ${brand.voice}. ` +
      `Sections with headings: 5 taglines; 3 social posts (short, with hashtags); 1 ad (headline + 2 lines); 7-day posting calendar (day: idea). Ready to copy-paste, no preamble.`);
    if (text) { setOut(text); setMsg("Campaign kit ready — copy sections into Social Maker, or download the whole kit."); }
  }
  const field = "w-full rounded-lg bg-black/40 px-3 py-2 text-white outline-none ring-1 ring-white/10 focus:ring-violet-500";
  return (
    <Card title="📣 Starbrand Kit" sub="Save your brand profile once (this device), then generate taglines, posts, an ad and a 7-day calendar in your voice.">
      <div className="grid gap-3 sm:grid-cols-2">
        <input className={field} placeholder="Brand / business name" value={brand.name} onChange={(e) => setBrand({ ...brand, name: e.target.value })} />
        <input className={field} placeholder="What are you offering?" value={brand.offer} onChange={(e) => setBrand({ ...brand, offer: e.target.value })} />
        <input className={field} placeholder="Who is it for?" value={brand.audience} onChange={(e) => setBrand({ ...brand, audience: e.target.value })} />
        <div className="flex gap-2">
          <input className={field} placeholder="Voice — e.g. bold and friendly" value={brand.voice} onChange={(e) => setBrand({ ...brand, voice: e.target.value })} />
          <input type="color" aria-label="Brand color" value={brand.color} onChange={(e) => setBrand({ ...brand, color: e.target.value })}
            className="h-11 w-14 shrink-0 cursor-pointer rounded-lg bg-black/40 ring-1 ring-white/10" />
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button disabled={busy} onClick={() => void generate()} className="rounded-lg bg-violet-600 px-4 py-2 font-semibold text-white disabled:opacity-50">
          {busy ? "Creating…" : "Generate campaign kit (your avatar)"}</button>
        <Link href="/makers?maker=logo" className="rounded-lg bg-white/10 px-4 py-2 text-white">Logo maker</Link>
        <Link href="/makers?maker=brand_kit" className="rounded-lg bg-white/10 px-4 py-2 text-white">Full brand kit ZIP</Link>
        <Link href="/social-maker" className="rounded-lg bg-white/10 px-4 py-2 text-white">Social Maker</Link>
        {out && <button className="rounded-lg bg-white/10 px-4 py-2 text-white"
          onClick={() => download(`${brand.name || "campaign"}-kit.md`, `# ${brand.name} — Starbrand Kit\n\n${out}`, "text/markdown")}>Download kit</button>}
      </div>
      {out && <pre className="mt-4 whitespace-pre-wrap rounded-2xl bg-black/40 p-5 text-sm leading-relaxed text-slate-100 ring-1 ring-white/10"
        style={{ borderTop: `4px solid ${brand.color}` }}>{out}</pre>}
    </Card>
  );
}

/* ---------------- Spellcode Playground ---------------- */
const CODE_STARTERS: Record<string, string> = {
  "Galaxy button": `<style>body{background:#0b0221;color:#fff;font-family:system-ui;display:grid;place-items:center;height:100vh;margin:0}
button{background:linear-gradient(90deg,#7c3aed,#db2777);color:#fff;border:0;padding:16px 32px;border-radius:999px;font-size:20px;cursor:pointer}</style>
<button onclick="this.textContent='✨ Magic! '+(++n)">Tap me</button>
<script>let n=0;console.log("playground ready")</script>`,
  "Star canvas": `<canvas id="c" width="640" height="400" style="background:#05010f;width:100%"></canvas>
<script>const x=document.getElementById('c').getContext('2d');
for(let i=0;i<300;i++){x.fillStyle='hsl('+(260+Math.random()*80)+',90%,'+(60+Math.random()*40)+'%)';
x.beginPath();x.arc(Math.random()*640,Math.random()*400,Math.random()*2+0.4,0,7);x.fill()}</script>`,
  "Counter app": `<div style="font-family:system-ui;text-align:center;padding:40px">
<h1 id="n">0</h1><button onclick="n.textContent=++c">+1</button>
<button onclick="n.textContent=--c">-1</button></div>
<script>let c=0</script>`,
};
function CodeTab({ ai, busy, setMsg }: { ai: AiFn; busy: boolean; setMsg: (s: string) => void }) {
  const [code, setCode] = useState(CODE_STARTERS["Galaxy button"]);
  const [runCode, setRunCode] = useState(code);
  const [explain, setExplain] = useState("");
  async function ask(kind: string) {
    if (!code.trim()) { setMsg("Add some code first."); return; }
    const out = await ai(kind === "explain"
      ? `Explain this HTML/CSS/JS simply, section by section, for a beginner:\n\n${code.slice(0, 5000)}`
      : `Fix any bugs in this HTML/CSS/JS and return ONLY the corrected full code, no commentary:\n\n${code.slice(0, 5000)}`);
    if (!out) return;
    if (kind === "explain") setExplain(out);
    else { const clean = out.replace(/^```(?:html)?\n?/i, "").replace(/\n?```$/, ""); setCode(clean); setRunCode(clean); setMsg("Fixed code applied and running in preview."); }
  }
  return (
    <Card title="💻 Spellcode Playground" sub="Write HTML/CSS/JS, run it in a sandboxed preview (your code can't touch your account), ask your avatar to explain or fix.">
      <div className="mb-3 flex flex-wrap gap-2">
        {Object.keys(CODE_STARTERS).map((name) => (
          <button key={name} className="rounded-full bg-white/10 px-3 py-1.5 text-sm text-slate-200"
            onClick={() => { setCode(CODE_STARTERS[name]); setRunCode(CODE_STARTERS[name]); }}>{name}</button>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <textarea value={code} onChange={(e) => setCode(e.target.value)} rows={16} spellCheck={false} aria-label="Code editor"
          className="w-full rounded-lg bg-black/60 px-3 py-2 font-mono text-sm text-emerald-100 outline-none ring-1 ring-white/10 focus:ring-violet-500" />
        <iframe title="Code preview" sandbox="allow-scripts" srcDoc={runCode}
          className="h-full min-h-80 w-full rounded-lg bg-white ring-1 ring-white/15" />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={() => setRunCode(code)} className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white">▶ Run</button>
        <button disabled={busy} onClick={() => void ask("explain")} className="rounded-lg bg-violet-600 px-4 py-2 font-semibold text-white disabled:opacity-50">Explain with your avatar</button>
        <button disabled={busy} onClick={() => void ask("fix")} className="rounded-lg bg-violet-600 px-4 py-2 font-semibold text-white disabled:opacity-50">Fix with your avatar</button>
        <button onClick={() => download("magic-of-ai-page.html", code, "text/html")} className="rounded-lg bg-white/10 px-4 py-2 text-white">Download .html</button>
        <Link href="/app-builder" className="rounded-lg bg-white/10 px-4 py-2 text-white">AI App Builder →</Link>
      </div>
      {explain && <pre className="mt-4 whitespace-pre-wrap rounded-2xl bg-black/40 p-5 text-sm leading-relaxed text-slate-100 ring-1 ring-white/10">{explain}</pre>}
    </Card>
  );
}

/* ---------------- Open Galaxy Access ---------------- */
function luminance(hex: string): number {
  const c = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(c.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function AccessTab({ charge, setMsg }: { charge: (t: string) => Promise<boolean>; setMsg: (s: string) => void }) {
  const [text, setText] = useState("");
  const [fg, setFg] = useState("#ffffff");
  const [bg, setBg] = useState("#4c1d95");
  const [secs, setSecs] = useState(3);
  const ratio = useMemo(() => {
    const [l1, l2] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
    return (l1 + 0.05) / (l2 + 0.05);
  }, [fg, bg]);
  async function captions(vtt: boolean) {
    const lines = text.split(/\n+/).filter((l) => l.trim());
    if (!lines.length) { setMsg("Paste caption lines first (one per line) — empty runs are never charged."); return; }
    if (!(await charge("workbench-access"))) return;
    download(vtt ? "captions.vtt" : "captions.srt", makeSubtitles(lines, Math.max(1, secs), vtt));
    setMsg(`Caption file downloaded (${lines.length} cues, ${secs}s each). Edit timings in any text editor.`);
  }
  return (
    <div className="space-y-6">
      <Card title="♿ Read-aloud & captions" sub="Paste text: hear it read aloud free, or turn lines into a downloadable caption file (1 credit).">
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} aria-label="Text for read-aloud and captions"
          placeholder={"Welcome to my video\nToday we make something magical\nTap subscribe for more"}
          className="w-full rounded-lg bg-black/40 px-3 py-2 text-slate-100 outline-none ring-1 ring-white/10 focus:ring-violet-500" />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button className="rounded-lg bg-violet-600 px-4 py-2 font-semibold text-white"
            onClick={() => { if (text.trim()) { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(text.slice(0, 4000))); } }}>🔊 Read aloud (free)</button>
          <button className="rounded-lg bg-white/10 px-4 py-2 text-white" onClick={() => speechSynthesis.cancel()}>Stop</button>
          <label className="text-sm text-slate-300">Seconds per caption{" "}
            <input type="number" min={1} max={15} value={secs} onChange={(e) => setSecs(Number(e.target.value))}
              className="w-16 rounded bg-black/50 px-2 py-1 text-white ring-1 ring-white/10" /></label>
          <button className="rounded-lg bg-white/10 px-4 py-2 text-white" onClick={() => void captions(false)}>Download .srt · 1 credit</button>
          <button className="rounded-lg bg-white/10 px-4 py-2 text-white" onClick={() => void captions(true)}>Download .vtt · 1 credit</button>
          <Link href="/audio" className="rounded-lg bg-white/10 px-4 py-2 text-white">Transcribe audio →</Link>
        </div>
        <p className="mt-3 text-xs text-slate-500">Alt-text tip: describe what matters in the image in one sentence, starting with the subject — e.g. “A wizard holding a glowing orb under a purple galaxy.” Image makers can draft alt text from your prompt; always check it matches the picture.</p>
      </Card>
      <Card title="🎨 Color contrast checker" sub="Make sure text is readable on its background (WCAG: 4.5:1 normal text, 3:1 large text). Free, instant.">
        <div className="flex flex-wrap items-center gap-4">
          <label className="text-sm text-slate-300">Text <input type="color" value={fg} onChange={(e) => setFg(e.target.value)} className="ml-1 h-10 w-14 cursor-pointer rounded bg-black/40 align-middle" /></label>
          <label className="text-sm text-slate-300">Background <input type="color" value={bg} onChange={(e) => setBg(e.target.value)} className="ml-1 h-10 w-14 cursor-pointer rounded bg-black/40 align-middle" /></label>
          <div className="rounded-xl px-5 py-3 text-lg font-bold" style={{ color: fg, background: bg }}>Galaxy preview text</div>
          <p className="text-slate-200">Contrast <b className="text-white">{ratio.toFixed(2)}:1</b> —{" "}
            {ratio >= 4.5 ? <span className="text-emerald-300">✅ passes normal text</span>
              : ratio >= 3 ? <span className="text-amber-300">⚠️ large text only</span>
              : <span className="text-rose-300">❌ too low — pick stronger colors</span>}</p>
        </div>
      </Card>
    </div>
  );
}

/* ---------------- Templates ---------------- */
const TEMPLATES: { icon: string; name: string; blurb: string; tab?: Tab; href?: string }[] = [
  { icon: "🚀", name: "Pitch deck", blurb: "Problem → solution → ask, as editable slides", tab: "slides" },
  { icon: "✍️", name: "Blog post draft", blurb: "Write with AI rewrite/tone tools beside you", tab: "write" },
  { icon: "📊", name: "Sales chart", blurb: "Paste monthly numbers, get a chart + stats", tab: "data" },
  { icon: "🃏", name: "Exam cram deck", blurb: "Notes → flashcards that reschedule themselves", tab: "study" },
  { icon: "📣", name: "Product launch kit", blurb: "Taglines, posts, ad + 7-day calendar", tab: "campaign" },
  { icon: "💻", name: "Mini web page", blurb: "Starter code with live sandboxed preview", tab: "code" },
  { icon: "♿", name: "Caption my video", blurb: "Lines → .srt/.vtt caption file + read-aloud", tab: "access" },
  { icon: "🎵", name: "Song → music video", blurb: "Nebula Songforge takes, then Starframe Cinema render", href: "/music" },
  { icon: "📚", name: "Bedtime story book", blurb: "Chapter story with choices + narration", href: "/audiobooks" },
  { icon: "🎙️", name: "Podcast episode", blurb: "Record, clean up, transcript, show notes", href: "/audio" },
  { icon: "🖼️", name: "Logo + brand kit", blurb: "Logo maker, then the full ZIP brand kit", href: "/makers?maker=brand_kit" },
  { icon: "🤖", name: "My agent team", blurb: "Assistant, Avatar and agents in My Realm", href: "/my-realm" },
];
function TemplatesTab({ setTab }: { setTab: (t: Tab) => void }) {
  return (
    <Card title="🧩 Launchpad Templates" sub="Start from a proven shape instead of a blank page — every template opens the real studio, nothing is a mockup.">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {TEMPLATES.map((t) => {
          const inner = (
            <>
              <p className="text-lg"><span aria-hidden>{t.icon}</span> <span className="font-semibold text-white">{t.name}</span></p>
              <p className="mt-1 text-sm text-slate-400">{t.blurb}</p>
            </>
          );
          const cls = "block h-full rounded-2xl bg-black/30 p-5 text-left ring-1 ring-white/10 transition hover:ring-fuchsia-500/50";
          return t.href
            ? <Link key={t.name} href={t.href} className={cls}>{inner}</Link>
            : <button key={t.name} onClick={() => t.tab && setTab(t.tab)} className={cls}>{inner}</button>;
        })}
      </div>
    </Card>
  );
}
