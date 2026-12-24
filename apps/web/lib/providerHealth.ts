/* Provider lane health catalog (v21, Dec 23, 2026).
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

export type LaneKind = "search" | "image" | "video" | "chat" | "voice";
export type LaneStatus =
  | "live"
  | "keyless-degraded"
  | "keyed-verify"
  | "key-pending"
  | "license-hold";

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
};

export const KIND_LABELS: Record<LaneKind, string> = {
  search: "🔎 Search",
  image: "🖼️ Image",
  video: "🎬 Video",
  chat: "💬 Chat brains",
  voice: "🎙️ Voice",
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
    note: "Activates only if its key is present in Vercel Production; free tier is non-commercial — review before scale.",
    envName: "JINA_API_KEY", fallback: "Next search lane, then keyless sources",
    creditNote: SEARCH_CREDIT },
  { id: "serper", name: "Serper", kind: "search", status: "keyed-verify",
    note: "Activates only if its key is present in Vercel Production.",
    envName: "SERPER_API_KEY", fallback: "Next search lane, then keyless sources",
    creditNote: SEARCH_CREDIT },
  { id: "tinyfish", name: "TinyFish", kind: "search", status: "key-pending",
    note: "Free key verified Dec 20–21, 2026; not live until pasted into Vercel.",
    envName: "TINYFISH_API_KEY", fallback: "Keyless Wikipedia / DuckDuckGo / Hacker News",
    creditNote: SEARCH_CREDIT },
  { id: "exa", name: "Exa", kind: "search", status: "key-pending",
    note: "Free key verified Dec 20–21, 2026; not live until pasted into Vercel.",
    envName: "EXA_API_KEY", fallback: "Keyless Wikipedia / DuckDuckGo / Hacker News",
    creditNote: SEARCH_CREDIT },
  { id: "linkup", name: "Linkup", kind: "search", status: "key-pending",
    note: "Free key verified Dec 20–21, 2026; not live until pasted into Vercel.",
    envName: "LINKUP_API_KEY", fallback: "Keyless Wikipedia / DuckDuckGo / Hacker News",
    creditNote: SEARCH_CREDIT },
  { id: "brave", name: "Brave Search", kind: "search", status: "key-pending",
    note: "No standalone free plan: $5/month credit, prepay stays $0, auto-reload off — never add a prepaid balance without James's explicit say-so.",
    envName: "BRAVE_SEARCH_API_KEY", fallback: "Keyless Wikipedia / DuckDuckGo / Hacker News",
    creditNote: SEARCH_CREDIT },
  { id: "youcom", name: "You.com", kind: "search", status: "key-pending",
    note: "Free key verified Dec 20–21, 2026; not live until pasted into Vercel.",
    envName: "YDC_API_KEY", fallback: "Keyless Wikipedia / DuckDuckGo / Hacker News",
    creditNote: SEARCH_CREDIT },
  { id: "diffbot", name: "Diffbot", kind: "search", status: "key-pending",
    note: "Free key verified Dec 20–21, 2026; not live until pasted into Vercel.",
    envName: "DIFFBOT_TOKEN", fallback: "Keyless Wikipedia / DuckDuckGo / Hacker News",
    creditNote: SEARCH_CREDIT },
  { id: "keyless-search", name: "Wikipedia + DuckDuckGo + Hacker News", kind: "search",
    status: "keyless-degraded",
    note: "Always-on keyless floor. Real sources with citations, narrower coverage — labelled degraded in results, never dressed up as full web search.",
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
  { id: "gemini", name: "Gemini Flash-Lite", kind: "chat", status: "live",
    note: "Health-checked Dec 23, 2026. Gemini as AI provider only — app sign-in stays Magic of AI Multiverse email/password.",
    fallback: "Cloudflare Llama, then OpenRouter free router",
    creditNote: CHAT_CREDIT },
  { id: "cloudflare-llama", name: "Cloudflare Workers AI · Llama 3.3 70B", kind: "chat",
    status: "live",
    note: "Health-checked Dec 23, 2026 on the free Neurons allowance; 429 past allowance, never bills.",
    fallback: "OpenRouter free router, then in-app equivalent",
    creditNote: CHAT_CREDIT },
  { id: "openrouter-free", name: "OpenRouter free router", kind: "chat", status: "live",
    note: "Default switched to the free router Dec 23, 2026 after a 429; probe answered 200 at $0. Free models rotate — the serving model is whatever the router picks, labelled honestly.",
    fallback: "Gemini / Cloudflare lanes, then distilled knowledge labelled",
    creditNote: CHAT_CREDIT },
  { id: "cerebras", name: "Cerebras", kind: "chat", status: "key-pending",
    note: "Free key verified Dec 20–21, 2026; not live until pasted into Vercel.",
    envName: "CEREBRAS_API_KEY", fallback: "Live chat lanes above",
    creditNote: CHAT_CREDIT },
  { id: "siliconflow", name: "SiliconFlow", kind: "chat", status: "key-pending",
    note: "Free key verified Dec 20–21, 2026; not live until pasted into Vercel.",
    envName: "SILICONFLOW_API_KEY", fallback: "Live chat lanes above",
    creditNote: CHAT_CREDIT },
  { id: "zai", name: "Z.ai GLM Flash ($0 model)", kind: "chat", status: "key-pending",
    note: "GLM-4.5-Flash is $0 but key-pending until pasted into Vercel.",
    envName: "ZAI_API_KEY", fallback: "Live chat lanes above",
    creditNote: CHAT_CREDIT },
  { id: "agnes", name: "Agnes", kind: "chat", status: "key-pending",
    note: "Free key verified Dec 20–21, 2026; not live until pasted into Vercel.",
    envName: "AGNES_API_KEY", fallback: "Live chat lanes above",
    creditNote: CHAT_CREDIT },
  { id: "gonka", name: "Gonka Broker", kind: "chat", status: "key-pending",
    note: "Free key verified Dec 20–21, 2026; not live until pasted into Vercel.",
    envName: "GONKA_BROKER_API_KEY", fallback: "Live chat lanes above",
    creditNote: CHAT_CREDIT },
  { id: "requesty", name: "Requesty free plan", kind: "chat", status: "key-pending",
    note: "Free key verified Dec 20–21, 2026; not live until pasted into Vercel.",
    envName: "REQUESTY_API_KEY", fallback: "Live chat lanes above",
    creditNote: CHAT_CREDIT },
  { id: "aihubmix", name: "AIHubMix", kind: "chat", status: "key-pending",
    note: "Free key verified Dec 20–21, 2026; not live until pasted into Vercel.",
    envName: "AIHUBMIX_API_KEY", fallback: "Live chat lanes above",
    creditNote: CHAT_CREDIT },

  // ---- Voice ----
  { id: "browser-voice", name: "Browser speech (on-device CPU)", kind: "voice", status: "live",
    note: "Speech-to-text / text-to-speech through your browser where supported, text fallback always present. No GPU, no upload for on-device voices.",
    fallback: "Text chat with captions; keyed voice lanes below when pasted",
    creditNote: "Credits shown first for AI voice actions; owner free" },
  { id: "speechmatics", name: "Speechmatics batch STT", kind: "voice", status: "key-pending",
    note: "Free key verified Dec 20–21, 2026; not live until pasted into Vercel.",
    envName: "SPEECHMATICS_API_KEY", fallback: "Browser speech + text fallback",
    creditNote: "Credits shown first, success-only; owner free" },
  { id: "soniox", name: "Soniox async STT", kind: "voice", status: "key-pending",
    note: "Free key verified Dec 20–21, 2026; not live until pasted into Vercel.",
    envName: "SONIOX_API_KEY", fallback: "Browser speech + text fallback",
    creditNote: "Credits shown first, success-only; owner free" },
  { id: "elevenlabs", name: "ElevenLabs (Gody voice option 1)", kind: "voice",
    status: "license-hold",
    note: "James picked voice option 1 Dec 20, 2026, but the free tier has no commercial licence, so it does not ship into the paid app until James chooses Starter ($6/month) or a free commercial alternative. Nothing purchased.",
    fallback: "Browser voice for Gody until James decides",
    creditNote: "Not charged while on license hold" },
];

export interface LaneSummary {
  total: number;
  live: number;
  keylessDegraded: number;
  keyedVerify: number;
  keyPending: number;
  licenseHold: number;
}

export function summarizeLanes(lanes: ProviderLane[] = PROVIDER_LANES): LaneSummary {
  return {
    total: lanes.length,
    live: lanes.filter((l) => l.status === "live").length,
    keylessDegraded: lanes.filter((l) => l.status === "keyless-degraded").length,
    keyedVerify: lanes.filter((l) => l.status === "keyed-verify").length,
    keyPending: lanes.filter((l) => l.status === "key-pending").length,
    licenseHold: lanes.filter((l) => l.status === "license-hold").length,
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
