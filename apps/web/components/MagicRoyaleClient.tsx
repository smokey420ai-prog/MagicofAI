"use client";
/* Magic Royale AI — original battle royale planet (Dec 23, 2026,
 * James's chosen name). Original art/mechanics naming: no copied battle-royale
 * assets/characters/map/items/emotes/trade dress in UI.
 * HONEST MULTIPLAYER (v40): human lobby above (RoyaleLobbyPanel)
 * — "Human lobby, synchronized drop and results; movement runs
 * on your device." Queue/ready/leave free, server charges the
 * 1-credit drop (owner 0) and this arena must NOT charge its
 * local royale-match receipt again for a dropped lobby match.
 * Solo mode vs labeled AI character bots is unchanged — never
 * claim bots are real humans.
 * Match entry costs 1 credit shown first, charged on drop-in
 * success via server receipt (owner James 0, failed/blocked
 * uncharged); cosmetics via stars/credits, NO pay-to-win,
 * no gambling/loot boxes, family-safe cartoon magic elimination,
 * no gore, stranger voice off (quick-chat/emotes only).
 * Core tool = battle + loadout creator front and center; cast,
 * quests and mini-games orbit on top, never gate the match. */
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Card from "@/components/Card";
import { v47RoyaleMutator } from "@/lib/v47Depth";

/* v45: free on-device practice arena (labelled AI bots, no charge),
 * lazy-loaded at the top of the play area. Human lobby / party voice /
 * credits copy above and below is untouched. */
const RoyaleArenaV45 = dynamic(
  () => import("@/components/RoyaleArenaV45"),
  { ssr: false });
import PlanetQuestLayer from "@/components/PlanetQuestLayer";
import FlagshipDepthPanel from "@/components/FlagshipDepthPanel";
import AvatarMovementStage from "@/components/AvatarMovementStage";
import { flagshipScene } from "@/lib/fineDetailV31";
import { chargeLocalTool } from "@/lib/localToolCharge";
import {
  ROYALE_HANDOFF_EVENT, clearRoyaleHandoff, loadRoyaleHandoff,
  reportRoyaleResult, royaleSeededRandom, saveRoyaleHandoff,
  type RoyaleHandoff,
} from "@/lib/royaleLobby";

const W = 720, H = 480;
const MAPS = ["Crystal Forest", "Neon City Ruins", "Candy Nebula", "Sky Islands", "Lava Forge", "Ice Kingdom"];
const BOT_NAMES = ["Nova Sparks", "Pip", "Fern", "Juno Circuit", "Willa Wisp", "Sprocket", "Fenn", "Coral", "Miri", "Sef", "Starla", "Boulder", "Fizz", "Tide", "Carlo", "Luma", "Reyes", "Mirage", "Nox", "Prism"];
interface Fighter { id: number; name: string; x: number; y: number; hp: number; shield: number; alive: boolean; hue: number; team: number; bot: boolean; human?: boolean; cool: number }
interface Loot { x: number; y: number; kind: "heal" | "shield" | "power" | "wings"; taken: boolean }
interface Wall { x: number; y: number; hp: number }
interface Shot { x: number; y: number; vx: number; vy: number; from: number; team: number }

export default function MagicRoyaleClient() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const state = useRef<{
    running: boolean; fighters: Fighter[]; loot: Loot[]; walls: Wall[];
    shots: Shot[]; ring: number; tick: number; keys: Set<string>;
    aim: { x: number; y: number }; power: number; wings: number;
  }>({ running: false, fighters: [], loot: [], walls: [], shots: [], ring: 430, tick: 0, keys: new Set(), aim: { x: 1, y: 0 }, power: 1, wings: 0 });
  const raf = useRef(0);
  const [mode, setMode] = useState<"solo" | "duo" | "squad" | "rumble">("solo");
  const [map, setMap] = useState(MAPS[0]);
  const [hud, setHud] = useState({ alive: 0, hp: 100, shield: 0, placement: 0, kills: 0, status: "Drop in when ready — 1 credit per match, shown first, charged on drop-in success; owner free." });
  const [stats, setStats] = useState({ matches: 0, wins: 0, best: 0, stars: 0 });
  const [loadout, setLoadout] = useState({ blaster: "Starwand Blaster", trail: "Comet Trail", emote: "Victory Jump", companion: "Pocket Dragon (original)" });
  const [lobby, setLobby] = useState<RoyaleHandoff | null>(null);
  const killsRef = useRef(0);
  const endedRef = useRef(false);

  useEffect(() => {
    setLobby(loadRoyaleHandoff());
    const onHandoff = () => setLobby(loadRoyaleHandoff());
    window.addEventListener(ROYALE_HANDOFF_EVENT, onHandoff);
    try { setStats(JSON.parse(localStorage.getItem("magic-royale-stats") || JSON.stringify(stats))); } catch { /* ignore */ }
    const down = (e: KeyboardEvent) => state.current.keys.add(e.key.toLowerCase());
    const up = (e: KeyboardEvent) => state.current.keys.delete(e.key.toLowerCase());
    window.addEventListener("keydown", down); window.addEventListener("keyup", up);
    return () => { window.removeEventListener(ROYALE_HANDOFF_EVENT, onHandoff); window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); cancelAnimationFrame(raf.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const start = useCallback(async () => {
    /* v40 lobby gate: a queued-but-not-dropped lobby match must
     * drop through the lobby panel (server charges 1 credit,
     * owner 0) — never bypass it here, and never double-charge
     * a match the server already charged on drop. */
    const handoff = loadRoyaleHandoff();
    let rng: () => number = Math.random;
    let effMode = mode;
    let effMap = map;
    if (handoff && !handoff.dropped) {
      setHud((h) => ({ ...h, status: `👥 You're in human lobby ${handoff.code} — use “Drop” in the lobby panel above (1 credit shown first, server-charged on drop success, owner free; leave free before drop). This arena button won't charge you a second time. To play solo vs AI bots instead, leave the lobby first.` }));
      document.getElementById("magic-royale-arena")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (handoff?.dropped && handoff.arenaStarted) {
      setHud((h) => ({ ...h, status: `🪂 Lobby ${handoff.code} already landed from its paid drop — queue again in the lobby panel for a new match (queue free, drop 1 credit, owner free), or leave/finish it to return to solo AI-bot matches.` }));
      return;
    }
    if (handoff?.dropped) {
      // Server already charged the drop: NO local charge here.
      rng = royaleSeededRandom(`${handoff.seed}|${handoff.code}`);
      if (["solo", "duo", "squad", "rumble"].includes(handoff.mode)) {
        effMode = handoff.mode as typeof mode;
        setMode(effMode);
      }
      if (MAPS.includes(handoff.map)) { effMap = handoff.map; setMap(effMap); }
      saveRoyaleHandoff({ ...handoff, arenaStarted: true });
      setLobby({ ...handoff, arenaStarted: true });
    } else {
      const receipt = await chargeLocalTool("royale-match");
      if (!receipt.ok) {
        setHud((h) => ({ ...h, status: receipt.error }));
        return;
      }
    }
    killsRef.current = 0;
    endedRef.current = false;
    const total = 24; // labeled lobby slice; bots fill empty seats
    const teamSize = effMode === "solo" ? 1 : effMode === "duo" ? 2 : 4;
    const teamOf = (team: string, fallback: number) => {
      const n = Number.parseInt(team, 10);
      if (Number.isFinite(n)) return n;
      if (!team) return fallback;
      let h = 0;
      for (let i = 0; i < team.length; i++) h = (h * 31 + team.charCodeAt(i)) >>> 0;
      return h % 24;
    };
    type Seat = { name: string; bot: boolean; human: boolean; team: number };
    let seats: Seat[];
    if (handoff?.dropped && handoff.players.length) {
      const roster = [...handoff.players];
      const meIdx = roster.findIndex((p) => p.is_me);
      const meSeat = meIdx >= 0 ? roster.splice(meIdx, 1)[0]
        : roster.find((p) => !p.is_bot)
          ? roster.splice(roster.findIndex((p) => !p.is_bot), 1)[0]
          : undefined;
      seats = [{
        name: "You (Avatar)", bot: false, human: true,
        team: teamOf(meSeat?.team ?? "", 0),
      }, ...roster.map((p) => ({
        name: p.is_bot
          ? (/AI bot/i.test(p.display_name) ? p.display_name : `${p.display_name} (AI bot)`)
          : `${p.display_name} 👤`,
        // Other avatars are simulated on this device (movement
        // runs on your device); human/bot labelling stays exact.
        bot: true, human: !p.is_bot,
        team: teamOf(p.team, 99),
      }))].slice(0, total);
      // Unteamed roster entries get their own teams (solo-style)
      // unless duo/squad grouping by seat order applies.
      seats = seats.map((seat, i) => seat.team === 99
        ? { ...seat, team: Math.floor(i / teamSize) } : seat);
      let pad = 0;
      while (seats.length < total) {
        seats.push({
          name: `${BOT_NAMES[(seats.length + pad) % BOT_NAMES.length]} (AI bot)`,
          bot: true, human: false,
          team: Math.floor(seats.length / teamSize),
        });
        pad++;
      }
    } else {
      seats = Array.from({ length: total }, (_, i) => ({
        name: i === 0 ? "You (Avatar)"
          : i < teamSize ? `Teammate ${BOT_NAMES[i]} (AI)`
          : `${BOT_NAMES[i % BOT_NAMES.length]} (AI bot)`,
        bot: i !== 0, human: i === 0, team: Math.floor(i / teamSize),
      }));
    }
    const fighters: Fighter[] = seats.map((seat, i) => ({
      id: i, name: seat.name,
      x: 60 + rng() * (W - 120), y: 50 + rng() * (H - 100),
      hp: 100, shield: 0, alive: true, hue: (i * 47) % 360,
      team: seat.team, bot: seat.bot, human: seat.human,
      cool: rng() * 40,
    }));
    fighters[0].x = W / 2; fighters[0].y = H / 2;
    state.current = {
      running: true, fighters,
      loot: Array.from({ length: 26 }, () => ({
        x: 30 + rng() * (W - 60), y: 30 + rng() * (H - 60),
        kind: (["heal", "shield", "power", "wings"] as const)[Math.floor(rng() * 4)], taken: false,
      })),
      walls: [], shots: [], ring: 430, tick: 0, keys: new Set(),
      aim: { x: 1, y: 0 }, power: 1, wings: 0,
    };
    const humans = seats.filter((seat) => seat.human).length;
    setHud({ alive: total, hp: 100, shield: 0, placement: 0, kills: 0,
      status: handoff?.dropped
        ? `🪂 Landed with lobby ${handoff.code} on ${handoff.map || effMap}! 👤 ${humans} human(s) + 🤖 ${total - humans} labelled AI bots, shared seed layout. Human lobby, synchronized drop and results; movement runs on your device — other avatars are simulated here and your placement is reported back. No second charge: the server charged the drop.`
        : `🪂 Dropped onto ${effMap}! ${total} fighters — you${teamSize > 1 ? ` + ${teamSize - 1} AI teammates` : ""} vs labeled AI bots (solo mode). Loot, build, survive the Nebula Collapse.` });
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(loop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, map]);

  const endMatch = (placement: number, kills: number) => {
    if (endedRef.current) return;
    endedRef.current = true;
    state.current.running = false;
    const next = {
      matches: stats.matches + 1,
      wins: stats.wins + (placement === 1 ? 1 : 0),
      best: stats.best === 0 ? placement : Math.min(stats.best, placement),
      stars: stats.stars + Math.max(2, 26 - placement) + kills * 3,
    };
    setStats(next);
    try { localStorage.setItem("magic-royale-stats", JSON.stringify(next)); } catch { /* ignore */ }
    setHud((h) => ({ ...h, placement, status: placement === 1
      ? `🏆 MAGIC ROYALE CHAMPION! Last avatar standing on ${map}. +stars, XP and a CGI highlight moment saved to your story.`
      : `✨ Eliminated in a puff of starlight — placement #${placement} of 24. Spectate the bots or drop again. Stars earned for placement + eliminations.` }));
    /* v40: report placement/kills to the human lobby, then clear
     * the handoff so this paid drop cannot be replayed free. */
    const handoff = loadRoyaleHandoff();
    if (handoff?.dropped) {
      clearRoyaleHandoff();
      setLobby(null);
      void reportRoyaleResult(handoff.code, placement, kills)
        .then((r) => setHud((h) => ({ ...h, status: `${h.status} ${r.live
          ? `📋 Result reported to lobby ${handoff.code}: #${placement}, ${kills} eliminations — shared results update in the lobby panel.`
          : `📋 Could not report the result to lobby ${handoff.code} (${r.error || "backend unreachable"}) — no charge for reporting; your placement #${placement} is saved on this device.`}` })))
        .catch(() => {});
    }
  };

  const loop = () => {
    const s = state.current;
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    if (s.running) {
      s.tick++;
      s.ring = Math.max(70, 430 - s.tick * 0.16); // Nebula Collapse
      const me = s.fighters[0];
      const speed = s.wings > 0 ? 4.4 : 3.1;
      if (s.wings > 0) s.wings--;
      if (me.alive) {
        let dx = 0, dy = 0;
        if (s.keys.has("a") || s.keys.has("arrowleft")) dx -= 1;
        if (s.keys.has("d") || s.keys.has("arrowright")) dx += 1;
        if (s.keys.has("w") || s.keys.has("arrowup")) dy -= 1;
        if (s.keys.has("s") || s.keys.has("arrowdown")) dy += 1;
        if (dx || dy) { const m = Math.hypot(dx, dy); me.x += (dx / m) * speed; me.y += (dy / m) * speed; s.aim = { x: dx / m, y: dy / m }; }
        me.x = Math.max(16, Math.min(W - 16, me.x)); me.y = Math.max(16, Math.min(H - 16, me.y));
        if (s.keys.has(" ") || s.keys.has("j")) shoot(me);
        if (s.keys.has("b")) buildWall(me);
      }
      // bots: wander toward ring center, fight nearest enemy
      for (const f of s.fighters) {
        if (!f.alive || !f.bot) continue;
        const cx = W / 2 - f.x, cy = H / 2 - f.y, dc = Math.hypot(cx, cy) || 1;
        const jitter = Math.sin((s.tick + f.id * 37) / 23) * 1.4;
        if (dc > s.ring * 0.75) { f.x += (cx / dc) * 2.1; f.y += (cy / dc) * 2.1; }
        else { f.x += jitter; f.y += Math.cos((s.tick + f.id * 19) / 27) * 1.4; }
        f.x = Math.max(16, Math.min(W - 16, f.x)); f.y = Math.max(16, Math.min(H - 16, f.y));
        f.cool--;
        const target = s.fighters.filter((t) => t.alive && t.team !== f.team)
          .sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0];
        if (target && Math.hypot(target.x - f.x, target.y - f.y) < 190 && f.cool <= 0) {
          const d = Math.hypot(target.x - f.x, target.y - f.y) || 1;
          s.shots.push({ x: f.x, y: f.y, vx: ((target.x - f.x) / d) * 6.5, vy: ((target.y - f.y) / d) * 6.5, from: f.id, team: f.team });
          f.cool = 34 + Math.random() * 40;
        }
      }
      // ring damage
      for (const f of s.fighters) {
        if (f.alive && Math.hypot(f.x - W / 2, f.y - H / 2) > s.ring && s.tick % 18 === 0) damage(f, 4, -1);
      }
      // shots
      s.shots = s.shots.filter((sh) => {
        sh.x += sh.vx; sh.y += sh.vy;
        if (sh.x < 0 || sh.x > W || sh.y < 0 || sh.y > H) return false;
        const wall = s.walls.find((w) => Math.abs(w.x - sh.x) < 22 && Math.abs(w.y - sh.y) < 10);
        if (wall) { wall.hp -= 20; return false; }
        const hit = s.fighters.find((f) => f.alive && f.team !== sh.team && Math.hypot(f.x - sh.x, f.y - sh.y) < 17);
        if (hit) { damage(hit, sh.from === 0 ? 13 * s.power : 9, sh.from); return false; }
        return true;
      });
      s.walls = s.walls.filter((w) => w.hp > 0);
      // loot
      for (const l of s.loot) {
        if (!l.taken && me.alive && Math.hypot(l.x - me.x, l.y - me.y) < 24) {
          l.taken = true;
          if (l.kind === "heal") me.hp = Math.min(100, me.hp + 35);
          if (l.kind === "shield") me.shield = Math.min(60, me.shield + 40);
          if (l.kind === "power") s.power = Math.min(2.2, s.power + 0.35);
          if (l.kind === "wings") s.wings = 420;
        }
      }
      const alive = s.fighters.filter((f) => f.alive);
      const aliveTeams = new Set(alive.map((f) => f.team)).size;
      setHud((h) => ({ ...h, alive: alive.length, hp: Math.max(0, Math.round(me.hp)), shield: Math.round(me.shield) }));
      if (!me.alive && mode !== "rumble") { endMatch(alive.length + 1, killsRef.current); }
      else if (aliveTeams <= 1 && me.alive) { endMatch(1, killsRef.current); }
      else if (!me.alive && mode === "rumble") { me.hp = 100; me.x = W / 2; me.y = H / 2; me.alive = true; }
    }
    draw(ctx);
    if (state.current.running) raf.current = requestAnimationFrame(loop);
  };

  const damage = (f: Fighter, amount: number, from: number) => {
    const s = state.current;
    let rest = amount;
    if (f.shield > 0) { const absorbed = Math.min(f.shield, rest); f.shield -= absorbed; rest -= absorbed; }
    f.hp -= rest;
    if (f.hp <= 0 && f.alive) {
      f.alive = false;
      if (from === 0) { killsRef.current += 1; setHud((h) => ({ ...h, kills: killsRef.current, status: `💫 You eliminated ${f.name} in a burst of starlight!` })); }
    }
    void s;
  };
  const shoot = (me: Fighter) => {
    const s = state.current;
    if (s.tick % 9 !== 0) return;
    // aim assist: nearest enemy within cone
    const target = s.fighters.filter((t) => t.alive && t.team !== me.team)
      .sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
    let vx = s.aim.x * 8, vy = s.aim.y * 8;
    if (target && Math.hypot(target.x - me.x, target.y - me.y) < 260) {
      const d = Math.hypot(target.x - me.x, target.y - me.y) || 1;
      vx = ((target.x - me.x) / d) * 8; vy = ((target.y - me.y) / d) * 8;
    }
    s.shots.push({ x: me.x, y: me.y, vx, vy, from: 0, team: me.team });
  };
  const buildWall = (me: Fighter) => {
    const s = state.current;
    if (s.tick % 14 !== 0 || s.walls.length > 40) return;
    s.walls.push({ x: me.x + s.aim.x * 34, y: me.y + s.aim.y * 34, hp: 80 });
  };
  const press = (key: string, down: boolean) => {
    if (down) state.current.keys.add(key); else state.current.keys.delete(key);
  };

  const draw = (ctx: CanvasRenderingContext2D) => {
    const s = state.current;
    const grad = ctx.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, 460);
    grad.addColorStop(0, "#1e1b4b"); grad.addColorStop(1, "#070818");
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    // arena zones
    const zones: [number, number, number, string][] = [
      [120, 100, 80, "rgba(16,185,129,.18)"], [600, 90, 90, "rgba(236,72,153,.16)"],
      [620, 390, 85, "rgba(245,158,11,.16)"], [110, 390, 80, "rgba(56,189,248,.18)"],
      [360, 240, 70, "rgba(167,139,250,.16)"],
    ];
    for (const [x, y, r, c] of zones) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = c; ctx.fill(); }
    ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.font = "11px sans-serif";
    ctx.fillText(map, 14, 20);
    // Nebula Collapse ring
    ctx.beginPath(); ctx.arc(W / 2, H / 2, s.ring, 0, 7);
    ctx.strokeStyle = "#e879f9"; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath(); ctx.arc(W / 2, H / 2, s.ring + 26, 0, 7);
    ctx.strokeStyle = "rgba(232,121,249,.35)"; ctx.lineWidth = 22; ctx.stroke();
    for (const l of s.loot) {
      if (l.taken) continue;
      ctx.font = "17px sans-serif";
      ctx.fillText(l.kind === "heal" ? "💖" : l.kind === "shield" ? "🛡️" : l.kind === "power" ? "🔮" : "🪽", l.x - 8, l.y + 6);
    }
    for (const w of s.walls) {
      ctx.fillStyle = "rgba(125,211,252,.75)";
      ctx.fillRect(w.x - 22, w.y - 8, 44, 16);
      ctx.strokeStyle = "#e0f2fe"; ctx.strokeRect(w.x - 22, w.y - 8, 44, 16);
    }
    for (const sh of s.shots) {
      ctx.beginPath(); ctx.arc(sh.x, sh.y, 4, 0, 7);
      ctx.fillStyle = sh.from === 0 ? "#fbbf24" : "#f472b6"; ctx.fill();
    }
    for (const f of s.fighters) {
      if (!f.alive) continue;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.id === 0 ? 16 : 13, 0, 7);
      ctx.fillStyle = `hsl(${f.hue} 85% 60%)`; ctx.fill();
      ctx.strokeStyle = f.id === 0 ? "#fff" : f.team === 0 ? "#34d399" : "rgba(255,255,255,.5)";
      ctx.lineWidth = f.id === 0 ? 3 : 2; ctx.stroke();
      ctx.font = "13px sans-serif"; ctx.fillStyle = "#fff";
      ctx.fillText(f.id === 0 ? "🧑‍🚀" : f.human ? "👤" : "🤖", f.x - 8, f.y + 5);
      ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.fillRect(f.x - 16, f.y - 26, 32, 5);
      ctx.fillStyle = "#34d399"; ctx.fillRect(f.x - 16, f.y - 26, 32 * Math.max(0, f.hp) / 100, 5);
      if (f.shield > 0) { ctx.fillStyle = "#38bdf8"; ctx.fillRect(f.x - 16, f.y - 32, 32 * Math.min(60, f.shield) / 60, 4); }
    }
  };

  useEffect(() => { const cv = canvasRef.current; const ctx = cv?.getContext("2d"); if (ctx) draw(ctx); });

  return (
    <Card title="👑 Magic Royale AI — battle royale planet">
      <p className="text-sm text-slate-300">
        Drop from your spaceship onto an island-planet, loot magic gear, raise starlight walls,
        outrun the shrinking <b className="text-white">Nebula Collapse</b>, last avatar/team standing wins.
        Queue in the <b className="text-white">human lobby above</b> or drop solo vs{" "}
        <b className="text-white">labeled AI character bots</b> (24-fighter slice;
        bots are never faked as real humans). Human lobby, synchronized drop and
        results; movement runs on your device.
        1 credit per match shown first, charged on drop-in success (lobby drop is
        server-charged — this arena never charges it twice), owner free; cosmetics only, no pay-to-win, no loot boxes, family-safe
        cartoon magic eliminations. Quick-chat/emotes only — no stranger voice.
      </p>
      <p className="mt-3 rounded-2xl border border-cyan-300/30 bg-cyan-500/10 p-3 text-sm text-cyan-50" aria-live="polite">
        🌀 <b>Today&apos;s mutator: {v47RoyaleMutator().name}</b> — {v47RoyaleMutator().rule}
        Cosmetics/fun only, no pay-to-win; drop cost unchanged, owner 0.
      </p>
      <RoyaleArenaV45 />
      {lobby && (
        <p className="mt-3 rounded-2xl border border-fuchsia-300/30 bg-fuchsia-500/10 p-3 text-sm text-fuchsia-50" aria-live="polite">
          👥 Human lobby <b>{lobby.code}</b> · {lobby.mode}
          {lobby.map ? ` · ${lobby.map}` : ""} ·{" "}
          {lobby.dropped
            ? lobby.arenaStarted
              ? "landed from your server-charged drop — finish the match and your placement is reported back."
              : "drop paid on the server — tap “Land with your lobby” below; no second charge."
            : "queued, not dropped yet — drop from the lobby panel above (1 credit, owner free) or leave free to play solo."}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Match mode">
        {(["solo", "duo", "squad", "rumble"] as const).map((m) => (
          <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}
            className={`min-h-[48px] rounded-full px-4 text-sm font-bold capitalize ${mode === m ? "bg-amber-400 text-black" : "bg-white/10 text-white hover:bg-white/20"}`}>
            {m === "rumble" ? "Team Rumble (respawn)" : m}
          </button>
        ))}
        <select aria-label="Arena map" value={map} onChange={(e) => setMap(e.target.value)}
          className="min-h-[48px] rounded-full bg-black/40 px-3 text-sm text-slate-100 outline-none ring-1 ring-white/10">
          {MAPS.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <button type="button" onClick={start} className="btn-primary min-h-[48px] px-5 text-sm font-black">
          {lobby?.dropped && !lobby.arenaStarted
            ? "🪂 Land with your lobby — drop already paid, no second charge"
            : lobby && !lobby.dropped
              ? "🪂 Drop from the lobby panel above (1 credit, owner free)"
              : "🪂 Drop in solo vs AI bots — 1 credit (owner free)"}
        </button>
        <span className="self-center text-xs font-bold text-violet-200">
          Matches {stats.matches} · Wins {stats.wins} · Best {stats.best ? `#${stats.best}` : "—"} · ⭐ {stats.stars}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 text-xs" aria-label="Loadout creator (core tool)">
        <span className="self-center font-bold text-white">🎒 Loadout:</span>
        {(["Starwand Blaster", "Comet Bow", "Crystal Launcher"] as const).map((b) => (
          <button key={b} type="button" aria-pressed={loadout.blaster === b}
            onClick={() => setLoadout({ ...loadout, blaster: b })}
            className={`min-h-[40px] rounded-full px-3 font-bold ${loadout.blaster === b ? "bg-violet-500 text-white" : "bg-white/10 text-white"}`}>{b}</button>
        ))}
        <span className="self-center text-slate-300">{loadout.trail} · {loadout.emote} · Companion: {loadout.companion} (assist + signature effect, balanced)</span>
      </div>
      <div className="relative mt-3 overflow-hidden rounded-3xl border border-fuchsia-300/25">
        <canvas ref={canvasRef} width={W} height={H} className="w-full touch-none"
          role="img" aria-label={`Magic Royale AI arena on ${map}. Use WASD or arrow keys to move, Space to shoot with aim assist, B to build a starlight wall.`} />
        <div className="pointer-events-none absolute left-3 top-3 rounded-xl bg-black/60 px-3 py-1.5 text-xs font-bold text-white">
          👥 {hud.alive} alive · ❤️ {hud.hp} · 🛡️ {hud.shield} · 💫 {hud.kills} eliminations
        </div>
      </div>
      <p className="mt-2 text-sm font-semibold text-amber-100" aria-live="polite">{hud.status}</p>
      <div className="mt-2 grid grid-cols-3 gap-2 sm:hidden" aria-label="Touch controls">
        <span />
        <button type="button" className="btn-ghost min-h-[52px]" aria-label="Move up"
          onPointerDown={() => press("w", true)} onPointerUp={() => press("w", false)}>⬆️</button>
        <span />
        <button type="button" className="btn-ghost min-h-[52px]" aria-label="Move left"
          onPointerDown={() => press("a", true)} onPointerUp={() => press("a", false)}>⬅️</button>
        <button type="button" className="btn-primary min-h-[52px] font-black" aria-label="Shoot"
          onPointerDown={() => press(" ", true)} onPointerUp={() => press(" ", false)}>🔮 Shoot</button>
        <button type="button" className="btn-ghost min-h-[52px]" aria-label="Move right"
          onPointerDown={() => press("d", true)} onPointerUp={() => press("d", false)}>➡️</button>
        <button type="button" className="btn-ghost min-h-[52px]" aria-label="Build starlight wall"
          onPointerDown={() => press("b", true)} onPointerUp={() => press("b", false)}>🧱 Build</button>
        <button type="button" className="btn-ghost min-h-[52px]" aria-label="Move down"
          onPointerDown={() => press("s", true)} onPointerUp={() => press("s", false)}>⬇️</button>
        <span />
      </div>
      <p className="mt-2 hidden text-[11px] text-slate-400 sm:block">
        Desktop: WASD/arrows move · Space/J shoot (aim assist) · B build starlight wall.
        Loot 💖 heal · 🛡️ shield · 🔮 power · 🪽 wings. Ranked leagues, seasonal events, creative
        lobbies and training range join via quest moons below; daily challenges tie into the Three Hidden Moons.
      </p>
      <p className="mt-2 text-xs text-slate-300">
        🎭 Arena hosts: <b className="text-white">Madame Mirage</b> (announcer) · <b className="text-white">Captain Comet</b> (trainer) ·{" "}
        <b className="text-white">Sprocket</b> (loot keeper) · <b className="text-white">Queen Coralline</b> (season keeper) — speech-to-speech in planet cast.
        Report/block in profile; skill + age-safe matchmaking pools as real-time multiplayer lands.
      </p>
      <PlanetQuestLayer planet="Magic Royale AI" galaxy="Center Galaxy Game"
        skills={["battle royale", "building", "teamwork"]} coreLabel="Magic Royale AI battle + loadout" />
      <AvatarMovementStage scene={flagshipScene("magic-royale")} />
      <FlagshipDepthPanel id="magic-royale" />
    </Card>
  );
}
