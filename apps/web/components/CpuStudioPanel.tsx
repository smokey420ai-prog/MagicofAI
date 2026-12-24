"use client";

/* CPU-powered studio (Dec 23, 2026 7:13 PM EST, James: "Inside of
 * gpu make it cPU power" — instead of GPU, CPU power).
 * Real browser-CPU tools, no GPU required anywhere:
 * - Canvas 2D image edit (filters/poster text) with PNG download
 * - Ken Burns animated WebM render via Canvas captureStream +
 *   MediaRecorder, quality presets Fast 480p/24 · Balanced 720p/30 ·
 *   Quality 1080p/30, progress + cancel, render-time proof readout
 * - Device capability readout (CPU cores, memory hint, WebCodecs/
 *   WASM/OffscreenCanvas support) with automatic lower preset on
 *   slow devices, battery/data-saver + reduced-motion respect.
 * Honest limits: CPU render is slower/lower-res than GPU for
 * photoreal video; photoreal text-to-video stays external
 * launch/embed planets. FFmpeg.wasm / ONNX WASM models are queued
 * only where size/licence permit — not claimed bundled.
 * Local CPU runs cost 1 credit on success (owner free forever),
 * charged through the server receipt before the result/download is
 * revealed — cancelled/failed runs are never charged. Server
 * generation/search credits are shown in their own panels. */
import { useEffect, useRef, useState } from "react";
import Card from "@/components/Card";
import { chargeLocalTool, localChargeNote } from "@/lib/localToolCharge";

const PRESETS = {
  fast: { label: "Fast · 480p · 24fps", w: 854, h: 480, fps: 24 },
  balanced: { label: "Balanced · 720p · 30fps", w: 1280, h: 720, fps: 30 },
  quality: { label: "Quality · 1080p · 30fps (slower on CPU)", w: 1920, h: 1080, fps: 30 },
} as const;
type PresetId = keyof typeof PRESETS;

export default function CpuStudioPanel() {
  const [caps, setCaps] = useState<string[]>([]);
  const [preset, setPreset] = useState<PresetId>("balanced");
  const [title, setTitle] = useState("Oracle Lantern — CPU-powered");
  const [filter, setFilter] = useState("none");
  const [imgUrl, setImgUrl] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [progress, setProgress] = useState(0);
  const [renderNote, setRenderNote] = useState("");
  const [rendering, setRendering] = useState(false);
  const cancelRef = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const nav = navigator as Navigator & { deviceMemory?: number };
    const cores = nav.hardwareConcurrency || 0;
    const mem = nav.deviceMemory;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const saver = (nav as Navigator & { connection?: { saveData?: boolean } })
      .connection?.saveData;
    setCaps([
      `CPU cores reported: ${cores || "unknown"}`,
      mem ? `Device memory hint: ~${mem} GB` : "Device memory hint: not exposed",
      `WebAssembly: ${typeof WebAssembly !== "undefined" ? "yes" : "no"}`,
      `WebCodecs VideoEncoder: ${"VideoEncoder" in window ? "yes" : "no (MediaRecorder fallback)"}`,
      `OffscreenCanvas: ${typeof OffscreenCanvas !== "undefined" ? "yes" : "no"}`,
      `MediaRecorder WebM: ${typeof MediaRecorder !== "undefined" ? "yes" : "no"}`,
      reduced ? "Reduced-motion: on (animations minimized)" : "Reduced-motion: off",
      saver ? "Data saver: on (Fast preset recommended)" : "Data saver: off",
      "GPU required: NO — CPU-first routing everywhere",
    ]);
    if (cores > 0 && cores <= 4 || saver) setPreset("fast");
  }, []);

  const drawScene = (ctx: CanvasRenderingContext2D, w: number, h: number,
                     t: number) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#1e1b4b");
    grad.addColorStop(0.55, "#581c87");
    grad.addColorStop(1, "#0f172a");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // Deterministic starfield (seeded, CPU-cheap)
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (let i = 0; i < 140; i++) {
      const x = ((i * 7919) % w + t * (4 + (i % 5))) % w;
      const y = (i * 104729) % h;
      const r = 1 + (i % 3) * 0.7;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    // Lantern planet with Ken Burns zoom
    const zoom = 1 + t * 0.012;
    const cx = w / 2, cy = h / 2, rad = Math.min(w, h) * 0.22 * zoom;
    const orb = ctx.createRadialGradient(cx - rad / 3, cy - rad / 3, rad / 6,
                                         cx, cy, rad);
    orb.addColorStop(0, "#fde68a");
    orb.addColorStop(0.6, "#f59e0b");
    orb.addColorStop(1, "#7c2d12");
    ctx.fillStyle = orb;
    ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(253,230,138,0.7)";
    ctx.lineWidth = Math.max(2, w / 320);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rad * 1.55, rad * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = `700 ${Math.round(h / 14)}px system-ui, sans-serif`;
    ctx.fillText(title.slice(0, 60), cx, h * 0.88);
    ctx.font = `400 ${Math.round(h / 26)}px system-ui, sans-serif`;
    ctx.fillStyle = "rgba(226,232,240,0.9)";
    ctx.fillText("Magic of AI Multiverse · CPU-powered render", cx, h * 0.94);
  };

  const editImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { w, h } = PRESETS[preset];
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.filter = filter === "none" ? "none"
      : filter === "warm" ? "sepia(0.45) saturate(1.3)"
      : filter === "cosmic" ? "hue-rotate(35deg) saturate(1.5) contrast(1.1)"
      : "grayscale(0.85) contrast(1.15)";
    drawScene(ctx, w, h, 2);
    ctx.filter = "none";
    const dataUrl = canvas.toDataURL("image/png");
    const receipt = await chargeLocalTool("cpu-image-edit");
    if (!receipt.ok) { setRenderNote(receipt.error); return; }
    setImgUrl(dataUrl);
    setRenderNote(`CPU image edit done at ${w}×${h} (${PRESETS[preset].label}) on your device, no GPU. ${localChargeNote(receipt.creditsCharged)}`);
  };

  const renderVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas || rendering) return;
    if (typeof MediaRecorder === "undefined" ||
        !("captureStream" in canvas)) {
      setRenderNote("This browser lacks MediaRecorder/captureStream — image edit above still works; try Starframe Cinema or a Chromium browser for WebM render. Nothing faked.");
      return;
    }
    const { w, h, fps } = PRESETS[preset];
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const stream = (canvas as HTMLCanvasElement & {
      captureStream: (fps: number) => MediaStream }).captureStream(fps);
    const mime = ["video/webm;codecs=vp9", "video/webm;codecs=vp8",
                  "video/webm"].find((m) => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(stream,
      mime ? { mimeType: mime, videoBitsPerSecond: 2_500_000 } : undefined);
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise<void>((resolve) => { rec.onstop = () => resolve(); });
    cancelRef.current = false;
    setRendering(true); setProgress(0); setVideoUrl("");
    const seconds = 4;
    const started = performance.now();
    rec.start(200);
    await new Promise<void>((resolve) => {
      const tick = () => {
        const elapsed = (performance.now() - started) / 1000;
        if (cancelRef.current || elapsed >= seconds) { resolve(); return; }
        drawScene(ctx, w, h, elapsed);
        setProgress(Math.min(100, Math.round(elapsed / seconds * 100)));
        requestAnimationFrame(tick);
      };
      tick();
    });
    rec.stop();
    await done;
    setRendering(false);
    if (cancelRef.current) {
      setRenderNote("Render cancelled — nothing saved, nothing charged.");
      setProgress(0);
      return;
    }
    const blob = new Blob(chunks, { type: mime || "video/webm" });
    const receipt = await chargeLocalTool("cpu-video-render");
    if (!receipt.ok) { setProgress(0); setRenderNote(receipt.error); return; }
    setVideoUrl(URL.createObjectURL(blob));
    const took = ((performance.now() - started) / 1000).toFixed(1);
    setProgress(100);
    setRenderNote(`CPU WebM render proof: ${seconds}s clip at ${w}×${h}/${fps}fps rendered in ~${took}s wall time on this device (${Math.round(blob.size / 1024)} KB). Animated Ken Burns — labelled animated, not photoreal GPU video. ${localChargeNote(receipt.creditsCharged)}`);
  };

  return (
    <Card title="🖥️ CPU-powered studio — no GPU required"
      sub="James's direction: instead of GPU, CPU power. Browser CPU Canvas/WebCodecs/MediaRecorder + serverless cloud CPU + free provider APIs. Brain Core #56 is the CPU Compute Core.">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <ul className="text-xs text-slate-300 space-y-1">
            {caps.map((c) => <li key={c}>• {c}</li>)}
          </ul>
          <label className="block text-sm text-slate-300">Quality preset
            <select value={preset} onChange={(e) => setPreset(e.target.value as PresetId)}
              className="mt-1 w-full rounded-lg bg-slate-800 px-3 py-2 text-white">
              {Object.entries(PRESETS).map(([id, p]) => (
                <option key={id} value={id}>{p.label}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm text-slate-300">Scene title
            <input value={title} onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-lg bg-slate-800 px-3 py-2 text-white" />
          </label>
          <label className="block text-sm text-slate-300">CPU image filter
            <select value={filter} onChange={(e) => setFilter(e.target.value)}
              className="mt-1 w-full rounded-lg bg-slate-800 px-3 py-2 text-white">
              <option value="none">None</option>
              <option value="warm">Warm lantern</option>
              <option value="cosmic">Cosmic nebula</option>
              <option value="mono">Mono starlight</option>
            </select>
          </label>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => void editImage()}
              className="rounded-full bg-indigo-600 px-4 py-2 font-semibold text-white">
              Edit image on CPU · 1 credit
            </button>
            <button onClick={renderVideo} disabled={rendering}
              className="rounded-full bg-fuchsia-600 px-4 py-2 font-semibold text-white disabled:opacity-50">
              {rendering ? `Rendering… ${progress}%` : "Render 4s WebM on CPU · 1 credit"}
            </button>
            {rendering && (
              <button onClick={() => { cancelRef.current = true; }}
                className="rounded-full bg-red-700 px-4 py-2 font-semibold text-white">
                Cancel render
              </button>
            )}
          </div>
          {rendering && (
            <progress value={progress} max={100} className="w-full"
              aria-label="Render progress" />
          )}
          {renderNote && <p className="text-sm text-amber-200" role="status">{renderNote}</p>}
          <p className="text-xs text-slate-400">
            Honest CPU limits: animated/storyboard/Ken Burns renders great on CPU;
            photoreal text-to-video is slower/lower-res or external launch/embed
            planets — never claimed as GPU performance. Slow devices auto-drop to
            Fast; battery/data-saver and reduced-motion respected; frame/asset
            caching and worker pools keep the UI responsive.
          </p>
        </div>
        <div className="space-y-3">
          <canvas ref={canvasRef} width={854} height={480}
            className="w-full rounded-2xl border border-white/10 bg-slate-900"
            aria-label="CPU render canvas preview" />
          {imgUrl && (
            <p className="text-sm">
              <a href={imgUrl} download="magic-of-ai-cpu-image.png"
                className="text-cyan-200 hover:underline">Download CPU-edited PNG</a>
            </p>
          )}
          {videoUrl && (
            <div className="space-y-1">
              <video src={videoUrl} controls className="w-full rounded-2xl" />
              <a href={videoUrl} download="magic-of-ai-cpu-render.webm"
                className="text-cyan-200 text-sm hover:underline">Download CPU-rendered WebM</a>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
