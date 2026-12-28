"use client";
/* VrLoadingSequence (v45): original cinematic canvas montage shown on
 * first entry — eight quick-cut scenes of this universe (hub, planet
 * fly-in, walk-through, Royale drop, Theater, studios, avatar +
 * companion, wrist phone), drawn fresh each frame with rAF. No deps,
 * no images, no autoplay audio (there is no audio at all).
 *
 * Honesty rules: progress is reported as "Scene x of 8" plus the real
 * elapsed seconds measured from frame timestamps — never a made-up
 * percentage. The scene name is announced via aria-live. Skip is
 * always available (>=44px, autofocused, Esc works too).
 * Reduced motion or data-saver: a single still poster frame, no rAF
 * loop, then completion after a brief hold. */
import { useEffect, useRef, useState } from "react";

const SCENES = [
  { name: "Starlight Hub", caption: "Eight portals, one home base", hue: 265 },
  { name: "Planet fly-in", caption: "Dropping toward a new world", hue: 205 },
  { name: "Walk-through", caption: "Step inside, core first", hue: 160 },
  { name: "Magic Royale drop", caption: "Falling into the arena island", hue: 320 },
  { name: "Magic Theater", caption: "The lights go down", hue: 350 },
  { name: "Creator Studios", caption: "Make music, film, art and apps", hue: 35 },
  { name: "Avatar & companion", caption: "You never travel alone", hue: 190 },
  { name: "Wrist Starphone", caption: "Calls and commands on your wrist", hue: 230 },
] as const;

const SCENE_MS = 560;
const TOTAL_MS = SCENE_MS * SCENES.length;
const STILL_HOLD_MS = 900;

/* Deterministic pseudo-random in [0,1) so stars don't shimmer randomly. */
const rnd = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => 1 - Math.pow(1 - clamp01(v), 3);

function stars(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, streak = 0) {
  ctx.fillStyle = "#fff";
  for (let i = 0; i < 90; i++) {
    const x = rnd(i) * w;
    const y = ((rnd(i + 200) + t * 0.02 * (0.4 + rnd(i + 400))) % 1) * h;
    const r = 0.6 + rnd(i + 600) * 1.6;
    ctx.globalAlpha = 0.35 + rnd(i + 800) * 0.65;
    if (streak > 0) ctx.fillRect(x, y, r, r + streak * (6 + rnd(i + 900) * 26));
    else { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}

function figure(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, hue: number, wave = 0) {
  ctx.fillStyle = `hsl(${hue} 85% 72%)`;
  ctx.beginPath(); ctx.arc(x, y - s * 0.62, s * 0.3, 0, Math.PI * 2); ctx.fill(); // head
  ctx.fillStyle = `hsl(${hue} 70% 52%)`;
  ctx.beginPath(); // robe/body
  ctx.moveTo(x - s * 0.42, y + s * 0.7);
  ctx.quadraticCurveTo(x, y - s * 0.45, x + s * 0.42, y + s * 0.7);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = `hsl(${hue} 85% 72%)`;
  ctx.lineWidth = Math.max(2, s * 0.13);
  ctx.lineCap = "round";
  ctx.beginPath(); // waving arm
  ctx.moveTo(x + s * 0.2, y - s * 0.1);
  ctx.lineTo(x + s * 0.62, y - s * (0.42 + wave * 0.18));
  ctx.stroke();
}

function drawScene(ctx: CanvasRenderingContext2D, idx: number, t: number, w: number, h: number) {
  const { hue } = SCENES[idx];
  const cx = w / 2, cy = h / 2, u = Math.min(w, h);
  const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.75);
  bg.addColorStop(0, `hsl(${hue} 65% 20%)`);
  bg.addColorStop(1, "#070313");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  stars(ctx, w, h, t + idx, idx === 1 || idx === 3 ? ease(t) : 0);
  const p = ease(t);

  if (idx === 0) { // hub: portal ring + orbiting portal orbs
    ctx.strokeStyle = `hsl(${hue} 90% 75%)`;
    ctx.lineWidth = Math.max(3, u * 0.012);
    ctx.beginPath(); ctx.arc(cx, cy, u * (0.16 + p * 0.14), 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 0.5;
    ctx.beginPath(); ctx.arc(cx, cy, u * (0.22 + p * 0.16), t * 2, t * 2 + Math.PI * 1.4); ctx.stroke();
    ctx.globalAlpha = 1;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + t * 0.9;
      const r = u * (0.3 + p * 0.08);
      ctx.fillStyle = `hsl(${(hue + i * 40) % 360} 90% 68%)`;
      ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.72, u * 0.035, 0, Math.PI * 2); ctx.fill();
    }
    figure(ctx, cx, cy + u * 0.05, u * 0.16, hue, Math.sin(t * 9));
  } else if (idx === 1) { // planet fly-in: world grows, ring sweeps past
    const r = u * (0.1 + p * 0.42);
    const g = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.4, r * 0.1, cx, cy, r);
    g.addColorStop(0, `hsl(${hue} 85% 68%)`);
    g.addColorStop(1, `hsl(${hue + 60} 80% 30%)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "hsla(150 70% 45% / 0.8)";
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse(cx + (rnd(i + 31) - 0.5) * r * 1.3, cy + (rnd(i + 47) - 0.5) * r * 1.2,
        r * (0.14 + rnd(i + 53) * 0.2), r * 0.1, rnd(i + 59) * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "hsla(45 95% 72% / 0.85)";
    ctx.lineWidth = Math.max(2, u * 0.01);
    ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.45, r * 0.34, -0.32, 0, Math.PI * 2); ctx.stroke();
  } else if (idx === 2) { // walk-through: perspective corridor to a lit doorway
    const vx = cx, vy = cy - u * 0.04, spread = 0.25 + p * 0.75;
    ctx.strokeStyle = `hsl(${hue} 80% 62%)`;
    for (let i = 0; i < 6; i++) {
      const k = ((i / 6 + t * 0.55) % 1) * spread;
      const rw = w * 0.52 * k, rh = h * 0.52 * k;
      ctx.globalAlpha = 0.25 + k * 0.75;
      ctx.lineWidth = 1 + k * 4;
      ctx.strokeRect(vx - rw, vy - rh, rw * 2, rh * 2);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = `hsl(${hue} 90% 78%)`;
    ctx.fillRect(vx - u * 0.045, vy - u * 0.1, u * 0.09, u * 0.2);
    figure(ctx, cx, h * 0.86 - p * u * 0.08, u * (0.13 - p * 0.04), hue, Math.sin(t * 10));
  } else if (idx === 3) { // Royale drop: island below, capsule descending
    ctx.fillStyle = `hsl(150 55% ${26 + p * 10}%)`;
    ctx.beginPath();
    ctx.ellipse(cx, h * (0.98 - p * 0.1), w * (0.34 + p * 0.24), u * (0.16 + p * 0.1), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "hsl(45 80% 55%)";
    for (let i = 0; i < 7; i++) { // tiny arena towers
      const x = cx + (rnd(i + 71) - 0.5) * w * 0.6;
      ctx.fillRect(x, h * 0.9 - p * u * 0.1 - rnd(i + 73) * u * 0.08, u * 0.02, u * 0.08);
    }
    const fy = h * (0.16 + p * 0.44);
    ctx.strokeStyle = `hsl(${hue} 90% 75%)`;
    ctx.lineWidth = Math.max(2, u * 0.008);
    ctx.beginPath(); ctx.arc(cx, fy, u * 0.13, Math.PI, 0); ctx.stroke(); // canopy
    ctx.beginPath();
    ctx.moveTo(cx - u * 0.13, fy); ctx.lineTo(cx, fy + u * 0.14);
    ctx.moveTo(cx + u * 0.13, fy); ctx.lineTo(cx, fy + u * 0.14);
    ctx.stroke();
    figure(ctx, cx, fy + u * 0.2, u * 0.1, hue, Math.sin(t * 12));
  } else if (idx === 4) { // Theater: glowing screen over seat silhouettes
    const sw = w * (0.5 + p * 0.22), sh = sw * 0.52;
    const g = ctx.createLinearGradient(cx - sw / 2, cy - sh, cx + sw / 2, cy);
    g.addColorStop(0, `hsl(${hue} 85% 62%)`);
    g.addColorStop(1, "hsl(265 85% 55%)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.roundRect(cx - sw / 2, cy - sh * 0.95, sw, sh, u * 0.02); ctx.fill();
    ctx.fillStyle = "hsla(0 0% 100% / 0.9)"; // play mark
    ctx.beginPath();
    ctx.moveTo(cx - u * 0.035, cy - sh * 0.62);
    ctx.lineTo(cx - u * 0.035, cy - sh * 0.32);
    ctx.lineTo(cx + u * 0.055, cy - sh * 0.47);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#0b0620";
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 9; i++) {
        const x = cx + (i - 4) * u * 0.11 * (1 + row * 0.22);
        const y = h * 0.72 + row * u * 0.1;
        ctx.beginPath(); ctx.arc(x, y, u * (0.032 + row * 0.012), 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(x - u * 0.045, y + u * 0.02, u * 0.09, u * 0.05);
      }
  } else if (idx === 5) { // studios: rising creative panels
    const icons = ["♪", "▶", "✎", "◈"];
    for (let i = 0; i < 4; i++) {
      const rise = ease(clamp01(t * 1.5 - i * 0.14));
      const pw = u * 0.2, ph = u * 0.27;
      const x = cx + (i - 1.5) * u * 0.24 - pw / 2;
      const y = cy - ph / 2 + (1 - rise) * u * 0.3;
      ctx.fillStyle = `hsl(${(hue + i * 55) % 360} 70% 30% / 0.92)`;
      ctx.beginPath(); ctx.roundRect(x, y, pw, ph, u * 0.025); ctx.fill();
      ctx.strokeStyle = `hsl(${(hue + i * 55) % 360} 90% 70%)`;
      ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.font = `${u * 0.09}px system-ui, sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(icons[i], x + pw / 2, y + ph / 2);
    }
  } else if (idx === 6) { // avatar + companion, side by side, aura rings
    for (const [dx, s, hh] of [[-0.16, 0.24, hue], [0.17, 0.17, 320]] as const) {
      ctx.strokeStyle = `hsl(${hh} 90% 70% / 0.7)`;
      ctx.lineWidth = Math.max(2, u * 0.008);
      ctx.beginPath();
      ctx.ellipse(cx + dx * w, cy + u * 0.24, u * s * (0.75 + Math.sin(t * 8 + dx * 9) * 0.06), u * 0.045, 0, 0, Math.PI * 2);
      ctx.stroke();
      figure(ctx, cx + dx * w, cy + u * 0.08, u * s, hh, Math.sin(t * 9 + dx * 20));
    }
    ctx.fillStyle = "hsl(45 95% 72%)"; // sparkles between them
    for (let i = 0; i < 6; i++) {
      const a = t * 4 + (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * u * 0.09, cy - u * 0.12 + Math.sin(a) * u * 0.07, u * 0.012, 0, Math.PI * 2);
      ctx.fill();
    }
  } else { // wrist phone: band + holographic screen with call rings
    ctx.strokeStyle = `hsl(${hue} 60% 45%)`;
    ctx.lineWidth = u * 0.09;
    ctx.beginPath(); ctx.arc(cx, cy + u * 0.34, u * 0.3, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    const pw = u * 0.3, ph = u * 0.4;
    ctx.fillStyle = "hsl(230 70% 16% / 0.95)";
    ctx.beginPath(); ctx.roundRect(cx - pw / 2, cy - ph / 2, pw, ph, u * 0.045); ctx.fill();
    ctx.strokeStyle = `hsl(${hue} 95% 75%)`;
    ctx.lineWidth = Math.max(2, u * 0.008); ctx.stroke();
    figure(ctx, cx, cy - u * 0.02, u * 0.11, hue, Math.sin(t * 9));
    for (let i = 0; i < 3; i++) { // expanding call rings
      const k = (t * 1.6 + i / 3) % 1;
      ctx.globalAlpha = (1 - k) * 0.8;
      ctx.beginPath(); ctx.arc(cx, cy - u * 0.05, u * (0.08 + k * 0.3), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = "hsl(150 80% 55%)";
    ctx.beginPath(); ctx.arc(cx, cy + ph / 2 - u * 0.055, u * 0.032, 0, Math.PI * 2); ctx.fill();
  }

  /* Cinematic vignette + letterbox bars that breathe in. */
  const vg = ctx.createRadialGradient(cx, cy, u * 0.35, cx, cy, Math.max(w, h) * 0.72);
  vg.addColorStop(0, "transparent");
  vg.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#000";
  const bar = h * 0.055 * p;
  ctx.fillRect(0, 0, w, bar);
  ctx.fillRect(0, h - bar, w, bar);
}

export default function VrLoadingSequence({
  onSkip,
  onComplete,
}: {
  onSkip: () => void;
  onComplete: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const doneRef = useRef(false);
  const [scene, setScene] = useState(0);
  const [still, setStill] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) { onComplete(); return; }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const saver = (navigator as Navigator & { connection?: { saveData?: boolean } })
      .connection?.saveData === true;
    const isStill = reduced || saver;
    setStill(isStill);

    let raf = 0;
    let holdTimer: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      if (!doneRef.current) { doneRef.current = true; onComplete(); }
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      if (isStill) drawScene(ctx, 0, 0.65, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener("resize", resize);

    if (isStill) {
      if (timeRef.current) timeRef.current.textContent = "0.0s";
      holdTimer = setTimeout(finish, STILL_HOLD_MS);
    } else {
      let last = performance.now();
      let elapsed = 0;
      let shownScene = -1;
      const frame = (now: number) => {
        /* Cap each delta so a backgrounded tab doesn't skip scenes;
         * elapsed is real active time, which is what the label shows. */
        elapsed += Math.min(now - last, 50);
        last = now;
        if (elapsed >= TOTAL_MS) {
          drawScene(ctx, SCENES.length - 1, 1, canvas.width, canvas.height);
          if (timeRef.current) timeRef.current.textContent = `${(TOTAL_MS / 1000).toFixed(1)}s`;
          finish();
          return;
        }
        const idx = Math.floor(elapsed / SCENE_MS);
        const local = (elapsed - idx * SCENE_MS) / SCENE_MS;
        if (idx !== shownScene) { shownScene = idx; setScene(idx); }
        if (local < 0.18 && idx > 0) { // quick-cut crossfade + flash
          drawScene(ctx, idx - 1, 1, canvas.width, canvas.height);
          ctx.globalAlpha = local / 0.18;
          drawScene(ctx, idx, local, canvas.width, canvas.height);
          ctx.globalAlpha = 1;
          ctx.fillStyle = `rgba(255,255,255,${(0.18 - local) * 0.9})`;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        } else {
          drawScene(ctx, idx, local, canvas.width, canvas.height);
        }
        if (timeRef.current)
          timeRef.current.textContent = `${(elapsed / 1000).toFixed(1)}s`;
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    }

    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onSkip(); };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      if (holdTimer) clearTimeout(holdTimer);
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", onKey);
    };
    // Callbacks are stable enough for a one-shot splash; run once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = SCENES[scene];
  return (
    <div className="fixed inset-0 z-[90] overflow-hidden bg-[#070313] text-white"
      role="dialog" aria-modal="false" aria-label="Entering Magic of AI Multiverse">
      <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full" />
      <div className="absolute inset-x-0 top-[8%] px-4 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-cyan-200">
          Magic of AI Multiverse
        </p>
        <p className="mt-1 text-sm text-slate-300">Entering your universe…</p>
      </div>
      <div className="absolute inset-x-0 bottom-[9%] flex flex-col items-center gap-2 px-4 text-center">
        <p aria-live="polite" className="text-lg font-bold drop-shadow">
          {current.name}
          <span className="block text-sm font-normal text-slate-300">{current.caption}</span>
        </p>
        <p className="text-sm text-slate-300">
          Scene {scene + 1} of {SCENES.length} ·{" "}
          <span ref={timeRef} className="tabular-nums">0.0s</span> elapsed
          {still ? " · still poster (reduced motion / data saver)" : ""}
        </p>
        <div aria-hidden="true" className="flex gap-1.5">
          {SCENES.map((s, i) => (
            <span key={s.name}
              className={`h-1.5 rounded-full transition-all ${i === scene ? "w-6 bg-cyan-300" : i < scene ? "w-2 bg-violet-400" : "w-2 bg-white/25"}`} />
          ))}
        </div>
        <button type="button" autoFocus onClick={onSkip}
          className="mt-1 min-h-[48px] min-w-[120px] rounded-full border border-white/40 bg-black/50 px-6 font-semibold text-white backdrop-blur hover:bg-black/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300">
          Skip intro
        </button>
      </div>
    </div>
  );
}
