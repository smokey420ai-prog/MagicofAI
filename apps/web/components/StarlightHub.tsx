"use client";
/* Starlight Hub plaza (v44 Starlight Immersion) — walkable
 * neon-galaxy hub with portal districts. Avatar glow-trail identity,
 * tap/WASD/arrow/button movement, portal cards as real links (step
 * through = open that world). Walking and previews free; actions
 * inside worlds follow normal credits, owner James 0. Original
 * Magic look; CPU canvas LOD by phone power, reduced-motion still. */
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";

/* v45: cinematic extras (letterbox, opt-in on-device scoreboard,
 * artifacts, garage/workshop, Creator Archive), lazy at hub bottom. */
const CinematicExtras = dynamic(
  () => import("@/components/CinematicExtras"),
  { ssr: false });
/* v45: VR experience panel (honest WebXR + phone-browser look-around),
 * lazy so the hub plaza paints first. */
const VrExperiencePanel = dynamic(
  () => import("@/components/VrExperiencePanel"),
  { ssr: false });
import {
  PORTAL_DISTRICTS, GLOW_IDENTITIES, GLOW_STORAGE_KEY,
  glowColor, immersionTier, loadGlow, seededRand, type GlowId,
} from "@/lib/starlightV44";
import HiddenMoonsKeyRing from "@/components/HiddenMoonsKeyRing";

export default function StarlightHub() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const posRef = useRef({ x: 50, y: 58 });
  const trailRef = useRef<{ x: number; y: number; a: number }[]>([]);
  const keysRef = useRef<Set<string>>(new Set());
  const [glow, setGlow] = useState<GlowId>("violet");
  const [near, setNear] = useState<string | null>(null);
  const [tierLabel, setTierLabel] = useState("balanced");

  useEffect(() => { setGlow(loadGlow()); setTierLabel(immersionTier().label); }, []);

  const pickGlow = (id: GlowId) => {
    setGlow(id);
    try { window.localStorage.setItem(GLOW_STORAGE_KEY, id); } catch { /* ignore */ }
  };

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const W = canvas.width, H = canvas.height;
    const tier = immersionTier();
    const rand = seededRand("starlight-hub-plaza");
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#050214"); sky.addColorStop(0.6, "#170b42"); sky.addColorStop(1, "#241056");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < tier.stars; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.3 + rand() * 0.7})`;
      ctx.fillRect(rand() * W, rand() * H * 0.7, 1.4, 1.4);
    }
    // distant skyline ring
    let x = 0;
    while (x < W) {
      const bw = 18 + rand() * 34, bh = 40 + rand() * 120;
      ctx.fillStyle = "#120a38"; ctx.fillRect(x, H * 0.72 - bh, bw, bh);
      ctx.fillStyle = "rgba(103,232,249,.85)";
      for (let r = 0; r < bh / 12; r++) if (rand() < 0.5)
        ctx.fillRect(x + 4 + rand() * (bw - 8), H * 0.72 - bh + 6 + r * 12, 2.4, 3.4);
      x += bw + 3;
    }
    // plaza floor with neon grid
    ctx.fillStyle = "#0d0730"; ctx.fillRect(0, H * 0.72, W, H * 0.28);
    ctx.strokeStyle = "rgba(167,139,250,.35)"; ctx.lineWidth = 1;
    for (let i = 0; i <= 12; i++) {
      ctx.beginPath(); ctx.moveTo((W / 12) * i, H * 0.72);
      ctx.lineTo(W / 2 + ((W / 12) * i - W / 2) * 1.7, H); ctx.stroke();
    }
    for (let i = 0; i < 5; i++) {
      const y = H * (0.75 + i * 0.06);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    // portal districts
    const t = performance.now() / 1000;
    for (const d of PORTAL_DISTRICTS) {
      const px = (d.x / 100) * W, py = (d.y / 100) * H;
      const r = 30 + Math.sin(t * 2 + d.hue) * 2.5;
      ctx.strokeStyle = `hsl(${d.hue} 95% 70%)`; ctx.lineWidth = 3.5;
      ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = `hsla(${d.hue},95%,80%,.55)`; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(px, py, r * 0.72, t, t + Math.PI * 1.5); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.font = "22px serif"; ctx.textAlign = "center";
      ctx.fillText(d.icon, px, py + 8);
      ctx.font = "600 11px system-ui"; ctx.fillStyle = "#e2e8f0";
      ctx.fillText(d.name, px, py + r + 16);
    }
    // glow trail + avatar
    const color = glowColor(glow);
    for (const p of trailRef.current) {
      ctx.fillStyle = color; ctx.globalAlpha = p.a * 0.5;
      ctx.beginPath(); ctx.arc((p.x / 100) * W, (p.y / 100) * H, 7 * p.a + 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const ax = (posRef.current.x / 100) * W, ay = (posRef.current.y / 100) * H;
    ctx.shadowColor = color; ctx.shadowBlur = 22;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(ax, ay - 14, 9, 0, Math.PI * 2); ctx.fill(); // head
    ctx.beginPath(); ctx.ellipse(ax, ay + 8, 8, 13, 0, 0, Math.PI * 2); ctx.fill(); // body
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#fff"; ctx.font = "600 11px system-ui"; ctx.textAlign = "center";
    ctx.fillText("You", ax, ay - 30);
  }, [glow]);

  useEffect(() => {
    let raf = 0;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const step = () => {
      const keys = keysRef.current;
      const sp = 0.55;
      let moved = false;
      if (keys.has("arrowleft") || keys.has("a")) { posRef.current.x -= sp; moved = true; }
      if (keys.has("arrowright") || keys.has("d")) { posRef.current.x += sp; moved = true; }
      if (keys.has("arrowup") || keys.has("w")) { posRef.current.y -= sp; moved = true; }
      if (keys.has("arrowdown") || keys.has("s")) { posRef.current.y += sp; moved = true; }
      posRef.current.x = Math.max(3, Math.min(97, posRef.current.x));
      posRef.current.y = Math.max(8, Math.min(96, posRef.current.y));
      if (moved) trailRef.current.push({ ...posRef.current, a: 1 });
      trailRef.current = trailRef.current
        .map((p) => ({ ...p, a: p.a - 0.03 })).filter((p) => p.a > 0).slice(-42);
      const nearD = PORTAL_DISTRICTS.find((d) =>
        Math.hypot(d.x - posRef.current.x, d.y - posRef.current.y) < 9);
      setNear(nearD ? nearD.id : null);
      draw();
      raf = requestAnimationFrame(step);
    };
    if (reduced) { draw(); return; }
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [draw]);

  const move = (dx: number, dy: number) => {
    posRef.current.x = Math.max(3, Math.min(97, posRef.current.x + dx));
    posRef.current.y = Math.max(8, Math.min(96, posRef.current.y + dy));
    trailRef.current.push({ ...posRef.current, a: 1 });
    draw();
  };

  const onTap = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    posRef.current.x = ((e.clientX - rect.left) / rect.width) * 100;
    posRef.current.y = ((e.clientY - rect.top) / rect.height) * 100;
    trailRef.current.push({ ...posRef.current, a: 1 });
    draw();
  };

  const nearDistrict = PORTAL_DISTRICTS.find((d) => d.id === near);

  return (
    <div className="space-y-4">
      <section aria-label="Starlight Hub walkable plaza" className="glass overflow-hidden rounded-3xl">
        <div className="p-4 pb-2">
          <h1 className="text-2xl font-extrabold text-white">✨ Starlight Hub</h1>
          <p className="mt-1 text-sm text-slate-300">
            Walk the neon-galaxy plaza and step through portal districts into planets, flagships,
            studios and home. Walking and previews are free — actions inside worlds show their
            credit cost first, success-only, owner James free. Detail tier: {tierLabel}.
          </p>
        </div>
        <canvas ref={canvasRef} width={960} height={560} onClick={onTap} tabIndex={0}
          role="application"
          aria-label="Walkable Starlight Hub plaza. Use arrow keys or W A S D to walk, tap to move, then use the portal district links below to step through."
          onKeyDown={(e) => { keysRef.current.add(e.key.toLowerCase()); if (e.key.startsWith("Arrow")) e.preventDefault(); }}
          onKeyUp={(e) => keysRef.current.delete(e.key.toLowerCase())}
          className="block h-auto w-full cursor-pointer focus:outline-none focus:ring-2 focus:ring-cyan-300" />
        <div className="flex flex-wrap items-center gap-2 p-3">
          <div className="flex gap-1" role="group" aria-label="Walk controls">
            <button type="button" aria-label="Walk left" onClick={() => move(-4, 0)} className="btn-ghost min-h-[44px] min-w-[44px] px-3">←</button>
            <button type="button" aria-label="Walk up" onClick={() => move(0, -4)} className="btn-ghost min-h-[44px] min-w-[44px] px-3">↑</button>
            <button type="button" aria-label="Walk down" onClick={() => move(0, 4)} className="btn-ghost min-h-[44px] min-w-[44px] px-3">↓</button>
            <button type="button" aria-label="Walk right" onClick={() => move(4, 0)} className="btn-ghost min-h-[44px] min-w-[44px] px-3">→</button>
          </div>
          {nearDistrict ? (
            <Link href={nearDistrict.href} className="btn-primary min-h-[44px] px-4 py-2 text-sm">
              Step through: {nearDistrict.icon} {nearDistrict.name}
            </Link>
          ) : (
            <span className="text-xs text-slate-400">Walk to a glowing portal, tap the plaza, or use the district links below.</span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 px-4 pb-4">
          <span className="text-sm font-semibold text-white">Your glow identity:</span>
          {GLOW_IDENTITIES.map((g) => (
            <button key={g.id} type="button" onClick={() => pickGlow(g.id)} aria-pressed={glow === g.id}
              className="min-h-[44px] rounded-full border px-3 py-1 text-xs font-semibold text-white"
              style={{ borderColor: g.color, background: glow === g.id ? g.color + "44" : "transparent", boxShadow: glow === g.id ? `0 0 14px ${g.color}` : "none" }}>
              <span aria-hidden style={{ color: g.color }}>●</span> {g.name}
            </button>
          ))}
          <span className="text-xs text-slate-400">Glow trail follows your avatar here and marks your signature style. Free, saved on this device.</span>
        </div>
      </section>

      <HiddenMoonsKeyRing />

      <section aria-label="Portal districts" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {PORTAL_DISTRICTS.map((d) => (
          <Link key={d.id} href={d.href}
            className="glass group rounded-3xl p-4 transition hover:-translate-y-0.5"
            style={{ boxShadow: `0 0 22px hsla(${d.hue},90%,65%,.22)` }}>
            <div aria-hidden className="grid h-14 w-14 place-items-center rounded-full border-2 text-2xl"
              style={{ borderColor: `hsl(${d.hue} 95% 70%)`, boxShadow: `0 0 18px hsla(${d.hue},95%,70%,.65)` }}>
              {d.icon}
            </div>
            <h2 className="mt-2 font-semibold text-white group-hover:underline">{d.name}</h2>
            <p className="mt-1 text-sm text-slate-400">{d.blurb}</p>
            <p className="mt-2 text-xs font-semibold text-cyan-200">Step through →</p>
          </Link>
        ))}
      </section>
      <p className="text-xs text-slate-500">
        Starlight Immersion is an original Magic of AI Multiverse look — dense, glowing, planet-hopping
        game-world feeling rendered on your device CPU, scaled to your phone. It is not film photoreal CGI,
        and no film names, characters or scenes are copied. Exact 1,000,153 base planets unchanged.
      </p>
      <VrExperiencePanel />
      <CinematicExtras />
    </div>
  );
}
