"use client";

/**
 * Music Studio — real generated tracks (Dec 20, 2026): prompt /
 * genre / mood / lyrics -> procedural-composition WAV generated
 * in-app (free/cloud), play + download + saved to Universe.
 * Jamendo stock search below it, CC-licensed with attribution
 * (commercial licensing pending — labelled). Talk-to-talk control
 * is the global TalkToTalk button.
 */
import { useState } from "react";
import { godGet, godPost } from "@/lib/god";

const GENRES = ["lofi", "pop", "ambient", "electronic", "cinematic", "jazz", "rock", "classical"];
const MOODS = ["dreamy", "happy", "calm", "sad", "epic", "energetic", "dark", "romantic"];
const PRESETS = [
  { label: "🌌 Galaxy lo-fi", prompt: "Galaxy lo-fi beat for a rainy night drive", genre: "lofi", mood: "dreamy" },
  { label: "🐉 Epic dragon theme", prompt: "Epic orchestral dragon flight over a nebula sea", genre: "cinematic", mood: "epic" },
  { label: "💃 Party pop", prompt: "Bright party pop anthem with a huge chorus", genre: "pop", mood: "happy" },
  { label: "🌙 Midnight jazz", prompt: "Smoky midnight jazz trio in a space station lounge", genre: "jazz", mood: "calm" },
  { label: "⚡ Cyber chase", prompt: "Fast electronic chase through a neon galaxy city", genre: "electronic", mood: "energetic" },
];

interface Track {
  creation_id: string; title: string; genre: string; mood: string;
  bpm: number; duration_s: number; honest_note: string; lyrics?: string | null;
}
interface StockTrack { id?: string; name?: string; artist?: string; license?: string; audio?: string }

export default function MusicStudioClient() {
  const [prompt, setPrompt] = useState("Galaxy lo-fi beat for a rainy night drive");
  const [genre, setGenre] = useState("lofi");
  const [mood, setMood] = useState("dreamy");
  const [lyrics, setLyrics] = useState("");
  const [track, setTrack] = useState<Track | null>(null);
  const [stock, setStock] = useState<StockTrack[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function generate() {
    setBusy("gen"); setError("");
    const r = await godPost<Track>("v1/music/generate",
      { prompt, genre, mood, lyrics: lyrics || null, duration_s: 30 }, true);
    setBusy("");
    if (r.live && r.data) setTrack(r.data);
    else setError("Generation failed — Music Studio needs Starter, Creator, Pro, Studio, trial, or owner.");
  }

  async function searchStock() {
    setBusy("stock"); setError("");
    const r = await godGet<{ tracks: StockTrack[] }>(
      `v1/music/stock?query=${encodeURIComponent(prompt)}&limit=8`, true);
    setBusy("");
    if (r.live && r.data) setStock(r.data.tracks);
    else setError("Stock search unavailable right now.");
  }

  return (
    <div className="space-y-6">
      <section className="galaxy-panel p-5">
        <h2 className="font-bold text-white">🎵 Generate a track</h2>
        <p className="mt-0.5 text-xs text-slate-400">
          Real generated audio composed in Magic of AI (chords, melody, bass, drums).
          Honest label: procedural composition, not a neural music model, no singing —
          lyrics are saved as text. Saved to your Universe.
        </p>
        <div className="mt-3 flex flex-wrap gap-2" aria-label="Track presets">
          {PRESETS.map((p) => (
            <button key={p.label} type="button" className="btn-ghost btn-sm min-h-[44px]"
              onClick={() => { setPrompt(p.prompt); setGenre(p.genre); setMood(p.mood); }}>
              {p.label}
            </button>
          ))}
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <input className="input sm:col-span-2" value={prompt} aria-label="Prompt"
            onChange={(e) => setPrompt(e.target.value)} placeholder="Describe your track…" />
          <select className="input" value={genre} onChange={(e) => setGenre(e.target.value)} aria-label="Genre">
            {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
          <select className="input" value={mood} onChange={(e) => setMood(e.target.value)} aria-label="Mood">
            {MOODS.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          <textarea className="input sm:col-span-2" value={lyrics} rows={3} aria-label="Lyrics (optional)"
            onChange={(e) => setLyrics(e.target.value)}
            placeholder="Lyrics (optional — saved as text, not sung)" />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn-primary" disabled={busy !== ""} onClick={() => void generate()}>
            {busy === "gen" ? "Composing…" : "Generate track"}
          </button>
          <button className="btn-ghost" disabled={busy !== ""} onClick={() => void searchStock()}>
            {busy === "stock" ? "Searching…" : "Search Jamendo stock (CC)"}
          </button>
        </div>
        {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
        {track && (
          <div className="mt-4 space-y-2">
            <p className="font-semibold text-white">{track.title}</p>
            <p className="text-xs text-slate-400">
              {track.genre} · {track.mood} · {track.bpm} BPM · {track.duration_s}s · saved to Universe
            </p>
            {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
            <audio controls className="w-full"
              src={`/api/backend/v1/makers/creations/${track.creation_id}/audio`} />
            <a className="btn-ghost btn-sm inline-block"
              href={`/api/backend/v1/makers/creations/${track.creation_id}/download`}>
              ⬇ Download track
            </a>
            <p className="text-xs text-slate-500">{track.honest_note}</p>
          </div>
        )}
      </section>

      {stock.length > 0 && (
        <section className="galaxy-panel p-5">
          <h2 className="font-bold text-white">Jamendo stock (Creative Commons)</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Real CC tracks with attribution. Commercial licensing pending — check each
            track&apos;s license before commercial use.
          </p>
          <ul className="mt-3 space-y-3">
            {stock.map((t, i) => (
              <li key={t.id ?? i} className="text-sm text-slate-200">
                <b>{t.name}</b> — {t.artist} · {t.license}
                {t.audio && (
                  // eslint-disable-next-line jsx-a11y/media-has-caption
                  <audio controls className="mt-1 w-full" src={t.audio} />
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
