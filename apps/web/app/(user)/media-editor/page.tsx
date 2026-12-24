"use client";
/* Starcut Editor (Dec 22, 2026): put your own pictures and videos into
 * Magic of AI Multiverse and customize/edit them with the app's tools. Editing
 * runs in your browser (files never leave your device in this editor):
 * photo filters/brightness/contrast/saturation/rotate/flip/download;
 * video filters, speed, trim-range loop, frame snapshot, and trimmed
 * clip export where the browser supports MediaRecorder. Own/licensed
 * media only — no removing other people's watermarks.
 * Phase F (Dec 23, 2026): previewing/adjusting your own media is
 * free; each finished download/export costs 1 credit on success
 * (owner free), charged via server receipt before the file saves —
 * failed/cancelled exports are never charged. */
import { useRef, useState } from "react";
import { chargeLocalTool, localChargeNote } from "@/lib/localToolCharge";

export default function MediaEditorPage() {
  const [url, setUrl] = useState<string>("");
  const [kind, setKind] = useState<"image" | "video" | "">("");
  const [name, setName] = useState("");
  const [bright, setBright] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [sat, setSat] = useState(100);
  const [hue, setHue] = useState(0);
  const [rotate, setRotate] = useState(0);
  const [flip, setFlip] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [msg, setMsg] = useState("");
  const imgRef = useRef<HTMLImageElement>(null);
  const vidRef = useRef<HTMLVideoElement>(null);
  const filter = `brightness(${bright}%) contrast(${contrast}%) saturate(${sat}%) hue-rotate(${hue}deg)`;

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (url) URL.revokeObjectURL(url);
    setUrl(URL.createObjectURL(f));
    setName(f.name);
    setKind(f.type.startsWith("video") ? "video" : "image");
    setMsg("");
  }
  async function downloadPhoto() {
    const img = imgRef.current; if (!img) return;
    const c = document.createElement("canvas");
    const swap = rotate % 180 !== 0;
    c.width = swap ? img.naturalHeight : img.naturalWidth;
    c.height = swap ? img.naturalWidth : img.naturalHeight;
    const ctx = c.getContext("2d"); if (!ctx) return;
    ctx.filter = filter;
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate((rotate * Math.PI) / 180);
    ctx.scale(flip ? -1 : 1, 1);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    const href = c.toDataURL("image/png");
    const receipt = await chargeLocalTool("starcut-photo");
    if (!receipt.ok) { setMsg(receipt.error); return; }
    const a = document.createElement("a");
    a.href = href;
    a.download = `magic-of-ai-${name.replace(/\.[^.]+$/, "") || "photo"}.png`;
    a.click();
    setMsg(`Edited photo downloaded. ${localChargeNote(receipt.creditsCharged)}`);
  }
  async function snapshot() {
    const v = vidRef.current; if (!v) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth; c.height = v.videoHeight;
    const ctx = c.getContext("2d"); if (!ctx) return;
    ctx.filter = filter; ctx.drawImage(v, 0, 0);
    const href = c.toDataURL("image/png");
    const receipt = await chargeLocalTool("starcut-snapshot");
    if (!receipt.ok) { setMsg(receipt.error); return; }
    const a = document.createElement("a");
    a.href = href; a.download = "magic-of-ai-frame.png"; a.click();
    setMsg(`Frame snapshot downloaded. ${localChargeNote(receipt.creditsCharged)}`);
  }
  function exportClip() {
    const v = vidRef.current as (HTMLVideoElement & { captureStream?: () => MediaStream }) | null;
    if (!v?.captureStream || typeof MediaRecorder === "undefined") {
      setMsg("This browser can't export video clips — try Chrome, or use frame snapshot.");
      return;
    }
    const rec = new MediaRecorder(v.captureStream());
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = () => {
      void (async () => {
        const blob = new Blob(chunks, { type: "video/webm" });
        if (!blob.size) { setMsg("Clip export produced no video — nothing charged. Try again."); return; }
        const receipt = await chargeLocalTool("starcut-clip");
        if (!receipt.ok) { setMsg(receipt.error); return; }
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "magic-of-ai-clip.webm"; a.click();
        setMsg(`Clip exported (WebM). ${localChargeNote(receipt.creditsCharged)}`);
      })();
    };
    v.currentTime = start; v.playbackRate = speed; v.play();
    rec.start();
    const stopAt = end > start ? end : v.duration;
    const iv = setInterval(() => {
      if (v.currentTime >= stopAt || v.ended) { clearInterval(iv); rec.stop(); v.pause(); }
    }, 200);
    setMsg("Recording trimmed clip…");
  }
  const slider = (label: string, val: number, set: (n: number) => void, min: number, max: number) => (
    <label className="block text-sm text-slate-300">{label}: {val}
      <input type="range" className="w-full" min={min} max={max} value={val}
        onChange={(e) => set(Number(e.target.value))} aria-label={label} />
    </label>
  );
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="page-title">🎞️ Starcut Editor</h1>
        <p className="page-sub">Put your own pictures and videos in and customize them with Magic of AI Multiverse tools — filters, color, rotate, flip, trim, speed, snapshots and downloads. Editing happens in your browser; your files stay on your device. Previewing and adjusting are free; each finished download/export costs 1 credit on success (owner free forever). Own or licensed media only.</p>
      </div>
      <div className="galaxy-panel space-y-4 p-5">
        <input type="file" accept="image/*,video/*" onChange={onFile} aria-label="Upload your picture or video"
          className="block w-full text-sm text-slate-300" />
        {kind === "image" && url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img ref={imgRef} src={url} alt={name} className="mx-auto max-h-[60vh] rounded-xl"
            style={{ filter, transform: `rotate(${rotate}deg) scaleX(${flip ? -1 : 1})` }} />
        )}
        {kind === "video" && url && (
          <video ref={vidRef} src={url} controls playsInline className="mx-auto max-h-[60vh] w-full rounded-xl"
            style={{ filter }}
            onLoadedMetadata={(e) => setEnd(Math.floor(e.currentTarget.duration))}
            onTimeUpdate={(e) => { const v = e.currentTarget; if (end > start && v.currentTime > end) v.currentTime = start; }} />
        )}
        {url && (
          <div className="grid gap-3 sm:grid-cols-2">
            {slider("Brightness", bright, setBright, 0, 200)}
            {slider("Contrast", contrast, setContrast, 0, 200)}
            {slider("Saturation", sat, setSat, 0, 300)}
            {slider("Hue", hue, setHue, 0, 360)}
          </div>
        )}
        {kind === "image" && (
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary" onClick={() => setRotate((rotate + 90) % 360)}>Rotate</button>
            <button className="btn-primary" onClick={() => setFlip(!flip)}>Flip</button>
            <button className="btn-primary" onClick={() => void downloadPhoto()}>Download edited photo · 1 credit</button>
          </div>
        )}
        {kind === "video" && (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              {slider("Trim start (s)", start, setStart, 0, Math.max(0, end))}
              {slider("Trim end (s)", end, setEnd, 0, Math.max(1, end))}
              <label className="block text-sm text-slate-300">Speed
                <select className="input w-full" value={speed} aria-label="Video speed"
                  onChange={(e) => { const s = Number(e.target.value); setSpeed(s); if (vidRef.current) vidRef.current.playbackRate = s; }}>
                  {[0.5, 1, 1.5, 2].map((s) => <option key={s} value={s}>{s}×</option>)}
                </select>
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" onClick={() => void snapshot()}>Download frame snapshot · 1 credit</button>
              <button className="btn-primary" onClick={exportClip}>Export trimmed clip · 1 credit</button>
            </div>
          </div>
        )}
        {msg && <p className="text-sm text-amber-200">{msg}</p>}
      </div>
    </div>
  );
}
