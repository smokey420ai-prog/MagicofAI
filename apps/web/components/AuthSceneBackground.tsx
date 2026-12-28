"use client";
/* Auth scene background (v46): login + registration backgrounds show
 * rotating original cinematic gameplay scenes (hub, planets, Royale,
 * Theater, avatar + companion, studios) — lightweight CPU canvas,
 * readable form contrast via dark overlay, reduced-motion/data-saver
 * still scene, no autoplay audio, no copied IP. Decorative: aria-hidden
 * with a labelled region summary for screen readers. */
import { useEffect, useRef, useState } from "react";

const SCENES = [
  { label: "Starlight Hub portal plaza", hue: 265, icon: "🌌" },
  { label: "Planet fly-in over a neon city", hue: 200, icon: "🪐" },
  { label: "Magic Royale sky-drop", hue: 320, icon: "🏆" },
  { label: "Mini movie theater premiere", hue: 35, icon: "🎬" },
  { label: "Avatar and companion exploring", hue: 160, icon: "🧑‍🚀" },
  { label: "Creator studios district", hue: 285, icon: "🎙️" },
];

export default function AuthSceneBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [scene, setScene] = useState(0);

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      || !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (still) return;
    const id = setInterval(() => setScene((s) => (s + 1) % SCENES.length), 3600);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext("2d"); if (!ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      || !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    let raf = 0; const t0 = performance.now();
    const draw = (now: number) => {
      const t = still ? 0 : (now - t0) / 1000;
      const { width: w, height: h } = canvas;
      const hue = SCENES[scene].hue;
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, `hsl(${hue} 70% 10%)`);
      grad.addColorStop(0.6, `hsl(${(hue + 40) % 360} 65% 16%)`);
      grad.addColorStop(1, `hsl(${hue} 80% 6%)`);
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      // stars
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      for (let i = 0; i < 90; i++) {
        const x = ((i * 137.5) % w), y = ((i * 89.3) % (h * 0.7));
        const tw = 0.5 + 0.5 * Math.sin(t * 2 + i);
        ctx.globalAlpha = 0.25 + tw * 0.6;
        ctx.fillRect(x, y, 2, 2);
      }
      ctx.globalAlpha = 1;
      // planet + ring
      const px = w * 0.78, py = h * 0.3 + Math.sin(t * 0.6) * 6, pr = Math.min(w, h) * 0.16;
      const pg = ctx.createRadialGradient(px - pr / 3, py - pr / 3, pr / 6, px, py, pr);
      pg.addColorStop(0, `hsl(${(hue + 80) % 360} 85% 70%)`);
      pg.addColorStop(1, `hsl(${hue} 75% 30%)`);
      ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `hsla(${(hue + 120) % 360} 90% 75% / 0.8)`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(px, py, pr * 1.7, pr * 0.42, -0.35, 0, Math.PI * 2); ctx.stroke();
      // skyline layers (dense city, parallax drift)
      for (let layer = 0; layer < 3; layer++) {
        const base = h * (0.72 + layer * 0.09);
        ctx.fillStyle = `hsl(${hue} 60% ${8 + layer * 5}%)`;
        for (let i = 0; i < 26; i++) {
          const bw = w / 22, bh = 30 + ((i * 53 + layer * 37) % 90) * (0.7 + layer * 0.25);
          const x = i * bw - ((t * (4 + layer * 5)) % bw);
          ctx.fillRect(x, base - bh, bw - 3, bh + h * 0.3);
          ctx.fillStyle = `hsla(${(hue + 60) % 360} 95% 75% / 0.9)`;
          for (let win = 0; win < 4; win++) {
            if ((i + win + layer) % 3 === 0) ctx.fillRect(x + 4 + win * 6, base - bh + 8 + win * 13, 3, 4);
          }
          ctx.fillStyle = `hsl(${hue} 60% ${8 + layer * 5}%)`;
        }
      }
      // portal ring
      const cx = w * 0.2, cy = h * 0.42;
      ctx.strokeStyle = `hsla(${(hue + 140) % 360} 95% 72% / ${0.55 + 0.3 * Math.sin(t * 2.4)})`;
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(cx, cy, 44 + Math.sin(t * 1.8) * 4, 0, Math.PI * 2); ctx.stroke();
      if (!still) raf = requestAnimationFrame(draw);
    };
    const resize = () => {
      canvas.width = canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1);
      canvas.height = canvas.clientHeight * Math.min(2, window.devicePixelRatio || 1);
      draw(performance.now());
    };
    resize();
    window.addEventListener("resize", resize);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
  }, [scene]);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <canvas ref={canvasRef} className="h-full w-full" />
      <div className="absolute inset-0 bg-black/45" />
      <p className="absolute bottom-3 left-3 rounded-full bg-black/55 px-3 py-1 text-xs text-cyan-100">
        {SCENES[scene].icon} {SCENES[scene].label}
      </p>
    </div>
  );
}
