/* ============================================================
   Subscription tiers (Dec 19, 2026: $20 Pro + $50 Studio added,
   $5/$10 kept; Dec 21, 2026: $70 Universe = all features; Multiverse $100 = all features + most credits/lowest costs/highest caps added).
   Everything runs in the cloud network — no device
   needs to be connected to the app.

   - trial:    free, 7 days, EVERYTHING (same as Universe $70)
   - starter:  $5/mo, partial features
   - creator:  $10/mo, Creator features
   - pro:      $20/mo, Creator + much higher caps/priority/early access
   - studio:   $50/mo, Pro + studio-scale caps/team/API entitlements
   - universe: $70/mo, ALL features in the app + website
   - multiverse: $100/mo (Dec 23, 2026), all features + 30,000
               credits, lowest costs (15%), highest caps (1,000 agents)
               (owner-only internals stay owner-only on every tier)
   - owner:    designated owner account only, free forever, everything

   Planet allowance (new planets explored per month; revisits and
   favorites never count again): Starter 10 · Creator 30 · Pro 75 · Studio 150 · Universe 225 ·
   Multiverse ALL 300 planets · trial 225 for the 7 days (= Universe) ·
   owner unlimited. Credit packs add spendable credits ONLY — they
   never raise the planet allowance. Credits roll over (balance kept,
   no expiry), are granted monthly, and pack credits land only after
   verified Stripe payment; a locked-after-trial account cannot buy
   or spend credits until it subscribes. Per-action credit costs are
   tier-discounted (100/90/75/50/25/15% of base, minimum 1) and
   charged only on success. Credit-paid actions inside planets never
   need owner approval; only actions that would cost the platform
   real money queue for owner approval, with a free alternative.
   Agent workforce is owner-only — never included on trial or paid tiers.

   Enforcement is driven by GET /subscriptions/entitlements
   (see lib/api.ts). These constants are the documented feature
   split; they are NOT a substitute for the server check.
   ============================================================ */

export type TierId = "trial" | "starter" | "creator" | "pro" | "studio" | "universe" | "multiverse" | "owner" | "free" | "locked";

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
  /** New planets explorable per month (trial: during the 7 days;
      null = ALL planets / unlimited — Multiverse and owner).
      Revisits and favorites never count again. Credit packs do
      NOT raise this. Mirrors the backend planet-allowance contract
      (GET tools/planet-allowance). */
  planets: number | null;
  /** Share of base per-action credit costs this tier pays
      (100/90/75/50/25/15, minimum 1 credit, success-only;
      trial = Universe 25; owner 0 = everything free). */
  creditCostPct: number;
  features: string[];
  /** Tier ladder split (Dec 21, 2026): more money, more designs/features/skills.
      Mirrors TIER_LADDER in core/plans.py; Universe ($70) = everything. */
  ladder: { designs: string; features: string; skills: string };
}

export const TIERS: Record<Exclude<TierId, "trial" | "free" | "locked">, TierDef> = {
  starter: {
    id: "starter",
    name: "Starter",
    price: 5,
    priceLabel: "$5/mo",
    monthlyCredits: 500,
    planets: 10,
    creditCostPct: 100,
    blurb: "Partial features — the essentials for everyday creating.",
    ladder: { designs: "Core designs — Galaxy themes, basic avatar, core effects, backgrounds (capped)", features: "Essentials — command center, Character Forge (5), core studios (capped), talk-to-talk", skills: "Core skills — 154 makers in core styles (capped), basic RAG/search/planning, Familiar Forge (3) + Companion Forge (3)" },
    features: [
      "🪐 10 new planets (of 300, each with 20 worlds) to explore every month — revisits to planets you've already explored and your favorites never count again",
      "500 free credits every month — everything costs credits (chat/text 1, image 5, music 10, video 25, TV/movie 50); you pay full base credit costs",
      "Home + AI command center (GOD AI, standard tier, daily task cap)",
      "Character Forge — up to 5 characters",
      "Avatar Maker — basic",
      "World Maker — 1 world",
      "Story Studio",
      "Nebula Canvas — capped generations",
      "Nebula Songforge — capped generations",
      "Starvoice Studio — basic text-to-speech (no voice cloning), 10/day",
      "Talk-to-talk voice everywhere — speech-to-speech with your avatar",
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
      "All 154 AI Makers — core styles, capped (logo, sticker, profile picture & meme makers; 5 image generations/day)",
      "AI Thumbnail + Book Cover Makers — title baked in, ready to post or publish",
      "AI Ringtone Maker — your phrase in a real AI voice, MP3 download",
      "AI Caption + Hashtag Generator & Story Idea Generator (10 generations/day)",
      "AI Name Generator & Prompt Enhancer — names with meanings, stronger prompts",
      "AI Coloring Page, Flyer & Business Card Makers — printable pages, invites, cards",
      "AI Poem + Song Lyrics Maker & AI Recipe Maker (10 generations/day)",
      "AI Greeting Card, Tattoo, Interior & Pet Portrait Makers — cards, flash designs, rooms, pets",
      "AI Workout Plan Maker & AI Resume Helper (10 generations/day)",
      "AI Phone Launcher Theme Maker — exportable home-screen theme pack",
      "Familiar Forge — build up to 3 of your own AI agents (10 credits to create, 5 per chat run)",
      "Companion Forge — build up to 3 of your own AI assistants (10 credits to create, 2 per chat)",
    ],
  },
  creator: {
    id: "creator",
    name: "Creator",
    price: 10,
    priceLabel: "$10/mo",
    monthlyCredits: 1500,
    planets: 30,
    creditCostPct: 90,
    blurb: "Creator studios, uncapped (fair use), priority queue. Universe ($70) is the everything tier; Multiverse ($100) adds the highest caps.",
    ladder: { designs: "Creator designs — full 14-effect library, all maker styles, full Avatar Universe", features: "Starter uncapped + companions, TV/Movie/Cartoon/Video/CGI/Game/App Builder, crypto agents (paper)", skills: "Creator skills — voice cloning, priority queue, full RAG/search/analytics, Familiar Forge (20) + Companion Forge (20)" },
    features: [
      "🪐 30 new planets (of 300, each with 20 worlds) to explore every month — revisits and favorites never count again",
      "1,500 free credits every month — everything costs credits (chat/text 1, image 5, music 10, video 25, TV/movie 50); you pay 90% of base credit costs",
      "All Starter features, uncapped (fair use)",
      "Full Avatar Universe — 21 characters, advanced customization, rigging & animation",
      "Commercial-use license for your generated assets (Creator, Pro, Studio, Universe & Multiverse)",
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
      "Talk-to-talk voice everywhere — speech-to-speech with your avatar & companions",
      "TV Show Maker — seasons, episodes, script, storyboard, voiceover & trailer",
      "Movie Maker — acts, scenes, script, storyboard, voiceover & trailer",
      "Cartoon & Anime Maker",
      "Starframe Cinema",
      "Lunachapter Tales",
      "CGI & 3D Studio",
      "Game Maker",
      "AI App Builder",
      "Social Media Maker + publishing",
      "Business Services",
      "Trading Intelligence — research + paper trading",
      "CloudMine dashboard",
      "AI Wallpaper Maker — all sizes (9:16, 9:19.5, 16:9), 50 generations/day",
      "All 154 AI Makers — all styles, 50 image + 100 text generations/day",
      "AI Thumbnail, Book Cover & Ringtone Makers — all styles, higher caps",
      "AI Coloring Page, Flyer & Business Card Makers — all styles, higher caps",
      "AI Poem + Song Lyrics & Recipe Makers — every form and diet, higher caps",
      "AI Greeting Card, Tattoo, Interior & Pet Portrait Makers — all styles, higher caps",
      "AI Workout Plan & Resume Makers — advanced plans, creative resumes, higher caps",
      "Familiar Forge — up to 20 personal AI agents",
      "Companion Forge — up to 20 personal AI assistants",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro",
    price: 20,
    priceLabel: "$20/mo",
    monthlyCredits: 4000,
    planets: 75,
    creditCostPct: 75,
    blurb: "Creator plus much higher caps, priority cloud queue and early access.",
    ladder: { designs: "Pro design pack — Creator designs + early-access designs/styles", features: "Creator with much higher caps + priority ahead of Creator", skills: "Pro skill pack — early/future makers day one, commercial license, Familiar Forge (50) + Companion Forge (50)" },
    features: [
      "🪐 75 new planets (of 300, each with 20 worlds) to explore every month — revisits and favorites never count again",
      "4,000 free credits every month — everything costs credits (chat/text 1, image 5, music 10, video 25, TV/movie 50); you pay 75% of base credit costs",
      "All Creator features, with much higher caps",
      "All 154 AI Makers — 150 image + 300 text generations/day",
      "AI 2D & 3D Companions + Crypto Investment & Trading Agents (paper trading only) — higher caps",
      "Priority cloud queue ahead of Creator",
      "Early access to new makers + all future makers day one",
      "Commercial-use license for your generated assets (Creator, Pro, Studio, Universe & Multiverse)",
      "AI backgrounds/wallpapers — 150 generations/day",
      "Personal memory — 5,000 items",
      "Familiar Forge — up to 50 personal AI agents",
      "Companion Forge — up to 50 personal AI assistants",
    ],
  },
  studio: {
    id: "studio",
    name: "Studio",
    price: 50,
    priceLabel: "$50/mo",
    monthlyCredits: 10000,
    planets: 150,
    creditCostPct: 50,
    blurb: "Everything in Pro at studio-scale caps, team workspace and API access.",
    ladder: { designs: "Studio design pack — Pro designs + team/bulk/API design workflows", features: "Pro at studio-scale caps + team workspace, bulk generation, API access", skills: "Studio skill pack — team/API/bulk skills, Familiar Forge (200) + Companion Forge (200), priority ahead of Pro" },
    features: [
      "🪐 150 new planets (of 300, each with 20 worlds) to explore every month — revisits and favorites never count again",
      "10,000 free credits every month — everything costs credits (chat/text 1, image 5, music 10, video 25, TV/movie 50); you pay 50% of base credit costs",
      "Everything in Pro at studio-scale caps, plus team workspace, bulk generation, and API access",
      "AI 3D Companions — interactive 3D companions with memory, chat & voice",
      "AI 2D Characters & Companions — realistic, cartoon & anime companions with chat & talk-to-talk voice",
      "Crypto Investment & Trading Agents — live prices, agent signals & paper trading only (no real money), studio-scale caps",
      "Talk-to-talk voice everywhere — speech-to-speech with your avatar & companions",
      "TV Show Maker — seasons, episodes, script, storyboard, voiceover & trailer",
      "Movie Maker — acts, scenes, script, storyboard, voiceover & trailer — high caps (Multiverse highest)",
      "All 154 AI Makers — 500 image + 1,000 text generations/day",
      "Commercial-use license for your generated assets (Creator, Pro, Studio, Universe & Multiverse)",
      "Priority cloud queue ahead of Pro",
      "Team workspace + bulk generation",
      "API access for your own apps",
      "AI backgrounds/wallpapers — 500 generations/day",
      "Personal memory — 20,000 items",
      "Familiar Forge — up to 200 personal AI agents",
      "Companion Forge — up to 200 personal AI assistants",
    ],
  },
  universe: {
    id: "universe",
    name: "Universe",
    price: 70,
    priceLabel: "$70/mo",
    monthlyCredits: 15000,
    planets: 225,
    creditCostPct: 25,
    blurb: "ALL features in Magic of AI Multiverse — the whole app & website, 225 planets/mo (of 300, each with 20 worlds), team workspace and API access. Multiverse adds ALL planets unlimited, more credits, lower costs, higher caps.",
    ladder: { designs: "EVERY design — all design packs incl. future designs day one", features: "ALL features in the app + website — every maker, studio, companion & feature", skills: "EVERY skill — all skill packs incl. future skills day one, Familiar Forge (500) + Companion Forge (500)" },
    features: [
      "🪐 225 new planets (of 300, each with 20 worlds) to explore every month — revisits and favorites never count again",
      "15,000 free credits every month — everything costs credits (chat/text 1, image 5, music 10, video 25, TV/movie 50); you pay only 25% of base credit costs",
      "ALL features included — every maker, studio, companion & feature in the app and on the website",
      "AI 3D + 2D Characters & Companions — realistic, cartoon & anime companions with chat & talk-to-talk voice",
      "Crypto Investment & Trading Agents — live prices, agent signals & paper trading only (no real money), high caps (Multiverse highest)",
      "Talk-to-talk voice everywhere — speech-to-speech with your avatar & companions",
      "TV Show Maker + Movie Maker — seasons, episodes, acts, scenes, scripts, storyboards, voiceover & trailers, high caps (Multiverse highest)",
      "All 154 AI Makers — 1,000 image + 2,000 text generations/day",
      "Commercial-use license for your generated assets",
      "Priority cloud queue — ahead of Studio (Multiverse is highest)",
      "Team workspace + bulk generation",
      "API access for your own apps",
      "AI backgrounds/wallpapers — 1,000 generations/day",
      "Personal memory — 50,000 items",
      "Familiar Forge — up to 500 personal AI agents",
      "Companion Forge — up to 500 personal AI assistants",
      "Every future maker & feature included day one (owner-only internals stay owner-only)",
    ],
  },
  multiverse: {
    id: "multiverse",
    name: "Multiverse",
    price: 100,
    priceLabel: "$100/mo",
    monthlyCredits: 30000,
    planets: null,
    creditCostPct: 15,
    blurb: "ALL features + ALL planets (unlimited exploring), most credits, lowest credit costs, highest caps.",
    ladder: { designs: "EVERY design — all design packs incl. future designs day one, 2,000 backgrounds/wallpapers a day", features: "ALL features (same everything-access as Universe) + 30,000 credits/mo, lowest per-action costs (15% of base, min 1), highest directory/workflow limits, fastest priority lanes where routing supports it", skills: "EVERY skill — Familiar Forge (1,000) + Companion Forge (1,000), 10,000 personal agent runs/day, highest priority" },
    features: [
      "🪐 ALL planets — unlimited new planets to explore every month, no allowance cap (revisits and favorites never count)",
      "30,000 free credits every month — the most of any plan; everything inside Magic of AI Multiverse costs credits (launcher handoff 1, chat/text 1, image 5, music 10, video 25, TV/movie 50 base); you pay only 15% of base credit costs (minimum 1 credit)",
      "ALL features included — same everything-access as Universe, every maker, studio, companion & feature in the app and on the website",
      "Skills across all 250,153 app/tool planets (200,614 run/open inside, 49,539 launch-only) — skill browse/search, compare, alternatives, collections and workflow planning at the highest limits",
      "Familiar Forge — up to 1,000 personal AI agents",
      "Companion Forge — up to 1,000 personal AI assistants",
      "Highest priority queue / fastest lanes where routing supports it — ahead of Universe",
      "All 154 AI Makers — 2,000 image + 4,000 text generations/day",
      "Commercial-use license for your generated assets",
      "Team workspace + bulk generation + API access for your own apps",
      "AI backgrounds/wallpapers — 2,000 generations/day",
      "Personal memory — 100,000 items",
      "Every future maker & feature included day one (owner-only brain/workforce/financials stay owner-only, never in any tier)",
    ],
  },
  owner: {
    id: "owner",
    name: "Owner",
    price: 0,
    priceLabel: "Free forever",
    monthlyCredits: null,
    planets: null,
    creditCostPct: 0,
    blurb: "Platform owner account — everything unlocked, no payment method required.",
    ladder: { designs: "Everything, free forever", features: "Everything, free forever, uncapped", skills: "Everything, free forever" },
    features: [
      "🪐 Unlimited planets — explore every planet, no allowance cap, free forever",
      "Everything in Multiverse, free forever — unlimited credits, everything costs you 0",
      "Familiar Forge + Companion Forge — unlimited, free (0 credits)",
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
  monthlyCredits: 15000,
  planets: 225,
  creditCostPct: 25,
  blurb: "7 days of EVERYTHING (same as Universe $70): 225 planets to explore (of 300, each with 20 worlds) + 15,000 credits. When the trial ends, pick Starter ($5/mo), Creator ($10/mo), Pro ($20/mo), Studio ($50/mo), Universe ($70/mo — all features) or Multiverse ($100/mo — all features + most credits/lowest costs/highest caps).",
  ladder: { designs: "EVERY design for 7 days", features: "EVERYTHING (same as Universe $70) for 7 days, then pick $5/$10/$20/$50/$70/$100", skills: "EVERY skill for 7 days" },
  features: [
    "🪐 225 planets to explore during the trial (of 300, each with 20 worlds) (same as Universe $70) — revisits and favorites never count again",
    "15,000 free credits for the trial (same as Universe $70); you pay 25% of base credit costs (minimum 1, success-only)",
    "EVERYTHING (same as Universe $70) for 7 days — including all 154 AI Makers, AI 2D Companions and Crypto Agents (paper trading only) at Universe caps",
    "No credit card required",
    "Familiar Forge — up to 500 personal AI agents (same as Universe $70)",
    "Companion Forge — up to 500 personal AI assistants (same as Universe $70)",
    "Pick $5, $10, $20, $50, $70 or $100 when the trial ends",
  ],
};

/** "10 planets/mo" / "225 planets in trial" / "ALL planets · unlimited". */
export function planetAllowanceLabel(tier: TierDef): string {
  if (tier.planets === null) return "ALL planets · unlimited";
  return tier.id === "trial"
    ? `${tier.planets.toLocaleString("en-US")} planets in trial`
    : `${tier.planets.toLocaleString("en-US")} planets/mo`;
}

/** The ten credit packs ($3–$300). Packs add spendable credits ONLY —
 * they never raise the monthly planet allowance — and are granted
 * only after verified Stripe payment. Credits roll over: the balance
 * is kept with no expiry. */
export const CREDIT_PACKS = [
  { credits: 500, price: 3 },
  { credits: 1000, price: 5 },
  { credits: 3000, price: 10 },
  { credits: 5000, price: 15 },
  { credits: 10000, price: 25 },
  { credits: 25000, price: 50 },
  { credits: 50000, price: 90 },
  { credits: 75000, price: 125 },
  { credits: 100000, price: 160 },
  { credits: 200000, price: 300 },
] as const;

/** Shared planet/credit/approval policy copy (pricing, FAQ, features). */
export const PLANET_CREDIT_POLICY = {
  packs:
    "Credit packs add spendable credits only — they do not raise your monthly planet allowance. " +
    "To explore more new planets, upgrade your plan (Multiverse = ALL planets, unlimited) or wait for your allowance to reset. " +
    "Pack credits are added only after verified Stripe payment.",
  rollover:
    "Credits roll over: your balance is kept with no expiry, monthly credits are granted every month, " +
    "and pack credits are added only after verified Stripe payment. If your 7-day trial ends and your " +
    "account locks, you can't buy or spend credits until you subscribe.",
  approval:
    "Credit-paid actions inside planets never need owner approval — if it costs credits, it just runs " +
    "(charged only on success). Only an action that would cost the platform real money queues for owner " +
    "approval, and you're offered a free alternative while you wait.",
  revisits:
    "Stepping into a new planet counts once toward your monthly planet allowance. Revisits to planets " +
    "you've already explored and your favorites still work and never count again — even after your " +
    "allowance is used up, you can still preview new planets for free; entering, portals " +
    "(open inside / launch / download), quests, mini-games and talking with cast/citizen " +
    "brains cost credits (shown first, success-only) and new-planet entry stays locked " +
    "until you upgrade or your allowance resets. A Credit Pack Store on every world lets " +
    "you buy credit packs without leaving that world — packs refill credits only and " +
    "never raise planet allowance.",
} as const;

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
 * Trial caps equal Universe caps (EVERYTHING (same as Universe $70) for 7 days). */
export const INTELLIGENCE_LIMITS = {
  starter: { ragTopK: 3, agentRunsPerDay: 0, pipelineRunsPerDay: 3, voiceTtsPerDay: 10, searchTopK: 5, recommendationsLimit: 3, plansLimit: 3 },
  creator: { ragTopK: 10, agentRunsPerDay: 0, pipelineRunsPerDay: 50, voiceTtsPerDay: 200, searchTopK: 20, recommendationsLimit: 10, plansLimit: null },
  pro: { ragTopK: 20, agentRunsPerDay: 0, pipelineRunsPerDay: 100, voiceTtsPerDay: 500, searchTopK: 50, recommendationsLimit: 20, plansLimit: null },
  studio: { ragTopK: 50, agentRunsPerDay: 0, pipelineRunsPerDay: 300, voiceTtsPerDay: 1500, searchTopK: 100, recommendationsLimit: 50, plansLimit: null },
  universe: { ragTopK: 100, agentRunsPerDay: 0, pipelineRunsPerDay: 600, voiceTtsPerDay: 3000, searchTopK: 200, recommendationsLimit: 100, plansLimit: null },
  multiverse: { ragTopK: 200, agentRunsPerDay: 0, pipelineRunsPerDay: 1200, voiceTtsPerDay: 6000, searchTopK: 400, recommendationsLimit: 200, plansLimit: null },
  trial: { ragTopK: 100, agentRunsPerDay: 0, pipelineRunsPerDay: 600, voiceTtsPerDay: 3000, searchTopK: 200, recommendationsLimit: 100, plansLimit: null },
  owner: { ragTopK: null, agentRunsPerDay: null, pipelineRunsPerDay: null, voiceTtsPerDay: null, searchTopK: null, recommendationsLimit: null, plansLimit: null },
} as const;

export type FeatureKey = (typeof CREATOR_ONLY_FEATURES)[number] | string;

/** Tier rank for comparison: trial counts as EVERYTHING (same as Universe $70) while active. */
export function tierRank(tier: TierId): number {
  switch (tier) {
    case "owner":
      return 7;
    case "multiverse":
      return 6;
    case "universe":
      return 5;
    case "studio":
      return 4;
    case "pro":
      return 3;
    case "trial":
      return 5;
    case "creator":
      return 2;
    case "starter":
      return 1;
    default:
      return 0;
  }
}

/** Does this tier unlock a feature? Creator-only features need rank ≥ 2; owner-only
 * features (incl. agent workforce) need the owner rank (6) — no paid tier unlocks them,
 * Universe ($70, everything else) included.
 * Standing owner rule (Dec 7, 2026): the owner gets everything free forever — present AND
 * future. Owner rank short-circuits to true for ANY feature key, including flags added later,
 * so a newly added feature is automatically included for the owner and never paywalled. */
export function tierCanAccess(tier: TierId, feature: FeatureKey): boolean {
  if (tier === "owner") return true;
  // Trial ended, no paid plan: account is locked — no feature access
  // (account/settings/support/subscription stay reachable via nav).
  if (tier === "locked") return false;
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
    case "universe":
      return "Universe — $70/mo";
    case "multiverse":
      return "Multiverse — $100/mo";
    case "owner":
      return "Owner — free forever";
    case "trial":
      return "Free trial — 7 days, everything";
    case "locked":
      return "Locked — subscribe to unlock";
    default:
      return tier ?? "No plan";
  }
}

/** Feature-gating matrix (Dec 21, 2026): Universe $70 gets everything,
 * highest caps; Studio $50 = Pro + studio pack at studio-scale caps;
 * trial = everything (Universe); locked after trial until paid; owner unlimited. */
export const FEATURE_GATING_MATRIX = {
  "ai-3d-companions": ["trial", "creator", "pro", "studio", "universe", "multiverse", "owner"],
  "ai-2d-companions": ["trial", "creator", "pro", "studio", "universe", "multiverse", "owner"],
  "crypto-agents": ["trial", "creator", "pro", "studio", "universe", "multiverse", "owner"],
  "agent-workforce": ["owner"],
  "talk-to-talk": ["starter", "trial", "creator", "pro", "studio", "universe", "multiverse", "owner"],
  "tv-show-maker": ["trial", "creator", "pro", "studio", "universe", "multiverse", "owner"],
  "movie-maker": ["trial", "creator", "pro", "studio", "universe", "multiverse", "owner"],
} as const;
