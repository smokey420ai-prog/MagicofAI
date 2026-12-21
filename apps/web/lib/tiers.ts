/* ============================================================
   Subscription tiers (Dec 19, 2026: $20 Pro + $50 Studio added,
   $5/$10 kept). Everything runs in the cloud network — no device
   needs to be connected to the app.

   - trial:   free, 7 days, full Creator access
   - starter: $5/mo, partial features
   - creator: $10/mo, Creator features (Studio $50 = everything)
   - pro:     $20/mo, Creator + much higher caps/priority/early access
   - studio:  $50/mo, Pro + studio-scale caps/team/API entitlements
   - owner:   designated owner account only, free forever, everything
   Agent workforce is owner-only — never included on trial or paid tiers.

   Enforcement is driven by GET /subscriptions/entitlements
   (see lib/api.ts). These constants are the documented feature
   split; they are NOT a substitute for the server check.
   ============================================================ */

export type TierId = "trial" | "starter" | "creator" | "pro" | "studio" | "owner" | "free";

export const TRIAL_DAYS = 7;

export interface TierDef {
  id: TierId;
  name: string;
  price: number; // USD / month; 0 = free
  priceLabel: string;
  blurb: string;
  /** Free credits granted every month on this tier (trial: for the 7 days;
      owner: null = unlimited). Mirrors MONTHLY_CREDITS in core/credits.py. */
  monthlyCredits: number | null;
  features: string[];
}

export const TIERS: Record<Exclude<TierId, "trial" | "free">, TierDef> = {
  starter: {
    id: "starter",
    name: "Starter",
    price: 5,
    priceLabel: "$5/mo",
    monthlyCredits: 500,
    blurb: "Partial features — the essentials for everyday creating.",
    features: [
      "500 free credits every month (text makers 1 credit, image makers 5)",
      "Home + AI command center (GOD AI, standard tier, daily task cap)",
      "Character Forge — up to 5 characters",
      "Avatar Maker — basic",
      "World Maker — 1 world",
      "Story Studio",
      "Image Studio — capped generations",
      "Music Studio — capped generations",
      "Voice Studio — basic text-to-speech (no voice cloning), 10/day",
      "Talk-to-talk voice everywhere — speech-to-speech with Gody",
      "Comic Studio",
      "Learning Companions",
      "Project Library — up to 10 projects",
      "Social Network — post, react, follow",
      "Account, Settings & Support",
      "RAG memory search — basic (top 3 results)",
      "Proof pipeline — 3 runs/day",
      "Full-text search — basic (top 5 results)",
      "Recommendations — up to 3",
      "Planning — up to 3 active plans",
      "Analytics — own usage, last 30 days",
      "Creator tools — calculators, converters, reference data",
      "AI backgrounds — preset gallery + custom AI backgrounds (5 generations/day)",
      "AI Wallpaper Maker — 9:16 phone wallpapers + download",
      "All 153 AI Makers — core styles, capped (logo, sticker, profile picture & meme makers; 5 image generations/day)",
      "AI Thumbnail + Book Cover Makers — title baked in, ready to post or publish",
      "AI Ringtone Maker — your phrase in a real AI voice, MP3 download",
      "AI Caption + Hashtag Generator & Story Idea Generator (10 generations/day)",
      "AI Name Generator & Prompt Enhancer — names with meanings, stronger prompts",
      "AI Coloring Page, Flyer & Business Card Makers — printable pages, invites, cards",
      "AI Poem + Song Lyrics Maker & AI Recipe Maker (10 generations/day)",
      "AI Greeting Card, Tattoo, Interior & Pet Portrait Makers — cards, flash designs, rooms, pets",
      "AI Workout Plan Maker & AI Resume Helper (10 generations/day)",
      "AI Phone Launcher Theme Maker — exportable home-screen theme pack",
    ],
  },
  creator: {
    id: "creator",
    name: "Creator",
    price: 10,
    priceLabel: "$10/mo",
    monthlyCredits: 1500,
    blurb: "Creator studios, uncapped (fair use), priority queue. Studio ($50) is the everything tier at the highest caps.",
    features: [
      "1,500 free credits every month (text makers 1 credit, image makers 5)",
      "All Starter features, uncapped (fair use)",
      "Full Avatar Universe — 21 characters, advanced customization, rigging & animation",
      "Commercial-use license for your generated assets (Creator, Pro & Studio)",
      "RAG memory search — full (up to 10 results)",
      "Proof pipeline — uncapped (fair use)",
      "Voice cloning + full TTS",
      "Priority generation queue",
      "Full-text search — full (up to 20 results)",
      "Recommendations — full (up to 10)",
      "Planning — unlimited plans, all templates",
      "Analytics — full, 90 days + earnings projections",
      "AI 3D Companions — interactive 3D companions with memory, chat & voice",
      "AI 2D Characters & Companions — realistic, cartoon & anime companions with chat & talk-to-talk voice",
      "Crypto Investment & Trading Agents — live prices, agent signals & paper trading only (no real money)",
      "Talk-to-talk voice everywhere — speech-to-speech with Gody & companions",
      "TV Show Maker — seasons, episodes, script, storyboard, voiceover & trailer",
      "Movie Maker — acts, scenes, script, storyboard, voiceover & trailer",
      "Cartoon & Anime Maker",
      "Video Studio",
      "Audiobook Studio",
      "CGI & 3D Studio",
      "Game Maker",
      "AI App Builder",
      "Social Media Maker + publishing",
      "Business Services",
      "Trading Intelligence — research + paper trading",
      "CloudMine dashboard",
      "AI Wallpaper Maker — all sizes (9:16, 9:19.5, 16:9), 50 generations/day",
      "All 153 AI Makers — all styles, 50 image + 100 text generations/day",
      "AI Thumbnail, Book Cover & Ringtone Makers — all styles, higher caps",
      "AI Coloring Page, Flyer & Business Card Makers — all styles, higher caps",
      "AI Poem + Song Lyrics & Recipe Makers — every form and diet, higher caps",
      "AI Greeting Card, Tattoo, Interior & Pet Portrait Makers — all styles, higher caps",
      "AI Workout Plan & Resume Makers — advanced plans, creative resumes, higher caps",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro",
    price: 20,
    priceLabel: "$20/mo",
    monthlyCredits: 4000,
    blurb: "Creator plus much higher caps, priority cloud queue and early access.",
    features: [
      "4,000 free credits every month (text makers 1 credit, image makers 5)",
      "All Creator features, with much higher caps",
      "All 153 AI Makers — 150 image + 300 text generations/day",
      "AI 2D & 3D Companions + Crypto Investment & Trading Agents (paper trading only) — higher caps",
      "Priority cloud queue ahead of Creator",
      "Early access to new makers + all future makers day one",
      "Commercial-use license for your generated assets (Creator, Pro & Studio)",
      "AI backgrounds/wallpapers — 150 generations/day",
      "Personal memory — 5,000 items",
    ],
  },
  studio: {
    id: "studio",
    name: "Studio",
    price: 50,
    priceLabel: "$50/mo",
    monthlyCredits: 10000,
    blurb: "Everything included — the whole app & website, highest caps, team workspace and API access.",
    features: [
      "10,000 free credits every month (text makers 1 credit, image makers 5)",
      "Everything included — every maker, studio, companion & feature in Magic of AI, highest caps",
      "AI 3D Companions — interactive 3D companions with memory, chat & voice",
      "AI 2D Characters & Companions — realistic, cartoon & anime companions with chat & talk-to-talk voice",
      "Crypto Investment & Trading Agents — live prices, agent signals & paper trading only (no real money), highest caps",
      "Talk-to-talk voice everywhere — speech-to-speech with Gody & companions",
      "TV Show Maker — seasons, episodes, script, storyboard, voiceover & trailer",
      "Movie Maker — acts, scenes, script, storyboard, voiceover & trailer — highest caps",
      "All 153 AI Makers — 500 image + 1,000 text generations/day",
      "Commercial-use license for your generated assets (Creator, Pro & Studio)",
      "Highest priority cloud queue",
      "Team workspace + bulk generation",
      "API access for your own apps",
      "AI backgrounds/wallpapers — 500 generations/day",
      "Personal memory — 20,000 items",
    ],
  },
  owner: {
    id: "owner",
    name: "Owner",
    price: 0,
    priceLabel: "Free forever",
    monthlyCredits: null,
    blurb: "Platform owner account — everything unlocked, no payment method required.",
    features: [
      "Everything in Studio, free forever",
      "Agent workforce — owner-only, never on a trial or paid plan",
      "Owner Control Center (§47 modules)",
      "No payment method required",
    ],
  },
};

export const TRIAL: TierDef = {
  id: "trial",
  name: "Free trial",
  price: 0,
  priceLabel: "$0 · 7 days",
  monthlyCredits: 10000,
  blurb: "7 days of full Creator access. When the trial ends, pick Starter ($5/mo), Creator ($10/mo), Pro ($20/mo) or Studio ($50/mo).",
  features: [
    "10,000 free credits for the trial (same as Studio)",
    "Full Creator access for 7 days — including all 153 AI Makers, AI 2D Companions and Crypto Agents (paper trading only) at Creator caps",
    "No credit card required",
    "Pick $5, $10, $20 or $50 when the trial ends",
  ],
};

/** Feature keys that require the Creator ($10) tier. Starter users see an upgrade prompt. */
export const CREATOR_ONLY_FEATURES = [
  "tv-movie-studio",
  "ai-3d-companions",
  "ai-2d-companions",
  "crypto-agents",
  "tv-show-maker",
  "movie-maker",
  "cartoon-anime-maker",
  "video-studio",
  "audiobook-studio",
  "cgi-3d-studio",
  "game-maker",
  "ai-app-builder",
  "social-media-maker",
  "business-services",
  "trading-intelligence",
  "cloudmine",
  "mining-center",
  "mining-pool",
  "rig-builder",
  "avatar-rigging",
  "avatar-effects-full",
  "voice-cloning",
  "priority-queue",
  "rag-full",
  "proof-pipeline-full",
  "search-full",
  "recommendations-full",
  "planning-full",
  "analytics-full",
] as const;

/** Owner-only features (never on a paid plan). */
export const OWNER_ONLY_FEATURES = ["rules-engine", "analytics-platform", "agent-workforce", "agent-runs-unlimited"] as const;

/** Per-tier daily caps for the intelligence features. Agent workforce is
 * owner-only, so agentRunsPerDay is 0 on trial and every paid tier.
 * Trial caps equal Creator caps (full Creator access for 7 days). */
export const INTELLIGENCE_LIMITS = {
  starter: { ragTopK: 3, agentRunsPerDay: 0, pipelineRunsPerDay: 3, voiceTtsPerDay: 10, searchTopK: 5, recommendationsLimit: 3, plansLimit: 3 },
  creator: { ragTopK: 10, agentRunsPerDay: 0, pipelineRunsPerDay: 50, voiceTtsPerDay: 200, searchTopK: 20, recommendationsLimit: 10, plansLimit: null },
  pro: { ragTopK: 20, agentRunsPerDay: 0, pipelineRunsPerDay: 100, voiceTtsPerDay: 500, searchTopK: 50, recommendationsLimit: 20, plansLimit: null },
  studio: { ragTopK: 50, agentRunsPerDay: 0, pipelineRunsPerDay: 300, voiceTtsPerDay: 1500, searchTopK: 100, recommendationsLimit: 50, plansLimit: null },
  trial: { ragTopK: 10, agentRunsPerDay: 0, pipelineRunsPerDay: 50, voiceTtsPerDay: 200, searchTopK: 20, recommendationsLimit: 10, plansLimit: null },
  owner: { ragTopK: null, agentRunsPerDay: null, pipelineRunsPerDay: null, voiceTtsPerDay: null, searchTopK: null, recommendationsLimit: null, plansLimit: null },
} as const;

export type FeatureKey = (typeof CREATOR_ONLY_FEATURES)[number] | string;

/** Tier rank for comparison: trial counts as full Creator access while active. */
export function tierRank(tier: TierId): number {
  switch (tier) {
    case "owner":
      return 5;
    case "studio":
      return 4;
    case "pro":
      return 3;
    case "creator":
    case "trial":
      return 2;
    case "starter":
      return 1;
    default:
      return 0;
  }
}

/** Does this tier unlock a feature? Creator-only features need rank ≥ 2; owner-only
 * features (incl. agent workforce) need the owner rank (5) — no paid tier unlocks them.
 * Standing owner rule (Dec 7, 2026): the owner gets everything free forever — present AND
 * future. Owner rank short-circuits to true for ANY feature key, including flags added later,
 * so a newly added feature is automatically included for the owner and never paywalled. */
export function tierCanAccess(tier: TierId, feature: FeatureKey): boolean {
  if (tierRank(tier) >= 5) return true;
  if ((OWNER_ONLY_FEATURES as readonly string[]).includes(feature)) {
    return false;
  }
  if ((CREATOR_ONLY_FEATURES as readonly string[]).includes(feature)) {
    return tierRank(tier) >= 2;
  }
  return true;
}

/** Human label for a tier id (handles legacy values from old mock data). */
export function tierLabel(tier: string | null | undefined): string {
  switch (tier) {
    case "starter":
      return "Starter — $5/mo";
    case "creator":
      return "Creator — $10/mo";
    case "pro":
      return "Pro — $20/mo";
    case "studio":
      return "Studio — $50/mo";
    case "owner":
      return "Owner — free forever";
    case "trial":
      return "Free trial — 7 days";
    default:
      return tier ?? "No plan";
  }
}

/** Feature-gating matrix (Dec 19, 2026): Studio $50 gets everything,
 * highest caps; trial = full Creator; owner unlimited. */
export const FEATURE_GATING_MATRIX = {
  "ai-3d-companions": ["trial", "creator", "pro", "studio", "owner"],
  "ai-2d-companions": ["trial", "creator", "pro", "studio", "owner"],
  "crypto-agents": ["trial", "creator", "pro", "studio", "owner"],
  "agent-workforce": ["owner"],
  "talk-to-talk": ["starter", "trial", "creator", "pro", "studio", "owner"],
  "tv-show-maker": ["trial", "creator", "pro", "studio", "owner"],
  "movie-maker": ["trial", "creator", "pro", "studio", "owner"],
} as const;
