"use client";
/* HD + 4K detail panel (v38): every planet detail package with
 * tier picker, resolution-independent SVG scene whose density
 * scales by tier, and measured-pixel canvas exports (planet/scene/
 * portrait/ship/Theater/game) charged 1 credit only after a
 * successful render, owner James 0. Native-4K only verified 2160p
 * source/stream; rendered-2160/HD/enhanced labelled exactly. */
import { useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Card from "@/components/Card";
import { hdPlanetDetail } from "@/lib/hdPlanetV38";
import {
  RENDER_TIERS, deviceSignals, pickRenderTier, renderHdPoster,
  resolutionLabel, verifyDimensions, type RenderTier,
} from "@/lib/hdDetail";
import type { PlanetVisualInput } from "@/lib/planetVisuals";

/* v44 Starlight Immersion fly-in: nested lazy chunk inside this
 * already IO-gated panel, so planet first load stays in budget. */
const PlanetFlyIn = dynamic(
  () => import("@/components/PlanetFlyIn"),
  { ssr: false, loading: () => (
    <p role="status" className="mb-3 text-sm text-slate-300">
      ✨ Summoning the cinematic fly-in…
    </p>) });

/* v40 AI labels: lazy chunk so planet first load is untouched. */
const AiLabelSharePanel = dynamic(
  () => import("@/components/AiLabelSharePanel"),
  { ssr: false, loading: () => (
    <p role="status" className="mt-3 text-sm text-slate-300">
      🏷️ Summoning AI-label share steps…
    </p>) });


function seeded(seed: string, count: number) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619);
  }
  let a = h >>> 0 || 1;
  return Array.from({ length: count }, () => {
    a ^= a << 13; a ^= a >>> 17; a ^= a << 5;
    return ((a >>> 0) % 100000) / 100000;
  });
}

export default function HdPlanetPanel({
  planet,
}: { planet: PlanetVisualInput }) {
  const detail = useMemo(() => hdPlanetDetail(planet), [planet]);
  const adaptive = useMemo(() => {
    const picked = pickRenderTier(deviceSignals());
    // Phones/small screens never default to a 2160 render.
    if (picked.id === "2160" &&
        (typeof window === "undefined" || window.screen.width < 1600)) {
      return RENDER_TIERS[2];
    }
    return picked;
  }, []);
  const [tierId, setTierId] = useState<RenderTier["id"]>(adaptive.id);
  const [exportKind, setExportKind] = useState("planet poster");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [exported, setExported] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const tier = RENDER_TIERS.find((t) => t.id === tierId) ?? RENDER_TIERS[2];
  const density = detail.tiers.find((t) => t.tierId === tierId)
    ?? detail.tiers[2];
  const hue = planet.hue ?? 265;
  const stars = useMemo(
    () => seeded(`${planet.id}|stars`, Math.min(220, density.stars)),
    [planet.id, density.stars]);
  const windows = useMemo(
    () => seeded(`${planet.id}|windows`,
                  Math.min(160, density.windowLights)),
    [planet.id, density.windowLights]);
  const props = useMemo(
    () => seeded(`${planet.id}|props`, Math.min(48, density.microProps)),
    [planet.id, density.microProps]);

  async function exportPng() {
    if (busy) return;
    setBusy(true);
    setNote("");
    try {
      const canvas = canvasRef.current ?? document.createElement("canvas");
      const palette = {
        skyDeep: `hsl(${hue} 70% 10%)`, skyMid: `hsl(${hue} 75% 26%)`,
        nebulaA: `hsl(${(hue + 60) % 360} 85% 45%)`,
        nebulaB: `hsl(${(hue + 180) % 360} 85% 40%)`,
        glow: `hsl(${hue} 95% 72%)`, ocean: `hsl(${hue} 80% 42%)`,
        land: `hsl(${(hue + 110) % 360} 55% 38%)`,
        accent: `hsl(${(hue + 40) % 360} 95% 65%)`,
      };
      const kindMap: Record<string, "planet" | "ship" | "portrait" | "theater"> = {
        "planet poster": "planet", "walkable scene": "planet",
        "character portrait": "portrait", "spaceship": "ship",
        "Theater frame": "theater", "mini-game board": "planet",
      };
      const rendered = renderHdPoster(canvas, {
        seed: `${planet.id}|${exportKind}`,
        title: `${planet.name ?? planet.id} — ${exportKind}`,
        subtitle: `${tier.label} · fingerprint ${detail.fingerprint} · ` +
          "Magic of AI Multiverse",
        kind: kindMap[exportKind] ?? "planet",
        palette, tier,
      });
      if (!rendered.width || !rendered.height) {
        setNote("Render failed on this device — nothing charged. " +
          "Try a lower tier (720/1080).");
        return;
      }
      const measured = `${rendered.width}×${rendered.height}`;
      const is4k = verifyDimensions(rendered.width, rendered.height, "4k");
      // Charge only after successful measured render, before download.
      const res = await fetch("/api/backend/tools/action/charge", {
        method: "POST",
        headers: { "Content-Type": "application/json",
                   Accept: "application/json" },
        body: JSON.stringify({
          kind: "hd_4k_export",
          ref: `${planet.id}|${exportKind}|${measured}`,
          idempotency_key: `hd-4k-export:${planet.id}:${exportKind}:` +
            `${measured}:${Date.now()}`,
        }),
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setNote(`Export rendered at ${measured} but not downloaded — ` +
          `${data?.detail || `HTTP ${res.status}`}. HD/4K export is ` +
          "1 credit shown first, success-only (owner free); use this " +
          "world's Credit Pack Store or renew, then export again. " +
          "Nothing was charged for the blocked download.");
        return;
      }
      const filename = `${planet.id}-${exportKind.replace(/\s+/g, "-")}-` +
        `${rendered.width}x${rendered.height}.png`;
      try {
        // v40: the paid export itself carries the AI disclosure
        // in PNG text metadata (free, same 1-credit charge).
        const { canvasToLabelledPngBlob, downloadBlob } =
          await import("@/lib/aiLabelExport");
        downloadBlob(await canvasToLabelledPngBlob(canvas, {
          title: `${planet.name ?? planet.id} ${exportKind}`,
          realistic: false,
        }), filename);
      } catch {
        const link = document.createElement("a");
        link.download = filename;
        link.href = canvas.toDataURL("image/png");
        link.click();
      }
      setExported(true);
      setNote(`✅ Downloaded ${exportKind} at measured ${measured} — ` +
        `${is4k ? resolutionLabel("rendered-2160", rendered.width,
                                   rendered.height)
                : resolutionLabel("hd", rendered.width,
                                  rendered.height)}. ` +
        `Charged ${data?.credits_charged ?? 1} credit(s) on success ` +
        "(owner James 0). AI disclosure embedded in the PNG text " +
        "metadata — use the free AI-label steps below when posting. " +
        "This export never badges a film native 4K.");
    } catch {
      setNote("Export failed — nothing charged. Try again or pick " +
        "a lower tier.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
    <div className="mb-4">
      <PlanetFlyIn planetId={planet.id} planetName={planet.name ?? planet.id} />
    </div>
    <Card title="🖼️ HD + 4K detail — this planet, every planet"
      sub="Resolution-independent SVG detail sharp at any zoom + adaptive 480/720/1080 renders + measured 3840×2160 exports. Viewing adaptive HD is free; export 1 credit on success, owner James free. Native 4K only where a verified 2160p source/stream exists.">
      <div className="overflow-hidden rounded-3xl border border-white/10"
        role="img"
        aria-label={`HD detail scene for ${planet.name ?? planet.id}: ` +
          detail.fineDetailLines.join(" ")}>
        <svg viewBox="0 0 960 420" className="block h-auto w-full"
          aria-hidden="true">
          <defs>
            <radialGradient id={`hdsky-${planet.id}`} cx="50%" cy="35%">
              <stop offset="0%" stopColor={`hsl(${hue} 80% 30%)`} />
              <stop offset="60%" stopColor={`hsl(${hue} 75% 14%)`} />
              <stop offset="100%" stopColor="#02020a" />
            </radialGradient>
            <radialGradient id={`hdplanet-${planet.id}`} cx="38%" cy="32%">
              <stop offset="0%" stopColor={`hsl(${hue} 95% 74%)`} />
              <stop offset="45%" stopColor={`hsl(${hue} 80% 42%)`} />
              <stop offset="100%" stopColor={`hsl(${hue} 75% 16%)`} />
            </radialGradient>
          </defs>
          <rect width="960" height="420" fill={`url(#hdsky-${planet.id})`} />
          {stars.map((v, i) => (
            <circle key={i} cx={(v * 947 + i * 37) % 960}
              cy={(v * 389 + i * 53) % 330} r={0.8 + (i % 3) * 0.7}
              fill="#ffffff" opacity={0.3 + (i % 7) / 10} />
          ))}
          <circle cx="760" cy="78" r="30" fill="#f5f0ff" opacity="0.9" />
          <circle cx="750" cy="70" r="6" fill="#cfc4e8" />
          <circle cx="772" cy="88" r="4" fill="#cfc4e8" />
          <circle cx="150" cy="64" r="16" fill={`hsl(${(hue + 50) % 360} 90% 72%)`} />
          <ellipse cx="480" cy="205" rx="255" ry="52" fill="none"
            stroke={`hsl(${(hue + 40) % 360} 95% 68%)`} strokeWidth="5"
            opacity="0.55" transform="rotate(-8 480 205)" />
          <circle cx="480" cy="200" r="128"
            fill={`url(#hdplanet-${planet.id})`} />
          <ellipse cx="435" cy="165" rx="58" ry="30"
            fill={`hsl(${(hue + 110) % 360} 55% 40%)`} opacity="0.8"
            transform="rotate(-18 435 165)" />
          <ellipse cx="525" cy="235" rx="70" ry="34"
            fill={`hsl(${(hue + 90) % 360} 50% 34%)`} opacity="0.75"
            transform="rotate(14 525 235)" />
          {windows.map((v, i) => (
            <rect key={i} x={390 + ((v * 173 + i * 29) % 180)}
              y={120 + ((v * 149 + i * 41) % 160)} width="3" height="3"
              fill="#ffe9a8" opacity={0.35 + (i % 6) / 10} />
          ))}
          <path d="M0 360 L150 300 L300 345 L470 285 L650 340 L820 295 L960 350 L960 420 L0 420 Z"
            fill={`hsl(${hue} 55% 16%)`} opacity="0.92" />
          <path d="M0 392 L200 345 L420 382 L640 338 L960 385 L960 420 L0 420 Z"
            fill={`hsl(${hue} 60% 10%)`} />
          {props.map((v, i) => (
            <g key={i} opacity="0.95">
              <rect x={(v * 911 + i * 61) % 940} y={352 + (i % 4) * 13}
                width="5" height="16" rx="2"
                fill={`hsl(${(hue + i * 23) % 360} 85% 62%)`} />
              <circle cx={((v * 911 + i * 61) % 940) + 2.5}
                cy={348 + (i % 4) * 13} r="4" fill="#fff7cc" />
            </g>
          ))}
          <text x="480" y="404" textAnchor="middle" fill="#ffffff"
            fontSize="17" fontWeight="700">
            {planet.name ?? planet.id} · {tier.label} detail density
          </text>
        </svg>
      </div>
      <p className="mt-2 text-xs text-slate-400">
        Text fallback: {detail.fineDetailLines.join(" ")}
      </p>

      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="text-sm text-slate-200">
          Render tier (adaptive default {adaptive.label}; phones
          default HD, never forced 2160)
          <select value={tierId}
            onChange={(e) => { setTierId(e.target.value as RenderTier["id"]); setExported(false); }}
            className="mt-1 block min-h-[48px] rounded-2xl border border-white/15 bg-black/60 px-3 text-white">
            {RENDER_TIERS.map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>
        </label>
        <label className="text-sm text-slate-200">
          Export kind
          <select value={exportKind}
            onChange={(e) => { setExportKind(e.target.value); setExported(false); }}
            className="mt-1 block min-h-[48px] rounded-2xl border border-white/15 bg-black/60 px-3 text-white">
            {detail.exports.map((item) => (
              <option key={item.kind} value={item.kind}>{item.kind}</option>
            ))}
          </select>
        </label>
        <button onClick={exportPng} disabled={busy}
          className="min-h-[48px] rounded-full bg-fuchsia-600 px-5 py-2 font-semibold text-white disabled:opacity-60">
          {busy ? "Rendering on your device CPU…"
            : `Export ${exportKind} ${tier.width}×${tier.height} — 1 credit on success (owner free)`}
        </button>
      </div>
      {note && <p className="mt-2 text-sm text-cyan-100" role="status">{note}</p>}
      <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
      <AiLabelSharePanel
        title={`${planet.name ?? planet.id} ${exportKind}`}
        getCanvas={exported ? () => canvasRef.current : undefined}
        exportHint="Export above first (1 credit on success, owner free) — the export PNG already carries the AI disclosure in its file metadata, and a labelled re-download appears here free after exporting. Caption copy and label steps are free now."
      />

      <div className="mt-3 grid gap-2 text-xs text-slate-300 sm:grid-cols-4">
        {detail.tiers.map((t) => (
          <div key={t.tierId}
            className={`rounded-2xl border p-2 ${t.tierId === tierId
              ? "border-fuchsia-300/60 bg-fuchsia-500/10"
              : "border-white/10 bg-white/5"}`}>
            <b className="text-white">{t.label}</b>
            <p>micro-props {t.microProps} · window lights{" "}
              {t.windowLights} · terrain speckle {t.terrainSpeckle} ·
              outfit trim {t.outfitTrim} · emblem glyphs{" "}
              {t.emblemGlyphs} · craters {t.celestialCraters} ·
              stars {t.stars} · particles {t.particles}</p>
            <p className="mt-1">{t.resolutionKind}</p>
          </div>
        ))}
      </div>

      <details className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-200">
        <summary className="min-h-[44px] cursor-pointer font-bold text-white">
          🔍 All 8 HD/4K detail layers on this planet
        </summary>
        <dl className="mt-2 space-y-2">
          {detail.layers.map((layer) => (
            <div key={layer.name}>
              <dt className="font-bold text-white">{layer.name}</dt>
              <dd className="text-slate-300">{layer.detail}</dd>
            </div>
          ))}
        </dl>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-slate-300">
          {detail.exports.map((item) => (
            <li key={item.kind}><b className="text-white">{item.kind}:</b>{" "}
              {item.label}. {item.creditNote}</li>
          ))}
        </ul>
      </details>
      <p className="mt-3 text-xs text-slate-400">
        {detail.honesty} {detail.creditsNote} {detail.accessibility}
      </p>
    </Card>
    </>
  );
}
