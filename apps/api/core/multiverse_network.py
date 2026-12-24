"""Multiverse Network — unifying network layer (Dec 23, 2026 7:01 PM
EST, James: "make a Multiverse Network system for the whole app and
website").

Eight layers over the canonical 1,000,153-planet registry (250,153 app/tool + 250,000 movie + 250,000 game + 250,000 TV incl. 80,000 original TV Cartoon Planets):
1 Planet Network (graph/neighbors/routes/Surprise Jump)
2 Character/Citizen Network (cast/citizen referrals across planets)
3 User Social Network (friends/guilds/presence/chat — block
  invisibility enforced; live presence labelled honestly, ghost
  visits until the realtime slice is verified)
4 Creator/Marketplace Network (Starwire published index, one-of-one)
5 Agent Network (user hologram/robot/companion tasks; owner Sovereign
  + workforce strictly separate — no user-agent path to owner systems)
6 Tool/Skill/App Network (80 skills, features, Dreamweave routing)
7 Event/News Network (Starwire ticker/events, owner-approved
  announcements, opt-in top users, no private/finance data)
8 Ship/Travel Network (routes/docking/allowance/crew assignments)

Graph edges are deterministic functions of planet IDs (mixed-class
neighbors, same-genre kin, skill kin, opposite-class portals), so the
whole graph is addressable without storing billions of edges.
Browsing/search/journey previews are free; entering counts allowance
once, actions/travel/publishing/tasks cost credits on success,
owner free. Personal block = mutual invisibility only, never a ban.
"""
from __future__ import annotations

import hashlib
import time

from core import planet_registry as reg
from core import registry_additions as additions

LAYERS = [
    {"id": "planet", "icon": "🪐", "name": "Planet Network",
     "blurb": "All 1,000,153 planets, galaxies, clusters, moons, portals "
              "and ship lanes as one mixed graph — neighbors, routes, "
              "Surprise Jump, status and seasons.",
     "href": "/planets"},
    {"id": "citizen", "icon": "🧑‍🤝‍🧑", "name": "Character & Citizen Network",
     "blurb": "Featured cast and citizens with families, guilds and "
              "factions across planets — referrals like 'my cousin on "
              "another planet needs help', traveling merchants, brain "
              "memory and relationship state.",
     "href": "/planets"},
    {"id": "social", "icon": "👥", "name": "User Social Network",
     "blurb": "Friends, guilds, parties, planet instances, proximity / "
              "party / guild chat, opt-in voice, home-galaxy invites, "
              "co-op quests and Royale squads. Personal block makes two "
              "users invisible/silent to each other only — nobody is "
              "kicked or banned. Presence is ghost-labelled until the "
              "live realtime slice is verified; AI citizens are badged.",
     "href": "/network"},
    {"id": "creator", "icon": "🏷️", "name": "Creator & Marketplace Network",
     "blurb": "Starwire Prime published index and screens, creator "
              "profiles/followers, one-of-one listings with provenance, "
              "app/website sales 90/10 to the creator, non-app credit "
              "sales straight to the publisher, reviews and collabs.",
     "href": "/starwire"},
    {"id": "agent", "icon": "🤖", "name": "Agent Network",
     "blurb": "Your hologram assistant, robot crew and companion run "
              "tasks and tool handoffs inside your permissions and "
              "credits. Sovereign and the 5,000-agent workforce are a "
              "strictly separate owner-only command network — user "
              "agents have no path to owner finance, users, systems or "
              "main-planet creation.",
     "href": "/ship-ai"},
    {"id": "skill", "icon": "🌙", "name": "Tool / Skill / App Network",
     "blurb": "80 skills + sub-skills, app/tool features, studios, "
              "makers and directory tools as one graph — Oracle Lantern "
              "search engine planet searches the internet + all "
              "1,000,153 planets; Dreamweave "
              "routes workflows across planets, tools and agents; "
              "learning paths with citizen teachers.",
     "href": "/search-planet"},
    {"id": "event", "icon": "📡", "name": "Event & News Network",
     "blurb": "Starwire ticker and screens, live events, seasons, "
              "tournaments and festivals, owner-approved announcements, "
              "watchlist alerts via your ship assistant. Top users are "
              "real opt-in only; no private or finance data, ever.",
     "href": "/starwire"},
    {"id": "ship", "icon": "🚀", "name": "Ship & Travel Network",
     "blurb": "Ship garage and crew stations, routes and docking, "
              "planet allowance preview, crew agent assignments, travel "
              "quests, deliveries and races. Home-galaxy invite routes "
              "stay private.",
     "href": "/starquest"},
]

_EVENTS = [
    ("Lantern Release Night", "festival", "Citizens across mixed planets "
     "release lanterns for travelers; citizen mini-quests pay bonus stars."),
    ("Comet Return Fair", "festival", "Traveling merchants dock at market "
     "planets; rare cosmetic patterns, rumor quests, no pay-to-win."),
    ("Kindness Tournament Week", "tournament", "Diplomacy and helping "
     "quests score double reputation across the network."),
    ("New Season Premiere Night", "season", "TV worlds rotate rivals, "
     "festivals and episode quests; watch-party rooms open on Starwire."),
    ("Magic Royale Nebula Cup", "tournament", "Squad arena event — "
     "opponents labelled AI bots until live human matches are verified."),
    ("Great Story Swap", "festival", "Library steps on story planets "
     "trade citizen tales; publish yours to Starwire for credits."),
]


def _h(*parts: object) -> int:
    return int(hashlib.sha256(
        "|".join(str(p) for p in parts).encode()).hexdigest()[:12], 16)


def graph_counts(db=None) -> dict:
    counts = additions.dynamic_counts(db) if db is not None else reg.counts()
    total = counts["total"]
    return {
        "planets": total,
        "base_planets": reg.TOTAL_PLANETS,
        "james_published_planets": total - reg.TOTAL_PLANETS,
        "by_class": counts["by_class"],
        # Strict minimum: every base planet 500+ citizens. Expected
        # model uses the population roll average (~1,325/planet);
        # James additions counted at the 500 minimum (their stated
        # population may be higher). Seeded identities instantiate
        # when met — never billions stored/simulated at once.
        "citizens_min": reg.TOTAL_PLANETS * 500
        + max(0, total - reg.TOTAL_PLANETS) * 500,
        "citizens_expected_model": round(reg.TOTAL_PLANETS * 1325)
        + max(0, total - reg.TOTAL_PLANETS) * 500,
        "skills": counts.get("skills_total", 80),
        "layers": len(LAYERS),
        "edge_model": ("deterministic mixed-neighbor + same-genre + "
                       "skill-kin + opposite-portal edges per planet "
                       "(addressable graph, no billions of stored edges)"),
        "edges_per_planet": 9,
        "addressable_edges": total * 9,
    }


def neighbors(pid: str, db=None) -> dict | None:
    parsed = reg.parse_planet_id(pid)
    addition_detail = additions.detail(db, pid) if db is not None else None
    if not parsed and not addition_detail:
        return None
    cls, n = parsed if parsed else (addition_detail["cls"], 1)
    detail = addition_detail or reg.detail(pid)
    mixed = list(detail["neighbors_mixed"]) if detail else []
    if db is not None:
        for p in additions.planet_summaries(db):
            if p["id"] != pid and p["id"] not in {x["id"] for x in mixed}:
                mixed.append(p)
            if len(mixed) >= 8:
                break
    # Same-genre kin: stride by genre cycle within class.
    kin = []
    stride = {"movie": 20, "game": 20, "tv": 25}.get(cls)
    if stride:
        for k in (1, 2, 3):
            m = n + stride * k
            if m <= reg.COUNTS[cls]:
                kin.append(reg._summary(cls, m))
    # Skill kin: another class planet sharing the first skill theme.
    if db is not None and detail:
        kin.extend([p for p in additions.planet_summaries(db)
                    if p["id"] != pid and p["genre"] == detail.get("genre")][:3])
    skill_kin = []
    if db is not None and detail:
        skill_kin.extend([p for p in additions.planet_summaries(db)
                          if p["id"] != pid and set(p["skills"]) & set(detail.get("skills") or [])][:3])
    for c in ("app_tool", "movie", "game", "tv"):
        if c == cls:
            continue
        m = (_h(pid, c, "skill-kin") % reg.COUNTS[c]) + 1
        skill_kin.append(reg._summary(c, m))
    return {"planet_id": pid, "mixed_neighbors": mixed,
            "same_genre_kin": kin, "skill_kin": skill_kin,
            "citizen_referrals": _referrals(pid, mixed[:2])}


def _referrals(pid: str, targets: list[dict]) -> list[dict]:
    out = []
    for t in targets:
        out.append({
            "from_planet": pid, "to_planet": t["id"],
            "to_name": t["name"],
            "message": (f"A citizen here has family on {t['name']} — "
                        "they asked explorers to carry a parcel and "
                        "check on their cousin's mini-quest."),
            "kind": "citizen_referral", "credit_cost": 1,
            "note": "Accepting the referral quest costs 1 credit "
                    "(owner free); preview free.",
        })
    return out


def journey(from_id: str, to_id: str, stops: int = 3, db=None) -> dict | None:
    """Cross-class route: origin → mixed waypoint planets → destination."""
    a = reg.parse_planet_id(from_id)
    b = reg.parse_planet_id(to_id)
    start = additions.resolve_summary(db, from_id) if db is not None else (reg._summary(*a) if a else None)
    end = additions.resolve_summary(db, to_id) if db is not None else (reg._summary(*b) if b else None)
    if not start or not end:
        return None
    stops = max(0, min(stops, 6))
    classes = ["app_tool", "movie", "game", "tv"]
    route = [start]
    used = {from_id, to_id}
    for k in range(stops):
        cls = classes[(_h(from_id, to_id, k) + k) % 4]
        n = (_h(to_id, from_id, "waypoint", k) % reg.COUNTS[cls]) + 1
        pid = reg.planet_id(cls, n)
        if pid in used:
            n = (n % reg.COUNTS[cls]) + 1
            pid = reg.planet_id(cls, n)
        used.add(pid)
        route.append(reg._summary(cls, n))
    route.append(end)
    legs = []
    for x, y in zip(route, route[1:]):
        legs.append({
            "from": x["id"], "to": y["id"],
            "from_name": x["name"], "to_name": y["name"],
            "lane": ("portal ring" if x["cls"] != y["cls"]
                     else "ship lane"),
            "travel_minutes": 2 + (_h(x["id"], y["id"]) % 18),
            "credit_cost": 1,
            "allowance": ("counts once if destination is a new planet "
                          "for you; revisits never count again"),
        })
    return {
        "route": route, "legs": legs,
        "total_travel_minutes": sum(l["travel_minutes"] for l in legs),
        "total_credits": sum(l["credit_cost"] for l in legs),
        "credit_note": ("Journey preview free. Each travel leg 1 credit "
                        "on success (tier discounts apply, owner free); "
                        "new planets count once toward allowance, "
                        "Multiverse/owner explore all current + future planets."),
        "ship_note": ("Your ship, companion, hologram assistant and "
                      "robot crew travel with you; crew can be assigned "
                      "pilot/navigator/scout stations for the route."),
    }


def recommendations(seed_id: str = "", skill: str = "",
                    limit: int = 8, db=None) -> dict:
    limit = max(1, min(limit, 24))
    if skill:
        res = (additions.browse(db, skill=skill, page=1, page_size=limit) if db is not None else reg.browse(skill=skill, page=1, page_size=limit))
        return {"basis": f"skill:{skill}", "planets": res["planets"],
                "total_matching": res["total"]}
    parsed = reg.parse_planet_id(seed_id) if seed_id else None
    if parsed or (db is not None and seed_id.startswith("james-")):
        nb = neighbors(seed_id, db=db) or {}
        pool = (nb.get("mixed_neighbors", []) + nb.get("same_genre_kin", [])
                + nb.get("skill_kin", []))
        seen, out = set(), []
        for p in pool:
            if p["id"] not in seen:
                seen.add(p["id"])
                out.append(p)
        return {"basis": f"neighbors of {seed_id}",
                "planets": out[:limit], "total_matching": len(out)}
    res = (additions.browse(db, sort="mixed", page=1, page_size=limit) if db is not None else reg.browse(sort="mixed", page=1, page_size=limit))
    return {"basis": "mixed universe starter route",
            "planets": res["planets"], "total_matching": res["total"]}


def events(db=None) -> dict:
    day = int(time.time() // 86400)
    live = []
    for i, (name, kind, blurb) in enumerate(_EVENTS):
        live.append({"name": name, "kind": kind, "blurb": blurb,
                     "status": "live" if (day + i) % 3 else "upcoming",
                     "href": "/starwire",
                     "note": "AI citizen activity labelled; top users "
                             "real opt-in only; announcements "
                             "owner-approved."})
    total = additions.dynamic_counts(db)["total"] if db is not None else reg.TOTAL_PLANETS
    if db is not None:
        for item in additions.starwire_additions(db)[-5:]:
            live.insert(0, {
                "name": f"James published: {item['name']}",
                "kind": "owner_announcement", "status": "live",
                "blurb": item.get("description") or "New Multiverse addition on Starwire screens.",
                "href": item.get("href") or "/starwire",
                "note": "Owner-approved published addition; drafts/proposals never announced.",
            })
    return {"events": live,
            "ticker": (f"{total:,} PLANETS MIXED TOGETHER · 50,153 APP/TOOL "
                       "· 50,000 MOVIE · 50,000 GAME · 50,000 TV · "
                       "JAMES-PUBLISHED ADDITIONS ON STARWIRE · "
                       "500+ CITIZENS PER PLANET · EVERY CITIZEN OWN "
                       "QUEST + BRAIN · ONE-OF-ONE MARKETPLACE OPEN · "
                       "THREE STARS STILL HIDDEN")}


def status(db=None) -> dict:
    return {
        "network": "Magic of AI Multiverse Network",
        "layers": LAYERS,
        "graph": graph_counts(db),
        "presence": {
            "mode": "live_heartbeat_ghost_fallback",
            "note": ("Live planet-instance presence uses authenticated "
                     "heartbeats with a short TTL: real explorers 👤, "
                     "proximity/party/guild text chat, emotes, appear-"
                     "offline and block invisibility. Ghost/AI citizen "
                     "visits 🤖 remain clearly labelled fallback where "
                     "no real users are present; real users never faked. "
                     "Stranger voice off; party voice opt-in only."),
            "block": ("Personal block = mutual invisibility/silence "
                      "across presence, chat, voice, invites, search "
                      "and listings. Nobody is kicked or banned."),
            "privacy": ("Appear-offline, private home galaxies "
                        "(invite-only 15/3/2), stranger voice off by "
                        "default, no real location, no finance/private "
                        "data on any screen."),
        },
        "agent_separation": (
            "User hologram/robot/companion agents act only inside their "
            "user's permissions and credits. Sovereign + 5,000 workforce "
            "are owner-only and invisible; no user-agent path to owner "
            "finance/users/systems/main-planet creation."),
        "economy": ("Browsing/search/journey previews free; entering "
                    "counts allowance once; travel/actions/publishing/"
                    "tasks cost credits shown first, success-only; "
                    "owner James free/unlimited; no refunds; "
                    "one-of-one marketplace, app/website 90/10."),
        "systems": ["catalog registry", "search index", "planet detail",
                    "network graph", "journey router",
                    "character/citizen brain", "quest + mini-game",
                    "economy/credits/marketplace", "moderation/safety",
                    "Starwire event/news index", "presence (live heartbeat + ghost fallback)", "provider router/health",
                    "background audit/index jobs", "CDN/SW cache"],
        "storage": (additions.dynamic_counts(db) if db is not None else reg.counts())["storage"],
    }
