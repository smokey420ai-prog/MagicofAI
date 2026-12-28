"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

/**
 * Persistent bottom navigation (Cinely-style floating bar).
 * Mobile-first, and also visible on desktop as a centered floating pill.
 * Home / Explore / center + (Create hub) / Rewards / My Movies / More.
 *
 * The "More" button opens a bottom sheet with the deep pages — the
 * desktop sidebar already links them, but on small screens the bar
 * only fits six slots, so everything else (including Command Center,
 * which has no other mobile link) lives in the sheet. Every row is a
 * 48px touch target; the sheet closes on backdrop tap, Escape, or
 * navigation. No slide animation, so prefers-reduced-motion needs no
 * special case.
 */

function HomeIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V21h14V9.5" />
      <path d="M9.5 21v-6h5v6" />
    </svg>
  );
}

function CompassIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" />
    </svg>
  );
}

function GiftIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="8" width="18" height="4" rx="1" />
      <path d="M12 8v13" />
      <path d="M5 12v9h14v-9" />
      <path d="M12 8s-1.5-4-4.5-4C5 4 5 8 12 8Zm0 0s1.5-4 4.5-4C19 4 19 8 12 8Z" />
    </svg>
  );
}

function FilmIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4" />
    </svg>
  );
}

function DotsIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="5" cy="12" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="19" cy="12" r="1.8" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

/** Deep pages that do not fit the five primary slots. Command Center is
 *  first: it is the only primary destination with no other mobile link.
 *  Owner-exclusivity (Dec 8, 2026): the Brain Core link is owner-only —
 *  it is filtered out entirely for non-owners (see `isOwner` below),
 *  not just labelled. */
const MORE_SECTIONS: { heading: string; items: { href: string; label: string; icon: string; ownerOnly?: boolean }[] }[] = [
  {
    // Owner Control Center — full parity with the desktop owner sidebar
    // on mobile/app. Every item ownerOnly: invisible to non-owners.
    heading: "Owner Control Center",
    items: [
      { href: "/owner", label: "Overview", icon: "📊", ownerOnly: true },
      { href: "/owner/command-center", label: "AI Command Center", icon: "🧠", ownerOnly: true },
      { href: "/owner/brain-core", label: "Brain Core", icon: "🧙", ownerOnly: true },
      { href: "/owner/ai-network", label: "AI Network", icon: "🕸️", ownerOnly: true },
      { href: "/owner/builder-team", label: "Builder Team", icon: "🛠️", ownerOnly: true },
      { href: "/owner/workforce", label: "Agent Workforce", icon: "🤖", ownerOnly: true },
      { href: "/owner/keyforge", label: "KeyForge", icon: "🔑", ownerOnly: true },
      { href: "/owner/provider-keys", label: "Provider Keys (16)", icon: "🗝️", ownerOnly: true },
      { href: "/owner/free-ai", label: "Free AI", icon: "🆓", ownerOnly: true },
      { href: "/owner/cerebras", label: "Cerebras", icon: "⚡", ownerOnly: true },
      { href: "/owner/kimi", label: "Kimi", icon: "🌙", ownerOnly: true },
      { href: "/owner/qwen", label: "Qwen", icon: "🐉", ownerOnly: true },
      { href: "/owner/mcp", label: "MCP Servers", icon: "🔌", ownerOnly: true },
      { href: "/owner/n8n", label: "n8n", icon: "🧠", ownerOnly: true },
      { href: "/owner/sap", label: "SAP", icon: "🏢", ownerOnly: true },
      { href: "/owner/storage", label: "Storage Manager", icon: "💾", ownerOnly: true },
      { href: "/owner/revenue", label: "Revenue", icon: "💰", ownerOnly: true },
      { href: "/owner/earnings", label: "Owner Earnings", icon: "🏆", ownerOnly: true },
      { href: "/owner/withdrawals", label: "Withdrawals", icon: "🏦", ownerOnly: true },
      { href: "/owner/finance", label: "Finance", icon: "💹", ownerOnly: true },
      { href: "/owner/analytics", label: "Analytics", icon: "📈", ownerOnly: true },
      { href: "/owner/users", label: "Users", icon: "👥", ownerOnly: true },
      { href: "/owner/subscriptions", label: "Subscriptions", icon: "💳", ownerOnly: true },
      { href: "/owner/payments", label: "Payments", icon: "🧾", ownerOnly: true },
      { href: "/owner/marketing", label: "Marketing", icon: "📣", ownerOnly: true },
      { href: "/owner/marketing/promoting", label: "Promo Assistant + Team", icon: "📣", ownerOnly: true },
      { href: "/owner/moderation", label: "Moderation", icon: "🛡️", ownerOnly: true },
      { href: "/owner/agents", label: "Agent Ops", icon: "🤖", ownerOnly: true },
      { href: "/owner/approvals", label: "Approval Buttons", icon: "✅", ownerOnly: true },
      { href: "/owner/upgrades", label: "Research & Upgrades", icon: "🔬", ownerOnly: true },
      { href: "/owner/studio3d", label: "3D Studio", icon: "🧊", ownerOnly: true },
      { href: "/owner/flags", label: "Feature Flags", icon: "🚩", ownerOnly: true },
      { href: "/owner/rules", label: "Automation Rules", icon: "📜", ownerOnly: true },
      { href: "/owner/settings", label: "Settings", icon: "⚙️", ownerOnly: true },
    ],
  },
  {
    heading: "Command Center",
    items: [
      { href: "/command-center", label: "Command Center", icon: "🧠" },
      { href: "/owner/brain-core", label: "Brain Core", icon: "🧙", ownerOnly: true },
      { href: "/owner/ai-network", label: "AI Network Control", icon: "🕸️", ownerOnly: true },
      { href: "/ai-network", label: "AI Network", icon: "🕸️" },
      { href: "/my-agents", label: "Familiar Forge", icon: "🤖" },
      { href: "/assistant-maker", label: "Companion Forge", icon: "🧑‍🤝‍🧑" },
      { href: "/my-memory", label: "Personal Memory", icon: "💭" },
      { href: "/assistant", label: "Assistant (your avatar)", icon: "✨" },
      { href: "/projects", label: "Project Library", icon: "📁" },
      { href: "/analytics", label: "Analytics", icon: "📈" },
      { href: "/planning", label: "Planning", icon: "🗓️" },
      { href: "/tools", label: "Creator Tools", icon: "🧰" },
      { href: "/agents", label: "AI Agents", icon: "🤖", ownerOnly: true },
      { href: "/blueprint", label: "Blueprint", icon: "🌌", ownerOnly: true },
      { href: "/mcp", label: "MCP / AI Servers", icon: "🔌" },
      { href: "/search", label: "Search", icon: "🔎" },
      { href: "/rag", label: "Memory Search (RAG)", icon: "🧠" },
      { href: "/pipeline", label: "Creation Pipeline", icon: "🛤️" },
    ],
  },
  {
    heading: "Create",
    items: [
      { href: "/worlds", label: "World Maker", icon: "🌍" },
      { href: "/stories", label: "Story Studio", icon: "📝" },
      { href: "/characters", label: "Character Forge", icon: "🧑‍🎤" },
      { href: "/companions", label: "Companions", icon: "🤝" },
      { href: "/companions-3d", label: "AI 3D Companions", icon: "🧙" },
      { href: "/companions-2d", label: "AI 2D Characters & Companions", icon: "🎨" },
      { href: "/universe", label: "Universe Library", icon: "🌌" },
      { href: "/crypto-agents", label: "Crypto Agents", icon: "🪙" },
      { href: "/avatar", label: "Avatar Maker", icon: "🧑‍🚀" },
      { href: "/wallpapers", label: "Wallpaper Maker", icon: "🌌" },
      { href: "/makers", label: "AI Makers", icon: "✦" },
      { href: "/studios", label: "All Studios", icon: "🎨" },
      { href: "/tv", label: "TV Show Maker", icon: "📺" },
      { href: "/movies", label: "Movie Maker", icon: "🎬" },
      { href: "/videos", label: "Starframe Cinema", icon: "🎞️" },
      { href: "/tv/action-clips", label: "Action Clips", icon: "🥋" },
      { href: "/cartoons", label: "Cartoon & Anime", icon: "🎭" },
      { href: "/images", label: "Nebula Canvas", icon: "🖼️" },
      { href: "/media-editor", label: "Starcut Editor", icon: "🎞️" },
      { href: "/music", label: "Nebula Songforge", icon: "🎵" },
      { href: "/voice", label: "Starvoice Studio", icon: "🎙️" },
      { href: "/audio", label: "Echo Orbit", icon: "🎧" },
      { href: "/audiobooks", label: "Lunachapter Tales", icon: "📚" },
      { href: "/comics", label: "Comic Studio", icon: "💥" },
      { href: "/cgi", label: "CGI & 3D Studio", icon: "🧊" },
      { href: "/games", label: "Game Maker", icon: "🎮" },
      { href: "/learning", label: "Learning Companions", icon: "🎓" },
      { href: "/app-builder", label: "AI App Builder", icon: "🛠️" },
      { href: "/learning-sets", label: "Flashcards & Quizzes", icon: "🃏" },
      { href: "/phone", label: "Phone Studio", icon: "📱" },
    ],
  },
  {
    // v24: core Multiverse destinations were sidebar-only; mobile
    // sheet now carries them (owner items stay ownerOnly).
    heading: "Multiverse",
    items: [
      { href: "/starphone", label: "Starphone — Avatar Phone, Friends, Map & Flight", icon: "📱" },
      { href: "/multiverse", label: "Multiverse Map", icon: "🗺️" },
      { href: "/planets", label: "Planet Registry (1,000,153+)", icon: "🪐" },
      { href: "/network", label: "Multiverse Network", icon: "🕸️" },
      { href: "/search-planet", label: "Oracle Lantern Search Planet", icon: "🏮" },
      { href: "/starwire", label: "Starwire Prime News Planet", icon: "📡" },
      { href: "/magic-theater-planet", label: "Magic Theater Planet", icon: "🎬" },
      { href: "/manual", label: "Summon Manual — say “Magic of AI summon”", icon: "📖" },
      { href: "/my-galaxy", label: "My Home Galaxy (15 Planets)", icon: "🏡" },
      { href: "/my-realm", label: "My Realm", icon: "🌌" },
      { href: "/haven", label: "Heartlight Haven", icon: "💖" },
      { href: "/orbit-life", label: "Orbit Life", icon: "🛰️" },
      { href: "/starquest", label: "Starquest Nexus", icon: "🌌" },
      { href: "/starlight-hub", label: "Starlight Hub", icon: "✨" },
      { href: "/movie-planets", label: "Movie-Scene Planets", icon: "🎬" },
      { href: "/scene-worlds", label: "500K Scene Worlds", icon: "🌌" },
      { href: "/tv-worlds", label: "TV Worlds + Mixed Universe", icon: "📺" },
      { href: "/magic-pot-world", label: "Magic Pot World", icon: "🪄" },
      { href: "/team-magic-avenge", label: "Team Magic Avenge", icon: "🦸" },
      { href: "/storybook-crown-kingdom", label: "Storybook Crown Kingdom", icon: "👑" },
      { href: "/moonrise-adventure-isles", label: "Moonrise Adventure Isles", icon: "🌙" },
      { href: "/heartlight-animation-vale", label: "Heartlight Animation Vale", icon: "💖" },
      { href: "/starshield-champions-city", label: "Starshield Champions City", icon: "🌠" },
      { href: "/nightbanner-guardians-metropolis", label: "Nightbanner Guardians Metropolis", icon: "🌃" },
      { href: "/aurelion-empyrean", label: "Aurelion Empyrean (Heaven Planet)", icon: "🪽" },
      { href: "/emberfall-abyss", label: "Emberfall Abyss (Hell Planet)", icon: "🔥" },
      { href: "/valstorm-reach", label: "Valstorm Reach (Northern Gods Planet)", icon: "⚡" },
      { href: "/magic-royale", label: "Magic Royale AI", icon: "👑" },
      { href: "/ship-ai", label: "Ship AI Crew + Hologram", icon: "🛸" },
      { href: "/avatar-creator", label: "Avatar Creator", icon: "🧑‍🚀" },
      { href: "/real-tools", label: "Wonder Tools", icon: "🧰" },
      { href: "/workbench", label: "Galaxy Workbench", icon: "🌌" },
      { href: "/mirrorforge", label: "Mirrorforge Apps", icon: "🪞" },
      { href: "/creator-commission", label: "Creator 90/10", icon: "💸" },
      { href: "/owner/assistant", label: "Sovereign — Owner Assistant", icon: "🗣️", ownerOnly: true },
      { href: "/owner/control-panel", label: "Owner Control Panel", icon: "🎛️", ownerOnly: true },
    ],
  },
  {
    heading: "Connect",
    items: [
      { href: "/social", label: "Social Network", icon: "🌐" },
      { href: "/messages", label: "Messages", icon: "💬" },
      { href: "/discover", label: "Discover", icon: "🧭" },
      { href: "/marketplace", label: "Digital Marketplace", icon: "🛍️" },
      { href: "/notifications", label: "Notifications", icon: "🔔" },
      { href: "/social-maker", label: "Social Media Maker", icon: "📣" },
    ],
  },
  {
    heading: "Business & mining",
    items: [
      { href: "/business", label: "Business Services", icon: "💼" },
      { href: "/trading", label: "Trading Intelligence", icon: "📈" },
      { href: "/cloudmine", label: "CloudMine", icon: "⛏️" },
      { href: "/mining", label: "Mining Center", icon: "⛏️" },
      { href: "/pool", label: "Mining Pool", icon: "🏊" },
      { href: "/rig-builder", label: "Rig Builder", icon: "🔧" },
    ],
  },
  {
    heading: "Account",
    items: [
      { href: "/wallet", label: "Wallet", icon: "👛" },
      { href: "/credits", label: "Buy Credits", icon: "🪙" },
      { href: "/subscription", label: "Subscription", icon: "💳" },
      { href: "/billing", label: "Billing", icon: "🧾" },
      { href: "/profile", label: "Profile", icon: "👤" },
      { href: "/settings", label: "Account Settings", icon: "⚙️" },
      { href: "/support", label: "Support", icon: "🛟" },
    ],
  },
];

const MORE_HREFS = new Set(MORE_SECTIONS.flatMap((s) => s.items.map((i) => i.href)));

/** Owner role (from the server session via the user layout). Owner-only
 *  items (Brain Core) are hidden entirely when false — non-owners never
 *  see them. Server-side enforcement (middleware + proxy + backend 403)
 *  is what actually blocks the route; this just keeps it out of sight. */
export default function BottomNav({ isOwner = false }: { isOwner?: boolean }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");
  const visibleSections = MORE_SECTIONS.map((sec) => ({
    ...sec,
    items: sec.items.filter((item) => !item.ownerOnly || isOwner),
  })).filter((sec) => sec.items.length > 0);
  const moreActive = Array.from(MORE_HREFS).some((href) => isActive(href));

  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [moreOpen]);

  // Close the sheet on navigation (pathname change).
  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  const slot = (active: boolean) =>
    `flex min-h-12 w-12 flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium sm:w-16 sm:text-[11px] ${
      active ? "text-fuchsia-300" : "text-slate-400 hover:text-white"
    }`;

  return (
    <>
      <nav className="bottom-nav-bar" aria-label="Primary">
        <Link href="/home" className={slot(isActive("/home"))}>
          <HomeIcon active={isActive("/home")} />
          Home
        </Link>
        <Link href="/discover" className={slot(isActive("/discover"))}>
          <CompassIcon active={isActive("/discover")} />
          Explore
        </Link>
        <Link href="/create" className="bottom-nav-create" aria-label="Create something">
          <PlusIcon />
        </Link>
        <Link href="/rewards" className={slot(isActive("/rewards"))}>
          <GiftIcon active={isActive("/rewards")} />
          Rewards
        </Link>
        <Link href="/projects" className={slot(isActive("/projects"))}>
          <FilmIcon active={isActive("/projects")} />
          My Movies
        </Link>
        <button
          type="button"
          className={slot(moreActive)}
          aria-expanded={moreOpen}
          aria-controls="bottom-nav-more"
          aria-label="More pages"
          onClick={() => setMoreOpen((o) => !o)}
        >
          <DotsIcon />
          More
        </button>
      </nav>

      {moreOpen && (
        <>
          <button
            type="button"
            aria-label="Close more menu"
            className="fixed inset-0 z-[45] cursor-default bg-black/60"
            onClick={() => setMoreOpen(false)}
          />
          <div
            id="bottom-nav-more"
            role="dialog"
            aria-label="More pages"
            className="fixed inset-x-0 bottom-0 z-50 max-h-[75vh] overflow-y-auto rounded-t-3xl border-t border-white/10 pb-safe shadow-2xl"
            style={{ background: "rgba(7, 7, 15, 0.98)" }}
          >
            <div className="mx-auto max-w-lg px-4 pb-6 pt-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-bold text-white">More pages</p>
                <button
                  type="button"
                  className="btn-ghost btn-sm min-h-[48px]"
                  onClick={() => setMoreOpen(false)}
                >
                  Close ✕
                </button>
              </div>
              {visibleSections.map((sec) => (
                <div key={sec.heading}>
                  <p className="px-3 pb-1 pt-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {sec.heading}
                  </p>
                  {sec.items.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex min-h-[48px] items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium ${
                        isActive(item.href) ? "bg-fuchsia-500/15 text-fuchsia-200" : "text-slate-200 hover:bg-white/5"
                      }`}
                    >
                      <span className="text-lg" aria-hidden="true">{item.icon}</span>
                      {item.label}
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </>
  );
}
