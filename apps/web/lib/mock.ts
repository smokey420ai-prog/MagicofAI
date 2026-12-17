/* ============================================================
   Magic of AI — mock data layer (TypeScript port of the
   validated prototype's data.js). Stands in for Postgres, Redis,
   Stripe, the AI gateway and the agent orchestration
   framework until the real backend is wired via NEXT_PUBLIC_API_URL.
   ============================================================ */

export interface Account {
  id: string;
  name: string;
  email: string;
  role: "user" | "owner";
  initials: string;
  plan: string;
  trialDaysLeft: number;
  joined: string;
  bio: string;
  followers: number;
  following: number;
  location: string;
}

export const accounts: Account[] = [
  {
    id: "u_nova",
    name: "Nova Reyes",
    email: "nova@example.com",
    role: "user",
    initials: "NR",
    plan: "trial",
    trialDaysLeft: 2,
    joined: "2026-08-14",
    bio: "Digital storyteller crafting worlds with AI.",
    followers: 1284,
    following: 342,
    location: "Austin, TX",
  },
  {
    id: "u_owner",
    name: "James Fannin",
    email: "smokey420ai@gmail.com",
    role: "owner",
    initials: "JF",
    plan: "owner",
    trialDaysLeft: 0,
    joined: "2026-01-02",
    bio: "Founder · Magic of AI",
    followers: 0,
    following: 0,
    location: "—",
  },
];

/* ---------- social ---------- */
export interface FeedComment {
  author: string;
  initials: string;
  text: string;
  time: string;
}

export interface Post {
  id: string;
  author: string;
  initials: string;
  time: string;
  verified: boolean;
  body: string;
  likes: number;
  liked: boolean;
  saved: boolean;
  comments: FeedComment[];
}

export const posts: Post[] = [
  {
    id: "p1",
    author: "Maya Chen",
    initials: "MC",
    time: "2h",
    verified: true,
    body: "Just generated an entire short film storyboard with the Video Studio — from a single paragraph. The future of storytelling is here. 🎬✨",
    likes: 342,
    liked: false,
    saved: false,
    comments: [
      { author: "Leo Park", initials: "LP", text: "Wait, how long did rendering take?", time: "1h" },
      { author: "Maya Chen", initials: "MC", text: "Under 4 minutes for the full cut. Wild.", time: "58m" },
    ],
  },
  {
    id: "p2",
    author: "Aria Novak",
    initials: "AN",
    time: "5h",
    verified: false,
    body: "My avatar assistant now remembers my worldbuilding lore across sessions. The memory layer is genuinely impressive.",
    likes: 187,
    liked: false,
    saved: false,
    comments: [
      { author: "Nova Reyes", initials: "NR", text: "Which avatar personality are you using?", time: "3h" },
    ],
  },
  {
    id: "p3",
    author: "Zara Ahmed",
    initials: "ZA",
    time: "8h",
    verified: true,
    body: "Sold my first voice pack on the Marketplace this morning. Passive income while I sleep. This platform just works.",
    likes: 521,
    liked: false,
    saved: true,
    comments: [],
  },
  {
    id: "p4",
    author: "Kai Tanaka",
    initials: "KT",
    time: "1d",
    verified: false,
    body: "Day 3 of the trial: built a lo-fi album, a podcast intro, and character art for my game. Subscribing today.",
    likes: 98,
    liked: false,
    saved: false,
    comments: [],
  },
];

export const trends = [
  { tag: "#AIVideo", posts: "48.2K" },
  { tag: "#AvatarStudio", posts: "31.7K" },
  { tag: "#VoiceCloning", posts: "22.4K" },
  { tag: "#GalaxyCreators", posts: "18.9K" },
  { tag: "#PromptEngineering", posts: "15.1K" },
];

export const suggested = [
  { name: "Maya Chen", initials: "MC", note: "12.4K followers" },
  { name: "Studio Orion", initials: "SO", note: "Official templates" },
  { name: "Zara Ahmed", initials: "ZA", note: "Voice artist" },
];

/* ---------- avatar assistant (Gody) ---------- */
const lyraRules: { k: string[]; t: string }[] = [
  {
    k: ["price", "cost", "plan", "subscription", "trial"],
    t: "You're on a 7-day free trial with 2 days left. After that, pick Starter ($5/month, partial features) or Creator ($10/month, everything). You can manage it anytime under Subscription.",
  },
  {
    k: ["marketplace", "buy", "purchase", "sell"],
    t: "The Marketplace currently features owner-published assets: characters, voices, avatar packs, backgrounds and templates. User seller accounts arrive in a later phase — I'll let you know the moment they open.",
  },
  {
    k: ["video", "film", "movie"],
    t: "The Video Studio enters full production in Phase 3. Right now you can generate storyboards and animatics in the Image Studio, and I'll help you script scenes in the Text Studio.",
  },
  {
    k: ["voice", "speak", "talk", "audio"],
    t: "Voice generation is live in the Voice Studio. Note: voice cloning is consent-gated and fully audit-trailed, per platform policy — you'll verify ownership before cloning any voice.",
  },
  {
    k: ["hello", "hi", "hey", "yo"],
    t: "Hey! Great to see you. Want to brainstorm a story, generate some art, or explore the Marketplace?",
  },
  {
    k: ["help", "what can you"],
    t: "I can help across the whole platform: draft scripts and stories, generate images and voices, find marketplace assets, explain your billing, and remember your projects between sessions. What are we creating today?",
  },
  {
    k: ["owner", "admin", "revenue", "dashboard"],
    t: "Owner surfaces are role-gated — if you sign in with the owner account you'll get the full Control Center with revenue, withdrawals and analytics.",
  },
];

const lyraFallback = [
  "Interesting — let me think about that the way your creative partner would. Tell me a bit more and I'll draft something we can refine together.",
  "Got it. I can turn that into a script, an image prompt, or a voiceover — which direction feels right?",
  "Love that idea. Want me to expand it into a full concept with a title, hook, and outline?",
];

/** Mock Gody brain: keyword routing + fallbacks, mirroring the prototype. */
export function lyraReply(input: string): string {
  const q = input.toLowerCase();
  for (const r of lyraRules) {
    if (r.k.some((k) => q.includes(k))) return r.t;
  }
  return lyraFallback[Math.floor(Math.random() * lyraFallback.length)];
}

/* ---------- studios ---------- */
export interface Studio {
  id: string;
  name: string;
  desc: string;
  live: boolean;
  phase?: string;
}

export const studios: Studio[] = [
  { id: "text", name: "Text Studio", desc: "Stories, scripts, posts & prompts", live: true },
  { id: "image", name: "Image Studio", desc: "Art, posters & thumbnails", live: true },
  { id: "music", name: "Music Studio", desc: "Loops, scores & soundtracks", live: true },
  { id: "voice", name: "Voice Studio", desc: "Voiceovers & cloning (consent-gated)", live: true },
  { id: "audiobook", name: "Audiobook Studio", desc: "Narrated chapters & podcasts", live: true },
  { id: "avatar", name: "Avatar Studio", desc: "Build & customize your AI avatar", live: true },
  { id: "video", name: "Video Studio", desc: "Full video generation", live: false, phase: "Phase 3" },
];

/* ---------- marketplace ---------- */
export interface Product {
  id: string;
  name: string;
  cat: string;
  price: number;
  rating: number;
  sales: string;
  emoji: string;
  grad: string;
  desc: string;
}

export const marketplace: Product[] = [
  { id: "m1", name: "Nebula Character Pack", cat: "Characters", price: 29, rating: 4.9, sales: "12.4K", emoji: "👩‍🚀", grad: "linear-gradient(135deg,#1e1b4b,#7c3aed)", desc: "12 sci-fi characters with full backstories, dialogue packs and expressions." },
  { id: "m2", name: "Velvet Voice — Female", cat: "Voices", price: 19, rating: 4.8, sales: "8.1K", emoji: "🎙️", grad: "linear-gradient(135deg,#0e7490,#22d3ee)", desc: "Warm cinematic female voice. 4 tones, 32 languages." },
  { id: "m3", name: "Galaxy Avatar Bundle", cat: "Avatar Packs", price: 39, rating: 5.0, sales: "21.7K", emoji: "🌌", grad: "linear-gradient(135deg,#4c1d95,#e879f9)", desc: "25 cosmic avatar skins + animated idle loops." },
  { id: "m4", name: "Neon City Backgrounds", cat: "Backgrounds", price: 14, rating: 4.7, sales: "6.3K", emoji: "🌃", grad: "linear-gradient(135deg,#111827,#f59e0b)", desc: "40 ultra-wide neon cityscapes, 8K, commercial license." },
  { id: "m5", name: "Viral Shorts Templates", cat: "Templates", price: 24, rating: 4.9, sales: "15.9K", emoji: "🎬", grad: "linear-gradient(135deg,#7f1d1d,#ef4444)", desc: "60 hook-tested short-form templates with captions & timing." },
  { id: "m6", name: "Oracle Voice — Male", cat: "Voices", price: 19, rating: 4.8, sales: "7.2K", emoji: "🎧", grad: "linear-gradient(135deg,#064e3b,#34d399)", desc: "Deep narrator voice. Ideal for audiobooks & docs." },
  { id: "m7", name: "Fantasy Realms Pack", cat: "Characters", price: 34, rating: 4.9, sales: "9.8K", emoji: "🧝", grad: "linear-gradient(135deg,#1c1917,#a16207)", desc: "10 fantasy heroes with quests, lore and companion dialogue." },
  { id: "m8", name: "Studio Lighting LUTs", cat: "Templates", price: 12, rating: 4.6, sales: "4.1K", emoji: "💡", grad: "linear-gradient(135deg,#312e81,#818cf8)", desc: "35 cinematic color grades for AI-generated video." },
];

export const marketplaceCats = ["All", "Characters", "Voices", "Avatar Packs", "Backgrounds", "Templates"];

/* ---------- messaging / notifications ---------- */
export interface ChatMsg {
  me: boolean;
  text: string;
  time: string;
}

export interface Conversation {
  id: string;
  name: string;
  initials: string;
  preview: string;
  time: string;
  unread: number;
  msgs: ChatMsg[];
}

export const conversations: Conversation[] = [
  {
    id: "c1",
    name: "Maya Chen",
    initials: "MC",
    preview: "That storyboard was insane 🔥",
    time: "12m",
    unread: 2,
    msgs: [
      { me: false, text: "Hey! Saw your post about the video studio", time: "12:04" },
      { me: true, text: "Thanks! The animatic export is so smooth", time: "12:06" },
      { me: false, text: "That storyboard was insane 🔥", time: "12:09" },
    ],
  },
  {
    id: "c2",
    name: "Studio Orion",
    initials: "SO",
    preview: "Your template bundle is ready",
    time: "1h",
    unread: 0,
    msgs: [{ me: false, text: "Your template bundle is ready for download", time: "11:02" }],
  },
  {
    id: "c3",
    name: "Zara Ahmed",
    initials: "ZA",
    preview: "Let's collab on the voice pack",
    time: "3h",
    unread: 0,
    msgs: [
      { me: false, text: "Let's collab on the voice pack sometime?", time: "09:40" },
      { me: true, text: "Absolutely — sending you ideas tonight", time: "09:55" },
    ],
  },
];

export interface AppNotification {
  id: string;
  icon: string;
  text: string;
  time: string;
  unread: boolean;
}

export const notifications: AppNotification[] = [
  { id: "n1", icon: "heart", text: "<b>Maya Chen</b> and 41 others liked your post", time: "18m", unread: true },
  { id: "n2", icon: "user", text: "<b>Leo Park</b> started following you", time: "1h", unread: true },
  { id: "n3", icon: "zap", text: "Your Image Studio render <b>“Neon Harbor”</b> finished", time: "3h", unread: false },
  { id: "n4", icon: "bag", text: "<b>Galaxy Avatar Bundle</b> is 20% off this week", time: "1d", unread: false },
  { id: "n5", icon: "card", text: "Trial reminder: 2 days left on your free trial", time: "1d", unread: false },
];

/* ---------- billing ---------- */
/* Two-tier model (Dec 7, 2026 override). Canonical definitions
   live in lib/tiers.ts; this mock mirrors them for demo pages
   that still read from mock data. */
export const plan = {
  name: "Creator",
  price: 10,
  cycle: "per month",
  trialDays: 7,
  features: [
    "Every studio — TV, video, audiobook, CGI & 3D, games, app builder",
    "Avatar assistant with long-term memory",
    "Full Marketplace access",
    "Priority generation queue",
    "Commercial license on everything you make",
    "Cancel anytime",
  ],
};

export const starterPlan = {
  name: "Starter",
  price: 5,
  cycle: "per month",
  trialDays: 7,
  features: [
    "Story, Image, Music, Voice (basic) & Comic studios",
    "Character Forge — up to 5 characters",
    "World Maker — 1 world",
    "Project Library — up to 10 projects",
    "Social Network — post, react, follow",
    "Cancel anytime",
  ],
};

export const invoices = [
  { id: "INV-2081", date: "2026-09-01", desc: "Creator — September", amount: 10.0, status: "Paid" },
  { id: "INV-2014", date: "2026-08-01", desc: "Creator — August", amount: 10.0, status: "Paid" },
  { id: "INV-1947", date: "2026-07-01", desc: "Starter — July", amount: 5.0, status: "Paid" },
];

/* ---------- owner: finance ---------- */
export const finance = {
  balance: 48210.55,
  pending: 3120.4,
  lifetime: 312480.9,
  mrr: 18420,
  churn: 2.1,
  revenueSeries: [8200, 9400, 8800, 10200, 11500, 10900, 12800, 13600, 14200, 15800, 16900, 18420],
  revenueLabels: ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep"],
  streams: [
    { name: "Subscriptions", pct: 62, amount: 194130.76, color: "#8b5cf6" },
    { name: "Marketplace", pct: 26, amount: 81245.03, color: "#22d3ee" },
    { name: "Ad commissions", pct: 12, amount: 37485.11, color: "#fbbf24" },
  ],
  revenueRows: [
    { id: "txn_90121", date: "2026-09-26", source: "Subscriptions", desc: "Creator renewals (batch)", amount: 2840.0, status: "Settled" },
    { id: "txn_90118", date: "2026-09-25", source: "Marketplace", desc: "Galaxy Avatar Bundle × 214", amount: 6684.4, status: "Settled" },
    { id: "txn_90102", date: "2026-09-24", source: "Ad commissions", desc: "Q3 partner payout", amount: 1920.55, status: "Settled" },
    { id: "txn_90087", date: "2026-09-23", source: "Marketplace", desc: "Nebula Character Pack × 96", amount: 2227.2, status: "Settled" },
    { id: "txn_90064", date: "2026-09-22", source: "Subscriptions", desc: "New signups (148)", amount: 2812.0, status: "Pending" },
    { id: "txn_90051", date: "2026-09-21", source: "Marketplace", desc: "Viral Shorts Templates × 61", amount: 1171.2, status: "Pending" },
  ],
  withdrawals: [
    { id: "wd_4412", date: "2026-09-12", dest: "Stripe business account", amount: 12000.0, status: "Completed" },
    { id: "wd_4389", date: "2026-08-28", dest: "Business debit card ••••8365", amount: 8500.0, status: "Completed" },
    { id: "wd_4355", date: "2026-08-09", dest: "Reinvestment pool", amount: 5000.0, status: "Completed" },
    { id: "wd_4331", date: "2026-07-22", dest: "Stripe business account", amount: 15000.0, status: "Completed" },
  ],
  payouts: [
    { id: "po1", label: "Stripe business account", detail: "Daily settlement · card ••••8365", def: true },
    { id: "po2", label: "Business debit card", detail: "Stripe Instant Payout · ••••8365", def: false },
    { id: "po3", label: "Reinvestment pool", detail: "Platform growth fund", def: false },
  ],
};

/* ---------- owner: analytics ---------- */
export const analytics = {
  usersSeries: [1200, 1850, 2400, 3100, 3900, 4700, 5600, 6800, 7900, 9100, 10400, 11800],
  engagementSeries: [42, 45, 44, 51, 55, 53, 60, 63, 61, 68, 71, 74],
  convSeries: [3.1, 3.4, 3.2, 3.8, 4.1, 3.9, 4.4, 4.7, 4.5, 5.0, 5.3, 5.6],
  dau: [820, 940, 880, 1020, 1150, 1090, 1240, 1310, 1290, 1420, 1510, 1480, 1620, 1710],
  dauLabels: ["12", "13", "14", "15", "16", "17", "18", "19", "20", "21", "22", "23", "24", "25"],
  topContent: [
    { name: "Galaxy Avatar Bundle", sales: "21.7K", rev: "$678K" },
    { name: "Viral Shorts Templates", sales: "15.9K", rev: "$305K" },
    { name: "Nebula Character Pack", sales: "12.4K", rev: "$287K" },
  ],
};

/* ---------- owner: users ---------- */
export interface PlatformUser {
  id: string;
  name: string;
  initials: string;
  plan: string;
  status: string;
  joined: string;
  spend: number;
  country: string;
}

export const platformUsers: PlatformUser[] = [
  { id: "u2", name: "Maya Chen", initials: "MC", plan: "pro", status: "active", joined: "2026-07-02", spend: 228, country: "US" },
  { id: "u3", name: "Leo Park", initials: "LP", plan: "trial", status: "active", joined: "2026-09-10", spend: 0, country: "KR" },
  { id: "u4", name: "Sofia Marino", initials: "SM", plan: "pro", status: "active", joined: "2026-06-21", spend: 412, country: "IT" },
  { id: "u5", name: "Devon Cole", initials: "DC", plan: "free", status: "suspended", joined: "2026-05-30", spend: 0, country: "US" },
  { id: "u6", name: "Aria Novak", initials: "AN", plan: "pro", status: "active", joined: "2026-08-02", spend: 187, country: "DE" },
  { id: "u7", name: "Kai Tanaka", initials: "KT", plan: "trial", status: "active", joined: "2026-09-18", spend: 0, country: "JP" },
  { id: "u8", name: "Zara Ahmed", initials: "ZA", plan: "pro", status: "active", joined: "2026-04-11", spend: 530, country: "AE" },
];

/* ---------- owner: agents ---------- */
export interface Agent {
  id: string;
  name: string;
  role: string;
  status: string;
  tasks: number;
  uptime: string;
}

export const agents: Agent[] = [
  { id: "ag_ops", name: "Ops Orchestrator", role: "Task routing & scheduling", status: "running", tasks: 34, uptime: "99.98%" },
  { id: "ag_mod", name: "Sentinel", role: "Content moderation", status: "running", tasks: 128, uptime: "99.95%" },
  { id: "ag_growth", name: "Growth Analyst", role: "Metrics & experiments", status: "running", tasks: 12, uptime: "99.91%" },
  { id: "ag_support", name: "Concierge", role: "User support triage", status: "paused", tasks: 0, uptime: "99.87%" },
  { id: "ag_finance", name: "Ledger Keeper", role: "Revenue reconciliation", status: "running", tasks: 8, uptime: "100%" },
  { id: "ag_studio", name: "Studio Hand", role: "Render queue management", status: "running", tasks: 56, uptime: "99.93%" },
];

export const taskQueue = [
  { id: "tq1", agent: "Sentinel", task: "Review flagged livestream #8841", pri: "High", status: "Queued" },
  { id: "tq2", agent: "Studio Hand", task: "Batch render: 240 avatar thumbnails", pri: "Medium", status: "Running" },
  { id: "tq3", agent: "Growth Analyst", task: "Weekly cohort report", pri: "Low", status: "Queued" },
  { id: "tq4", agent: "Ledger Keeper", task: "Reconcile Stripe ↔ ledger (Sep)", pri: "High", status: "Running" },
  { id: "tq5", agent: "Ops Orchestrator", task: "Deploy feature flag rollout: voice-v2", pri: "Medium", status: "Queued" },
];

/* ---------- owner: moderation & approvals ---------- */
export const moderation = [
  { id: "mod1", type: "Post", reporter: "Auto-flag", target: "“Free crypto” spam thread", reason: "Spam / scam", severity: "High", time: "12m" },
  { id: "mod2", type: "Image", reporter: "User report", target: "Avatar render #77120", reason: "Possible impersonation", severity: "Medium", time: "44m" },
  { id: "mod3", type: "Comment", reporter: "User report", target: "Comment on p_99102", reason: "Harassment", severity: "High", time: "1h" },
  { id: "mod4", type: "Voice", reporter: "User report", target: "Clone request: public figure", reason: "Consent review needed", severity: "High", time: "2h" },
];

export const approvals = [
  { id: "ap1", title: "Payout rail: enable bank transfers", by: "Ledger Keeper", risk: "High", detail: "Enables owner withdrawals to Chase ••••4471 via compliant bank rail. Requires MFA confirmation.", time: "2h" },
  { id: "ap2", title: "Agent action: bulk DM campaign (5,000 users)", by: "Growth Analyst", risk: "Medium", detail: "Re-engagement campaign for dormant trial users. Draft copy attached for review.", time: "5h" },
  { id: "ap3", title: "Marketplace publish: “Oracle Voice — Male”", by: "Studio Hand", risk: "Low", detail: "Voice pack passed QA and consent audit. Ready for storefront.", time: "1d" },
  { id: "ap4", title: "Code change: rollout voice-v2 to 25%", by: "Ops Orchestrator", risk: "Medium", detail: "Approval-gated deploy per policy. Canary metrics look green.", time: "1d" },
];

/* ---------- owner: flags & settings ---------- */
export const flags = [
  { id: "f_voice2", name: "Voice pipeline v2", desc: "Next-gen TTS with lower latency", on: true },
  { id: "f_video_beta", name: "Video Studio beta", desc: "Phase 3 video generation for 5% of users", on: false },
  { id: "f_social", name: "Social feed ranking v3", desc: "New relevance model for Home feed", on: true },
  { id: "f_ugc", name: "User seller accounts", desc: "Marketplace selling (deferred to later phase)", on: false },
  { id: "f_mfa", name: "Mandatory owner MFA", desc: "Require MFA on all owner sessions", on: true },
  { id: "f_tv", name: "TV app", desc: "Big-screen experience (later phase)", on: false },
];

export const platformSettings = {
  platformName: "Magic of AI",
  supportEmail: "support@magicofai.app",
  trialDays: 7,
  starterPrice: 5,
  creatorPrice: 10,
  maintenance: false,
  signupOpen: true,
};

/* ---------- helpers ---------- */
export const money = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD" });

export const initialsBg = (initials: string) => {
  const hues = [265, 200, 320, 25, 160, 230, 290, 350];
  const h = hues[initials.charCodeAt(0) % hues.length];
  return `linear-gradient(135deg, hsl(${h},70%,45%), hsl(${(h + 40) % 360},80%,60%))`;
};
