/* ============================================================
   Subscription tiers — canonical two-tier model (Dec 7, 2026
   user override; supersedes the blueprint's single $5 plan and
   the old $19/mo "Creator Pro" + 14-day trial in code).

   - trial:   free, 7 days, full Creator access
   - starter: $5/mo, partial features
   - creator: $10/mo, everything
   - owner:   smokey420ai@gmail.com only, free forever, everything

   Enforcement is driven by GET /subscriptions/entitlements
   (see lib/api.ts). These constants are the documented feature
   split; they are NOT a substitute for the server check.
   ============================================================ */

export type TierId = "trial" | "starter" | "creator" | "owner";

export const TRIAL_DAYS = 7;
export const OWNER_EMAIL = "smokey420ai@gmail.com";

export interface TierDef {
  id: TierId;
  name: string;
  price: number; // USD / month; 0 = free
  priceLabel: string;
  blurb: string;
  features: string[];
}

export const TIERS: Record<Exclude<TierId, "trial">, TierDef> = {
  starter: {
    id: "starter",
    name: "Starter",
    price: 5,
    priceLabel: "$5/mo",
    blurb: "Partial features — the essentials for everyday creating.",
    features: [
      "Home + AI command center (GOD AI, standard tier, daily task cap)",
      "Character Forge — up to 5 characters",
      "Avatar Maker — basic",
      "World Maker — 1 world",
      "Story Studio",
      "Image Studio — capped generations",
      "Music Studio — capped generations",
      "Voice Studio — basic text-to-speech (no voice cloning)",
      "Comic Studio",
      "Learning Companions",
      "Project Library — up to 10 projects",
      "Social Network — post, react, follow",
      "Account, Settings & Support",
      "RAG memory search — basic (top 3 results)",
      "Agent workforce — 5 runs/day",
      "Proof pipeline — 3 runs/day",
      "Voice Studio — basic text-to-speech (no voice cloning), 10/day",
      "Full-text search — basic (top 5 results)",
      "Recommendations — up to 3",
      "Planning — up to 3 active plans",
      "Analytics — own usage, last 30 days",
      "Creator tools — calculators, converters, reference data",
      "AI backgrounds — preset gallery + custom AI backgrounds (5 generations/day)",
      "AI Wallpaper Maker — 9:16 phone wallpapers + download",
      "AI Makers — logo, sticker, profile picture & meme makers (5 image generations/day)",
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
    blurb: "Everything — every studio, uncapped (fair use), priority queue.",
    features: [
      "Everything in Starter, uncapped (fair use)",
      "Full Avatar Universe — 21 characters, advanced customization, rigging & animation",
      "Full agent workforce",
      "RAG memory search — full (up to 10 results)",
      "Proof pipeline — uncapped (fair use)",
      "Voice cloning + full TTS",
      "Priority generation queue",
      "Full-text search — full (up to 20 results)",
      "Recommendations — full (up to 10)",
      "Planning — unlimited plans, all templates",
      "Analytics — full, 90 days + earnings projections",
      "TV & Movie Studio",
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
      "AI Makers — all styles, 50 image + 100 text generations/day",
      "AI Thumbnail, Book Cover & Ringtone Makers — all styles, higher caps",
      "AI Coloring Page, Flyer & Business Card Makers — all styles, higher caps",
      "AI Poem + Song Lyrics & Recipe Makers — every form and diet, higher caps",
      "AI Greeting Card, Tattoo, Interior & Pet Portrait Makers — all styles, higher caps",
      "AI Workout Plan & Resume Makers — advanced plans, creative resumes, higher caps",
    ],
  },
  owner: {
    id: "owner",
    name: "Owner",
    price: 0,
    priceLabel: "Free forever",
    blurb: "Platform owner account — everything unlocked, no payment method required.",
    features: [
      "Everything in Creator, free forever",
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
  blurb: "7 days of full Creator access. When the trial ends, pick Starter ($5/mo) or Creator ($10/mo).",
  features: [
    "Full Creator access for 7 days",
    "No credit card required",
    "Pick $5 or $10 when the trial ends",
  ],
};

/** Feature keys that require the Creator ($10) tier. Starter users see an upgrade prompt. */
export const CREATOR_ONLY_FEATURES = [
  "tv-movie-studio",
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
  "agent-workforce",
  "rag-full",
  "proof-pipeline-full",
  "agent-runs-unlimited",
  "search-full",
  "recommendations-full",
  "planning-full",
  "analytics-full",
] as const;

/** Owner-only features (never on a paid plan). */
export const OWNER_ONLY_FEATURES = ["rules-engine", "analytics-platform"] as const;

/** Per-tier daily caps for the intelligence features (mirrors apps/api/core/plans.py LIMITS). */
export const INTELLIGENCE_LIMITS = {
  starter: { ragTopK: 3, agentRunsPerDay: 5, pipelineRunsPerDay: 3, voiceTtsPerDay: 10, searchTopK: 5, recommendationsLimit: 3, plansLimit: 3 },
  creator: { ragTopK: 10, agentRunsPerDay: 50, pipelineRunsPerDay: 50, voiceTtsPerDay: 200, searchTopK: 20, recommendationsLimit: 10, plansLimit: null },
  trial: { ragTopK: 10, agentRunsPerDay: 10, pipelineRunsPerDay: 5, voiceTtsPerDay: 50, searchTopK: 20, recommendationsLimit: 10, plansLimit: null },
  owner: { ragTopK: null, agentRunsPerDay: null, pipelineRunsPerDay: null, voiceTtsPerDay: null, searchTopK: null, recommendationsLimit: null, plansLimit: null },
} as const;

export type FeatureKey = (typeof CREATOR_ONLY_FEATURES)[number] | string;

/** Tier rank for comparison: trial counts as full Creator access while active. */
export function tierRank(tier: TierId): number {
  switch (tier) {
    case "owner":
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

/** Does this tier unlock a feature? Creator-only features need rank ≥ 2; owner-only need rank 3.
 * Standing owner rule (Dec 7, 2026): the owner gets everything free forever — present AND
 * future. Rank 3 short-circuits to true for ANY feature key, including flags added later,
 * so a newly added feature is automatically included for the owner and never paywalled. */
export function tierCanAccess(tier: TierId, feature: FeatureKey): boolean {
  if (tierRank(tier) >= 3) return true;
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
    case "owner":
      return "Owner — free forever";
    case "trial":
      return "Free trial — 7 days";
    case "pro":
      return "Creator — $10/mo (legacy “Pro” label)";
    default:
      return tier ?? "No plan";
  }
}
