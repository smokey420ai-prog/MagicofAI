"use client";
/* Wonder Tools (Dec 23, 2026): working in-app equivalents for cataloged
 * generic capabilities (summarize, subtitles, grammar, prompt
 * optimizer, background remover, study mode, AI calendar, video
 * generator storyboard, make-song/tattoo briefs, PDF reader).
 * Everything runs in your browser on your own text/files — these are
 * Magic of AI Multiverse tools, not the third-party services in the catalog.
 * Honest limits labeled per tool. Own/licensed media only. */
import { useRef, useState } from "react";
import { godPost } from "@/lib/god";
import Link from "next/link";
import { summarizeText, makeSubtitles, grammarCheck, optimizePrompt,
  makeFlashcards, makeIcs, makeStoryboard, textStats, extractPdfText, STYLED_TEXT_STYLES,
  keywordHashtags, readabilityTone, markdownTable, colorPalette, passphrase,
  formatJson, testRegex, csvJsonConvert } from "../../../lib/realTools";

const TOOLS = [
  ["summarize", "📝 Text & Article Summarizer", "Extractive summary — picks the key sentences from your text. For AI-written summaries use your avatar assistant."],
  ["subtitles", "🎬 Subtitles Generator", "One line per subtitle → downloadable .srt / .vtt for your own videos. Pair with Starvoice Studio transcription."],
  ["grammar", "✍️ Grammar & Clarity Checker", "Rule-based fixes (repeats, spacing, capitalization). Deeper checks: Creator Tools → LanguageTool."],
  ["prompt", "🎯 Prompt Optimizer", "Turns a rough idea into a structured prompt for your avatar assistant and the makers."],
  ["background", "🖼️ Background Remover", "Removes a solid corner-color background → transparent PNG. Best on plain backgrounds; own/licensed photos only."],
  ["study", "🎓 Study Mode Flashcards", "Paste notes (Term: definition lines work best) → flashcards you can flip through."],
  ["calendar", "📅 AI Calendar Planner", "Task list → scheduled blocks as a .ics file for your calendar app."],
  ["storyboard", "🎥 Video Generator Storyboard", "Idea + length → shot list with prompt seeds for Starframe Cinema and image makers."],
  ["briefs", "🎵 Song & Tattoo Brief Builder", "Structured briefs to paste into Nebula Songforge or image makers. Design ideas only."],
  ["reader", "📄 PDF & Text Reader", "Reads your PDF/text file in-browser: stats + summary. Scanned PDFs may extract little — labeled honestly."],
  ["styled", "🔤 Styled Text & Tattoo Lettering", "Your words in script/gothic/poster styles → transparent PNG. System fonts only; design ideas only, talk to a licensed artist before anything permanent."],
  ["keywords", "🏷️ Keyword & Hashtag Builder", "Topic or post text → ranked keywords and hashtags for posts and listings. Built into Magic of AI Multiverse."],
  ["readability", "📖 Readability & Tone Checker", "Reading-ease score, sentence stats and tone signals for your draft. Estimate only."],
  ["mdtable", "🧾 Markdown Table Builder", "Comma-separated lines → clean markdown table. First line is the header."],
  ["palette", "🎨 Color Palette Generator", "One brand hex → tints, shades, complementary, triadic and analogous colors."],
  ["passphrase", "🔐 Passphrase Generator", "Strong word passphrase generated locally in your browser — never sent anywhere."],
  ["json", "🧩 JSON Formatter & Validator", "Paste JSON → validated and pretty-printed, or the exact parse error."],
  ["regex", "🔎 Regex Tester", "Pattern in the extra field, sample text in the main box → every match with position."],
  ["csvjson", "🔁 CSV ↔ JSON Converter", "CSV with header row → JSON, or a JSON array → CSV. First 500 rows."],
] as const;

function download(name: string, content: string | Blob, type = "text/plain") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export default function RealToolsPage() {
  const [tool, setTool] = useState<string>("summarize");
  const [input, setInput] = useState("");
  const [extra, setExtra] = useState("");
  const [out, setOut] = useState("");
  const [cards, setCards] = useState<{ q: string; a: string }[]>([]);
  const [flip, setFlip] = useState(-1);
  const [tol, setTol] = useState(40);
  const [bgUrl, setBgUrl] = useState("");
  const [chargeMsg, setChargeMsg] = useState("");
  const [charging, setCharging] = useState(false);
  // Everything inside costs credits (Dec 23, 2026): 1 credit per Real
  // Tool run, owner free, locked blocked, idempotent per run click.
  // Input is validated first so empty/failed runs are never charged.
  async function chargeRun(toolId: string): Promise<boolean> {
    setCharging(true);
    const key = `real:${toolId}:${Date.now()}:${Math.random().toString(36).slice(2, 10)}`;
    const r = await godPost<{ ok: boolean; credits_charged: number }>(
      "tools/real-tool/charge", { tool: toolId, idempotency_key: key }, true);
    setCharging(false);
    if (r.live && r.data?.ok) {
      setChargeMsg(r.data.credits_charged > 0
        ? "1 credit charged for this Wonder Tool run."
        : "Owner/free: 0 credits charged.");
      return true;
    }
    setChargeMsg("");
    setOut(r.error || "Could not charge credits — sign in, check your balance/subscription, then retry. Nothing was charged.");
    return false;
  }
  function needsInput(toolId: string): boolean {
    if (toolId === "passphrase" || toolId === "palette") return false;
    if (toolId === "regex") return !extra.trim() || !input.trim();
    return !input.trim();
  }
  const imgRef = useRef<HTMLImageElement>(null);
  const active = TOOLS.find(t => t[0] === tool)!;

  async function run() {
    if (needsInput(tool)) { setOut("Add your text/input first — empty runs are never charged."); return; }
    if (!(await chargeRun(tool))) return;
    setCards([]); setFlip(-1);
    if (tool === "summarize") setOut(summarizeText(input, 5) || "Paste some text first (a few sentences or more).");
    else if (tool === "subtitles") setOut(makeSubtitles(input.split(/\n+/), Math.max(1, Number(extra) || 3)));
    else if (tool === "grammar") { const r = grammarCheck(input); setOut(r.issues.map(i => "• " + i).join("\n") + "\n\n— Fixed text —\n" + r.fixed); }
    else if (tool === "prompt") setOut(optimizePrompt(input, extra));
    else if (tool === "study") { const c = makeFlashcards(input); setCards(c); setOut(c.length ? `${c.length} flashcards — tap one to flip.` : "No cards found. Try lines like: Photosynthesis: how plants turn light into energy"); }
    else if (tool === "calendar") setOut(makeIcs(input.split(/\n+/), extra || new Date().toISOString().slice(0, 10)));
    else if (tool === "storyboard") setOut(makeStoryboard(input, Math.max(10, Number(extra) || 30)));
    else if (tool === "keywords") setOut(keywordHashtags(input, extra));
    else if (tool === "readability") setOut(readabilityTone(input));
    else if (tool === "mdtable") setOut(markdownTable(input));
    else if (tool === "palette") setOut(colorPalette(input || extra));
    else if (tool === "passphrase") setOut(passphrase(Math.max(3, Number(extra) || 4)));
    else if (tool === "json") setOut(formatJson(input));
    else if (tool === "regex") setOut(testRegex(extra, input));
    else if (tool === "csvjson") setOut(csvJsonConvert(input));
    else if (tool === "briefs") setOut(
      `SONG BRIEF\nTheme: ${input}\nMood/genre: ${extra || "uplifting cosmic pop"}\nStructure: intro → verse → chorus → verse → chorus → bridge → final chorus\nPaste into Nebula Songforge; generated WAV, no singing claimed.\n\nTATTOO DESIGN BRIEF\nIdea: ${input}\nStyle/placement: ${extra || "fine-line, forearm"}\nAsk image makers for: clean line art, black on white, tattoo flash sheet, no text.\nDesign ideas only — talk to a licensed artist before anything permanent.`);
  }

  async function removeBg() {
    const img = imgRef.current; if (!img || !bgUrl) return;
    if (!(await chargeRun("background"))) return;
    const c = document.createElement("canvas");
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const ctx = c.getContext("2d"); if (!ctx) return;
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height);
    const [r0, g0, b0] = [d.data[0], d.data[1], d.data[2]];
    for (let i = 0; i < d.data.length; i += 4) {
      const dist = Math.abs(d.data[i] - r0) + Math.abs(d.data[i + 1] - g0) + Math.abs(d.data[i + 2] - b0);
      if (dist < tol * 3) d.data[i + 3] = 0;
      else if (dist < tol * 4.5) d.data[i + 3] = Math.round(255 * (dist - tol * 3) / (tol * 1.5));
    }
    ctx.putImageData(d, 0, 0);
    c.toBlob(b => { if (b) download("magic-of-ai-no-background.png", b); }, "image/png");
    setOut("Transparent PNG downloaded. If edges look rough, adjust tolerance and run again — plain backgrounds work best.");
  }

  const [styleId, setStyleId] = useState<string>("script");
  async function renderStyled() {
    if (!(await chargeRun("styled"))) return;
    const text = (input.trim() || "Magic of AI Multiverse").slice(0, 80);
    const style = STYLED_TEXT_STYLES.find(x => x.id === styleId) ?? STYLED_TEXT_STYLES[0];
    const px = 120;
    const meas = document.createElement("canvas").getContext("2d"); if (!meas) return;
    meas.font = style.font.replace("{px}", String(px));
    const w = Math.ceil(meas.measureText(text).width) + 80;
    const c = document.createElement("canvas"); c.width = w; c.height = px + 90;
    const ctx = c.getContext("2d"); if (!ctx) return;
    ctx.font = style.font.replace("{px}", String(px));
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const x = w / 2, y = c.height / 2;
    if (style.effect === "glow") { ctx.shadowColor = "#a855f7"; ctx.shadowBlur = 28; ctx.fillStyle = "#f5f3ff"; ctx.fillText(text, x, y); ctx.fillText(text, x, y); }
    else if (style.effect === "outline") { ctx.lineWidth = 3; ctx.strokeStyle = "#111827"; ctx.strokeText(text, x, y); ctx.fillStyle = "#f9fafb"; ctx.fillText(text, x, y); }
    else if (style.effect === "gradient") { const g = ctx.createLinearGradient(0, 0, w, 0); g.addColorStop(0, "#22d3ee"); g.addColorStop(0.5, "#a855f7"); g.addColorStop(1, "#f472b6"); ctx.fillStyle = g; ctx.fillText(text, x, y); }
    else if (style.effect === "shadow") { ctx.shadowColor = "rgba(0,0,0,0.55)"; ctx.shadowBlur = 6; ctx.shadowOffsetY = 5; ctx.fillStyle = "#ffffff"; ctx.fillText(text, x, y); }
    else { ctx.fillStyle = "#ffffff"; ctx.fillText(text, x, y); }
    c.toBlob(b => { if (b) download("magic-of-ai-styled-text.png", b); }, "image/png");
    setOut(`Styled PNG downloaded (${style.label}). White/gradient lettering on transparent background — place it over dark art, or ask image makers to build a full design around it.`);
  }

  async function readFile(f: File) {
    if (!(await chargeRun("reader"))) return;
    if (/\.pdf$/i.test(f.name)) {
      const text = await extractPdfText(await f.arrayBuffer());
      setOut(text.length > 40
        ? `${f.name}\n${textStats(text)}\n\n— Summary —\n${summarizeText(text, 6)}\n\n— Extracted text (first 4000 chars) —\n${text.slice(0, 4000)}`
        : `${f.name}: little text could be extracted (scanned or encoded PDF). Try the document makers / Universe Library, or paste the text into the Summarizer.`);
    } else {
      const text = await f.text();
      setInput(text);
      setOut(`${f.name}\n${textStats(text)}\n\n— Summary —\n${summarizeText(text, 6)}`);
    }
  }

  const extraLabel: Record<string, string> = {
    subtitles: "Seconds per subtitle (e.g. 3)", prompt: "Style (optional, e.g. funny, formal)",
    calendar: "Date (YYYY-MM-DD)", storyboard: "Video length in seconds (e.g. 30)",
    briefs: "Mood/genre or tattoo style/placement (optional)",
    keywords: "Extra words (optional)", palette: "Or type hex here, e.g. #7c3aed",
    passphrase: "Words in passphrase (3-8, e.g. 4)", regex: "Regex pattern, e.g. \\b\\w+@\\w+\\.\\w+\\b",
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 pb-28">
      <h1 className="text-3xl font-bold">🧰 Wonder Tools</h1>
      <p className="mt-2 opacity-80">Working tools built into Magic of AI Multiverse — they run in your browser on your own
        text and files. Every run costs 1 credit (owner free forever; empty/failed runs
        are never charged; browsing this page is free). Cataloged third-party names stay honestly labeled in the tool catalog;
        these are the real in-app equivalents. More: <Link className="underline" href="/tools">Creator Tools</Link>,{" "}
        <Link className="underline" href="/media-editor">Starcut Editor</Link>, <Link className="underline" href="/search">AI Search</Link>,{" "}
        <Link className="underline" href="/assistant">Ask your avatar</Link>.</p>
      <div className="mt-5 flex flex-wrap gap-2">
        {TOOLS.map(([id, label]) => (
          <button key={id} onClick={() => { setTool(id); setOut(""); setCards([]); }}
            className={`rounded-full border px-3 py-1.5 text-sm ${tool === id ? "bg-violet-600 text-white" : "opacity-80"}`}>{label}</button>
        ))}
      </div>
      <h2 className="mt-6 text-xl font-semibold">{active[1]}</h2>
      <p className="opacity-75">{active[2]}</p>

      {tool === "background" ? (
        <div className="mt-4 space-y-3">
          <input type="file" accept="image/*" aria-label="Photo with plain background"
            onChange={e => { const f = e.target.files?.[0]; if (f) setBgUrl(URL.createObjectURL(f)); }} />
          {bgUrl && <img ref={imgRef} src={bgUrl} alt="Your photo" className="max-h-80 rounded-lg" />}
          <label className="block text-sm">Tolerance {tol}
            <input type="range" min={5} max={120} value={tol} onChange={e => setTol(Number(e.target.value))} className="w-full" /></label>
          <button onClick={removeBg} disabled={!bgUrl} className="rounded-lg bg-violet-600 px-4 py-2 font-semibold text-white disabled:opacity-40">
            Remove background &amp; download PNG · 1 credit</button>
        </div>
      ) : tool === "styled" ? (
        <div className="mt-4 space-y-3">
          <input value={input} onChange={e => setInput(e.target.value)} maxLength={80}
            className="w-full rounded-lg border bg-transparent p-3" placeholder="Your words (name, quote, tattoo idea)…" aria-label="Styled text" />
          <div className="flex flex-wrap gap-2">
            {STYLED_TEXT_STYLES.map(st => (
              <button key={st.id} onClick={() => setStyleId(st.id)}
                className={`rounded-full border px-3 py-1.5 text-sm ${styleId === st.id ? "bg-violet-600 text-white" : "opacity-80"}`}>{st.label}</button>
            ))}
          </div>
          <button onClick={renderStyled} className="rounded-lg bg-violet-600 px-4 py-2 font-semibold text-white">
            Render &amp; download PNG · 1 credit</button>
        </div>
      ) : tool === "reader" ? (
        <div className="mt-4 space-y-3">
          <input type="file" accept=".pdf,.txt,.md,.srt" aria-label="PDF or text file"
            onChange={e => { const f = e.target.files?.[0]; if (f) void readFile(f); }} />
          <p className="text-sm opacity-70">Or paste text below and use the Summarizer.</p>
          <textarea value={input} onChange={e => setInput(e.target.value)} rows={6}
            className="w-full rounded-lg border bg-transparent p-3" placeholder="Paste text…" />
          <button onClick={async () => { if (!input.trim()) { setOut("Paste text first — empty runs are never charged."); return; } if (await chargeRun("reader")) setOut(`${textStats(input)}\n\n${summarizeText(input, 6)}`); }}
            className="rounded-lg bg-violet-600 px-4 py-2 font-semibold text-white">Read &amp; summarize · 1 credit</button>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <textarea value={input} onChange={e => setInput(e.target.value)} rows={8}
            className="w-full rounded-lg border bg-transparent p-3"
            placeholder={tool === "subtitles" || tool === "calendar" ? "One item per line…" :
              tool === "study" ? "Term: definition — one per line…" :
              tool === "mdtable" ? "Name, Price, Stock\nWidget, 9.99, 40" :
              tool === "palette" ? "#7c3aed" :
              tool === "passphrase" ? "Press Run — generated locally, nothing to type" :
              tool === "regex" ? "Sample text to test the pattern against…" : "Type or paste here…"} />
          {extraLabel[tool] && <input value={extra} onChange={e => setExtra(e.target.value)}
            placeholder={extraLabel[tool]} className="w-full rounded-lg border bg-transparent p-3" />}
          <div className="flex flex-wrap gap-2">
            <button onClick={() => void run()} disabled={charging} className="rounded-lg bg-violet-600 px-4 py-2 font-semibold text-white disabled:opacity-50">{charging ? "Charging…" : "Run tool · 1 credit"}</button>
            {tool === "subtitles" && out && <>
              <button onClick={() => download("subtitles.srt", out)} className="rounded-lg border px-4 py-2">Download .srt</button>
              <button onClick={() => download("subtitles.vtt", makeSubtitles(input.split(/\n+/), Math.max(1, Number(extra) || 3), true))} className="rounded-lg border px-4 py-2">Download .vtt</button></>}
            {tool === "calendar" && out && <button onClick={() => download("magic-of-ai-calendar.ics", out, "text/calendar")} className="rounded-lg border px-4 py-2">Download .ics</button>}
            {out && <button onClick={() => void navigator.clipboard?.writeText(out)} className="rounded-lg border px-4 py-2">Copy result</button>}
          </div>
        </div>
      )}

      {cards.length > 0 && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {cards.map((c, i) => (
            <button key={i} onClick={() => setFlip(flip === i ? -1 : i)}
              className="rounded-xl border p-4 text-left">
              <div className="text-xs uppercase opacity-60">{flip === i ? "Answer" : "Question — tap to flip"}</div>
              <div className="mt-1 font-medium">{flip === i ? c.a : c.q}</div>
            </button>))}
        </div>
      )}
      {chargeMsg && <p className="mt-3 text-sm opacity-80" aria-live="polite">{chargeMsg}</p>}
      {out && <pre className="mt-5 whitespace-pre-wrap rounded-xl border p-4 text-sm">{out}</pre>}
    </main>
  );
}
