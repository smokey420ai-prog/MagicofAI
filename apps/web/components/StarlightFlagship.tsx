"use client";
/* Original Starlight flagship scene (v44): Comet Circuit race world
 * and Aurora Drift zero-g club. Canvas scene with glow identity,
 * cast, quests, mini-game hooks into existing playable systems.
 * Inside exact 1,000,153 — no count inflation. Preview free;
 * actions follow normal credits, owner James 0. */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { immersionTier, loadGlow, glowColor, seededRand } from "@/lib/starlightV44";
import HiddenMoonsKeyRing from "@/components/HiddenMoonsKeyRing";

interface Props {
  kind: "race" | "club";
  name: string;
  tagline: string;
  cast: { name: string; role: string; line: string }[];
  quests: string[];
}

export default function StarlightFlagship({ kind, name, tagline, cast, quests }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [glow, setGlow] = useState("#a78bfa");
  useEffect(() => { setGlow(glowColor(loadGlow())); }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const W = canvas.width, H = canvas.height;
    const tier = immersionTier();
    const rand = seededRand(name);
    let raf = 0;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const draw = (t: number) => {
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#060218"); sky.addColorStop(1, kind === "race" ? "#0b2a3d" : "#2a0b3d");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < tier.stars; i++) {
        ctx.fillStyle = `rgba(255,255,255,${0.3 + rand() * 0.7})`;
        ctx.fillRect(rand() * W, rand() * H * 0.8, 1.4, 1.4);
      }
      if (kind === "race") {
        // ring gates receding to horizon + neon track
        for (let i = 0; i < 6; i++) {
          const p = i / 6;
          const cx = W / 2 + Math.sin(p * 4 + t * 0.4) * 60 * p;
          const cy = H * (0.32 + p * 0.4);
          const r = 26 + p * 120;
          ctx.strokeStyle = `hsla(${160 + i * 22},95%,68%,.95)`;
          ctx.lineWidth = 3 + p * 4;
          ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 18;
          ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "rgba(34,211,238,.8)"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(W * 0.42, H); ctx.lineTo(W * 0.49, H * 0.55); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(W * 0.58, H); ctx.lineTo(W * 0.51, H * 0.55); ctx.stroke();
        // comet sleds with glow trails
        for (let i = 0; i < 4; i++) {
          const x = W * (0.3 + i * 0.14) + Math.sin(t * 1.4 + i * 2) * 16;
          const y = H * (0.62 + (i % 2) * 0.14);
          const c = ["#22d3ee", "#f472b6", "#fbbf24", glow][i];
          ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.shadowColor = c; ctx.shadowBlur = 14;
          ctx.beginPath(); ctx.moveTo(x - 52, y + 8); ctx.quadraticCurveTo(x - 20, y - 4, x, y); ctx.stroke();
          ctx.fillStyle = c;
          ctx.beginPath(); ctx.ellipse(x + 8, y, 13, 5, -0.15, 0, Math.PI * 2); ctx.fill();
        }
        ctx.shadowBlur = 0;
      } else {
        // aurora ribbons + floating lanterns + dance sphere
        for (let b = 0; b < 4; b++) {
          ctx.beginPath();
          for (let x = 0; x <= W; x += 14) {
            const y = H * (0.16 + b * 0.09) + Math.sin(x / 90 + t * 0.7 + b * 1.7) * 22;
            if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = `hsla(${140 + b * 55},95%,70%,.55)`;
          ctx.lineWidth = 13 - b * 2; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 20;
          ctx.stroke();
        }
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "rgba(244,114,182,.85)"; ctx.lineWidth = 3;
        ctx.shadowColor = "#f472b6"; ctx.shadowBlur = 18;
        ctx.beginPath(); ctx.arc(W / 2, H * 0.62, 92, 0, Math.PI * 2); ctx.stroke();
        ctx.shadowBlur = 0;
        for (let i = 0; i < 26; i++) {
          const a = rand() * Math.PI * 2 + t * 0.12;
          const rr = 40 + rand() * 150;
          const x = W / 2 + Math.cos(a) * rr * 1.5;
          const y = H * 0.62 + Math.sin(a) * rr * 0.55 + Math.sin(t + i) * 5;
          ctx.fillStyle = `hsla(${280 + rand() * 80},95%,78%,.95)`;
          ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12;
          ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
        }
        ctx.shadowBlur = 0;
        // drifting dancers
        for (let i = 0; i < 6; i++) {
          const x = W * (0.28 + i * 0.09) + Math.sin(t * 0.8 + i * 2.1) * 12;
          const y = H * 0.62 + Math.cos(t * 0.6 + i * 1.6) * 26;
          const c = ["#a78bfa", "#22d3ee", "#f472b6", "#34d399", "#fbbf24", glow][i];
          ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = 14;
          ctx.beginPath(); ctx.arc(x, y - 9, 5.5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(x, y + 6, 5, 9, Math.sin(t + i) * 0.4, 0, Math.PI * 2); ctx.fill();
        }
        ctx.shadowBlur = 0;
      }
    };
    if (reduced) { draw(0); return; }
    const start = performance.now();
    const step = (now: number) => { draw((now - start) / 1000); raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [kind, name, glow]);

  return (
    <div className="space-y-4">
      <section className="glass overflow-hidden rounded-3xl">
        <div className="relative">
          <canvas ref={canvasRef} width={960} height={460} className="block h-auto w-full" role="img"
            aria-label={kind === "race"
              ? "Comet Circuit: glowing ring gates over a neon anti-grav track with comet sleds trailing light"
              : "Aurora Drift Club: aurora ribbons, floating lanterns and dancers drifting in a glowing sphere"} />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-4 pt-12">
            <p className="text-xs uppercase tracking-widest text-cyan-200">✨ Starlight flagship · inside the exact 1,000,153</p>
            <h1 className="text-3xl font-extrabold text-white">{kind === "race" ? "🏁" : "🪩"} {name}</h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-200">{tagline}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 p-4">
          <Link href="/starlight-hub" className="btn-ghost min-h-[44px] px-4 py-2 text-sm">← Starlight Hub</Link>
          <Link href="/planets" className="btn-ghost min-h-[44px] px-4 py-2 text-sm">🪐 Planet Browser</Link>
          <Link href={kind === "race" ? "/magic-royale" : "/magic-theater-planet"} className="btn-primary min-h-[44px] px-4 py-2 text-sm">
            {kind === "race" ? "👑 Race friends in Magic Royale" : "🎬 Watch party at Magic Theater"}
          </Link>
        </div>
        <p className="px-4 pb-4 text-xs text-slate-400">
          Preview and walking are free. Quests, games and actions show their credit cost first and charge
          only on success — owner James always 0. Original Magic world; rendered on your device CPU,
          scaled to your phone, still frame under reduced-motion.
        </p>
      </section>

      <section aria-label={`${name} cast`} className="grid gap-3 sm:grid-cols-3">
        {cast.map((c) => (
          <article key={c.name} className="glass rounded-3xl p-4">
            <h2 className="font-semibold text-white">{c.name}</h2>
            <p className="text-xs uppercase tracking-wide text-cyan-200">{c.role}</p>
            <p className="mt-2 text-sm italic text-slate-300">“{c.line}”</p>
          </article>
        ))}
      </section>

      <section aria-label={`${name} quests`} className="glass rounded-3xl p-4">
        <h2 className="font-semibold text-white">Quests here</h2>
        <ul className="mt-2 space-y-2 text-sm text-slate-300">
          {quests.map((q) => <li key={q}>✨ {q}</li>)}
        </ul>
        <p className="mt-3 text-xs text-slate-400">
          Every quest feeds the Three Hidden Moons arc with clues and echoes — locations never revealed,
          rewards claim-once, checkpoints and health/mana as everywhere in the Multiverse.
        </p>
      </section>

      <HiddenMoonsKeyRing compact />
    </div>
  );
}
