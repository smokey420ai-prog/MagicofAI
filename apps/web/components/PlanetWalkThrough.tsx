"use client";

/* v45 Part B — Planet Walk-Through.
 * A canvas 2.5D, third-person-ish walkable street scene seeded by
 * planet id: layered parallax skyline, named districts, living-face
 * citizens with seeded names + mini-quests, a companion who follows,
 * loot orbs (inventory kept on-device), family-safe star bolts at
 * floating targets (sparkles only, no gore), seeded weather and
 * day/night, and a letterbox cinematic intro toggle.
 *
 * View: First-person / Third-person toggle (persisted on-device).
 * First-person looks through the avatar's eyes — avatar body hidden,
 * hands + wrist phone overlay at the bottom, crosshair centered;
 * third-person shows the customized character. Everyone else still
 * sees your customized character features/style either way. Blocked
 * people are completely invisible to each other, mutually; blocking
 * never kicks or bans anyone.
 *
 * Controls: embedded analog stick + Jump / Attack / Hold / Run /
 * Pick Up / Shoot / Talk buttons (>=48px, labelled), keyboard
 * WASD + Space (jump) + Shift (run) + E (pick up) + F (shoot) +
 * T (talk). Movement/exploration here is free; talking shows the
 * quest-layer cost note first (success-only, owner 0) and accepting
 * a mini-quest only routes to the existing quest layer below —
 * nothing is charged in this panel.
 *
 * Performance: particle LOD from deviceMemory / hardwareConcurrency;
 * prefers-reduced-motion or data-saver switches to a still mode
 * (one drawn frame, stepped movement, no animation loop). */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Card from "@/components/Card";

export interface WalkThroughPlanet {
  id: string;
  name: string;
  hue?: number;
  genre?: string;
  setting?: string;
  districts?: string[];
}

type ViewMode = "first" | "third";
const VIEW_KEY = "magic-view-mode-v45";

const WORLD_W = 2600;
const GROUND = 0; // avatar y is height above ground
const FIRST = ["Luma", "Nova", "Pip", "Sora", "Milo", "Aria", "Kito", "Zed",
  "Ivy", "Orin", "Tala", "Rune", "Cleo", "Juno", "Bram", "Wren", "Sol", "Nyx"];
const LAST = ["Starweaver", "Moonbell", "Cometson", "Glowhart", "Skybound",
  "Dreamwalker", "Lantern", "Orbit", "Mistral", "Firefly"];
const QUESTS = [
  "Gather 3 glow orbs from this street and bring them to the district sign.",
  "Pop 2 floating star targets so the lanterns above us relight.",
  "Walk to the next district and tell me what the sky looks like there.",
  "Find a moon key orb hidden past the market stalls.",
  "Escort my little companion spirit to the fountain and back.",
];
const WEATHERS = ["clear starlight", "gentle sparkle-rain", "aurora drift",
  "soft comet snow", "golden mist"] as const;

function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed: number) {
  let a = seed || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Citizen { name: string; x: number; hue: number; quest: string; phase: number; line: string }
interface Orb { id: number; x: number; y: number; hue: number; taken: boolean }
interface Target { id: number; x: number; y: number; popped: boolean }
interface Bolt { x: number; y: number; vx: number; life: number }
interface Particle { x: number; y: number; vx: number; vy: number; r: number; hue: number }

export default function PlanetWalkThrough({ planet }: { planet: WalkThroughPlanet }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const stickRef = useRef<HTMLDivElement | null>(null);
  const [cinematic, setCinematic] = useState(false);
  const [still, setStill] = useState(false);
  const [lod, setLod] = useState<"low" | "medium" | "high">("medium");
  const [inventory, setInventory] = useState(0);
  const [score, setScore] = useState(0);
  const [hint, setHint] = useState("Walk with the stick or WASD. Talk to a citizen with T.");
  const [dialogue, setDialogue] = useState<Citizen | null>(null);
  const [holding, setHolding] = useState(false);
  const [district, setDistrict] = useState("");
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [viewMode, setViewMode] = useState<ViewMode>("third");
  const firstPerson = viewMode === "first";

  // View preference: persisted on-device, shared across scenes.
  useEffect(() => {
    try {
      if (localStorage.getItem(VIEW_KEY) === "first") setViewMode("first");
    } catch { /* on-device best effort */ }
  }, []);
  const chooseView = useCallback((mode: ViewMode) => {
    setViewMode(mode);
    try { localStorage.setItem(VIEW_KEY, mode); } catch { /* on-device best effort */ }
    setHint(mode === "first"
      ? "First-person: looking through your avatar's eyes — hands and wrist phone below, crosshair centered. Everyone else still sees your customized character."
      : "Third-person: your customized character is on screen, features and style visible to everyone else too.");
  }, []);

  const hue = planet.hue ?? 270;
  const world = useMemo(() => {
    const rand = rng(hashSeed(planet.id));
    const districts = (planet.districts?.length ? planet.districts :
      ["Arrival Plaza", "Lantern Market", "Star Garden", "Comet Docks", "Moon Library"])
      .slice(0, 6);
    const citizens: Citizen[] = Array.from({ length: 14 }, (_, i) => {
      const name = `${FIRST[Math.floor(rand() * FIRST.length)]} ${LAST[Math.floor(rand() * LAST.length)]}`;
      return {
        name, x: 180 + rand() * (WORLD_W - 360), hue: Math.floor(rand() * 360),
        quest: QUESTS[Math.floor(rand() * QUESTS.length)],
        phase: rand() * Math.PI * 2,
        line: i % 3 === 0
          ? `Welcome to ${planet.name}! Our street echoes the Three Hidden Moons.`
          : i % 3 === 1
            ? `The ${districts[Math.floor(rand() * districts.length)]} is lovely today.`
            : "Your companion looks brave. Star bolts only sparkle here — nobody gets hurt.",
      };
    }).sort((a, b) => a.x - b.x);
    const orbs: Orb[] = Array.from({ length: 12 }, (_, i) => ({
      id: i, x: 140 + rand() * (WORLD_W - 280), y: 26 + rand() * 70,
      hue: Math.floor(rand() * 360), taken: false,
    }));
    const targets: Target[] = Array.from({ length: 8 }, (_, i) => ({
      id: i, x: 320 + i * 290 + rand() * 120, y: 120 + rand() * 90, popped: false,
    }));
    const buildings = [0.25, 0.5, 0.8].map((depth, layer) => {
      const r = rng(hashSeed(planet.id) + layer * 977);
      const list: { x: number; w: number; h: number; windows: number }[] = [];
      let x = -100;
      while (x < WORLD_W + 200) {
        const w = 46 + r() * 90;
        list.push({ x, w, h: 70 + r() * (150 + layer * 70), windows: Math.floor(r() * 14) });
        x += w + 6 + r() * 26;
      }
      return { depth, list };
    });
    const weather = WEATHERS[Math.floor(rand() * WEATHERS.length)];
    const night = rand() > 0.45;
    return { districts, citizens, orbs, targets, buildings, weather, night };
  }, [planet.id, planet.name, planet.districts]);

  const state = useRef({
    x: 300, y: GROUND, vy: 0, facing: 1, run: false, hold: false,
    compX: 240, compY: GROUND, keys: new Set<string>(),
    stick: { x: 0, y: 0 }, bolts: [] as Bolt[], particles: [] as Particle[],
    attackUntil: 0, t: 0, camX: 0,
    orbs: world.orbs.map((o) => ({ ...o })),
    targets: world.targets.map((t) => ({ ...t })),
  });
  // Re-seed pickups when the planet changes.
  useEffect(() => {
    state.current.orbs = world.orbs.map((o) => ({ ...o }));
    state.current.targets = world.targets.map((t) => ({ ...t }));
    state.current.x = 300; state.current.compX = 240; setDialogue(null); setScore(0);
  }, [world]);

  // Inventory: on-device only, per planet.
  useEffect(() => {
    try {
      setInventory(Number(localStorage.getItem(`magic-walk-inventory-${planet.id}`) ?? 0) || 0);
    } catch { setInventory(0); }
  }, [planet.id]);

  // LOD + still mode from device signals.
  useEffect(() => {
    const nav = navigator as Navigator & {
      deviceMemory?: number; connection?: { saveData?: boolean };
    };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const saver = !!nav.connection?.saveData;
    setStill(reduced || saver);
    const mem = nav.deviceMemory ?? 4;
    const cores = nav.hardwareConcurrency ?? 4;
    setLod(saver || mem <= 2 || cores <= 2 ? "low" : mem >= 8 && cores >= 8 ? "high" : "medium");
  }, []);

  const districtAt = useCallback((x: number) => {
    const i = Math.min(world.districts.length - 1,
      Math.max(0, Math.floor((x / WORLD_W) * world.districts.length)));
    return world.districts[i];
  }, [world.districts]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current; const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d"); if (!ctx) return;
    if (typeof ctx.roundRect !== "function") { // older browsers
      ctx.roundRect = function (this: CanvasRenderingContext2D,
        x: number, y: number, w: number, h: number) {
        this.rect(x, y, w, h); return this;
      } as typeof ctx.roundRect;
    }
    const W = wrap.clientWidth; const H = 360;
    const dpr = Math.min(window.devicePixelRatio || 1, lod === "low" ? 1 : 2);
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr; canvas.height = H * dpr;
      canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const s = state.current;
    const groundY = H - 64;
    // First-person: eye stays centered (camera may pass the world edge);
    // third-person keeps the clamped follow camera.
    s.camX = firstPerson ? s.x - W / 2
      : Math.max(0, Math.min(WORLD_W - W, s.x - W / 2));
    const cam = s.camX;
    if (firstPerson) {
      // Zoom in around eye height so the street fills your view.
      const eyeY = groundY - 86 - s.y;
      ctx.save();
      ctx.translate(W / 2, eyeY); ctx.scale(1.5, 1.5); ctx.translate(-W / 2, -eyeY);
    }
    // Sky: seeded day/night.
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    if (world.night) {
      sky.addColorStop(0, `hsl(${hue} 65% 10%)`); sky.addColorStop(1, `hsl(${(hue + 60) % 360} 60% 24%)`);
    } else {
      sky.addColorStop(0, `hsl(${hue} 70% 38%)`); sky.addColorStop(1, `hsl(${(hue + 50) % 360} 75% 62%)`);
    }
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // Stars / moons.
    const starRand = rng(hashSeed(planet.id) + 41);
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (let i = 0; i < (lod === "low" ? 30 : 80); i++) {
      const sx = ((starRand() * WORLD_W - cam * 0.1) % W + W) % W;
      ctx.fillRect(sx, starRand() * (H - 150), 2, 2);
    }
    for (let m = 0; m < 3; m++) {
      ctx.beginPath();
      ctx.fillStyle = `hsla(${(hue + m * 70) % 360} 85% 78% / 0.9)`;
      ctx.arc(W - 70 - m * 56, 48 + m * 16, 17 - m * 3, 0, Math.PI * 2); ctx.fill();
    }
    // Parallax skyline layers.
    world.buildings.forEach((layer, li) => {
      ctx.fillStyle = `hsl(${(hue + li * 24) % 360} 45% ${world.night ? 13 + li * 7 : 30 + li * 9}%)`;
      for (const b of layer.list) {
        const bx = b.x - cam * layer.depth;
        if (bx + b.w < 0 || bx > W) continue;
        ctx.fillRect(bx, groundY - b.h, b.w, b.h);
        ctx.beginPath(); // rooftop spire
        ctx.moveTo(bx + b.w / 2, groundY - b.h - 16);
        ctx.lineTo(bx + 6, groundY - b.h); ctx.lineTo(bx + b.w - 6, groundY - b.h);
        ctx.closePath(); ctx.fill();
        if (li === 2) {
          ctx.fillStyle = "hsla(48 100% 72% / 0.9)";
          const wr = rng(hashSeed(planet.id) + Math.floor(b.x));
          for (let i = 0; i < b.windows; i++) {
            ctx.fillRect(bx + 6 + wr() * (b.w - 14), groundY - b.h + 10 + wr() * (b.h - 24), 4, 6);
          }
          ctx.fillStyle = `hsl(${(hue + li * 24) % 360} 45% ${world.night ? 13 + li * 7 : 30 + li * 9}%)`;
        }
      }
    });
    // Ground + district signs.
    ctx.fillStyle = `hsl(${hue} 40% ${world.night ? 16 : 30}%)`;
    ctx.fillRect(0, groundY, W, H - groundY);
    ctx.fillStyle = "rgba(255,255,255,0.16)"; ctx.fillRect(0, groundY, W, 3);
    world.districts.forEach((d, i) => {
      const sx = (i / world.districts.length) * WORLD_W + 90 - cam;
      if (sx < -160 || sx > W + 40) return;
      ctx.fillStyle = "hsl(260 30% 22%)"; ctx.fillRect(sx, groundY - 74, 6, 74);
      ctx.fillStyle = `hsl(${(hue + i * 40) % 360} 70% 42%)`;
      ctx.beginPath(); ctx.roundRect(sx - 52, groundY - 104, 116, 32, 9); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "600 11px system-ui"; ctx.textAlign = "center";
      ctx.fillText(d.slice(0, 18), sx + 6, groundY - 84);
    });
    // Loot orbs + targets.
    for (const o of s.orbs) {
      if (o.taken) continue;
      const ox = o.x - cam; if (ox < -30 || ox > W + 30) continue;
      const oy = groundY - o.y + (still ? 0 : Math.sin(s.t / 420 + o.id) * 5);
      ctx.beginPath(); ctx.fillStyle = `hsl(${o.hue} 90% 66%)`;
      ctx.arc(ox, oy, 10, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.arc(ox - 3, oy - 3, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    for (const t of s.targets) {
      if (t.popped) continue;
      const tx = t.x - cam; if (tx < -40 || tx > W + 40) continue;
      const ty = groundY - t.y;
      [16, 10, 4].forEach((r, i) => {
        ctx.beginPath();
        ctx.fillStyle = i % 2 ? "#fff" : `hsl(${(hue + 140) % 360} 85% 60%)`;
        ctx.arc(tx, ty, r, 0, Math.PI * 2); ctx.fill();
      });
    }
    // Citizens: living-face dots with seeded names.
    ctx.textAlign = "center";
    for (const c of world.citizens) {
      const wander = still ? 0 : Math.sin(s.t / 1600 + c.phase) * 26;
      const cx = c.x + wander - cam;
      if (cx < -60 || cx > W + 60) continue;
      const bob = still ? 0 : Math.abs(Math.sin(s.t / 300 + c.phase)) * 3;
      const cy = groundY - 34 - bob;
      ctx.fillStyle = `hsl(${c.hue} 65% 45%)`; // body
      ctx.beginPath(); ctx.roundRect(cx - 9, cy + 12, 18, 24, 7); ctx.fill();
      ctx.beginPath(); ctx.fillStyle = `hsl(${c.hue} 80% 78%)`; // face
      ctx.arc(cx, cy, 12, 0, Math.PI * 2); ctx.fill();
      const blink = !still && Math.sin(s.t / 900 + c.phase * 3) > 0.96;
      ctx.fillStyle = "#1e1b2e";
      if (blink) { ctx.fillRect(cx - 6, cy - 2, 4, 1.6); ctx.fillRect(cx + 2, cy - 2, 4, 1.6); }
      else {
        ctx.beginPath(); ctx.arc(cx - 4, cy - 2, 1.8, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx + 4, cy - 2, 1.8, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = "#1e1b2e"; ctx.lineWidth = 1.6; ctx.beginPath();
      ctx.arc(cx, cy + 2, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      ctx.fillStyle = "rgba(10,8,24,0.72)";
      const label = c.name.split(" ")[0];
      ctx.beginPath(); ctx.roundRect(cx - 26, cy - 34, 52, 15, 7); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "600 10px system-ui";
      ctx.fillText(label, cx, cy - 23);
    }
    // Companion (follows, or holds position).
    const compX = s.compX - cam;
    const compY = groundY - 22 - s.compY - (still ? 0 : Math.abs(Math.sin(s.t / 260)) * 4);
    ctx.beginPath(); ctx.fillStyle = `hsl(${(hue + 180) % 360} 85% 68%)`;
    ctx.arc(compX, compY, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1e1b2e";
    ctx.beginPath(); ctx.arc(compX - 4, compY - 2, 2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(compX + 4, compY - 2, 2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#1e1b2e"; ctx.beginPath();
    ctx.arc(compX, compY + 2, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.fillStyle = "rgba(10,8,24,0.72)";
    ctx.beginPath(); ctx.roundRect(compX - 34, compY - 36, 68, 15, 7); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "600 10px system-ui";
    ctx.fillText(s.hold ? "Companion · holding" : "Companion", compX, compY - 25);
    // Avatar: shown in third-person (customized character); in
    // first-person the body is hidden — you are behind its eyes.
    const ax = s.x - cam; const ay = groundY - s.y;
    if (!firstPerson) {
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath(); ctx.ellipse(ax, groundY + 8, 20, 5, 0, 0, Math.PI * 2); ctx.fill();
    const stride = still ? 0 : Math.sin(s.t / (s.run ? 110 : 170)) * 8;
    ctx.strokeStyle = `hsl(${hue} 70% 34%)`; ctx.lineWidth = 7; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(ax, ay - 34); ctx.lineTo(ax + stride, ay - 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ax, ay - 34); ctx.lineTo(ax - stride, ay - 2); ctx.stroke();
    ctx.fillStyle = `hsl(${hue} 75% 52%)`;
    ctx.beginPath(); ctx.roundRect(ax - 13, ay - 72, 26, 42, 10); ctx.fill();
    ctx.strokeStyle = `hsl(${hue} 75% 60%)`; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(ax + s.facing * 10, ay - 62);
    ctx.lineTo(ax + s.facing * 26, ay - 44 + (s.attackUntil > s.t ? -14 : 0)); ctx.stroke();
    ctx.beginPath(); ctx.fillStyle = "hsl(32 85% 80%)";
    ctx.arc(ax, ay - 86, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1e1b2e";
    ctx.beginPath(); ctx.arc(ax + s.facing * 5 - 4, ay - 88, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(ax + s.facing * 5 + 4, ay - 88, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#1e1b2e"; ctx.lineWidth = 1.8; ctx.beginPath();
    ctx.arc(ax + s.facing * 4, ay - 82, 6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    // Customized style marker: star hairpin in the planet hue.
    ctx.fillStyle = `hsl(${(hue + 140) % 360} 90% 68%)`;
    ctx.font = "13px serif"; ctx.fillText("✦", ax - s.facing * 11, ay - 96);
    }
    if (s.attackUntil > s.t) { // family-safe sparkle arc
      ctx.strokeStyle = "hsla(48 100% 70% / 0.95)"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(ax + s.facing * 30, ay - 58, 26,
        s.facing > 0 ? -1.1 : Math.PI - 1.1, s.facing > 0 ? 0.7 : Math.PI + 0.7); ctx.stroke();
    }
    // Star bolts + particles.
    for (const b of s.bolts) {
      ctx.beginPath(); ctx.fillStyle = "hsl(48 100% 72%)";
      ctx.arc(b.x - cam, groundY - b.y, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "hsla(48 100% 72% / 0.55)"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(b.x - cam, groundY - b.y);
      ctx.lineTo(b.x - cam - Math.sign(b.vx) * 26, groundY - b.y); ctx.stroke();
    }
    for (const p of s.particles) {
      ctx.beginPath(); ctx.fillStyle = `hsla(${p.hue} 90% 72% / 0.85)`;
      ctx.arc(p.x - cam, groundY - p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    // Weather particles (seeded kind, LOD count).
    if (!still && world.weather !== "clear starlight") {
      const count = lod === "low" ? 24 : lod === "high" ? 130 : 64;
      const wr = rng(hashSeed(planet.id) + 7);
      ctx.fillStyle = world.weather === "golden mist"
        ? "hsla(45 95% 70% / 0.35)" : "hsla(200 90% 85% / 0.75)";
      for (let i = 0; i < count; i++) {
        const px = ((wr() * W + s.t * (0.02 + wr() * 0.05)) % W);
        const py = ((wr() * H + s.t * (0.03 + wr() * 0.06)) % H);
        ctx.beginPath(); ctx.arc(px, py, world.weather === "golden mist" ? 9 : 2, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (firstPerson) ctx.restore();
    // Letterbox cinematic bars.
    if (cinematic) {
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, 44); ctx.fillRect(0, H - 44, W, 44);
      ctx.fillStyle = "#fff"; ctx.font = "600 14px system-ui"; ctx.textAlign = "center";
      ctx.fillText(`${planet.name} — ${districtAt(s.x)}`, W / 2, H - 18);
    }
  }, [cinematic, districtAt, firstPerson, hue, lod, planet.id, planet.name, still, world]);

  const burst = useCallback((x: number, y: number, n: number) => {
    if (still) return;
    const cap = lod === "low" ? 8 : lod === "high" ? 42 : 22;
    for (let i = 0; i < Math.min(n, cap); i++) {
      state.current.particles.push({
        x, y, vx: (Math.random() - 0.5) * 5, vy: Math.random() * 4,
        r: 2 + Math.random() * 3, hue: Math.floor(Math.random() * 360),
      });
    }
  }, [lod, still]);

  const step = useCallback((dt: number) => {
    const s = state.current;
    s.t += dt * 1000;
    const keyX = (s.keys.has("d") || s.keys.has("arrowright") ? 1 : 0)
      - (s.keys.has("a") || s.keys.has("arrowleft") ? 1 : 0);
    const move = Math.max(-1, Math.min(1, keyX + s.stick.x));
    const speed = s.run || s.keys.has("shift") ? 340 : 185;
    if (!s.hold || move !== 0) s.x = Math.max(40, Math.min(WORLD_W - 40, s.x + move * speed * dt));
    if (move !== 0) s.facing = move > 0 ? 1 : -1;
    if (s.y > GROUND || s.vy > 0) {
      s.vy -= 1500 * dt; s.y = Math.max(GROUND, s.y + s.vy * dt);
      if (s.y === GROUND) s.vy = 0;
    }
    if (!s.hold) { // companion follows with a friendly lag
      const target = s.x - s.facing * 64;
      s.compX += (target - s.compX) * Math.min(1, dt * 3.2);
      s.compY += ((s.y > 10 ? s.y * 0.7 : 0) - s.compY) * Math.min(1, dt * 4);
    }
    s.bolts = s.bolts.filter((b) => {
      b.x += b.vx * dt; b.life -= dt;
      const hit = s.targets.find((t) => !t.popped
        && Math.abs(t.x - b.x) < 24 && Math.abs(t.y - b.y) < 30);
      if (hit) {
        hit.popped = true; burst(hit.x, hit.y, 26);
        setScore((v) => v + 1);
        setHint("Target popped into sparkles! Family-safe star bolts, always.");
        return false;
      }
      return b.life > 0 && b.x > 0 && b.x < WORLD_W;
    });
    s.particles = s.particles.filter((p) => {
      p.x += p.vx; p.y += p.vy; p.vy -= 0.12; return p.y > -20;
    });
    const d = districtAt(s.x);
    setDistrict((prev) => (prev === d ? prev : d));
  }, [burst, districtAt]);

  useEffect(() => {
    if (still) { draw(); return; }
    let raf = 0; let last = performance.now();
    const loop = (now: number) => {
      step(Math.min(0.05, (now - last) / 1000)); last = now; draw();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [draw, step, still]);

  useEffect(() => { if (still) draw(); }, [cinematic, draw, still, viewMode]);

  const jump = useCallback(() => {
    const s = state.current;
    if (s.y === GROUND) { s.vy = 560; if (still) { s.y = 46; draw(); setTimeout(() => { s.y = GROUND; draw(); }, 260); } }
  }, [draw, still]);

  const attack = useCallback(() => {
    const s = state.current;
    s.attackUntil = s.t + 320;
    const near = s.targets.find((t) => !t.popped
      && Math.abs(t.x - (s.x + s.facing * 44)) < 60 && t.y < 170);
    if (near) {
      near.popped = true; burst(near.x, near.y, 26); setScore((v) => v + 1);
      setHint("Sparkle swipe popped a target!");
    } else setHint("Sparkle swipe! Get closer to a floating target to pop it.");
    if (still) draw();
  }, [burst, draw, still]);

  const shoot = useCallback(() => {
    const s = state.current;
    s.bolts.push({ x: s.x + s.facing * 30, y: 74 + s.y, vx: s.facing * 620, life: 1.4 });
    setHint("Star bolt away — it only ever makes sparkles.");
    if (still) { step(0.35); draw(); }
  }, [draw, step, still]);

  const pickUp = useCallback(() => {
    const s = state.current;
    const orb = s.orbs.find((o) => !o.taken && Math.abs(o.x - s.x) < 64);
    if (!orb) { setHint("No loot orb in reach — walk up to a glowing orb, then Pick Up (E)."); return; }
    orb.taken = true; burst(orb.x, orb.y, 18);
    setInventory((v) => {
      const next = v + 1;
      try { localStorage.setItem(`magic-walk-inventory-${planet.id}`, String(next)); } catch { /* on-device best effort */ }
      return next;
    });
    setHint("Loot orb collected and saved in your on-device inventory for this planet.");
    if (still) draw();
  }, [burst, draw, planet.id, still]);

  const talk = useCallback(() => {
    const s = state.current;
    let best: Citizen | null = null; let bestD = Infinity;
    for (const c of world.citizens) {
      const d = Math.abs(c.x - s.x);
      if (d < bestD) { bestD = d; best = c; }
    }
    if (!best || bestD > 150) {
      setDialogue(null);
      setHint("No citizen close enough — walk up to a named citizen, then Talk (T).");
      return;
    }
    setDialogue(best);
    setHint(`${best.name} has a mini-quest for you.`);
  }, [world.citizens]);

  const toggleHold = useCallback(() => {
    const s = state.current;
    s.hold = !s.hold; setHolding(s.hold);
    setHint(s.hold
      ? "Holding position — your companion waits here. Tap Hold again to follow."
      : "Companion following again.");
    if (still) draw();
  }, [draw, still]);

  // Keyboard: WASD / Space / Shift / E / F / T (+ arrows, J attack).
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (/INPUT|TEXTAREA|SELECT/.test(target.tagName) || target.isContentEditable)) return;
      const k = e.key.toLowerCase();
      if (["a", "d", "w", "s", "arrowleft", "arrowright"].includes(k)) {
        state.current.keys.add(k);
        if (still) { // stepped movement in still mode
          const dir = k === "a" || k === "arrowleft" ? -1 : k === "d" || k === "arrowright" ? 1 : 0;
          if (dir) { state.current.x = Math.max(40, Math.min(WORLD_W - 40, state.current.x + dir * 42)); state.current.facing = dir; }
          if (k === "w") jump();
          step(0.01); draw();
        }
        if (k.startsWith("arrow")) e.preventDefault();
      }
      if (k === "shift") state.current.keys.add("shift");
      if (e.code === "Space" && wrapRef.current?.contains(document.activeElement)) {
        e.preventDefault(); jump();
      }
      if (k === "e") pickUp();
      if (k === "f") shoot();
      if (k === "j") attack();
      if (k === "t") talk();
      if (k === "v") chooseView(firstPerson ? "third" : "first");
    };
    const up = (e: KeyboardEvent) => {
      state.current.keys.delete(e.key.toLowerCase());
      if (e.key === "Shift") state.current.keys.delete("shift");
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, [attack, chooseView, draw, firstPerson, jump, pickUp, shoot, step, still, talk]);

  const stickMove = (clientX: number, clientY: number) => {
    const el = stickRef.current; if (!el) return;
    const r = el.getBoundingClientRect();
    let dx = (clientX - (r.left + r.width / 2)) / (r.width / 2);
    let dy = (clientY - (r.top + r.height / 2)) / (r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    state.current.stick = { x: dx, y: dy };
    setKnob({ x: dx * 30, y: dy * 30 });
    if (still && Math.abs(dx) > 0.35) {
      state.current.x = Math.max(40, Math.min(WORLD_W - 40,
        state.current.x + Math.sign(dx) * 42));
      state.current.facing = dx > 0 ? 1 : -1;
      step(0.01); draw();
    }
    if (dy < -0.72) jump();
  };
  const stickEnd = () => {
    state.current.stick = { x: 0, y: 0 }; setKnob({ x: 0, y: 0 });
  };

  const btn = "min-h-[48px] min-w-[48px] rounded-2xl bg-white/10 px-3 py-2 text-sm "
    + "font-semibold text-white active:bg-fuchsia-600/60 focus:outline-none "
    + "focus:ring-2 focus:ring-cyan-300 touch-none select-none";

  return (
    <Card title={`🚶 Walk through ${planet.name}`}
      sub="A living street on this planet: districts, named citizens, your companion at your side. Exploration here is free.">
      <div className="mb-3 flex flex-wrap items-center gap-2" role="group" aria-label="Camera view">
        <span className="text-xs font-bold text-white">👁️ View:</span>
        <button type="button" aria-pressed={firstPerson} onClick={() => chooseView("first")}
          className={`min-h-[48px] min-w-[48px] rounded-full px-4 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-cyan-300 ${firstPerson ? "bg-cyan-300 text-black" : "bg-white/10 text-white"}`}>
          First-person
        </button>
        <button type="button" aria-pressed={!firstPerson} onClick={() => chooseView("third")}
          className={`min-h-[48px] min-w-[48px] rounded-full px-4 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-cyan-300 ${!firstPerson ? "bg-cyan-300 text-black" : "bg-white/10 text-white"}`}>
          Third-person
        </button>
        <span className="text-xs text-slate-300">
          {firstPerson ? "Through your avatar's eyes — hands + wrist phone below." : "Your customized character on screen."} (V toggles)
        </span>
      </div>
      <p className="mb-3 text-xs text-slate-300">
        In first-person you look through your avatar&apos;s eyes and see your
            hands and wrist phone; everyone else still sees your customized character
            features and style. Blocked people are completely invisible to each other —
            mutually — and blocking never kicks or bans anyone.
      </p>
      <div ref={wrapRef} className="relative overflow-hidden rounded-3xl border border-white/10"
        tabIndex={0} role="application"
        aria-label={`Walkable scene on ${planet.name}, ${firstPerson ? "first-person view through your avatar's eyes" : "third-person view of your customized character"}. Use WASD to walk, Space to jump, Shift to run, E to pick up, F to shoot a star bolt, T to talk, V to switch view.`}>
        <canvas ref={canvasRef} role="img"
          aria-label={`${planet.name} street scene, ${world.night ? "night" : "day"}, weather: ${world.weather}, district ${district || world.districts[0]}`} />
        {firstPerson && (
          <div aria-hidden className="pointer-events-none absolute inset-0">
            {/* Crosshair, dead center */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
              <div className="absolute left-1/2 top-1/2 h-[2px] w-6 -translate-x-1/2 -translate-y-1/2 rounded bg-white/90 shadow" />
              <div className="absolute left-1/2 top-1/2 h-6 w-[2px] -translate-x-1/2 -translate-y-1/2 rounded bg-white/90 shadow" />
              <div className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-300" />
            </div>
            <span className="absolute left-3 top-3 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-bold text-white">
              👁️ First-person — your avatar&apos;s eyes
            </span>
            {/* Left hand with wrist phone */}
            <div className="absolute -bottom-3 left-3 flex items-end gap-1">
              <span className="text-6xl drop-shadow-lg" style={{ transform: "rotate(18deg)" }}>🖐️</span>
              <div className="mb-7 w-[74px] rotate-[-8deg] rounded-xl border-2 border-slate-200/80 bg-slate-950/90 p-1.5 shadow-xl">
                <p className="text-[9px] font-black uppercase tracking-wide text-cyan-300">Wrist phone</p>
                <p className="truncate text-[10px] font-bold text-white">📍 {district || world.districts[0]}</p>
                <p className="text-[10px] text-slate-200">🎒 {inventory} orbs · ⭐ {score}</p>
              </div>
            </div>
            {/* Right hand, star bolt ready */}
            <div className="absolute -bottom-3 right-3 flex items-end gap-1">
              <span className="mb-8 text-2xl drop-shadow-[0_0_10px_rgba(253,224,71,0.95)]">⭐</span>
              <span className="text-6xl drop-shadow-lg" style={{ transform: "rotate(-18deg) scaleX(-1)" }}>🖐️</span>
            </div>
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-300">
        <span className="rounded-full bg-white/10 px-2.5 py-1">📍 {district || world.districts[0]}</span>
        <span className="rounded-full bg-white/10 px-2.5 py-1">{world.night ? "🌙 Night" : "☀️ Day"} · {world.weather}</span>
        <span className="rounded-full bg-white/10 px-2.5 py-1">🎒 Loot orbs on-device: {inventory}</span>
        <span className="rounded-full bg-white/10 px-2.5 py-1">⭐ Targets popped: {score}/{world.targets.length}</span>
        <span className="rounded-full bg-white/10 px-2.5 py-1">Particles: {lod} LOD{still ? " · still mode (reduced motion / data saver)" : ""}</span>
        <button type="button" className={`${btn} ml-auto`} aria-pressed={cinematic}
          onClick={() => setCinematic((v) => !v)}>
          🎬 {cinematic ? "Exit cinematic intro" : "Cinematic intro"}
        </button>
      </div>

      <p className="mt-2 text-sm text-cyan-100" role="status" aria-live="polite">{hint}</p>

      {dialogue && (
        <div className="mt-3 rounded-3xl border border-cyan-300/30 bg-cyan-500/10 p-4"
          role="status" aria-live="polite" aria-label={`Talking with ${dialogue.name}`}>
          <p className="text-sm text-white"><b>💬 {dialogue.name}:</b> “{dialogue.line}”</p>
          <p className="mt-2 text-sm text-slate-200">
            <b className="text-white">Mini-quest:</b> {dialogue.quest}
          </p>
          <p className="mt-2 text-xs text-slate-300">
            Cost, shown first: accepting routes you to this planet&apos;s quest layer below.
            Quest actions there cost 1 credit on success only — never on failure — and the
            owner pays 0. Nothing is charged in this walk-through.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href="#planet-quests"
              className="inline-flex min-h-[48px] items-center rounded-2xl bg-fuchsia-600 px-4 py-2 text-sm font-semibold text-white">
              Accept mini-quest → quest layer
            </a>
            <button type="button" className={btn} onClick={() => setDialogue(null)}>
              Not now
            </button>
          </div>
        </div>
      )}

      <div className="mt-4 flex items-end justify-between gap-3">
        <div ref={stickRef} role="slider" aria-label="Analog stick: drag to walk, push up to jump"
          aria-valuemin={-1} aria-valuemax={1} aria-valuenow={Math.round(knob.x / 30 * 10) / 10}
          tabIndex={0}
          className="relative h-28 w-28 shrink-0 touch-none rounded-full border border-white/20 bg-white/5 focus:outline-none focus:ring-2 focus:ring-cyan-300"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); stickMove(e.clientX, e.clientY); }}
          onPointerMove={(e) => { if (e.buttons) stickMove(e.clientX, e.clientY); }}
          onPointerUp={stickEnd} onPointerCancel={stickEnd}>
          <div aria-hidden className="absolute left-1/2 top-1/2 h-12 w-12 rounded-full bg-fuchsia-500/80 shadow-lg"
            style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }} />
          <span className="absolute inset-x-0 -bottom-5 text-center text-[11px] text-slate-400">walk stick</span>
        </div>

        <div className="grid grid-cols-3 gap-2 pb-1" aria-label="Walk-through action buttons">
          <button type="button" className={btn} aria-label="Jump (Space)" onClick={jump}>⬆ Jump</button>
          <button type="button" className={btn} aria-label="Attack with a sparkle swipe (J)" onClick={attack}>✨ Attack</button>
          <button type="button" className={btn} aria-label="Hold position; companion waits" aria-pressed={holding} onClick={toggleHold}>✋ Hold</button>
          <button type="button" className={btn} aria-label="Run (hold, or Shift)"
            onPointerDown={() => { state.current.run = true; }}
            onPointerUp={() => { state.current.run = false; }}
            onPointerLeave={() => { state.current.run = false; }}>🏃 Run</button>
          <button type="button" className={btn} aria-label="Pick up loot orb (E)" onClick={pickUp}>🎒 Pick Up</button>
          <button type="button" className={btn} aria-label="Shoot a family-safe star bolt (F)" onClick={shoot}>⭐ Shoot</button>
          <button type="button" className={`${btn} col-span-3`} aria-label="Talk to nearest citizen (T)" onClick={talk}>
            💬 Talk to nearest citizen
          </button>
        </div>
      </div>
      <p className="mt-6 text-xs text-slate-400">
        Keyboard: WASD walk · Space jump · Shift run · E pick up · F shoot star bolt ·
        T talk · J sparkle attack · V first/third-person view. Star bolts only pop floating targets into sparkles —
        no gore, ever. Loot inventory is saved on this device for this planet.
      </p>
    </Card>
  );
}
