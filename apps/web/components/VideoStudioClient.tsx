"use client";
/**
 * Starframe Cinema — upgraded Dec 23, 2026 (James: "make the video part
 * like Sora 2", upgrade in place). Patterns researched from Sora 2 /
 * Runway / Pika / Luma / Kling / Hailuo / Veo / CapCut (patterns
 * only, original UI): text-to-video + image-to-video storyboard,
 * multi-shot scene timeline, character-consistency sheet, camera
 * moves, aspect/duration, captions, voiceover + music track,
 * extend/remix scenes, templates, export/share/publish.
 * Honest free lane: real storyboard frames (free image chain) +
 * a real animated video rendered in-browser (camera moves over
 * frames, burned captions, attached music, WebM export). Photoreal
 * GPU motion is NOT faked — labelled, with directory launchers.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { godPost } from "@/lib/god";
import { HONEST_LANES, STUDIO_COSTS, downloadBlob, saveAssetToProject, setHandoff, takeHandoff } from "@/lib/studioProjects";

const CAMERAS = ["slow push-in", "pull-back reveal", "pan left", "pan right", "orbit", "handheld energy", "static cinematic"];
const STYLES = ["cinematic-realistic", "stylized-cartoon", "2d-anime", "2d-comic", "2d-painterly"];
const TEMPLATES = [
  { label: "🎬 Movie trailer", scenes: ["Opening shot: a lone hero silhouetted against a violet nebula city", "Close-up: the hero opens glowing eyes, stars reflect", "Wide shot: starship rises over the city at dawn", "Title card moment: galaxy swirls into a glowing emblem"] },
  { label: "📱 Product ad", scenes: ["Hero product shot on a nebula backdrop, rim light", "Hands using the product, sparkles of light", "Happy customer smiling in a galaxy café", "Logo reveal with tagline space"] },
  { label: "🎵 Music video", scenes: ["Singer silhouette under purple stage lights and stars", "Crowd with glowing hands, confetti like stardust", "Close-up emotional chorus moment, lens flare", "Final wide shot, fireworks over galaxy skyline"] },
  { label: "📺 Episode scene", scenes: ["Establishing shot: cozy starship bridge, crew at work", "Two characters talk beside a huge viewport of nebula", "Alarm lights, crew rushes to stations", "Cliffhanger: a mysterious planet fills the viewport"] },
];

interface Scene { id: string; prompt: string; caption: string; camera: string; seconds: number; imageId?: string; busy?: boolean }

let seq = 0;
const newScene = (prompt = ""): Scene => ({ id: `s${++seq}-${Date.now()}`, prompt, caption: "", camera: CAMERAS[0], seconds: 3 });

export default function VideoStudioClient() {
  const [idea, setIdea] = useState("Your AI assistant avatar opens a portal over a nebula city at dawn");
  const [character, setCharacter] = useState("Your AI assistant avatar: realistic cinematic adult wizard, silver beard, violet robe, glowing orb staff — same face, outfit and staff in every scene");
  const [style, setStyle] = useState(STYLES[0]);
  const [aspect, setAspect] = useState<"16:9" | "9:16" | "1:1">("16:9");
  const [scenes, setScenes] = useState<Scene[]>(() => TEMPLATES[0].scenes.map((s) => newScene(s)));
  const [voiceover, setVoiceover] = useState("");
  const [musicName, setMusicName] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [renderPct, setRenderPct] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const musicFileRef = useRef<File | null>(null);

  useEffect(() => {
    const h = takeHandoff();
    if (h && h.from !== "video") {
      setIdea(h.prompt.slice(0, 500));
      setScenes([newScene(h.prompt), newScene("Close-up emotional moment, cinematic light"), newScene("Wide finale shot, galaxy sky")]);
      if (h.lyrics) setVoiceover(h.lyrics.replace(/\[[^\]]+\]/g, "").trim().slice(0, 600));
      setNotice(`Brought in from ${h.from}: “${h.title}” — storyboard ready to generate.`);
    }
  }, []);

  const totalSeconds = scenes.reduce((a, s) => a + s.seconds, 0);

  function patch(id: string, p: Partial<Scene>) {
    setScenes((xs) => xs.map((s) => (s.id === id ? { ...s, ...p } : s)));
  }
  function move(id: string, dir: -1 | 1) {
    setScenes((xs) => {
      const i = xs.findIndex((s) => s.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= xs.length) return xs;
      const next = [...xs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }

  async function generateFrame(scene: Scene): Promise<boolean> {
    patch(scene.id, { busy: true });
    const prompt = `${scene.prompt}. Character consistency: ${character}. Camera: ${scene.camera}. Same world, lighting and cast across all scenes.`;
    const r = await godPost<{ creation_id: string }>("v1/studios/image", {
      prompt: prompt.slice(0, 500), style, aspect, kind: "storyboard",
      negative_prompt: "blurry, watermark, deformed hands, extra fingers",
    }, true);
    patch(scene.id, { busy: false, imageId: r.live && r.data ? r.data.creation_id : scene.imageId });
    return Boolean(r.live && r.data);
  }

  async function generateAllFrames() {
    setBusy("frames"); setError("");
    let ok = 0;
    for (const scene of scenes) {
      if (await generateFrame(scene)) ok++;
    }
    setBusy("");
    if (!ok) setError("Storyboard frames failed — free image chain busy or tier/credits. Nothing charged for failed frames. Try again in a moment.");
    else {
      setNotice(`${ok}/${scenes.length} storyboard frames generated and saved to Universe. Now render the animated video below.`);
      saveAssetToProject({ kind: "video", title: idea.slice(0, 80), detail: `${scenes.length} scenes · ${aspect} · ${totalSeconds}s`, href: "/videos" });
    }
  }

  async function loadImage(src: string): Promise<HTMLImageElement | null> {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  /** Real in-browser render: camera moves over storyboard frames,
      burned captions, optional attached music, WebM export. */
  async function renderVideo() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (typeof MediaRecorder === "undefined" || !canvas.captureStream) {
      setError("This browser cannot record canvas video — try Chrome/Edge, or download the storyboard frames.");
      return;
    }
    setBusy("render"); setError(""); setVideoUrl(""); setRenderPct(0);
    const dims = aspect === "16:9" ? [960, 540] : aspect === "9:16" ? [540, 960] : [720, 720];
    canvas.width = dims[0]; canvas.height = dims[1];
    const g = canvas.getContext("2d");
    if (!g) { setBusy(""); return; }

    const images: (HTMLImageElement | null)[] = [];
    for (const s of scenes) {
      images.push(s.imageId ? await loadImage(`/api/backend/v1/makers/creations/${s.imageId}/image`) : null);
    }

    const stream = canvas.captureStream(30);
    let audioCtx: AudioContext | null = null;
    if (musicFileRef.current) {
      try {
        audioCtx = new AudioContext();
        const buf = await audioCtx.decodeAudioData(await musicFileRef.current.arrayBuffer());
        const src = audioCtx.createBufferSource();
        src.buffer = buf;
        const dest = audioCtx.createMediaStreamDestination();
        src.connect(dest);
        dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
        src.start();
      } catch { /* render silent rather than fail */ }
    }

    const mime = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]
      .find((m) => MediaRecorder.isTypeSupported(m)) || "";
    const recorder = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 5_000_000 } : undefined);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
    });
    recorder.start(250);

    const stars = Array.from({ length: 140 }, () => [Math.random(), Math.random(), Math.random() * 1.8 + 0.4]);
    const start = performance.now();
    const totalMs = totalSeconds * 1000;
    await new Promise<void>((resolve) => {
      const frame = (now: number) => {
        const elapsed = now - start;
        setRenderPct(Math.min(100, Math.round((elapsed / totalMs) * 100)));
        let acc = 0;
        let idx = scenes.length - 1;
        let local = 1;
        for (let i = 0; i < scenes.length; i++) {
          const dur = scenes[i].seconds * 1000;
          if (elapsed < acc + dur) { idx = i; local = (elapsed - acc) / dur; break; }
          acc += dur;
        }
        const scene = scenes[idx];
        const img = images[idx];
        const W = canvas.width, H = canvas.height;
        const grad = g.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, "#120826"); grad.addColorStop(0.55, "#2a1052"); grad.addColorStop(1, "#0b1e3a");
        g.fillStyle = grad; g.fillRect(0, 0, W, H);
        if (img) {
          const cam = scene.camera;
          const zoom = cam.includes("push") ? 1 + local * 0.22 : cam.includes("pull") ? 1.22 - local * 0.22 : 1.12;
          const panX = cam.includes("pan left") ? -local * 40 : cam.includes("pan right") ? local * 40 - 40 : cam.includes("orbit") ? Math.sin(local * Math.PI) * 30 : 0;
          const shake = cam.includes("handheld") ? (Math.random() - 0.5) * 6 : 0;
          const scale = Math.max(W / img.width, H / img.height) * zoom;
          const w = img.width * scale, h = img.height * scale;
          g.drawImage(img, (W - w) / 2 + panX + shake, (H - h) / 2 + shake, w, h);
        }
        g.fillStyle = "rgba(255,255,255,0.85)";
        stars.forEach(([x, y, r], i) => {
          const tw = 0.4 + 0.6 * Math.abs(Math.sin(now / 700 + i));
          g.globalAlpha = tw * 0.7;
          g.beginPath(); g.arc(x * W, y * H, r, 0, Math.PI * 2); g.fill();
        });
        g.globalAlpha = 1;
        const caption = scene.caption.trim() || scene.prompt;
        g.font = `600 ${Math.round(H * 0.042)}px system-ui, sans-serif`;
        g.textAlign = "center";
        const words = caption.split(/\s+/);
        const lines: string[] = [];
        let line = "";
        for (const word of words) {
          if (g.measureText(`${line} ${word}`).width > W * 0.86 && line) { lines.push(line); line = word; }
          else line = line ? `${line} ${word}` : word;
          if (lines.length >= 2) break;
        }
        if (line && lines.length < 3) lines.push(line);
        const shown = lines.slice(0, 3);
        const lineH = H * 0.055;
        const boxH = shown.length * lineH + 24;
        g.fillStyle = "rgba(5,2,18,0.62)";
        g.fillRect(W * 0.05, H - boxH - H * 0.045, W * 0.9, boxH);
        g.fillStyle = "#ffffff";
        shown.forEach((l, i) => g.fillText(l, W / 2, H - boxH - H * 0.045 + 30 + i * lineH));
        g.font = `700 ${Math.round(H * 0.03)}px system-ui, sans-serif`;
        g.fillStyle = "rgba(216,180,254,0.95)";
        g.textAlign = "left";
        g.fillText("✨ Magic of AI Multiverse", W * 0.04, H * 0.07);
        if (elapsed < totalMs) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });

    recorder.stop();
    const blob = await done;
    if (audioCtx) void audioCtx.close();
    setBusy(""); setRenderPct(100);
    setVideoUrl(URL.createObjectURL(blob));
    setNotice(`Rendered a real ${totalSeconds}s ${aspect} animated video in your browser (${(blob.size / 1024 / 1024).toFixed(1)} MB WebM)${musicName ? ` with “${musicName}” attached` : ""}. Download or publish below. Base video cost ${STUDIO_COSTS.video} credits applies to studio generation actions; owner free.`);
    saveAssetToProject({ kind: "video", title: idea.slice(0, 80), detail: `Rendered ${totalSeconds}s ${aspect} WebM`, href: "/videos" });
  }

  function speakVoiceover() {
    if (!voiceover.trim() || typeof speechSynthesis === "undefined") return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(voiceover);
    u.rate = 0.98;
    speechSynthesis.speak(u);
    setNotice("Playing voiceover preview with your browser voice. For a studio voice file, generate it in Starvoice Studio and attach it as the music/audio track.");
  }

  return (
    <div className="space-y-6">
      <section className="galaxy-panel p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-bold text-white">🎬 Create a video</h2>
          <span className="badge badge-violet">frames {STUDIO_COSTS.storyboardFrame} cr · video {STUDIO_COSTS.video} cr base · owner free</span>
        </div>
        <p className="mt-1 text-xs text-slate-400">{HONEST_LANES.video}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {TEMPLATES.map((t) => (
            <button key={t.label} type="button" className="btn-ghost btn-sm min-h-[44px]"
              onClick={() => setScenes(t.scenes.map((s) => newScene(s)))}>{t.label}</button>
          ))}
          <Link className="btn-ghost btn-sm min-h-[44px]" href="/tools?q=video">Free GPU video tools in directory →</Link>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <textarea className="input sm:col-span-2" rows={2} value={idea} aria-label="Video idea" maxLength={500}
            onChange={(e) => setIdea(e.target.value)} placeholder="Describe your video — subject, action, setting, mood, camera…" />
          <textarea className="input sm:col-span-2" rows={2} value={character} aria-label="Character consistency sheet" maxLength={400}
            onChange={(e) => setCharacter(e.target.value)} placeholder="Character consistency sheet: same face, outfit, props in every scene…" />
          <select className="input" value={style} onChange={(e) => setStyle(e.target.value)} aria-label="Visual style">
            {STYLES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <div className="flex gap-2" role="group" aria-label="Aspect ratio">
            {(["16:9", "9:16", "1:1"] as const).map((a) => (
              <button key={a} type="button" aria-pressed={aspect === a}
                className={aspect === a ? "btn-primary btn-sm min-h-[44px] flex-1" : "btn-ghost btn-sm min-h-[44px] flex-1"}
                onClick={() => setAspect(a)}>{a}{a === "9:16" ? " 📱" : a === "16:9" ? " 🖥️" : ""}</button>
            ))}
          </div>
        </div>
      </section>

      <section className="galaxy-panel p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-bold text-white">🎞️ Storyboard timeline</h2>
          <span className="text-xs text-slate-400">{scenes.length} scenes · {totalSeconds}s total</span>
          <button type="button" className="btn-ghost btn-sm ml-auto min-h-[44px]"
            onClick={() => setScenes([...scenes, newScene("")])}>+ Extend (add scene)</button>
        </div>
        <div className="mt-3 space-y-3">
          {scenes.map((scene, i) => (
            <article key={scene.id} className="grid gap-3 rounded-2xl border border-violet-500/20 bg-black/30 p-3 sm:grid-cols-[180px_1fr]">
              <div className="overflow-hidden rounded-xl bg-black/50">
                {scene.imageId ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img alt={`Scene ${i + 1} frame`} className="h-full w-full object-cover"
                    src={`/api/backend/v1/makers/creations/${scene.imageId}/image`} />
                ) : (
                  <div className="flex h-28 items-center justify-center text-3xl" aria-hidden="true">🌌</div>
                )}
              </div>
              <div className="grid gap-2">
                <label className="text-xs font-semibold text-slate-300">Scene {i + 1}
                  <textarea className="input mt-1 w-full" rows={2} value={scene.prompt} maxLength={400}
                    aria-label={`Scene ${i + 1} prompt`} onChange={(e) => patch(scene.id, { prompt: e.target.value })}
                    placeholder="Shot description: subject, action, setting, light…" />
                </label>
                <input className="input" value={scene.caption} maxLength={140} aria-label={`Scene ${i + 1} caption`}
                  onChange={(e) => patch(scene.id, { caption: e.target.value })} placeholder="Caption / dialogue line (burned into video)" />
                <div className="flex flex-wrap items-center gap-2">
                  <select className="input w-auto" value={scene.camera} aria-label={`Scene ${i + 1} camera`}
                    onChange={(e) => patch(scene.id, { camera: e.target.value })}>
                    {CAMERAS.map((c) => <option key={c} value={c}>🎥 {c}</option>)}
                  </select>
                  <label className="text-xs text-slate-400">{scene.seconds}s
                    <input type="range" min={2} max={8} step={1} value={scene.seconds} aria-label={`Scene ${i + 1} seconds`}
                      onChange={(e) => patch(scene.id, { seconds: Number(e.target.value) })} />
                  </label>
                  <button type="button" className="btn-ghost btn-sm min-h-[44px]" disabled={scene.busy || busy !== ""}
                    onClick={() => void generateFrame(scene)}>{scene.busy ? "Generating…" : scene.imageId ? "🔀 Remix frame" : "🖼️ Generate frame"}</button>
                  <button type="button" className="btn-ghost btn-sm min-h-[44px]" aria-label="Move scene up" onClick={() => move(scene.id, -1)}>↑</button>
                  <button type="button" className="btn-ghost btn-sm min-h-[44px]" aria-label="Move scene down" onClick={() => move(scene.id, 1)}>↓</button>
                  <button type="button" className="btn-ghost btn-sm min-h-[44px]" aria-label="Delete scene"
                    onClick={() => setScenes(scenes.filter((s) => s.id !== scene.id))}>🗑️</button>
                </div>
              </div>
            </article>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn-primary min-h-[44px]" disabled={busy !== ""} onClick={() => void generateAllFrames()}>
            {busy === "frames" ? "Generating frames…" : "🖼️ Generate all storyboard frames"}
          </button>
          <button type="button" className="btn-ghost min-h-[44px]"
            onClick={() => { setScenes(scenes.map((s) => ({ ...s, prompt: `${s.prompt} — now at golden hour, more dramatic light` }))); setNotice("Remix direction added to every scene — regenerate frames to restyle the whole video."); }}>
            🔀 Remix whole video (golden hour)
          </button>
        </div>
      </section>

      <section className="galaxy-panel p-5">
        <h2 className="font-bold text-white">🔊 Sound + render</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <div>
            <textarea className="input w-full" rows={3} value={voiceover} maxLength={800} aria-label="Voiceover script"
              onChange={(e) => setVoiceover(e.target.value)} placeholder="Voiceover / dialogue script…" />
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className="btn-ghost btn-sm min-h-[44px]" onClick={speakVoiceover}>▶ Preview voiceover</button>
              <Link className="btn-ghost btn-sm min-h-[44px]" href="/voice"
                onClick={() => setHandoff({ from: "video", title: idea.slice(0, 80), prompt: voiceover || idea, text: voiceover })}>
                🎙️ Studio voice file →
              </Link>
              <Link className="btn-ghost btn-sm min-h-[44px]" href="/music"
                onClick={() => setHandoff({ from: "video", title: idea.slice(0, 80), prompt: `Soundtrack for: ${idea}` })}>
                🎵 Make soundtrack →
              </Link>
            </div>
          </div>
          <label className="text-sm text-slate-300">
            Attach music / voice track (MP3/WAV from Music or Starvoice Studio)
            <input type="file" accept="audio/*" className="input mt-1 w-full" aria-label="Attach audio track"
              onChange={(e) => { musicFileRef.current = e.target.files?.[0] ?? null; setMusicName(musicFileRef.current?.name ?? ""); }} />
            {musicName && <span className="mt-1 block text-xs text-emerald-300">Attached: {musicName} — mixed into the render.</span>}
          </label>
        </div>
        <canvas ref={canvasRef} width={960} height={540} className="mt-4 w-full rounded-2xl bg-black" aria-label="Video render preview" />
        {busy === "render" && (
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={renderPct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full bg-violet-500 transition-all" style={{ width: `${renderPct}%` }} />
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn-primary min-h-[44px]" disabled={busy !== "" || !scenes.length} onClick={() => void renderVideo()}>
            {busy === "render" ? `Rendering… ${renderPct}%` : `🎬 Render ${totalSeconds}s video`}
          </button>
          {videoUrl && (
            <>
              <a className="btn-ghost min-h-[44px]" href={videoUrl} download="magic-of-ai-video.webm">⬇ Download WebM</a>
              <button type="button" className="btn-ghost min-h-[44px]"
                onClick={() => { void fetch(videoUrl).then((r) => r.blob()).then((b) => downloadBlob(b, "magic-of-ai-video.webm")); }}>
                ⬇ Save again
              </button>
              <Link className="btn-ghost min-h-[44px]" href="/creator-commission">💸 Publish / monetize 90/10</Link>
              <Link className="btn-ghost min-h-[44px]" href="/media-editor">🎞️ Open Starcut Editor</Link>
            </>
          )}
        </div>
        {videoUrl && (
          // eslint-disable-next-line jsx-a11y/media-has-caption
          <video controls className="mt-4 w-full rounded-2xl" src={videoUrl} />
        )}
        {error && <p className="mt-2 text-sm text-red-300" role="alert">{error}</p>}
        {notice && <p className="mt-2 text-sm text-emerald-300">{notice}</p>}
        <p className="mt-2 text-xs text-slate-500">
          Cameo/consistency: your character sheet is applied to every frame prompt. Only use your own likeness or characters you have rights to — no impersonation.
          Longer/photoreal renders: storyboard here, then launch a free official video tool from the directory with these frames.
        </p>
      </section>
    </div>
  );
}
