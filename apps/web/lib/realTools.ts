/* Real Tools (Dec 23, 2026): deterministic in-app equivalents for
 * cataloged generic capabilities. These run for real in the browser —
 * no third-party service is claimed or called. Honest limits are
 * labeled in the UI (extractive summary, basic grammar rules,
 * corner-color background removal, best-effort PDF text extraction). */

const STOP = new Set("the a an and or but if then else of at by for with about into through after over between out against during without before under around among is are was were be been being have has had do does did will would shall should can could may might must i you he she it we they this that these those as to in on from not no yes so than too very just".split(" "));

export function summarizeText(text: string, maxSentences = 5): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return "";
  const sentences = clean.match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g)?.map(s => s.trim()).filter(s => s.length > 25) ?? [];
  if (sentences.length <= maxSentences) return sentences.join(" ") || clean.slice(0, 600);
  const freq = new Map<string, number>();
  for (const w of clean.toLowerCase().match(/[a-z][a-z'-]+/g) ?? [])
    if (!STOP.has(w)) freq.set(w, (freq.get(w) ?? 0) + 1);
  const scored = sentences.map((s, i) => {
    const words: string[] = s.toLowerCase().match(/[a-z][a-z'-]+/g) ?? [];
    const score = words.reduce((a: number, w: string) => a + (freq.get(w) ?? 0), 0) / Math.max(words.length, 1)
      + (i < 3 ? 0.6 : 0); // lead bias, like a news summary
    return { s, i, score };
  });
  return scored.sort((a, b) => b.score - a.score).slice(0, maxSentences)
    .sort((a, b) => a.i - b.i).map(x => x.s).join(" ");
}

function ts(sec: number, vtt: boolean): string {
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(h)}:${p(m)}:${p(Math.floor(s))}${vtt ? "." : ","}${String(Math.round((s % 1) * 1000)).padStart(3, "0")}`;
}

export function makeSubtitles(lines: string[], secondsPerLine = 3, vtt = false): string {
  const rows = lines.map(l => l.trim()).filter(Boolean);
  const body = rows.map((l, i) => {
    const a = ts(i * secondsPerLine, vtt), b = ts((i + 1) * secondsPerLine, vtt);
    return vtt ? `${a} --> ${b}\n${l}` : `${i + 1}\n${a} --> ${b}\n${l}`;
  }).join("\n\n");
  return (vtt ? "WEBVTT\n\n" : "") + body + "\n";
}

export function grammarCheck(text: string): { fixed: string; issues: string[] } {
  const issues: string[] = [];
  let t = text;
  const rep = t.match(/\b(\w+)(\s+\1\b)+/gi);
  if (rep) { issues.push(`Repeated word(s): ${Array.from(new Set(rep.map(r => r.split(/\s+/)[0].toLowerCase()))).join(", ")}`); t = t.replace(/\b(\w+)(\s+\1\b)+/gi, "$1"); }
  if (/ {2,}/.test(t)) { issues.push("Extra spaces collapsed"); t = t.replace(/ {2,}/g, " "); }
  if (/\s+[,.!?;:]/.test(t)) { issues.push("Space before punctuation removed"); t = t.replace(/\s+([,.!?;:])/g, "$1"); }
  if (/([.!?])([A-Z])/.test(t)) { issues.push("Missing space after sentence punctuation added"); t = t.replace(/([.!?])([A-Z])/g, "$1 $2"); }
  const cap = t.replace(/(^\s*[a-z])|([.!?]\s+[a-z])/g, m => m.toUpperCase());
  if (cap !== t) { issues.push("Sentence starts capitalized"); t = cap; }
  if (/\bi\b/.test(t)) { issues.push('Standalone "i" capitalized to "I"'); t = t.replace(/\bi\b/g, "I"); }
  if (t.trim() && !/[.!?]["')\]]?\s*$/.test(t)) issues.push("No ending punctuation — consider adding a period");
  return { fixed: t, issues: issues.length ? issues : ["No basic issues found (rule-based check, not a full grammar engine)"] };
}

export function optimizePrompt(goal: string, style = "", audience = ""): string {
  const g = goal.trim(); if (!g) return "";
  return [
    `Task: ${g}`,
    audience.trim() ? `Audience: ${audience.trim()}` : "Audience: general reader, plain language",
    style.trim() ? `Style: ${style.trim()}` : "Style: clear, specific, no filler",
    "Structure: start with the main result, then supporting detail in short sections or bullets.",
    "Constraints: be accurate; say what is uncertain instead of guessing; no invented facts, names, or numbers.",
    "Output: ready to use as-is; end with one clear next step if action is needed.",
  ].join("\n");
}

export function makeFlashcards(notes: string): { q: string; a: string }[] {
  const out: { q: string; a: string }[] = [];
  for (const line of notes.split(/\n+/).map(l => l.trim()).filter(Boolean)) {
    const m = line.match(/^(.{2,80}?)\s*(?:[:=]| - | is | are )\s*(.{3,})$/i);
    if (m) out.push({ q: `What is ${m[1].trim()}?`, a: m[2].trim() });
    else if (line.length > 30) {
      const words = line.split(/\s+/);
      const key = words.find(w => w.length > 6 && !STOP.has(w.toLowerCase().replace(/[^a-z]/g, "")));
      if (key) out.push({ q: line.replace(key, "_____"), a: key.replace(/[^A-Za-z'-]/g, "") });
    }
    if (out.length >= 30) break;
  }
  return out;
}

export function makeIcs(tasks: string[], dateISO: string, startHour = 9, minutesEach = 60): string {
  const rows = tasks.map(t => t.trim()).filter(Boolean);
  const day = dateISO.replace(/-/g, "");
  const fmt = (mins: number) => `${day}T${String(Math.floor(mins / 60) % 24).padStart(2, "0")}${String(mins % 60).padStart(2, "0")}00`;
  const events = rows.map((t, i) => [
    "BEGIN:VEVENT", `UID:magic-of-ai-${day}-${i}@magic-of-ai`,
    `DTSTART:${fmt(startHour * 60 + i * minutesEach)}`,
    `DTEND:${fmt(startHour * 60 + (i + 1) * minutesEach)}`,
    `SUMMARY:${t.replace(/[,;\\]/g, " ")}`, "END:VEVENT",
  ].join("\r\n"));
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Magic of AI//Real Tools//EN", ...events, "END:VCALENDAR"].join("\r\n") + "\r\n";
}

export function makeStoryboard(idea: string, seconds = 30): string {
  const g = idea.trim(); if (!g) return "";
  const shots = Math.max(3, Math.min(12, Math.round(seconds / 5)));
  const beats = ["Hook — open on the strongest visual", "Setup — who/where, one clear detail",
    "Build — action or reveal begins", "Turn — surprise, problem, or transformation",
    "Peak — biggest moment, closest framing", "Payoff — result lands, hold a beat",
    "Close — logo/CTA end card"];
  const per = (seconds / shots).toFixed(1);
  return [`Storyboard: ${g} (${seconds}s, ${shots} shots, ~${per}s each)`,
    ...Array.from({ length: shots }, (_, i) =>
      `Shot ${i + 1} (${(i * seconds / shots).toFixed(0)}s): ${beats[Math.min(i, beats.length - 1)]}. Prompt seed: "${g}", cinematic galaxy light, consistent characters.`),
    "Next: paste a shot prompt into Video Studio / image makers; keep character descriptions identical across shots."].join("\n");
}

export function textStats(text: string): string {
  const words = (text.match(/\S+/g) ?? []).length;
  const sentences = (text.match(/[.!?]+/g) ?? []).length;
  return `${words} words · ${sentences} sentences · ~${Math.max(1, Math.round(words / 200))} min read · ${text.length} characters`;
}

/* Best-effort PDF text extraction: inflates FlateDecode streams in the
 * browser and pulls Tj/TJ strings. Works on many simple PDFs; scanned
 * or heavily encoded PDFs will return little — labeled honestly. */
export async function extractPdfText(buf: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buf);
  const latin = new TextDecoder("latin1").decode(bytes);
  const out: string[] = [];
  const re = /stream\r?\n/g; let m: RegExpExecArray | null;
  while ((m = re.exec(latin)) !== null) {
    const start = m.index + m[0].length;
    const end = latin.indexOf("endstream", start);
    if (end < 0) break;
    let chunk = bytes.slice(start, end);
    while (chunk.length && (chunk[chunk.length - 1] === 10 || chunk[chunk.length - 1] === 13)) chunk = chunk.slice(0, -1);
    let text = "";
    try {
      const ds = new DecompressionStream("deflate");
      text = await new Response(new Blob([chunk as BlobPart]).stream().pipeThrough(ds)).text();
    } catch { text = new TextDecoder("latin1").decode(chunk); }
    for (const sm of Array.from(text.matchAll(/\((?:\\.|[^\\()])*\)\s*Tj/g)))
      out.push(sm[0].slice(1, sm[0].lastIndexOf(")")).replace(/\\([()\\])/g, "$1"));
    for (const am of Array.from(text.matchAll(/\[((?:\((?:\\.|[^\\()])*\)|[^\]])*)\]\s*TJ/g)))
      out.push(Array.from(am[1].matchAll(/\((?:\\.|[^\\()])*\)/g)).map(x => x[0].slice(1, -1).replace(/\\([()\\])/g, "$1")).join(""));
  }
  return out.join(" ").replace(/\s+/g, " ").trim();
}

/* Styled-text / tattoo-lettering styles (Dec 23, 2026 audit: the real
 * in-app function behind the Refont AI / Tat Ink catalog entries).
 * System font stacks only — no font files copied or downloaded. */
export const STYLED_TEXT_STYLES = [
  { id: "script", label: "Elegant script", font: "italic 700 {px}px 'Segoe Script','Brush Script MT',cursive", effect: "glow" },
  { id: "gothic", label: "Gothic tattoo", font: "700 {px}px 'Old English Text MT','UnifrakturMaguntia',serif", effect: "outline" },
  { id: "serif", label: "Classic serif", font: "700 {px}px Georgia,'Times New Roman',serif", effect: "shadow" },
  { id: "bold", label: "Bold poster", font: "900 {px}px 'Arial Black',Arial,sans-serif", effect: "gradient" },
  { id: "mono", label: "Typewriter", font: "700 {px}px 'Courier New',monospace", effect: "plain" },
  { id: "hand", label: "Handwritten", font: "600 {px}px 'Comic Sans MS','Segoe Print',cursive", effect: "shadow" },
] as const;
