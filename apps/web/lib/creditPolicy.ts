/* Credits-everywhere policy (Dec 23, 2026, James direction):
 * "make sure everything's cost credits and there are credits pack
 * stores on every world so users can buy credits on every world".
 *
 * Every user action/feature in Magic of AI Multiverse costs credits
 * (base cost below, tier-discounted, minimum 1, shown before the
 * action, charged only on real success/handoff, ledger-backed).
 * The owner (James) is always 0 / unlimited — the only
 * everything-free account. Locked accounts cannot spend or buy.
 *
 * This registry mirrors apps/api/core/credits.py CREDIT_COSTS —
 * the server is the enforcement truth; this copy drives honest
 * cost labels + the insufficient-credit UX. Keep both in sync
 * (tests/test_dec23_credits_everywhere_v23.py asserts parity for
 * the actions listed here). */

export interface CreditAction {
  action: string;
  label: string;
  baseCost: number;
  surface: string;
}

export const CREDIT_ACTION_REGISTRY: CreditAction[] = [
  { action: "planet_enter", label: "Enter / explore a new planet", baseCost: 1, surface: "Every planet/world" },
  { action: "ship_travel", label: "Travel between worlds", baseCost: 1, surface: "Spaceship / network" },
  { action: "surprise_jump", label: "Surprise Jump", baseCost: 1, surface: "Planet browser" },
  { action: "tool_open_inside", label: "Open a tool inside its planet", baseCost: 1, surface: "Directory planets" },
  { action: "tool_launch", label: "Launch handoff to official site", baseCost: 1, surface: "Directory planets" },
  { action: "tool_download", label: "Official download handoff", baseCost: 1, surface: "Directory planets" },
  { action: "search", label: "Internet / memory search with sources", baseCost: 1, surface: "Oracle Lantern / search / memory" },
  { action: "chat", label: "AI chat message", baseCost: 1, surface: "Your avatar assistant / companions" },
  { action: "character_brain_chat", label: "Talk to a citizen/character brain", baseCost: 1, surface: "Every planet cast + citizens" },
  { action: "quest_play", label: "Accept / play a quest or citizen mini-quest", baseCost: 1, surface: "Every planet" },
  { action: "minigame_play", label: "Play a mini-game", baseCost: 1, surface: "Every planet" },
  { action: "boss_fight", label: "Boss fight / duel", baseCost: 2, surface: "Flagships + planets" },
  { action: "party_host", label: "Host a party/event (incl. Theater watch party — one party price everywhere)", baseCost: 2, surface: "Planets, flagships, Theater" },
  { action: "royale_drop", label: "Magic Royale human lobby drop (queue/lobby/leave-before-drop free; charged once at synchronized drop)", baseCost: 1, surface: "Magic Royale human lobby (charged at drop)" },
  { action: "voice", label: "Voice generation / speech", baseCost: 2, surface: "Voice studio / talk" },
  { action: "companion_chat", label: "Companion chat", baseCost: 2, surface: "Companions / Haven" },
  { action: "assistant_chat", label: "Personal assistant chat", baseCost: 2, surface: "Hologram assistant" },
  { action: "workflow_plan", label: "Workflow / plan creation", baseCost: 2, surface: "Pathweaver / planning" },
  { action: "learning", label: "Lesson / learning document creation", baseCost: 2, surface: "Learning studio" },
  { action: "gateway_job", label: "AI gateway job", baseCost: 2, surface: "Brain-routed generation" },
  { action: "maker_text", label: "Text maker generation", baseCost: 1, surface: "Maker Constellation" },
  { action: "real_tool", label: "Wonder Tool run", baseCost: 1, surface: "Real tools" },
  { action: "creator_tool", label: "Creator calculator/tool run", baseCost: 1, surface: "Creator tools" },
  { action: "memory_ingest", label: "Add to personal memory / knowledge", baseCost: 1, surface: "Memory / RAG" },
  { action: "publish_creation", label: "Publish a creation / post / report", baseCost: 1, surface: "Starwire / feed / marketplace" },
  { action: "marketplace_list", label: "List a one-of-one item for sale", baseCost: 1, surface: "Marketplace" },
  { action: "proposal_submit", label: "Propose a planet/feature/skill to James", baseCost: 1, surface: "Creation proposals" },
  { action: "maker_image", label: "Image generation", baseCost: 5, surface: "Nebula Canvas / makers" },
  { action: "wallpaper", label: "Wallpaper generation", baseCost: 5, surface: "Wallpaper maker" },
  { action: "character", label: "Character generation", baseCost: 5, surface: "Character Forge" },
  { action: "character_create", label: "Create a character", baseCost: 5, surface: "Home galaxy / forge" },
  { action: "villain_create", label: "Create a villain/rival", baseCost: 5, surface: "Quest builder" },
  { action: "avatar", label: "Avatar generation/customization", baseCost: 5, surface: "Avatar creator" },
  { action: "companion_art", label: "Companion art generation", baseCost: 5, surface: "Companions" },
  { action: "hologram_redesign", label: "Hologram assistant redesign", baseCost: 5, surface: "Ship AI" },
  { action: "planet_customize", label: "Customize a home-galaxy planet", baseCost: 5, surface: "Home galaxy" },
  { action: "research", label: "Deep research run", baseCost: 5, surface: "Research" },
  { action: "agent_run", label: "Personal agent run", baseCost: 5, surface: "Familiar Forge agents" },
  { action: "crypto_agent_run", label: "Crypto agent run (paper only)", baseCost: 5, surface: "Crypto agents" },
  { action: "launch_kit", label: "Launch kit generation", baseCost: 5, surface: "Launch tools" },
  { action: "agent_create", label: "Create a personal AI agent", baseCost: 10, surface: "Familiar Forge" },
  { action: "assistant_create", label: "Create a personal AI assistant", baseCost: 10, surface: "Companion Forge" },
  { action: "robot_agent_create", label: "Create a ship robot agent", baseCost: 10, surface: "Ship AI crew" },
  { action: "music", label: "Music generation", baseCost: 10, surface: "Nebula Songforge" },
  { action: "comic", label: "Comic generation", baseCost: 10, surface: "Comic studio" },
  { action: "world", label: "Create a world", baseCost: 10, surface: "World Maker" },
  { action: "code", label: "Code generation/build", baseCost: 10, surface: "Spellcode Playground" },
  { action: "studio_job", label: "Studio generation job", baseCost: 10, surface: "Studios" },
  { action: "planet_generate_ai", label: "AI-draft a home-galaxy planet", baseCost: 10, surface: "Home galaxy" },
  { action: "quest_create", label: "Create a quest", baseCost: 10, surface: "Quest builder" },
  { action: "minigame_create", label: "Create a mini-game", baseCost: 10, surface: "Quest builder" },
  { action: "ship_build_own", label: "Build your own spaceship", baseCost: 10, surface: "Shipyard" },
  { action: "audiobook", label: "Audiobook generation", baseCost: 20, surface: "Lunachapter Tales" },
  { action: "cgi_3d", label: "CGI / 3D generation", baseCost: 20, surface: "CGI studio" },
  { action: "video", label: "Video generation", baseCost: 25, surface: "Starframe Cinema" },
  { action: "home_planet_create", label: "Create a home-galaxy planet", baseCost: 25, surface: "Home galaxy" },
  { action: "home_planet_contribute", label: "Contribute a planet to a friend's galaxy", baseCost: 25, surface: "Home galaxy" },
  { action: "ship_scout", label: "Buy a Scout-class ship", baseCost: 25, surface: "Fifty Ships fleet" },
  { action: "ship_cruiser", label: "Buy a Cruiser-class ship", baseCost: 50, surface: "Fifty Ships fleet" },
  { action: "ship_royal", label: "Buy a Royal-class ship", baseCost: 100, surface: "Fifty Ships fleet" },
  { action: "ship_legend", label: "Buy a Legend-class ship", baseCost: 175, surface: "Fifty Ships fleet" },
  { action: "ship_mythic", label: "Buy a Mythic-class ship", baseCost: 250, surface: "Fifty Ships fleet" },
  { action: "tv_movie", label: "TV/movie build", baseCost: 50, surface: "TV/movie studios" },
  { action: "game", label: "Game build", baseCost: 50, surface: "Game Maker" },
  { action: "app_build", label: "App/website build", baseCost: 50, surface: "App builder" },
  { action: "story_create", label: "Create a story in a world", baseCost: 2, surface: "World Maker stories" },
  { action: "episode_create", label: "Create an episode", baseCost: 1, surface: "World Maker episodes" },
  { action: "scene_create", label: "Create a scene", baseCost: 1, surface: "World Maker scenes" },
  { action: "story_link", label: "Cast a character / add a location", baseCost: 1, surface: "World Maker cast/locations" },
  { action: "canon_check", label: "Canon contradiction check", baseCost: 1, surface: "World Maker canon check" },
  { action: "watchlist_create", label: "Create a trading watchlist (paper only)", baseCost: 1, surface: "Trading watchlists (paper only)" },
  { action: "paper_order", label: "Place a paper trade (simulated)", baseCost: 1, surface: "Paper trading (simulated)" },
  { action: "nexus_job_create", label: "Create a Nexus job", baseCost: 2, surface: "Nexus jobs" },
  { action: "nexus_job_run", label: "Start / retry a Nexus job", baseCost: 5, surface: "Nexus job start/retry" },
  { action: "planet_teleport", label: "Teleport to an unlocked planet on your map", baseCost: 1, surface: "Starphone personal map" },
  { action: "planet_scan", label: "Spaceship exploration scan of a new planet", baseCost: 1, surface: "Spaceship exploration" },
  { action: "starphone_call", label: "Starphone voice call (charged to caller only when friend accepts, up to 10 minutes)", baseCost: 1, surface: "Starphone" },
  { action: "starphone_group_call", label: "Starphone group/party call (host/caller only on accept, up to 10 minutes)", baseCost: 2, surface: "Starphone party" },
  { action: "invite_boost", label: "Optional boosted Starphone invite", baseCost: 1, surface: "Starphone invites" },
  { action: "hd_4k_export", label: "HD/4K poster/scene/portrait/ship/Theater frame export (measured pixels)", baseCost: 1, surface: "Every planet HD/4K detail" },
  { action: "service_revision", label: "Request a service revision", baseCost: 1, surface: "Service order revision" },
];

/** The ONLY free exceptions — safety, legal, account essentials and
 * previews. Everything else costs credits. Labelled plainly in UI. */
export const CREDIT_FREE_EXCEPTIONS: string[] = [
  "Sign in / register / password reset",
  "Viewing pricing, FAQ and legal pages",
  "Viewing your own balance, account and library",
  "Checkout itself (buying credits/subscription)",
  "Support and contact",
  "Report, block and safety tools",
  "Exporting or deleting your own data",
  "Map, search and planet previews before entering",
  "Ambient citizen life happening around you",
  "Presence, proximity/party/guild chat, emotes, likes and comments (social safety layer)",
  "Favoriting, revisiting explored planets, and your own home-galaxy visits",
  "Basic avatar/companion movement, navigation and accessibility controls",
  "Ambient living faces (blink/breathe/expressions) and citizen life around you",
  "Reading the Manual, rules and story/planet previews",
  "Starphone friend add/accept/decline, basic friend text and voice-note transcript, invite accept/decline, block/report and safety settings",
  "Viewing your personal map, unlocked-planet previews and adaptive HD detail (teleport/flight/scan/call/export actions cost credits shown first)",
  "Game preview and how-to-play tutorial before playing",
  "Free Networks launch click to the official network (their content is free/ad-supported there; watching inside Magic Theater Planet costs credits shown first)",
];

/** Tier credit rate: fraction of base cost (owner 0, minimum 1). */
export const TIER_CREDIT_RATE: Record<string, number> = {
  free: 1.0, locked: 1.0, starter: 1.0, creator: 0.9, pro: 0.75,
  studio: 0.5, universe: 0.25, trial: 0.25, multiverse: 0.15, owner: 0,
};

export function tierCost(baseCost: number, tier: string | null | undefined): number {
  const rate = TIER_CREDIT_RATE[(tier ?? "starter").toLowerCase()] ?? 1.0;
  if (rate === 0) return 0;
  return Math.max(1, Math.ceil(baseCost * rate));
}

export const CREDIT_POLICY_NOTE =
  "Everything you do in Magic of AI Multiverse costs credits — shown " +
  "before each action, charged only on real success, higher tiers pay " +
  "less per action (minimum 1), owner always free. Only safety, " +
  "legal, account essentials and previews are free. Credit packs " +
  "refill credits only; they never raise your planet allowance. " +
  "Prices exclude tax (Stripe calculates tax at checkout). All sales " +
  "are final — no refunds; failed actions are simply not charged.";

/** Insufficient-credit UX: any action surface can call this when the
 * server returns 402; the Credit Pack Store on the current world
 * opens with cost/balance/shortfall, Buy Credits + upgrade + cancel.
 * Nothing is ever charged silently. */
export function openCreditStoreForShortfall(actionLabel: string, cost: number): void {
  try {
    window.dispatchEvent(new CustomEvent("moa:insufficient-credits", {
      detail: { actionLabel, cost },
    }));
  } catch { /* store link in nav remains available */ }
}
