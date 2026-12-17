"use client";

/**
 * Audio Comic Studio (V4 §12.6) — comic/manga/webcomic pages +
 * panels with synchronized audio playback: the active panel is
 * highlighted, with play/pause/rewind/forward/speed, captions and
 * transcript, page navigation, and SEPARATE narrator / music /
 * effects volume controls.
 *
 * Honest state: the panel reader, captions, transcript and volume
 * controls are real and work on the built-in demo comic below.
 * No audio has been rendered yet — the volume sliders control the
 * playback mix once narrator/music/effects audio exists, and the
 * page says so instead of faking sound.
 */

import { useState } from "react";
import Link from "next/link";

const PANELS = [
  { id: 1, title: "Panel 1 — The last lighthouse", caption: "Above a violet storm, the lighthouse keeper finds a star that isn't on any chart.", narration: "The keeper had logged every star for forty years. Tonight, one was new.", sfx: "Wind, low. A chime, far away." },
  { id: 2, title: "Panel 2 — The signal", caption: "The signal answers in a voice like wind chimes.", narration: "She pressed her ear to the glass. The static resolved into a melody she almost knew.", sfx: "Chimes, rising." },
  { id: 3, title: "Panel 3 — The choice", caption: "Log it — or follow it?", narration: "The logbook waited, open. The star waited, brighter. She chose.", sfx: "A held breath. Then footsteps." },
  { id: 4, title: "Panel 4 — The nebula", caption: "The nebula unfolds like a paper flower.", narration: "Inside was a map of every story ever told — with one blank page.", sfx: "Music swells, then stillness." },
];

export default function AudioComicClient() {
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [narrator, setNarrator] = useState(80);
  const [music, setMusic] = useState(50);
  const [effects, setEffects] = useState(60);
  const [showTranscript, setShowTranscript] = useState(false);

  const panel = PANELS[active];

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-amber-400/30 bg-amber-400/[0.07] p-4">
        <p className="text-sm font-semibold text-amber-200">⚠️ Demo comic — audio not yet rendered</p>
        <p className="mt-1 text-sm text-slate-300">
          The reader below is real: panel navigation, captions, transcript, speed and the three
          volume sliders all work. No narrator, music or effects audio has been rendered yet, so
          playback advances panels silently — the mix controls are live and will drive the real
          audio mix once it exists. No sound is faked.
        </p>
      </div>

      <section className="galaxy-panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-white">📖 &quot;The Blank Page&quot; — demo audio comic</h2>
          <span className="badge badge-violet">Panel {active + 1} of {PANELS.length}</span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {PANELS.map((p, i) => (
            <button key={p.id} type="button" onClick={() => setActive(i)}
              className={`rounded-2xl border p-4 text-left ${i === active ? "border-fuchsia-400/60 bg-fuchsia-500/10 ring-2 ring-fuchsia-400/40" : "border-white/10 bg-black/30"}`}
              aria-current={i === active}>
              <p className="font-semibold text-white">{p.title} {i === active && <span className="badge badge-violet ml-1">▶ active</span>}</p>
              <p className="mt-1 text-sm text-slate-300">{p.caption}</p>
              <p className="mt-1 text-xs text-slate-500">SFX: {p.sfx}</p>
            </button>
          ))}
        </div>

        <div className="mt-4 rounded-xl bg-black/40 p-4">
          <p className="text-sm font-semibold text-white">Caption</p>
          <p className="mt-1 text-sm text-slate-200">{panel.caption}</p>
          <p className="mt-3 text-sm font-semibold text-white">Narration</p>
          <p className="mt-1 text-sm text-slate-300">{panel.narration}</p>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button className="btn-ghost min-h-[48px]" onClick={() => setActive((a) => Math.max(0, a - 1))} disabled={active === 0}>⏮ Rewind</button>
          <button className="btn-primary min-h-[48px]" onClick={() => setPlaying((p) => !p)}>{playing ? "⏸ Pause" : "▶ Play"}</button>
          <button className="btn-ghost min-h-[48px]" onClick={() => setActive((a) => Math.min(PANELS.length - 1, a + 1))} disabled={active === PANELS.length - 1}>Forward ⏭</button>
          <label className="ml-2 flex items-center gap-2 text-sm text-slate-300">
            Speed
            <select className="input min-h-[48px] w-auto" value={speed} onChange={(e) => setSpeed(Number(e.target.value))} aria-label="Playback speed">
              {[0.5, 0.75, 1, 1.25, 1.5, 2].map((s) => <option key={s} value={s}>{s}×</option>)}
            </select>
          </label>
          <button className="btn-ghost min-h-[48px]" onClick={() => setShowTranscript((t) => !t)}>{showTranscript ? "Hide transcript" : "Show transcript"}</button>
        </div>
        {playing && <p className="mt-2 text-xs text-slate-500">Playing (silent — no audio rendered yet) at {speed}×. Panels advance when you tap Forward; timed auto-advance arrives with real audio.</p>}

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {[
            ["Narrator volume", narrator, setNarrator],
            ["Music volume", music, setMusic],
            ["Effects volume", effects, setEffects],
          ].map(([label, value, set]) => (
            <label key={label as string} className="block rounded-xl bg-black/30 p-3">
              <span className="text-sm font-semibold text-slate-300">{label as string}: {value as number}%</span>
              <input type="range" min={0} max={100} value={value as number} onChange={(e) => (set as (n: number) => void)(Number(e.target.value))} className="mt-2 w-full" aria-label={label as string} />
            </label>
          ))}
        </div>

        {showTranscript && (
          <div className="mt-4 rounded-xl bg-black/30 p-4">
            <p className="text-sm font-semibold text-white">Full transcript</p>
            {PANELS.map((p) => (
              <p key={p.id} className="mt-2 text-sm text-slate-300"><b className="text-white">{p.title}:</b> {p.narration} <span className="text-slate-500">[{p.sfx}]</span></p>
            ))}
          </div>
        )}
      </section>

      <section className="galaxy-panel p-5">
        <h2 className="text-lg font-bold text-white">How Audio Comic Studio works</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">
          <li>Comic pages + panels, reading direction, panel layout, character/location/prop continuity.</li>
          <li>Dialogue, speech bubbles, captions, SFX — with narrator + character voices and music/ambient.</li>
          <li>Synchronized playback highlighting the active panel; play/pause/rewind/forward/speed; captions/transcript; page navigation.</li>
          <li>Separate narrator / music / effects volume controls (above).</li>
          <li>Digital + print-ready export — once the comic backend lands.</li>
        </ul>
        <Link href="/stories" className="btn-ghost mt-4 min-h-[48px]">Write the story first →</Link>
      </section>
    </div>
  );
}
