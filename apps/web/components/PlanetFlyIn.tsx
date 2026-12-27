"use client";
/* Cinematic planet fly-in (v44 Starlight Immersion).
 * CPU canvas: starfield, portal rings, ship lanes, dense layered
 * skyline with lit district windows, parallax depth — seeded per
 * planet so each arrival looks like that world. LOD by phone power;
 * reduced-motion / data-saver get a still frame + text. Preview is
 * free; this is a visual arrival, never a charge or a travel gate.
 * Honest limit: browser CPU rendering, not film photoreal CGI. */
import { useCallback, useEffect, useRef, useState } from "react";
import { immersionTier, seededRand } from "@/lib/starlightV44";

export default function PlanetFlyIn({ planetId, planetName }: { planetId: string; planetName: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [tierLabel, setTierLabel] = useState("balanced");

  const draw = useCallback((t: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const W = canvas.width, H = canvas.height;
    const tier = immersionTier();
    const rand = seededRand(planetId + planetName);
    // deep space
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#070318"); sky.addColorStop(0.55, "#160b3d"); sky.addColorStop(1, "#2b1055");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // nebula glows
    for (let i = 0; i < 4; i++) {
      const x = rand() * W, y = rand() * H * 0.6, r = 60 + rand() * 130;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const hues = [265, 210, 320, 190];
      g.addColorStop(0, `hsla(${hues[i]},90%,65%,.28)`); g.addColorStop(1, "transparent");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    // stars with parallax drift
    for (let i = 0; i < tier.stars; i++) {
      const x = (rand() * W + t * (2 + rand() * 6)) % W;
      const y = rand() * H * 0.75;
      ctx.fillStyle = `rgba(255,255,255,${0.35 + rand() * 0.65})`;
      ctx.fillRect(x, y, rand() < 0.12 ? 2.4 : 1.3, rand() < 0.12 ? 2.4 : 1.3);
    }
    // portal rings
    for (let i = 0; i < 3; i++) {
      const cx = W * (0.22 + i * 0.28), cy = H * (0.3 + (i % 2) * 0.14);
      const r = 26 + i * 10 + Math.sin(t * 1.6 + i) * 3;
      ctx.strokeStyle = `hsla(${190 + i * 55},95%,70%,.9)`;
      ctx.lineWidth = 3; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      ctx.shadowBlur = 0;
    }
    // ship lanes
    for (let i = 0; i < tier.ships; i++) {
      const laneY = H * (0.18 + rand() * 0.4);
      const speed = 30 + rand() * 70;
      const x = ((rand() * W + t * speed) % (W + 60)) - 30;
      ctx.strokeStyle = "rgba(125,211,252,.55)"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x - 26, laneY); ctx.lineTo(x, laneY); ctx.stroke();
      ctx.fillStyle = "#e0f2fe";
      ctx.beginPath(); ctx.moveTo(x, laneY - 3); ctx.lineTo(x + 9, laneY); ctx.lineTo(x, laneY + 3); ctx.closePath(); ctx.fill();
    }
    // layered skylines (far → near), lit district windows
    const layers = [
      { base: 0.78, hMax: 0.34, color: "#1e1450", win: "rgba(165,180,252,.8)" },
      { base: 0.88, hMax: 0.44, color: "#150d3d", win: "rgba(103,232,249,.9)" },
      { base: 1.0, hMax: 0.56, color: "#0b0626", win: "rgba(251,191,36,.95)" },
    ];
    layers.forEach((layer, li) => {
      const n = Math.round(tier.buildings / (3 - li));
      let x = -10;
      for (let i = 0; i < n && x < W + 10; i++) {
        const bw = 14 + rand() * 30;
        const bh = H * layer.hMax * (0.35 + rand() * 0.65);
        const by = H * layer.base - bh;
        ctx.fillStyle = layer.color;
        ctx.fillRect(x, by, bw, bh + H * 0.05);
        if (rand() < 0.4) { // spire / antenna beacon
          ctx.fillRect(x + bw / 2 - 1, by - 12 - rand() * 14, 2, 14);
          ctx.fillStyle = "#f472b6"; ctx.beginPath();
          ctx.arc(x + bw / 2, by - 14 - rand() * 12, 2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = layer.win;
        const cols = Math.max(1, Math.floor(bw / 7));
        const rows = Math.max(1, Math.floor(bh / 11));
        for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
          if (rand() < 0.42) ctx.fillRect(x + 3 + c * 7, by + 5 + r * 11, 2.6, 3.6);
        }
        x += bw + 2 + rand() * 8;
      }
    });
    // drifting glow particles
    for (let i = 0; i < tier.particles; i++) {
      const x = (rand() * W + Math.sin(t + i) * 8 + W) % W;
      const y = (rand() * H + t * (4 + rand() * 9)) % H;
      ctx.fillStyle = `hsla(${200 + rand() * 140},95%,75%,.7)`;
      ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill();
    }
  }, [planetId, planetName]);

  useEffect(() => {
    setTierLabel(immersionTier().label);
    draw(0); // still arrival frame first — free preview, no autoplay motion
  }, [draw]);

  const play = () => {
    if (playing) {
      cancelAnimationFrame(rafRef.current);
      setPlaying(false);
      draw(0);
      return;
    }
    setPlaying(true);
    const start = performance.now();
    const step = (now: number) => {
      const t = (now - start) / 1000;
      draw(t);
      if (t < 6) rafRef.current = requestAnimationFrame(step);
      else { setPlaying(false); draw(6); }
    };
    rafRef.current = requestAnimationFrame(step);
  };
  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  return (
    <section aria-label={`Cinematic fly-in arrival for ${planetName}`} className="glass overflow-hidden rounded-3xl">
      <div className="relative">
        <canvas ref={canvasRef} width={960} height={420} className="block h-auto w-full"
          role="img" aria-label={`Glowing skyline of ${planetName} with portal rings, ship lanes and lit district windows`} />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-4 pt-10">
          <p className="text-xs uppercase tracking-widest text-cyan-200">✨ Starlight arrival · {tierLabel} detail</p>
          <p className="text-lg font-bold text-white">Flying into {planetName}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 p-3">
        <button type="button" onClick={play} aria-pressed={playing}
          className="btn-primary min-h-[44px] px-4 py-2 text-sm">
          {playing ? "⏸ Stop fly-in" : "▶ Play 6-second fly-in (free)"}
        </button>
        <p className="text-xs text-slate-400">
          Dense skyline, portal rings and ship lanes rendered on your device CPU, scaled to your phone.
          Reduced-motion and data-saver get the still arrival. Preview free — entering and actions follow normal credits, owner free.
        </p>
      </div>
    </section>
  );
}
