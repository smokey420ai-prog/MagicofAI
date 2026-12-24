/* Summon Manual + Rules/Regulations + Details Manual (Dec 24, 2026).
 * Public-safe: no owner workforce/brain/finances/users/keys/internals.
 * Accurate to live rules: 1,000,153 base planets, tiers/packs,
 * allowances, no refunds, Theater, home galaxy 15/3/2, 90/10. */
export interface ManualChapter {
  id: string; title: string; icon: string; body: string[];
}

export const MANUAL_VERSION = "Summon Manual v5 · Dec 24, 2026 (v37 stories everywhere + celestial multiverse: 12-chapter storyline, 4 twists, many quests and games, moons/suns/stars/galaxies on every planet; v36 species + eight flagship planets incl. heaven, hell and northern gods)";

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
    id: "species", icon: "👽", title: "Species & planet-fit peoples — monsters, aliens, vampires & more",
    body: [
      "Characters look like their planets now, not just humans: 49 original species families — Velkarin vampire-kind nightfolk (moon-tea salons, family-safe), Luparion were-creatures, Drakhari dragonkin, star-elves, fae sprites, deepdelver dwarves, gear-gnomes, stoneborn orc-kind, market goblins, mossback trolls, shadow dragons, Zorvani aliens, insectoid hivekind, reptilian dune riders, aquatic deep singers, tidefolk mermaids, centaurs, fauns, minotaur wardens, phoenix and gryphon companions, slimefolk, mushroom folk, crystal beings, star beings, void folk, lantern ghosts, robot and cyborg citizens, gentle kaiju giants, ice/desert/plant/insect/bird/beast folk, wizardfolk, knights, sky-pirates, cave monsters, friendly patchwork monsters, Cloverkin leprechaun-kind luckfolk, Elderwyrm full dragon citizens, Aurelune dawnwing angels, Emberfiend ashcourt demons, Cinderghoul gate wardens and Runestorm northern god-kind — plus humans where they fit. Planets are species homeworlds, majority worlds or mixed-ancestry worlds with minority districts, each with its own coined theme (motif and palette running through citizens, clothing, emblems, architecture, props, story, loot and checkpoint shrines) while every citizen looks different: unique species/ancestry, anatomy, face, markings and layered clothing (top, bottom, hat, gloves, jewelry, pattern) with its own clothing fingerprint.",
      "Every planet page shows “Who lives here”: a seeded species mix fitted to that planet's genre and biome (horror worlds lean vampire/were/ghost/monster, sci-fi worlds lean alien/robot/crystal, underwater worlds lean tidefolk and deep singers), with six featured citizens showing detailed portraits, anatomy (wings, horns, tails, fins, antennae, third eyes, fangs, scales, fur, feathers, crystal, glow), culture, greeting, ability, gait, voice and their own mini-quest hook. About a third of citizens are mixed-ancestry, blending two families' traits and palettes.",
      "Our own logos and uniforms everywhere: every hero, villain, team, guild, district, royal house and citizen wears an original seeded emblem (shield/banner/ring/diamond/crescent/starburst/leaf/wave/gear/lantern/comet shapes, own palette, negative space) and an original uniform fitted to role and species anatomy — wing slits, tail openings, horn rests, fin panels — with hero battle, civilian, stealth, formal, festival, work, rain and storybook-ball wardrobe variants. The Logo/Emblem Forge + Costume/Uniform Forge on flagship planets and in the Avatar Creator generates, saves and exports designs (preview free; generate/save/export 1 credit shown first, success-only, owner free; trademark-checked original names; one-of-one marketplace designs creator 90% / James 10% when monetized). No copied superhero logos, chest symbols, masks, capes, crests or color schemes.",
      "Character and genre research program: citizens are built from researched archetype families across fantasy, sci-fi, horror, superhero, storybook, mythology, cartoon TV, animated movies, family animation, satire (family-safe), anime-inspired design grammar, westerns, pirates, noir, cyberpunk, steampunk, mecha, kaiju, underwater, space opera, martial arts, musicals, sports/racing, kids/family, adventure, comedy, drama, mystery, romance and slice-of-life — silhouette, face/hair, outfit layers, emblem grammar, palette, personality, voice, powers and story role, transformed into Magic's own special characters. Similar only at broad genre level: no copied or lookalike specific characters, names, costumes, logos, catchphrases or plots, and every citizen still looks different inside their archetype and planet theme.",
      "Walkable-scene citizens carry their species too, and the Avatar & Companion Creator offers every species family plus mixed-ancestry blends. Original coined species transformed from broad folklore and genre archetypes — no copied franchise characters or looks. Scary kinds are intensity-labelled with reduced-scares and instant exit; ambient species life is free to watch, talking/quests/creating/customizing cost credits shown first, success-only, owner James always free.",
    ],
  },
  {
    id: "story-loot", icon: "🎁", title: "Story loot — weapons, powers, special skills & items",
    body: [
      "As you play through stories on every planet — main chapters, side quests, citizen mini-quests, exploration pickups, boss/rival arcs and mini-games — you earn and pick up stuff for your avatar or your companion: family-safe magic/tech weapons and tools (staffs, bows, shields, cartoon blasters, moonbeam sabers, instruments, gadgets), powers (ember, tide, gale, healing, shield, flight, blink, illusion, bloom, frost, shadow, light), special skills (diplomacy, stealth, crafting, research, performance, healing, navigation, creature care), armor, costumes, emblem pieces, companion collars/saddles/toys, potions and snacks, relics, ship parts, home decorations, crafting materials, keys, maps and clues.",
      "Say “pick up the crystal staff” or send your companion to fetch; touch, keyboard and controller work too. Every planet page and flagship shows its loot table with source and rarity (Common to Mythic) before you play — story rewards are guaranteed, repeats diminish so there is no farming grind, and there is no gambling, no paid loot boxes and no pay-to-win: credit purchases are cosmetics/convenience only.",
      "Picking up, equipping and learning earned loot is free; your inventory and avatar/companion loadouts save on device and sync with account groups where enabled. Crafting, upgrading, customizing, trading or listing costs credits shown first, success-only; owner James gets everything free. Earned powers and skills are account-bound; designated unique items trade one-of-one in the marketplace at creator 90% / James 10%.",
    ],
  },
  {
    id: "checkpoints-health-mana", icon: "🚩", title: "Story checkpoints, health & mana bars, leveling",
    body: [
      "Every planet storyline has chapter checkpoints — Prologue Shrine, Arrival Portal, Rising Trouble Camp, Citizens' Hearth, Midpoint Twist Gate, Choice Crossroads, Climax Banner and Resolution Epilogue Shrine. Reaching a checkpoint auto-saves your exact story state, inventory and companion; resume anytime, replay chapters from the journal timeline, and rewards/XP never duplicate.",
      "Your avatar has their own health bar (health) and mana bar (mana fuels powers), and so does your companion — with XP/level bars, numbers and icons, screen-reader announcements and reduced-motion safety. Powers cost mana, encounters cost health, keeper healing services and potions restore both, short rests regen gently, and defeat simply respawns you at your checkpoint — family-safe, no gore, no permadeath by default.",
      "Level up along planets, stories, side quests, citizen mini-quests and exploration: each level grants a stat point you choose to spend upgrading your max health bar (+20) or max mana bar (+15) — avatar and companion both. Balanced caps, species-fit growth, no pay-to-win.",
      "Credits, plainly: everything still costs credits other than for James, the owner, who is always free and unlimited. Playing a chapter to reach a checkpoint, using powers and keeper healing cost 1 credit shown first, charged only on success; resuming your already-paid story and spending earned stat points are included free — never double-charged. Insufficient credits opens that world's Credit Pack Store.",
    ],
  },
  {
    id: "genre-flagships", icon: "🌠", title: "Five original genre flagship planets",
    body: [
      "Storybook Crown Kingdom (musical storybook kingdom), Moonrise Adventure Isles (creature-comedy adventure), Heartlight Animation Vale (heartfelt family emotion tales), Starshield Champions City (bright cosmic superhero team) and Nightbanner Guardians Metropolis (moody guardian-detective mystery) — flagship slots inside the exact 1,000,153 base planets, count unchanged.",
      "Three mythology flagship planets join them, respectful and fictional: Aurelion Empyrean, the Heaven Planet — radiant cloud cities, angel citizens, quests of kindness, healing, rescue and forgiveness for messenger angels and the Radiant Sovereign, a fictional celestial ruler (not a claim about any real faith, no scripture, no mockery); Emberfall Abyss, the Hell Planet — volcanic obsidian cities, demon and ghoul citizens, cartoon magic duels with demons and ghouls, rescue and portal-closing quests, and the Infernal Sovereign Lord Ashvarok, a fictional devil-like ruler with diplomacy, trickery and redemption paths rewarded (no gore, torture, explicit content or real occult instructions; horror intensity labels, reduced scares, instant exit); and Valstorm Reach, the Northern Gods Planet — aurora fjords, rune halls, an original cosmic storm-tree, and original counterparts to northern god archetypes: Hrafnvald One-Eye the storm sage, Sigurd Stormcaller the thunder prince of the bell-maul, Fenrik Quickgrin the trickster, Astrid Bloomshield the love-and-war guardian, fate-weaver sisters and aurora sky-riders — coined names, emblems, costumes, weapons and quests, never copied movie or game versions. Say \u201cheaven planet\u201d, \u201chell planet\u201d or \u201cnorthern gods planet\u201d to travel by voice.",
      "Each has its core creator studio first (musical, cartoon, family-film, comic/movie and detective-story makers), a walkable scene with species citizens, an original cast with detailed portraits and living faces, a villain with a kind/diplomacy ending, five story chapters, side and citizen quests, a mini-game, a Three Hidden Moons clue, a Magic Theater Planet tie-in and its own Credit Pack Store. Say “Magic of AI summon, open storybook crown” (or moonrise adventure / heartlight vale / starshield champions / nightbanner guardians) to travel by voice.",
      "Similar only in broad genre feeling: every name, character, silhouette, outfit, power, emblem, castle, city, vehicle, song, line and plot is original Magic of AI Multiverse work — never copied from any studio or franchise.",
    ],
  },
  {
    id: "quests", icon: "⚔️", title: "Quests, stories & difficulty",
    body: [
      "Every planet has its own special story and theme, different from the last planet: a titled 12-chapter main storyline (prologue, inciting incident, first quest, rising complications, what the citizens knew, character revelation, midpoint twist, betrayal/alliance turn, darkest moment, your choice and its consequence, climax quest, resolution and epilogue with a sequel hook) — about 1,300 words of seeded story per planet, fitted to its genre, species peoples and coined theme, all feeding the Three Hidden Moons.",
      "Every story has its own twists and turns: 4 twists per planet drawn from 14 twist types (identity reveal, object truth, ally secret, villain motive, time/portal, swapped roles, false prophecy, hidden district, family connection, moral choice, comic reversal, horror revelation, cartoon gag payoff, keeper's bargain), with setup clues planted fairly in early chapters and payoffs chapters later. Spoiler controls hide twists and endings until you choose to peek.",
      "Many quests along the way: a quest objective and checkpoint in every chapter, 3 side-quest story arcs, citizen mini-quest chains with chapter-two hooks for every citizen, a faction/guild quest, an exploration/collectible quest, and daily and weekly event quests — rescue, escort, mystery, puzzle, race, defense, diplomacy, crafting, teaching, creature care, research, festival, tournament, boss and more. Many games along the way too: 6 story-integrated mini-games per planet from a 24-engine catalog (puzzle, race, rhythm, memory, hidden object, tower-defense lite, family-safe cards/dice with no gambling, platform, cartoon shooter, crafting, cooking, potion, spaceship, sports, trivia, word, drawing, music, stealth, boss pattern, fishing, gardening, dance), each with an accessibility alternative. Character arcs give the keeper, rival, citizen teacher, companion guide and faction voice motivations, flaws, growth and remembered choices; the story journal/map/timeline tracks checkpoints and replays finished chapters. Reading the title, logline and preview is free; playing chapters, quests and games and talking costs credits shown first, success-only, owner James always free; earned loot and checkpoint resume are included. Story characters talk speech-to-speech with captions and text fallback (1 credit/message shown first, success-only, owner free).",
      "Difficulty from Gentle to Mythic—Extremely Difficult (optional), with checkpoints, free hints and accessibility alternatives. No pay-to-win, ever. Game planets are epic multi-zone adventures; opponents are labelled AI bots unless real players are truly present.",
    ],
  },
  {
    id: "celestial", icon: "🌙", title: "Moons, suns, stars & galaxies",
    body: [
      "Every planet has its own celestial system: 0–5 named moons (ice, volcanic, forest, crystal, ocean, desert and more, with moon cities, rings, craters, phases, eclipses, tides and a moonrise calendar), 1–3 suns (yellow, red dwarf, blue giant, white dwarf, orange giant, rose, teal and violet — including binary and trinary systems with separate sunsets), named bright stars and constellations with original lore, nebulae, comets, meteor showers, asteroid belts and ring systems, and neighbor planets in the same system.",
      "Galaxies fill the whole Multiverse — spiral, barred, elliptical, irregular, ring, dwarf and colliding galaxies with named sectors and star clusters. The map zooms planet → system → galaxy → multiverse, with ship lanes and portal rings for travel; Starquest Nexus is the center galaxy hub, your home galaxy stays invite-only, and flagship galaxies keep their own themes. Moon phases unlock quests, games and loot; eclipse events, comet festivals, star-map puzzles, constellation clues and solar-storm rescues weave through every planet's story. Citizen clothing, emblems and calendars follow the celestial cycle.",
      "Honest counts: moons, suns, stars and galaxies are a seeded celestial catalog layered on the exact 1,000,153 base planets — they never inflate the planet count, and moons are visitable as labelled scenes/quests, not counted as base planets unless James publishes them. The Three Hidden Moons stay hidden and special, distinct from ordinary moons; constellation clues point onward only, never to where a Hidden Moon sleeps. Viewing sky and map previews is free; travel, moon quests and celestial games cost credits shown first, success-only, owner James always free.",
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
