"""v38 Starphone + inside stories + playable games + HD/4K locks.

James Dec 24, 2026 1:31-1:36 AM EST: avatar phone/friends/calls,
map unlock/teleport, spaceship flight to new planets, same-planet
co-op; stories/plots all planets + inside character/citizen
stories + side/mini quests + at least 3 full-detail playable
mini-games/planet; HD and 4K detail every planet; keep working on
everything. Exact 1,000,153 base; everything costs credits other
than James owner 0; safety/social free exceptions plain; honest
WebRTC/QR/native-4K/catalog-vs-playable limits.
"""
import os
import pathlib
import sys
import uuid

os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")
sys.path.insert(0, os.path.dirname(os.path.dirname(
    os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))
from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402
from core.deps import init_db  # noqa: E402

init_db()
client = TestClient(main.app)
PW = "test-password-123"
ROOT = pathlib.Path(__file__).resolve().parents[3]
WEB = ROOT / "apps" / "web"


def read(path: pathlib.Path) -> str:
    return path.read_text(encoding="utf-8", errors="ignore")


def headers(name="Explorer"):
    email = f"v38-{uuid.uuid4().hex[:12]}@example.com"
    r = client.post("/auth/register",
                    json={"email": email, "password": PW, "name": name})
    tok = (r.json().get("access_token") or r.json().get("token")) \
        if r.status_code in (200, 201) else None
    if not tok:
        r = client.post("/auth/login",
                        json={"email": email, "password": PW})
        tok = r.json().get("access_token") or r.json().get("token")
    assert tok, r.text
    return {"Authorization": f"Bearer {tok}"}


def status(h):
    r = client.get("/v1/starphone/status", headers=h)
    assert r.status_code == 200, r.text
    return r.json()


def test_source_locks_starphone_stories_games_hd():
    router = read(ROOT / "apps/api/routers/starphone.py")
    client_tsx = read(WEB / "components/StarphoneClient.tsx")
    hud = read(WEB / "components/StarphoneHud.tsx")
    coop = read(WEB / "components/PlanetCoopPanel.tsx")
    inside = read(WEB / "lib/insideStoriesV38.ts")
    games = read(WEB / "lib/playableGamesV38.ts")
    games_panel = read(WEB / "components/PlayableMiniGamesPanel.tsx")
    hd = read(WEB / "lib/hdPlanetV38.ts")
    hd_panel = read(WEB / "components/HdPlanetPanel.tsx")
    detail = read(WEB / "components/PlanetDetailClient.tsx")
    voice = read(WEB / "lib/voiceCommands.ts")
    credits_py = read(ROOT / "apps/api/core/credits.py")
    policy = read(WEB / "lib/creditPolicy.ts")
    migration = read(ROOT / "packages/db/alembic/versions"
                     "/0021_starphone_friends_party_flight.py")

    for token in ("Starphone", "friend_code", "do_not_disturb",
                  "stranger_calls", "location_sharing",
                  "planet_teleport", "planet_scan",
                  "starphone_call", "starphone_group_call",
                  "invite_boost", "Teleport denied",
                  "fly your spaceship", "unlock_ceremony",
                  "party_reward", "WebRTC", "voice notes",
                  "never exact real", "1,000,153"):
        assert token.lower() in router.lower(), token
    for token in ("Answer / decline", "My map", "Spaceship Flight",
                  "Party Co-op", "friend-only"):
        assert token.lower() in (client_tsx + hud).lower(), token
    assert "qrCode" in client_tsx  # v39: local QR, lazy-loaded, no third-party service
    assert "RTCPeerConnection" in client_tsx
    assert "getUserMedia" in client_tsx
    assert "Same-planet co-op" in coop
    assert "Cross-planet voice" in coop

    for token in ("featuredInside", "citizenInside", "factionPlot",
                  "villainInside", "keeperArc", "companionArc",
                  "historyLore", "chapterTwoHook", "spoiler",
                  "1,000,153", "owner James always 0"):
        assert token in inside, token
    assert "gamesPerPlanet: 4" in games
    assert "catalogEngines" in games and "mechanicFamilies: 8" in games
    for mechanic in ("pairs", "sequence", "hidden", "timing",
                     "quiz", "sort", "number", "target"):
        assert f'"{mechanic}"' in games, mechanic
    for token in ("PlayableMiniGamesPanel", "InsideStoriesPanel",
                  "HdPlanetPanel", "PlanetCoopPanel"):
        assert token in detail, token
    assert "minigame_play" in games_panel
    assert "labelled bot" in games_panel
    assert "anti-farm" in games_panel

    for token in ("3840", "2160", "rendered-2160", "Native 4K only",
                  "resolution-independent", "phones default",
                  "hd_4k_export", "1,000,153"):
        assert token.lower() in (hd + hd_panel).lower(), token
    assert "verifyDimensions" in hd_panel
    assert "measured" in hd_panel

    for action in ("planet_teleport", "planet_scan", "starphone_call",
                   "starphone_group_call", "invite_boost",
                   "hd_4k_export"):
        assert action in credits_py, action
        assert action in policy, action
    assert "0021_starphone_friends_party_flight" in migration
    assert "0020_planet_presence_chat" in migration
    for phrase in ("call", "open my map", "teleport to",
                   "fly to a new planet", "starphone"):
        assert phrase in voice.lower(), phrase
    banned = ("Disney", "DreamWorks", "Pixar", "Marvel", "Hogwarts",
              "Fortnite", "Pokemon", "Star Wars")
    for word in banned:
        assert word not in inside + games + hd, word


def test_friends_invites_messages_calls_safety():
    a, b, c = headers("Astra"), headers("Briar"), headers("Cosmo")
    sa, sb = status(a), status(b)
    assert sa["friend_code"].startswith("STAR-")
    assert sa["settings"]["friend_only"] is True
    assert sa["settings"]["stranger_calls"] is False
    assert sa["settings"]["location_sharing"] == "off"
    assert sa["map"]["fog_note"]
    assert "1,000,153" in sa["map"]["fog_note"]

    # Stranger call/message/invite denied before friendship.
    r = client.post("/v1/starphone/calls", headers=c,
                    json={"callee": sa["me"]["id"]})
    assert r.status_code == 403, r.text
    r = client.post("/v1/starphone/messages", headers=c,
                    json={"recipient": sa["me"]["id"], "text": "hi"})
    assert r.status_code == 403, r.text

    # Search by code, request, accept — all free.
    r = client.get("/v1/starphone/friends/search", headers=a,
                   params={"q": sb["friend_code"]})
    assert r.status_code == 200 and r.json()["results"], r.text
    r = client.post("/v1/starphone/friends/request", headers=a,
                    json={"target": sb["friend_code"]})
    assert r.status_code == 200 and r.json()["status"] == "pending"
    assert r.json()["credits_charged"] == 0
    incoming = status(b)["incoming_requests"]
    assert len(incoming) == 1
    r = client.post(
        f"/v1/starphone/friends/{incoming[0]['link_id']}/respond",
        headers=b, json={"accept": True})
    assert r.status_code == 200 and r.json()["status"] == "accepted"

    # Invite (boosted = 1 credit success-only) + accept free.
    r = client.post("/v1/starphone/invites", headers=a, json={
        "recipient": sb["me"]["id"], "kind": "party",
        "planet_id": "movie-1", "party_code": "",
        "message": "Adventure with me", "boosted": True})
    assert r.status_code == 200, r.text
    assert r.json()["credits_charged"] == 1
    invite_id = r.json()["invite"]["id"]
    r = client.post(f"/v1/starphone/invites/{invite_id}/respond",
                    headers=b, json={"accept": True})
    assert r.status_code == 200 and r.json()["route"] == "/planets/movie-1"

    # Messages + voice-note transcript free; unsafe text blocked.
    r = client.post("/v1/starphone/messages", headers=a, json={
        "recipient": sb["me"]["id"], "kind": "text",
        "text": "Meet me on Velvet Harbor"})
    assert r.status_code == 200 and r.json()["credits_charged"] == 0
    r = client.post("/v1/starphone/messages", headers=b, json={
        "recipient": sa["me"]["id"], "kind": "voice_note",
        "text": "On my way, flying my spaceship"})
    assert r.status_code == 200
    assert r.json()["message"]["kind"] == "voice_note"
    r = client.get(f"/v1/starphone/messages/{sb['me']['id']}", headers=a)
    assert len(r.json()["messages"]) == 2
    r = client.post("/v1/starphone/messages", headers=a, json={
        "recipient": sb["me"]["id"],
        "text": "email me at secret@example.com"})
    assert r.status_code == 422, r.text

    # Declined call: nobody charged.
    r = client.post("/v1/starphone/calls", headers=a,
                    json={"callee": sb["me"]["id"]})
    assert r.status_code == 200, r.text
    call_id = r.json()["call"]["id"]
    assert r.json()["credits_charged"] == 0
    r = client.post(f"/v1/starphone/calls/{call_id}/respond",
                    headers=b, json={"action": "decline"})
    assert r.status_code == 200
    assert r.json()["call"]["status"] == "declined"
    assert r.json()["credits_charged"] == 0

    # Accepted call: caller charged once, callee free, signaling
    # participant-only.
    r = client.post("/v1/starphone/calls", headers=a,
                    json={"callee": sb["me"]["id"]})
    call_id = r.json()["call"]["id"]
    r = client.post(f"/v1/starphone/calls/{call_id}/signal",
                    headers=a,
                    json={"type": "offer", "data": {"sdp": "test"}})
    assert r.status_code == 200, r.text
    r = client.get(f"/v1/starphone/calls/{call_id}", headers=c)
    assert r.status_code == 404, r.text
    r = client.post(f"/v1/starphone/calls/{call_id}/respond",
                    headers=b, json={"action": "accept"})
    assert r.status_code == 200, r.text
    # v39: accept is free; charge finalizes only on connect.
    assert r.json()["call"]["credits_charged"] == 0
    r = client.post(f"/v1/starphone/calls/{call_id}/connected", headers=a)
    assert r.status_code == 200 and r.json()["call"]["credits_charged"] == 1
    r = client.get(f"/v1/starphone/calls/{call_id}", headers=b)
    assert r.json()["call"]["signals"], r.text
    r = client.post(f"/v1/starphone/calls/{call_id}/respond",
                    headers=a, json={"action": "end"})
    assert r.json()["call"]["status"] == "ended"

    # Do-not-disturb blocks ringing, nothing charged.
    client.post("/v1/starphone/settings", headers=b,
                json={"do_not_disturb": True})
    r = client.post("/v1/starphone/calls", headers=a,
                    json={"callee": sb["me"]["id"]})
    assert r.status_code == 409, r.text
    client.post("/v1/starphone/settings", headers=b,
                json={"do_not_disturb": False})

    # Block = mutual invisibility (404), not a ban/kick.
    d, e = headers("Della"), headers("Ember")
    sd, se = status(d), status(e)
    client.post("/v1/starphone/friends/request", headers=d,
                json={"target": se["friend_code"]})
    link = status(e)["incoming_requests"][0]["link_id"]
    client.post(f"/v1/starphone/friends/{link}/respond",
                headers=e, json={"accept": True})
    r = client.post("/v1/social/blocks", headers=d,
                    json={"user_id": se["me"]["id"]})
    assert r.status_code in (200, 201), r.text
    r = client.get("/v1/starphone/friends/search", headers=d,
                   params={"q": se["friend_code"]})
    assert r.json()["results"] == []
    r = client.post("/v1/starphone/messages", headers=e, json={
        "recipient": sd["me"]["id"], "text": "hello?"})
    assert r.status_code == 404, r.text


def test_map_flight_unlock_teleport_party_coop():
    a, b = headers("Pilot"), headers("Buddy")
    sa, sb = status(a), status(b)
    client.post("/v1/starphone/friends/request", headers=a,
                json={"target": sb["friend_code"]})
    link = status(b)["incoming_requests"][0]["link_id"]
    client.post(f"/v1/starphone/friends/{link}/respond",
                headers=b, json={"accept": True})

    planet_id = "game-12345"
    # Locked planet teleport denied, nothing charged.
    r = client.post("/v1/starphone/map/teleport", headers=a, json={
        "destination": planet_id,
        "idempotency_key": f"test-locked-{uuid.uuid4().hex}"})
    assert r.status_code == 403, r.text
    assert "fly" in r.text.lower()

    # Fly spaceship to the new planet: flight + scan charged once.
    r = client.post("/v1/starphone/flight/start", headers=a,
                    json={"planet_id": planet_id})
    assert r.status_code == 200, r.text
    flight = r.json()["flight"]
    assert r.json()["credits_charged"] == 1
    assert len(flight["route"]["events"]) == 4
    r = client.post(f"/v1/starphone/flight/{flight['id']}/scan",
                    headers=a, json={})
    assert r.status_code == 200 and r.json()["credits_charged"] == 1
    assert r.json()["discovery"]["story_hook"]
    r = client.post(f"/v1/starphone/flight/{flight['id']}/scan",
                    headers=a, json={})
    assert r.json()["charged_now"] is False  # idempotent scan

    # Too few events cannot land; 3 events unlocks + allowance once.
    r = client.post(f"/v1/starphone/flight/{flight['id']}/complete",
                    headers=a, json={"events_completed": 1})
    assert r.status_code == 422, r.text
    r = client.post(f"/v1/starphone/flight/{flight['id']}/complete",
                    headers=a, json={"events_completed": 3})
    assert r.status_code == 200, r.text
    assert "unlocked on your personal" in r.json()["unlock_ceremony"]
    assert r.json()["explored"]["counted"] is True
    explored_before = status(a)["map"]["allowance"]["explored_count"]

    # Now teleport works (1 credit, idempotent), no recount.
    key = f"test-teleport-{uuid.uuid4().hex}"
    r = client.post("/v1/starphone/map/teleport", headers=a, json={
        "destination": planet_id, "idempotency_key": key})
    assert r.status_code == 200, r.text
    assert r.json()["route"] == f"/planets/{planet_id}"
    assert r.json()["credits_charged"] == 1
    r = client.post("/v1/starphone/map/teleport", headers=a, json={
        "destination": planet_id, "idempotency_key": key})
    assert r.json()["charged_now"] is False
    assert status(a)["map"]["allowance"]["explored_count"] \
        == explored_before
    unlocked = {p["planet_id"] for p in status(a)["map"]["unlocked"]}
    assert planet_id in unlocked

    # Flying again to an unlocked planet points at teleport.
    r = client.post("/v1/starphone/flight/start", headers=a,
                    json={"planet_id": planet_id})
    assert r.status_code == 409, r.text
    assert "teleport" in r.text.lower()

    # Same-planet party co-op: host, join free, entry each,
    # shared objectives, vitals/revive, individual anti-farm reward.
    r = client.post("/v1/starphone/party", headers=a, json={
        "planet_id": planet_id, "activity_kind": "minigame",
        "activity_ref": planet_id, "title": "Co-op mini-game party"})
    assert r.status_code == 200, r.text
    # Base party_host = 2; trial tier pays 25% (ceil, min 1) = 1.
    assert r.json()["credits_charged"] == 1
    code = r.json()["party"]["code"]
    r = client.post("/v1/starphone/party/join", headers=b,
                    json={"code": code})
    assert r.status_code == 200 and r.json()["credits_charged"] == 0
    assert len(r.json()["party"]["members"]) == 2
    for h in (a, b):
        r = client.post(f"/v1/starphone/party/{code}/start",
                        headers=h, json={})
        assert r.status_code == 200, r.text
        assert r.json()["credits_charged"] == 1
    # Idempotent entry replay.
    r = client.post(f"/v1/starphone/party/{code}/start",
                    headers=a, json={})
    assert r.json()["charged_now"] is False
    # Vitals down + revive.
    r = client.post(f"/v1/starphone/party/{code}/vitals",
                    headers=b, json={"health": 0, "mana": 5})
    member = [m for m in r.json()["party"]["members"]
              if m["user"]["id"] == sb["me"]["id"]][0]
    assert member["status"] == "down"
    r = client.post(f"/v1/starphone/party/{code}/action",
                    headers=a, json={"action": "revive",
                                     "target_user_id": sb["me"]["id"]})
    member = [m for m in r.json()["party"]["members"]
              if m["user"]["id"] == sb["me"]["id"]][0]
    assert member["health"] >= 50 and member["status"] == "playing"
    for _ in range(3):
        r = client.post(f"/v1/starphone/party/{code}/action",
                        headers=a, json={"action": "objective"})
        assert r.status_code == 200, r.text
    r = client.post(f"/v1/starphone/party/{code}/action",
                    headers=a, json={"action": "complete"})
    assert r.status_code == 200 and r.json()["reward"]["xp"] > 0
    r = client.post(f"/v1/starphone/party/{code}/action",
                    headers=a, json={"action": "complete"})
    assert r.json()["already_claimed"] is True
    assert r.json()["reward"] is None
    # Friend's individual reward is separate.
    r = client.post(f"/v1/starphone/party/{code}/action",
                    headers=b, json={"action": "complete"})
    assert r.json()["reward"] is not None
    assert sa["me"]["id"] != sb["me"]["id"]


def test_v38_integration_manual_version_mounts_party_price():
    """Integration finish after v37 live proof (cc8be2d): manual v6,
    version/SW v38 together, flagship + world panel mounts, and ONE
    party-host price everywhere (base 2, tier discounts)."""
    manual = read(WEB / "lib" / "manual.ts")
    version = read(WEB / "lib" / "version.ts")
    sw = read(WEB / "public" / "sw.js")
    assert "Summon Manual v7" in manual  # v39 supersedes v6
    assert 'id: "starphone"' in manual
    for token in ("Starphone", "STAR- friend code", "QR codes are generated locally",
                  "no TURN server", "Voice notes are",
                  "Teleport back to any unlocked planet",
                  "fly your spaceship there first",
                  "party host base 2 credits everywhere",
                  "Inside stories on every planet",
                  "4 playable full-detail instances per planet",
                  "HD and 4K detail on every planet",
                  "rendered-2160 only at verified",
                  "phone screen is never claimed to be 4K",
                  "friend add/accept/decline/unfriend",
                  "owner James"):
        assert token in manual, token
    assert "reliability-core-v39" in version
    assert "v39-2026-12-24-reliability-core" in version
    assert "v39-2026-12-24-reliability-core" in sw
    assert "1,000,153" in version and "1,000,153" in manual
    # Flagship mounts: all four panels in the shared client (8 routes).
    flagship = read(WEB / "components" / "GenreFlagshipClient.tsx")
    for panel in ("InsideStoriesPanel", "PlayableMiniGamesPanel",
                  "HdPlanetPanel", "PlanetCoopPanel"):
        assert flagship.count(panel) >= 2, panel  # import + mount
    # World mounts: full set Magic Pot + Team Avenge; co-op+HD
    # Theater/Starwire/Oracle; co-op Royale + home galaxy.
    def page(slug):
        return read(WEB / "app" / "(user)" / slug / "page.tsx")
    for slug in ("magic-pot-world", "team-magic-avenge"):
        for panel in ("InsideStoriesPanel", "PlayableMiniGamesPanel",
                      "HdPlanetPanel", "PlanetCoopPanel"):
            assert panel in page(slug), (slug, panel)
    for slug in ("magic-theater-planet", "starwire", "search-planet"):
        assert "PlanetCoopPanel" in page(slug), slug
        assert "HdPlanetPanel" in page(slug), slug
    for slug in ("magic-royale", "my-galaxy"):
        assert "PlanetCoopPanel" in page(slug), slug
    # Starquest panels deliberately queued (14 clients already;
    # lazy-split first) — locked so the queue stays honest.
    assert "PlanetCoopPanel" not in page("starquest")
    # Unified party price: Theater hosts via party_host endpoint,
    # flat theater-party receipt retired server-side.
    theater = read(WEB / "components" / "MagicTheaterClient.tsx")
    assert 'godPost<any>("v1/starphone/party"' in theater
    assert "2 credits base (tier discounts, owner free)" in theater
    assert 'chargeLocalTool("theater-party")' not in theater
    tools = read(ROOT / "apps" / "api" / "routers" / "tools.py")
    assert '"theater-party"' not in tools.split("REAL_TOOL_IDS = {")[1] \
        .split("}")[0]
    # Invite/party slug allowance for flagship/world surfaces.
    starphone = read(ROOT / "apps" / "api" / "routers" / "starphone.py")
    assert "KNOWN_WORLD_IDS" in starphone
    assert starphone.count("KNOWN_WORLD_IDS") >= 3  # v39 canonical helper centralizes
