"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import ShareButton from "@/components/ShareButton";

interface NavItem {
  href: string;
  label: string;
  icon: string;
  creatorOnly?: boolean;
  /** Owner-only (Dec 7, 2026): agents are invisible to non-owners — the
   * item is not rendered at all for them, not just labelled. */
  ownerOnly?: boolean;
}

interface NavSection {
  heading: string;
  items: NavItem[];
}

/** Full §54 customer navigation. Creator-only items are marked —
 *  TierGate enforces them on the page itself; the nav just labels. */
const USER_SECTIONS: NavSection[] = [
  {
    heading: "Creator",
    items: [
      { href: "/home", label: "Home", icon: "🏠" },
      { href: "/create", label: "Galaxy Forge", icon: "✨" },
      { href: "/starphone", label: "Starphone — Avatar Phone, Friends, Map & Flight", icon: "📱" },
      { href: "/multiverse", label: "Multiverse Map", icon: "🗺️" },
      { href: "/planets", label: "Planet Registry (1,000,153+)", icon: "🪐" },
      { href: "/network", label: "Multiverse Network", icon: "🕸️" },
      { href: "/search-planet", label: "Oracle Lantern Search Planet", icon: "🏮" },
      { href: "/command-center", label: "Command Center", icon: "🧠" },
      { href: "/assistant", label: "Assistant (your avatar)", icon: "✨" },
      { href: "/agents", label: "AI Agents", icon: "🤖", creatorOnly: true, ownerOnly: true },
      { href: "/projects", label: "Project Library", icon: "📁" },
      { href: "/universe", label: "Universe Library", icon: "🌌" },
      { href: "/analytics", label: "Analytics", icon: "📈" },
      { href: "/planning", label: "Planning", icon: "🗓️" },
      { href: "/tools", label: "Creator Tools", icon: "🧰" },
      { href: "/blueprint", label: "Blueprint", icon: "🌌", ownerOnly: true },
      { href: "/mcp", label: "MCP / AI Servers", icon: "🔌" },
      { href: "/ai-network", label: "AI Network", icon: "🕸️" },
      { href: "/my-agents", label: "Familiar Forge", icon: "🤖" },
      { href: "/assistant-maker", label: "Companion Forge", icon: "🧑‍🤝‍🧑" },
      { href: "/my-realm", label: "My Realm", icon: "🌌" },
      { href: "/my-memory", label: "Personal Memory", icon: "💭" },
      { href: "/search", label: "Search", icon: "🔎" },
      { href: "/rag", label: "Memory Search (RAG)", icon: "🧠" },
      { href: "/pipeline", label: "Creation Pipeline", icon: "🛤️" },
      { href: "/rewards", label: "Rewards", icon: "🎁" },
    ],
  },
  {
    heading: "Characters & worlds",
    items: [
      { href: "/companions-3d", label: "AI 3D Companions", icon: "🧙", creatorOnly: true },
      { href: "/companions-2d", label: "AI 2D Characters & Companions", icon: "🎨", creatorOnly: true },
      { href: "/crypto-agents", label: "Crypto Agents", icon: "🪙", creatorOnly: true },
      { href: "/haven", label: "Heartlight Haven", icon: "💖" },
      { href: "/companions", label: "Companion Maker", icon: "🤝" },
      { href: "/characters", label: "Character Forge", icon: "🧑‍🎤" },
      { href: "/avatar", label: "Avatar Maker", icon: "🧑‍🚀" },
      { href: "/worlds", label: "World Maker", icon: "🌍" },
    ],
  },
  {
    heading: "Studios",
    items: [
      { href: "/studios", label: "Studio Constellation (24)", icon: "🎨" },
      { href: "/makers", label: "Maker Constellation (154)", icon: "✨" },
      { href: "/wallpapers", label: "Wallpaper Maker", icon: "🌌" },
      { href: "/phone", label: "Phone Studio", icon: "📱" },
      { href: "/stories", label: "Story Studio", icon: "📝" },
      { href: "/tv", label: "TV Show Maker", icon: "📺", creatorOnly: true },
      { href: "/tv/action-clips", label: "Action Clips", icon: "🥋", creatorOnly: true },
      { href: "/movies", label: "Movie Maker", icon: "🎬", creatorOnly: true },
      { href: "/cartoons", label: "Cartoon & Anime", icon: "🎭", creatorOnly: true },
      { href: "/images", label: "Nebula Canvas", icon: "🖼️" },
      { href: "/media-editor", label: "Starcut Editor", icon: "🎞️" },
      { href: "/real-tools", label: "Wonder Tools", icon: "🧰" },
      { href: "/workbench", label: "Galaxy Workbench", icon: "🌌" },
      { href: "/orbit-life", label: "Orbit Life", icon: "🛰️" },
      { href: "/mirrorforge", label: "Mirrorforge Apps", icon: "🪞" },
      { href: "/starquest", label: "Starquest Nexus", icon: "🌌" },
      { href: "/starlight-hub", label: "Starlight Hub", icon: "✨" },
      { href: "/movie-planets", label: "Movie-Scene Planets", icon: "🎬" },
      { href: "/scene-worlds", label: "500K Scene Worlds", icon: "🌌" },
      { href: "/tv-worlds", label: "TV Worlds + Mixed Universe", icon: "📺" },
      { href: "/ship-ai", label: "Ship AI Crew + Hologram", icon: "🛸" },
      { href: "/my-galaxy", label: "My Home Galaxy (15 Planets)", icon: "🏡" },
      { href: "/starwire", label: "Starwire Prime News Planet", icon: "📡" },
      { href: "/magic-theater-planet", label: "Magic Theater Planet", icon: "🎬" },
      { href: "/manual", label: "Summon Manual — say “Magic of AI summon”", icon: "📖" },
      { href: "/avatar-creator", label: "Avatar Creator", icon: "🧑‍🚀" },
      { href: "/magic-royale", label: "Magic Royale AI", icon: "👑" },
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
      { href: "/videos", label: "Starframe Cinema", icon: "🎬", creatorOnly: true },
      { href: "/music", label: "Nebula Songforge", icon: "🎵" },
      { href: "/voice", label: "Starvoice Studio", icon: "🎙️" },
      { href: "/audio", label: "Echo Orbit", icon: "🎧" },
      { href: "/audiobooks", label: "Lunachapter Tales", icon: "📚", creatorOnly: true },
      { href: "/comics", label: "Comic Studio", icon: "💥" },
      { href: "/cgi", label: "CGI & 3D Studio", icon: "🧊", creatorOnly: true },
      { href: "/games", label: "Game Maker", icon: "🎮", creatorOnly: true },
      { href: "/learning", label: "Learning Companions", icon: "🎓" },
      { href: "/learning-sets", label: "Flashcards & Quizzes", icon: "🃏" },
      { href: "/app-builder", label: "AI App Builder", icon: "🛠️", creatorOnly: true },
      { href: "/creator-commission", label: "Creator 90/10", icon: "💸", creatorOnly: true },
    ],
  },
  {
    heading: "Connect",
    items: [
      { href: "/social", label: "Social Network", icon: "🌐" },
      { href: "/discover", label: "Discover", icon: "🧭" },
      { href: "/messages", label: "Messages", icon: "💬" },
      { href: "/social-maker", label: "Social Media Maker", icon: "📣", creatorOnly: true },
    ],
  },
  {
    heading: "Business & mining",
    items: [
      { href: "/business", label: "Business Services", icon: "💼", creatorOnly: true },
      { href: "/trading", label: "Trading Intelligence", icon: "📈", creatorOnly: true },
      { href: "/cloudmine", label: "CloudMine", icon: "⛏️", creatorOnly: true },
      { href: "/mining", label: "Mining Center", icon: "⛏️", creatorOnly: true },
      { href: "/marketplace", label: "Digital Marketplace", icon: "🛍️" },
      { href: "/pool", label: "Mining Pool", icon: "🏊", creatorOnly: true },
      { href: "/rig-builder", label: "Rig Builder", icon: "🔧", creatorOnly: true },
      { href: "/wallet", label: "Wallet", icon: "👛" },
    ],
  },
  {
    heading: "Account",
    items: [
      { href: "/subscription", label: "Subscription", icon: "💳" },
      { href: "/billing", label: "Billing", icon: "🧾" },
      { href: "/credits", label: "Buy Credits", icon: "🪙" },
      { href: "/profile", label: "Profile", icon: "👤" },
      { href: "/notifications", label: "Notifications", icon: "🔔" },
      { href: "/settings", label: "Account Settings", icon: "⚙️" },
      { href: "/support", label: "Support", icon: "🛟" },
    ],
  },
];

const USER_NAV_FLAT: NavItem[] = USER_SECTIONS.flatMap((s) => s.items);

const OWNER_NAV: NavItem[] = [
  { href: "/owner", label: "Overview", icon: "📊" },
  { href: "/owner/control-panel", label: "👑 Owner Control Panel", icon: "🎛️" },
  { href: "/owner/assistant", label: "Sovereign — Owner Assistant", icon: "🗣️" },
  { href: "/owner/command-center", label: "AI Command Center", icon: "🧠" },
  { href: "/owner/brain-core", label: "Brain Core", icon: "🧙" },
  { href: "/owner/ai-network", label: "AI Network", icon: "🕸️" },
  { href: "/owner/builder-team", label: "Builder Team", icon: "🛠️" },
  { href: "/owner/workforce", label: "Agent Workforce", icon: "🤖" },
  { href: "/owner/keyforge", label: "KeyForge", icon: "🔑" },
  { href: "/owner/provider-keys", label: "Provider Keys (16)", icon: "🗝️" },
  { href: "/owner/free-ai", label: "Free AI", icon: "🆓" },
  { href: "/owner/cerebras", label: "Cerebras", icon: "⚡" },
  { href: "/owner/kimi", label: "Kimi", icon: "🌙" },
  { href: "/owner/qwen", label: "Qwen", icon: "🐉" },
  { href: "/owner/mcp", label: "MCP Servers", icon: "🔌" },
  { href: "/owner/n8n", label: "n8n", icon: "🧠" },
  { href: "/owner/sap", label: "SAP", icon: "🏢" },
  { href: "/owner/storage", label: "Storage Manager", icon: "💾" },
  { href: "/owner/revenue", label: "Revenue", icon: "💰" },
  { href: "/owner/earnings", label: "Owner Earnings", icon: "🏆" },
  { href: "/owner/withdrawals", label: "Withdrawals", icon: "🏦" },
  { href: "/owner/finance", label: "Finance", icon: "💹" },
  { href: "/owner/analytics", label: "Analytics", icon: "📈" },
  { href: "/owner/users", label: "Users", icon: "👥" },
  { href: "/owner/subscriptions", label: "Subscriptions", icon: "💳" },
  { href: "/owner/payments", label: "Payments", icon: "🧾" },
  { href: "/owner/marketing", label: "Marketing", icon: "📣" },
  { href: "/owner/marketing/promoting", label: "Promo Assistant + Team", icon: "📣" },
  { href: "/owner/moderation", label: "Moderation", icon: "🛡️" },
  { href: "/owner/agents", label: "Agent Ops", icon: "🤖" },
  { href: "/owner/approvals", label: "Approval Buttons", icon: "✅" },
  { href: "/owner/upgrades", label: "Research & Upgrades", icon: "🔬" },
  { href: "/owner/studio3d", label: "3D Studio", icon: "🧊" },
  { href: "/owner/flags", label: "Feature Flags", icon: "🚩" },
  { href: "/owner/rules", label: "Automation Rules", icon: "📜" },
  { href: "/owner/settings", label: "Settings", icon: "⚙️" },
];

export default function Sidebar({
  section,
  isOwner = false,
}: {
  section: "user" | "owner";
  /** Owner role (from the server session). Owner-only items (agents) are
   * hidden entirely when false — non-owners never see them. */
  isOwner?: boolean;
}) {
  const pathname = usePathname();

  const isActive = (href: string) =>
    href === "/owner" || href === "/home"
      ? pathname === href
      : pathname === href || pathname.startsWith(href + "/");

  if (section === "owner") {
    return (
      <aside className="hidden w-60 shrink-0 lg:block">
        <nav className="glass sticky top-20 max-h-[calc(100vh-7rem)] space-y-1 overflow-y-auto p-3">
          <p className="px-3.5 pb-2 pt-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Control Center
          </p>
          {OWNER_NAV.map((item) => (
            <Link key={item.href} href={item.href} className={`navlink ${isActive(item.href) ? "navlink-active" : ""}`}>
              <span className="text-lg">{item.icon}</span>
              {item.label}
            </Link>
          ))}
          <div className="mt-2 border-t divider px-2 pt-3">
            <ShareButton menuAlign="left" />
          </div>
          <Link href="/home" className="navlink mt-2 border-t divider pt-3">
            <span className="text-lg">🔭</span>
            View as user
          </Link>
        </nav>
      </aside>
    );
  }

  return (
    <aside className="hidden w-60 shrink-0 lg:block">
      <nav className="glass sticky top-20 max-h-[calc(100vh-7rem)] space-y-1 overflow-y-auto p-3">
        {USER_SECTIONS.map((sec) => (
          <div key={sec.heading}>
            <p className="px-3.5 pb-2 pt-3 text-xs font-semibold uppercase tracking-wider text-slate-500 first:pt-1">
              {sec.heading}
            </p>
            {sec.items
              .filter((item) => !item.ownerOnly || isOwner)
              .map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`navlink ${isActive(item.href) ? "navlink-active" : ""}`}
              >
                <span className="text-lg">{item.icon}</span>
                <span className="flex-1">{item.label}</span>
                {item.creatorOnly && (
                  <span className="rounded bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                    Creator+
                  </span>
                )}
              </Link>
            ))}
          </div>
        ))}
        <div className="mt-2 border-t divider px-2 pt-3">
          <ShareButton menuAlign="left" />
        </div>
      </nav>
    </aside>
  );
}

/** Compact bottom nav for mobile. */
export function MobileNav({ section }: { section: "user" | "owner" }) {
  const pathname = usePathname();
  const items =
    section === "owner"
      ? OWNER_NAV.slice(0, 5)
      : [
          { href: "/home", label: "Home", icon: "🏠" },
          { href: "/create", label: "Create", icon: "✨" },
          { href: "/projects", label: "Projects", icon: "📁" },
          { href: "/social", label: "Social", icon: "🌐" },
          { href: "/subscription", label: "Plan", icon: "💳" },
        ];
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[var(--acol-bg)]/90 backdrop-blur-xl lg:hidden">
      <div className="grid grid-cols-5">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium ${
              pathname === item.href ? "text-fuchsia-300" : "text-slate-400"
            }`}
          >
            <span className="text-xl">{item.icon}</span>
            {item.label.split(" ")[0]}
          </Link>
        ))}
      </div>
    </nav>
  );
}
