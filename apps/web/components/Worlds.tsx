/* Multiverse Worlds (Dec 23, 2026 — James: "each app and tool like
 * its own world or universe you can almost step in and see a
 * different version of the app itself, but our version").
 * Original Magic of AI worlds: coined names, our Galaxy art/copy.
 * Procedural planet visuals are deterministic from a seed (tool or
 * studio name) — no per-tool assets, fast on mobile, animation only
 * via existing reduced-motion-safe classes. Directory tools keep
 * their real names/attribution inside their world frame. */
import Link from "next/link";

export function seedHue(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) % 360;
  return h;
}

/** Procedural planet: gradient sphere, orbit ring, moons, stars. */
export function PlanetVisual({ seed, size = 120, label }: { seed: string; size?: number; label?: string }) {
  const hue = seedHue(seed);
  const hue2 = (hue + 70) % 360;
  const ringTilt = -18 + (seedHue(seed + "ring") % 24);
  const moons = 1 + (seedHue(seed + "moon") % 3);
  const gid = `pw-${hue}-${seed.length}-${size}`;
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" role="img"
      aria-label={label || `Procedural planet world for ${seed}`} className="shrink-0">
      <defs>
        <radialGradient id={gid} cx="35%" cy="32%" r="80%">
          <stop offset="0%" stopColor={`hsl(${hue2} 95% 78%)`} />
          <stop offset="45%" stopColor={`hsl(${hue} 85% 52%)`} />
          <stop offset="100%" stopColor={`hsl(${hue} 90% 18%)`} />
        </radialGradient>
      </defs>
      {Array.from({ length: 14 }).map((_, i) => {
        const a = seedHue(seed + i);
        return <circle key={i} cx={(a * 37) % 200} cy={(a * 53) % 200} r={i % 4 === 0 ? 1.8 : 1}
          fill="#fff" opacity={0.35 + (a % 50) / 100} />;
      })}
      <ellipse cx="100" cy="104" rx="88" ry="24" fill="none"
        stroke={`hsl(${hue2} 90% 70% / .55)`} strokeWidth="5"
        transform={`rotate(${ringTilt} 100 104)`} />
      <circle cx="100" cy="100" r="52" fill={`url(#${gid})`} />
      <ellipse cx="82" cy="84" rx="26" ry="12" fill="#fff" opacity="0.20" />
      <path d="M52 116 Q100 134 148 112" stroke={`hsl(${hue2} 95% 80% / .5)`} strokeWidth="6" fill="none" strokeLinecap="round" />
      {Array.from({ length: moons }).map((_, i) => {
        const ang = (seedHue(seed + "m" + i) % 360) * (Math.PI / 180);
        return <circle key={i} cx={100 + Math.cos(ang) * 78} cy={100 + Math.sin(ang) * 34}
          r={5 - i} fill={`hsl(${(hue + 140 + i * 40) % 360} 85% 72%)`} />;
      })}
    </svg>
  );
}

export interface StudioWorld {
  name: string; descriptor: string; href: string; icon: string;
  guide: string; portals: { label: string; href: string }[];
}
export const STUDIO_WORLDS: StudioWorld[] = [
  { name: "Nebula Songforge", descriptor: "Music studio world", href: "/music", icon: "🎵",
    guide: "Gody hums here — lyrics, style, two takes, remix, then portal your song into a music video.",
    portals: [{ label: "🎬 Starframe Cinema", href: "/videos" }, { label: "🎧 Echo Orbit", href: "/audio" }, { label: "📣 Starbrand Kit", href: "/workbench" }] },
  { name: "Starframe Cinema", descriptor: "Video studio world", href: "/videos", icon: "🎬",
    guide: "Storyboard scenes orbit here — frames, camera moves, captions and a real browser render.",
    portals: [{ label: "🎵 Nebula Songforge", href: "/music" }, { label: "🎙️ Starvoice Studio", href: "/voice" }, { label: "♿ Open Galaxy Access", href: "/workbench" }] },
  { name: "Lunachapter Tales", descriptor: "Audiobook studio world", href: "/audiobooks", icon: "📚",
    guide: "Chapter moons and choice endings — narration highlights every word as it speaks.",
    portals: [{ label: "🖼️ Nebula Canvas", href: "/images" }, { label: "🎬 Trailer portal", href: "/videos" }, { label: "🎵 Theme song", href: "/music" }] },
  { name: "Echo Orbit", descriptor: "Audio suite world", href: "/audio", icon: "🎧",
    guide: "Voice, podcast, sound effects and mastering — sound waves you can shape by hand.",
    portals: [{ label: "🎵 Nebula Songforge", href: "/music" }, { label: "📚 Lunachapter Tales", href: "/audiobooks" }] },
  { name: "Nebula Canvas", descriptor: "Image & design world", href: "/images", icon: "🖼️",
    guide: "Paint with starlight — art, covers, characters and wallpapers for every other world.",
    portals: [{ label: "🎞️ Starcut Editor", href: "/media-editor" }, { label: "🧑‍🎤 Character Forge", href: "/characters" }, { label: "✨ Maker Constellation", href: "/makers" }] },
  { name: "Galaxy Workbench", descriptor: "Write · slides · data · study · campaign · code", href: "/workbench", icon: "🌌",
    guide: "Inkstar Canvas, Nova Deck, Comet Charts, Memory Orbit, Starbrand Kit and Spellcode — work worlds in one orbit.",
    portals: [{ label: "✨ Galaxy Forge", href: "/create" }, { label: "🧰 Wonder Tools", href: "/real-tools" }, { label: "🔍 Search", href: "/search" }] },
  { name: "My Realm", descriptor: "Your assistant, Avatar & agent team world", href: "/my-realm", icon: "👑",
    guide: "Describe the dream; your team assembles tools across worlds with approvals and credit estimates.",
    portals: [{ label: "🌌 Dreamweave Router", href: "/create" }, { label: "🤖 Familiar Forge", href: "/my-agents" }, { label: "💭 Personal Memory", href: "/my-memory" }] },
  { name: "Maker Constellation", descriptor: "154 quick AI makers world", href: "/makers", icon: "✨",
    guide: "Logos, memes, thumbnails, recipes, resumes — a maker star for almost anything.",
    portals: [{ label: "🌌 Galaxy Workbench", href: "/workbench" }, { label: "🧰 All 23,068 tools", href: "/tools" }] },
  { name: "Wonder Tools", descriptor: "Real in-browser tools world", href: "/real-tools", icon: "🧰",
    guide: "Summarize, subtitles, palettes, JSON, regex — deterministic tools that run right here.",
    portals: [{ label: "🌌 Galaxy Workbench", href: "/workbench" }, { label: "🧰 Tool directory", href: "/tools" }] },
  { name: "Starcut Editor", descriptor: "Media editor world", href: "/media-editor", icon: "🎞️",
    guide: "Trim, filter and snapshot your creations before they travel to the next world.",
    portals: [{ label: "🖼️ Nebula Canvas", href: "/images" }, { label: "🎬 Starframe Cinema", href: "/videos" }] },
  { name: "Spellcode & App Forge", descriptor: "Code, apps & games world", href: "/app-builder", icon: "🛠️",
    guide: "Prototype in Spellcode Playground, build apps and games, publish and keep 90%.",
    portals: [{ label: "💻 Spellcode Playground", href: "/workbench" }, { label: "🎮 Game Maker", href: "/games" }, { label: "💸 Creator 90/10", href: "/creator-commission" }] },
  { name: "Tool Multiverse", descriptor: "All 23,068 tools, each its own world", href: "/tools", icon: "🪐",
    guide: "595 worlds run inside Magic of AI; the rest open launch portals to their free official homes.",
    portals: [{ label: "🗺️ Multiverse Map", href: "/multiverse" }, { label: "🔍 Search", href: "/search" }, { label: "👑 My Realm", href: "/my-realm" }] },
];

/** Step-in world header for studio pages. */
export function WorldShell({ world }: { world: StudioWorld }) {
  return (
    <section className="relative overflow-hidden rounded-3xl border border-violet-400/25 bg-gradient-to-br from-violet-950/80 via-black/60 to-fuchsia-950/50 p-5 sm:p-7"
      aria-label={`You are in ${world.name}, ${world.descriptor}`}>
      <div className="dreamy-aurora pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="pointer-events-none absolute -right-10 -top-10 opacity-80 nebula-drift" aria-hidden="true">
        <PlanetVisual seed={world.name} size={190} label="" />
      </div>
      <div className="pointer-events-none absolute right-24 top-16 hidden sm:block" aria-hidden="true">
        <span className="dreamy-sparkle">✦</span>
      </div>
      <p className="text-xs font-semibold uppercase tracking-[.25em] text-violet-300">
        <Link href="/multiverse" className="underline decoration-violet-400/50 underline-offset-4">🗺️ Multiverse</Link>
        {" "}· You are in {world.name}
      </p>
      <h1 className="page-title mt-2">{world.icon} {world.name}</h1>
      <p className="page-sub max-w-2xl">{world.descriptor} — {world.guide}</p>
      <nav className="mt-4 flex flex-wrap gap-2" aria-label={`Portals from ${world.name} to other worlds`}>
        {world.portals.map((p) => (
          <Link key={p.href + p.label} href={p.href}
            className="dreamy-moon rounded-full bg-white/10 px-3.5 py-1.5 text-sm font-semibold text-white ring-1 ring-white/20 backdrop-blur transition hover:bg-violet-600/60">
            🌙 {p.label}
          </Link>
        ))}
      </nav>
    </section>
  );
}
