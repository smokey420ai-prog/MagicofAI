"use client";
/* Menu storage panel (v46): shows storage used, cache cap picker and
 * clear-cache. Per-planet streamed content budget grows toward
 * 1-2 GB over visits; install shell stays small (<10 MB target). */
import { useEffect, useState } from "react";
import {
  CACHE_CAP_OPTIONS_MB, INSTALL_SHELL_TARGET_MB, CLOUD_CONTENT_CAPACITY_TARGET_TB, PER_PLANET_CONTENT_BUDGET_GB,
  cacheCapMb, clearStreamedCache, dataSaverOn, setCacheCapMb, storageUsed, visitStreamCapMb,
} from "@/lib/contentBudget";

export default function StorageBudgetPanel() {
  const [used, setUsed] = useState<number | null>(null);
  const [cap, setCap] = useState(750);
  const [note, setNote] = useState("");
  const [quality, setQuality] = useState("auto");
  const [comfort, setComfort] = useState<string[]>([]);
  useEffect(() => {
    try {
      setQuality(localStorage.getItem("magic-vr-quality") || "auto");
      setComfort(JSON.parse(localStorage.getItem("magic-vr-comfort") || "[]"));
    } catch { /* defaults */ }
  }, []);
  const pickQuality = (q: string) => { setQuality(q); try { localStorage.setItem("magic-vr-quality", q); } catch {} };
  const toggleComfort = (c: string) => {
    const next = comfort.includes(c) ? comfort.filter((x) => x !== c) : [...comfort, c];
    setComfort(next); try { localStorage.setItem("magic-vr-comfort", JSON.stringify(next)); } catch {}
  };
  const refresh = () => { storageUsed().then((s) => setUsed(s.usedMb)); setCap(cacheCapMb()); };
  useEffect(refresh, []);
  return (
    <section aria-label="Storage and planet content budget" className="mt-4">
      <h4 className="font-semibold text-white">💾 Storage &amp; planet content</h4>
      <p className="mt-1 text-[13px] text-slate-300">
        The cloud holds the gigabytes and the game streams from the cloud — no separate cloud app to download first. Install stays small (target under {INSTALL_SHELL_TARGET_MB} MB). Each planet can
        stream up to {PER_PLANET_CONTENT_BUDGET_GB} GB of detail, visuals, audio and video
        over your visits — loaded on demand, never as one giant download. Cloud capacity target is about {CLOUD_CONTENT_CAPACITY_TARGET_TB} TB logical across shards and generated-on-demand content; today's free cloud quotas are smaller and labelled honestly in the Manual.
        {dataSaverOn() ? ` Data-saver is on: streaming capped at ${visitStreamCapMb()} MB per visit.` : ""}
      </p>
      <p className="mt-1 text-[13px] text-cyan-100" role="status">
        Storage used on this device: {used === null ? "checking…" : `${used} MB`} · cache cap {cap} MB
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {CACHE_CAP_OPTIONS_MB.map((mb) => (
          <button key={mb} type="button" aria-pressed={cap === mb}
            aria-label={`Set cache cap to ${mb >= 1024 ? "1 GB" : `${mb} MB`}`}
            onClick={() => { setCacheCapMb(mb); setCap(mb); setNote(`Cache cap set to ${mb >= 1024 ? "1 GB" : `${mb} MB`}. Oldest streamed planet detail evicts first.`); }}
            className={`min-h-[44px] rounded-full px-3 text-sm text-white ${cap === mb ? "bg-cyan-600" : "bg-white/15"}`}>
            {mb >= 1024 ? "1 GB" : `${mb} MB`}
          </button>
        ))}
        <button type="button" aria-label="Clear streamed planet cache"
          onClick={async () => { await clearStreamedCache(); refresh(); setNote("Streamed planet cache cleared. Your account, creations and credits are untouched."); }}
          className="min-h-[44px] rounded-full bg-white/15 px-3 text-sm text-white">
          Clear cache
        </button>
      </div>
      <p className="mt-2 text-[13px] text-slate-300">
        Want your own cloud copy? Optionally save exports to a drive you choose:{" "}
        <a href="https://drive.google.com" target="_blank" rel="noreferrer" className="text-cyan-200 underline">Google Drive</a>{" · "}
        <a href="https://www.dropbox.com" target="_blank" rel="noreferrer" className="text-cyan-200 underline">Dropbox</a>{" "}
        — only if you tap; nothing uploads automatically.
      </p>
      <h4 className="mt-4 font-semibold text-white">🥽 VR quality &amp; comfort</h4>
      <p className="mt-1 text-[13px] text-slate-300">
        Best VR experience on phone/computer: presence, embodied grab/aim/climb/steer,
        spatial audio, cinematic lighting/depth/crowds/weather, social presence, physical
        wrist inventory. Adaptive HD/4K with honest labels — 2160p only where measured,
        FPS/LOD scaled to your device. WebXR enter-VR only where a headset browser truly supports it.
      </p>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="VR quality">
        {[["auto","Auto (FPS/LOD)"],["hd","HD"],["uhd","4K where measured"]].map(([v,label]) => (
          <button key={v} type="button" aria-pressed={quality===v} aria-label={`VR quality ${label}`}
            onClick={() => pickQuality(v)}
            className={`min-h-[44px] rounded-full px-3 text-sm text-white ${quality===v ? "bg-cyan-600" : "bg-white/15"}`}>{label}</button>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="VR comfort options">
        {["Comfort vignette","Snap turn","Teleport move","Seated mode","Reduced motion"].map((c) => (
          <button key={c} type="button" aria-pressed={comfort.includes(c)} aria-label={`Toggle ${c}`}
            onClick={() => toggleComfort(c)}
            className={`min-h-[44px] rounded-full px-3 text-sm text-white ${comfort.includes(c) ? "bg-fuchsia-600" : "bg-white/15"}`}>{c}</button>
        ))}
      </div>
      {note && <p className="mt-1 text-[13px] text-emerald-200" role="status">{note}</p>}
    </section>
  );
}
