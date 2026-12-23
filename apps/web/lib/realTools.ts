/* Wonder Tools (Dec 23, 2026): deterministic in-app equivalents for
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
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Magic of AI Multiverse//Wonder Tools//EN", ...events, "END:VCALENDAR"].join("\r\n") + "\r\n";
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
    "Next: paste a shot prompt into Starframe Cinema / image makers; keep character descriptions identical across shots."].join("\n");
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

/* Deep integration Dec 23, 2026 — Phase 2 own functions + Phase 3
 * open-source-style utility ports, all original code written for
 * Magic of AI Multiverse (no third-party code copied; classic utility functions
 * rebuilt from scratch). Run in-browser on the user's own text. */

// Phase 2 (ours): keyword + hashtag builder for posts/listings.
export function keywordHashtags(topic: string, extra = ""): string {
  const words = (topic + " " + extra).toLowerCase().match(/[a-z][a-z0-9]+/g) ?? [];
  const freq = new Map<string, number>();
  for (const w of words) if (!STOP.has(w) && w.length > 2) freq.set(w, (freq.get(w) ?? 0) + 1);
  const keys = Array.from(freq.entries()).sort((a, b) => b[1] - a[1]).slice(0, 15).map(x => x[0]);
  if (!keys.length) return "Type a topic or paste your post text first.";
  const tags = keys.slice(0, 10).map(k => "#" + k);
  const pairs: string[] = [];
  for (let i = 0; i + 1 < Math.min(keys.length, 8); i += 2) pairs.push("#" + keys[i] + keys[i + 1]);
  return `Keywords: ${keys.join(", ")}\nHashtags: ${tags.join(" ")}\nCombo tags: ${pairs.join(" ")}\nTip: 5-10 focused tags beat 30 generic ones; put the strongest first.`;
}

// Phase 2 (ours): readability + tone checker (Flesch-style estimate).
export function readabilityTone(text: string): string {
  const clean = text.trim(); if (!clean) return "Paste some text first.";
  const sentences = Math.max(1, (clean.match(/[.!?]+/g) ?? []).length);
  const words = clean.match(/[A-Za-z']+/g) ?? [];
  const syll = words.reduce((a, w) => a + Math.max(1, (w.toLowerCase().match(/[aeiouy]+/g) ?? []).length - (w.toLowerCase().endsWith("e") ? 1 : 0)), 0);
  const flesch = Math.round(206.835 - 1.015 * (words.length / sentences) - 84.6 * (syll / Math.max(words.length, 1)));
  const level = flesch >= 80 ? "very easy (general audience)" : flesch >= 60 ? "plain English" : flesch >= 40 ? "fairly hard" : "hard/academic — shorten sentences";
  const pos = (clean.match(/\b(great|love|amazing|best|happy|win|free|new|easy|beautiful|magic)\b/gi) ?? []).length;
  const neg = (clean.match(/\b(bad|hate|worst|fail|problem|hard|never|stop|wrong|broken)\b/gi) ?? []).length;
  const tone = pos > neg ? "positive/upbeat" : neg > pos ? "negative/problem-focused" : "neutral";
  return `Reading ease: ${flesch} (${level})\n${words.length} words · ${sentences} sentences · avg ${Math.round(words.length / sentences)} words/sentence\nTone signals: ${tone} (${pos} positive, ${neg} negative markers)\nEstimate only — read it aloud for the real test.`;
}

// Phase 2 (ours): markdown table builder from comma/tab lines.
export function markdownTable(text: string): string {
  const rows = text.split(/\n+/).map(l => l.trim()).filter(Boolean)
    .map(l => l.split(/\t|,/).map(c => c.trim().replace(/\|/g, "\\|")));
  if (!rows.length) return "One row per line, cells separated by commas. First line = headers.";
  const width = Math.max(...rows.map(r => r.length));
  const norm = rows.map(r => [...r, ...Array(width - r.length).fill("")]);
  return [norm[0], Array(width).fill("---"), ...norm.slice(1)]
    .map(r => "| " + r.join(" | ") + " |").join("\n");
}

// Phase 2 (ours): color palette from a base hex (harmonies + shades).
export function colorPalette(hex: string): string {
  const m = hex.trim().match(/^#?([0-9a-f]{6})$/i);
  if (!m) return "Enter a 6-digit hex color, e.g. #7c3aed";
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const toHex = (x: number, y: number, z: number) =>
    "#" + [x, y, z].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  const mix = (t: number) => toHex(r + (255 - r) * t, g + (255 - g) * t, b + (255 - b) * t);
  const shade = (t: number) => toHex(r * (1 - t), g * (1 - t), b * (1 - t));
  const rotate = (deg: number) => {
    // hue rotation via YIQ-style matrix approximation, deterministic
    const rad = deg * Math.PI / 180, c = Math.cos(rad), s = Math.sin(rad);
    return toHex(
      r * (0.299 + 0.701 * c + 0.168 * s) + g * (0.587 - 0.587 * c + 0.330 * s) + b * (0.114 - 0.114 * c - 0.5 * s),
      r * (0.299 - 0.299 * c - 0.328 * s) + g * (0.587 + 0.413 * c + 0.035 * s) + b * (0.114 - 0.114 * c + 0.292 * s),
      r * (0.299 - 0.3 * c + 1.25 * s) + g * (0.587 - 0.588 * c - 1.05 * s) + b * (0.114 + 0.886 * c - 0.203 * s));
  };
  return [`Base ${toHex(r, g, b)}`,
    `Tints: ${[0.25, 0.5, 0.75].map(mix).join("  ")}`,
    `Shades: ${[0.25, 0.5, 0.75].map(shade).join("  ")}`,
    `Complementary: ${rotate(180)}`,
    `Triadic: ${rotate(120)}  ${rotate(240)}`,
    `Analogous: ${rotate(30)}  ${rotate(-30)}`,
    "Paste into makers/studios as brand colors; check text contrast before publishing."].join("\n");
}

// Phase 2 (ours): strong passphrase generator (local crypto RNG only;
// generated in your browser, never sent anywhere).
export function passphrase(count = 4): string {
  const words = "galaxy wizard dragon nebula comet orbit velvet harbor lantern meadow cipher ember willow quartz rocket saddle timber velvet cosmic lunar solar astral beacon canyon delta echo fjord glacier harbor island jungle karma lagoon magnet nectar onyx prairie quest ridge summit tundra umbra vortex whisper xenon yellow zephyr anchor breeze cobalt dune".split(" ");
  const buf = new Uint32Array(Math.max(3, Math.min(8, count)) + 1);
  crypto.getRandomValues(buf);
  const picks = Array.from(buf.slice(0, -1)).map(v => words[v % words.length]);
  return picks.join("-") + "-" + String(buf[buf.length - 1] % 100).padStart(2, "0") +
    "\nGenerated locally in your browser — store it in a password manager, never reuse it.";
}

// Phase 3 port (original rebuild of classic OSS utility): JSON formatter.
export function formatJson(text: string): string {
  try {
    const obj = JSON.parse(text);
    const pretty = JSON.stringify(obj, null, 2);
    const kind = Array.isArray(obj) ? `array, ${obj.length} items` : typeof obj === "object" && obj ? `object, ${Object.keys(obj).length} keys` : typeof obj;
    return `Valid JSON (${kind}).\n\n${pretty.slice(0, 8000)}`;
  } catch (e) {
    return `Invalid JSON: ${e instanceof Error ? e.message : "parse error"}\nCheck quotes, commas and brackets.`;
  }
}

// Phase 3 port (original rebuild): regex tester with match list.
// Pattern length capped and input capped to avoid runaway matching.
export function testRegex(pattern: string, text: string): string {
  if (!pattern) return "Enter a pattern in the first box (extra field = flags, e.g. gi).";
  try {
    const re = new RegExp(pattern.slice(0, 200), "g");
    const sample = text.slice(0, 20000);
    const matches = Array.from(sample.matchAll(re)).slice(0, 50);
    if (!matches.length) return "No matches in the sample text.";
    return `${matches.length} match(es):\n` + matches.map(m =>
      `• "${m[0]}" at index ${m.index}` + (m.length > 1 ? ` · groups: ${m.slice(1).join(", ")}` : "")).join("\n");
  } catch (e) {
    return `Invalid pattern: ${e instanceof Error ? e.message : "regex error"}`;
  }
}

// Phase 3 port (original rebuild): CSV <-> JSON converter.
export function csvJsonConvert(text: string): string {
  const clean = text.trim(); if (!clean) return "Paste CSV (header row first) or a JSON array of objects.";
  if (clean.startsWith("[")) {
    try {
      const arr = JSON.parse(clean) as Record<string, unknown>[];
      if (!Array.isArray(arr) || !arr.length) return "JSON must be a non-empty array of objects.";
      const keys = Array.from(new Set(arr.flatMap(o => Object.keys(o ?? {}))));
      const esc = (v: unknown) => { const s = String(v ?? ""); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
      return [keys.join(","), ...arr.map(o => keys.map(k => esc(o?.[k])).join(","))].join("\n");
    } catch (e) { return `Invalid JSON: ${e instanceof Error ? e.message : "parse error"}`; }
  }
  const lines = clean.split(/\n+/).filter(Boolean);
  if (lines.length < 2) return "CSV needs a header row plus at least one data row.";
  const split = (l: string) => l.split(",").map(c => c.trim().replace(/^"|"$/g, ""));
  const head = split(lines[0]);
  const objs = lines.slice(1, 501).map(l => {
    const cells = split(l);
    return Object.fromEntries(head.map((h, i) => [h, cells[i] ?? ""]));
  });
  return JSON.stringify(objs, null, 2).slice(0, 8000) +
    (lines.length > 501 ? "\n…first 500 rows converted." : "");
}
