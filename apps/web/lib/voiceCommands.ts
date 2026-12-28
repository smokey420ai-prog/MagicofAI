/* Whole-app voice command parser (Dec 23, 2026, James: avatar +
 * companion movement by voice/touch/controller, whole app voice
 * activated). Pure + deterministic so it can be unit-tested.
 *
 * Safety rules baked into the parser:
 * - Voice NEVER buys, pays, withdraws, deletes, or moves money.
 *   "Buy credits" only OPENS the Credit Pack Store / credits page;
 *   the purchase itself always needs an explicit on-screen confirm
 *   through Stripe checkout. Withdrawals/finances are refused here
 *   entirely (Sovereign + passkey only, never voice).
 * - Navigation/preview is free; entering planets and meaningful
 *   actions keep their normal shown-first credit costs.
 * - Listening only starts after the user taps/enables the mic in
 *   the open app. A web/PWA cannot wake-word launch from a locked
 *   phone or background — the UI says so honestly. */

export type VoiceCommand =
  | { kind: "summon"; label: string; remainder: string }
  | { kind: "move"; dx: number; dy: number; run: boolean; label: string }
  | { kind: "stop"; label: string }
  | { kind: "goto"; place: string; label: string }
  | { kind: "pickup"; label: string }
  | { kind: "drop"; label: string }
  | { kind: "talk"; label: string }
  | { kind: "companion"; action: CompanionAction; label: string }
  | { kind: "navigate"; route: string; label: string }
  | { kind: "open-store"; route: string; label: string }
  | { kind: "search"; query: string; route: string; label: string }
  | { kind: "help"; label: string }
  | { kind: "mute"; label: string }
  | { kind: "refused-money"; label: string }
  | { kind: "unknown"; label: string };

export type CompanionAction =
  | "follow" | "stay" | "come" | "fetch" | "scout" | "guard"
  | "emote" | "talk" | "help-quest";

export const VOICE_ROUTES: Record<string, { route: string; label: string }> = {
  "planets": { route: "/planets", label: "Planet Browser" },
  "planet browser": { route: "/planets", label: "Planet Browser" },
  "marketplace": { route: "/marketplace", label: "Marketplace" },
  "home galaxy": { route: "/my-galaxy", label: "My Home Galaxy" },
  "my galaxy": { route: "/my-galaxy", label: "My Home Galaxy" },
  "avatar": { route: "/avatar-creator#movement", label: "Avatar & Companion movement" },
  "avatar creator": { route: "/avatar-creator", label: "Avatar Creator" },
  "companion": { route: "/avatar-creator#movement", label: "Avatar & Companion movement" },
  "ship": { route: "/ship-ai", label: "Ship AI" },
  "spaceship": { route: "/ship-ai", label: "Ship AI" },
  "starwire": { route: "/starwire", label: "Starwire Prime" },
  "magic theater": { route: "/magic-theater-planet", label: "Magic Theater Planet" },
  "theater planet": { route: "/magic-theater-planet", label: "Magic Theater Planet" },
  "movie theater": { route: "/magic-theater-planet", label: "Magic Theater Planet" },
  "oracle": { route: "/search-planet", label: "Oracle Lantern" },
  "search planet": { route: "/search-planet", label: "Oracle Lantern" },
  "magic pot": { route: "/magic-pot-world", label: "Magic Pot World" },
  "storybook crown": { route: "/storybook-crown-kingdom", label: "Storybook Crown Kingdom" },
  "moonrise adventure": { route: "/moonrise-adventure-isles", label: "Moonrise Adventure Isles" },
  "heartlight vale": { route: "/heartlight-animation-vale", label: "Heartlight Animation Vale" },
  "starshield champions": { route: "/starshield-champions-city", label: "Starshield Champions City" },
  "nightbanner guardians": { route: "/nightbanner-guardians-metropolis", label: "Nightbanner Guardians Metropolis" },
  "aurelion empyrean": { route: "/aurelion-empyrean", label: "Aurelion Empyrean (Heaven Planet)" },
  "heaven planet": { route: "/aurelion-empyrean", label: "Aurelion Empyrean (Heaven Planet)" },
  "emberfall abyss": { route: "/emberfall-abyss", label: "Emberfall Abyss (Hell Planet)" },
  "hell planet": { route: "/emberfall-abyss", label: "Emberfall Abyss (Hell Planet)" },
  "valstorm reach": { route: "/valstorm-reach", label: "Valstorm Reach (Northern Gods Planet)" },
  "northern gods planet": { route: "/valstorm-reach", label: "Valstorm Reach (Northern Gods Planet)" },
  "royale": { route: "/magic-royale", label: "Magic Royale AI" },
  "my realm": { route: "/my-realm", label: "My Realm" },
  "network": { route: "/network", label: "Multiverse Network" },
  "multiverse": { route: "/multiverse", label: "Multiverse Map" },
  "starphone": { route: "/starphone", label: "Starphone — avatar phone, friends, calls, map and flight" },
  "my phone": { route: "/starphone", label: "Starphone — avatar phone" },
  "avatar phone": { route: "/starphone", label: "Starphone — avatar phone" },
  "friends": { route: "/starphone?tab=friends", label: "Starphone friends" },
  "my map": { route: "/starphone?tab=map", label: "My personal Multiverse map — unlocked planets and teleport" },
  "personal map": { route: "/starphone?tab=map", label: "My personal Multiverse map" },
  "spaceship flight": { route: "/starphone?tab=flight", label: "Spaceship flight to a new planet" },
  "makers": { route: "/makers", label: "Maker Constellation" },
  "music": { route: "/music", label: "Nebula Songforge" },
  "images": { route: "/images", label: "Nebula Canvas" },
  "videos": { route: "/videos", label: "Starframe Cinema" },
  "credits": { route: "/credits", label: "Credits" },
  "profile": { route: "/profile", label: "Profile" },
  "home": { route: "/home", label: "Home" },
  "gody": { route: "/assistant", label: "Your avatar assistant" },
  "manual": { route: "/manual", label: "Summon Manual" },
  "summon manual": { route: "/manual", label: "Summon Manual" },
  "rules": { route: "/manual#rules", label: "Rules & Regulations" },
  "assistant": { route: "/assistant", label: "Your avatar assistant" },
};

/** The three equal summon phrases (James, Dec 24 2026). Any one
 * activates Voice Command / Gody summoning. Taught in onboarding,
 * signs, settings test, and the Summon Manual (/manual). */
export const SUMMON_PHRASES = [
  "I summon Magic of AI",
  "Magic of AI, I summon you",
  "Magic of AI summon",
] as const;

export const SUMMON_TEACHING =
  "Summon Magic of AI by saying any one of these three phrases: " +
  SUMMON_PHRASES.map((p) => `“${p}”`).join(" · ") +
  " — with the app open and the mic enabled. Then give your command, " +
  "or say it in one breath: “Magic of AI summon, open planets.”";

/** Detect a summon phrase with natural ASR/punctuation variants.
 * False-trigger guard: BOTH "summon" and "magic of ai" (or the
 * Multiverse alias) must be present — "summon" or "magic" alone,
 * or talking ABOUT summoning in a sentence, does not trigger
 * unless it starts with / is the phrase. Returns remainder command. */
export function detectSummon(raw: string): { summoned: boolean; remainder: string } {
  const norm = raw.toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\bmagic of a i\b/g, "magic of ai")
    .replace(/\bmagic of ai multiverse\b/g, "magic of ai")
    .replace(/\s+/g, " ").trim();
  const patterns = [
    /^i summon magic of ai\b\s*(.*)$/,
    /^magic of ai i summon you\b\s*(.*)$/,
    /^magic of ai summon\b\s*(.*)$/,
    /^summon magic of ai\b\s*(.*)$/,
    /^hey magic of ai i summon you\b\s*(.*)$/,
    /^hey i summon magic of ai\b\s*(.*)$/,
  ];
  for (const re of patterns) {
    const m = norm.match(re);
    if (m) return { summoned: true, remainder: (m[1] || "").trim() };
  }
  return { summoned: false, remainder: "" };
}

const MONEY_REFUSAL =
  "Voice never buys, pays, withdraws, or moves money. I can open the Credit Pack Store — purchases always need your on-screen confirm, and withdrawals stay Sovereign + passkey only.";

export function parseVoiceCommand(raw: string): VoiceCommand {
  const summon = detectSummon(raw);
  if (summon.summoned) {
    return { kind: "summon", remainder: summon.remainder,
             label: "✨ Your avatar assistant summoned! Magic of AI is listening — say a command: open planets, walk forward, companion fetch, open magic theater, search wizard, help, or mute. Voice never buys/pays/withdraws." };
  }
  const text = ` ${raw.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim()} `;
  const has = (...phrases: string[]) => phrases.some((p) => text.includes(` ${p} `) || text.includes(` ${p}`));

  if (has("withdraw", "cash out", "send money", "pay now", "confirm purchase",
          "complete purchase", "delete my account", "delete account")) {
    return { kind: "refused-money", label: MONEY_REFUSAL };
  }
  if (has("buy credits", "buy credit", "credit store", "credit pack store",
          "open the store", "open store", "get credits", "more credits")) {
    return { kind: "open-store", route: "/credits",
             label: "Opening Credits — pick a pack and confirm on screen. Voice never completes a purchase." };
  }
  if (has("help", "what can you do", "commands")) {
    return { kind: "help", label: "Summon me anytime with “I summon Magic of AI”, “Magic of AI, I summon you”, or “Magic of AI summon”. Then try: walk forward, run left, stop, go to the market, pick up the crystal, drop it, companion follow me, companion fetch, open planets, call a friend, open my map, teleport to an unlocked planet, fly to a new planet, search wizard, buy credits (opens the store), mute. Teleport/flight/calls confirm on screen with credit cost shown; voice never charges by itself." };
  }
  if (has("mute", "stop listening", "voice off", "quiet")) {
    return { kind: "mute", label: "Voice listening off." };
  }
  if (has("stop", "halt", "stand still")) {
    return { kind: "stop", label: "Stopping." };
  }

  // Starphone (v38): call/map/teleport/flight open the right
  // Starphone tab with the target prefilled — consequential
  // actions always confirm on screen with credit cost shown;
  // voice itself never charges, buys, pays or withdraws.
  const callMatch = text.match(/ call ([a-z0-9 ]+?) $/);
  if (callMatch && !has("call the store", "call credits")) {
    const friend = callMatch[1].trim();
    return { kind: "navigate",
             route: `/starphone?tab=calls&call=${encodeURIComponent(friend)}`,
             label: `Opening Starphone to call ${friend}. Confirm on screen — caller pays 1 credit only if they accept (group 2), owner free. Cross-planet voice goes through the Starphone.` };
  }
  if (has("open my map", "show my map", "my map", "personal map",
          "open map", "show map")) {
    return { kind: "navigate", route: "/starphone?tab=map",
             label: "Opening your personal Multiverse map — unlocked planets teleport through the map; new planets must be flown to by spaceship first. Map viewing is free; teleport 1 credit shown first, owner free." };
  }
  const teleportMatch = text.match(/ teleport to ([a-z0-9 ]+?) $/);
  if (teleportMatch) {
    const destination = teleportMatch[1].trim();
    return { kind: "navigate",
             route: `/starphone?tab=map&teleport=${encodeURIComponent(destination)}`,
             label: `Opening your map for ${destination}. Teleport works only if that planet is unlocked on your map and confirms on screen — 1 credit shown first, success-only, owner free. New planets must be flown to first.` };
  }
  if (has("fly to a new planet", "fly to new planet",
          "spaceship flight", "fly my spaceship",
          "explore a new planet", "new planet flight")) {
    return { kind: "navigate", route: "/starphone?tab=flight",
             label: "Opening spaceship flight — new planets are flown to and explored to unlock them on your map. Flight 1 credit shown first, success-only, owner free." };
  }
  if (has("open starphone", "starphone", "avatar phone", "my phone")) {
    return { kind: "navigate", route: "/starphone",
             label: "Opening your Starphone — friends, voice-to-voice calls across the Multiverse, personal map, teleport, spaceship flight and party co-op." };
  }

  // Companion commands first ("companion fetch" contains no move verb,
  // but "companion come here" must not become avatar movement).
  if (has("companion", "buddy", "pet")) {
    if (has("follow")) return { kind: "companion", action: "follow", label: "Companion following you." };
    if (has("stay", "wait")) return { kind: "companion", action: "stay", label: "Companion staying put." };
    if (has("come", "here")) return { kind: "companion", action: "come", label: "Companion coming to you." };
    if (has("fetch", "pick up", "get the", "bring")) return { kind: "companion", action: "fetch", label: "Companion fetching the nearest collectible." };
    if (has("scout", "look ahead", "explore")) return { kind: "companion", action: "scout", label: "Companion scouting ahead." };
    if (has("guard", "protect", "watch")) return { kind: "companion", action: "guard", label: "Companion guarding you." };
    if (has("dance", "emote", "wave", "celebrate")) return { kind: "companion", action: "emote", label: "Companion celebrates!" };
    if (has("talk", "speak", "say something")) return { kind: "companion", action: "talk", label: "Companion speaking." };
    if (has("help", "quest")) return { kind: "companion", action: "help-quest", label: "Companion helping with the quest — heading for the nearest clue." };
    return { kind: "companion", action: "follow", label: "Companion following you. Say companion fetch, stay, scout, guard, dance, or talk." };
  }

  if (has("pick up", "grab", "collect", "take the")) {
    return { kind: "pickup", label: "Picking up the nearest collectible." };
  }
  if (has("drop", "put down", "put it down")) {
    return { kind: "drop", label: "Dropping what you're carrying." };
  }
  if (has("talk to", "speak to", "ask her", "ask him", "ask them")) {
    return { kind: "talk", label: "Talking to the nearest story character." };
  }

  const gotoMatch = text.match(/ go to (?:the )?([a-z ]+?) $/) ||
                    text.match(/ walk to (?:the )?([a-z ]+?) $/) ||
                    text.match(/ run to (?:the )?([a-z ]+?) $/);
  if (gotoMatch) {
    const place = gotoMatch[1].trim();
    const route = VOICE_ROUTES[place];
    if (route && !["market", "library", "portal", "garden", "keeper", "crystal"].includes(place)) {
      return { kind: "navigate", route: route.route, label: `Opening ${route.label}.` };
    }
    return { kind: "goto", place, label: `Walking to the ${place}.` };
  }

  const searchMatch = text.match(/ (?:search|find)(?: for)? ([a-z0-9 ]+?) $/);
  if (searchMatch && searchMatch[1].trim().length > 1) {
    const query = searchMatch[1].trim();
    return { kind: "search", query,
             route: `/planets?q=${encodeURIComponent(query)}`,
             label: `Searching 1,000,153 planets for “${query}”. Browsing is free; entering a planet counts allowance and actions cost credits.` };
  }

  const run = has("run", "sprint", "hurry", "fast");
  const dirs: [string[], number, number, string][] = [
    [["forward", "ahead", "north", "up"], 0, -1, "forward"],
    [["back", "backward", "south", "down"], 0, 1, "back"],
    [["left", "west"], -1, 0, "left"],
    [["right", "east"], 1, 0, "right"],
  ];
  if (has("walk", "move", "go", "run", "sprint", "turn", "head")) {
    for (const [words, dx, dy, name] of dirs) {
      if (has(...words)) {
        return { kind: "move", dx, dy, run,
                 label: `${run ? "Running" : "Walking"} ${name}. Say stop any time.` };
      }
    }
    if (run) return { kind: "move", dx: 0, dy: -1, run: true, label: "Running forward. Say stop any time." };
    return { kind: "move", dx: 0, dy: -1, run: false, label: "Walking forward. Say stop any time." };
  }

  const openMatch = text.match(/ (?:open|show|take me to|launch) (?:the )?([a-z ]+?) $/);
  if (openMatch) {
    const route = VOICE_ROUTES[openMatch[1].trim()];
    if (route) return { kind: "navigate", route: route.route, label: `Opening ${route.label}.` };
  }
  for (const [name, route] of Object.entries(VOICE_ROUTES)) {
    if (text.trim() === name) {
      return { kind: "navigate", route: route.route, label: `Opening ${route.label}.` };
    }
  }

  return { kind: "unknown",
           label: "I didn't catch a command. Say help for examples — movement, companion, planets, search, or store." };
}

export const VOICE_HONEST_LIMITS =
  "Summon phrases: “I summon Magic of AI” · “Magic of AI, I summon you” · “Magic of AI summon” — all three work equally once the app is open and you enable the mic (full Summon Manual at /manual). Voice listening only runs while this app is open and you have tapped the mic on — a web/PWA cannot wake-word launch from a locked phone or listen in the background, and nothing is recorded or kept. Install the app for a home-screen icon and shortcuts; your sign-in is saved securely on this device (HttpOnly session cookie, up to 7 days, password never stored in the app) so opening it logs you back in instantly while the session is valid.";
