"use client";
/* Game shell HUD (v45): always-visible Menu button on every signed-in
 * page opening the game menu (map, avatar & inventory, quests, friends,
 * store, studios, settings), on-device game vitals, a minimap, the
 * quest tracker, and the Three Hidden Moons key ring. Vitals are
 * on-device echoes only — server credits are never faked here; the
 * real balance lives in the Wallet. Viewing this HUD is free. */
import { useEffect, useState } from "react";
import Link from "next/link";
import HiddenMoonsKeyRing from "@/components/HiddenMoonsKeyRing";
import { loadProgress } from "@/lib/storyProgressV36";

interface Vitals {
  health: number; maxHealth: number;
  mana: number; maxMana: number;
  shield: number; maxShield: number;
  xp: number; xpNext: number; level: number;
  creditsEcho: number | null;
}

const DEFAULT_VITALS: Vitals = {
  health: 100, maxHealth: 100, mana: 50, maxMana: 50,
  shield: 25, maxShield: 25, xp: 0, xpNext: 100, level: 1,
  creditsEcho: null,
};

function num(v: unknown, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

/** Read on-device vitals echoes written by game scenes, if present. */
function loadVitals(): Vitals {
  for (const key of ["moa-game-vitals-v45", "magic-starquest-save"]) {
    try {
      const raw = JSON.parse(localStorage.getItem(key) || "null");
      if (!raw || typeof raw !== "object") continue;
      const v = (raw.vitals && typeof raw.vitals === "object" ? raw.vitals : raw) as Record<string, unknown>;
      if (v.health === undefined && v.mana === undefined && v.level === undefined) continue;
      return {
        health: num(v.health, DEFAULT_VITALS.health),
        maxHealth: Math.max(1, num(v.maxHealth, DEFAULT_VITALS.maxHealth)),
        mana: num(v.mana, DEFAULT_VITALS.mana),
        maxMana: Math.max(1, num(v.maxMana, DEFAULT_VITALS.maxMana)),
        shield: num(v.shield, DEFAULT_VITALS.shield),
        maxShield: Math.max(1, num(v.maxShield, DEFAULT_VITALS.maxShield)),
        xp: num(v.xp, 0),
        xpNext: Math.max(1, num(v.xpNext, DEFAULT_VITALS.xpNext)),
        level: Math.max(1, Math.floor(num(v.level, 1))),
        creditsEcho: v.credits === undefined ? null : num(v.credits, 0),
      };
    } catch { /* try the next echo */ }
  }
  return DEFAULT_VITALS;
}

const MENU: { href: string; label: string; icon: string }[] = [
  { href: "/starlight-hub", label: "Map — Starlight Hub", icon: "🗺️" },
  { href: "/network", label: "Map — Multiverse Network", icon: "🌌" },
  { href: "/avatar-creator", label: "Avatar & Inventory", icon: "🧑‍🚀" },
  { href: "/my-realm", label: "My Realm", icon: "🏰" },
  { href: "/starquest", label: "Quests — Starquest", icon: "⭐" },
  { href: "/starphone", label: "Friends — Starphone", icon: "📞" },
  { href: "/pricing", label: "Store — Plans & Credit Packs", icon: "🛒" },
  { href: "/wallet", label: "Wallet — real credit balance", icon: "👛" },
  { href: "/create", label: "Studios — Create", icon: "🎨" },
  { href: "/settings", label: "Settings", icon: "⚙️" },
  { href: "/manual", label: "Manual & Help", icon: "📖" },
];

/* Decorative minimap dots: nearby-portal echoes around the player.
 * Labelled as a compass sketch, not live positions of other people. */
const DOTS = [
  { x: 22, y: 30, c: "#67e8f9" }, { x: 70, y: 18, c: "#f0abfc" },
  { x: 82, y: 58, c: "#fcd34d" }, { x: 34, y: 76, c: "#6ee7b7" },
  { x: 60, y: 84, c: "#a5b4fc" }, { x: 14, y: 56, c: "#fda4af" },
];

function Bar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const pct = Math.min(100, Math.round((value / max) * 100));
  return (
    <div>
      <div className="flex justify-between text-[11px] text-slate-300">
        <span>{label}</span><span>{Math.round(value)}/{Math.round(max)}</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-white/10" role="progressbar"
        aria-label={`${label} ${Math.round(value)} of ${Math.round(max)}`}
        aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={Math.round(max)}>
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

export default function GameShellHud() {
  const [open, setOpen] = useState(false);
  const [vitals, setVitals] = useState<Vitals>(DEFAULT_VITALS);
  const [echoes, setEchoes] = useState(0);
  const [planets, setPlanets] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const refresh = () => {
      setVitals(loadVitals());
      try {
        const vals = Object.values(loadProgress().checkpoints || {});
        setPlanets(vals.length);
        setEchoes(vals.reduce((a, b) => a + (Number(b) || 0), 0));
      } catch { /* tracker stays at defaults */ }
    };
    refresh();
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onMq = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.("change", onMq);
    window.addEventListener("focus", refresh);
    return () => { mq.removeEventListener?.("change", onMq); window.removeEventListener("focus", refresh); };
  }, []);

  return (
    <div className="fixed left-3 top-[4.5rem] z-40 flex max-w-[min(92vw,340px)] flex-col items-start gap-2">
      <button type="button" aria-label="Game menu" aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`flex min-h-[48px] items-center gap-2 rounded-full border border-fuchsia-300/40 bg-[#160b33]/90 px-4 font-semibold text-white shadow-glow backdrop-blur ${reducedMotion ? "" : "transition hover:bg-violet-700/80"}`}>
        <span aria-hidden>☰</span> Menu
        <span className="rounded-full bg-white/15 px-2 py-0.5 text-xs">Lv {vitals.level}</span>
      </button>

      {open && (
        <div role="dialog" aria-label="Game menu"
          className="max-h-[calc(100dvh-9rem)] w-[min(92vw,340px)] overflow-y-auto rounded-3xl border border-white/15 bg-[#120826]/95 p-4 text-white shadow-2xl backdrop-blur">
          <div className="flex items-start justify-between gap-2">
            <h2 className="font-bold">✨ Magic of AI Multiverse</h2>
            <button type="button" aria-label="Close game menu" onClick={() => setOpen(false)}
              className="grid min-h-[48px] min-w-[48px] place-items-center rounded-full bg-white/10 text-lg">✕</button>
          </div>

          {/* vitals + minimap */}
          <div className="mt-2 flex gap-3">
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                On-device game vitals · Level {vitals.level}
              </p>
              <Bar label="❤️ Health" value={vitals.health} max={vitals.maxHealth} color="#f87171" />
              <Bar label="🔮 Mana" value={vitals.mana} max={vitals.maxMana} color="#818cf8" />
              <Bar label="🛡️ Shield" value={vitals.shield} max={vitals.maxShield} color="#67e8f9" />
              <Bar label="⭐ XP" value={vitals.xp} max={vitals.xpNext} color="#fbbf24" />
              <p className="text-[11px] text-slate-400">
                {vitals.creditsEcho !== null
                  ? <>Credits (on-device echo): {vitals.creditsEcho} · </>
                  : <>Credits: not shown from this device · </>}
                <Link href="/wallet" className="text-cyan-200 underline">real balance in Wallet</Link>
              </p>
            </div>
            <figure className="shrink-0 text-center">
              <svg width="96" height="96" viewBox="0 0 100 100" role="img"
                aria-label="Minimap compass sketch with nearby portal dots and you in the center"
                className="rounded-full border border-white/20 bg-[#0b0620]">
                <circle cx="50" cy="50" r="34" fill="none" stroke="rgba(255,255,255,.15)" />
                <circle cx="50" cy="50" r="18" fill="none" stroke="rgba(255,255,255,.1)" />
                {DOTS.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r="3" fill={d.c} />)}
                <circle cx="50" cy="50" r="4.5" fill="#fff" stroke="#a78bfa" strokeWidth="2" />
                <text x="50" y="12" textAnchor="middle" fontSize="9" fill="#cbd5e1">N</text>
              </svg>
              <figcaption className="mt-1 text-[10px] text-slate-400">Minimap · you are the white dot</figcaption>
            </figure>
          </div>

          {/* quest tracker */}
          <p className="mt-3 rounded-2xl bg-white/5 px-3 py-2 text-sm text-slate-200" aria-label="Quest tracker">
            🧭 <span className="font-semibold">Quest tracker:</span>{" "}
            {echoes > 0
              ? `${echoes} story echoes across ${planets} planet${planets === 1 ? "" : "s"} — keep gathering echoes toward the Three Hidden Moons.`
              : "Begin on any planet — finish its first quest to gather your first story echo toward the Three Hidden Moons."}{" "}
            <Link href="/starquest" className="text-cyan-200 underline">Open Starquest</Link>
          </p>

          <nav aria-label="Game menu links" className="mt-3 grid grid-cols-1 gap-1.5">
            {MENU.map((m) => (
              <Link key={m.href + m.label} href={m.href} onClick={() => setOpen(false)}
                className="flex min-h-[48px] items-center gap-3 rounded-2xl bg-white/5 px-3 py-2 font-medium hover:bg-violet-600/40">
                <span aria-hidden>{m.icon}</span> {m.label}
              </Link>
            ))}
          </nav>

          <div className="mt-3">
            <HiddenMoonsKeyRing compact />
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Browsing the menu is free. Actions inside show their cost first and are
            charged only on success; owner James is always 0.
          </p>
        </div>
      )}
    </div>
  );
}
