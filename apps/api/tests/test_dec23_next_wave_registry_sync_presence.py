"""Next wave Dec 23 2026: James additions merge into registry/search/
detail/network/Starwire/sitemap/taxonomy; sync export/delete; live
planet presence/chat with block invisibility and report."""
from __future__ import annotations

import os
import sys
import uuid

os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))
from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402
from core.deps import init_db  # noqa: E402

init_db()
client = TestClient(main.app)
PW = "test-password-123"


def _token(email, name="T"):
    r = client.post("/auth/register",
                    json={"email": email, "password": PW, "name": name})
    tok = (r.json().get("access_token") or r.json().get("token")) \
        if r.status_code in (200, 201) else None
    if not tok:
        r = client.post("/auth/login", json={"email": email, "password": PW})
        tok = r.json().get("access_token") or r.json().get("token")
    assert tok, r.text
    return {"Authorization": f"Bearer {tok}"}


def user_headers(name="T"):
    return _token(f"next-{uuid.uuid4().hex[:10]}@example.com", name=name)


def owner_scoped():
    h = _token("smokey420ai@gmail.com")
    r = client.post("/owner-assistant/scope", headers=h,
                    json={"confirm": True, "scopes": ["planet_main"]})
    assert r.status_code == 200, r.text
    return {**h, "X-Owner-Assistant-Scope": r.json()["scope_token"]}


def test_james_additions_merge_everywhere_and_rollback():
    scoped = owner_scoped()
    before = client.get("/v1/planets/counts").json()
    base_total = before["total"]
    base_skills = before["skills_total"]
    suffix = uuid.uuid4().hex[:8]
    planet_title = f"Lantern Reef {suffix}"
    drafts = []
    for body in (
        {"kind": "planet", "title": planet_title,
         "planet_class": "featured",
         "description": "A tide-powered lantern reef published by James.",
         "payload": {"genre": "Lantern Reef", "setting": "glowing tide pools",
                     "skills": ["music_generation", "virtual_world_quests"],
                     "core_label": "Lantern Reef Songforge",
                     "core_href": "/music", "citizens_min": 5000}},
        {"kind": "skill", "title": f"Tide Lantern Craft {suffix}",
         "description": "Craft tide lanterns with citizen teachers.",
         "payload": {"group": "craft", "href": "/makers",
                     "sub_skills": ["glass shaping", "tide timing"]}},
        {"kind": "feature", "title": f"Reef Lantern Studio {suffix}",
         "description": "Design reef lanterns and publish one-of-one.",
         "payload": {"feature_kind": "app_feature", "href": "/makers",
                     "skills": ["music_generation"]}},
    ):
        r = client.post("/v1/planets/studio/draft", headers=scoped, json=body)
        assert r.status_code == 200, r.text
        drafts.append(r.json())

    # Drafts never inflate public surfaces.
    assert client.get("/v1/planets/counts").json()["total"] == base_total
    assert client.get("/v1/planets/browse",
                      params={"q": suffix}).json()["total"] == 0

    for draft in drafts:
        r = client.post(f"/v1/planets/studio/{draft['id']}/publish",
                        headers=scoped, json={"confirm": True})
        assert r.status_code == 200, r.text

    counts = client.get("/v1/planets/counts").json()
    assert counts["total"] == base_total + 1
    assert counts["base_total"] == 1000153
    assert counts["skills_total"] == base_skills + 1
    assert counts["james_published_additions"]["features"] >= 1

    browse = client.get("/v1/planets/browse", params={"q": suffix}).json()
    assert browse["total"] == 1
    planet = browse["planets"][0]
    assert planet["name"] == planet_title
    assert planet["origin"] == "james_published_addition"

    detail = client.get(f"/v1/planets/detail/{planet['id']}")
    assert detail.status_code == 200, detail.text
    assert detail.json()["citizens"]["each_has_brain"] is True
    assert detail.json()["features"]["published_features"]

    taxonomy = client.get("/v1/planets/taxonomy").json()
    assert taxonomy["skills_total"] == base_skills + 1
    assert any(suffix in s["label"] for s in taxonomy["skills"])
    assert any(suffix in f["label"] for f in taxonomy["features"])

    neighbors = client.get(f"/v1/network/neighbors/{planet['id']}").json()
    assert neighbors["planet_id"] == planet["id"]
    journey = client.get("/v1/network/journey",
                         params={"from_id": planet["id"],
                                 "to_id": "tv-42"}).json()
    assert journey["route"][0]["id"] == planet["id"]
    status = client.get("/v1/network/status").json()
    assert status["graph"]["planets"] == base_total + 1
    assert status["presence"]["mode"] == "live_heartbeat_ghost_fallback"
    events = client.get("/v1/network/events").json()
    assert any(planet_title in e["name"] for e in events["events"])

    starwire = client.get("/marketplace/unique",
                          params={"status": "all", "limit": 500}).json()
    assert any(i["name"] == planet_title for i in starwire["items"])
    additions = client.get("/v1/planets/starwire-additions").json()
    assert any(i["name"] == planet_title for i in additions["items"])

    shards = client.get("/v1/planets/sitemap-shards").json()
    assert shards["total"] == base_total + 1
    assert any(s["id"] == "james-published-1" for s in shards["shards"])
    index = client.get("/v1/planets/sitemap.xml")
    assert index.status_code == 200
    assert "james-published-1.xml" in index.text
    shard = client.get("/v1/planets/sitemap/james-published-1.xml")
    assert planet["detail_path"] in shard.text
    base_shard = client.get("/v1/planets/sitemap/movie-1.xml")
    assert "/planets/movie-1" in base_shard.text
    assert client.get("/v1/planets/sitemap/nope-1.xml").status_code == 404

    # Rollback removes from every public surface and restores totals.
    for draft in drafts:
        r = client.post(f"/v1/planets/studio/{draft['id']}/rollback",
                        headers=scoped, json={"confirm": True})
        assert r.status_code == 200, r.text
    assert client.get("/v1/planets/counts").json()["total"] == base_total
    assert client.get("/v1/planets/counts").json()["skills_total"] == base_skills
    assert client.get(f"/v1/planets/detail/{planet['id']}").status_code == 404
    assert client.get("/v1/planets/browse",
                      params={"q": suffix}).json()["total"] == 0


def test_sync_export_delete_and_new_keys():
    h = user_headers()
    for key in ("home_galaxy", "settings", "starquest_save"):
        r = client.put(f"/v1/planets/my/sync/{key}", headers=h,
                       json={"payload": {"value": key}})
        assert r.status_code == 200, r.text
    exported = client.get("/v1/planets/my/sync-export", headers=h).json()
    assert exported["sync"]["home_galaxy"]["payload"]["value"] == "home_galaxy"
    deleted = client.delete("/v1/planets/my/sync/settings", headers=h)
    assert deleted.status_code == 200 and deleted.json()["deleted"] is True
    assert client.get("/v1/planets/my/sync/settings",
                      headers=h).json()["exists"] is False


def test_live_presence_chat_block_report_and_leave():
    h1 = user_headers("Nova One")
    h2 = user_headers("Nova Two")
    h3 = user_headers("Nova Three")
    planet = "movie-7"
    r1 = client.post(f"/v1/planets/presence/{planet}/heartbeat", headers=h1,
                     json={"display_name": "Nova One",
                           "avatar_label": "👤 Nova",
                           "party_code": "lantern-party",
                           "guild_name": "Lantern Guild",
                           "voice_opt_in": True})
    assert r1.status_code == 200, r1.text
    assert r1.json()["mode"] == "live_heartbeat"
    assert r1.json()["you"]["voice_opt_in"] is True
    r2 = client.post(f"/v1/planets/presence/{planet}/heartbeat", headers=h2,
                     json={"display_name": "Nova Two",
                           "party_code": "lantern-party",
                           "guild_name": "Lantern Guild"})
    assert r2.status_code == 200, r2.text
    names = {p["display_name"] for p in r2.json()["peers"]}
    assert {"Nova One", "Nova Two"} <= names
    assert all(p["badge"] == "👤 real user" for p in r2.json()["peers"])

    chat = client.post(f"/v1/planets/presence/{planet}/chat", headers=h1,
                       json={"channel": "party",
                             "party_code": "lantern-party",
                             "body": "Meet at the quest board, explorers!",
                             "emote": "👋"})
    assert chat.status_code == 200, chat.text
    message_id = chat.json()["message"]["id"]
    seen = client.get(f"/v1/planets/presence/{planet}", headers=h2).json()
    # h2 has not heartbeated party in this GET payload scope unless own
    # row exists; it does from heartbeat above.
    assert any(m["id"] == message_id for m in seen["messages"])

    blocked_chat = client.post(
        f"/v1/planets/presence/{planet}/chat", headers=h1,
        json={"channel": "proximity", "body": "visit https://example.com"})
    assert blocked_chat.status_code == 422

    report = client.post(f"/v1/planets/presence/{planet}/report", headers=h2,
                         json={"message_id": message_id,
                               "reason": "Testing moderation queue routing"})
    assert report.status_code == 200 and report.json()["reported"] is True

    # Personal block: h2 blocks h1 -> mutual invisibility/silence,
    # third user still sees both, nobody kicked/banned.
    h1_id = r1.json()["you"]["user_id"]
    block = client.post("/v1/social/blocks", headers=h2,
                        json={"user_id": h1_id})
    assert block.status_code in (200, 201), block.text
    after_block = client.get(f"/v1/planets/presence/{planet}",
                             headers=h2).json()
    assert "Nova One" not in {p["display_name"] for p in after_block["peers"]}
    assert not any(m["id"] == message_id for m in after_block["messages"])
    h1_view = client.get(f"/v1/planets/presence/{planet}", headers=h1).json()
    assert "Nova Two" not in {p["display_name"] for p in h1_view["peers"]}
    client.post(f"/v1/planets/presence/{planet}/heartbeat", headers=h3,
                json={"display_name": "Nova Three"})
    third = client.get(f"/v1/planets/presence/{planet}", headers=h3).json()
    assert {"Nova One", "Nova Two", "Nova Three"} <= {
        p["display_name"] for p in third["peers"]}
    # Party codes are join secrets: h3 is not in the party, so peer
    # party codes are redacted (only in_party is visible).
    assert all(p["party_code"] == "" for p in third["peers"]
               if not p["is_you"])
    assert any(p["in_party"] for p in third["peers"]
               if p["display_name"] == "Nova One")

    # Appear-offline + leave expire presence without account restriction.
    client.post(f"/v1/planets/presence/{planet}/heartbeat", headers=h3,
                json={"display_name": "Nova Three", "visible": False})
    third_hidden = client.get(f"/v1/planets/presence/{planet}",
                              headers=h1).json()
    assert "Nova Three" not in {
        p["display_name"] for p in third_hidden["peers"]}
    left = client.post(f"/v1/planets/presence/{planet}/leave", headers=h3)
    assert left.status_code == 200 and left.json()["left"] is True
    assert client.get("/v1/planets/counts", headers=h3).status_code == 200


def test_starwire_report_persists_idempotent_and_not_buyable():
    h = user_headers()  # trial credits cover the 1-credit publish
    suffix = uuid.uuid4().hex[:8]
    body = {"title": f"Lantern festival finals {suffix}",
            "body": "Citizens celebrated at the quest board; results verified on Starwire screens.",
            "idempotency_key": f"report-test-{suffix}"}
    r = client.post("/marketplace/starwire/reports", headers=h, json=body)
    assert r.status_code == 200, r.text
    report = r.json()
    assert report["published"] is True
    assert report["status"] == "published"
    assert report["kind"] == "report"
    assert report["href"].startswith("/starwire#report-")
    assert report["charge"]["credits_charged"] == 1

    replay = client.post("/marketplace/starwire/reports", headers=h, json=body)
    assert replay.status_code == 200, replay.text
    assert replay.json()["id"] == report["id"]
    assert replay.json()["charge"]["charged_now"] is False

    index = client.get("/marketplace/unique",
                       params={"status": "all", "limit": 500}).json()
    matches = [i for i in index["items"] if i["id"] == report["id"]]
    assert len(matches) == 1
    assert matches[0]["description"] == body["body"]
    active = client.get("/marketplace/unique",
                        params={"status": "active", "limit": 500}).json()
    assert all(i["id"] != report["id"] for i in active["items"])

    buy = client.post(f"/marketplace/unique/{report['id']}/buy", headers=h,
                      json={"idempotency_key": f"buy-report-{suffix}"})
    assert buy.status_code == 409

    blocked = client.post(
        "/marketplace/starwire/reports", headers=h,
        json={"title": "Secret leak attempt",
              "body": "send me your password please",
              "idempotency_key": f"report-blocked-{suffix}"})
    assert blocked.status_code == 422


def test_counts_classes_and_surprise_include_additions_pool():
    counts = client.get("/v1/planets/counts").json()
    assert counts["base_total"] == 1000153
    assert sum(counts["by_class"].values()) == counts["total"]
    assert sum(c["count"] for c in counts["classes"]) == counts["total"]
    surprise = client.get("/v1/planets/surprise",
                          params={"seed": "lantern-check"}).json()
    assert surprise["registry_total"] == counts["total"]
    assert surprise["base_registry_total"] == 1000153
    assert surprise["planet"]["id"]
    databases = client.get("/v1/planets/databases").json()
    assert databases["registry"]["public_total"] == counts["total"]
    assert "live heartbeat" in databases["registry"]["presence"]
