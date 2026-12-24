/* Keyless on-device AI (v35, Dec 24, 2026).
 *
 * James: "try to make it where there's no keys that I need to put
 * in for them new AIs" + "use AI tools and different AI apps
 * without keys to fully make my app... reliable".
 *
 * This is Magic's own original deterministic CPU intelligence:
 * extractive summary, keywords, mood, readability, hashing
 * embeddings + cosine search, language guess, moderation
 * pre-check flags. Zero keys, zero signup, zero upload — nothing
 * leaves the device, works offline, no GPU, no model download
 * (payload = this file). Labelled honestly everywhere it shows:
 * deterministic/extractive, NOT a frontier LLM. Hosted keyless
 * lanes (Kilo/Pollinations) and existing installed lanes
 * (Cloudflare/OpenRouter) sit behind it in the server router;
 * Gemini is labelled last fallback only.
 */

const STOP = new Set(
  ("the a an and or but if then else of at by for with about into through after over between out against during without before under around among is are was were be been being have has had do does did will would shall should can could may might must i you he she it we they this that these those as to in on from not no yes so very just also than too own same don should now").split(" "),
);

export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z][a-z'-]{1,}/g) ?? [])
    .map((w) => w.replace(/^'+|'+$/g, ""))
    .filter((w) => w.length > 2 && !STOP.has(w));
}

function sentences(text: string): string[] {
  return text.replace(/\s+/g, " ").match(/[^.!?]+[.!?]+/g)?.map((s) => s.trim())
    .filter((s) => s.length > 25) ?? [];
}

/** Extractive summary: highest TF-scored sentences, original order. */
export function summarizeExtractive(text: string, maxSentences = 3): string {
  const sents = sentences(text);
  if (sents.length <= maxSentences) return sents.join(" ") || text.slice(0, 400);
  const freq = new Map<string, number>();
  for (const w of tokenize(text)) freq.set(w, (freq.get(w) ?? 0) + 1);
  const scored = sents.map((s, i) => {
    const words = tokenize(s);
    const score = words.reduce((a, w) => a + (freq.get(w) ?? 0), 0) /
      Math.max(6, words.length);
    return { s, i, score: score + (i === 0 ? 0.5 : 0) };
  });
  return scored.sort((a, b) => b.score - a.score).slice(0, maxSentences)
    .sort((a, b) => a.i - b.i).map((x) => x.s).join(" ");
}

export function keywords(text: string, limit = 8): string[] {
  const freq = new Map<string, number>();
  for (const w of tokenize(text)) freq.set(w, (freq.get(w) ?? 0) + 1);
  return Array.from(freq.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit).map(([w]) => w);
}

const MOOD: Record<string, string[]> = {
  wonder: ["magic", "star", "moon", "dream", "glow", "sparkle", "wonder", "crystal", "nebula", "portal"],
  brave: ["quest", "hero", "battle", "courage", "rescue", "guardian", "champion", "victory"],
  cozy: ["home", "warm", "friend", "garden", "festival", "feast", "kind", "heart", "haven"],
  spooky: ["shadow", "dark", "fog", "whisper", "haunted", "nightmare", "curse", "ghost", "dread"],
  playful: ["laugh", "silly", "dance", "game", "trick", "bubble", "cartoon", "joke", "fun"],
  mysterious: ["secret", "hidden", "riddle", "clue", "ancient", "forgotten", "echo", "mystery"],
};

export function moodOf(text: string): { mood: string; scores: Record<string, number> } {
  const words = new Set(tokenize(text));
  const scores: Record<string, number> = {};
  for (const [mood, lex] of Object.entries(MOOD)) {
    scores[mood] = lex.filter((w) => words.has(w)).length;
  }
  const mood = Object.entries(scores).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "wonder";
  return { mood: scores[mood] ? mood : "wonder", scores };
}

/** Flesch-style readability, plain label. */
export function readability(text: string): { score: number; label: string } {
  const sents = Math.max(1, sentences(text).length);
  const words = text.split(/\s+/).filter(Boolean);
  const syllables = words.reduce((a, w) =>
    a + Math.max(1, (w.toLowerCase().match(/[aeiouy]+/g) ?? []).length), 0);
  const score = Math.round(206.835 - 1.015 * (words.length / sents)
    - 84.6 * (syllables / Math.max(1, words.length)));
  const label = score >= 80 ? "easy, family-friendly"
    : score >= 60 ? "clear and friendly"
    : score >= 40 ? "rich storybook detail" : "dense epic detail";
  return { score, label };
}

/** Hashing embedding (256-dim, signed) — deterministic, no model. */
export function hashEmbedding(text: string, dims = 256): number[] {
  const vec = new Array<number>(dims).fill(0);
  for (const w of tokenize(text)) {
    let h = 2166136261;
    for (let i = 0; i < w.length; i++) { h ^= w.charCodeAt(i); h = Math.imul(h, 16777619); }
    const idx = (h >>> 0) % dims;
    vec[idx] += ((h >>> 8) & 1) ? 1 : -1;
  }
  const norm = Math.sqrt(vec.reduce((a, v) => a + v * v, 0)) || 1;
  return vec.map((v) => v / norm);
}

export function cosine(a: number[], b: number[]): number {
  return a.reduce((acc, v, i) => acc + v * (b[i] ?? 0), 0);
}

/** Rank candidate texts against a query, fully on-device. */
export function semanticRank<T extends { text: string }>(
  query: string, items: T[], limit = 5,
): { item: T; score: number }[] {
  const q = hashEmbedding(query);
  return items.map((item) => ({ item, score: cosine(q, hashEmbedding(item.text)) }))
    .sort((a, b) => b.score - a.score).slice(0, limit);
}

const LANG_STOP: Record<string, string[]> = {
  English: ["the", "and", "of", "to", "in", "is", "you", "that"],
  Spanish: ["el", "la", "de", "que", "en", "los", "una", "con"],
  French: ["le", "la", "de", "et", "les", "des", "une", "est"],
  German: ["der", "die", "und", "in", "den", "von", "zu", "mit"],
  Portuguese: ["o", "a", "de", "e", "do", "da", "em", "um"],
  Italian: ["il", "di", "e", "la", "per", "un", "in", "con"],
};

export function languageGuess(text: string): string {
  const words = new Set(text.toLowerCase().match(/[a-zà-ÿ]+/g) ?? []);
  let best = "English"; let bestScore = -1;
  for (const [lang, stops] of Object.entries(LANG_STOP)) {
    const score = stops.filter((w) => words.has(w)).length;
    if (score > bestScore) { bestScore = score; best = lang; }
  }
  return best;
}

/** Moderation pre-check flags only — never a ban/kick decision.
 * Report/block stay free human safety actions. */
export function moderationFlags(text: string): string[] {
  const flags: string[] = [];
  const lower = ` ${text.toLowerCase()} `;
  if (/\b(password|api[_ -]?key|secret key|private key)\b/.test(lower)) flags.push("possible secret — never share keys/passwords");
  if (/\b\d{13,19}\b/.test(text.replace(/[ -]/g, ""))) flags.push("possible card number");
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(text)) flags.push("contains an email address");
  if (/(.)\1{9,}/.test(text)) flags.push("spam-like repetition");
  if (text.length > 200 && text === text.toUpperCase()) flags.push("all-caps shouting");
  return flags;
}

/** Browser speech capability, honestly labelled. TTS is on-device;
 * recognition in some browsers is vendor-cloud — opt-in mic only. */
export function speechCapabilities(): { tts: boolean; stt: boolean; note: string } {
  if (typeof window === "undefined") return { tts: false, stt: false, note: "server render" };
  const w = window as unknown as Record<string, unknown>;
  const tts = "speechSynthesis" in window;
  const stt = Boolean(w.SpeechRecognition ?? w.webkitSpeechRecognition);
  return {
    tts, stt,
    note: tts
      ? "Read-aloud runs on your device, no key, no upload. Speech recognition depends on your browser and only runs while you enable the mic."
      : "This browser has no built-in speech — text, touch, keyboard and controller always work.",
  };
}

export function speakOnDevice(text: string): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text.slice(0, 1200));
  utter.rate = 1;
  window.speechSynthesis.speak(utter);
  return true;
}

export function stopSpeaking(): void {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

/** One keyless planet-AI run: summary + keywords + mood + reading. */
export function planetAiRun(text: string) {
  return {
    summary: summarizeExtractive(text, 3),
    keywords: keywords(text, 8),
    mood: moodOf(text).mood,
    readability: readability(text),
    language: languageGuess(text),
    label: "Keyless on-device CPU AI (deterministic/extractive, Magic original code) — no key, no upload, works offline. Not a frontier LLM.",
  };
}
