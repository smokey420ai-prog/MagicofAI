"use client";
/* Magic Royale practice arena (v45) — original Magic island, names,
 * loot and mechanics. HONEST LABELS: this is a FREE on-device
 * practice arena vs labelled device-run AI bots. The real human
 * lobby above is separate (1 credit per drop, charged on drop
 * success, owner James 0); this arena charges nothing and makes
 * no 100-human or server-authoritative claim. Ranked points are
 * on-device only. Family-safe cartoon starlight eliminations. */
import { useCallback, useEffect, useRef, useState } from "react";

const W = 720, H = 480;
const POIS = [
  { name: "Lantern Harbor", x: 140, y: 120, hue: 190 },
  { name: "Crystal Hollow", x: 580, y: 110, hue: 265 },
  { name: "Ember Orchard", x: 130, y: 370, hue: 24 },
  { name: "Moonmoth Meadows", x: 360, y: 240, hue: 150 },
  { name: "Starforge Yard", x: 600, y: 375, hue: 42 },
  { name: "Velvet Lagoon", x: 365, y: 90, hue: 320 },
] as const;
const RARITIES = [
  { name: "Common", color: "#94a3b8", power: 10 },
  { name: "Uncommon", color: "#34d399", power: 13 },
  { name: "Rare", color: "#38bdf8", power: 16 },
  { name: "Epic", color: "#a78bfa", power: 20 },
  { name: "Legendary", color: "#f59e0b", power: 25 },
  { name: "Mythic", color: "#f472b6", power: 32 },
] as const;
const BOT_NAMES = ["Nova", "Pip", "Fern", "Juno", "Willa", "Sprocket", "Fenn", "Coral", "Miri", "Sef", "Starla", "Boulder", "Fizz", "Tide", "Luma"];
const EMOTES = ["✨ Star Twirl", "🙌 Comet Cheer", "🌙 Moon Bow", "🎉 Lantern Dance"];
const TALK = [
  "Pocket Dragon: “Storm's coming — stay inside the ring!”",
  "Pocket Dragon: “Chests glow brighter the rarer they are.”",
  "Pocket Dragon: “Harvest starwood, stone and crystal to build.”",
  "Pocket Dragon: “Knock me down and hold Hold beside me to revive.”",
];
const LADDER = [
  { name: "Spark", at: 0 }, { name: "Ember", at: 100 }, { name: "Comet", at: 300 },
  { name: "Nebula", at: 600 }, { name: "Aurora", at: 1000 }, { name: "Starlight Champion", at: 1600 },
];
const RANK_KEY = "magic-royale-v45-ranked-on-device";
type ViewMode = "first" | "third";
const VIEW_KEY = "magic-view-mode-v45";

type Phase = "briefing" | "dropping" | "playing" | "ended";
type Piece = "wall" | "ramp" | "floor";
interface Bot { id: number; name: string; x: number; y: number; hp: number; shield: number; alive: boolean; hue: number; cool: number; tx: number; ty: number }
interface Node_ { x: number; y: number; kind: "starwood" | "stone" | "crystal"; hp: number }
interface Chest { x: number; y: number; rarity: number; opened: boolean; supply?: boolean }
interface Build { x: number; y: number; piece: Piece; hp: number }
interface Shot { x: number; y: number; vx: number; vy: number; from: number; dmg: number }

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

export default function RoyaleArenaV45() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const raf = useRef(0);
  const reduced = useRef(false);
  const [phase, setPhase] = useState<Phase>("briefing");
  const phaseRef = useRef<Phase>("briefing");
  const [poi, setPoi] = useState<(typeof POIS)[number]>(POIS[3]);
  const [zeroBuild, setZeroBuild] = useState(false);
  const [respawnMode, setRespawnMode] = useState(false);
  const [piece, setPiece] = useState<Piece>("wall");
  const [ranked, setRanked] = useState({ points: 0, wins: 0, matches: 0 });
  const [stickKnob, setStickKnob] = useState({ x: 0, y: 0 });
  const [viewMode, setViewMode] = useState<ViewMode>("third");
  const viewRef = useRef<ViewMode>("third"); // draw loop reads the ref
  const firstPerson = viewMode === "first";
  const [hud, setHud] = useState({
    hp: 100, shield: 0, alive: 0, kills: 0, wood: 0, stone: 0, crystal: 0,
    weapon: "Spark Wand (Common)", rarityColor: RARITIES[0].color as string,
    stormIn: 0, stormR: 430, respawns: 0, companion: "ready", placement: 0,
    status: "Pick a landing spot, then sky-drop from the Starship Aurora.",
  });
  const g = useRef({
    tick: 0, dropT: 0, ended: false, kills: 0, respawns: 0, reviveUsed: false,
    me: { x: W / 2, y: H / 2, hp: 100, shield: 0, knocked: false, knockT: 0, jumpT: 0, faceX: 1, faceY: 0, cool: 0, run: false },
    pal: { x: W / 2 + 34, y: H / 2 + 20, hp: 60, knocked: false },
    bots: [] as Bot[], nodes: [] as Node_[], chests: [] as Chest[],
    builds: [] as Build[], shots: [] as Shot[],
    mats: { wood: 0, stone: 0, crystal: 0 },
    weapon: { name: "Spark Wand", rarity: 0, power: RARITIES[0].power as number },
    storm: { r: 430, target: 430, timer: 45, phase: 0 },
    keys: new Set<string>(), held: new Set<string>(),
    stick: { x: 0, y: 0 }, emote: "", emoteT: 0, talkI: 0, channel: 0,
    supplyAt: 1500, zeroBuild: false, respawnMode: false, piece: "wall" as Piece,
    poi: POIS[3] as (typeof POIS)[number],
  });

  useEffect(() => {
    reduced.current = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    try {
      if (localStorage.getItem(VIEW_KEY) === "first") {
        viewRef.current = "first"; setViewMode("first");
      }
      const raw = localStorage.getItem(RANK_KEY);
      if (raw) setRanked({ points: 0, wins: 0, matches: 0, ...JSON.parse(raw) });
    } catch { /* ignore */ }
    draw();
    return () => cancelAnimationFrame(raf.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setPhaseBoth = (p: Phase) => { phaseRef.current = p; setPhase(p); };
  const chooseView = useCallback((mode: ViewMode) => {
    viewRef.current = mode; setViewMode(mode);
    try { localStorage.setItem(VIEW_KEY, mode); } catch { /* on-device best effort */ }
    setHud((h) => ({ ...h, status: mode === "first"
      ? "👁️ First-person: looking through your avatar's eyes — hands and wrist phone below, crosshair centered. Everyone else still sees your customized character."
      : "🧑 Third-person: your customized character is on screen, features and style visible to everyone else too." }));
  }, []);
  const say = (status: string) => setHud((h) => ({ ...h, status }));

  const syncHud = useCallback(() => {
    const s = g.current;
    setHud((h) => ({
      ...h,
      hp: Math.max(0, Math.round(s.me.hp)), shield: Math.round(s.me.shield),
      alive: s.bots.filter((b) => b.alive).length + (s.me.knocked ? 0 : 1),
      kills: s.kills, wood: s.mats.wood, stone: s.mats.stone, crystal: s.mats.crystal,
      weapon: `${s.weapon.name} (${RARITIES[s.weapon.rarity].name})`,
      rarityColor: RARITIES[s.weapon.rarity].color,
      stormIn: Math.max(0, Math.ceil(s.storm.timer)), stormR: Math.round(s.storm.r),
      respawns: s.respawns,
      companion: s.pal.knocked ? "KNOCKED — hold Hold beside Pocket Dragon to revive" : `Pocket Dragon ${Math.max(0, Math.round(s.pal.hp))} HP`,
    }));
  }, []);

  const start = useCallback(() => {
    const s = g.current;
    const rnd = Math.random;
    s.tick = 0; s.dropT = 0; s.ended = false; s.kills = 0; s.reviveUsed = false;
    s.respawns = respawnMode ? 3 : 0;
    s.zeroBuild = zeroBuild; s.respawnMode = respawnMode; s.piece = piece; s.poi = poi;
    s.me = { x: poi.x, y: poi.y, hp: 100, shield: zeroBuild ? 50 : 0, knocked: false, knockT: 0, jumpT: 0, faceX: 1, faceY: 0, cool: 0, run: false };
    s.pal = { x: poi.x + 34, y: poi.y + 22, hp: 60, knocked: false };
    s.bots = BOT_NAMES.map((name, i) => {
      const p = POIS[i % POIS.length];
      return {
        id: i + 1, name: `${name} (device AI bot)`,
        x: clamp(p.x + (rnd() - 0.5) * 220, 40, W - 40), y: clamp(p.y + (rnd() - 0.5) * 160, 40, H - 40),
        hp: 100, shield: rnd() < 0.4 ? 40 : 0, alive: true, hue: (i * 53) % 360,
        cool: 60 + rnd() * 90, tx: W / 2, ty: H / 2,
      };
    });
    const kinds = ["starwood", "stone", "crystal"] as const;
    s.nodes = Array.from({ length: 42 }, (_, i) => ({
      x: 50 + rnd() * (W - 100), y: 45 + rnd() * (H - 90),
      kind: kinds[i % 3], hp: 3,
    }));
    s.chests = Array.from({ length: 16 }, () => {
      const roll = rnd();
      const rarity = roll < 0.34 ? 0 : roll < 0.58 ? 1 : roll < 0.78 ? 2 : roll < 0.91 ? 3 : roll < 0.98 ? 4 : 5;
      return { x: 55 + rnd() * (W - 110), y: 50 + rnd() * (H - 100), rarity, opened: false };
    });
    s.builds = []; s.shots = [];
    s.mats = { wood: 20, stone: 10, crystal: 0 };
    s.weapon = { name: "Spark Wand", rarity: 0, power: RARITIES[0].power };
    s.storm = { r: 430, target: 430, timer: 45, phase: 0 };
    s.supplyAt = 60 * 35; s.channel = 0; s.emote = "";
    setHud((h) => ({ ...h, placement: 0, status: `🛸 Starship Aurora overhead — gliding to ${poi.name}. ${respawnMode ? "Respawn Relay on: 3 respawns." : "Last avatar standing."} ${zeroBuild ? "Zero-Build: no building, +50 shield." : "Building on."}` }));
    setPhaseBoth(reduced.current ? "playing" : "dropping");
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(loop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poi, zeroBuild, respawnMode, piece]);

  const finish = useCallback((placement: number, won: boolean) => {
    const s = g.current;
    if (s.ended) return;
    s.ended = true;
    setPhaseBoth("ended");
    const gained = Math.max(5, (16 - placement) * 6) + s.kills * 10 + (won ? 80 : 0);
    setRanked((prev) => {
      const next = { points: prev.points + gained, wins: prev.wins + (won ? 1 : 0), matches: prev.matches + 1 };
      try { localStorage.setItem(RANK_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
    setHud((h) => ({
      ...h, placement,
      status: won
        ? `🏆 VICTORY CEREMONY — Starlight Champion of the practice island! ${s.kills} eliminations, +${gained} on-device ranked points. Confetti comets for you and Pocket Dragon! 🎉`
        : `✨ Placement #${placement} of 16 in the practice arena — ${s.kills} eliminations, +${gained} on-device ranked points. Drop again free, or join the real human lobby above.`,
    }));
  }, []);

  const hurtMe = useCallback((dmg: number) => {
    const s = g.current;
    if (s.me.knocked || s.ended) return;
    let rest = dmg;
    if (s.me.shield > 0) { const a = Math.min(s.me.shield, rest); s.me.shield -= a; rest -= a; }
    s.me.hp -= rest;
    if (s.me.hp > 0) return;
    s.me.hp = 0;
    if (s.respawnMode && s.respawns > 0) {
      s.respawns--; s.me.hp = 100; s.me.shield = 50;
      s.me.x = s.poi.x; s.me.y = s.poi.y;
      say(`🌠 Respawn Relay! Back at ${s.poi.name} — ${s.respawns} respawn(s) left.`);
    } else if (!s.pal.knocked && !s.reviveUsed) {
      s.me.knocked = true; s.me.knockT = 60 * 9;
      say("💫 You're knocked! Pocket Dragon is coming to revive you — hold on!");
    } else {
      finish(s.bots.filter((b) => b.alive).length + 1, false);
    }
  }, [finish]);

  const hurtBot = useCallback((b: Bot, dmg: number, byMe: boolean) => {
    let rest = dmg;
    if (b.shield > 0) { const a = Math.min(b.shield, rest); b.shield -= a; rest -= a; }
    b.hp -= rest;
    if (b.hp <= 0 && b.alive) {
      b.alive = false;
      if (byMe) { g.current.kills++; say(`💫 You eliminated ${b.name} in a burst of starlight!`); }
      if (g.current.bots.every((x) => !x.alive)) finish(1, true);
    }
  }, [finish]);

  /* ---- actions (buttons + keyboard share these) ---- */
  const act = useCallback((name: string) => {
    const s = g.current;
    if (phaseRef.current !== "playing" || s.ended) return;
    if (name === "jump" && s.me.jumpT <= 0 && !s.me.knocked) { s.me.jumpT = 22; }
    if (name === "run") { s.me.run = !s.me.run; say(s.me.run ? "🏃 Running!" : "🚶 Walking pace."); }
    if (name === "talk") { say(TALK[s.talkI++ % TALK.length]); s.emote = "💬"; s.emoteT = 90; }
    if (name.startsWith("emote:")) { s.emote = EMOTES[Number(name.slice(6))]; s.emoteT = 150; say(`🎭 Emote: ${s.emote}`); }
    if (name === "attack" && !s.me.knocked) {
      const node = s.nodes.filter((n) => n.hp > 0 && dist(n.x, n.y, s.me.x, s.me.y) < 52)
        .sort((a, b) => dist(a.x, a.y, s.me.x, s.me.y) - dist(b.x, b.y, s.me.x, s.me.y))[0];
      const bot = s.bots.filter((b) => b.alive && dist(b.x, b.y, s.me.x, s.me.y) < 46)[0];
      if (bot) hurtBot(bot, 14, true);
      else if (node) {
        node.hp--;
        if (node.kind === "starwood") s.mats.wood += 8;
        if (node.kind === "stone") s.mats.stone += 8;
        if (node.kind === "crystal") s.mats.crystal += 5;
        say(`⛏️ Harvested ${node.kind} (+${node.kind === "crystal" ? 5 : 8}). Mats: 🪵${s.mats.wood} 🪨${s.mats.stone} 🔮${s.mats.crystal}`);
      } else say("⛏️ Swing! Move beside a tree, rock or crystal to harvest.");
    }
    if (name === "shoot" && !s.me.knocked && s.me.cool <= 0) {
      s.me.cool = 16;
      const target = s.bots.filter((b) => b.alive)
        .sort((a, b) => dist(a.x, a.y, s.me.x, s.me.y) - dist(b.x, b.y, s.me.x, s.me.y))[0];
      let vx = s.me.faceX, vy = s.me.faceY;
      if (target && dist(target.x, target.y, s.me.x, s.me.y) < 300) {
        const d = dist(target.x, target.y, s.me.x, s.me.y) || 1;
        vx = (target.x - s.me.x) / d; vy = (target.y - s.me.y) / d;
      }
      s.shots.push({ x: s.me.x, y: s.me.y - 6, vx: vx * 8.5, vy: vy * 8.5, from: 0, dmg: s.weapon.power });
    }
    if (name === "pickup" && !s.me.knocked) {
      const chest = s.chests.filter((c) => !c.opened && dist(c.x, c.y, s.me.x, s.me.y) < 52)
        .sort((a, b) => dist(a.x, a.y, s.me.x, s.me.y) - dist(b.x, b.y, s.me.x, s.me.y))[0];
      if (!chest) { say("🎁 No chest or supply drop in reach — follow the glowing colors."); return; }
      chest.opened = true;
      const r = RARITIES[chest.rarity];
      const names = ["Spark Wand", "Willow Bow", "Prism Blaster", "Nebula Launcher", "Aurora Cannon", "Mythic Starfall Wand"];
      if (chest.rarity >= s.weapon.rarity) s.weapon = { name: names[chest.rarity], rarity: chest.rarity, power: r.power };
      s.me.shield = clamp(s.me.shield + 25 + chest.rarity * 8, 0, 100);
      s.me.hp = clamp(s.me.hp + 20, 0, 100);
      say(`${chest.supply ? "🪂 Supply drop" : "🎁 Chest"} opened: ${r.name} ${names[chest.rarity]} + shield & heal!`);
    }
    if (name === "build") {
      if (s.zeroBuild) { say("🚫 Zero-Build mode: building is off — your shield is your wall."); return; }
      const cost = s.piece === "floor" ? 6 : 10;
      if (s.mats.wood + s.mats.stone < cost) { say("🧱 Need more starwood/stone — harvest first (Attack beside a node)."); return; }
      let left = cost;
      const fromWood = Math.min(s.mats.wood, left); s.mats.wood -= fromWood; left -= fromWood;
      s.mats.stone -= left;
      s.builds.push({ x: s.me.x + s.me.faceX * 40, y: s.me.y + s.me.faceY * 40, piece: s.piece, hp: 90 });
      say(`🧱 Built a starlight ${s.piece} (−${cost} mats).`);
    }
    syncHud();
  }, [hurtBot, syncHud]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && ["INPUT", "SELECT", "TEXTAREA"].includes(t.tagName)) return;
      if (e.key.toLowerCase() === "v") {
        chooseView(viewRef.current === "first" ? "third" : "first"); return;
      }
      if (phaseRef.current !== "playing") return;
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
      g.current.keys.add(k);
      if (k === " ") act("jump");
      if (k === "j") act("attack");
      if (k === "k") act("shoot");
      if (k === "e") act("pickup");
      if (k === "b") act("build");
      if (k === "t") act("talk");
      if (k === "shift") act("run");
      if (k === "q") {
        const order: Piece[] = ["wall", "ramp", "floor"];
        const next = order[(order.indexOf(g.current.piece) + 1) % 3];
        g.current.piece = next; setPiece(next); say(`🧱 Build piece: ${next}`);
      }
      if (["1", "2", "3", "4"].includes(k)) act(`emote:${Number(k) - 1}`);
    };
    const up = (e: KeyboardEvent) => g.current.keys.delete(e.key.toLowerCase());
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, [act, chooseView]);

  /* ---- game loop ---- */
  const loop = useCallback(() => {
    const s = g.current;
    if (phaseRef.current === "dropping") {
      s.dropT++;
      if (s.dropT > 150) { setPhaseBoth("playing"); say(`🪂 Landed at ${s.poi.name}! Loot chests, harvest, watch the Nebula Storm.`); }
    } else if (phaseRef.current === "playing" && !s.ended) {
      s.tick++;
      if (s.me.cool > 0) s.me.cool--;
      if (s.me.jumpT > 0) s.me.jumpT--;
      if (s.emoteT > 0) s.emoteT--;
      // movement: stick + keys
      let dx = s.stick.x, dy = s.stick.y;
      if (s.keys.has("a") || s.keys.has("arrowleft")) dx -= 1;
      if (s.keys.has("d") || s.keys.has("arrowright")) dx += 1;
      if (s.keys.has("w") || s.keys.has("arrowup")) dy -= 1;
      if (s.keys.has("s") || s.keys.has("arrowdown")) dy += 1;
      const mag = Math.hypot(dx, dy);
      if (mag > 0.15 && !s.me.knocked) {
        const sp = (s.me.run ? 4.6 : 3.1) * (s.me.jumpT > 0 ? 1.25 : 1);
        s.me.x = clamp(s.me.x + (dx / mag) * sp * Math.min(1, mag), 24, W - 24);
        s.me.y = clamp(s.me.y + (dy / mag) * sp * Math.min(1, mag), 24, H - 24);
        s.me.faceX = dx / mag; s.me.faceY = dy / mag;
      }
      // held buttons: shoot repeat + hold channel (harvest / revive)
      if (s.held.has("shoot")) act("shoot");
      if (s.held.has("hold")) {
        if (s.pal.knocked && dist(s.pal.x, s.pal.y, s.me.x, s.me.y) < 56) {
          s.channel++;
          if (s.channel % 30 === 0) say(`🫶 Reviving Pocket Dragon… ${Math.min(100, Math.round((s.channel / 120) * 100))}%`);
          if (s.channel >= 120) { s.pal.knocked = false; s.pal.hp = 40; s.channel = 0; say("🐉 Pocket Dragon revived! Back in the fight."); }
        } else if (s.tick % 24 === 0) act("attack");
      } else s.channel = 0;
      // companion follow + revive player
      if (!s.pal.knocked) {
        const tx = s.me.knocked ? s.me.x + 20 : s.me.x - s.me.faceX * 36;
        const ty = s.me.knocked ? s.me.y + 8 : s.me.y - s.me.faceY * 36 + 14;
        const d = dist(tx, ty, s.pal.x, s.pal.y);
        if (d > 8) { s.pal.x += ((tx - s.pal.x) / d) * Math.min(3.6, d); s.pal.y += ((ty - s.pal.y) / d) * Math.min(3.6, d); }
        if (s.me.knocked && d < 60) {
          s.me.knockT -= 3;
          if (s.me.knockT <= 60 * 6) { s.me.knocked = false; s.me.hp = 40; s.reviveUsed = true; say("🐉 Pocket Dragon revived you at 40 HP!"); }
        }
      }
      if (s.me.knocked) {
        s.me.knockT--;
        if (s.me.knockT <= 0) finish(s.bots.filter((b) => b.alive).length + 1, false);
      }
      // Nebula Storm: shrink phases with timer + damage outside
      s.storm.timer -= 1 / 60;
      if (s.storm.timer <= 0 && s.storm.phase < 6) {
        s.storm.phase++;
        s.storm.target = Math.max(60, 430 - s.storm.phase * 62);
        s.storm.timer = 40;
        say(`🌌 Nebula Storm shrinking — ring closing to ${Math.round(s.storm.target)}! Get inside.`);
      }
      if (s.storm.r > s.storm.target) s.storm.r = Math.max(s.storm.target, s.storm.r - 0.35);
      const stormDmg = 2 + s.storm.phase;
      if (s.tick % 30 === 0) {
        if (dist(s.me.x, s.me.y, W / 2, H / 2) > s.storm.r && !s.me.knocked) hurtMe(stormDmg);
        if (dist(s.pal.x, s.pal.y, W / 2, H / 2) > s.storm.r && !s.pal.knocked) {
          s.pal.hp -= stormDmg;
          if (s.pal.hp <= 0) { s.pal.knocked = true; say("💫 Pocket Dragon knocked by the Nebula Storm — revive with Hold!"); }
        }
        for (const b of s.bots) if (b.alive && dist(b.x, b.y, W / 2, H / 2) > s.storm.r) hurtBot(b, stormDmg, false);
      }
      // supply drop
      if (s.tick === s.supplyAt) {
        const a = Math.random() * Math.PI * 2, rr = Math.random() * Math.min(200, s.storm.r * 0.6);
        s.chests.push({ x: W / 2 + Math.cos(a) * rr, y: H / 2 + Math.sin(a) * rr, rarity: 4 + (Math.random() < 0.35 ? 1 : 0), opened: false, supply: true });
        say("🪂 A glowing supply drop is falling inside the ring — Legendary or better!");
        s.supplyAt = s.tick + 60 * 55;
      }
      // bots (labelled device AI): roam to ring, fight, shoot player/companion
      for (const b of s.bots) {
        if (!b.alive) continue;
        if (s.tick % 90 === b.id % 90) {
          const a = Math.random() * Math.PI * 2, rr = Math.random() * s.storm.r * 0.75;
          b.tx = clamp(W / 2 + Math.cos(a) * rr, 30, W - 30);
          b.ty = clamp(H / 2 + Math.sin(a) * rr, 30, H - 30);
        }
        const d = dist(b.tx, b.ty, b.x, b.y);
        if (d > 10) { b.x += ((b.tx - b.x) / d) * 1.9; b.y += ((b.ty - b.y) / d) * 1.9; }
        b.cool--;
        const dMe = dist(b.x, b.y, s.me.x, s.me.y);
        const dPal = dist(b.x, b.y, s.pal.x, s.pal.y);
        if (b.cool <= 0 && !s.me.knocked && dMe < 230) {
          const dd = dMe || 1;
          s.shots.push({ x: b.x, y: b.y, vx: ((s.me.x - b.x) / dd) * 6.2, vy: ((s.me.y - b.y) / dd) * 6.2, from: b.id, dmg: 7 });
          b.cool = 55 + Math.random() * 70;
        } else if (b.cool <= 0 && !s.pal.knocked && dPal < 170 && Math.random() < 0.4) {
          const dd = dPal || 1;
          s.shots.push({ x: b.x, y: b.y, vx: ((s.pal.x - b.x) / dd) * 6.2, vy: ((s.pal.y - b.y) / dd) * 6.2, from: b.id, dmg: 6 });
          b.cool = 70 + Math.random() * 70;
        } else if (b.cool <= 0 && Math.random() < 0.012) {
          // bots also skirmish each other so the island thins out
          const other = s.bots.find((o) => o.alive && o.id !== b.id && dist(o.x, o.y, b.x, b.y) < 260);
          if (other) hurtBot(other, 9, false);
          b.cool = 80;
        }
      }
      // shots vs builds / people
      s.shots = s.shots.filter((sh) => {
        sh.x += sh.vx; sh.y += sh.vy;
        if (sh.x < 0 || sh.x > W || sh.y < 0 || sh.y > H) return false;
        const build = s.builds.find((bd) => bd.piece !== "floor" && dist(bd.x, bd.y, sh.x, sh.y) < 24);
        if (build) { build.hp -= sh.dmg * 2; return false; }
        if (sh.from === 0) {
          const hit = s.bots.find((b) => b.alive && dist(b.x, b.y, sh.x, sh.y) < 18);
          if (hit) { hurtBot(hit, sh.dmg, true); return false; }
        } else {
          if (!s.me.knocked && dist(s.me.x, s.me.y, sh.x, sh.y) < 18) { hurtMe(sh.dmg); return false; }
          if (!s.pal.knocked && dist(s.pal.x, s.pal.y, sh.x, sh.y) < 16) {
            s.pal.hp -= sh.dmg;
            if (s.pal.hp <= 0) { s.pal.knocked = true; say("💫 Pocket Dragon knocked! Stand close and hold Hold to revive."); }
            return false;
          }
        }
        return true;
      });
      s.builds = s.builds.filter((bd) => bd.hp > 0);
      if (s.tick % 6 === 0) syncHud();
    }
    draw();
    if (phaseRef.current === "dropping" || phaseRef.current === "playing") {
      raf.current = requestAnimationFrame(loop);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [act, finish, hurtBot, hurtMe, syncHud]);

  /* ---- canvas (top-down / 2.5D island) ---- */
  const draw = useCallback(() => {
    const cv = canvasRef.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const s = g.current;
    const t = reduced.current ? 0 : performance.now() / 1000;
    // sky-sea + island
    const sea = ctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, 520);
    sea.addColorStop(0, "#1b2a6b"); sea.addColorStop(1, "#05081f");
    ctx.fillStyle = sea; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.25 + ((i * 37) % 10) / 14})`;
      ctx.fillRect((i * 97) % W, (i * 61) % H, 1.6, 1.6);
    }
    // First-person: zoom in centered on your avatar (its body is
    // hidden below — you look through its eyes). The sky-drop stays
    // wide, like looking down at the island while gliding.
    const first = viewRef.current === "first";
    const zoomed = first && phaseRef.current !== "dropping";
    if (zoomed) {
      ctx.save();
      ctx.translate(W / 2, H / 2); ctx.scale(1.9, 1.9); ctx.translate(-s.me.x, -s.me.y);
    }
    const isle = ctx.createRadialGradient(W / 2, H / 2 - 30, 60, W / 2, H / 2, 380);
    isle.addColorStop(0, "#2c5f4f"); isle.addColorStop(0.7, "#1e4638"); isle.addColorStop(1, "#c2a15c");
    ctx.beginPath(); ctx.ellipse(W / 2, H / 2, 345, 222, 0, 0, Math.PI * 2);
    ctx.fillStyle = isle; ctx.fill();
    ctx.strokeStyle = "rgba(125,211,252,.7)"; ctx.lineWidth = 3; ctx.stroke();
    // POI districts
    ctx.textAlign = "center";
    for (const p of POIS) {
      ctx.beginPath(); ctx.arc(p.x, p.y, 52, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${p.hue},85%,60%,.16)`; ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.font = "600 11px system-ui";
      ctx.fillText(p.name, p.x, p.y - 58);
      ctx.fillStyle = `hsl(${p.hue} 90% 72%)`;
      ctx.fillRect(p.x - 9, p.y - 16, 18, 16); // little 2.5D rooftops
      ctx.beginPath(); ctx.moveTo(p.x - 12, p.y - 16); ctx.lineTo(p.x, p.y - 28); ctx.lineTo(p.x + 12, p.y - 16);
      ctx.closePath(); ctx.fill();
    }
    // harvest nodes
    for (const n of s.nodes) {
      if (n.hp <= 0) continue;
      ctx.font = "17px serif";
      ctx.fillText(n.kind === "starwood" ? "🌲" : n.kind === "stone" ? "🪨" : "🔮", n.x, n.y + 6);
    }
    // chests / supply drops (rarity color glow)
    for (const c of s.chests) {
      if (c.opened) continue;
      const col = RARITIES[c.rarity].color;
      ctx.save();
      ctx.shadowColor = col; ctx.shadowBlur = reduced.current ? 6 : 12 + Math.sin(t * 4) * 5;
      ctx.fillStyle = col;
      ctx.fillRect(c.x - 11, c.y - 8, 22, 16);
      ctx.restore();
      ctx.font = "13px serif"; ctx.fillText(c.supply ? "🪂" : "🎁", c.x, c.y - 14);
      ctx.font = "600 9px system-ui"; ctx.fillStyle = col;
      ctx.fillText(RARITIES[c.rarity].name, c.x, c.y + 20);
    }
    // builds
    for (const bd of s.builds) {
      ctx.fillStyle = "rgba(125,211,252,.55)";
      ctx.strokeStyle = "#e0f2fe"; ctx.lineWidth = 1.5;
      if (bd.piece === "wall") { ctx.fillRect(bd.x - 24, bd.y - 18, 48, 30); ctx.strokeRect(bd.x - 24, bd.y - 18, 48, 30); }
      if (bd.piece === "floor") { ctx.fillRect(bd.x - 24, bd.y - 10, 48, 20); ctx.strokeRect(bd.x - 24, bd.y - 10, 48, 20); }
      if (bd.piece === "ramp") {
        ctx.beginPath(); ctx.moveTo(bd.x - 24, bd.y + 14); ctx.lineTo(bd.x + 24, bd.y + 14); ctx.lineTo(bd.x + 24, bd.y - 20);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
    // Nebula Storm ring + outside tint
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.arc(W / 2, H / 2, s.storm.r, 0, Math.PI * 2, true);
    ctx.fillStyle = "rgba(168,85,247,.28)"; ctx.fill();
    ctx.beginPath(); ctx.arc(W / 2, H / 2, s.storm.r, 0, Math.PI * 2);
    ctx.strokeStyle = "#e879f9"; ctx.lineWidth = 4; ctx.stroke();
    // bots (labelled)
    for (const b of s.bots) {
      if (!b.alive) continue;
      ctx.beginPath(); ctx.arc(b.x, b.y, 13, 0, Math.PI * 2);
      ctx.fillStyle = `hsl(${b.hue} 85% 58%)`; ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.65)"; ctx.lineWidth = 2; ctx.stroke();
      ctx.font = "12px serif"; ctx.fillText("🤖", b.x, b.y + 4);
      ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillRect(b.x - 16, b.y - 24, 32, 4);
      ctx.fillStyle = "#34d399"; ctx.fillRect(b.x - 16, b.y - 24, 32 * clamp(b.hp, 0, 100) / 100, 4);
      ctx.font = "600 8.5px system-ui"; ctx.fillStyle = "rgba(255,255,255,.92)";
      ctx.fillText(b.name, b.x, b.y - 29);
    }
    // companion
    ctx.font = "20px serif";
    ctx.fillText(s.pal.knocked ? "💫🐉" : "🐉", s.pal.x, s.pal.y + 7);
    ctx.font = "600 9px system-ui"; ctx.fillStyle = "#a7f3d0";
    ctx.fillText(s.pal.knocked ? "Pocket Dragon KNOCKED" : "Pocket Dragon (companion)", s.pal.x, s.pal.y - 16);
    // Player: shown in third-person (customized character); in
    // first-person the body is hidden — you are behind its eyes.
    // Jump lifts the sprite off its shadow.
    const lift = s.me.jumpT > 0 ? Math.sin((22 - s.me.jumpT) / 22 * Math.PI) * 20 : 0;
    if (!first) {
    ctx.beginPath(); ctx.ellipse(s.me.x, s.me.y + 14, 13, 5, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0,0,0,.4)"; ctx.fill();
    ctx.beginPath(); ctx.arc(s.me.x, s.me.y - lift, 15, 0, Math.PI * 2);
    ctx.fillStyle = s.me.knocked ? "#64748b" : "#f59e0b"; ctx.fill();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.stroke();
    ctx.font = "14px serif"; ctx.fillText(s.me.knocked ? "💫" : "🧑‍🚀", s.me.x, s.me.y - lift + 5);
    ctx.font = "700 10px system-ui"; ctx.fillStyle = "#fff";
    ctx.fillText(s.me.knocked ? "You — KNOCKED" : "You (your customized character)", s.me.x, s.me.y - lift - 22);
    } else if (s.me.knocked) {
      ctx.font = "700 11px system-ui"; ctx.fillStyle = "#fda4af";
      ctx.fillText("💫 KNOCKED — Pocket Dragon, help!", s.me.x, s.me.y - 30);
    }
    if (s.emoteT > 0 && s.emote) {
      ctx.font = "600 12px system-ui";
      const wdt = ctx.measureText(s.emote).width + 16;
      ctx.fillStyle = "rgba(0,0,0,.72)";
      ctx.beginPath(); ctx.roundRect(s.me.x - wdt / 2, s.me.y - lift - 58, wdt, 22, 10); ctx.fill();
      ctx.fillStyle = "#fde68a"; ctx.fillText(s.emote, s.me.x, s.me.y - lift - 43);
    }
    for (const sh of s.shots) {
      ctx.beginPath(); ctx.arc(sh.x, sh.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = sh.from === 0 ? "#fbbf24" : "#f472b6"; ctx.fill();
    }
    if (zoomed) ctx.restore();
    // sky-drop intro: ship + glider
    if (phaseRef.current === "dropping") {
      const p = Math.min(1, s.dropT / 150);
      const sx = 60 + p * (s.poi.x - 60), sy = 46 + Math.sin(p * Math.PI) * 10;
      ctx.font = "34px serif"; ctx.fillText("🛸", sx, sy);
      ctx.font = "600 11px system-ui"; ctx.fillStyle = "#e2e8f0";
      ctx.fillText("Starship Aurora", sx, sy - 26);
      const gx = sx + (s.poi.x - sx) * p, gy = sy + 30 + (s.poi.y - sy - 30) * p;
      if (!first) { ctx.font = "26px serif"; ctx.fillText("🪂", gx, gy); }
      ctx.strokeStyle = "rgba(253,230,138,.8)"; ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.moveTo(gx, gy + 8); ctx.lineTo(s.poi.x, s.poi.y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = "700 13px system-ui"; ctx.fillStyle = "#fde68a";
      ctx.fillText(`Gliding to ${s.poi.name}…`, W / 2, 34);
    }
    if (phaseRef.current === "ended" && hud.placement === 1) {
      ctx.font = "30px serif";
      for (let i = 0; i < 14; i++) ctx.fillText("🎉", 40 + ((i * 53) % (W - 80)), 60 + ((i * 71) % 150));
    }
  }, [hud.placement]);

  useEffect(() => { draw(); }, [draw, phase, viewMode]);

  /* ---- analog stick ---- */
  const stickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    let dx = (e.clientX - rect.left) / rect.width - 0.5;
    let dy = (e.clientY - rect.top) / rect.height - 0.5;
    const m = Math.hypot(dx, dy);
    if (m > 0.5) { dx = dx / m * 0.5; dy = dy / m * 0.5; }
    g.current.stick = { x: dx * 2, y: dy * 2 };
    setStickKnob({ x: dx * 64, y: dy * 64 });
  };
  const stickEnd = () => { g.current.stick = { x: 0, y: 0 }; setStickKnob({ x: 0, y: 0 }); };

  const holdBtn = (name: string, label: string, aria: string) => (
    <button type="button" aria-label={aria}
      className="min-h-[52px] min-w-[52px] rounded-2xl bg-white/10 px-2 text-xs font-black text-white active:bg-amber-400 active:text-black"
      onPointerDown={(e) => { e.preventDefault(); g.current.held.add(name); if (name !== "hold") act(name); }}
      onPointerUp={() => g.current.held.delete(name)}
      onPointerLeave={() => g.current.held.delete(name)}
      onPointerCancel={() => g.current.held.delete(name)}>
      {label}
    </button>
  );

  const tier = [...LADDER].reverse().find((l) => ranked.points >= l.at) ?? LADDER[0];
  const nextTier = LADDER.find((l) => l.at > ranked.points);

  return (
    <section aria-label="Magic Royale practice arena (free, on-device, vs labelled AI bots)"
      className="mt-3 overflow-hidden rounded-3xl border border-amber-300/30 bg-black/30 p-3">
      <h3 className="text-base font-black text-white">🪂 Practice Arena — sky-drop island (v45)</h3>
      <p className="mt-1 text-xs text-slate-300">
        <b className="text-emerald-300">Free practice on your device</b> vs <b className="text-white">labelled device-run AI bots</b> —
        no charge here, and no claim of 100 humans or server-authoritative play. The real human lobby
        above is separate: its drop is 1 credit shown first, charged on drop success, owner James 0.
        Ranked points below are on-device only.
      </p>

      <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label="Glider landing spot">
        <span className="text-xs font-bold text-white">Glide to:</span>
        {POIS.map((p) => (
          <button key={p.name} type="button" aria-pressed={poi.name === p.name}
            onClick={() => { setPoi(p); g.current.poi = p; }}
            className={`min-h-[48px] rounded-full px-3 text-xs font-bold ${poi.name === p.name ? "bg-amber-400 text-black" : "bg-white/10 text-white"}`}>
            📍 {p.name}
          </button>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Arena mode toggles">
        <button type="button" aria-pressed={zeroBuild} onClick={() => { setZeroBuild(!zeroBuild); g.current.zeroBuild = !zeroBuild; }}
          className={`min-h-[48px] rounded-full px-4 text-xs font-black ${zeroBuild ? "bg-sky-400 text-black" : "bg-white/10 text-white"}`}>
          🛡️ Zero-Build {zeroBuild ? "ON (+50 shield)" : "OFF"}
        </button>
        <button type="button" aria-pressed={respawnMode} onClick={() => { setRespawnMode(!respawnMode); g.current.respawnMode = !respawnMode; }}
          className={`min-h-[48px] rounded-full px-4 text-xs font-black ${respawnMode ? "bg-emerald-400 text-black" : "bg-white/10 text-white"}`}>
          🌠 Respawn Relay (reload-style) {respawnMode ? "ON — 3 respawns" : "OFF"}
        </button>
        <span className="self-center text-xs font-bold text-violet-200" aria-label="On-device ranked ladder">
          🏅 Ranked (on-device): {tier.name} · {ranked.points} pts · {ranked.wins} wins / {ranked.matches} matches
          {nextTier ? ` · next ${nextTier.name} at ${nextTier.at}` : " · top tier!"}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label="Camera view">
        <span className="text-xs font-bold text-white">👁️ View:</span>
        <button type="button" aria-pressed={firstPerson} onClick={() => chooseView("first")}
          className={`min-h-[48px] min-w-[48px] rounded-full px-4 text-xs font-black focus:outline-none focus:ring-2 focus:ring-cyan-300 ${firstPerson ? "bg-cyan-300 text-black" : "bg-white/10 text-white"}`}>
          First-person
        </button>
        <button type="button" aria-pressed={!firstPerson} onClick={() => chooseView("third")}
          className={`min-h-[48px] min-w-[48px] rounded-full px-4 text-xs font-black focus:outline-none focus:ring-2 focus:ring-cyan-300 ${!firstPerson ? "bg-cyan-300 text-black" : "bg-white/10 text-white"}`}>
          Third-person
        </button>
        <span className="text-[11px] text-slate-300">
          {firstPerson ? "Through your avatar's eyes — hands + wrist phone below." : "Your customized character on screen."} (V toggles)
        </span>
      </div>
      <p className="mt-1 text-[11px] text-slate-300">
        In first-person you look through your avatar&apos;s eyes and see your
            hands and wrist phone; everyone else still sees your customized character
            features and style. Blocked people are completely invisible to each other —
            mutually — and blocking never kicks or bans anyone.
      </p>
      <ol className="mt-1 flex flex-wrap gap-1 text-[10px] text-slate-400" aria-label="Ranked ladder tiers">
        {LADDER.map((l) => (
          <li key={l.name} className={`rounded-full px-2 py-0.5 ${l.name === tier.name ? "bg-violet-500 font-black text-white" : "bg-white/5"}`}>
            {l.name} {l.at}+
          </li>
        ))}
      </ol>

      <button type="button" onClick={start}
        className="btn-primary mt-2 min-h-[52px] w-full px-5 text-sm font-black">
        {phase === "briefing" ? `🛸 Sky-drop from Starship Aurora to ${poi.name} — free practice`
          : phase === "dropping" ? "🪂 Gliding… (tap to re-drop)"
          : "🔁 Drop again — free practice"}
      </button>
      {phase === "dropping" && (
        <button type="button" onClick={() => { g.current.dropT = 999; }}
          className="btn-ghost mt-2 min-h-[48px] w-full text-sm font-bold">
          ⏩ Land now at {poi.name}
        </button>
      )}

      {/* HUD bars */}
      <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] font-bold text-white">
        <div>
          ❤️ Health {hud.hp}/100
          <div className="mt-0.5 h-3 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="Health" aria-valuenow={hud.hp} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full bg-emerald-400 transition-all" style={{ width: `${hud.hp}%` }} />
          </div>
        </div>
        <div>
          🛡️ Shield {hud.shield}/100
          <div className="mt-0.5 h-3 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="Shield" aria-valuenow={hud.shield} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full bg-sky-400 transition-all" style={{ width: `${hud.shield}%` }} />
          </div>
        </div>
      </div>
      <p className="mt-1 text-xs font-semibold text-slate-200">
        👥 {hud.alive} alive · 💫 {hud.kills} eliminations · 🌌 Nebula Storm ring {hud.stormR}
        {phase === "playing" ? ` · shrinks in ${hud.stormIn}s (damage outside)` : ""}
        {respawnMode ? ` · 🌠 respawns left ${hud.respawns}` : ""}<br />
        🔫 <span style={{ color: hud.rarityColor }}>{hud.weapon}</span> · 🪵 {hud.wood} starwood · 🪨 {hud.stone} stone · 🔮 {hud.crystal} crystal · 🐉 {hud.companion}
      </p>
      <div className="mt-1 flex flex-wrap gap-1" aria-label="Loot rarity ladder">
        {RARITIES.map((r) => (
          <span key={r.name} className="rounded-full px-2 py-0.5 text-[10px] font-black text-black" style={{ background: r.color }}>{r.name}</span>
        ))}
        <span className="self-center text-[10px] text-slate-400">chest &amp; supply-drop rarity, Common → Mythic</span>
      </div>

      <div className="relative mt-2 overflow-hidden rounded-3xl border border-fuchsia-300/25">
        <canvas ref={canvasRef} width={W} height={H} className="block w-full touch-none"
          role="img"
          aria-label={`Practice arena island, ${firstPerson ? "first-person view through your avatar's eyes" : "third-person view of your customized character"}. Move with the analog stick or W A S D. Buttons: Jump, Attack to harvest, Hold to revive your companion, Run, Pick Up loot, Shoot, Talk. V switches view. Nebula Storm ring shrinks over time.`} />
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
              <div className="mb-7 w-[86px] rotate-[-8deg] rounded-xl border-2 border-slate-200/80 bg-slate-950/90 p-1.5 shadow-xl">
                <p className="text-[9px] font-black uppercase tracking-wide text-cyan-300">Wrist phone</p>
                <p className="text-[10px] font-bold text-white">❤️ {hud.hp} · 🛡️ {hud.shield}</p>
                <p className="truncate text-[10px]" style={{ color: hud.rarityColor }}>{hud.weapon}</p>
              </div>
            </div>
            {/* Right hand, wand ready */}
            <div className="absolute -bottom-3 right-3 flex items-end gap-1">
              <span className="mb-8 text-2xl drop-shadow-[0_0_10px_rgba(251,191,36,0.95)]">🔮</span>
              <span className="text-6xl drop-shadow-lg" style={{ transform: "rotate(-18deg) scaleX(-1)" }}>🖐️</span>
            </div>
          </div>
        )}
        {phase === "ended" && hud.placement === 1 && (
          <div className="pointer-events-none absolute inset-x-3 top-3 rounded-2xl bg-amber-400/95 px-4 py-3 text-center text-black shadow-xl motion-safe:animate-bounce">
            <p className="text-lg font-black">🏆 VICTORY CEREMONY 🏆</p>
            <p className="text-xs font-bold">Starlight Champion of the practice island — you + Pocket Dragon, last ones standing!</p>
          </div>
        )}
        {phase === "ended" && hud.placement > 1 && (
          <div className="pointer-events-none absolute inset-x-3 top-3 rounded-2xl bg-black/75 px-4 py-3 text-center text-white">
            <p className="text-base font-black">✨ Placement #{hud.placement} of 16</p>
            <p className="text-xs">Practice arena result saved on this device. Drop again free!</p>
          </div>
        )}
      </div>
      <p className="mt-2 text-sm font-semibold text-amber-100" aria-live="polite">{hud.status}</p>

      {/* controls: analog stick + action buttons */}
      <div className="mt-2 flex items-end justify-between gap-3">
        <div role="application" aria-label="Analog movement stick. Drag to move your avatar."
          className="relative h-32 w-32 shrink-0 touch-none rounded-full border border-white/25 bg-white/5"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); stickMove(e); }}
          onPointerMove={(e) => { if (e.buttons) stickMove(e); }}
          onPointerUp={stickEnd} onPointerCancel={stickEnd}>
          <div aria-hidden className="absolute left-1/2 top-1/2 h-14 w-14 rounded-full bg-amber-400/90 shadow-lg"
            style={{ transform: `translate(calc(-50% + ${stickKnob.x}px), calc(-50% + ${stickKnob.y}px))` }} />
          <span className="pointer-events-none absolute inset-x-0 -bottom-5 text-center text-[10px] font-bold text-slate-400">MOVE</span>
        </div>
        <div className="grid grid-cols-4 gap-2" role="group" aria-label="Arena action buttons">
          {holdBtn("jump", "⬆️ Jump", "Jump (Space)")}
          {holdBtn("attack", "⛏️ Attack", "Attack or harvest starwood, stone, crystal (J)")}
          {holdBtn("hold", "🫶 Hold", "Hold to harvest, or hold beside knocked Pocket Dragon to revive")}
          {holdBtn("run", "🏃 Run", "Toggle run (Shift)")}
          {holdBtn("pickup", "🎁 Pick Up", "Pick up chest or supply drop loot (E)")}
          {holdBtn("shoot", "🔮 Shoot", "Shoot your wand, hold to keep firing (K)")}
          {holdBtn("talk", "💬 Talk", "Talk to Pocket Dragon (T)")}
          {holdBtn("build", "🧱 Build", "Build selected piece (B)")}
        </div>
      </div>

      <div className="mt-7 flex flex-wrap items-center gap-2" role="group" aria-label="Build piece selector">
        <span className="text-xs font-bold text-white">Build:</span>
        {(["wall", "ramp", "floor"] as Piece[]).map((p) => (
          <button key={p} type="button" aria-pressed={piece === p} disabled={zeroBuild}
            onClick={() => { setPiece(p); g.current.piece = p; }}
            className={`min-h-[48px] rounded-full px-4 text-xs font-black capitalize disabled:opacity-40 ${piece === p ? "bg-sky-400 text-black" : "bg-white/10 text-white"}`}>
            {p === "wall" ? "🧱 Wall" : p === "ramp" ? "📐 Ramp" : "🟦 Floor"}
          </button>
        ))}
        <span className="text-[11px] text-slate-400">
          {zeroBuild ? "Zero-Build on — building disabled, shield boosted." : "Wall/ramp block shots · floor is a platform · Q cycles piece · costs starwood/stone."}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Emotes">
        {EMOTES.map((e, i) => (
          <button key={e} type="button" aria-label={`Emote ${e} (key ${i + 1})`} onClick={() => act(`emote:${i}`)}
            className="min-h-[48px] rounded-full bg-violet-500/25 px-3 text-xs font-bold text-violet-100">
            {e}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-slate-400">
        Keyboard: WASD/arrows move · Space jump · J attack/harvest · K shoot · E pick up · B build ·
        Q cycle piece · Shift run · T talk · 1–4 emotes · V first/third-person view. Bots are device-run AI, labelled in-arena;
        your companion Pocket Dragon follows, can be knocked, and can revive you once per match.
      </p>
    </section>
  );
}
