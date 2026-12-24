"use client";
/* GalaxyCanvas (v28 Detail + Graphics, Dec 23, 2026).
 * Original CPU canvas galaxy: spiral starfield, orbiting mixed
 * planets, portal rings and spaceship lanes. Device-power
 * scaling (cores / data-saver / reduced-motion), pause control,
 * static frame under reduced motion, and a text list fallback so
 * the visual never carries information alone. No GPU/WebGL
 * requirement, no external assets, no autoplay audio. */
import { useEffect, useRef, useState } from "react";

export interface GalaxyNode {
  name: string;
  cls: string;
  hue: number;
  href?: string;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export default function GalaxyCanvas({
  nodes, title = "Mixed galaxy — app, movie, game and TV planets together",
}: {
  nodes: GalaxyNode[];
  title?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [paused, setPaused] = useState(false);
  const [quality, setQuality] = useState<"auto" | "fast" | "rich">("auto");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const conn = (navigator as Navigator & {
      connection?: { saveData?: boolean };
    }).connection;
    const cores = navigator.hardwareConcurrency || 4;
    const tier = quality === "rich" ? 2
      : quality === "fast" || conn?.saveData || cores <= 4 ? 0 : 1;
    const starCount = [70, 150, 260][tier];
    const dpr = Math.min(window.devicePixelRatio || 1, tier === 0 ? 1 : 2);
    let raf = 0;
    let t = 0;
    let alive = true;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(320, Math.round(rect.width * dpr));
      canvas.height = Math.round(340 * dpr);
    };
    resize();
    window.addEventListener("resize", resize);

    const stars = Array.from({ length: starCount }, (_, i) => {
      const h = hash(`galaxy-star|${i}`);
      return {
        a: (h % 628) / 100,
        r: 0.06 + ((h >> 4) % 100) / 115,
        s: 0.6 + ((h >> 8) % 10) / 6,
        hue: [210, 265, 320, 45, 175][h % 5],
      };
    });
    const planets = nodes.slice(0, 18).map((n, i) => {
      const h = hash(`galaxy-node|${n.name}|${i}`);
      return {
        ...n,
        orbit: 0.22 + (i % 5) * 0.16 + ((h >> 3) % 10) / 220,
        angle: (h % 628) / 100,
        speed: 0.008 + ((h >> 6) % 10) / 900,
        size: 7 + ((h >> 9) % 9),
      };
    });

    const draw = () => {
      const W = canvas.width, H = canvas.height;
      const cx = W / 2, cy = H / 2;
      const R = Math.min(W, H) * 0.48;
      const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, R * 1.5);
      bg.addColorStop(0, "#24104f");
      bg.addColorStop(0.45, "#0d0a2e");
      bg.addColorStop(1, "#02020a");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      // nebula arms
      for (let arm = 0; arm < 3; arm++) {
        ctx.beginPath();
        for (let i = 0; i <= 60; i++) {
          const p = i / 60;
          const a = arm * 2.1 + p * 3.4 + t * 0.01;
          const rr = R * (0.08 + p * 0.92);
          const x = cx + Math.cos(a) * rr;
          const y = cy + Math.sin(a) * rr * 0.62;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = ["rgba(168,85,247,0.20)", "rgba(34,211,238,0.16)",
          "rgba(217,70,239,0.15)"][arm];
        ctx.lineWidth = R * 0.11;
        ctx.lineCap = "round";
        ctx.stroke();
      }
      // stars
      for (const s of stars) {
        const a = s.a + t * 0.004 * (1.1 - s.r);
        const x = cx + Math.cos(a) * R * s.r * 1.55;
        const y = cy + Math.sin(a) * R * s.r;
        ctx.beginPath();
        ctx.arc(x, y, s.s * dpr, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${s.hue} 90% 84% / 0.85)`;
        ctx.fill();
      }
      // center sun / Starquest heart
      const sun = ctx.createRadialGradient(cx, cy, 2, cx, cy, R * 0.2);
      sun.addColorStop(0, "rgba(255,240,190,1)");
      sun.addColorStop(0.35, "rgba(251,191,36,0.85)");
      sun.addColorStop(1, "rgba(251,191,36,0)");
      ctx.fillStyle = sun;
      ctx.beginPath(); ctx.arc(cx, cy, R * 0.2, 0, Math.PI * 2); ctx.fill();
      // orbits + lanes + planets
      for (const p of planets) {
        ctx.beginPath();
        ctx.ellipse(cx, cy, R * p.orbit * 1.5, R * p.orbit, 0, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(255,255,255,0.14)";
        ctx.setLineDash([3 * dpr, 7 * dpr]);
        ctx.lineWidth = dpr;
        ctx.stroke();
        ctx.setLineDash([]);
        const a = p.angle + t * p.speed;
        const x = cx + Math.cos(a) * R * p.orbit * 1.5;
        const y = cy + Math.sin(a) * R * p.orbit;
        const grad = ctx.createRadialGradient(
          x - p.size * dpr * 0.35, y - p.size * dpr * 0.35, 1,
          x, y, p.size * dpr);
        grad.addColorStop(0, `hsl(${p.hue} 95% 84%)`);
        grad.addColorStop(0.55, `hsl(${p.hue} 85% 52%)`);
        grad.addColorStop(1, `hsl(${p.hue} 80% 22%)`);
        ctx.beginPath();
        ctx.arc(x, y, p.size * dpr, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.55)";
        ctx.lineWidth = dpr;
        ctx.stroke();
        if (tier > 0) {
          ctx.fillStyle = "rgba(255,255,255,0.92)";
          ctx.font = `${Math.max(10, 10 * dpr)}px system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.fillText(p.name.slice(0, 22), x, y + p.size * dpr + 13 * dpr);
        }
      }
      // portal ring
      ctx.beginPath();
      ctx.arc(W * 0.88, H * 0.2, R * 0.11, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(103,232,249,0.9)";
      ctx.lineWidth = 3 * dpr;
      ctx.setLineDash([9 * dpr, 7 * dpr]);
      ctx.lineDashOffset = -t * 0.6;
      ctx.stroke();
      ctx.setLineDash([]);
    };

    const loop = () => {
      if (!alive) return;
      draw();
      if (!reduced && !paused) {
        t += 1;
        raf = requestAnimationFrame(loop);
      }
    };
    loop();
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [nodes, paused, quality]);

  return (
    <figure className="overflow-hidden rounded-3xl border border-white/10 bg-black/50">
      <canvas ref={canvasRef} role="img"
        aria-label={`${title}. ${nodes.length} sample planets orbit the center: ` +
          nodes.slice(0, 8).map((n) => `${n.name} (${n.cls})`).join(", ") + "."}
        className="block h-[340px] w-full" />
      <figcaption className="flex flex-wrap items-center gap-2 p-3 text-xs text-slate-300">
        <button type="button" onClick={() => setPaused((p) => !p)}
          aria-pressed={paused}
          className="min-h-[44px] rounded-full border border-white/20 px-3 font-semibold text-white">
          {paused ? "▶ Resume galaxy" : "⏸ Pause galaxy"}
        </button>
        <label className="flex items-center gap-1">
          Graphics
          <select value={quality}
            onChange={(e) => setQuality(e.target.value as typeof quality)}
            className="min-h-[44px] rounded-full border border-white/20 bg-slate-900 px-2 text-white">
            <option value="auto">Auto (device power)</option>
            <option value="fast">Fast / battery saver</option>
            <option value="rich">Rich detail</option>
          </select>
        </label>
        <span>
          Original CPU canvas galaxy · no GPU required · reduced-motion and
          data-saver respected · planet list below carries the same information.
        </span>
      </figcaption>
      <ul className="flex flex-wrap gap-1.5 px-3 pb-3 text-[11px] text-slate-300"
        aria-label="Planets shown in the galaxy visual">
        {nodes.slice(0, 18).map((n, i) => (
          <li key={`${n.name}-${i}`} className="rounded-full bg-white/10 px-2 py-0.5">
            {n.href
              ? <a className="text-cyan-200 hover:underline" href={n.href}>{n.name}</a>
              : n.name}
            {" "}· {n.cls}
          </li>
        ))}
      </ul>
    </figure>
  );
}
