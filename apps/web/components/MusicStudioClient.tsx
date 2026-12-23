"use client";
/**
 * Nebula Songforge — upgraded Dec 23, 2026 (James: "make the music part
 * like Suno", upgrade in place, one Magic of AI Multiverse). Workflow patterns
 * researched from Suno/Udio/Stable Audio/AIVA/Soundraw/Mubert/
 * Boomy/BandLab (patterns only, original UI/branding): Simple vs
 * Custom, separate lyrics + style with [Verse]/[Chorus] tags, AI
 * lyrics writer, instrumental toggle, vocal direction, exclude
 * tags, tempo/key, two takes, extend/remix/cover variations of
 * your own track, waveform + mixer, playlist, download, song ->
 * music-video handoff. Honest free lane: in-app composition engine
 * (real WAV) + Jamendo CC stock. No singing claimed.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { godGet, godPost } from "@/lib/god";
import { HONEST_LANES, STUDIO_COSTS, saveAssetToProject, setHandoff, takeHandoff } from "@/lib/studioProjects";

const GENRES = ["lofi", "pop", "ambient", "electronic", "cinematic", "jazz", "rock", "classical"];
const MOODS = ["dreamy", "happy", "calm", "sad", "epic", "energetic", "dark", "romantic"];
const STYLE_CHIPS = ["warm analog synths", "huge chorus", "fingerpicked guitar", "808s", "orchestral strings", "vinyl crackle", "stadium drums", "dreamy pads", "funk bass", "piano ballad"];
const PRESETS = [
  { label: "🌌 Galaxy lo-fi", prompt: "Galaxy lo-fi beat for a rainy night drive", genre: "lofi", mood: "dreamy", style: "vinyl crackle, warm analog synths" },
  { label: "🐉 Epic dragon theme", prompt: "Epic orchestral dragon flight over a nebula sea", genre: "cinematic", mood: "epic", style: "orchestral strings, stadium drums" },
  { label: "💃 Party pop", prompt: "Bright party pop anthem with a huge chorus", genre: "pop", mood: "happy", style: "huge chorus, funk bass" },
  { label: "🌙 Midnight jazz", prompt: "Smoky midnight jazz trio in a space station lounge", genre: "jazz", mood: "calm", style: "fingerpicked guitar, dreamy pads" },
  { label: "⚡ Cyber chase", prompt: "Fast electronic chase through a neon galaxy city", genre: "electronic", mood: "energetic", style: "808s, warm analog synths" },
];
const KEYS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

interface Track {
  creation_id: string; title: string; genre: string; mood: string;
  bpm: number; duration_s: number; honest_note: string; lyrics?: string | null;
  sections?: string[]; mode?: string; variation?: number;
}
interface StockTrack { id?: string; name?: string; artist?: string; license?: string; audio?: string }

export default function MusicStudioClient() {
  const [mode, setMode] = useState<"simple" | "custom">("custom");
  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("Galaxy lo-fi beat for a rainy night drive");
  const [genre, setGenre] = useState("lofi");
  const [mood, setMood] = useState("dreamy");
  const [styleTags, setStyleTags] = useState("vinyl crackle, warm analog synths");
  const [excludeTags, setExcludeTags] = useState("");
  const [lyrics, setLyrics] = useState("[Verse]\nDriving through the galaxy rain\nNeon stars on the windowpane\n\n[Chorus]\nMagic of AI Multiverse, light the sky\nWe were born to fly");
  const [instrumental, setInstrumental] = useState(true);
  const [vocalStyle, setVocalStyle] = useState("warm female vocal");
  const [tempo, setTempo] = useState(0);
  const [keyShift, setKeyShift] = useState(0);
  const [duration, setDuration] = useState(30);
  const [takes, setTakes] = useState<Track[]>([]);
  const [playlist, setPlaylist] = useState<Track[]>([]);
  const [stock, setStock] = useState<StockTrack[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [volume, setVolume] = useState(1);
  const [bass, setBass] = useState(0);
  const [treble, setTreble] = useState(0);
  const [speed, setSpeed] = useState(1);
  const audioRefs = useRef<Record<string, HTMLAudioElement | null>>({});
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    try { setPlaylist(JSON.parse(localStorage.getItem("magic-music-playlist") || "[]")); } catch { /* noop */ }
    const h = takeHandoff();
    if (h && h.from !== "music") {
      setPrompt(h.prompt.slice(0, 500));
      if (h.lyrics) setLyrics(h.lyrics);
      setNotice(`Brought in from ${h.from}: “${h.title}” — turn it into a song.`);
    }
  }, []);

  function persistPlaylist(next: Track[]) {
    setPlaylist(next.slice(0, 40));
    try { localStorage.setItem("magic-music-playlist", JSON.stringify(next.slice(0, 40))); } catch { /* noop */ }
  }

  async function oneTake(variation: number, genMode: string, parentId?: string, overrides?: Partial<{ genre: string; duration: number }>): Promise<Track | null> {
    const r = await godPost<Track>("v1/music/generate", {
      prompt, genre: overrides?.genre ?? genre, mood,
      lyrics: instrumental ? null : lyrics || null,
      duration_s: overrides?.duration ?? duration,
      title: title || null, style_tags: styleTags || null,
      exclude_tags: excludeTags || null, instrumental,
      vocal_style: instrumental ? null : vocalStyle,
      tempo_bpm: tempo > 0 ? tempo : null, key_shift: keyShift,
      mode: genMode, variation, parent_creation_id: parentId ?? null,
    }, true);
    return r.live && r.data ? r.data : null;
  }

  async function generate() {
    setBusy("gen"); setError(""); setNotice("");
    const base = Math.floor(Math.random() * 900);
    const [a, b] = await Promise.all([oneTake(base, "generate"), oneTake(base + 1, "variation")]);
    setBusy("");
    const got = [a, b].filter(Boolean) as Track[];
    if (!got.length) {
      setError("Generation failed — Nebula Songforge needs a paid tier, trial, or owner, with enough credits. Nothing was charged for a failed take.");
      return;
    }
    setTakes(got);
    persistPlaylist([...got, ...playlist]);
    got.forEach((t) => saveAssetToProject({ kind: "music", title: t.title, detail: `${t.genre} · ${t.mood} · ${t.bpm} BPM · ${t.duration_s}s`, href: "/music" }));
    setNotice(`${got.length} take${got.length > 1 ? "s" : ""} composed, saved to Universe + playlist. Base ${STUDIO_COSTS.music} credits/take (tier discount applies, owner free), charged only on success.`);
    void drawWaveform(got[0]);
  }

  async function variationOf(track: Track, genMode: "extend" | "remix" | "cover") {
    setBusy(genMode + track.creation_id); setError("");
    const overrides = genMode === "extend"
      ? { duration: Math.min(60, duration + 15) }
      : genMode === "cover"
        ? { genre: GENRES[(GENRES.indexOf(genre) + 3) % GENRES.length] }
        : undefined;
    const t = await oneTake(Math.floor(Math.random() * 900), genMode, track.creation_id, overrides);
    setBusy("");
    if (!t) { setError(`${genMode} failed — nothing charged.`); return; }
    setTakes([t, ...takes]);
    persistPlaylist([t, ...playlist]);
    setNotice(genMode === "extend" ? "Extended take composed (longer arrangement, same idea)."
      : genMode === "cover" ? `Cover-style take composed in ${t.genre} — same prompt/lyrics, new genre.`
      : "Remix take composed — new arrangement seed, same idea.");
  }

  async function writeLyrics() {
    setBusy("lyrics"); setError("");
    const r = await godPost<{ story: string }>("v1/studios/story", {
      prompt: `Write original song lyrics with [Verse], [Pre-Chorus], [Chorus], [Verse], [Bridge], [Final Chorus] tags. Topic: ${prompt}. Style: ${genre}, ${mood}, ${styleTags}. Short singable lines, strong hook. Lyrics only, no explanation.`,
      genre: "fantasy", length: "flash",
    }, true);
    setBusy("");
    if (r.live && r.data?.story) { setLyrics(r.data.story.slice(0, 4000)); setInstrumental(false); setNotice("Lyrics written — edit any line, then generate."); }
    else setError("Lyrics writer unavailable right now — your own lyrics still work.");
  }

  async function searchStock() {
    setBusy("stock"); setError("");
    const r = await godGet<{ tracks: StockTrack[] }>(`v1/music/stock?query=${encodeURIComponent(prompt)}&limit=8`, true);
    setBusy("");
    if (r.live && r.data) setStock(r.data.tracks);
    else setError("Stock search unavailable right now.");
  }

  async function drawWaveform(track: Track) {
    try {
      const res = await fetch(`/api/backend/v1/makers/creations/${track.creation_id}/audio`);
      if (!res.ok) return;
      const buf = await res.arrayBuffer();
      const ctx = new AudioContext();
      const audio = await ctx.decodeAudioData(buf);
      const data = audio.getChannelData(0);
      const canvas = canvasRef.current;
      const g = canvas?.getContext("2d");
      if (!canvas || !g) return;
      const { width, height } = canvas;
      g.clearRect(0, 0, width, height);
      g.fillStyle = "#a78bfa";
      const step = Math.max(1, Math.floor(data.length / width));
      for (let x = 0; x < width; x++) {
        let peak = 0;
        for (let i = 0; i < step; i += Math.max(1, Math.floor(step / 40))) {
          peak = Math.max(peak, Math.abs(data[x * step + i] || 0));
        }
        const h = Math.max(2, peak * height);
        g.fillRect(x, (height - h) / 2, 1, h);
      }
      void ctx.close();
    } catch { /* waveform is decoration; player still works */ }
  }

  function applyMixer(id: string) {
    const el = audioRefs.current[id];
    if (!el) return;
    el.volume = volume;
    el.playbackRate = speed;
    const w = window as unknown as { __magicEq?: Record<string, { bass: BiquadFilterNode; treble: BiquadFilterNode }> };
    w.__magicEq = w.__magicEq || {};
    try {
      if (!w.__magicEq[id]) {
        const ctx = new AudioContext();
        const src = ctx.createMediaElementSource(el);
        const bassNode = ctx.createBiquadFilter(); bassNode.type = "lowshelf"; bassNode.frequency.value = 200;
        const trebleNode = ctx.createBiquadFilter(); trebleNode.type = "highshelf"; trebleNode.frequency.value = 4000;
        src.connect(bassNode); bassNode.connect(trebleNode); trebleNode.connect(ctx.destination);
        w.__magicEq[id] = { bass: bassNode, treble: trebleNode };
      }
      w.__magicEq[id].bass.gain.value = bass;
      w.__magicEq[id].treble.gain.value = treble;
    } catch { /* volume/speed already applied */ }
  }

  const insertTag = (tag: string) => setLyrics((l) => `${l.trim()}\n\n[${tag}]\n`);

  return (
    <div className="space-y-6">
      <section className="galaxy-panel p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-bold text-white">🎵 Create a song</h2>
          <span className="badge badge-violet">{STUDIO_COSTS.music} credits/take · owner free</span>
          <div className="ml-auto flex gap-2" role="tablist" aria-label="Creation mode">
            {(["simple", "custom"] as const).map((m) => (
              <button key={m} type="button" role="tab" aria-selected={mode === m}
                className={mode === m ? "btn-primary btn-sm min-h-[44px]" : "btn-ghost btn-sm min-h-[44px]"}
                onClick={() => setMode(m)}>{m === "simple" ? "Simple" : "Custom"}</button>
            ))}
          </div>
        </div>
        <p className="mt-1 text-xs text-slate-400">{HONEST_LANES.music}</p>
        <div className="mt-3 flex flex-wrap gap-2" aria-label="Track presets">
          {PRESETS.map((p) => (
            <button key={p.label} type="button" className="btn-ghost btn-sm min-h-[44px]"
              onClick={() => { setPrompt(p.prompt); setGenre(p.genre); setMood(p.mood); setStyleTags(p.style); }}>
              {p.label}
            </button>
          ))}
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <input className="input sm:col-span-2" value={prompt} aria-label="Song description" maxLength={500}
            onChange={(e) => setPrompt(e.target.value)} placeholder="Describe your song — genre, mood, story…" />
          {mode === "custom" && (
            <>
              <input className="input" value={title} aria-label="Title" maxLength={120}
                onChange={(e) => setTitle(e.target.value)} placeholder="Title (optional)" />
              <input className="input" value={styleTags} aria-label="Style tags" maxLength={300}
                onChange={(e) => setStyleTags(e.target.value)} placeholder="Style: warm synths, huge chorus…" />
              <div className="flex flex-wrap gap-1.5 sm:col-span-2" aria-label="Style chips">
                {STYLE_CHIPS.map((c) => (
                  <button key={c} type="button" className="btn-ghost btn-sm min-h-[36px]"
                    onClick={() => setStyleTags((s) => (s.includes(c) ? s : `${s}${s ? ", " : ""}${c}`))}>+ {c}</button>
                ))}
              </div>
              <input className="input" value={excludeTags} aria-label="Exclude styles" maxLength={200}
                onChange={(e) => setExcludeTags(e.target.value)} placeholder="Exclude: no trap hats, no autotune…" />
              <select className="input" value={genre} onChange={(e) => setGenre(e.target.value)} aria-label="Genre">
                {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
              <select className="input" value={mood} onChange={(e) => setMood(e.target.value)} aria-label="Mood">
                {MOODS.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
              <label className="flex items-center gap-2 text-sm text-slate-300">
                <input type="checkbox" checked={instrumental} onChange={(e) => setInstrumental(e.target.checked)} className="h-5 w-5" />
                Instrumental (no vocal direction)
              </label>
              {!instrumental && (
                <select className="input" value={vocalStyle} onChange={(e) => setVocalStyle(e.target.value)} aria-label="Vocal style">
                  {["warm female vocal", "deep male vocal", "rap flow", "choir", "soft indie vocal", "rock belt"].map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              )}
              <label className="text-xs text-slate-400">Tempo {tempo ? `${tempo} BPM` : "(genre default)"}
                <input type="range" min={0} max={160} step={2} value={tempo} aria-label="Tempo BPM" onChange={(e) => setTempo(Number(e.target.value))} className="w-full" />
              </label>
              <label className="text-xs text-slate-400">Key shift {keyShift > 0 ? "+" : ""}{keyShift} ({KEYS[(9 + keyShift + 12) % 12]} root)
                <input type="range" min={-6} max={6} step={1} value={keyShift} aria-label="Key shift" onChange={(e) => setKeyShift(Number(e.target.value))} className="w-full" />
              </label>
              <label className="text-xs text-slate-400">Length {duration}s
                <input type="range" min={15} max={60} step={5} value={duration} aria-label="Duration seconds" onChange={(e) => setDuration(Number(e.target.value))} className="w-full" />
              </label>
              <div className="sm:col-span-2">
                <div className="mb-1 flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold text-slate-300">Lyrics</span>
                  {["Verse", "Pre-Chorus", "Chorus", "Bridge", "Outro"].map((t) => (
                    <button key={t} type="button" className="btn-ghost btn-sm min-h-[36px]" onClick={() => insertTag(t)}>[{t}]</button>
                  ))}
                  <button type="button" className="btn-ghost btn-sm min-h-[36px]" disabled={busy !== ""} onClick={() => void writeLyrics()}>
                    {busy === "lyrics" ? "Writing…" : "✍️ Write lyrics for me"}
                  </button>
                </div>
                <textarea className="input w-full" value={lyrics} rows={7} aria-label="Lyrics" maxLength={4000}
                  onChange={(e) => setLyrics(e.target.value)}
                  placeholder={"[Verse]\nYour lines here…\n\n[Chorus]\nThe hook everyone remembers"} />
                <p className="mt-1 text-xs text-slate-500">
                  Honest label: the free lane composes the track and saves lyrics/structure — it does not sing yet.
                  Send lyrics to <Link className="underline" href="/voice">Starvoice Studio</Link> for spoken delivery.
                </p>
              </div>
            </>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn-primary min-h-[44px]" disabled={busy !== "" || !prompt.trim()} onClick={() => void generate()}>
            {busy === "gen" ? "Composing 2 takes…" : "🎵 Generate 2 takes"}
          </button>
          <button className="btn-ghost min-h-[44px]" disabled={busy !== ""} onClick={() => void searchStock()}>
            {busy === "stock" ? "Searching…" : "Search Jamendo stock (CC)"}
          </button>
          <Link className="btn-ghost min-h-[44px]" href="/tools?q=music">More free music tools →</Link>
        </div>
        {error && <p className="mt-2 text-sm text-red-300" role="alert">{error}</p>}
        {notice && <p className="mt-2 text-sm text-emerald-300">{notice}</p>}
        {takes.length > 0 && <canvas ref={canvasRef} width={720} height={72} className="mt-4 w-full rounded-xl bg-black/40" aria-label="Waveform of first take" />}
      </section>

      {takes.length > 0 && (
        <section className="galaxy-panel p-5">
          <h2 className="font-bold text-white">🎧 Your takes</h2>
          <div className="mt-3 grid gap-2 text-xs text-slate-400 sm:grid-cols-4">
            <label>Volume<input type="range" min={0} max={1} step={0.05} value={volume} aria-label="Volume" onChange={(e) => setVolume(Number(e.target.value))} className="w-full" /></label>
            <label>Bass {bass}dB<input type="range" min={-12} max={12} step={1} value={bass} aria-label="Bass" onChange={(e) => setBass(Number(e.target.value))} className="w-full" /></label>
            <label>Treble {treble}dB<input type="range" min={-12} max={12} step={1} value={treble} aria-label="Treble" onChange={(e) => setTreble(Number(e.target.value))} className="w-full" /></label>
            <label>Speed {speed}×<input type="range" min={0.5} max={1.5} step={0.05} value={speed} aria-label="Playback speed" onChange={(e) => setSpeed(Number(e.target.value))} className="w-full" /></label>
          </div>
          <div className="mt-4 space-y-5">
            {takes.map((track, i) => (
              <article key={track.creation_id} className="rounded-2xl border border-violet-500/20 bg-black/30 p-4">
                <p className="font-semibold text-white">Take {i + 1}: {track.title}</p>
                <p className="text-xs text-slate-400">
                  {track.genre} · {track.mood} · {track.bpm} BPM · {track.duration_s}s
                  {track.sections?.length ? ` · ${track.sections.join(" → ")}` : ""} · saved to Universe
                </p>
                {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
                <audio controls className="mt-2 w-full" preload="metadata"
                  ref={(el) => { audioRefs.current[track.creation_id] = el; }}
                  onPlay={() => applyMixer(track.creation_id)}
                  src={`/api/backend/v1/makers/creations/${track.creation_id}/audio`} />
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" className="btn-ghost btn-sm min-h-[44px]" disabled={busy !== ""} onClick={() => void variationOf(track, "extend")}>⏩ Extend</button>
                  <button type="button" className="btn-ghost btn-sm min-h-[44px]" disabled={busy !== ""} onClick={() => void variationOf(track, "remix")}>🔀 Remix</button>
                  <button type="button" className="btn-ghost btn-sm min-h-[44px]" disabled={busy !== ""} onClick={() => void variationOf(track, "cover")}>🎭 Cover in new genre</button>
                  <a className="btn-ghost btn-sm min-h-[44px]" href={`/api/backend/v1/makers/creations/${track.creation_id}/download`}>⬇ Download WAV</a>
                  <Link className="btn-ghost btn-sm min-h-[44px]" href="/videos"
                    onClick={() => setHandoff({ from: "music", title: track.title, prompt: `Music video for “${track.title}” — ${prompt}. ${genre}, ${mood}, ${styleTags}.`, lyrics: instrumental ? undefined : lyrics })}>
                    🎬 Make music video
                  </Link>
                  <Link className="btn-ghost btn-sm min-h-[44px]" href="/creator-commission">💸 Publish / monetize 90/10</Link>
                </div>
                <p className="mt-2 text-xs text-slate-500">{track.honest_note}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {playlist.length > 0 && (
        <section className="galaxy-panel p-5">
          <h2 className="font-bold text-white">💿 Your playlist <span className="text-xs font-normal text-slate-400">(on this device; tracks also in Universe)</span></h2>
          <ul className="mt-3 space-y-3">
            {playlist.slice(0, 12).map((t) => (
              <li key={t.creation_id} className="text-sm text-slate-200">
                <b>{t.title}</b> <span className="text-xs text-slate-400">{t.genre} · {t.bpm} BPM · {t.duration_s}s</span>
                {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
                <audio controls preload="none" className="mt-1 w-full" src={`/api/backend/v1/makers/creations/${t.creation_id}/audio`} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {stock.length > 0 && (
        <section className="galaxy-panel p-5">
          <h2 className="font-bold text-white">Jamendo stock (Creative Commons)</h2>
          <p className="mt-0.5 text-xs text-slate-400">Real CC tracks with attribution. Commercial licensing pending — check each track&apos;s license before commercial use.</p>
          <ul className="mt-3 space-y-3">
            {stock.map((t, i) => (
              <li key={t.id ?? i} className="text-sm text-slate-200">
                <b>{t.name}</b> — {t.artist} · {t.license}
                {t.audio && (
                  // eslint-disable-next-line jsx-a11y/media-has-caption
                  <audio controls preload="none" className="mt-1 w-full" src={t.audio} />
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
