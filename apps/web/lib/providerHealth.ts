/* Provider lane health catalog (v21 Dec 23, 2026; v35 Dec 24, 2026
 * Keyless Free AI Everywhere: NEW systems need ZERO keys from
 * James — Kilo anonymous + Pollinations Classic + browser-CPU
 * deterministic AI + keyless search/stock floors. Existing
 * installed lanes (Cloudflare/OpenRouter/Tavily/Unsplash) remain
 * labelled existing-key. Prior paste queue unchanged, NOT
 * expanded; Cerebras/AIHubMix/Soniox reclassified rejected
 * (trial/card/top-up/metered) and removed from the checklist.
 * Gemini = labelled last fallback only, never default.
 *
 * Honest lane labels for Oracle Lantern / search / media / chat / voice.
 * Status meanings — never inflated:
 *  - "live": verified serving on a free lane (server overlay in
 *    ProviderHealthPanel can downgrade this in real time).
 *  - "keyless-degraded": works with no key, with real limits labelled.
 *  - "keyed-verify": needs a key in Vercel Production; whether that key
 *    is installed is only known server-side, so the UI says "verify",
 *    never "live", until a server response proves it.
 *  - "key-pending": free key verified through secure entry but NOT yet
 *    pasted into Vercel — wired in code, not live in the app.
 *  - "license-hold": technically reachable but held from the paid app
 *    until James decides the commercial-license route.
 * Env var NAMES only — values never appear in client code or UI.
 * Keys are pasted by James into Vercel himself; never sent in chat. */

export type LaneKind = "search" | "image" | "video" | "chat" | "voice" | "realtime";
export type LaneStatus =
  | "live"
  | "keyless-degraded"
  | "keyed-verify"
  | "key-pending"
  | "license-hold"
  | "rejected";

export interface ProviderLane {
  id: string;
  name: string;
  kind: LaneKind;
  status: LaneStatus;
  /** Plain-language truth about limits; shown verbatim in the panel. */
  note: string;
  /** Env var name James pastes in Vercel (name only, never a value). */
  envName?: string;
  /** What the app falls back to when this lane is down/absent. */
  fallback: string;
  /** Credit rule for actions on this lane (shown before action). */
  creditNote: string;
}

export const STATUS_META: Record<
  LaneStatus,
  { icon: string; label: string; classes: string }
> = {
  live: {
    icon: "●",
    label: "Live free lane",
    classes: "bg-emerald-500/15 text-emerald-200 border-emerald-400/40",
  },
  "keyless-degraded": {
    icon: "◐",
    label: "Keyless — limited",
    classes: "bg-amber-500/15 text-amber-200 border-amber-400/40",
  },
  "keyed-verify": {
    icon: "?",
    label: "Keyed — server verifies",
    classes: "bg-sky-500/15 text-sky-200 border-sky-400/40",
  },
  "key-pending": {
    icon: "○",
    label: "Key pending paste",
    classes: "bg-slate-500/20 text-slate-200 border-slate-400/40",
  },
  "license-hold": {
    icon: "⦸",
    label: "License hold",
    classes: "bg-rose-500/15 text-rose-200 border-rose-400/40",
  },
  rejected: {
    icon: "✕",
    label: "Rejected — not free / key-required",
    classes: "bg-rose-500/15 text-rose-200 border-rose-400/40",
  },
};

export const KIND_LABELS: Record<LaneKind, string> = {
  search: "🔎 Search",
  image: "🖼️ Image",
  video: "🎬 Video",
  chat: "💬 Chat brains",
  voice: "🎙️ Voice",
  realtime: "✨ Realtime presence",
};

const SEARCH_CREDIT = "1 credit on real sources, shown first; owner free";
const IMAGE_CREDIT = "5 credits on success; owner free";
const STOCK_CREDIT = "1 credit on success; owner free";
const CHAT_CREDIT = "Credits shown first, success-only; owner free";

export const PROVIDER_LANES: ProviderLane[] = [
  // ---- Search (Oracle Lantern fabric, fan-out order) ----
  { id: "tavily", name: "Tavily", kind: "search", status: "keyed-verify",
    note: "First fan-out lane when its key is installed in Vercel; health-checked Dec 23, 2026.",
    envName: "TAVILY_API_KEY", fallback: "Next search lane, then keyless sources",
    creditNote: SEARCH_CREDIT },
  { id: "jina", name: "Jina Reader/Search", kind: "search", status: "keyed-verify",
    note: "Demoted last in v35: free tier is NON-COMMERCIAL — activates only if its key is present, review before scale. Keyless Wikipedia/Hacker News floor needs no key.",
    envName: "JINA_API_KEY", fallback: "Next search lane, then keyless sources",
    creditNote: SEARCH_CREDIT },
  { id: "serper", name: "Serper (Google results)", kind: "search", status: "keyed-verify",
    note: "Demoted last in v35: finite signup queries returning Google results — other-AI-besides-Google rule. Activates only if its key is present.",
    envName: "SERPER_API_KEY", fallback: "Next search lane, then keyless sources",
    creditNote: SEARCH_CREDIT },
  { id: "tinyfish", name: "TinyFish", kind: "search", status: "key-pending",
    note: "Free key verified Dec 20–21, 2026; not live until pasted into Vercel.",
    envName: "TINYFISH_API_KEY", fallback: "Keyless Wikipedia / Hacker News floor (zero keys)",
    creditNote: SEARCH_CREDIT },
  { id: "exa", name: "Exa", kind: "search", status: "key-pending",
    note: "Free key verified Dec 20–21, 2026; not live until pasted into Vercel.",
    envName: "EXA_API_KEY", fallback: "Keyless Wikipedia / Hacker News floor (zero keys)",
    creditNote: SEARCH_CREDIT },
  { id: "linkup", name: "Linkup", kind: "search", status: "key-pending",
    note: "Free key verified Dec 20–21, 2026; not live until pasted into Vercel.",
    envName: "LINKUP_API_KEY", fallback: "Keyless Wikipedia / Hacker News floor (zero keys)",
    creditNote: SEARCH_CREDIT },
  { id: "brave", name: "Brave Search", kind: "search", status: "key-pending",
    note: "No standalone free plan: $5/month credit, prepay stays $0, auto-reload off — never add a prepaid balance without James's explicit say-so.",
    envName: "BRAVE_SEARCH_API_KEY", fallback: "Keyless Wikipedia / Hacker News floor (zero keys)",
    creditNote: SEARCH_CREDIT },
  { id: "youcom", name: "You.com", kind: "search", status: "key-pending",
    note: "Free key verified Dec 20–21, 2026; not live until pasted into Vercel.",
    envName: "YDC_API_KEY", fallback: "Keyless Wikipedia / Hacker News floor (zero keys)",
    creditNote: SEARCH_CREDIT },
  { id: "diffbot", name: "Diffbot", kind: "search", status: "key-pending",
    note: "Free key verified Dec 20–21, 2026; not live until pasted into Vercel.",
    envName: "DIFFBOT_TOKEN", fallback: "Keyless Wikipedia / Hacker News floor (zero keys)",
    creditNote: SEARCH_CREDIT },
  { id: "keyless-search", name: "Wikipedia + Hacker News (keyless floor)", kind: "search",
    status: "keyless-degraded",
    note: "Always-on keyless floor, zero keys. Real sources with citations, narrower coverage — labelled degraded, never dressed up as full web search. DuckDuckGo Instant Answers is catalog-only: commercial use needs DuckDuckGo approval, so it is not auto-routed.",
    fallback: "Honest 'live source unavailable' + distilled knowledge, labelled",
    creditNote: SEARCH_CREDIT },

  // ---- Image ----
  { id: "cloudflare-flux", name: "Cloudflare Workers AI · FLUX.1 schnell", kind: "image",
    status: "live",
    note: "10,000 free Neurons/day; past allowance it returns 429 and never bills. CPU/cloud lane — no GPU required from you.",
    fallback: "Pollinations keyless, then AI Horde queue",
    creditNote: IMAGE_CREDIT },
  { id: "pollinations", name: "Pollinations Classic (keyless)", kind: "image",
    status: "keyless-degraded",
    note: "About 1 image / 45s per IP, up to 768px, small logo; commercial use conditional on model licence — labelled on every result.",
    fallback: "AI Horde anonymous queue (slow, labelled)",
    creditNote: IMAGE_CREDIT },
  { id: "ai-horde", name: "AI Horde (anonymous fallback)", kind: "image",
    status: "keyless-degraded",
    note: "Volunteer queue: slow, NSFW-censored, prompts visible to volunteers — labelled before you generate.",
    fallback: "Honest failure, nothing charged, nothing faked",
    creditNote: IMAGE_CREDIT },
  { id: "unsplash", name: "Unsplash stock", kind: "image", status: "live",
    note: "Key present in Vercel. Every result carries licence + attribution.",
    fallback: "Openverse / Wikimedia / NASA / Internet Archive stock",
    creditNote: STOCK_CREDIT },
  { id: "openverse", name: "Openverse + Wikimedia + NASA + Internet Archive", kind: "image",
    status: "keyless-degraded",
    note: "Keyless stock with anonymous rate limits; commercial filter + attribution on every item. A lane returning 429 is named in the result note, others still serve.",
    fallback: "Remaining stock lanes; empty result is not charged",
    creditNote: STOCK_CREDIT },

  // ---- Video ----
  { id: "stock-video", name: "Free stock video lanes", kind: "video",
    status: "keyless-degraded",
    note: "Real stock clips with licence + attribution. Photoreal text-to-video is launch/embed planets only — never faked in-app.",
    fallback: "Starframe animated render (labelled animated)",
    creditNote: STOCK_CREDIT },
  { id: "starframe-cpu", name: "Starframe Cinema CPU render", kind: "video", status: "live",
    note: "Animated storyboard rendered on your device CPU (Canvas/WebM) with progress, cancel, and a time/size proof readout. GPU required: NO. Labelled animated, not photoreal.",
    fallback: "Lower preset (480p/24) on weak devices or data-saver",
    creditNote: "Credits shown first, success-only; owner free" },

  // ---- Chat brains ----
  { id: "gemini", name: "Gemini Flash-Lite (Google — last fallback only)", kind: "chat", status: "live",
    note: "v35: other AI besides Google first. Gemini tries ONLY after Cloudflare, OpenRouter, and keyless Kilo/Pollinations — never the default or sole brain. No Google sign-in; app auth stays Magic email/password.",
    fallback: "Deterministic on-device CPU AI, labelled",
    creditNote: CHAT_CREDIT },
  { id: "cloudflare-llama", name: "Cloudflare Workers AI · Llama 3.3 70B", kind: "chat",
    status: "live",
    note: "Health-checked Dec 23, 2026 on the free Neurons allowance; 429 past allowance, never bills.",
    fallback: "OpenRouter free router, then in-app equivalent",
    creditNote: CHAT_CREDIT },
  { id: "openrouter-free", name: "OpenRouter free router", kind: "chat", status: "live",
    note: "Default switched to the free router Dec 23, 2026 after a 429; probe answered 200 at $0. Free models rotate — the serving model is whatever the router picks, labelled honestly.",
    fallback: "Keyless Kilo/Pollinations, then Gemini labelled last, then deterministic CPU AI",
    creditNote: CHAT_CREDIT },
  { id: "kilo-keyless", name: "Kilo Gateway anonymous :free (KEYLESS — no key to put in)", kind: "chat",
    status: "keyless-degraded",
    note: "New in v35, on by default: no signup, no key, no env flag. ~100-200 req/hour per IP shared; free models may log/train on prompts upstream, so no private data ever goes here. Google/NVIDIA upstream models filtered from our picks.",
    fallback: "Pollinations keyless, then Gemini labelled last, then on-device CPU AI",
    creditNote: CHAT_CREDIT },
  { id: "pollinations-text", name: "Pollinations Classic text (KEYLESS — no key to put in)", kind: "chat",
    status: "keyless-degraded",
    note: "New in v35, on by default: 1 request at a time, 45s+ apart per IP, ~100 replies/day, prompt in URL + public-cache caution — planet/story/tool content only. Past-limit returns 402 and falls through; the paid path is never used.",
    fallback: "Gemini labelled last, then on-device CPU AI; failure uncharged",
    creditNote: CHAT_CREDIT },
  { id: "browser-cpu-ai", name: "On-device CPU AI (Magic original, KEYLESS)", kind: "chat",
    status: "live",
    note: "Deterministic summarize/keywords/mood/readability/embeddings-search/language/moderation-flags on every planet — no key, no upload, works offline, no GPU. Extractive, honestly labelled, not a frontier LLM.",
    fallback: "Always available — the reliability floor",
    creditNote: "1 credit per planet-AI run shown first, success-only; read-aloud accessibility free; owner free" },
  { id: "cerebras", name: "Cerebras", kind: "chat", status: "rejected",
    note: "REJECTED v35: one-time $5 trial credit only after adding a verified payment method, 30-day expiry, dev/eval not production. Removed from James's paste checklist — do not add a payment method for this lane. Never auto-routed even if a key exists.",
    fallback: "Keyless Kilo/Pollinations + existing Cloudflare/OpenRouter lanes",
    creditNote: "Not charged — lane never routed" },
  { id: "siliconflow", name: "SiliconFlow", kind: "chat", status: "key-pending",
    note: "Prior queue only (verified Dec 20–21, 2026): app works fully without it, v35 adds no new paste asks. Free models only; identity/commercial terms caution, no private data.",
    envName: "SILICONFLOW_API_KEY", fallback: "Live chat lanes above",
    creditNote: CHAT_CREDIT },
  { id: "zai", name: "Z.ai GLM Flash ($0 model)", kind: "chat", status: "key-pending",
    note: "Prior queue only: GLM Flash $0 models, app works fully without it, v35 adds no new paste asks.",
    envName: "ZAI_API_KEY", fallback: "Live chat lanes above",
    creditNote: CHAT_CREDIT },
  { id: "agnes", name: "Agnes", kind: "chat", status: "key-pending",
    note: "Prior queue only (verified Dec 20–21, 2026): app works fully without it, v35 adds no new paste asks; commercial/privacy caution per lane, no private data.",
    envName: "AGNES_API_KEY", fallback: "Live chat lanes above",
    creditNote: CHAT_CREDIT },
  { id: "gonka", name: "Gonka Broker", kind: "chat", status: "key-pending",
    note: "Prior queue only (verified Dec 20–21, 2026): app works fully without it, v35 adds no new paste asks; commercial/privacy caution per lane, no private data.",
    envName: "GONKA_BROKER_API_KEY", fallback: "Live chat lanes above",
    creditNote: CHAT_CREDIT },
  { id: "requesty", name: "Requesty free plan", kind: "chat", status: "key-pending",
    note: "Prior queue only (verified Dec 20–21, 2026): app works fully without it, v35 adds no new paste asks; commercial/privacy caution per lane, no private data.",
    envName: "REQUESTY_API_KEY", fallback: "Live chat lanes above",
    creditNote: CHAT_CREDIT },
  { id: "aihubmix", name: "AIHubMix", kind: "chat", status: "rejected",
    note: "REJECTED v35: 10 trial calls, sustained free quota needs a $1+ top-up. Removed from James's paste checklist — never top up. Never auto-routed even if a key exists.",
    fallback: "Keyless Kilo/Pollinations + existing Cloudflare/OpenRouter lanes",
    creditNote: "Not charged — lane never routed" },

  // ---- Voice ----
  { id: "browser-voice", name: "Browser speech (on-device CPU)", kind: "voice", status: "live",
    note: "Speech-to-text / text-to-speech through your browser where supported, text fallback always present. No GPU, no upload for on-device voices.",
    fallback: "Text chat with captions; keyed voice lanes below when pasted",
    creditNote: "Credits shown first for AI voice actions; owner free" },
  { id: "speechmatics", name: "Speechmatics batch STT", kind: "voice", status: "key-pending",
    note: "Prior queue only (verified Dec 20–21, 2026): app works fully without it, v35 adds no new paste asks; commercial/privacy caution per lane, no private data.",
    envName: "SPEECHMATICS_API_KEY", fallback: "Browser speech + text fallback",
    creditNote: "Credits shown first, success-only; owner free" },
  { id: "soniox", name: "Soniox async STT", kind: "voice", status: "rejected",
    note: "REJECTED v35: no free API credits — metered ~$0.10-0.12/hour. Removed from James's paste checklist; metered guard stays off unless James explicitly approves spending.",
    fallback: "Browser speech (keyless) + text fallback",
    creditNote: "Not charged — lane never routed" },
  { id: "apinator-starstream", name: "Starstream realtime via Apinator (free tier)", kind: "realtime", status: "key-pending",
    note: "James directed Dec 24, 2026. Apinator free $0 forever, no card, no paid tier: 500 concurrent connections, 500K messages/day, 100 channels (Magic buckets rooms into max 96 channels), 500 presence members/channel. Live planet/party/Royale/Theater presence + board/lobby nudges; polling stays truth and fallback. Key-pending until James creates the free Apinator app (US region) and pastes APINATOR_APP_ID/APINATOR_KEY/APINATOR_SECRET/APINATOR_CLUSTER=us into Vercel API Production himself — never in chat. Blocked members mutually invisible, appear-offline respected in rosters, planet-level location only.",
    envName: "APINATOR_KEY", fallback: "Polling presence/party/Royale boards (current truth, labelled)",
    creditNote: "Presence/chat/emotes free; realtime never charges or grants; actions keep their shown credits, owner free" },
  { id: "rewind-narration", name: "Lunachapter narration via Rewind.ai (Kokoro, free daily pool)", kind: "voice", status: "key-pending",
    note: "James directed Dec 24, 2026: claim 5,000 free tokens/day (free account, +10,000 signup bonus, reset 24h, no card). Magic self-budgets 4,500 estimated tokens/day (conservative 1 token/char estimate — provider rate unverified until first live run), chunks chapters, caches audio, queues for next reset at exhaustion and NEVER auto-pays/tops up (paid plans exist and stay off). Key-pending until James signs up free himself and pastes REWIND_API_KEY into Vercel API Production — never in chat. Chapter text is sent to Rewind.ai (labelled, no private/owner content); rights attestation + Starlabel AI disclosure on exports; Kokoro-82M Apache-2.0 model, Rewind commercial terms 'in most cases' — verify before commercial publishing.",
    envName: "REWIND_API_KEY", fallback: "Browser/CPU voice narration (labelled)",
    creditNote: "Lunachapter audiobook 20-credit base, tier discounts, shown first, success-only, same-text replay not re-charged; queued/key-pending never charged; owner free" },
  { id: "elevenlabs", name: "ElevenLabs (avatar assistant voice option 1)", kind: "voice",
    status: "license-hold",
    note: "James picked voice option 1 Dec 20, 2026, but the free tier has no commercial licence, so it does not ship into the paid app until James chooses Starter ($6/month) or a free commercial alternative. Nothing purchased.",
    fallback: "Browser voice for your avatar assistant until James decides",
    creditNote: "Not charged while on license hold" },
];

export interface LaneSummary {
  total: number;
  live: number;
  keylessDegraded: number;
  keyedVerify: number;
  keyPending: number;
  licenseHold: number;
  rejected: number;
}

export function summarizeLanes(lanes: ProviderLane[] = PROVIDER_LANES): LaneSummary {
  return {
    total: lanes.length,
    live: lanes.filter((l) => l.status === "live").length,
    keylessDegraded: lanes.filter((l) => l.status === "keyless-degraded").length,
    keyedVerify: lanes.filter((l) => l.status === "keyed-verify").length,
    keyPending: lanes.filter((l) => l.status === "key-pending").length,
    licenseHold: lanes.filter((l) => l.status === "license-hold").length,
    rejected: lanes.filter((l) => l.status === "rejected").length,
  };
}

/** Exact secure-paste checklist: env NAMES James pastes into Vercel
 * Production himself. Values never travel through chat or this UI. */
export function keyPendingChecklist(
  lanes: ProviderLane[] = PROVIDER_LANES,
): { envName: string; laneName: string; kind: LaneKind }[] {
  return lanes
    .filter((l) => l.status === "key-pending" && l.envName)
    .map((l) => ({ envName: l.envName as string, laneName: l.name, kind: l.kind }));
}
