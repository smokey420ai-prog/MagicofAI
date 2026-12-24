/* Summon Manual + Rules/Regulations + Details Manual (Dec 24, 2026).
 * Public-safe: no owner workforce/brain/finances/users/keys/internals.
 * Accurate to live rules: 1,000,153 base planets, tiers/packs,
 * allowances, no refunds, Theater, home galaxy 15/3/2, 90/10. */
export interface ManualChapter {
  id: string; title: string; icon: string; body: string[];
}

export const MANUAL_VERSION = "Summon Manual v3 · Dec 24, 2026 (v35 keyless free AI everywhere + 4K HD detail — zero new keys)";

export const MANUAL_CHAPTERS: ManualChapter[] = [
  {
    id: "summoning", icon: "✨", title: "Summoning Magic of AI — the three phrases",
    body: [
      "Say ANY ONE of these three phrases — all three work equally: 1) “I summon Magic of AI”  2) “Magic of AI, I summon you”  3) “Magic of AI summon”.",
      "How: open the app, tap the ✨ Summon · 🎙️ Voice button, allow the microphone, then say a phrase. Gody appears with a summoning glow and listens. You can add your command in the same breath: “Magic of AI summon, open planets.”",
      "Then command anything: “open planets”, “search wizard”, “open magic theater”, “walk forward”, “run left”, “stop”, “go to the market”, “pick up the crystal”, “drop it”, “talk to her”, “companion follow me / fetch / stay / scout / guard / dance”, “buy credits” (opens the Credit Pack Store only), “help”, “mute”.",
      "Practice: tap 🎙️ Practice summoning in the voice panel, or use the Summon Test in this manual (voice or typed). Replay the tutorial anytime from the voice panel or this chapter.",
      "Privacy & safety: listening runs ONLY while the app is open and you enabled the mic, with a visible 🔴 indicator and captions. Nothing is recorded or kept. Say “mute” or tap stop anytime; revoke mic permission in your browser/phone settings anytime. Typed commands, touch, keyboard and controller always work instead — voice is never required.",
      "False triggers: both “summon” AND “Magic of AI” must be said as a phrase — saying “summon” or “magic” alone does nothing.",
      "Honest phone limit: a web/PWA cannot wake-word pop up from a locked phone or listen in the background. Install the app (home-screen icon + long-press shortcuts: Planets, Move Avatar, Magic Theater, Credits), and if your phone assistant/shortcuts app supports it, make a shortcut phrase that opens Magic of AI — then summon inside. Your sign-in is saved securely on your device (session cookie up to 7 days, password never stored in the app), so opening it logs you back in instantly while valid.",
      "Voice NEVER buys, pays, withdraws, deletes, or moves money. Purchases always need your on-screen confirm; consequential actions always confirm on screen.",
    ],
  },
  {
    id: "planets", icon: "🪐", title: "Planets & the Multiverse",
    body: [
      "Exactly 1,000,153 base planets + James-published additions: 250,153 app/tool + 250,000 movie + 250,000 game + 250,000 TV (including 80,000 original TV Cartoon Planets). 48 genre tags (comedy, horror, fantasy, sci-fi, romance…), 26,000 Horror Planets with intensity labels and reduced-scares/exit, 80 skills.",
      "Browse/search/preview free at Planet Browser. Entering a new planet counts toward your monthly planet allowance; revisits and favorites never recount. Every planet has citizens with brains and living faces, characters, a main quest + side quest + citizen mini-quests, a mini-game, and its own Credit Pack Store.",
      "Every quest tells a little story feeding the Three Hidden Moons mystery — clues and echoes everywhere, locations never sold or pay-to-win.",
    ],
  },
  {
    id: "theater", icon: "🎬", title: "Magic Theater Planet",
    body: [
      "Watch legally-free movies/TV (public domain + Creative Commons open movies, source/license/attribution and true resolution on every title — 4K only where the source truly offers 2160p), Magic Originals, Agent Premieres (theater agents auto-make and auto-publish originals after automated rights/moderation/quality gates), and User Premieres.",
      "Publish a movie/TV show you made and it automatically appears on Magic Theater Planet + Starwire for everyone. You keep ownership; free watch or credit ticket — monetized watch pays 90% creator / 10% James. Downloads only where the license or creator permits.",
      "Your Private Screening Room saves your own movies/TV on your phone to watch anytime: resume, speed, captions, picture-in-picture, download back, delete. Private by default.",
      "Watch session 1 credit or the creator ticket shown first, success-only; browsing/previews free. Report/block apply; horror classics are labelled opt-in scary.",
      "Free Classics now include classic TV too (public-domain episodes checked one by one — a series is never assumed free just because some episodes are). Magic Originals playable count and true resolutions are shown on the planet; the 2160p frame-proof button renders a real 3840×2160 frame on your device, but a title earns a 4K badge only after a verified 2160p full stream — upscales and frame proofs are labelled, never badged native 4K.",
      "Free Networks hub: Tubi, The Roku Channel, Pluto TV, Plex, Xumo Play, Sling Freestream, Prime Video free section, PBS, Kanopy/hoopla (library card), Samsung TV Plus and LG Channels are official launch handoffs — free to launch, ads/account/region shown before you tap, and their licensed movies/TV play on their own players. We never copy, scrape, restream, strip ads, or bypass DRM/geo/account walls, and we never ask for your network passwords. Crackle is not listed because it shut down. Inside Theater you watch the legal public-domain/CC catalog, Magic Originals, agent premieres, user premieres, and your own media.",
      "You can also walk Magic Theater Planet itself: avatar + companion movement, living-face citizens, collectibles and the Keeper, same controls as every planet.",
    ],
  },
  {
    id: "avatar", icon: "🧑‍🚀", title: "Avatar, companion, living faces & movement",
    body: [
      "Move like a human: walk/run/turn/stop, pick up/carry/drop/use objects, talk to characters — by voice (“walk forward”, “pick up the crystal”), touch (tap-to-move + joystick), keyboard (WASD/arrows, Shift run, E/Q/T), or controller/gamepad. Reduced-motion teleport option included. Basic movement/navigation is free; meaningful actions (collect quest items, talk, generate) show their credit cost first and charge only on success.",
      "Command your companion by voice/touch/buttons: follow, stay, come here, fetch, scout, guard, dance, talk, help with the quest.",
      "Every planet page now has its own walkable scene — seeded districts, places, obstacles, collectibles, living-face citizens with names/roles/expressions, and a Keeper who talks about that planet's story. Cartoon, horror, movie, game, TV and app/tool planets each look and feel different; far crowds simplify for phone performance (LOD).",
      "Finer detail everywhere (v31): every walkable scene layers foreground props, lit-window buildings, parallax ridges, winding paths, drifting particles, ground textures, lighting, weather and labelled soundscapes — unique per place, scaling to your phone, still under reduced-motion. Tap “Finer detail here” under any scene for its ground/light/weather/sound/signage notes.",
      "Flagships are walkable too: Magic Pot World academy plaza, Team Magic Avenge sky-city, Magic Royale lobby island, Starwire Mega-Screen Plaza, Oracle Lantern Library of Web, your Home Galaxy meadow, the Ship Dock, Creator Studios, Starquest Nexus and My Realm each have their own cast of living-face citizens, keeper, collectibles and companion commands — same voice/touch/keys/controller controls as every planet.",
      "Living faces everywhere: avatar, companion, characters and citizens show distinct features and expressions matching personality, feelings and actions; mouths move when talking (lip-sync + captions); even silent, they blink, breathe and glance like humans. Near characters animate fully, far crowds simplify — performance scales to your phone. No camera or biometric emotion reading.",
    ],
  },
  {
    id: "quests", icon: "⚔️", title: "Quests, stories & difficulty",
    body: [
      "Every planet has a different, longer storyline: an 8-chapter main story (prologue, arrival, rising trouble, what the citizens knew, midpoint twist, your choice, climax, resolution and epilogue), a 5-beat side-quest little story, richer 4-beat citizen mini-quest stories for every citizen, emergent encounters and a rival arc — all feeding the Three Hidden Moons. Reading the story preview is free; playing quests/mini-quests costs credits shown first, success-only. Story characters talk speech-to-speech with captions and text fallback (1 credit/message shown first, success-only, owner free).",
      "Difficulty from Gentle to Mythic—Extremely Difficult (optional), with checkpoints, free hints and accessibility alternatives. No pay-to-win, ever. Game planets are epic multi-zone adventures; opponents are labelled AI bots unless real players are truly present.",
    ],
  },
  {
    id: "keyless-ai", icon: "🔑🚫", title: "Keyless free AI everywhere — no keys to put in",
    body: [
      "Magic of AI Multiverse runs on free AI systems from all over the internet with NO new keys for James to put in: keyless hosted lanes (Kilo anonymous free models, Pollinations Classic text/image), keyless search/stock floors (Wikipedia, Hacker News, Openverse/Wikimedia/NASA/Internet Archive with licence + attribution), browser speech, and Magic's own on-device CPU AI on every planet (summary, keywords, mood, readability — nothing uploaded, works offline).",
      "Other AI besides Google first: existing Cloudflare/OpenRouter lanes, then keyless lanes, and Google Gemini only as a labelled last fallback — never the default or sole brain. App sign-in is Magic email/password, never Google sign-in.",
      "Honest keyless limits: shared per-IP quotas (Pollinations about 1 request per 45 seconds, ~100 replies/day; Kilo ~100-200/hour), slower answers, smaller models, small logo on keyless images, and some keyless lanes may log prompts upstream — so private data, passwords, keys and owner/financial information are NEVER sent to them. Planet/story/tool content only.",
      "Reliability: multi-lane router with health checks, quota/circuit-breaker fallthrough and degraded labels. If a lane is down or rate-limited, the next lane or the deterministic on-device CPU fallback answers, labelled as what it is. Failed AI actions are never charged; credits show first and charge only on success, owner James always free. Nothing is faked — stub/deterministic/keyless/key-pending states are labelled in the Provider Health panel on Oracle Lantern/search.",
      "Rejected, never routed: trial/card/top-up/metered lanes dressed as free (Cerebras trial-after-card, AIHubMix top-up unlock, Soniox metered, Cohere trial non-commercial, ad-funded and research-logging lanes), plus Groq/SambaNova/NVIDIA-direct/Pexels/Freesound/DeepL which James skipped. Hosted music/photoreal-video free plans ban commercial use, so inside Magic you get Nebula Songforge CPU music (no singing claimed) and Starframe animated video, with launch-only directory planets labelled — never claimed as integrated.",
      "Earlier verified keys remain an optional prior queue only: the app is fully functional without pasting anything new. Brave prepay stays $0 with auto-reload off; nothing ever tops up or spends without James's explicit approval.",
    ],
  },
  {
    id: "hd-detail", icon: "🖼️", title: "4K HD detail — what the labels really mean",
    body: [
      "Resolution-independent detail everywhere: planet heroes, character/citizen portraits, scenes, ships and Theater art are layered SVG/CPU artwork (nebula, continents, city lights, texture, parallax, atmosphere rim, material sheen) that stays crisp at any zoom. Your phone screen shows it at its own resolution — we never claim your screen itself is 4K.",
      "Rendered 3840×2160: the 4K HD poster export on every planet (and Theater frame proofs / studio exports) renders real measured pixels on your device CPU and shows the measured dimensions before download. A poster or frame proof is not a native-4K film badge.",
      "Native 4K badge: only a verified full 2160p source, render or stream earns it (today exactly the titles labelled TRUE 4K in Magic Theater Planet). AI-enhanced/upscaled and HD are labelled separately with true resolution/bitrate where known — never dressed up as native 4K. Magic Originals target a 2160p master with adaptive renditions; until a title's full 2160p stream is verified, true HD plays and the badge waits.",
      "Adaptive LOD for phones: render tiers 480/720/1080 are picked from your device power, data-saver and battery so detail never janks; 2160 is your explicit export choice. Reduced-motion, contrast, captions/text descriptions and 44px targets apply at every tier. Poster export is 1 credit shown first, success-only, owner free; previews are free.",
    ],
  },
  {
    id: "credits", icon: "💎", title: "Credits, tiers, trial & allowances",
    body: [
      "Tiers: Starter $5/mo (1,000 planets/mo, 500 credits) · Creator $10 (5,000, 1,500) · Pro $20 (15,000, 4,000) · Studio $50 (30,000, 10,000) · Universe $70 (45,000, 15,000) · Multiverse $100 (all current + future planets, 30,000). Higher tiers pay fewer credits per action.",
      "7-day trial = Universe (45,000 allowance + 15,000 credits), then the account locks until a subscription is paid. Locked accounts keep their data frozen and can renew, export, or delete.",
      "Credit packs: 500/$3 · 1,000/$5 · 3,000/$10 · 5,000/$15 · 10,000/$25 · 25,000/$50 · 50,000/$90 · 75,000/$125 · 100,000/$160 · 200,000/$300 — in the Credit Pack Store on every planet/world. Packs refill credits only; they never raise planet allowance. Prices exclude tax (Stripe calculates/collects/remits it). Credits have no cash value.",
      "EVERYTHING costs credits other than for James, the owner, who is always free and unlimited. The only free exceptions, labelled plainly: sign-in/register/reset, browsing/search/previews before entering, pricing/FAQ/legal/manual viewing, your own balance/account/library viewing, checkout itself, support, report/block/safety, export/delete your own data, basic movement/navigation/accessibility, ambient citizen life and living faces, presence/chat/emotes/likes/comments, favorites/revisits/home-galaxy visits, and the Free Networks launch click to the official network (their content is free/ad-supported there; watching inside Magic Theater Planet costs credits). Entering planets, travel, search with sources, chat, talking to characters/citizens, quests, mini-quests, mini-games, Royale matches, generating, creating, publishing, listing, watching/downloading inside Theater, and tool runs all cost credits. Costs show before you act, charge only on real success/handoff, higher tiers pay less (minimum 1); failed/cancelled/blocked actions are never charged, and insufficient credits opens the current world Credit Pack Store.",
    ],
  },
  {
    id: "rules", icon: "📜", title: "Rules & Regulations (plain language)",
    body: [
      "NO REFUNDS: all sales are final across the app/website — subscriptions, credit packs, tickets, marketplace sales — disclosed before purchase. Failed generations/actions are simply not charged. Banks and law can still force chargebacks; fraud/unauthorized/duplicate erroneous charges are handled per law and Stripe rules.",
      "Be original: publish only what you made or have rights to. No copyrighted films/music/art, no franchise copies, no other people's uploads, no piracy links. Theater/marketplace items pass moderation/rights gates; reports can hold items for review; takedown/appeal applies.",
      "Marketplace one-of-one: published items are unique originals — no copies. Buying transfers ownership to the buyer (seller loses use/control, attribution remains); buyer may resell the same original. App/website + monetized media sales: 90% creator / 10% James. Non-app unique credit sales: 100% to seller.",
      "Home galaxy: invite-only, 15 planets max, host builds max 3, each invited friend max 2, host approves placement. Personal planets never inflate the main 1,000,153 count. Only James can add main Multiverse planets/features/skills; everyone else can submit proposals.",
      "Safety: block makes you invisible to each other everywhere (it never bans or restricts the other account). Report is always free. Content ratings/age labels on media; horror is opt-in with reduced-scares and instant exit. No harassment, impersonation, face-swap, or real-person likeness abuse.",
      "Accounts: Magic of AI's own email+password sign-in. Saved sign-in on your device only while the session is valid; sign out anytime. Never share your password — we never ask for it in chat or voice.",
      "Full legal text: Terms, Privacy, Refunds (no-refund policy), and Creator Commission pages linked in the footer govern; this manual is the plain-language guide. Manual version/date shown at top; Gody answers from these chapters and cites the section.",
    ],
  },
  {
    id: "accessibility", icon: "♿", title: "Accessibility & performance",
    body: [
      "Captions/transcripts for speech and Theater titles, expression labels for screen readers, keyboard + touch + controller + typed alternatives to voice, reduced-motion and data-saver scaling, device-power graphics scaling, 44px touch targets, no autoplay audio, no flashing hazards.",
      "CPU-powered and cloud-based — no GPU or special hardware needed. Graphics/detail scale to your phone; far citizens simplify so performance stays smooth.",
    ],
  },
  {
    id: "support", icon: "🛟", title: "Help & support",
    body: [
      "Ask Gody (say “Magic of AI summon, help”), search this manual, or use Support in the app. Report/block are free and instant. If a feature is key-pending, on-device, or in production, the app labels it honestly — nothing is faked.",
      "Troubleshooting summoning: check mic permission, speak one full phrase (“I summon Magic of AI”), keep the app open/foreground, or type the phrase in the voice box to test. Browser without speech recognition? Typed commands + touch/keys/controller still do everything.",
    ],
  },
];
