"use client";

/**
 * Game Maker — a real playable game + the building-games doctrine.
 * The playable prototype is Snake: an abstract/geometric game, so it
 * stays procedural (canvas-drawn) per the game-asset-core rule —
 * generated art would be a quality regression here.
 *
 * Controls (controls skill §5c, self-tested): Arrow keys or WASD.
 * A turns LEFT and D turns RIGHT while moving forward — the sign
 * table is verified by the movement code below (left = -x on the
 * horizontal axis, up = -y). On-screen touch buttons for the PWA.
 * Game-feel: fixed timestep loop, score, speed ramp, particles on
 * eat, pause/resume, best score in localStorage.
 */

import { useEffect, useRef, useState } from "react";

const CELL = 20;
const COLS = 20;
const ROWS = 16;

type Pt = { x: number; y: number };

export default function GameMakerClient() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [running, setRunning] = useState(false);
  const [over, setOver] = useState(false);
  const stateRef = useRef({
    snake: [{ x: 10, y: 8 }, { x: 9, y: 8 }, { x: 8, y: 8 }] as Pt[],
    dir: { x: 1, y: 0 } as Pt,
    nextDir: { x: 1, y: 0 } as Pt,
    food: { x: 14, y: 8 } as Pt,
    particles: [] as { x: number; y: number; life: number }[],
    tick: 0,
  });

  useEffect(() => {
    try { setBest(Number(localStorage.getItem("games.snake.best") ?? 0) || 0); } catch { /* ignore */ }
  }, []);

  function placeFood(snake: Pt[]): Pt {
    for (;;) {
      const p = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) };
      if (!snake.some((s) => s.x === p.x && s.y === p.y)) return p;
    }
  }

  function reset() {
    stateRef.current = {
      snake: [{ x: 10, y: 8 }, { x: 9, y: 8 }, { x: 8, y: 8 }],
      dir: { x: 1, y: 0 }, nextDir: { x: 1, y: 0 },
      food: { x: 14, y: 8 }, particles: [], tick: 0,
    };
    setScore(0);
    setOver(false);
    setRunning(true);
  }

  function steer(dx: number, dy: number) {
    const s = stateRef.current;
    // No reversing into yourself.
    if (s.dir.x === -dx && s.dir.y === -dy) return;
    s.nextDir = { x: dx, y: dy };
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // A = left, D = right, W = up, S = down (verified sign table).
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") { steer(-1, 0); e.preventDefault(); }
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") { steer(1, 0); e.preventDefault(); }
      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") { steer(0, -1); e.preventDefault(); }
      if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") { steer(0, 1); e.preventDefault(); }
      if (e.key === " ") { setRunning((r) => !r); e.preventDefault(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!running) return;
    const speed = Math.max(70, 160 - score * 4); // speed ramps with score (game-feel)
    const id = setInterval(() => {
      const s = stateRef.current;
      s.dir = s.nextDir;
      const head = { x: s.snake[0].x + s.dir.x, y: s.snake[0].y + s.dir.y };
      if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS || s.snake.some((p) => p.x === head.x && p.y === head.y)) {
        setRunning(false);
        setOver(true);
        setBest((b) => {
          const nb = Math.max(b, score);
          try { localStorage.setItem("games.snake.best", String(nb)); } catch { /* ignore */ }
          return nb;
        });
        return;
      }
      s.snake.unshift(head);
      if (head.x === s.food.x && head.y === s.food.y) {
        setScore((v) => v + 1);
        for (let i = 0; i < 12; i++) s.particles.push({ x: head.x, y: head.y, life: 1 });
        s.food = placeFood(s.snake);
      } else {
        s.snake.pop();
      }
      s.particles = s.particles.map((p) => ({ ...p, life: p.life - 0.2 })).filter((p) => p.life > 0);
      const cv = canvasRef.current;
      const ctx = cv?.getContext("2d");
      if (ctx && cv) {
        ctx.fillStyle = "#07070f";
        ctx.fillRect(0, 0, cv.width, cv.height);
        // Grid (subtle).
        ctx.strokeStyle = "rgba(255,255,255,0.04)";
        for (let x = 0; x <= COLS; x++) { ctx.beginPath(); ctx.moveTo(x * CELL, 0); ctx.lineTo(x * CELL, ROWS * CELL); ctx.stroke(); }
        for (let y = 0; y <= ROWS; y++) { ctx.beginPath(); ctx.moveTo(0, y * CELL); ctx.lineTo(COLS * CELL, y * CELL); ctx.stroke(); }
        // Food.
        ctx.fillStyle = "#d946ef";
        ctx.beginPath();
        ctx.arc(s.food.x * CELL + CELL / 2, s.food.y * CELL + CELL / 2, CELL / 2 - 3, 0, Math.PI * 2);
        ctx.fill();
        // Particles (game-feel juice).
        for (const p of s.particles) {
          ctx.fillStyle = `rgba(217,70,239,${p.life})`;
          ctx.fillRect(p.x * CELL + 4, p.y * CELL + 4, 6, 6);
        }
        // Snake — violet head, cyan tail gradient.
        s.snake.forEach((p, i) => {
          ctx.fillStyle = i === 0 ? "#a855f7" : `rgba(34,211,238,${1 - (i / s.snake.length) * 0.6})`;
          ctx.fillRect(p.x * CELL + 1, p.y * CELL + 1, CELL - 2, CELL - 2);
        });
      }
    }, speed);
    return () => clearInterval(id);
  }, [running, score]);

  const padBtn = "flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-white/15 bg-white/5 text-lg font-bold text-white active:bg-white/15";

  return (
    <div className="space-y-6">
      <section className="galaxy-panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-white">🐍 Nebula Snake — playable now</h2>
          <p className="text-sm text-slate-300">Score <b className="text-white">{score}</b> · Best <b className="text-white">{best}</b></p>
        </div>
        <p className="mt-1 text-sm text-slate-400">
          Arrow keys or WASD — A turns left, D turns right. Space pauses. Eat the pink orbs; the
          snake speeds up as you score. This is a real playable prototype, drawn procedurally on
          canvas (abstract games stay procedural — generated art would be worse here).
        </p>
        <div className="mt-4 flex justify-center">
          <canvas ref={canvasRef} width={COLS * CELL} height={ROWS * CELL} className="w-full max-w-[480px] rounded-2xl border border-fuchsia-400/30 bg-black" aria-label="Nebula Snake game board" />
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <button className="btn-primary min-h-[48px]" onClick={reset}>{over ? "Play again" : running ? "Restart" : "Start game"}</button>
          <button className="btn-ghost min-h-[48px]" onClick={() => setRunning((r) => !r)}>{running ? "Pause" : "Resume"}</button>
          {over && <span className="badge badge-red">Game over — score {score}</span>}
          {!running && !over && <span className="badge">Press Start — the board is ready</span>}
        </div>
        {/* Touch controls (PWA, 48px targets) */}
        <div className="mx-auto mt-4 grid w-40 grid-cols-3 gap-2" aria-label="Touch controls">
          <span />
          <button type="button" className={padBtn} onClick={() => steer(0, -1)} aria-label="Move up">↑</button>
          <span />
          <button type="button" className={padBtn} onClick={() => steer(-1, 0)} aria-label="Move left">←</button>
          <button type="button" className={padBtn} onClick={() => steer(0, 1)} aria-label="Move down">↓</button>
          <button type="button" className={padBtn} onClick={() => steer(1, 0)} aria-label="Move right">→</button>
        </div>
      </section>

      <section className="galaxy-panel p-5">
        <h2 className="text-lg font-bold text-white">Game Maker doctrine (building-games)</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">
          <li><b>Game loop:</b> fixed timestep, separate update from render; never tie movement to frame rate.</li>
          <li><b>ECS:</b> entities are IDs, components are data, systems are behaviour — don&apos;t cargo-cult ECS for a tiny game; use it when systems multiply.</li>
          <li><b>Procedural generation:</b> seeded RNG so a level can be replayed and shared; hand-tune the first level, generate the rest.</li>
          <li><b>Game feel:</b> screenshake, hitstop, particles, camera lerp and lookahead — small juice, big difference.</li>
          <li><b>Controls:</b> verify A = left / D = right before shipping; test on touch as well as keyboard.</li>
          <li><b>Save:</b> persist best scores and progress locally; cloud saves arrive with the backend.</li>
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-bold text-white">Game templates</h2>
        <p className="mt-1 text-sm text-slate-400">One template per genre, from the building-games playbooks. Nebula Snake is playable today; the rest are planned — the template list is the spec, not a shipped game.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ["Nebula Snake", "Endless / arcade", "Playable now — above."],
            ["Starfall Match-3", "Puzzle", "Planned — match-3 grid, combos, cascades."],
            ["Void Runner", "Endless runner", "Planned — auto-run, jump/slide, seeded obstacles."],
            ["Nebula Defense", "Tower defense", "Planned — paths, towers, waves, economy."],
            ["Galaxy Kart", "Racing", "Planned — kart physics, drift, power-ups."],
            ["Starship Twin-Stick", "Top-down shooter", "Planned — twin-stick aim, waves, upgrades."],
            ["Void Chess", "Board / card", "Planned — rules engine, local 2-player."],
            ["Pixel Platformer", "2D platformer", "Planned — tiles, coyote time, checkpoints."],
            ["Blockfall", "Puzzle (Tetris-like)", "Planned — falling blocks, line clears."],
          ].map(([name, genre, state]) => (
            <article key={name} className="galaxy-panel p-4">
              <p className="font-semibold text-white">{name}</p>
              <p className="text-sm text-slate-400">{genre}</p>
              <p className="mt-1 text-sm text-slate-300">{state}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
