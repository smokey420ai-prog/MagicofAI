"use client";

/*
 * Creator tools — calculators, converters and reference data, all
 * pure local math. Each explicit calculator run costs 1 credit (owner free);
 * reference/story-beats browsing is free.
 * Each tool calls the matching /tools endpoint; results are computed
 * server-side from the same pure functions.
 */

import { useEffect, useState } from "react";
import {
  toolAudioSize,
  toolColorHarmony,
  toolConvert,
  toolMusicChord,
  toolMusicScale,
  toolPrintSize,
  toolReference,
  toolStoryBeats,
  toolTimecode,
  toolVideoBitrate,
} from "@/lib/nonai";
import LinkedInToolsClient from "@/components/LinkedInToolsClient";
import FreeToolsClient from "@/components/FreeToolsClient";
import FreeDirectoryClient from "@/components/FreeDirectoryClient";
import LaunchKitClient from "@/components/LaunchKitClient";

function Section({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className="galaxy-panel p-5">
      <h2 className="font-bold text-white">{title}</h2>
      {sub && <p className="mt-0.5 text-xs text-slate-400">{sub}</p>}
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

export default function ToolsPage() {
  const [video, setVideo] = useState<{ bitrate_mbps: number; estimated_size_mb: number; estimated_size_gb: number } | null>(null);
  const [videoRes, setVideoRes] = useState("1080p");
  const [videoFps, setVideoFps] = useState(30);
  const [videoDur, setVideoDur] = useState(60);
  const [videoMotion, setVideoMotion] = useState("medium");

  const [print, setPrint] = useState<{ width_in: number; height_in: number; width_cm: number; height_cm: number; aspect_ratio: string } | null>(null);
  const [printW, setPrintW] = useState(3000);
  const [printH, setPrintH] = useState(2000);
  const [printDpi, setPrintDpi] = useState(300);

  const [audio, setAudio] = useState<{ size_mb: number; bitrate_kbps: number } | null>(null);
  const [audioDur, setAudioDur] = useState(180);

  const [converted, setConverted] = useState<number | null>(null);
  const [convValue, setConvValue] = useState(5);
  const [convFrom, setConvFrom] = useState("mi");
  const [convTo, setConvTo] = useState("km");
  const [convKind, setConvKind] = useState("length");

  const [timecode, setTimecode] = useState<string | null>(null);
  const [tcSeconds, setTcSeconds] = useState(65.5);

  const [harmony, setHarmony] = useState<{ complementary: string[]; analogous: string[]; triadic: string[]; split_complementary: string[]; monochromatic: string[]; rules: string[] } | null>(null);
  const [hex, setHex] = useState("#7c3aed");

  const [beats, setBeats] = useState<{ beat: string; note: string }[]>([]);
  const [structure, setStructure] = useState("three_act");

  const [scale, setScale] = useState<string[]>([]);
  const [scaleRoot, setScaleRoot] = useState("C");
  const [scaleName, setScaleName] = useState("major");
  const [chordNotes, setChordNotes] = useState<string[]>([]);
  const [chordRoot, setChordRoot] = useState("C");
  const [chordName, setChordName] = useState("major");

  const [reference, setReference] = useState<{ video_formats: { name: string; width: number; height: number; use: string; note: string }[]; frame_rates: { fps: number; use: string }[] } | null>(null);

  useEffect(() => {
    toolReference().then((r) => {
      if (r.live && r.data) setReference(r.data);
    });
    toolStoryBeats(structure).then((r) => {
      if (r.live && r.data) setBeats(r.data.beats);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function calcVideo() {
    const r = await toolVideoBitrate(videoRes, videoFps, videoDur, videoMotion);
    if (r.live && r.data) setVideo(r.data);
  }

  async function calcPrint() {
    const r = await toolPrintSize(printW, printH, printDpi);
    if (r.live && r.data) setPrint(r.data);
  }

  async function calcAudio() {
    const r = await toolAudioSize(audioDur);
    if (r.live && r.data) setAudio(r.data);
  }

  async function calcConvert() {
    const r = await toolConvert(convValue, convFrom, convTo, convKind);
    if (r.live && r.data) setConverted(r.data.result);
  }

  async function calcTimecode() {
    const r = await toolTimecode(tcSeconds, undefined, 30);
    if (r.live && r.data) setTimecode(r.data.timecode);
  }

  async function calcHarmony() {
    const r = await toolColorHarmony(hex);
    if (r.live && r.data) setHarmony(r.data);
  }

  async function calcScale() {
    const r = await toolMusicScale(scaleRoot, scaleName);
    if (r.live && r.data) setScale(r.data.notes);
  }

  async function calcChord() {
    const r = await toolMusicChord(chordRoot, chordName);
    if (r.live && r.data) setChordNotes(r.data.notes);
  }

  async function loadBeats(s: string) {
    setStructure(s);
    const r = await toolStoryBeats(s);
    if (r.live && r.data) setBeats(r.data.beats);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <FreeDirectoryClient />
      <FreeToolsClient />
      <LaunchKitClient />
      <LinkedInToolsClient />
      <div>
        <h1 className="page-title">Creator tools</h1>
        <p className="page-sub">Calculators, converters and reference data — each calculator run costs 1 credit (owner free; failed runs not charged). Reference and story-beats browsing is free.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Video bitrate & storage estimator" sub="H.264 delivery estimate — actual encoders vary.">
          <div className="flex flex-wrap gap-2">
            <select className="input" value={videoRes} onChange={(e) => setVideoRes(e.target.value)} aria-label="Resolution">
              {["480p", "720p", "1080p", "1440p", "4k", "8k"].map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <select className="input" value={videoFps} onChange={(e) => setVideoFps(Number(e.target.value))} aria-label="Frame rate">
              {[24, 25, 30, 60, 120].map((f) => <option key={f} value={f}>{f} fps</option>)}
            </select>
            <select className="input" value={videoMotion} onChange={(e) => setVideoMotion(e.target.value)} aria-label="Motion">
              {["low", "medium", "high"].map((m) => <option key={m} value={m}>{m} motion</option>)}
            </select>
            <input className="input w-24" type="number" min={1} value={videoDur} onChange={(e) => setVideoDur(Number(e.target.value))} aria-label="Duration in seconds" />
            <span className="self-center text-sm text-slate-400">sec</span>
            <button className="btn-primary btn-sm" onClick={calcVideo}>Estimate · 1 credit</button>
          </div>
          {video && <p className="text-sm text-slate-200">~{video.bitrate_mbps} Mbps · about {video.estimated_size_mb} MB ({video.estimated_size_gb} GB)</p>}
        </Section>

        <Section title="Image print-size calculator" sub="Pixels at a DPI → real-world inches and cm.">
          <div className="flex flex-wrap gap-2">
            <input className="input w-24" type="number" min={1} value={printW} onChange={(e) => setPrintW(Number(e.target.value))} aria-label="Width in pixels" />
            <span className="self-center text-sm text-slate-400">×</span>
            <input className="input w-24" type="number" min={1} value={printH} onChange={(e) => setPrintH(Number(e.target.value))} aria-label="Height in pixels" />
            <span className="self-center text-sm text-slate-400">px @</span>
            <input className="input w-20" type="number" min={1} value={printDpi} onChange={(e) => setPrintDpi(Number(e.target.value))} aria-label="DPI" />
            <span className="self-center text-sm text-slate-400">dpi</span>
            <button className="btn-primary btn-sm" onClick={calcPrint}>Calculate · 1 credit</button>
          </div>
          {print && <p className="text-sm text-slate-200">{print.width_in}″ × {print.height_in}″ ({print.width_cm} × {print.height_cm} cm) · {print.aspect_ratio}</p>}
        </Section>

        <Section title="Audio file-size estimator" sub="Uncompressed PCM/WAV — MP3/AAC is roughly 10–20× smaller.">
          <div className="flex flex-wrap gap-2">
            <input className="input w-24" type="number" min={1} value={audioDur} onChange={(e) => setAudioDur(Number(e.target.value))} aria-label="Duration in seconds" />
            <span className="self-center text-sm text-slate-400">sec · 44.1 kHz · 16-bit · stereo</span>
            <button className="btn-primary btn-sm" onClick={calcAudio}>Estimate · 1 credit</button>
          </div>
          {audio && <p className="text-sm text-slate-200">~{audio.size_mb} MB · {audio.bitrate_kbps} kbps uncompressed</p>}
        </Section>

        <Section title="Unit converter" sub="Length, weight and time.">
          <div className="flex flex-wrap gap-2">
            <select className="input" value={convKind} onChange={(e) => { setConvKind(e.target.value); setConvFrom(e.target.value === "length" ? "mi" : e.target.value === "weight" ? "lb" : "min"); setConvTo(e.target.value === "length" ? "km" : e.target.value === "weight" ? "kg" : "s"); }} aria-label="Kind">
              {["length", "weight", "time"].map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
            <input className="input w-24" type="number" value={convValue} onChange={(e) => setConvValue(Number(e.target.value))} aria-label="Value" />
            <input className="input w-20" value={convFrom} onChange={(e) => setConvFrom(e.target.value)} aria-label="From unit" />
            <span className="self-center text-sm text-slate-400">→</span>
            <input className="input w-20" value={convTo} onChange={(e) => setConvTo(e.target.value)} aria-label="To unit" />
            <button className="btn-primary btn-sm" onClick={calcConvert}>Convert · 1 credit</button>
          </div>
          {converted !== null && <p className="text-sm text-slate-200">{convValue} {convFrom} = {converted} {convTo}</p>}
          <p className="text-xs text-slate-500">Length: mm, cm, m, km, in, ft, yd, mi · Weight: g, kg, oz, lb · Time: ms, s, min, h, d</p>
        </Section>

        <Section title="Timecode converter" sub="Seconds ↔ HH:MM:SS:FF at 30 fps.">
          <div className="flex flex-wrap gap-2">
            <input className="input w-28" type="number" step="0.1" min={0} value={tcSeconds} onChange={(e) => setTcSeconds(Number(e.target.value))} aria-label="Seconds" />
            <span className="self-center text-sm text-slate-400">seconds</span>
            <button className="btn-primary btn-sm" onClick={calcTimecode}>To timecode · 1 credit</button>
          </div>
          {timecode && <p className="text-sm text-slate-200">{tcSeconds}s = <span className="font-mono">{timecode}</span></p>}
        </Section>

        <Section title="Color harmony" sub="Palettes from one base color — pick a harmony, use one hue as the accent.">
          <div className="flex flex-wrap items-center gap-2">
            <input className="input w-28" value={hex} onChange={(e) => setHex(e.target.value)} aria-label="Base hex color" />
            <span className="h-8 w-8 rounded-full border border-white/20" style={{ background: hex }} aria-hidden="true" />
            <button className="btn-primary btn-sm" onClick={calcHarmony}>Build palettes · 1 credit</button>
          </div>
          {harmony && (
            <div className="space-y-2 text-sm">
              {(["complementary", "analogous", "triadic", "split_complementary", "monochromatic"] as const).map((k) => (
                <div key={k} className="flex items-center gap-2">
                  <span className="w-36 shrink-0 text-xs text-slate-400">{k.replace("_", " ")}</span>
                  <span className="flex gap-1">
                    {harmony[k].map((c) => (
                      <span key={c} className="h-6 w-6 rounded border border-white/20" style={{ background: c }} title={c} />
                    ))}
                  </span>
                </div>
              ))}
              <p className="text-xs text-slate-500">{harmony.rules[0]}</p>
            </div>
          )}
        </Section>

        <Section title="Story structure beats" sub="Classic beat sheets, in your own words — structure, not copied text.">
          <div className="flex gap-2">
            <button className={`badge ${structure === "three_act" ? "badge-violet" : ""}`} onClick={() => loadBeats("three_act")}>Three-act</button>
            <button className={`badge ${structure === "heros_journey" ? "badge-violet" : ""}`} onClick={() => loadBeats("heros_journey")}>Hero&apos;s journey</button>
          </div>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-slate-300">
            {beats.map((b) => (
              <li key={b.beat}><span className="font-semibold text-white">{b.beat}</span> — {b.note}</li>
            ))}
          </ol>
        </Section>

        <Section title="Music theory basics" sub="Scales and chords in equal temperament.">
          <div className="flex flex-wrap gap-2">
            <select className="input" value={scaleRoot} onChange={(e) => setScaleRoot(e.target.value)} aria-label="Scale root">
              {["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <select className="input" value={scaleName} onChange={(e) => setScaleName(e.target.value)} aria-label="Scale">
              {["major", "natural_minor", "major_pentatonic", "minor_pentatonic", "blues", "dorian"].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <button className="btn-primary btn-sm" onClick={calcScale}>Show scale · 1 credit</button>
          </div>
          {scale.length > 0 && <p className="text-sm text-slate-200">{scaleRoot} {scaleName}: {scale.join(" – ")}</p>}
          <div className="flex flex-wrap gap-2">
            <select className="input" value={chordRoot} onChange={(e) => setChordRoot(e.target.value)} aria-label="Chord root">
              {["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <select className="input" value={chordName} onChange={(e) => setChordName(e.target.value)} aria-label="Chord">
              {["major", "minor", "diminished", "augmented", "major7", "minor7", "dominant7", "sus4"].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <button className="btn-primary btn-sm" onClick={calcChord}>Show chord · 1 credit</button>
          </div>
          {chordNotes.length > 0 && <p className="text-sm text-slate-200">{chordRoot} {chordName}: {chordNotes.join(" – ")}</p>}
          <p className="text-xs text-slate-500">Circle of fifths: C – G – D – A – E – B – F# – C# – Ab – Eb – Bb – F</p>
        </Section>
      </div>

      {reference && (
        <Section title="Video format specs" sub="Common delivery formats and frame rates.">
          <ul className="space-y-2 text-sm">
            {reference.video_formats.map((f) => (
              <li key={f.name} className="flex flex-wrap justify-between gap-2">
                <span className="text-slate-200"><span className="font-semibold text-white">{f.name}</span> — {f.width}×{f.height}</span>
                <span className="text-slate-400">{f.use}. {f.note}</span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-500">
            Frame rates: {reference.frame_rates.map((f) => `${f.fps} fps — ${f.use}`).join(" · ")}
          </p>
        </Section>
      )}
    </div>
  );
}
