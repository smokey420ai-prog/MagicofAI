"use client";
/* Game shell HUD (v45): always-visible Menu button on every signed-in
 * page opening the game menu (map, avatar & inventory, quests, friends,
 * store, studios, settings), on-device game vitals, a minimap, the
 * quest tracker, and the Three Hidden Moons key ring. Vitals are
 * on-device echoes only — server credits are never faked here; the
 * real balance lives in the Wallet. Viewing this HUD is free. */
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import HiddenMoonsKeyRing from "@/components/HiddenMoonsKeyRing";
import MenuMusicLibrary, { MENU_MUSIC_SLOT_ID } from "@/components/MenuMusicLibrary";
import StorageBudgetPanel from "@/components/StorageBudgetPanel";
import VrVideoScreen from "@/components/VrVideoScreen";
import { loadProgress } from "@/lib/storyProgressV36";
import type { Emote, OutfitStyle } from "@/components/LivingAvatar";

/* Third-person idle preview, lazy: only fetched when the menu opens. */
const LivingAvatar = dynamic(() => import("@/components/LivingAvatar"), {
  ssr: false,
  loading: () => (
    <div role="status" aria-label="Loading your avatar preview"
      className="grid min-h-[160px] place-items-center text-sm text-slate-300">
      ✨ Summoning your avatar…
    </div>
  ),
});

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

type MenuItem = { href: string; label: string; icon: string; note?: string };

/* Everyone menu: only routes verified to exist in app/(user) or app/. */
const MENU: MenuItem[] = [
  { href: "/starlight-hub", label: "Map — Starlight Hub", icon: "🗺️" },
  { href: "/network", label: "Map — Multiverse Network", icon: "🌌" },
  { href: "/avatar-creator", label: "Avatar & Inventory", icon: "🧑‍🚀" },
  { href: "/my-agents", label: "My agents — make / edit / swap", icon: "🤖" },
  { href: "/my-realm", label: "My Realm", icon: "🏰" },
  { href: "/starquest", label: "Quests — Starquest", icon: "⭐" },
  { href: "/starphone", label: "Friends — Starphone", icon: "📞" },
  { href: "/profile", label: "Account / library", icon: "👤" },
  { href: "/wallet", label: "Wallet — real credit balance", icon: "👛" },
  { href: "/create", label: "Studios — Create", icon: "🎨" },
  { href: "/settings", label: "Settings", icon: "⚙️" },
  { href: "/support", label: "Support / safety", icon: "🛟" },
  { href: "/manual", label: "Manual & Help", icon: "📖" },
];

/* Menu Library (v45): your own creations, one tap from anywhere.
 * Routes verified in app/(user): /music /videos /images /projects
 * /profile. Opening your library is free. */
const LIBRARY: MenuItem[] = [
  { href: "/music", label: "My music", icon: "🎵", note: "Nebula Songforge — listen where you stand" },
  { href: "/videos", label: "My videos", icon: "🎬", note: "Starframe Cinema — watch where you stand" },
  { href: "/images", label: "My pictures", icon: "🖼️", note: "Nebula Canvas — your painted pictures" },
  { href: "/projects", label: "My projects", icon: "🗂️", note: "Everything you are making, in one place" },
  { href: "/profile", label: "My profile & library", icon: "👤", note: "Your account and saved creations" },
];

/* Idle animation picker (v45): what your avatar does while you stand
 * in a menu or studio. Choice persists on this device only. Idle
 * animations are always free — no credits, ever. */
const IDLE_STORAGE_KEY = "moa-idle-anim-v45";
type IdleAnim =
  | "still" | "dance" | "karate" | "cross-arms" | "instrument"
  | "outfit-switch" | "superhero" | "sparkle-spin" | "moonlight-aura";
const IDLE_OPTIONS: { id: IdleAnim; label: string; icon: string; emote: Emote; note: string }[] = [
  { id: "still", label: "Stand easy", icon: "🧍", emote: "none", note: "Breathing, blinking, looking around" },
  { id: "dance", label: "Dance", icon: "💃", emote: "dance", note: "A happy idle dance loop" },
  { id: "karate", label: "Karate practice", icon: "🥋", emote: "cheer", note: "Slow, friendly kata moves" },
  { id: "cross-arms", label: "Cross arms & look around", icon: "🤔", emote: "bow", note: "Arms crossed, scanning the street" },
  { id: "instrument", label: "Play an instrument", icon: "🎻", emote: "wave", note: "Mimes a starlight instrument" },
  { id: "outfit-switch", label: "Fast outfit switch", icon: "👗", emote: "dance", note: "Flips between your two chosen outfits" },
  { id: "superhero", label: "Superhero transformation", icon: "🦸", emote: "cheer", note: "Transforms with effects, then switches back" },
  { id: "sparkle-spin", label: "Sparkle spin", icon: "✨", emote: "dance", note: "A slow spin in a ring of sparkles" },
  { id: "moonlight-aura", label: "Moonlight aura", icon: "🌙", emote: "bow", note: "A calm moonlit glow while you wait" },
];
const IDLE_OUTFITS: OutfitStyle[] = [
  "fantasy", "armor", "casual", "formal", "robes",
  "sci-fi", "steampunk", "cyber", "neon", "royal",
];
interface IdleChoice { anim: IdleAnim; outfitA: OutfitStyle; outfitB: OutfitStyle }
const DEFAULT_IDLE: IdleChoice = { anim: "still", outfitA: "fantasy", outfitB: "armor" };

function loadIdleChoice(): IdleChoice {
  try {
    const raw = JSON.parse(localStorage.getItem(IDLE_STORAGE_KEY) || "null");
    if (!raw || typeof raw !== "object") return DEFAULT_IDLE;
    return {
      anim: IDLE_OPTIONS.some((o) => o.id === raw.anim) ? raw.anim : DEFAULT_IDLE.anim,
      outfitA: IDLE_OUTFITS.includes(raw.outfitA) ? raw.outfitA : DEFAULT_IDLE.outfitA,
      outfitB: IDLE_OUTFITS.includes(raw.outfitB) ? raw.outfitB : DEFAULT_IDLE.outfitB,
    };
  } catch { return DEFAULT_IDLE; }
}

/* Owner menu: rendered only when isOwner is true; nothing from this
 * list (or any hint of it) is rendered for anyone else. Hiding links
 * is not a security gate — access to every target is server-enforced.
 * Only routes verified to exist under app/(owner)/owner are linked
 * directly; items with no such route go to Sovereign instead. */
const OWNER_MENU: MenuItem[] = [
  { href: "/owner/assistant", label: "Sovereign — owner assistant", icon: "👑" },
  { href: "/owner/control-panel", label: "Owner controls", icon: "🎛️" },
  { href: "/owner/workforce", label: "Workforce", icon: "🧑‍🤝‍🧑" },
  { href: "/owner/brain-core", label: "Brain / cores", icon: "🧠" },
  {
    href: "/owner/finance", label: "Finances", icon: "🏦",
    note: "via Sovereign scope + passkey",
  },
  {
    href: "/owner/revenue", label: "Revenue", icon: "📈",
    note: "via Sovereign scope + passkey",
  },
  {
    href: "/owner/users", label: "All users", icon: "👥",
    note: "via Sovereign scope + passkey",
  },
  {
    href: "/owner/withdrawals", label: "Withdrawals", icon: "💸",
    note: "via Sovereign scope + passkey",
  },
  { href: "/owner/provider-keys", label: "Provider controls", icon: "🔌" },
  { href: "/owner/flags", label: "Feature controls", icon: "🚩" },
  { href: "/owner/moderation", label: "Moderation", icon: "🛡️" },
  /* No deployment/health or Hidden Moons owner route exists yet. */
  {
    href: "/owner/assistant", label: "Deployment / health", icon: "🚀",
    note: "via Sovereign",
  },
  {
    href: "/owner/assistant", label: "Hidden Moons — owner view", icon: "🌙",
    note: "via Sovereign",
  },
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

const STARPHONE_INVITE_URL = "https://magic-of-ai-ai-open-world.vercel.app/starphone";

const PORTAL_SCENES = ["🪐 Planet fly-in", "🌌 Starlight Hub", "🎬 Mini theater", "🏆 Royale drop", "🎙️ Avatar + companion", "⌚ Wrist phone"];
export default function GameShellHud({ isOwner = false }: { isOwner?: boolean }) {
  /* v46 one-VR-game portal transition + framed guard (merged into the
     HUD chunk for payload): area changes flash loading scenes, HUD/
     Menu/Phone persist; reduced-motion/data-saver instant; tap skips.
     Inside the avatar app screen frame, outer shell chrome hides. */
  const pathname = usePathname();
  const firstPath = useRef(true);
  const [portal, setPortal] = useState(false);
  const [portalScene, setPortalScene] = useState(0);
  useEffect(() => {
    try { if (window.self !== window.top) document.body.dataset.vrFramed = "1"; }
    catch { document.body.dataset.vrFramed = "1"; }
  }, []);
  useEffect(() => {
    if (firstPath.current) { firstPath.current = false; return; }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
    setPortalScene(Math.floor(Math.random() * PORTAL_SCENES.length));
    setPortal(true);
    const flip = setInterval(() => setPortalScene((v) => (v + 1) % PORTAL_SCENES.length), 220);
    const done = setTimeout(() => { setPortal(false); clearInterval(flip); }, 680);
    return () => { clearTimeout(done); clearInterval(flip); };
  }, [pathname]);
  const [open, setOpen] = useState(false);
  const [inviteNote, setInviteNote] = useState("");
  const [vitals, setVitals] = useState<Vitals>(DEFAULT_VITALS);
  const [echoes, setEchoes] = useState(0);
  const [planets, setPlanets] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [idle, setIdle] = useState<IdleChoice>(DEFAULT_IDLE);
  /* Preview flip phase for outfit-switch / superhero transform-back. */
  const [idlePhase, setIdlePhase] = useState(false);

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
    setIdle(loadIdleChoice());
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onMq = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.("change", onMq);
    window.addEventListener("focus", refresh);
    return () => { mq.removeEventListener?.("change", onMq); window.removeEventListener("focus", refresh); };
  }, []);

  /* User-tap only: opens the device share sheet (Facebook/social apps
   * the user picks) or copies the invite link. Never reads contacts,
   * never auto-posts, never asks for any login or credential. */
  const inviteFriends = async () => {
    const shareData = {
      title: "Magic of AI Multiverse — Starphone",
      text: "Join me on the Starphone in Magic of AI Multiverse — add me as a friend and let's explore the planets together!",
      url: STARPHONE_INVITE_URL,
    };
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share(shareData);
        setInviteNote("Share sheet opened — you choose where it goes. Nothing was posted for you.");
        return;
      }
      throw new Error("share unavailable");
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        setInviteNote("Sharing cancelled — nothing was sent or posted.");
        return;
      }
      try {
        await navigator.clipboard.writeText(STARPHONE_INVITE_URL);
        setInviteNote("Invite link copied — paste it into Facebook or any social app yourself.");
      } catch {
        setInviteNote(`Copy this invite link yourself: ${STARPHONE_INVITE_URL}`);
      }
    }
  };

  const copyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(STARPHONE_INVITE_URL);
      setInviteNote("Invite link copied — paste it into Facebook or any social app yourself.");
    } catch {
      setInviteNote(`Copy this invite link yourself: ${STARPHONE_INVITE_URL}`);
    }
  };

  /* Idle choice: saved on this device only, free, takes effect in the
   * preview below right away. */
  const chooseIdle = (next: IdleChoice) => {
    setIdle(next);
    try { localStorage.setItem(IDLE_STORAGE_KEY, JSON.stringify(next)); } catch { /* choice still applies this session */ }
  };

  /* Outfit-switch flips between the two chosen outfits; superhero
   * transforms, holds, then switches back. Reduced motion holds one
   * calm pose instead of flipping. */
  useEffect(() => {
    if (!open || reducedMotion) { setIdlePhase(false); return; }
    if (idle.anim !== "outfit-switch" && idle.anim !== "superhero") return;
    const t = window.setInterval(() => setIdlePhase((p) => !p), 1600);
    return () => window.clearInterval(t);
  }, [open, reducedMotion, idle.anim]);

  const idleOption = IDLE_OPTIONS.find((o) => o.id === idle.anim) ?? IDLE_OPTIONS[0];
  const idleLookOverride =
    idle.anim === "outfit-switch"
      ? { outfit: idlePhase ? idle.outfitB : idle.outfitA }
      : idle.anim === "superhero" && idlePhase
        ? { outfit: "armor" as OutfitStyle, accessory: "cape" as const, emblem: "bolt" as const, aura: "#f59e0b" }
        : idle.anim === "moonlight-aura"
          ? { aura: "#93c5fd" }
          : undefined;

  return (
    <div className="fixed left-3 top-[4.5rem] z-40 flex max-w-[min(92vw,340px)] flex-col items-start gap-2">
      <style>{`body[data-vr-framed="1"] header,body[data-vr-framed="1"] aside,body[data-vr-framed="1"] nav[class*="fixed"],body[data-vr-framed="1"] [class~="bottom-24"]{display:none!important}`}</style>
      {portal && (
        <button type="button" aria-label="Skip portal transition" onClick={() => setPortal(false)}
          className="fixed inset-0 z-[65] grid place-items-center bg-[#07031a]/92 text-white backdrop-blur-sm">
          <span className="text-center">
            <span aria-hidden className="block text-6xl motion-safe:animate-pulse">🌀</span>
            <span className="mt-3 block text-lg font-bold">Portal travelling…</span>
            <span aria-live="polite" className="mt-1 block text-cyan-200">{PORTAL_SCENES[portalScene]}</span>
            <span className="mt-2 block text-xs text-slate-400">Tap to skip · VR-feeling on phone/computer</span>
          </span>
        </button>
      )}
      <div className="flex items-center gap-2">
        <button type="button" aria-label="Game menu" aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className={`flex min-h-[48px] items-center gap-2 rounded-full border border-fuchsia-300/40 bg-[#160b33]/90 px-4 font-semibold text-white shadow-glow backdrop-blur ${reducedMotion ? "" : "transition hover:bg-violet-700/80"}`}>
          <span aria-hidden>☰</span> Menu
          <span className="rounded-full bg-white/15 px-2 py-0.5 text-xs">Lv {vitals.level}</span>
        </button>
        <Link href="/starphone" aria-label="Multiverse phone — friends, calls and messages"
          className={`relative grid min-h-[48px] min-w-[48px] place-items-center rounded-full border border-cyan-300/50 bg-[#0b1b33]/90 text-xl text-white shadow-glow backdrop-blur ${reducedMotion ? "" : "transition hover:bg-cyan-700/80"}`}>
          <span aria-hidden>📱</span>
          <span aria-hidden className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-emerald-300 ring-2 ring-[#0b1b33]" />
        </Link>
      </div>

      {/* Music player: mounted here, outside the open/closed dialog,
          so your own songs keep playing while you play with the menu
          closed. Its full library UI portals into the Menu Library
          section below when the menu opens; a compact 🎧 player bar
          stays under the Menu button otherwise. */}
      <MenuMusicLibrary menuOpen={open} isOwner={isOwner} />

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

          {/* Menu Library: your creations, playable right where you stand */}
          <section aria-label="Menu library — my music, videos, pictures and projects"
            className="mt-3 rounded-2xl border border-violet-300/25 bg-violet-400/5 px-3 py-3">
            <h3 className="font-semibold text-white">📚 Library — yours, anywhere</h3>
            <p className="mt-1 text-[13px] text-slate-300">
              Open your music and videos and listen or watch right where
              you are standing — no need to travel back to a studio.
              While you are in a menu or studio screen your avatar stands
              still for you, and anyone nearby who can see you sees it
              alive: breathing, blinking, facial expressions and looking
              around, plus the idle animation you pick below.
            </p>
            <nav aria-label="Library links" className="mt-2 grid grid-cols-1 gap-1.5">
              {LIBRARY.map((m) => (
                <Link key={m.href + m.label} href={m.href} onClick={() => setOpen(false)}
                  aria-label={m.note ? `${m.label} — ${m.note}` : m.label}
                  className="flex min-h-[48px] items-center gap-3 rounded-2xl bg-white/5 px-3 py-2 font-medium hover:bg-violet-600/40">
                  <span aria-hidden>{m.icon}</span>
                  <span>
                    {m.label}
                    {m.note && (
                      <span className="block text-[11px] font-normal text-slate-400">{m.note}</span>
                    )}
                  </span>
                </Link>
              ))}
            </nav>

            {/* Menu music library: playlists of your own studio songs,
                portalled in from the always-mounted HUD player so the
                music keeps playing after this menu closes. */}
            <div id={MENU_MUSIC_SLOT_ID} />

            {/* VR video screen: your saved videos on a translucent
                screen in front of your eyes, right where you stand. */}
            <VrVideoScreen isOwner={isOwner} />
            <StorageBudgetPanel />

            {/* Idle animation picker + third-person preview */}
            <h4 className="mt-4 font-semibold text-white">🕺 Idle animation — while you stand</h4>
            <p className="mt-1 text-[13px] text-slate-300">
              Pick what your avatar does while you browse menus and
              studios. This preview is third-person so you can see
              yourself; in first-person view you cannot see your own
              avatar, but people nearby still see the idle you chose.
              Idle animations are free — no credits, ever.
            </p>
            <div className="relative mt-2 overflow-hidden rounded-2xl bg-[#0b0620] px-2 py-1"
              role="img"
              aria-label={`Third-person preview of your avatar doing: ${idleOption.label}`}>
              {(idle.anim === "sparkle-spin" || (idle.anim === "superhero" && idlePhase)) && (
                <span aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center text-3xl opacity-70">
                  {idle.anim === "superhero" ? "💥 ✨ ⚡ ✨ 💥" : "✨ 🌟 ✨ 🌟 ✨"}
                </span>
              )}
              <div className="relative flex justify-center">
                <LivingAvatar size={160}
                  emote={reducedMotion ? "none" : idleOption.emote}
                  lookOverride={idleLookOverride}
                  label={`Your avatar preview — ${idleOption.label}`} />
              </div>
              <p className="relative pb-1 text-center text-[12px] text-slate-300" role="status">
                {idleOption.icon} {idleOption.label}
                {idle.anim === "outfit-switch" &&
                  ` — now wearing outfit ${idlePhase ? "B" : "A"} (${idlePhase ? idle.outfitB : idle.outfitA})`}
                {idle.anim === "superhero" &&
                  (idlePhase ? " — transformed! Switching back in a moment…" : " — back to everyday form")}
                {reducedMotion && " — held still for reduced motion"}
              </p>
            </div>
            <div className="mt-2 grid grid-cols-1 gap-1.5" role="group" aria-label="Choose your idle animation">
              {IDLE_OPTIONS.map((o) => (
                <button key={o.id} type="button" aria-pressed={idle.anim === o.id}
                  aria-label={`Idle animation: ${o.label} — ${o.note}. Free.`}
                  onClick={() => chooseIdle({ ...idle, anim: o.id })}
                  className={`flex min-h-[48px] items-center gap-3 rounded-2xl px-3 py-2 text-left font-medium ${idle.anim === o.id ? "bg-violet-600/70 text-white" : "bg-white/5 hover:bg-violet-600/40"}`}>
                  <span aria-hidden>{o.icon}</span>
                  <span>
                    {o.label}{idle.anim === o.id ? " ✓" : ""}
                    <span className="block text-[11px] font-normal text-slate-300">{o.note}</span>
                  </span>
                </button>
              ))}
            </div>
            {idle.anim === "outfit-switch" && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                {(["outfitA", "outfitB"] as const).map((slot, i) => (
                  <label key={slot} className="text-[12px] text-slate-300">
                    Chosen outfit {i === 0 ? "A" : "B"}
                    <select value={idle[slot]}
                      aria-label={`Chosen outfit ${i === 0 ? "A" : "B"} for fast outfit switch`}
                      onChange={(e) => chooseIdle({ ...idle, [slot]: e.target.value as OutfitStyle })}
                      className="mt-1 min-h-[48px] w-full rounded-2xl bg-white/10 px-3 py-2 text-sm text-white">
                      {IDLE_OUTFITS.map((o) => (
                        <option key={o} value={o} className="bg-[#120826]">{o}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            )}
            <p className="mt-2 text-[11px] text-slate-400">
              Presence-safe: your idle only shows where your presence is
              already visible. Blocking someone keeps you invisible and
              silent to each other — no idle, no exceptions — and
              reduced-motion settings hold your avatar in one calm pose
              instead of animating. Your choice is saved on this device.
            </p>
          </section>

          <nav aria-label="Game menu links" className="mt-3 grid grid-cols-1 gap-1.5">
            {MENU.map((m) => (
              <Link key={m.href + m.label} href={m.href} onClick={() => setOpen(false)}
                aria-label={m.note ? `${m.label} — ${m.note}` : m.label}
                className="flex min-h-[48px] items-center gap-3 rounded-2xl bg-white/5 px-3 py-2 font-medium hover:bg-violet-600/40">
                <span aria-hidden>{m.icon}</span>
                <span>
                  {m.label}
                  {m.note && (
                    <span className="block text-[11px] font-normal text-slate-400">{m.note}</span>
                  )}
                </span>
              </Link>
            ))}
          </nav>

          {!isOwner && (
            <p className="mt-2 rounded-xl bg-cyan-400/10 px-3 py-2 text-xs text-cyan-100">🖥️ Your menu is a translucent VR screen in front of your eyes; nearby users can kind of see it, per your privacy settings. Blocked users see nothing of you.</p>
          )}
          {!isOwner && (
            <nav aria-label="Billing menu" className="mt-2 grid grid-cols-1 gap-1.5">
              <Link href="/subscription" onClick={() => setOpen(false)} className="flex min-h-[44px] items-center gap-2 rounded-xl bg-white/5 px-3 py-2 text-sm text-white hover:bg-white/10">💳 Subscribe / pay billing</Link>
              <Link href="/pricing" onClick={() => setOpen(false)} className="flex min-h-[44px] items-center gap-2 rounded-xl bg-white/5 px-3 py-2 text-sm text-white hover:bg-white/10">🛒 Buy credit packs<span className="text-xs text-slate-400">Stores also on every world.</span></Link>
            </nav>
          )}
          {isOwner && (
            <p role="status" aria-label="Owner privacy shield on — other users see a blacked-out screen"
              className="mt-2 rounded-xl bg-black px-3 py-2 text-xs text-amber-100 ring-1 ring-amber-300/40">⬛ Privacy shield ON: this owner screen pops in front of your eyes only — every other user sees a BLACKED OUT screen, no owner content or titles leak. 👑 Owner James: free unlimited, 0 credits — no subscription, no checkout. <Link href="/pricing" onClick={() => setOpen(false)} className="underline">View pricing for oversight (owner-free)</Link></p>
          )}
          {isOwner && (
            <section aria-label="Owner menu"
              className="mt-3 rounded-2xl border border-amber-300/30 bg-amber-400/5 px-3 py-3">
              <h3 className="font-semibold text-white">👑 Owner</h3>
              <p className="mt-1 text-[11px] text-slate-400">
                Shown only for the owner session. Access is server-enforced;
                this menu is not the security gate.
              </p>
              <nav aria-label="Owner menu links" className="mt-2 grid grid-cols-1 gap-1.5">
                {OWNER_MENU.map((m) => (
                  <Link key={m.href + m.label} href={m.href} onClick={() => setOpen(false)}
                    aria-label={m.note ? `${m.label} — ${m.note}` : m.label}
                    className="flex min-h-[48px] items-center gap-3 rounded-2xl bg-white/5 px-3 py-2 font-medium hover:bg-amber-600/40">
                    <span aria-hidden>{m.icon}</span>
                    <span>
                      {m.label}
                      {m.note && (
                        <span className="block text-[11px] font-normal text-slate-400">{m.note}</span>
                      )}
                    </span>
                  </Link>
                ))}
              </nav>
              {/* v46 cloud multi-server/data shards (owner-only labels):
                  logical stores + CDN/cache/service-worker + Neon/
                  Vercel serverless. Game streams from cloud; phone
                  installs only the small PWA shell. No paid servers. */}
              <h4 className="mt-3 font-semibold text-white">☁️ Cloud servers &amp; data shards</h4>
              <ul aria-label="Cloud data shards" className="mt-1 space-y-1 text-[12px] text-slate-300">
                {["Identity & Billing shard — Neon Postgres", "Planet Registry + catalog shards — formula-addressable + CDN cache", "Citizen Brain / Quest / Home Galaxy shards", "Social & Presence shard — polling truth, Starstream key-pending", "Marketplace & Creator / Credit Economy shards", "Media & Object storage — R2/B2 key-pending, on-device library labelled", "Brain Memory / Search Index / Moderation shards", "Web + API — Vercel serverless cloud, service-worker shell cache"].map((row) => (
                  <li key={row}>🟢 {row}</li>
                ))}
              </ul>
              <p className="mt-1 text-[11px] text-slate-400">Logical multi-server architecture on free cloud — no physical servers, no spending. Capacity target ~2 TB logical (seeded generated/streamed, not stored); current free ceilings: Vercel/Neon free quotas, R2/B2 key-pending — paid storage needs your approval. Health detail lives in Owner controls / Provider Health.</p>
            </section>
          )}

          {/* Starphone: friends, messages and calls */}
          <section aria-label="Starphone — friends, calls and messages"
            className="mt-3 rounded-2xl border border-cyan-300/25 bg-cyan-400/5 px-3 py-3 text-sm text-slate-200">
            <h3 className="font-semibold text-white">📱 Starphone — your Multiverse phone</h3>
            {/* First contact: your own AI assistant avatar, before friends. */}
            <div className="mt-2 rounded-2xl border border-fuchsia-300/30 bg-fuchsia-400/10 px-3 py-3">
              <p className="font-semibold text-white">
                🧑‍🚀 Your AI Assistant Avatar — first contact
              </p>
              <p className="mt-1 text-[13px]">
                Call your avatar first, before anyone else: talk speech-to-speech
                or type, and ask it to make changes, build, or edit — it routes
                you to the right studio and confirms before anything
                consequential happens.
              </p>
              <p className="mt-1 text-[13px]">
                Opening the call charges nothing here. Any action it leads to
                shows its cost first and is charged only on success.
                {isOwner ? " Owner James is always 0." : ""} Purchases and
                withdrawals are never voice-only — they always need your
                on-screen confirmation.
              </p>
              <Link href="/starlight-hub?call=avatar" onClick={() => setOpen(false)}
                aria-label="Call your AI assistant avatar — speech-to-speech or text to make changes, build, or edit"
                className="mt-2 flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-fuchsia-600/80 px-3 py-2 font-semibold text-white hover:bg-fuchsia-500/80">
                <span aria-hidden>📞</span> Call your avatar
              </Link>
            </div>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px]">
              <li>Add friends by friend code, QR code, or invite link.</li>
              <li>Text, send voice notes, voice-call, or start a group call.</li>
              <li>
                Charged only when a call connects: caller 1 credit, group-call host
                2 credits. Declined or unanswered calls are never charged.
                {isOwner ? " Owner James is always 0." : ""}
              </li>
              <li>
                Presence is opt-in — you choose when friends can see you are
                around. Blocking makes you invisible and silent to each other,
                and reporting keeps things family-safe.
              </li>
              <li>
                Speech-to-speech: talk with your companion/avatar through the
                Command Deck, and talk to people through same-planet presence
                plus Starphone voice.
              </li>
            </ul>
            <Link href="/starphone" onClick={() => setOpen(false)}
              className="mt-2 flex min-h-[48px] items-center justify-center rounded-2xl bg-cyan-600/70 px-3 py-2 font-semibold text-white hover:bg-cyan-500/70">
              Open Starphone
            </Link>
            <div className="mt-2 grid grid-cols-1 gap-1.5">
              <button type="button" onClick={inviteFriends}
                aria-label="Invite friends — share the Starphone invite link to Facebook or social apps"
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-white/10 px-3 py-2 font-medium text-white hover:bg-violet-600/40">
                <span aria-hidden>💌</span> Invite friends — share to Facebook / social
              </button>
              <button type="button" onClick={copyInviteLink}
                aria-label="Copy Starphone invite link"
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-white/5 px-3 py-2 font-medium text-white hover:bg-violet-600/40">
                <span aria-hidden>🔗</span> Copy invite link
              </button>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400">
              Inviting is tap-only: the share sheet or copy happens only when you
              press a button, you pick the app, and nothing is auto-posted. We
              never read your contacts and never ask for your Facebook or social
              login here.
            </p>
            {inviteNote && (
              <p role="status" className="mt-1.5 rounded-xl bg-white/5 px-2.5 py-2 text-[12px] text-cyan-100">
                {inviteNote}
              </p>
            )}
          </section>

          <div className="mt-3">
            <HiddenMoonsKeyRing compact />
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Browsing the menu is free. Actions inside show their cost first and are
            charged only on success.{isOwner ? " Owner James is always 0." : ""}
          </p>
        </div>
      )}
    </div>
  );
}
