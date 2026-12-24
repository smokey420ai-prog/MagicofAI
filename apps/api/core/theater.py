"""Magic Theater Planet catalog (Dec 24, 2026 — James direction).

Count decision: Magic Theater Planet is a flagship route transforming
one existing movie-class planet slot — the base total stays exactly
1,000,153 (+ James-published additions). No silent inflation.

Legal free catalog ONLY: public-domain films (US) and Creative
Commons open movies, streamed from the Internet Archive embed player
with source + license + attribution on every title. No piracy/stream
indexes, no unauthorized uploads, no DRM/paywall bypass. Downloads
are offered only where the license clearly permits (CC-BY titles);
public-domain titles stream via the Archive player and link to the
source item for its own download options. 4K is labelled only where
the source truly offers a 4K version (Sintel); everything else is
honestly HD/SD adaptive.
"""
from __future__ import annotations

PLANET = {
    "name": "Magic Theater Planet",
    "route": "/magic-theater-planet",
    "count_note": ("Flagship transformation of an existing movie-class "
                   "planet slot — base total stays exactly 1,000,153 "
                   "+ James-published additions."),
    "districts": [
        "Premiere Dome — Magic Originals + Agent Premieres on the big curved screen",
        "Free Classics Arcade — public-domain + open-license films, rights-labelled",
        "Creator Row — user premieres, channels, seasons and new episodes",
        "Your Private Screening Room — your own movies/TV, saved on your phone",
        "Concession Concourse — cosmetic star-popcorn, moon-soda and ticket stubs",
        "Poster Gallery — original generated posters, no studio artwork",
        "Watch-Party Balconies — invite friends, avatar + companion seats",
    ],
    "cast": [
        {"name": "Madame Reelara", "role": "Theater Keeper / Quest Giver",
         "personality": "warm, theatrical, remembers every premiere"},
        {"name": "Projectionist Pip", "role": "Citizen Teacher",
         "personality": "curious tinkerer, teaches film + rights basics"},
        {"name": "The Usher of Echoes", "role": "Rival / mystery figure",
         "personality": "quiet, determined, guards the lost final reel"},
        {"name": "Popcorn Sprite Bramble", "role": "Companion Guide",
         "personality": "playful, excited, concession stand expert"},
    ],
    "quests": {
        "main": ("The Lost Final Reel: Madame Reelara's premiere reel "
                 "vanished into the balcony shadows. Gather three "
                 "projection clues, choose who to trust at intermission, "
                 "and restore the ending — its last frame echoes a clue "
                 "about the Three Hidden Moons (never their location)."),
        "side": ("Rights Detective: help Pip audit poster labels across "
                 "the Free Classics Arcade so every film shows its true "
                 "license, source and resolution."),
        "citizen_mini": ("Each citizen has a one-scene mini-quest: find a "
                         "lost ticket stub, tune a balcony speaker, pick "
                         "tonight's short, caption a silent scene."),
        "mini_game": "Reel Runner — splice the falling film frames in story order.",
    },
    "three_hidden_moons_clue": ("A frame in the Lost Final Reel shows "
                                "three dark circles reflected in a "
                                "theater mirror — an echo, not a location."),
}

def _ia(identifier: str) -> dict:
    return {"embed_url": f"https://archive.org/embed/{identifier}",
            "source_url": f"https://archive.org/details/{identifier}",
            "source": "Internet Archive"}

# Rights-audited legal free catalog. resolutions = what the source
# item actually offers in the Archive player (adaptive); is_4k only
# where a true 2160p version exists at the source.
LEGAL_CATALOG: list[dict] = [
    {"id": "legal-big-buck-bunny", "title": "Big Buck Bunny", "kind": "movie",
     "year": 2008, "genre": "Animated Comedy", "runtime_min": 10,
     "rating": "Family", "language": "No dialogue", "captions": "Not needed (no dialogue)",
     "license": "CC BY 3.0", "rights_basis": "Blender Foundation open movie, Creative Commons Attribution",
     "attribution": "© 2008 Blender Foundation / bigbuckbunny.org",
     "resolutions": ["480p", "720p", "1080p"], "is_4k": False,
     "download_allowed": True, "section": "free_classics", **_ia("BigBuckBunny")},
    {"id": "legal-sintel", "title": "Sintel", "kind": "movie",
     "year": 2010, "genre": "Animated Fantasy Drama", "runtime_min": 15,
     "rating": "PG (fantasy peril)", "language": "English (minimal dialogue)",
     "captions": "Check source item for subtitle files",
     "license": "CC BY 3.0", "rights_basis": "Blender Foundation open movie, Creative Commons Attribution; a true 4K version exists at the source",
     "attribution": "© 2010 Blender Foundation / sintel.org",
     "resolutions": ["720p", "1080p", "2160p (4K at source)"], "is_4k": True,
     "download_allowed": True, "section": "free_classics", **_ia("Sintel")},
    {"id": "legal-tears-of-steel", "title": "Tears of Steel", "kind": "movie",
     "year": 2012, "genre": "Sci-Fi", "runtime_min": 12,
     "rating": "PG-13 (sci-fi action)", "language": "English",
     "captions": "Check source item for subtitle files",
     "license": "CC BY 3.0", "rights_basis": "Blender Institute open movie, Creative Commons Attribution",
     "attribution": "© 2012 Blender Foundation / tearsofsteel.org",
     "resolutions": ["720p", "1080p"], "is_4k": False,
     "download_allowed": True, "section": "free_classics", **_ia("TearsOfSteel")},
    {"id": "legal-elephants-dream", "title": "Elephants Dream", "kind": "movie",
     "year": 2006, "genre": "Animated Surreal Sci-Fi", "runtime_min": 11,
     "rating": "PG", "language": "English",
     "captions": "Check source item for subtitle files",
     "license": "CC BY 2.5", "rights_basis": "First open movie; Blender Foundation + Netherlands Media Art Institute, Creative Commons Attribution",
     "attribution": "© 2006 Blender Foundation & Netherlands Media Art Institute",
     "resolutions": ["480p", "720p", "1080p"], "is_4k": False,
     "download_allowed": True, "section": "free_classics", **_ia("ElephantsDream")},
    {"id": "legal-nosferatu", "title": "Nosferatu", "kind": "movie",
     "year": 1922, "genre": "Horror (silent)", "runtime_min": 92,
     "rating": "Scary classic", "language": "Silent, German intertitles",
     "captions": "Intertitles on screen",
     "license": "Public domain (US, pre-1931; CC0-marked copy)",
     "rights_basis": "Published 1922; US public domain. Restored scores/editions can carry separate rights — this copy is CC0-marked at the source",
     "attribution": "F. W. Murnau (1922), via Internet Archive",
     "resolutions": ["SD", "720p adaptive"], "is_4k": False,
     "download_allowed": False, "section": "free_classics", **_ia("Nosferatu1922")},
    {"id": "legal-caligari", "title": "The Cabinet of Dr. Caligari", "kind": "movie",
     "year": 1920, "genre": "Horror / Expressionist (silent)", "runtime_min": 67,
     "rating": "Scary classic", "language": "Silent, intertitles",
     "captions": "Intertitles on screen",
     "license": "Public domain (US, pre-1931)",
     "rights_basis": "Published 1920; US public domain, public-domain-marked copy at source",
     "attribution": "Robert Wiene (1920), via Internet Archive",
     "resolutions": ["SD adaptive"], "is_4k": False,
     "download_allowed": False, "section": "free_classics",
     **_ia("DasKabinettdesDoktorCaligariTheCabinetofDrCaligari")},
    {"id": "legal-phantom-opera", "title": "The Phantom of the Opera", "kind": "movie",
     "year": 1925, "genre": "Horror / Romance (silent)", "runtime_min": 106,
     "rating": "Scary classic", "language": "Silent, English intertitles",
     "captions": "Intertitles on screen",
     "license": "Public domain (US, pre-1931)",
     "rights_basis": "Published 1925; US public domain, public-domain-marked copy at source",
     "attribution": "Rupert Julian (1925), via Internet Archive",
     "resolutions": ["SD adaptive"], "is_4k": False,
     "download_allowed": False, "section": "free_classics", **_ia("ThePhantomoftheOpera")},
    {"id": "legal-hands-of-orlac", "title": "The Hands of Orlac", "kind": "movie",
     "year": 1924, "genre": "Horror (silent)", "runtime_min": 110,
     "rating": "Scary classic", "language": "Silent, intertitles",
     "captions": "Intertitles on screen",
     "license": "Public domain (US, pre-1931)",
     "rights_basis": "Published 1924; US public domain, public-domain-marked copy at source",
     "attribution": "Robert Wiene (1924), via Internet Archive",
     "resolutions": ["SD adaptive"], "is_4k": False,
     "download_allowed": False, "section": "free_classics", **_ia("TheHandsOfOrlac1924")},
    {"id": "legal-carnival-of-souls", "title": "Carnival of Souls", "kind": "movie",
     "year": 1962, "genre": "Horror", "runtime_min": 83,
     "rating": "Scary classic", "language": "English",
     "captions": "Check source item for subtitle files",
     "license": "Public domain (US, released without copyright notice)",
     "rights_basis": "1962 film entered US public domain for lack of copyright notice; public-domain-marked copy at source",
     "attribution": "Herk Harvey (1962), via Internet Archive",
     "resolutions": ["SD", "720p adaptive"], "is_4k": False,
     "download_allowed": False, "section": "free_classics", **_ia("CarnivalofSouls")},
    {"id": "legal-night-living-dead", "title": "Night of the Living Dead", "kind": "movie",
     "year": 1968, "genre": "Horror", "runtime_min": 96,
     "rating": "Horrifying classic — opt-in", "language": "English",
     "captions": "Check source item for subtitle files",
     "license": "Public domain (US, released without copyright notice)",
     "rights_basis": "1968 film entered US public domain when the title change dropped the copyright notice; Public Domain Mark copy at source. Later restorations/remakes are separate works and are NOT included",
     "attribution": "George A. Romero (1968), via Internet Archive",
     "resolutions": ["SD", "720p adaptive"], "is_4k": False,
     "download_allowed": False, "section": "free_classics",
     **_ia("NightOfTheLivingDead1968-Restored")},
    {"id": "legal-the-general", "title": "The General", "kind": "movie",
     "year": 1926, "genre": "Silent Comedy / Adventure", "runtime_min": 79,
     "rating": "Family", "language": "Silent, English intertitles",
     "captions": "Intertitles on screen",
     "license": "Public domain (US, published 1926; 95-year term expired)",
     "rights_basis": "Buster Keaton classic published 1926; US public domain by term expiry. Later recorded scores/editions can carry separate rights — stream this archival copy, download not offered",
     "attribution": "Buster Keaton & Clyde Bruckman (1926), via Internet Archive",
     "resolutions": ["SD", "720p adaptive"], "is_4k": False,
     "download_allowed": False, "section": "free_classics", **_ia("TheGeneral_201312")},
    {"id": "legal-metropolis", "title": "Metropolis", "kind": "movie",
     "year": 1927, "genre": "Sci-Fi (silent)", "runtime_min": 119,
     "rating": "PG", "language": "Silent, English intertitles",
     "captions": "Intertitles on screen",
     "license": "Public domain (US only, published 1927; term expired Jan 1 2023)",
     "rights_basis": "Fritz Lang 1927 print is US public domain by term expiry; still protected in Germany/EU until 2047 and modern restorations/scores carry separate rights — archival English-version copy streamed, download not offered, viewers outside the US check local law",
     "attribution": "Fritz Lang (1927), via Internet Archive",
     "resolutions": ["SD", "720p adaptive"], "is_4k": False,
     "download_allowed": False, "section": "free_classics",
     **_ia("Metropolis1927EnglishVersion")},
    {"id": "legal-hillbillies-garden-party", "title": "The Beverly Hillbillies — The Garden Party (S2 E11)",
     "kind": "tv", "year": 1963, "genre": "Classic TV Comedy", "runtime_min": 25,
     "rating": "Family", "language": "English",
     "captions": "Check source file page",
     "license": "Public domain (US, copyright not renewed)",
     "rights_basis": "55 early episodes (all of season 1, 19 of season 2) entered US public domain when copyrights were not renewed; this episode 47 copy is PD-marked on Wikimedia Commons with non-renewal basis stated. Series trademarks/characters remain CBS property — episode streamed as-is, no merchandise/derivative claim, download not offered here",
     "attribution": "CBS / Filmways (1963), via Wikimedia Commons public-domain file",
     "resolutions": ["240p archival (320x240 source)"], "is_4k": False,
     "download_allowed": False, "section": "free_classics",
     "embed_url": "https://upload.wikimedia.org/wikipedia/commons/7/7c/Beverly_Hillbillies_Episode_47_The_Garden_Party.ogv",
     "source_url": "https://commons.wikimedia.org/wiki/File:Beverly_Hillbillies_Episode_47_The_Garden_Party.ogv",
     "source": "Wikimedia Commons"},
]

# Magic Originals slate — original coined titles/characters/worlds.
# Playable entries render as real in-browser CPU animated shorts
# (canvas, captions, living-face cast) at 720p device-scaled; the
# rest are honestly in the agent-studio pipeline, not fake-playable.
ORIGINALS: list[dict] = [
    {"id": "orig-lantern-keeper", "title": "The Lantern Keeper of Bramble Bay",
     "kind": "movie", "genre": "Family Fantasy", "runtime_min": 3, "rating": "Family",
     "status": "premiere", "playable": "canvas_animation", "seed": 101,
     "logline": "A young keeper relights a bay of floating lanterns before the moon-tide festival, with a popcorn sprite who is afraid of the dark.",
     "cast": ["Wren the Lantern Keeper", "Bramble the Popcorn Sprite", "Old Tidewatcher Mo"],
     "resolutions": ["720p canvas render (device-scaled)"], "is_4k": False,
     "captions": "Built-in captions + transcript", "section": "magic_originals"},
    {"id": "orig-starship-diner", "title": "Cosmic Diner: Gravy Shift",
     "kind": "tv", "genre": "Animated Comedy", "runtime_min": 3, "rating": "Family",
     "status": "premiere", "playable": "canvas_animation", "seed": 202,
     "season": 1, "episode": 1,
     "logline": "Episode 1: the night crew of a floating diner serves a comet with stage fright and a robot who only speaks in menu items.",
     "cast": ["Chef Nova-9", "Waitress Orbitta", "Bleep the Menu Robot"],
     "resolutions": ["720p canvas render (device-scaled)"], "is_4k": False,
     "captions": "Built-in captions + transcript", "section": "magic_originals"},
    {"id": "orig-whispering-library", "title": "The Whispering Library: Chapter One",
     "kind": "movie", "genre": "Mild Spooky Mystery", "runtime_min": 3, "rating": "Mild Spooky",
     "status": "premiere", "playable": "canvas_animation", "seed": 303,
     "logline": "Books whisper the last page first. A junior librarian must shelve a story that keeps rewriting its own ending.",
     "cast": ["Juniper Vale", "The Usher of Echoes", "Catalogue Cat Miso"],
     "resolutions": ["720p canvas render (device-scaled)"], "is_4k": False,
     "captions": "Built-in captions + transcript", "section": "magic_originals"},
    {"id": "orig-moon-key-express", "title": "Moon Key Express",
     "kind": "tv", "genre": "Adventure", "runtime_min": 3, "rating": "Family",
     "status": "premiere", "playable": "canvas_animation", "seed": 404,
     "season": 1, "episode": 1,
     "logline": "Episode 1: a sky-train conductor, her companion fox, and one key that opens doors on three different planets.",
     "cast": ["Conductor Solace", "Pip the Signal Fox", "Stationmaster Gody (cameo voice of reason)"],
     "resolutions": ["720p canvas render (device-scaled)"], "is_4k": False,
     "captions": "Built-in captions + transcript", "section": "magic_originals"},
    {"id": "orig-velvet-comet", "title": "Velvet Comet", "kind": "movie",
     "genre": "Sci-Fi Epic", "runtime_min": 24, "rating": "PG",
     "status": "premiere", "playable": "canvas_animation", "seed": 505,
     "logline": "A retired comet-racer flies one last charity race across a ringed planet to save her hometown theater.",
     "cast": ["Captain Velvet Voss", "Mechanic Tumble", "Rival racer Prince Static"],
     "resolutions": ["720p canvas render (device-scaled) · 2160p master queued"], "is_4k": False,
     "captions": "Built-in captions + transcript", "section": "magic_originals"},
    {"id": "orig-paper-diorama", "title": "Paper-Diorama Snow Village", "kind": "tv",
     "genre": "Cartoon Satire (family-safe)", "runtime_min": 11, "rating": "Family",
     "status": "premiere", "playable": "canvas_animation", "seed": 606,
     "season": 1, "episode": 1,
     "logline": "A folded-paper village argues about whose turn it is to be the mayor, the snowplow, and the weather.",
     "cast": ["Mayor Foldsworth", "Plow-Driver Prudence", "The Weather, personally"],
     "resolutions": ["720p canvas render (device-scaled) · 2160p master queued"], "is_4k": False,
     "captions": "Built-in captions + transcript", "section": "magic_originals"},
    {"id": "orig-glass-garden", "title": "The Glass Garden Detectives", "kind": "tv",
     "genre": "Mystery", "runtime_min": 22, "rating": "PG",
     "status": "premiere", "playable": "canvas_animation", "seed": 707,
     "season": 1, "episode": 1,
     "logline": "Two greenhouse detectives solve crimes committed by weather, pollen, and very polite statues.",
     "cast": ["Detective Fern", "Inspector Droplet", "Statue No. 9"],
     "resolutions": ["720p canvas render (device-scaled) · 2160p master queued"], "is_4k": False,
     "captions": "Built-in captions + transcript", "section": "magic_originals"},
    {"id": "orig-ember-choir", "title": "Ember Choir", "kind": "movie",
     "genre": "Musical Fantasy", "runtime_min": 18, "rating": "Family",
     "status": "premiere", "playable": "canvas_animation", "seed": 808,
     "logline": "A choir of fireflies learns one song in seven languages to guide a lost sky-whale home.",
     "cast": ["Soloist Lumen", "Conductor Ash", "The Sky-Whale Chorus"],
     "resolutions": ["720p canvas render (device-scaled) · 2160p master queued"], "is_4k": False,
     "captions": "Built-in captions + lyrics transcript", "section": "magic_originals"},
    {"id": "orig-tide-clock-circus", "title": "The Tide-Clock Circus", "kind": "tv",
     "genre": "Animated Comedy", "runtime_min": 11, "rating": "Family",
     "status": "in_production", "playable": None, "stage": "script + character sheets",
     "season": 1, "episode": 1,
     "logline": "A traveling circus performs only when the tide-clock strikes thirteen, and the ringmaster keeps losing the thirteenth hour.",
     "cast": ["Ringmaster Ondine", "Juggler Pim", "The Thirteenth Hour, personally"],
     "resolutions": ["720p target render — not yet rendered"], "is_4k": False,
     "captions": "Captions in pipeline", "section": "magic_originals"},
    {"id": "orig-starforge-heist", "title": "Starforge Heist", "kind": "movie",
     "genre": "Sci-Fi Heist", "runtime_min": 26, "rating": "PG",
     "status": "in_production", "playable": None, "stage": "storyboard + voice",
     "logline": "A retired spaceship crew steals back their own ship from a museum that insists it is an exhibit, not a vehicle.",
     "cast": ["Captain Rue Alloy", "Engineer Bex", "Curator Prism"],
     "resolutions": ["720p/1080p target render — not yet rendered"], "is_4k": False,
     "captions": "Captions in pipeline", "section": "magic_originals"},
]

AGENT_STUDIO = {
    "pipeline": ["idea", "script", "storyboard", "character sheets",
                 "CPU CGI/animation", "voice", "music", "edit",
                 "captions", "QA + rights + moderation gates", "premiere"],
    "roles": ["Writer agent", "Director agent", "Storyboard agent",
              "Character agent", "Animator agent (CPU canvas/WebM)",
              "Voice agent", "Music agent", "Editor agent",
              "QA/rights agent", "Sovereign (James) pause/rollback/takedown"],
    "rules": [
        "Original coined titles/characters/worlds/music only — no franchise imitation, lookalikes, or cloned voices.",
        "Free provider quotas + CPU rendering only; no spending, no paid lanes, no top-ups.",
        "STANDING AUTHORIZATION (James, Dec 24 2026): Theater agents automatically create AND publish originals WITHOUT per-title approval — automated originality/rights/moderation/story/visual/living-face/captions/audio/resolution gates still mandatory; pass = auto-premiere, fail = held draft/auto-fix with reason. Sovereign audit/pause/rollback/takedown; James can stop the rule anytime.",
        "4K target: 2160p master + adaptive renditions; 4K badge only after verified 2160p file/stream, native vs AI-enhanced vs HD labelled — HD publishes now, 4K render queues.",
        "Resolution truth: 720p canvas today, 1080p/2160p only when a render truly is that size. Never claimed photoreal GPU film.",
        "Agent Originals are James-owned; watch tickets for them follow owner economics. User media stays creator-owned, 90% creator / 10% James when monetized.",
    ],
}

# Franchise / piracy terms that block a user publish (moderation gate).
BLOCKED_TERMS = [
    "harry potter", "hogwarts", "marvel", "avengers", "star wars",
    "disney", "pixar", "pokemon", "batman", "superman returns",
    "spider-man", "spiderman", "netflix rip", "camrip", "cam rip",
    "torrent", "pirated", "leaked episode", "drm bypass",
    "free movies online no sign up", "123movies", "putlocker",
]

def moderation_scan(title: str, description: str) -> list[str]:
    text = f"{title} {description}".lower()
    return [t for t in BLOCKED_TERMS if t in text]

def catalog_counts(user_premieres: int) -> dict:
    return {
        "legal_free": len(LEGAL_CATALOG),
        "legal_4k": sum(1 for x in LEGAL_CATALOG if x["is_4k"]),
        "legal_downloadable": sum(1 for x in LEGAL_CATALOG if x["download_allowed"]),
        "magic_originals": len(ORIGINALS),
        "originals_playable_now": sum(1 for x in ORIGINALS if x["playable"]),
        "user_premieres": user_premieres,
    }

# --- Free Networks hub (v30, James Dec 24 2026) -----------------------
# Tubi / Roku Channel / Pluto TV etc. are ad-supported licensed
# networks. Their catalogs/streams may NOT be copied, scraped,
# ripped, restreamed, ad-stripped, or DRM/geo/account bypassed, and
# no public embed/API/partner route was verified that lets Theater
# play their titles inside. So they are LAUNCH-ONLY official handoffs:
# text cards (nominative names only, no logos/brand assets), free /
# ads / account / region disclosed before tap, official URL opens in
# a new tab, return to Theater anytime. Launch handoff is FREE (the
# content is free/ad-supported there; we never charge for a click or
# a failed/blocked launch). Inside-watchable stays legal catalog +
# originals + user premieres. Crackle excluded: defunct as of Dec
# 2026 checks (site/apps gone). Resolution on launch networks is
# theirs/adaptive — never claimed 4K by us.
def _net(name, url, best_for, genres, ads, account, region, mode="launch_only"):
    return {"name": name, "url": url, "mode": mode, "best_for": best_for,
            "genres": genres, "ads": ads, "account": account,
            "region": region,
            "resolution_note": ("Their player, adaptive quality — resolution "
                                "is theirs to label; we never claim 4K for "
                                "launch-only networks."),
            "terms_note": ("Official site/app only. Their terms, ads, DRM "
                           "and region rules apply there; nothing is copied "
                           "or restreamed into Magic Theater Planet.")}

FREE_NETWORKS: list[dict] = [
    _net("Tubi", "https://tubitv.com", "Biggest free on-demand movie/TV library",
         ["movies", "TV", "horror", "comedy", "drama"], "Free with ads",
         "No account needed (optional)", "US, Canada, Mexico, UK, Australia, parts of Latin America"),
    _net("The Roku Channel", "https://app.roku.com", "Free movies, shows + live channels in browser",
         ["movies", "TV", "live channels", "kids"], "Free with ads",
         "No Roku account for free titles on web", "Web: US; Roku devices: US, Canada, UK, Mexico"),
    _net("Pluto TV", "https://pluto.tv", "Channel-surfing live TV + on-demand movies",
         ["live channels", "movies", "classic TV", "news"], "Free with ads",
         "No account needed", "US, Canada and other countries"),
    _net("Plex Free Movies & TV", "https://watch.plex.tv", "Free movies/shows + live channels, plus your own media",
         ["movies", "TV", "live channels"], "Free with ads (rentals/Pass separate)",
         "Free account optional (keeps your place)", "Many countries"),
    _net("Xumo Play", "https://play.xumo.com", "Live channels + on-demand, local news",
         ["live channels", "movies", "news"], "Free with ads",
         "No subscription, account, sign-in or card", "US only"),
    _net("Sling Freestream", "https://watch.sling.com", "600+ free live channels + on-demand inside Sling",
         ["live channels", "TV", "movies"], "Free with ads",
         "Usually no login for free viewing", "US"),
    _net("Prime Video — Watch for Free", "https://www.amazon.com/primevideo",
         "Free-with-ads titles inside Prime Video (no Prime needed for free section)",
         ["movies", "TV"], "Free section with ads; rentals/purchases separate",
         "Amazon account required (Prime not required for free titles)", "Varies by country"),
    _net("PBS", "https://www.pbs.org", "Documentaries, drama, local public TV",
         ["documentary", "drama", "kids", "local"], "Free; some programs member Passport",
         "Optional account; Passport is a member perk", "US"),
    _net("Kanopy", "https://www.kanopy.com", "Ad-free indie/classic/documentary films via your library",
         ["classics", "documentary", "indie", "kids"], "No ads — library-funded, monthly ticket limits",
         "Participating library/university card required", "Where your library offers it"),
    _net("hoopla", "https://www.hoopladigital.com", "Borrow movies/TV ad-free with a library card",
         ["movies", "TV", "family"], "No ads — library-funded, monthly borrow limits",
         "Participating library card required", "Where your library offers it"),
    _net("Samsung TV Plus", "https://www.samsung.com", "Built-in free channels on Samsung TVs/Galaxy/web where offered",
         ["live channels", "movies", "TV"], "Free with ads",
         "No account needed on device", "Lineups differ by country; open on your Samsung device"),
    _net("LG Channels", "https://www.lg.com", "Built-in free channels on LG smart TVs where offered",
         ["live channels", "movies", "TV"], "Free with ads",
         "No sign-up on device", "Compatible LG TVs; lineups differ by country"),
    _net("Internet Archive", "https://archive.org", "Public-domain + open movies — our inside catalog source",
         ["classics", "horror", "silent", "open movies"], "No ads",
         "No account needed", "Worldwide (per-item rights notes apply)",
         mode="inside_watchable_source"),
    _net("Wikimedia Commons", "https://commons.wikimedia.org",
         "Public-domain/open media files — per-file license stated",
         ["classic TV", "documentary", "open media"], "No ads",
         "No account needed", "Worldwide (per-file license applies)",
         mode="inside_watchable_source"),
]

def free_network_counts() -> dict:
    return {"networks": len(FREE_NETWORKS),
            "launch_only": sum(1 for n in FREE_NETWORKS if n["mode"] == "launch_only"),
            "inside_sources": sum(1 for n in FREE_NETWORKS
                                  if n["mode"] == "inside_watchable_source")}
