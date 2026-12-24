"use client";
/**
 * Echo Orbit — new Dec 23, 2026 (James: "look up a bunch of
 * different Audio Apps and put them all together into one big app").
 * Patterns researched from ElevenLabs / Descript / Adobe Podcast /
 * Audacity / CapCut / Krisp / Otter / Riverside / LANDR (patterns
 * only, original UI): voice studio (TTS/STT, voice design, own-
 * voice clone with consent), podcast studio (record, cleanup,
 * transcript, filler removal, chapters, show notes, clips),
 * sound-effects synth, and an audio editor (trim/fade/mix/master
 * presets, WAV export). Real in-browser WebAudio processing;
 * transcription/TTS via wired lanes with honest not-connected
 * states. One hub tying Music + Audiobook + Voice + Podcast + SFX.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { godPost } from "@/lib/god";
import { HONEST_LANES, STUDIO_COSTS, audioBufferToWav, downloadBlob, downloadText, saveAssetToProject, takeHandoff } from "@/lib/studioProjects";

type Tab = "voice" | "podcast" | "sfx" | "editor";

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function decodeFile(file: Blob): Promise<AudioBuffer> {
  const ctx = new AudioContext();
  try {
    return await ctx.decodeAudioData(await file.arrayBuffer());
  } finally {
    void ctx.close();
  }
}

/** Cleanup/master chain: high-pass rumble cut -> gentle compression
    -> loudness normalize. Real DSP in an OfflineAudioContext. */
async function processBuffer(input: AudioBuffer, opts: { cleanup: boolean; master: string; gainDb: number; trimStart: number; trimEnd: number; fadeIn: number; fadeOut: number }): Promise<AudioBuffer> {
  const sr = input.sampleRate;
  const startFrame = Math.floor(opts.trimStart * sr);
  const endFrame = opts.trimEnd > 0 ? Math.min(input.length, Math.floor(opts.trimEnd * sr)) : input.length;
  const frames = Math.max(1, endFrame - startFrame);
  const offline = new OfflineAudioContext(Math.min(2, input.numberOfChannels), frames, sr);
  const src = offline.createBufferSource();
  src.buffer = input;
  let node: AudioNode = src;
  if (opts.cleanup) {
    const hp = offline.createBiquadFilter();
    hp.type = "highpass"; hp.frequency.value = 80;
    node.connect(hp); node = hp;
    const presence = offline.createBiquadFilter();
    presence.type = "peaking"; presence.frequency.value = 3200; presence.gain.value = 2.5; presence.Q.value = 0.8;
    node.connect(presence); node = presence;
    const comp = offline.createDynamicsCompressor();
    comp.threshold.value = -24; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.24;
    node.connect(comp); node = comp;
  }
  if (opts.master !== "none") {
    const shelf = offline.createBiquadFilter();
    shelf.type = opts.master === "warm" ? "lowshelf" : "highshelf";
    shelf.frequency.value = opts.master === "warm" ? 220 : 6000;
    shelf.gain.value = opts.master === "loud" ? 2 : 3.5;
    node.connect(shelf); node = shelf;
    const limiter = offline.createDynamicsCompressor();
    limiter.threshold.value = opts.master === "loud" ? -6 : -12;
    limiter.ratio.value = 12; limiter.attack.value = 0.003; limiter.release.value = 0.18;
    node.connect(limiter); node = limiter;
  }
  const gain = offline.createGain();
  const peak = (() => {
    let p = 0.001;
    const data = input.getChannelData(0);
    for (let i = startFrame; i < endFrame; i += 16) p = Math.max(p, Math.abs(data[i] || 0));
    return p;
  })();
  const normalize = opts.cleanup || opts.master !== "none" ? Math.min(4, 0.89 / peak) : 1;
  gain.gain.value = normalize * Math.pow(10, opts.gainDb / 20);
  const dur = frames / sr;
  if (opts.fadeIn > 0) {
    gain.gain.setValueAtTime(0.0001, 0);
    gain.gain.exponentialRampToValueAtTime(gain.gain.value, Math.min(opts.fadeIn, dur));
  }
  if (opts.fadeOut > 0 && dur > opts.fadeOut) {
    gain.gain.setValueAtTime(gain.gain.value, dur - opts.fadeOut);
    gain.gain.exponentialRampToValueAtTime(0.0001, dur);
  }
  node.connect(gain);
  gain.connect(offline.destination);
  src.start(0, opts.trimStart, dur);
  return offline.startRendering();
}

const SFX_PRESETS = ["whoosh", "laser", "explosion", "chime", "coin", "portal", "thunder", "rain", "heartbeat", "level-up"] as const;

async function synthSfx(kind: string, seconds: number, pitch: number, intensity: number): Promise<AudioBuffer> {
  const sr = 44100;
  const offline = new OfflineAudioContext(1, Math.floor(sr * seconds), sr);
  const gain = offline.createGain();
  gain.gain.value = 0.7 * intensity;
  gain.connect(offline.destination);
  const noise = () => {
    const buf = offline.createBuffer(1, Math.floor(sr * seconds), sr);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = offline.createBufferSource();
    src.buffer = buf;
    return src;
  };
  const tone = (type: OscillatorType, f0: number, f1: number, at: number, dur: number, amp = 1) => {
    const osc = offline.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0 * pitch, at);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * pitch), at + dur);
    const g = offline.createGain();
    g.gain.setValueAtTime(amp, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g); g.connect(gain);
    osc.start(at); osc.stop(at + dur + 0.05);
  };
  if (kind === "whoosh" || kind === "rain" || kind === "thunder" || kind === "explosion") {
    const src = noise();
    const filter = offline.createBiquadFilter();
    filter.type = kind === "rain" ? "highpass" : "lowpass";
    const sweep = kind === "whoosh";
    filter.frequency.setValueAtTime(sweep ? 300 : kind === "rain" ? 1200 : 400, 0);
    if (sweep) {
      filter.frequency.exponentialRampToValueAtTime(3200 * pitch, seconds * 0.45);
      filter.frequency.exponentialRampToValueAtTime(240, seconds);
    }
    const g = offline.createGain();
    g.gain.setValueAtTime(kind === "rain" ? 0.25 : 0.9, 0);
    if (kind !== "rain") g.gain.exponentialRampToValueAtTime(0.0001, seconds);
    src.connect(filter); filter.connect(g); g.connect(gain);
    src.start();
    if (kind === "explosion" || kind === "thunder") tone("sine", 90, 32, 0, seconds, 0.9);
  } else if (kind === "laser") tone("sawtooth", 1400, 180, 0, seconds);
  else if (kind === "chime") [880, 1174.66, 1567.98].forEach((f, i) => tone("sine", f, f, i * 0.12, seconds - i * 0.12, 0.6));
  else if (kind === "coin") { tone("square", 988, 988, 0, 0.09, 0.5); tone("square", 1319, 1319, 0.09, Math.max(0.1, seconds - 0.09), 0.5); }
  else if (kind === "portal") { tone("sine", 160, 880, 0, seconds, 0.8); tone("triangle", 240, 1320, 0.05, seconds - 0.05, 0.5); }
  else if (kind === "heartbeat") { tone("sine", 64, 48, 0, 0.16, 1); tone("sine", 58, 44, 0.24, 0.14, 0.85); if (seconds > 1) { tone("sine", 64, 48, 0.85, 0.16, 1); tone("sine", 58, 44, 1.09, 0.14, 0.85); } }
  else if (kind === "level-up") [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone("triangle", f, f, i * (seconds / 5), seconds / 3, 0.7));
  return offline.startRendering();
}

export default function AudioSuiteClient({ initialTab = "voice" }: { initialTab?: Tab }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  // Voice
  const [ttsText, setTtsText] = useState("Welcome to Magic of AI Multiverse — your galaxy of creation.");
  const [ttsPitch, setTtsPitch] = useState(1);
  const [ttsRate, setTtsRate] = useState(1);
  const [ttsUrl, setTtsUrl] = useState("");
  const [transcript, setTranscript] = useState("");

  // Podcast / editor shared audio
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioName, setAudioName] = useState("");
  const [recordedUrl, setRecordedUrl] = useState("");
  const [recording, setRecording] = useState(false);
  const [cleanup, setCleanup] = useState(true);
  const [master, setMaster] = useState("warm");
  const [gainDb, setGainDb] = useState(0);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [fadeIn, setFadeIn] = useState(0.2);
  const [fadeOut, setFadeOut] = useState(0.4);
  const [processedUrl, setProcessedUrl] = useState("");
  const [chaptersText, setChaptersText] = useState("00:00 Intro\n01:30 Main topic\n05:00 Wrap-up");
  const [showNotes, setShowNotes] = useState("");
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordedBlobRef = useRef<Blob | null>(null);

  // SFX
  const [sfxKind, setSfxKind] = useState<string>("portal");
  const [sfxSeconds, setSfxSeconds] = useState(1.6);
  const [sfxPitch, setSfxPitch] = useState(1);
  const [sfxIntensity, setSfxIntensity] = useState(1);
  const [sfxUrl, setSfxUrl] = useState("");

  useEffect(() => {
    const h = takeHandoff();
    if (h && h.from !== "audio") {
      if (h.text) setTtsText(h.text.slice(0, 1200));
      else setTtsText(h.prompt.slice(0, 1200));
      setNotice(`Brought in from ${h.from}: “${h.title}” — ready for voice/podcast work.`);
    }
  }, []);

  async function studioTts() {
    setBusy("tts"); setError("");
    const r = await godPost<{ audio_b64?: string; audio_url?: string; provider?: string }>("v1/speech/speak", {
      speaker: "gody", text: ttsText.slice(0, 1500),
    }, true);
    setBusy("");
    if (r.live && r.data?.audio_b64) {
      const bytes = Uint8Array.from(atob(r.data.audio_b64), (c) => c.charCodeAt(0));
      setTtsUrl(URL.createObjectURL(new Blob([bytes], { type: "audio/mpeg" })));
      setNotice(`Studio voice generated via ${r.data.provider ?? "voice lane"}. Base ${STUDIO_COSTS.voice} credits; owner free.`);
      saveAssetToProject({ kind: "audio", title: ttsText.slice(0, 70), detail: "Studio voice clip", href: "/audio" });
    } else if (r.live && r.data?.audio_url) {
      setTtsUrl(r.data.audio_url);
      setNotice("Studio voice generated.");
    } else {
      setError("Studio voice lane not returning audio right now — browser voice below always works. Nothing charged.");
    }
  }

  function browserTts() {
    if (typeof speechSynthesis === "undefined") { setError("No browser voices here — try studio voice."); return; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(ttsText);
    u.pitch = ttsPitch; u.rate = ttsRate;
    speechSynthesis.speak(u);
    setNotice("Playing with your browser voice (pitch/rate = your voice design).");
  }

  async function startRecording() {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => { if (e.data.size) chunksRef.current.push(e.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        recordedBlobRef.current = blob;
        setRecordedUrl(URL.createObjectURL(blob));
        setAudioName("my-recording.webm");
        setNotice("Recorded. Now clean it up, transcribe it, or export it.");
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError("Microphone blocked — allow mic access, or upload an audio file instead.");
    }
  }
  function stopRecording() {
    recorderRef.current?.stop();
    setRecording(false);
  }

  function currentBlob(): Blob | null {
    return audioFile ?? recordedBlobRef.current;
  }

  async function transcribe() {
    const blob = currentBlob();
    if (!blob) { setError("Record or upload audio first."); return; }
    if (blob.size > 10 * 1024 * 1024) { setError("Transcription upload limit is 10 MB — trim/export a shorter clip in the Editor tab."); return; }
    setBusy("stt"); setError("");
    const audio_b64 = await blobToBase64(blob);
    const r = await godPost<{ text?: string; transcript?: string; detail?: string; stub?: boolean }>("voice/transcribe", {
      audio_b64, filename: audioName || "audio.webm",
    }, true);
    setBusy("");
    const text = r.data?.text ?? r.data?.transcript;
    if (r.live && text) {
      setTranscript(text);
      setNotice("Transcribed for real. Edit by text below — remove fillers, make chapters and show notes.");
    } else {
      setError(r.data?.detail || "Transcription lane not connected yet (speech-to-text keys pending) — nothing was faked or charged. Your recording still works for cleanup/export.");
    }
  }

  function removeFillers() {
    setTranscript((t) => t
      .replace(/\b(um+|uh+|erm+|like,|you know,)\b/gi, "")
      .replace(/\s{2,}/g, " ")
      .replace(/\s+([,.!?])/g, "$1")
      .trim());
    setNotice("Filler words removed from the transcript text. (Audio itself is unchanged — use trim in Editor for cuts.)");
  }

  async function makeShowNotes() {
    const source = transcript.trim() || ttsText;
    if (!source) { setError("Add a transcript first."); return; }
    setBusy("notes"); setError("");
    const r = await godPost<{ story: string }>("v1/studios/story", {
      prompt: `Turn this podcast transcript into: a catchy episode title, a 2-sentence description, 5 chapter headings with timestamps guessed in order, 5 key takeaways, and 3 social post captions. Transcript: ${source.slice(0, 2500)}`,
      genre: "comedy", length: "flash",
    }, true);
    setBusy("");
    if (r.live && r.data?.story) setShowNotes(r.data.story);
    else setError("Show-notes writer unavailable right now — chapters box below still exports.");
  }

  async function processAudio() {
    const blob = currentBlob();
    if (!blob) { setError("Record or upload audio first."); return; }
    setBusy("process"); setError("");
    try {
      const input = await decodeFile(blob);
      const out = await processBuffer(input, { cleanup, master, gainDb, trimStart, trimEnd, fadeIn, fadeOut });
      const wav = audioBufferToWav(out);
      setProcessedUrl(URL.createObjectURL(wav));
      setNotice(`Processed for real in your browser: ${cleanup ? "cleanup (rumble cut + presence + compression + loudness) " : ""}${master !== "none" ? `· ${master} master ` : ""}· ${out.duration.toFixed(1)}s WAV ready.`);
      saveAssetToProject({ kind: "audio", title: audioName || "Podcast episode", detail: `Cleaned/mastered ${out.duration.toFixed(0)}s WAV`, href: "/audio" });
    } catch {
      setError("Could not decode that audio in this browser — try MP3/WAV/WebM from a recent recording.");
    }
    setBusy("");
  }

  async function makeSfx() {
    setBusy("sfx"); setError("");
    try {
      const buffer = await synthSfx(sfxKind, sfxSeconds, sfxPitch, sfxIntensity);
      const wav = audioBufferToWav(buffer);
      setSfxUrl(URL.createObjectURL(wav));
      setNotice(`${sfxKind} sound effect synthesized in-browser (${sfxSeconds}s). Play, download, drop it into Video/Podcast.`);
    } catch {
      setError("SFX synth failed in this browser.");
    }
    setBusy("");
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: "voice", label: "🎙️ Voice" },
    { id: "podcast", label: "🎧 Podcast" },
    { id: "sfx", label: "💥 Sound FX" },
    { id: "editor", label: "✂️ Editor" },
  ];

  return (
    <div className="space-y-6">
      <nav className="flex flex-wrap gap-2" aria-label="Echo Orbit sections">
        {tabs.map((t) => (
          <button key={t.id} type="button" aria-pressed={tab === t.id}
            className={tab === t.id ? "btn-primary min-h-[44px]" : "btn-ghost min-h-[44px]"}
            onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
        <Link className="btn-ghost min-h-[44px]" href="/music">🎵 Music</Link>
        <Link className="btn-ghost min-h-[44px]" href="/audiobooks">📚 Audiobooks</Link>
        <Link className="btn-ghost min-h-[44px]" href="/tools?q=audio">250,153 app/tool planets: audio →</Link>
      </nav>
      <p className="text-xs text-slate-400">{HONEST_LANES.audio}</p>
      {error && <p className="text-sm text-red-300" role="alert">{error}</p>}
      {notice && <p className="text-sm text-emerald-300">{notice}</p>}

      {tab === "voice" && (
        <section className="galaxy-panel p-5">
          <h2 className="font-bold text-white">🎙️ Starvoice Studio</h2>
          <textarea className="input mt-3 w-full" rows={4} value={ttsText} maxLength={1500} aria-label="Text to speak"
            onChange={(e) => setTtsText(e.target.value)} placeholder="Type what the voice should say…" />
          <div className="mt-3 grid gap-2 text-xs text-slate-400 sm:grid-cols-2">
            <label>Voice design — pitch {ttsPitch.toFixed(2)}
              <input type="range" min={0.5} max={1.8} step={0.05} value={ttsPitch} aria-label="Voice pitch"
                onChange={(e) => setTtsPitch(Number(e.target.value))} className="w-full" />
            </label>
            <label>Voice design — pace {ttsRate.toFixed(2)}×
              <input type="range" min={0.6} max={1.5} step={0.05} value={ttsRate} aria-label="Voice pace"
                onChange={(e) => setTtsRate(Number(e.target.value))} className="w-full" />
            </label>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn-primary min-h-[44px]" disabled={busy !== ""} onClick={() => void studioTts()}>
              {busy === "tts" ? "Generating voice…" : `✨ Studio voice (${STUDIO_COSTS.voice} cr base)`}
            </button>
            <button type="button" className="btn-ghost min-h-[44px]" onClick={browserTts}>▶ Browser voice (always works)</button>
            <button type="button" className="btn-ghost min-h-[44px]" onClick={() => setTab("podcast")}>🎧 Record / transcribe →</button>
          </div>
          {ttsUrl && (
            <div className="mt-3">
              {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
              <audio controls className="w-full" src={ttsUrl} />
              <a className="btn-ghost btn-sm mt-2 inline-block min-h-[44px]" href={ttsUrl} download="magic-voice.mp3">⬇ Download voice clip</a>
            </div>
          )}
          <div className="mt-4 rounded-2xl border border-violet-500/20 bg-black/30 p-4 text-sm text-slate-300">
            <p className="font-semibold text-white">🧬 Clone your own voice</p>
            <p className="mt-1 text-xs text-slate-400">
              Only your own voice, with recorded consent — impersonation is blocked. Cloning runs when a cloning lane is
              connected (some cloning providers' free plans cannot clone; labelled honestly, never faked). Record a clean 10s+ sample in
              the Podcast tab, then manage consent/clones in Voice settings.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className="btn-ghost btn-sm min-h-[44px]" onClick={() => setTab("podcast")}>Record my sample</button>
              <Link className="btn-ghost btn-sm min-h-[44px]" href="/tools?q=voice+clone">Free voice tools in directory →</Link>
            </div>
          </div>
        </section>
      )}

      {(tab === "podcast" || tab === "editor") && (
        <section className="galaxy-panel p-5">
          <h2 className="font-bold text-white">{tab === "podcast" ? "🎧 Podcast Studio" : "✂️ Audio Editor"}</h2>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {!recording ? (
              <button type="button" className="btn-primary min-h-[44px]" onClick={() => void startRecording()}>⏺ Record</button>
            ) : (
              <button type="button" className="btn-primary min-h-[44px]" onClick={stopRecording}>⏹ Stop recording</button>
            )}
            <label className="btn-ghost min-h-[44px] cursor-pointer">
              📁 Upload audio
              <input type="file" accept="audio/*" className="hidden" aria-label="Upload audio"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  setAudioFile(f);
                  setAudioName(f?.name ?? "");
                  if (f) setRecordedUrl(URL.createObjectURL(f));
                }} />
            </label>
            {audioName && <span className="text-xs text-slate-300">{audioName}</span>}
          </div>
          {recordedUrl && (
            // eslint-disable-next-line jsx-a11y/media-has-caption
            <audio controls className="mt-3 w-full" src={recordedUrl} />
          )}

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="flex items-center gap-2 text-sm text-slate-200">
              <input type="checkbox" checked={cleanup} onChange={(e) => setCleanup(e.target.checked)} className="h-5 w-5" />
              ✨ Cleanup: rumble cut + presence + compression + loudness
            </label>
            <select className="input" value={master} onChange={(e) => setMaster(e.target.value)} aria-label="Master preset">
              <option value="none">Master: none</option>
              <option value="warm">Master: warm (podcast voice)</option>
              <option value="bright">Master: bright (music/social)</option>
              <option value="loud">Master: loud (limiter, streaming)</option>
            </select>
            <label className="text-xs text-slate-400">Gain {gainDb}dB
              <input type="range" min={-12} max={12} step={1} value={gainDb} aria-label="Gain dB"
                onChange={(e) => setGainDb(Number(e.target.value))} className="w-full" />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs text-slate-400">Trim start (s)
                <input type="number" min={0} step={0.5} value={trimStart} aria-label="Trim start seconds"
                  onChange={(e) => setTrimStart(Math.max(0, Number(e.target.value)))} className="input mt-1 w-full" />
              </label>
              <label className="text-xs text-slate-400">Trim end (s, 0 = full)
                <input type="number" min={0} step={0.5} value={trimEnd} aria-label="Trim end seconds"
                  onChange={(e) => setTrimEnd(Math.max(0, Number(e.target.value)))} className="input mt-1 w-full" />
              </label>
              <label className="text-xs text-slate-400">Fade in (s)
                <input type="number" min={0} max={5} step={0.1} value={fadeIn} aria-label="Fade in seconds"
                  onChange={(e) => setFadeIn(Math.max(0, Number(e.target.value)))} className="input mt-1 w-full" />
              </label>
              <label className="text-xs text-slate-400">Fade out (s)
                <input type="number" min={0} max={5} step={0.1} value={fadeOut} aria-label="Fade out seconds"
                  onChange={(e) => setFadeOut(Math.max(0, Number(e.target.value)))} className="input mt-1 w-full" />
              </label>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn-primary min-h-[44px]" disabled={busy !== ""} onClick={() => void processAudio()}>
              {busy === "process" ? "Processing…" : "✨ Clean + master + export WAV"}
            </button>
            {tab === "podcast" && (
              <button type="button" className="btn-ghost min-h-[44px]" disabled={busy !== ""} onClick={() => void transcribe()}>
                {busy === "stt" ? "Transcribing…" : "📝 Transcribe"}
              </button>
            )}
            <Link className="btn-ghost min-h-[44px]" href="/tools?q=stem">Stem / vocal tools in directory →</Link>
          </div>
          {processedUrl && (
            <div className="mt-3">
              {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
              <audio controls className="w-full" src={processedUrl} />
              <div className="mt-2 flex flex-wrap gap-2">
                <a className="btn-ghost btn-sm min-h-[44px]" href={processedUrl} download="magic-of-ai-audio.wav">⬇ Download processed WAV</a>
                <Link className="btn-ghost btn-sm min-h-[44px]" href="/creator-commission">💸 Publish / monetize 90/10</Link>
              </div>
            </div>
          )}

          {tab === "podcast" && (
            <div className="mt-5 space-y-3">
              <label className="block text-sm font-semibold text-white">Transcript — edit by text
                <textarea className="input mt-1 w-full" rows={6} value={transcript} aria-label="Transcript"
                  onChange={(e) => setTranscript(e.target.value)}
                  placeholder="Transcript appears here after Transcribe — or paste/type your script. Delete sentences here for your edit notes, remove fillers in one tap." />
              </label>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-ghost btn-sm min-h-[44px]" onClick={removeFillers}>🧹 Remove um/uh fillers</button>
                <button type="button" className="btn-ghost btn-sm min-h-[44px]" disabled={busy !== ""} onClick={() => void makeShowNotes()}>
                  {busy === "notes" ? "Writing…" : "🗒️ AI title + chapters + show notes + captions"}
                </button>
                <button type="button" className="btn-ghost btn-sm min-h-[44px]"
                  onClick={() => downloadText(`${transcript}\n\nChapters:\n${chaptersText}\n\n${showNotes}`, "podcast-transcript.txt")}>
                  ⬇ Export transcript + chapters
                </button>
              </div>
              <label className="block text-sm font-semibold text-white">Chapters
                <textarea className="input mt-1 w-full" rows={3} value={chaptersText} aria-label="Podcast chapters"
                  onChange={(e) => setChaptersText(e.target.value)} />
              </label>
              {showNotes && <pre className="whitespace-pre-wrap rounded-2xl bg-black/40 p-4 text-sm text-slate-200">{showNotes}</pre>}
              <p className="text-xs text-slate-500">
                Dubbing/translation: transcribe here, translate in <Link className="underline" href="/tools?q=translate">directory tools</Link>,
                then re-voice in the Voice tab. Remote-guest recording: launch a free official studio from the directory, bring the file back here for cleanup.
              </p>
            </div>
          )}
        </section>
      )}

      {tab === "sfx" && (
        <section className="galaxy-panel p-5">
          <h2 className="font-bold text-white">💥 Sound Effects Maker</h2>
          <p className="mt-1 text-xs text-slate-400">Synthesized in your browser — yours to use in videos, podcasts, games and audiobooks. No samples, no licensing trap.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {SFX_PRESETS.map((k) => (
              <button key={k} type="button" aria-pressed={sfxKind === k}
                className={sfxKind === k ? "btn-primary btn-sm min-h-[44px]" : "btn-ghost btn-sm min-h-[44px]"}
                onClick={() => setSfxKind(k)}>{k}</button>
            ))}
          </div>
          <div className="mt-3 grid gap-2 text-xs text-slate-400 sm:grid-cols-3">
            <label>Length {sfxSeconds}s
              <input type="range" min={0.3} max={6} step={0.1} value={sfxSeconds} aria-label="SFX length"
                onChange={(e) => setSfxSeconds(Number(e.target.value))} className="w-full" />
            </label>
            <label>Pitch {sfxPitch.toFixed(2)}×
              <input type="range" min={0.5} max={2} step={0.05} value={sfxPitch} aria-label="SFX pitch"
                onChange={(e) => setSfxPitch(Number(e.target.value))} className="w-full" />
            </label>
            <label>Intensity {sfxIntensity.toFixed(2)}
              <input type="range" min={0.3} max={1.4} step={0.05} value={sfxIntensity} aria-label="SFX intensity"
                onChange={(e) => setSfxIntensity(Number(e.target.value))} className="w-full" />
            </label>
          </div>
          <button type="button" className="btn-primary mt-3 min-h-[44px]" disabled={busy !== ""} onClick={() => void makeSfx()}>
            {busy === "sfx" ? "Synthesizing…" : `💥 Generate ${sfxKind}`}
          </button>
          {sfxUrl && (
            <div className="mt-3">
              {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
              <audio controls autoPlay className="w-full" src={sfxUrl} />
              <div className="mt-2 flex flex-wrap gap-2">
                <a className="btn-ghost btn-sm min-h-[44px]" href={sfxUrl} download={`magic-sfx-${sfxKind}.wav`}>⬇ Download WAV</a>
                <Link className="btn-ghost btn-sm min-h-[44px]" href="/videos">🎬 Use in Starframe Cinema</Link>
                <button type="button" className="btn-ghost btn-sm min-h-[44px]"
                  onClick={() => { void fetch(sfxUrl).then((r) => r.blob()).then((b) => downloadBlob(b, `magic-sfx-${sfxKind}.wav`)); }}>
                  ⬇ Save again
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
