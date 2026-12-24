"use client";
/**
 * Lunachapter Tales — upgraded Dec 23, 2026 (James: "audio book part
 * like Okudu", upgrade in place). Okudu researched: personalized AI
 * stories chapter-by-chapter, genre/topic/characters, choices at
 * chapter end, narration with word-by-word highlighting, narrator
 * voices + own-voice cloning, kids bedtime (age/values/names),
 * graded language learning, sequel/series, publish. Patterns only,
 * original UI. Plus audiobook-studio patterns (ElevenLabs Reader /
 * Audible / Descript / Speechify): manuscript import, multi-voice
 * cast, pronunciation dictionary, emotion/pacing, chapter queue,
 * music bed, cover, bookmarks/speed/sleep timer, export, 90/10.
 * Honest lanes: browser-voice narration always works with word
 * highlighting; studio-voice MP3 export when voice lane returns
 * audio. Own-voice cloning needs consent + connected lane.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";

/* v42 Rewind.ai narration lane: lazy chunk over the existing
 * browser-voice narration (untouched fallback). */
const RewindNarrationPanel = dynamic(
  () => import("@/components/RewindNarrationPanel"),
  { ssr: false, loading: () => (
    <p role="status" className="text-sm text-slate-300">
      🎙️ Summoning the Rewind.ai narration lane…
    </p>) });
import { godPost } from "@/lib/god";
import { HONEST_LANES, STUDIO_COSTS, downloadBlob, downloadText, saveAssetToProject, setHandoff, takeHandoff } from "@/lib/studioProjects";

const GENRES = ["adventure", "fantasy", "sci-fi", "mystery", "romance", "horror", "comedy", "crime", "fanfiction", "bedtime kids"];
const AGES = ["all ages", "ages 3-5", "ages 6-8", "ages 9-12", "teen", "adult"];
const LEVELS = ["native / fluent", "beginner learner", "intermediate learner", "advanced learner"];
const LANGUAGES = ["English", "Spanish", "French", "German", "Italian", "Portuguese", "Japanese", "Korean", "Chinese", "Russian", "Turkish", "Arabic", "Hindi"];
const CHOICES = ["Take the brave path", "Follow the mysterious clue", "Help a friend in trouble", "Surprise me"];

interface Chapter { id: string; title: string; text: string }
interface CastVoice { role: string; pitch: number; rate: number; voiceName: string }

const DEFAULT_CAST: CastVoice[] = [
  { role: "Narrator", pitch: 1, rate: 0.98, voiceName: "" },
  { role: "Hero", pitch: 1.15, rate: 1.02, voiceName: "" },
  { role: "Villain", pitch: 0.7, rate: 0.92, voiceName: "" },
  { role: "Kids / playful", pitch: 1.5, rate: 1.05, voiceName: "" },
];

export default function AudiobookStudioClient() {
  const [title, setTitle] = useState("The Galaxy Wizard and the Lost Star");
  const [genre, setGenre] = useState("adventure");
  const [topic, setTopic] = useState("A young wizard and a brave cat sail a starship to find a lost star");
  const [characters, setCharacters] = useState("Gody the wizard, Nova the cat, Captain Zara");
  const [age, setAge] = useState("all ages");
  const [values, setValues] = useState("kindness, courage, curiosity");
  const [language, setLanguage] = useState("English");
  const [level, setLevel] = useState(LEVELS[0]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [active, setActive] = useState(0);
  const [manuscript, setManuscript] = useState("");
  const [cast, setCast] = useState<CastVoice[]>(DEFAULT_CAST);
  const [activeRole, setActiveRole] = useState("Narrator");
  const [browserVoices, setBrowserVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [pronunciation, setPronunciation] = useState("Gody = GOH-dee\nNova = NOH-vah");
  const [emotion, setEmotion] = useState("warm");
  const [speed, setSpeed] = useState(1);
  const [sleepMin, setSleepMin] = useState(0);
  const [bookmarks, setBookmarks] = useState<{ chapter: number; word: number; label: string }[]>([]);
  const [wordIdx, setWordIdx] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [musicBed, setMusicBed] = useState(false);
  const [coverId, setCoverId] = useState("");
  const [fontSize, setFontSize] = useState(18);
  const [dyslexia, setDyslexia] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const timerRef = useRef<number | null>(null);
  const sleepRef = useRef<number | null>(null);
  const bedRef = useRef<{ ctx: AudioContext; gain: GainNode } | null>(null);

  useEffect(() => {
    const load = () => setBrowserVoices(speechSynthesis?.getVoices() ?? []);
    load();
    if (typeof speechSynthesis !== "undefined") speechSynthesis.onvoiceschanged = load;
    try {
      const saved = JSON.parse(localStorage.getItem("magic-audiobook") || "null");
      if (saved?.chapters?.length) { setChapters(saved.chapters); setTitle(saved.title || title); }
    } catch { /* noop */ }
    const h = takeHandoff();
    if (h && h.from !== "audiobook") {
      setTopic(h.prompt.slice(0, 400));
      if (h.text) setManuscript(h.text);
      setNotice(`Brought in from ${h.from}: “${h.title}” — make it a narrated book.`);
    }
    return () => { stopNarration(); stopBed(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const chapter = chapters[active];
  const words = useMemo(() => (chapter ? chapter.text.split(/\s+/).filter(Boolean) : []), [chapter]);

  function persist(next: Chapter[], nextTitle = title) {
    setChapters(next);
    try { localStorage.setItem("magic-audiobook", JSON.stringify({ title: nextTitle, chapters: next })); } catch { /* noop */ }
  }

  function applyPronunciation(text: string): string {
    let out = text;
    pronunciation.split("\n").forEach((line) => {
      const [from, to] = line.split("=").map((s) => s?.trim());
      if (from && to) out = out.replace(new RegExp(`\\b${from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "g"), to);
    });
    return out;
  }

  async function generateChapter(choice?: string) {
    setBusy("chapter"); setError("");
    const n = chapters.length + 1;
    const prev = chapters.length ? `Previous chapter ended: …${chapters[chapters.length - 1].text.slice(-500)}` : "This is chapter 1 — open with a hook.";
    const direction = choice ? `The reader chose: ${choice}. Continue exactly from that choice.` : "";
    const r = await godPost<{ story: string }>("v1/studios/story", {
      prompt: `Write chapter ${n} of the ${genre} book “${title}” in ${language} at ${level} level, for ${age}. Topic: ${topic}. Characters: ${characters}. Values to weave in: ${values}. ${prev} ${direction} Start with a chapter title line, then the chapter. End on a small cliffhanger with a choice moment.`,
      genre: genre === "bedtime kids" ? "fantasy" : genre, length: "chapter",
    }, true);
    setBusy("");
    if (!r.live || !r.data?.story) {
      setError("Chapter writing unavailable right now — paste/import your own manuscript below, narration still works. Nothing charged for a failed chapter.");
      return;
    }
    const text = r.data.story.trim();
    const firstLine = text.split("\n")[0].replace(/^#+\s*/, "").slice(0, 90);
    const next = [...chapters, { id: `c-${Date.now()}`, title: firstLine || `Chapter ${n}`, text }];
    persist(next);
    setActive(next.length - 1);
    setNotice(`Chapter ${n} written and saved on this device. Press ▶ Listen for word-highlight narration. Base ${STUDIO_COSTS.audiobookChapter} credits/chapter studio actions; owner free.`);
    saveAssetToProject({ kind: "audiobook", title, detail: `${next.length} chapters · ${genre} · ${language}`, href: "/audiobooks" });
  }

  function importManuscript() {
    const raw = manuscript.trim();
    if (!raw) { setError("Paste your manuscript first."); return; }
    const parts = raw.split(/\n(?=(?:chapter|CHAPTER)\s+\d+|#\s)/g).map((s) => s.trim()).filter(Boolean);
    const next = (parts.length ? parts : [raw]).map((text, i) => ({
      id: `m-${Date.now()}-${i}`,
      title: text.split("\n")[0].replace(/^#+\s*/, "").slice(0, 90) || `Chapter ${i + 1}`,
      text,
    }));
    persist(next);
    setActive(0);
    setNotice(`Imported ${next.length} chapter${next.length > 1 ? "s" : ""}. Cast voices, then listen or export.`);
  }

  function stopNarration() {
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    setPlaying(false);
    setWordIdx(-1);
  }

  function listen(fromWord = 0) {
    if (!chapter) { setError("Write or import a chapter first."); return; }
    if (typeof speechSynthesis === "undefined") { setError("This browser has no speech voices — use studio-voice MP3 export instead."); return; }
    stopNarration();
    const role = cast.find((c) => c.role === activeRole) ?? cast[0];
    const emotionRate = emotion === "excited" ? 1.08 : emotion === "calm bedtime" ? 0.88 : emotion === "dramatic" ? 0.94 : 1;
    const emotionPitch = emotion === "excited" ? 1.1 : emotion === "dramatic" ? 0.9 : 1;
    const spokenWords = words.slice(fromWord);
    const utterance = new SpeechSynthesisUtterance(applyPronunciation(spokenWords.join(" ")));
    utterance.rate = Math.max(0.5, Math.min(2, role.rate * speed * emotionRate));
    utterance.pitch = Math.max(0.3, Math.min(2, role.pitch * emotionPitch));
    const voice = browserVoices.find((v) => v.name === role.voiceName)
      ?? browserVoices.find((v) => v.lang?.toLowerCase().startsWith(language.slice(0, 2).toLowerCase()));
    if (voice) utterance.voice = voice;
    let boundarySeen = false;
    utterance.onboundary = (e) => {
      if (typeof e.charIndex === "number") {
        boundarySeen = true;
        const upto = applyPronunciation(spokenWords.join(" ")).slice(0, e.charIndex);
        setWordIdx(fromWord + Math.max(0, upto.split(/\s+/).filter(Boolean).length - 1));
      }
    };
    utterance.onend = () => { stopNarration(); };
    utterance.onerror = () => { stopNarration(); };
    speechSynthesis.speak(utterance);
    setPlaying(true);
    // Fallback highlighter when the voice gives no boundary events:
    // advance by estimated words-per-second for this rate.
    const started = Date.now();
    timerRef.current = window.setInterval(() => {
      if (boundarySeen) return;
      const wps = 2.6 * utterance.rate;
      const idx = fromWord + Math.floor(((Date.now() - started) / 1000) * wps);
      if (idx >= words.length) { if (timerRef.current) window.clearInterval(timerRef.current); }
      else setWordIdx(idx);
    }, 180);
    if (sleepMin > 0) {
      if (sleepRef.current) window.clearTimeout(sleepRef.current);
      sleepRef.current = window.setTimeout(() => { stopNarration(); stopBed(); setNotice("Sleep timer stopped narration. Sweet dreams 🌙"); }, sleepMin * 60_000);
    }
  }

  function toggleBed(on: boolean) {
    setMusicBed(on);
    if (!on) { stopBed(); return; }
    try {
      const ctx = new AudioContext();
      const gain = ctx.createGain();
      gain.gain.value = 0.045;
      gain.connect(ctx.destination);
      [220, 261.63, 329.63, 392].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.value = freq;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 0.07 + i * 0.03;
        const lfoGain = ctx.createGain();
        lfoGain.gain.value = 3;
        lfo.connect(lfoGain); lfoGain.connect(osc.frequency);
        osc.connect(gain);
        osc.start(); lfo.start();
      });
      bedRef.current = { ctx, gain };
      setNotice("Ambient music bed on (generated in-browser, under the narration).");
    } catch { setError("Music bed unavailable in this browser."); }
  }
  function stopBed() {
    if (bedRef.current) { void bedRef.current.ctx.close(); bedRef.current = null; }
    setMusicBed(false);
  }

  async function makeCover() {
    setBusy("cover"); setError("");
    const r = await godPost<{ creation_id: string }>("v1/studios/image", {
      prompt: `Audiobook cover art, no text: ${title}. ${topic}. Characters: ${characters}. Galaxy nebula, cinematic, portrait composition`,
      style: "cinematic-realistic", aspect: "1:1", kind: "studio_image",
      negative_prompt: "text, letters, watermark, blurry",
    }, true);
    setBusy("");
    if (r.live && r.data) { setCoverId(r.data.creation_id); setNotice("Cover generated and saved to Universe."); }
    else setError("Cover generation failed — free image chain busy. Nothing charged.");
  }

  async function exportChapterMp3() {
    if (!chapter) return;
    setBusy("mp3"); setError("");
    const r = await godPost<{ audio_b64?: string; audio_url?: string; provider?: string }>("v1/speech/speak", {
      speaker: "gody", text: applyPronunciation(chapter.text).slice(0, 1500),
    }, true);
    setBusy("");
    if (r.live && r.data?.audio_b64) {
      const bytes = Uint8Array.from(atob(r.data.audio_b64), (c) => c.charCodeAt(0));
      downloadBlob(new Blob([bytes], { type: "audio/mpeg" }), `${title.replace(/\s+/g, "-")}-chapter-${active + 1}.mp3`);
      setNotice(`Chapter MP3 exported via ${r.data.provider ?? "studio voice"} (first ~1,500 characters per export on the free lane).`);
    } else if (r.live && r.data?.audio_url) {
      window.open(r.data.audio_url, "_blank");
      setNotice("Studio voice audio opened — save it from the player.");
    } else {
      setError("Studio-voice MP3 lane not returning audio right now — browser-voice listening above still works, and the text package export below is always available. Nothing charged.");
    }
  }

  function exportPackage() {
    const body = [
      title, `Genre: ${genre} · Language: ${language} (${level}) · Audience: ${age}`,
      `Characters: ${characters}`, "",
      ...chapters.flatMap((c, i) => [`\n=== Chapter ${i + 1}: ${c.title} ===\n`, c.text]),
      "\n— Made with Magic of AI Multiverse. Publish/monetize keeps creators 90%, Magic of AI Multiverse 10%.",
    ].join("\n");
    downloadText(body, `${title.replace(/\s+/g, "-")}-audiobook-package.txt`);
    setNotice("Book package exported (manuscript + chapter list). Pair with chapter MP3s for a full audiobook bundle.");
  }

  return (
    <div className="space-y-6">
      <section className="galaxy-panel p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-bold text-white">📚 Create your story book</h2>
          <span className="badge badge-violet">{STUDIO_COSTS.audiobookChapter} credits/chapter base · owner free</span>
        </div>
        <p className="mt-1 text-xs text-slate-400">{HONEST_LANES.audiobook}</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <input className="input" value={title} aria-label="Book title" maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="Book title" />
          <select className="input" value={genre} onChange={(e) => setGenre(e.target.value)} aria-label="Genre">
            {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
          <textarea className="input sm:col-span-2" rows={2} value={topic} aria-label="Topic" maxLength={400}
            onChange={(e) => setTopic(e.target.value)} placeholder="Topic / premise — put your kids' names in for bedtime stories…" />
          <input className="input sm:col-span-2" value={characters} aria-label="Characters" maxLength={300}
            onChange={(e) => setCharacters(e.target.value)} placeholder="Characters (names, who they are)…" />
          <select className="input" value={age} onChange={(e) => setAge(e.target.value)} aria-label="Age group">
            {AGES.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <input className="input" value={values} aria-label="Values" maxLength={160}
            onChange={(e) => setValues(e.target.value)} placeholder="Values: kindness, courage…" />
          <select className="input" value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Language">
            {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
          <select className="input" value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Language level">
            {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn-primary min-h-[44px]" disabled={busy !== ""} onClick={() => void generateChapter()}>
            {busy === "chapter" ? "Writing chapter…" : chapters.length ? `✍️ Write chapter ${chapters.length + 1}` : "✍️ Write chapter 1"}
          </button>
          <button type="button" className="btn-ghost min-h-[44px]" disabled={busy !== ""} onClick={() => void makeCover()}>
            {busy === "cover" ? "Painting cover…" : "🎨 Generate cover"}
          </button>
          <Link className="btn-ghost min-h-[44px]" href="/tools?q=audiobook">More free audiobook tools →</Link>
        </div>
        {coverId && (
          // eslint-disable-next-line @next/next/no-img-element
          <img alt="Audiobook cover" className="mt-3 max-w-xs rounded-2xl" src={`/api/backend/v1/makers/creations/${coverId}/image`} />
        )}
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-semibold text-slate-200">📥 Import your own manuscript</summary>
          <textarea className="input mt-2 w-full" rows={6} value={manuscript} aria-label="Manuscript"
            onChange={(e) => setManuscript(e.target.value)}
            placeholder={"Paste your book here. Start chapters with “Chapter 1”, “Chapter 2”… and they split automatically."} />
          <button type="button" className="btn-ghost mt-2 min-h-[44px]" onClick={importManuscript}>Split into chapters</button>
        </details>
        {error && <p className="mt-2 text-sm text-red-300" role="alert">{error}</p>}
        {notice && <p className="mt-2 text-sm text-emerald-300">{notice}</p>}
      </section>

      {chapters.length > 0 && (
        <>
          <section className="galaxy-panel p-5">
            <h2 className="font-bold text-white">🎭 Voice cast</h2>
            <p className="mt-1 text-xs text-slate-400">
              Browser voices always work. Own-voice cloning needs your consent + a connected cloning lane in
              <Link className="underline" href="/voice"> Starvoice Studio</Link> — never faked.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {cast.map((c, i) => (
                <div key={c.role} className="rounded-2xl border border-violet-500/20 bg-black/30 p-3">
                  <label className="flex items-center gap-2 text-sm font-semibold text-white">
                    <input type="radio" name="active-role" checked={activeRole === c.role} onChange={() => setActiveRole(c.role)} className="h-5 w-5" />
                    {c.role}
                  </label>
                  <select className="input mt-2 w-full" value={c.voiceName} aria-label={`${c.role} browser voice`}
                    onChange={(e) => setCast(cast.map((x, j) => (j === i ? { ...x, voiceName: e.target.value } : x)))}>
                    <option value="">Auto voice ({language})</option>
                    {browserVoices.map((v) => <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>)}
                  </select>
                  <label className="mt-2 block text-xs text-slate-400">Pitch {c.pitch.toFixed(2)}
                    <input type="range" min={0.5} max={1.8} step={0.05} value={c.pitch} aria-label={`${c.role} pitch`}
                      onChange={(e) => setCast(cast.map((x, j) => (j === i ? { ...x, pitch: Number(e.target.value) } : x)))} className="w-full" />
                  </label>
                  <label className="block text-xs text-slate-400">Pace {c.rate.toFixed(2)}×
                    <input type="range" min={0.6} max={1.4} step={0.02} value={c.rate} aria-label={`${c.role} pace`}
                      onChange={(e) => setCast(cast.map((x, j) => (j === i ? { ...x, rate: Number(e.target.value) } : x)))} className="w-full" />
                  </label>
                </div>
              ))}
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              <select className="input" value={emotion} onChange={(e) => setEmotion(e.target.value)} aria-label="Emotion">
                {["warm", "excited", "calm bedtime", "dramatic"].map((e) => <option key={e} value={e}>Emotion: {e}</option>)}
              </select>
              <label className="text-xs text-slate-400">Pronunciation (one per line: Name = sounds-like)
                <textarea className="input mt-1 w-full" rows={2} value={pronunciation} aria-label="Pronunciation dictionary"
                  onChange={(e) => setPronunciation(e.target.value)} />
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-300">
                <input type="checkbox" checked={musicBed} onChange={(e) => toggleBed(e.target.checked)} className="h-5 w-5" />
                Ambient music bed under narration
              </label>
            </div>
          </section>

          <section className="galaxy-panel p-5">
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Chapters">
              {chapters.map((c, i) => (
                <button key={c.id} type="button" role="tab" aria-selected={active === i}
                  className={active === i ? "btn-primary btn-sm min-h-[44px]" : "btn-ghost btn-sm min-h-[44px]"}
                  onClick={() => { stopNarration(); setActive(i); }}>
                  {i + 1}. {c.title.slice(0, 34)}
                </button>
              ))}
            </div>
            {chapter && (
              <>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {!playing ? (
                    <button type="button" className="btn-primary min-h-[44px]" onClick={() => listen(0)}>▶ Listen — word highlighting</button>
                  ) : (
                    <button type="button" className="btn-primary min-h-[44px]" onClick={stopNarration}>⏸ Stop</button>
                  )}
                  <label className="text-xs text-slate-400">Speed {speed}×
                    <input type="range" min={0.6} max={1.8} step={0.1} value={speed} aria-label="Listening speed"
                      onChange={(e) => setSpeed(Number(e.target.value))} />
                  </label>
                  <select className="input w-auto" value={sleepMin} aria-label="Sleep timer"
                    onChange={(e) => setSleepMin(Number(e.target.value))}>
                    <option value={0}>🌙 Sleep timer off</option>
                    {[5, 10, 15, 30, 45].map((m) => <option key={m} value={m}>Stop in {m} min</option>)}
                  </select>
                  <button type="button" className="btn-ghost btn-sm min-h-[44px]"
                    onClick={() => setBookmarks([...bookmarks, { chapter: active, word: Math.max(0, wordIdx), label: `Ch ${active + 1} · word ${Math.max(0, wordIdx) + 1}` }])}>
                    🔖 Bookmark here
                  </button>
                  <label className="text-xs text-slate-400">Text size
                    <input type="range" min={15} max={26} step={1} value={fontSize} aria-label="Text size"
                      onChange={(e) => setFontSize(Number(e.target.value))} />
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-300">
                    <input type="checkbox" checked={dyslexia} onChange={(e) => setDyslexia(e.target.checked)} className="h-5 w-5" />
                    Easy-read spacing
                  </label>
                </div>
                {bookmarks.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {bookmarks.map((b, i) => (
                      <button key={i} type="button" className="btn-ghost btn-sm min-h-[36px]"
                        onClick={() => { setActive(b.chapter); setTimeout(() => listen(b.word), 60); }}>
                        🔖 {b.label}
                      </button>
                    ))}
                  </div>
                )}
                <article
                  className="mt-4 max-h-[55vh] overflow-y-auto rounded-2xl bg-black/40 p-4 text-slate-100"
                  style={{ fontSize, lineHeight: dyslexia ? 2 : 1.75, letterSpacing: dyslexia ? "0.06em" : undefined, wordSpacing: dyslexia ? "0.16em" : undefined }}
                  aria-label="Chapter text with narration highlighting"
                >
                  {words.map((w, i) => (
                    <span key={i} className={i === wordIdx ? "rounded bg-amber-300 px-0.5 font-bold text-black" : undefined}>
                      {w}{" "}
                    </span>
                  ))}
                </article>
                <div className="mt-4">
                  <p className="text-sm font-semibold text-white">What happens next? Pick a path — or write it your way:</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {CHOICES.map((c) => (
                      <button key={c} type="button" className="btn-ghost min-h-[44px]" disabled={busy !== ""}
                        onClick={() => void generateChapter(c)}>{c} →</button>
                    ))}
                    <button type="button" className="btn-ghost min-h-[44px]" disabled={busy !== ""}
                      onClick={() => void generateChapter("Start a sequel arc: new quest, same beloved characters")}>
                      📖 Sequel chapter →
                    </button>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" className="btn-ghost min-h-[44px]" disabled={busy !== ""} onClick={() => void exportChapterMp3()}>
                    {busy === "mp3" ? "Exporting…" : "⬇ Chapter MP3 (studio voice)"}
                  </button>
                  <button type="button" className="btn-ghost min-h-[44px]" onClick={exportPackage}>⬇ Book package (.txt)</button>
                  <Link className="btn-ghost min-h-[44px]" href="/videos"
                    onClick={() => setHandoff({ from: "audiobook", title, prompt: `Book trailer for “${title}”: ${topic}. Characters: ${characters}.`, text: chapter.text.slice(0, 800) })}>
                    🎬 Make book trailer
                  </Link>
                  <Link className="btn-ghost min-h-[44px]" href="/music"
                    onClick={() => setHandoff({ from: "audiobook", title, prompt: `Theme song for the book “${title}” — ${genre}, ${topic}` })}>
                    🎵 Theme song
                  </Link>
                  <Link className="btn-ghost min-h-[44px]" href="/creator-commission">💸 Publish / monetize 90/10</Link>
                </div>
              </>
            )}
          </section>
        </>
      )}

      <RewindNarrationPanel
        key={chapter?.id ?? "manuscript"}
        initialText={chapter?.text ?? manuscript}
        title={chapter ? `${title} — ${chapter.title}` : title}
      />
    </div>
  );
}
