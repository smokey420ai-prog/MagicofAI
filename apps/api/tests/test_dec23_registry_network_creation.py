"""Registry + Multiverse Network + creation governance + multi-DB map
(Dec 23, 2026 6:59-7:07 PM EST waves): all 1,000,153 planets inside (v27 +800,000),
searchable/browseable/openable; Oracle Lantern search planet inside
the count; users build home-galaxy planets (15/3/2) and only propose
main additions; James alone publishes main planets/features/skills
through Sovereign scope; drafts never inflate the public count."""
from __future__ import annotations
import os, sys, uuid
os.environ.setdefault("SEED_DEMO", "false"); os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "packages", "db"))
from fastapi.testclient import TestClient
import main
from core.deps import init_db
from core import planet_registry as reg
from core.owner_gateway import CAPABILITY_MATRIX as CAPABILITIES

init_db(); client = TestClient(main.app); PW = "test-password-123"


def _token(email):
    r = client.post("/auth/register",
                    json={"email": email, "password": PW, "name": "T"})
    tok = (r.json().get("access_token") or r.json().get("token")) \
        if r.status_code in (200, 201) else None
    if not tok:
        r = client.post("/auth/login", json={"email": email, "password": PW})
        tok = r.json().get("access_token") or r.json().get("token")
    assert tok, r.text
    return {"Authorization": f"Bearer {tok}"}


def user_headers():
    return _token(f"reg-{uuid.uuid4().hex[:10]}@example.com")


def owner_headers():
    return _token("smokey420ai@gmail.com")


def test_counts_exact_and_mixed_browse():
    r = client.get("/v1/planets/counts"); assert r.status_code == 200
    j = r.json()
    assert j["total"] == 1000153
    assert j["by_class"] == {"app_tool": 250153, "movie": 250000,
                             "game": 250000, "tv": 250000}
    assert j["app_tool_breakdown"]["runs_inside_total"] == 200614  # 614 catalog + 200,000 generated
    r = client.get("/v1/planets/browse", params={"page_size": 8})
    planets = r.json()["planets"]
    assert r.json()["total"] == 1000153
    assert [p["cls"] for p in planets] == \
        ["app_tool", "movie", "game", "tv"] * 2  # mixed, never segregated
    for p in planets:
        assert p["detail_path"] == f"/planets/{p['id']}"
        assert p["population"]["citizens_min"] >= 500
        assert p["fingerprint"] and p["skills"]


def test_detail_every_class_and_bounds_and_no_launch_url():
    for pid in ("app-tool-1", "app-tool-50153", "app-tool-50154",
                "app-tool-250153", "movie-1", "movie-50000",
                "movie-250000", "game-42", "tv-50000", "tv-50001",
                "tv-250000"):
        r = client.get(f"/v1/planets/detail/{pid}")
        assert r.status_code == 200, pid
        j = r.json()
        assert j["citizens"]["each_has_mini_quest"] is True
        assert j["citizens"]["each_has_brain"] is True
        assert j["features"]["core_first"] is True
        assert len(j["neighbors_mixed"]) >= 4
        assert "launch_url" not in str(j) and "embed_url" not in str(j)
    for pid in ("movie-250001", "tv-0", "tv-250001", "app-tool-250154", "nope-1"):
        assert client.get(f"/v1/planets/detail/{pid}").status_code == 404


def test_oracle_lantern_inside_count():
    s = reg._summary("app_tool", 50140)
    assert "Oracle Lantern" in s["name"]
    assert s["core"]["href"] == "/search-planet"
    assert reg.TOTAL_PLANETS == 1000153  # flagship inside count
    r = client.get("/v1/planets/browse",
                   params={"q": "oracle lantern", "cls": "app_tool"})
    assert any(p["id"] == "app-tool-50140" for p in r.json()["planets"])


def test_search_and_skill_and_audit():
    r = client.get("/v1/planets/browse", params={"q": "wizard"})
    assert r.json()["total"] > 1000
    r = client.get("/v1/planets/browse",
                   params={"skill": "music_generation", "page_size": 3})
    assert r.json()["total"] > 100
    assert all("music_generation" in p["skills"]
               or p["cls"] != "app_tool" for p in r.json()["planets"])
    j = client.get("/v1/planets/audit", params={"sample": 30}).json()
    assert j["sum_matches"] is True and j["coverage"]["missing"] == 0
    assert j["sampled_unique_ids"] == j["sampled"]
    assert j["sampled_unique_fingerprints"] == j["sampled"]
    assert j["directory_rows_loaded"] == 49725
    assert j["in_app_slots"] == 428


def test_network_layers_journey_events_databases():
    j = client.get("/v1/network/status").json()
    assert len(j["layers"]) == 8
    assert j["graph"]["planets"] == 1000153
    assert j["graph"]["citizens_min"] == 1000153 * 500
    assert j["presence"]["mode"] == "live_heartbeat_ghost_fallback"
    j = client.get("/v1/network/journey",
                   params={"from_id": "movie-1", "to_id": "tv-42"}).json()
    classes = [p["cls"] for p in j["route"]]
    assert classes[0] == "movie" and classes[-1] == "tv"
    assert len(set(classes)) >= 3  # cross-class route
    assert j["total_credits"] == len(j["legs"])
    assert client.get("/v1/network/events").status_code == 200
    j = client.get("/v1/planets/databases").json()
    assert len(j["stores"]) == 15  # 11 + brain/RAG, search shards, credit economy, moderation
    ids = {s["id"] for s in j["stores"]}
    assert {"identity_billing", "planet_registry", "citizen_brain",
            "quest_game", "home_galaxy", "social_presence",
            "marketplace_creator", "media_objects", "network_events",
            "ops_audit_provider", "client_cache", "brain_memory_rag",
            "search_index_shards", "credit_store_economy",
            "moderation_trust"} == ids
    media = [s for s in j["stores"] if s["id"] == "media_objects"][0]
    assert "pending" in media["status"]  # R2/B2 never faked connected


def test_user_state_sync_tenant_isolation_and_conflict():
    h1, h2 = user_headers(), user_headers()
    r = client.post("/v1/planets/my/state", headers=h1,
                    json={"planet_id": "movie-7", "favorite": True,
                          "seen": True})
    assert r.status_code == 200 and r.json()["favorite"] is True
    mine = client.get("/v1/planets/my/state", headers=h1).json()
    assert mine["favorites"] == ["movie-7"]
    other = client.get("/v1/planets/my/state", headers=h2).json()
    assert other["favorites"] == [] and other["history"] == []
    r = client.put("/v1/planets/my/sync/quest_progress", headers=h1,
                   json={"payload": {"stars": 5}})
    assert r.status_code == 200 and r.json()["version"] == 1
    conflict = client.put("/v1/planets/my/sync/quest_progress", headers=h1,
                          json={"payload": {"stars": 9},
                                "base_version": 99})
    assert conflict.status_code == 409  # never silent overwrite
    got = client.get("/v1/planets/my/sync/quest_progress",
                     headers=h2).json()
    assert got["exists"] is False  # tenant isolation
    assert client.put("/v1/planets/my/sync/billing", headers=h1,
                      json={"payload": {}}).status_code == 404


def test_user_proposes_but_cannot_create_main():
    h = user_headers()
    denied = client.post("/v1/planets/main/create", headers=h, json={})
    assert denied.status_code == 403
    assert "home galaxy" in denied.json()["detail"]
    before = client.get("/v1/credits", headers=h).json()["balance"]
    key = f"prop-{uuid.uuid4().hex}"
    r = client.post("/v1/planets/proposals", headers=h, json={
        "kind": "planet", "title": "Lantern Reef Test Proposal",
        "description": "A tide-powered music planet with reef citizens.",
        "idempotency_key": key})
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "pending"
    charged = r.json()["credits_charged"]
    assert 0 < charged <= 1  # 1 credit base, tier rate applied
    after = client.get("/v1/credits", headers=h).json()["balance"]
    assert after == before - charged
    mine = client.get("/v1/planets/proposals/mine", headers=h).json()
    assert any(p["title"].startswith("Lantern Reef")
               for p in mine["proposals"])
    # Studio is capability-absent for users even with a forged scope.
    forged = {**h, "X-Owner-Assistant-Scope": "forged.token"}
    assert client.get("/v1/planets/studio/additions",
                      headers=forged).status_code in (401, 403)
    assert client.post("/v1/planets/studio/draft", headers=forged, json={
        "kind": "planet", "title": "Sneaky Planet",
        "planet_class": "featured"}).status_code in (401, 403)


def test_capability_matrix_creation_split():
    assert "planet.main.create" in CAPABILITIES["owner_assistant"]
    assert "feature.main.create" in CAPABILITIES["owner_assistant"]
    assert "skill.main.create" in CAPABILITIES["owner_assistant"]
    for actor in ("user", "user_assistant", "user_agent",
                  "planet_character", "gody_public", "anon"):
        caps = CAPABILITIES.get(actor, set())
        assert "planet.main.create" not in caps, actor
        assert "feature.main.create" not in caps, actor
        assert "skill.main.create" not in caps, actor
    assert "planet.personal.create" in CAPABILITIES["user"]
    assert "planet.proposal.submit" in CAPABILITIES["user"]


def test_owner_studio_draft_publish_rollback_via_sovereign_scope():
    h = owner_headers()
    # Owner-direct without Sovereign scope: denied (step-up required).
    assert client.get("/v1/planets/studio/additions",
                      headers=h).status_code == 403
    r = client.post("/owner-assistant/scope", headers=h,
                    json={"confirm": True, "scopes": ["planet_main"]})
    assert r.status_code == 200, r.text
    scoped = {**h, "X-Owner-Assistant-Scope": r.json()["scope_token"]}
    title = f"Test Lantern {uuid.uuid4().hex[:8]}"
    r = client.post("/v1/planets/studio/draft", headers=scoped, json={
        "kind": "planet", "title": title, "planet_class": "featured",
        "description": "Reversible test record; rolled back in test."})
    assert r.status_code == 200, r.text
    draft = r.json()
    assert draft["status"] == "draft"
    assert draft["counts_toward_public_total"] is False
    listing = client.get("/v1/planets/studio/additions",
                         headers=scoped).json()
    base_total = listing["public_total"]
    # Publish requires explicit confirm.
    assert client.post(f"/v1/planets/studio/{draft['id']}/publish",
                       headers=scoped,
                       json={"confirm": False}).status_code == 422
    r = client.post(f"/v1/planets/studio/{draft['id']}/publish",
                    headers=scoped, json={"confirm": True})
    assert r.status_code == 200, r.text
    assert r.json()["public_total"] == base_total + 1
    r = client.post(f"/v1/planets/studio/{draft['id']}/rollback",
                    headers=scoped, json={"confirm": True})
    assert r.status_code == 200 and r.json()["status"] == "rolled_back"
    listing = client.get("/v1/planets/studio/additions",
                         headers=scoped).json()
    assert listing["public_total"] == base_total  # no test-junk inflation
    props = client.get("/v1/planets/studio/proposals", headers=scoped)
    assert props.status_code == 200
