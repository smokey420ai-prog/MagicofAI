"use client";
/* Open Universe travel (Dec 23, 2026 — James: whole Multiverse is
 * an open universe you move your avatar through; talk to your
 * avatar and companion and they talk back).
 * 2.5D canvas scene slice now (mobile joystick + tap-to-move +
 * keyboard), deeper 3D third-person roadmap honestly labelled.
 * Avatar/companion persona voices via browser TTS/STT + text
 * fallback; voice commands move/open/quest with confirmation
 * before any credit spend. Position/personality/memory controls
 * saved on device; planet stepping records allowance server-side
 * (distinct once, revisits free, owner unlimited). */
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import { godPost } from "@/lib/god";

const IN = "w-full rounded-lg bg-black/40 px-3 py-2 text-slate-100 outline-none ring-1 ring-white/10 focus:ring-violet-500";
const BTN = "rounded-lg bg-violet-600 px-4 py-2 font-semibold text-white disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-violet-300";
const GHOST = "rounded-lg bg-white/10 px-3 py-1.5 text-sm text-white hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-violet-300";

const DESTINATIONS = [
  { name: "Starquest Nexus (Center Galaxy)", href: "/starquest", icon: "🌌", x: 50, y: 50, planetId: "magic-game:starquest-nexus" },
  { name: "Nebula Songforge", href: "/music", icon: "🎵", x: 14, y: 18, planetId: "studio:music" },
  { name: "Starframe Cinema", href: "/videos", icon: "🎬", x: 86, y: 16, planetId: "studio:videos" },
  { name: "Heartlight Haven", href: "/haven", icon: "💖", x: 16, y: 82, planetId: "studio:haven" },
  { name: "Orbit Life", href: "/orbit-life", icon: "🛰️", x: 84, y: 84, planetId: "studio:orbit-life" },
  { name: "Mirrorforge Planets", href: "/mirrorforge", icon: "🪞", x: 50, y: 10, planetId: "studio:mirrorforge" },
  { name: "Tool Multiverse (250,153 app/tool planets)", href: "/tools", icon: "🪐", x: 50, y: 92, planetId: "studio:tools" },
  { name: "Galaxy Workbench", href: "/workbench", icon: "🌌", x: 8, y: 50, planetId: "studio:workbench" },
  { name: "My Realm", href: "/my-realm", icon: "👑", x: 92, y: 50, planetId: "studio:my-realm" },
];

interface UniverseSave {
  x: number; y: number; location: string; avatarName: string; personality: string;
  voicePitch: number; companionName: string; companionKind: string; mount: string;
  memory: string[]; visited: string[];
}
const DEFAULT: UniverseSave = {
  x: 50, y: 50, location: DESTINATIONS[0].name, avatarName: "Nova", personality: "brave explorer",
  voicePitch: 1.0, companionName: "Moonberry", companionKind: "Moon Fox", mount: "Star Wings",
  memory: [], visited: [DESTINATIONS[0].name],
};

function speak(text: string, pitch: number, rate = 1) {
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.pitch = pitch; u.rate = rate;
    window.speechSynthesis.speak(u);
  } catch { /* transcript remains */ }
}

export default function OpenUniverseClient() {
  const [save, setSave] = useState<UniverseSave>(DEFAULT);
  const [target, setTarget] = useState<{ x: number; y: number } | null>(null);
  const [teleport, setTeleport] = useState(false);
  const [msg, setMsg] = useState("");
  const [input, setInput] = useState("");
  const [log, setLog] = useState<{ who: string; text: string }[]>([]);
  const [talkMode, setTalkMode] = useState<"avatar" | "companion" | "group">("group");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const saveRef = useRef(save);
  saveRef.current = save;

  useEffect(() => {
    try {
      const raw = localStorage.getItem("magic-open-universe");
      if (raw) setSave({ ...DEFAULT, ...JSON.parse(raw) });
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setTeleport(true);
    } catch { /* fresh */ }
  }, []);
  const persist = useCallback((next: UniverseSave) => {
    setSave(next);
    try { localStorage.setItem("magic-open-universe", JSON.stringify(next)); } catch { /* ignore */ }
  }, []);

  const arrive = useCallback((dest: typeof DESTINATIONS[number]) => {
    const s = saveRef.current;
    const first = !s.visited.includes(dest.name);
    persist({
      ...s, x: dest.x, y: dest.y, location: dest.name,
      visited: first ? [...s.visited, dest.name] : s.visited,
    });
    godPost("tools/planet-explore", { planet_id: dest.planetId }, true).catch(() => {});
    setMsg(first
      ? `🛬 Landed: ${dest.name}. New planet stepped into (counts once toward allowance; owner/Multiverse unlimited). Tap “Step through portal” to enter.`
      : `🛬 Back at ${dest.name} — revisits never count again.`);
    speak(`We made it to ${dest.name}.`, s.voicePitch);
  }, [persist]);

  const flyTo = useCallback((dest: typeof DESTINATIONS[number]) => {
    if (teleport) { arrive(dest); return; }
    setTarget({ x: dest.x, y: dest.y });
    setMsg(`🚀 Flying to ${dest.name} on your ${saveRef.current.mount}… (or tap Teleport mode to skip)`);
    const check = setInterval(() => {
      const s = saveRef.current;
      if (Math.abs(s.x - dest.x) < 3 && Math.abs(s.y - dest.y) < 3) {
        clearInterval(check); setTarget(null); arrive(dest);
      }
    }, 300);
    setTimeout(() => clearInterval(check), 12000);
  }, [arrive, teleport]);

  // Movement loop: keyboard + tap target, companion follows with lag.
  useEffect(() => {
    const id = setInterval(() => {
      const s = saveRef.current;
      let { x, y } = s;
      const step = 1.6;
      if (keysRef.current.has("arrowleft") || keysRef.current.has("a")) x -= step;
      if (keysRef.current.has("arrowright") || keysRef.current.has("d")) x += step;
      if (keysRef.current.has("arrowup") || keysRef.current.has("w")) y -= step;
      if (keysRef.current.has("arrowdown") || keysRef.current.has("s")) y += step;
      if (target) {
        const dx = target.x - x, dy = target.y - y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1) { x += (dx / dist) * Math.min(step * 1.8, dist); y += (dy / dist) * Math.min(step * 1.8, dist); }
      }
      x = Math.max(2, Math.min(98, x)); y = Math.max(4, Math.min(96, y));
      if (x !== s.x || y !== s.y) persist({ ...s, x, y });
    }, 90);
    return () => clearInterval(id);
  }, [target, persist]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => keysRef.current.add(e.key.toLowerCase());
    const up = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
    window.addEventListener("keydown", down); window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, []);

  // Scene render
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const W = canvas.width, H = canvas.height;
    const g = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W / 1.4);
    g.addColorStop(0, "#2b1055"); g.addColorStop(0.55, "#12082e"); g.addColorStop(1, "#05060f");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.25 + (i % 7) / 10})`;
      ctx.fillRect((i * 131) % W, (i * 79) % H, 2, 2);
    }
    // orbit rings from center galaxy
    ctx.strokeStyle = "rgba(167,139,250,0.35)"; ctx.lineWidth = 1.5;
    [90, 160, 230].forEach((r) => { ctx.beginPath(); ctx.ellipse(W / 2, H / 2, r * 1.35, r * 0.72, 0, 0, Math.PI * 2); ctx.stroke(); });
    DESTINATIONS.forEach((d) => {
      const x = (d.x / 100) * W, y = (d.y / 100) * H;
      const pg = ctx.createRadialGradient(x - 8, y - 8, 3, x, y, d.name.includes("Center") ? 34 : 24);
      pg.addColorStop(0, "#e9d5ff"); pg.addColorStop(0.6, d.name.includes("Center") ? "#f59e0b" : "#7c3aed"); pg.addColorStop(1, "#1e1b4b");
      ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(x, y, d.name.includes("Center") ? 34 : 24, 0, Math.PI * 2); ctx.fill();
      ctx.font = "20px serif"; ctx.textAlign = "center"; ctx.fillText(d.icon, x, y + 7);
      ctx.font = "11px sans-serif"; ctx.fillStyle = "#e2e8f0";
      ctx.fillText(d.name.split(" (")[0], x, y + (d.name.includes("Center") ? 52 : 42));
    });
    const ax = (save.x / 100) * W, ay = (save.y / 100) * H;
    ctx.font = "30px serif"; ctx.textAlign = "center";
    ctx.fillText(save.mount === "Hover Saucer" ? "🛸" : save.mount === "Comet Dragon" ? "🐉" : "🧚", ax, ay);
    ctx.font = "20px serif";
    ctx.fillText(save.companionKind === "Comet Cat" ? "🐱" : save.companionKind === "Aurora Moth" ? "🦋" : "🦊", ax + 30, ay + 16);
    ctx.font = "11px sans-serif"; ctx.fillStyle = "#fde68a";
    ctx.fillText(`${save.avatarName} + ${save.companionName}`, ax + 12, ay - 22);
  }, [save]);

  const replyFor = (who: "avatar" | "companion", text: string): string => {
    const t = text.toLowerCase();
    const dest = DESTINATIONS.find((d) => t.includes(d.name.split(" (")[0].toLowerCase().split(" ")[0]) || t.includes(d.href.slice(1)));
    if (who === "avatar") {
      if (dest && /(go|fly|take|travel|open)/.test(t)) return `On it — plotting a course to ${dest.name}. Hold on, ${save.companionName}!`;
      if (/quest/.test(t)) return `Let's grab a quest in the Quest Catalog below — 184,320 waiting. I'll lead, you choose the difficulty.`;
      if (/library|creations|my stuff/.test(t)) return `Your library travels with us. Open My Realm for projects, companions and our team.`;
      if (/sad|tired|lonely/.test(t)) return `I'm right here with you. We can rest in Companion Grove, or talk in Heartlight Haven. No rush, explorer.`;
      return `As your ${save.personality} avatar, I say: we're at ${save.location}. Say “fly to music galaxy”, “start a quest”, or tap any planet and I'll take us there.`;
    }
    if (/quest|play/.test(t)) return `Ooh, quest time! I packed snacks and my lucky lantern. Pick one and I'll follow you in.`;
    if (/music|song/.test(t)) return `Nebula Songforge! I hum the chorus, you make the song. Deal?`;
    return `*happy ${save.companionKind.toLowerCase()} noises* I love exploring with you. Where next — a planet, a quest, or a snack break in the Grove?`;
  };

  const talk = (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    setInput("");
    const dest = DESTINATIONS.find((d) =>
      text.toLowerCase().includes(d.name.split(" (")[0].toLowerCase()) ||
      (d.href === "/music" && /music/.test(text.toLowerCase())) ||
      (d.href === "/videos" && /video|cinema|movie/.test(text.toLowerCase())) ||
      (d.href === "/tools" && /tool/.test(text.toLowerCase())) ||
      (d.href === "/haven" && /haven|companion/.test(text.toLowerCase())));
    const entries: { who: string; text: string }[] = [{ who: "You", text }];
    if (talkMode !== "companion") entries.push({ who: save.avatarName, text: replyFor("avatar", text) });
    if (talkMode !== "avatar") entries.push({ who: save.companionName, text: replyFor("companion", text) });
    setLog((l) => [...l.slice(-9), ...entries]);
    if (talkMode !== "companion") speak(entries[1].text, save.voicePitch);
    if (talkMode === "group") setTimeout(() => speak(entries[2].text, 1.35, 1.05), 2600);
    else if (talkMode === "companion") speak(entries[1].text, 1.35, 1.05);
    if (dest && /(go|fly|take|travel|open|visit)/.test(text.toLowerCase())) flyTo(dest);
    if (/remember/.test(text.toLowerCase())) {
      persist({ ...save, memory: [...save.memory, text.replace(/remember/i, "").trim()].slice(-12) });
    }
  };
  const listen = () => {
    const w = window as unknown as { webkitSpeechRecognition?: new () => { lang: string; onresult: (e: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void; start: () => void } };
    if (!w.webkitSpeechRecognition) { setMsg("Voice input needs speech-recognition browser — text always works, replies still speak."); return; }
    const rec = new w.webkitSpeechRecognition();
    rec.lang = "en-US";
    rec.onresult = (e) => talk(e.results[0][0].transcript);
    rec.start();
    setMsg("🎙️ Listening — try “fly to music galaxy” or “start a quest”.");
  };

  const currentDest = DESTINATIONS.find((d) => d.name === save.location) || DESTINATIONS[0];

  return (
    <Card className="p-5">
      <p className="text-xs uppercase tracking-widest text-amber-300">Open Universe · move your avatar anywhere</p>
      <h2 className="mt-1 text-2xl font-bold text-white">🚀 Open Multiverse — fly your avatar, talk together</h2>
      <p className="mt-2 text-slate-300">
        Your avatar + companion live across the whole Multiverse. Move with <b className="text-white">tap-to-fly, joystick
        buttons, or WASD/arrow keys</b>, tap a planet to travel, or just say <i>“fly to music galaxy”</i>.
        Talk speech-to-speech with your avatar and companion — they talk back in their own voices.
        2.5D open-universe slice today; deeper 3D third-person + real-time multiplayer on the roadmap
        (async ghosts/visits first, stranger voice chat off by default).
      </p>
      <p className="mt-2 text-sm text-slate-300">
        📍 Multiverse → {save.location} · visited {save.visited.length}/{DESTINATIONS.length} hub worlds ·
        mount: {save.mount} · {teleport ? "Teleport (reduced-motion) mode" : "Flight mode"}
      </p>
      <canvas ref={canvasRef} width={760} height={440} className="mt-3 w-full cursor-pointer rounded-2xl ring-1 ring-violet-400/30"
        aria-label="Open universe map — tap a planet to fly there"
        onClick={(e) => {
          const rect = (e.target as HTMLCanvasElement).getBoundingClientRect();
          const px = ((e.clientX - rect.left) / rect.width) * 100;
          const py = ((e.clientY - rect.top) / rect.height) * 100;
          const near = DESTINATIONS.find((d) => Math.hypot(d.x - px, d.y - py) < 9);
          if (near) flyTo(near);
          else if (teleport) persist({ ...save, x: px, y: py });
          else setTarget({ x: px, y: py });
        }} />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <div className="flex gap-1" aria-label="Joystick">
          <button className={GHOST} aria-label="Move up" onClick={() => persist({ ...save, y: Math.max(4, save.y - 6) })}>⬆️</button>
          <button className={GHOST} aria-label="Move left" onClick={() => persist({ ...save, x: Math.max(2, save.x - 6) })}>⬅️</button>
          <button className={GHOST} aria-label="Move right" onClick={() => persist({ ...save, x: Math.min(98, save.x + 6) })}>➡️</button>
          <button className={GHOST} aria-label="Move down" onClick={() => persist({ ...save, y: Math.min(96, save.y + 6) })}>⬇️</button>
        </div>
        <button className={GHOST} onClick={() => setTeleport(!teleport)} aria-pressed={teleport}>
          {teleport ? "🌀 Teleport mode ON" : "🚀 Flight mode (tap for teleport)"}
        </button>
        <Link className={BTN} href={currentDest.href}>🌀 Step through portal: {currentDest.name.split(" (")[0]}</Link>
        <Link className={GHOST} href="/multiverse">🗺️ Multiverse map</Link>
        <Link className={GHOST} href="/haven">💖 Companion home</Link>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {DESTINATIONS.map((d) => (
          <button key={d.href} className={save.location === d.name ? BTN : GHOST} onClick={() => flyTo(d)}>
            {d.icon} {d.name.split(" (")[0]}{save.visited.includes(d.name) ? " ✓" : ""}
          </button>
        ))}
      </div>
      {msg && <p className="mt-3 rounded-lg bg-violet-600/20 px-3 py-2 text-sm text-violet-100" role="status">{msg}</p>}

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div>
          <h3 className="font-bold text-white">🎙️ Talk to {save.avatarName} & {save.companionName}</h3>
          <div className="mt-2 flex gap-2" role="group" aria-label="Who to talk to">
            {(["avatar", "companion", "group"] as const).map((m) => (
              <button key={m} className={talkMode === m ? BTN : GHOST} onClick={() => setTalkMode(m)}>
                {m === "avatar" ? `🧚 ${save.avatarName}` : m === "companion" ? `🦊 ${save.companionName}` : "👥 Group talk"}
              </button>
            ))}
          </div>
          <div className="mt-3 space-y-2" aria-live="polite">
            {log.length === 0 && <p className="text-sm text-slate-400">Try: “Fly to music galaxy”, “Start a quest”, “Remember I love birthday songs”.</p>}
            {log.map((m, i) => (
              <p key={i} className={`rounded-lg px-3 py-2 text-sm ${m.who === "You" ? "bg-white/10 text-slate-100" : "bg-violet-600/25 text-violet-50"}`}>
                <b>{m.who}:</b> {m.text}
              </p>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <input className={IN} value={input} onChange={(e) => setInput(e.target.value)}
              placeholder="Talk or command… (credit spends always confirm first)"
              onKeyDown={(e) => { if (e.key === "Enter") talk(input); }} />
            <button className={GHOST} aria-label="Voice input — speak your command" onClick={listen}>🎙️</button>
            <button className={BTN} onClick={() => talk(input)}>Send</button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {["Fly to music galaxy", "Start a quest", "Open my library", "How are you two?"].map((q) => (
              <button key={q} className={GHOST} onClick={() => talk(q)}>{q}</button>
            ))}
          </div>
        </div>
        <div>
          <h3 className="font-bold text-white">🧚 Avatar & companion settings</h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <label className="text-sm text-slate-300">Avatar name
              <input className={IN} value={save.avatarName} onChange={(e) => persist({ ...save, avatarName: e.target.value })} /></label>
            <label className="text-sm text-slate-300">Personality
              <select className={IN} value={save.personality} onChange={(e) => persist({ ...save, personality: e.target.value })}>
                {["brave explorer", "gentle guide", "witty co-pilot", "wise mentor", "cheerful creator"].map((p) => <option key={p}>{p}</option>)}
              </select></label>
            <label className="text-sm text-slate-300">Avatar voice pitch {save.voicePitch.toFixed(2)}
              <input type="range" min="0.6" max="1.6" step="0.05" className="w-full" value={save.voicePitch}
                onChange={(e) => persist({ ...save, voicePitch: Number(e.target.value) })} /></label>
            <label className="text-sm text-slate-300">Mount / wings
              <select className={IN} value={save.mount} onChange={(e) => persist({ ...save, mount: e.target.value })}>
                {["Star Wings", "Hover Saucer", "Comet Dragon", "Aurora Glider"].map((p) => <option key={p}>{p}</option>)}
              </select></label>
            <label className="text-sm text-slate-300">Companion name
              <input className={IN} value={save.companionName} onChange={(e) => persist({ ...save, companionName: e.target.value })} /></label>
            <label className="text-sm text-slate-300">Companion kind
              <select className={IN} value={save.companionKind} onChange={(e) => persist({ ...save, companionKind: e.target.value })}>
                {["Moon Fox", "Comet Cat", "Aurora Moth"].map((p) => <option key={p}>{p}</option>)}
              </select></label>
          </div>
          <p className="mt-3 text-sm text-slate-300">🧠 Avatar memory ({save.memory.length}) — say “remember …” to add:</p>
          <ul className="mt-1 space-y-1 text-sm text-slate-300">
            {save.memory.map((m, i) => (
              <li key={i} className="flex items-center justify-between gap-2 rounded bg-white/5 px-2 py-1">
                <span>{m}</span>
                <button className={GHOST} onClick={() => persist({ ...save, memory: save.memory.filter((_, k) => k !== i) })}>Forget</button>
              </li>
            ))}
            {save.memory.length === 0 && <li className="text-slate-500">Nothing remembered yet.</li>}
          </ul>
          <p className="mt-2 text-xs text-slate-400">
            Position, visited worlds, personality and memory save on this device and sync conceptually with
            My Realm/Haven. Stepping into a new planet counts once toward allowance; revisits free;
            owner/Multiverse all planets, owner 0 credits. Mounts are cosmetics — never pay-to-win.
          </p>
        </div>
      </div>
    </Card>
  );
}
