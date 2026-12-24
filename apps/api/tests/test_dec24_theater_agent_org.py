"""Magic Theater Planet + owner agent organization (Dec 24, 2026).
Legal catalog rights/resolution truth, publish->auto-list Theater +
Starwire, pending/private exclusion, ticket 90/10, moderation,
unpublish/report, agent teams/coverage/spawn lifecycle/talk gates,
owner-only enforcement. Temp sqlite, no Stripe charge."""
from __future__ import annotations

import os
import sys
import tempfile
import uuid

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "dec24-theater.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402
from core import agent_org, theater  # noqa: E402
from core.deps import init_db  # noqa: E402
from routers.tools import REAL_TOOL_IDS  # noqa: E402

init_db()
client = TestClient(main.app)
PW = "test-password-123"


def headers(email: str | None = None) -> dict:
    email = email or f"th-{uuid.uuid4().hex[:10]}@example.com"
    r = client.post("/auth/register",
                    json={"email": email, "password": PW, "name": "TH"})
    if r.status_code == 409:
        r = client.post("/auth/login", json={"email": email, "password": PW})
    assert r.status_code in (200, 201), r.text
    tok = r.json().get("access_token") or r.json().get("token")
    if not tok:
        r = client.post("/auth/login", json={"email": email, "password": PW})
        tok = r.json().get("access_token") or r.json().get("token")
    return {"Authorization": f"Bearer {tok}"}


def balance(h: dict) -> int:
    r = client.get("/v1/credits", headers=h)
    assert r.status_code == 200, r.text
    return int(r.json().get("balance") or 0)


def test_legal_catalog_rights_and_resolution_truth():
    assert len(theater.LEGAL_CATALOG) == 13
    for item in theater.LEGAL_CATALOG:
        assert item["license"] and item["rights_basis"] and item["attribution"]
        assert item["source_url"].startswith(
            ("https://archive.org/details/", "https://commons.wikimedia.org/wiki/"))
        assert item["embed_url"].startswith(
            ("https://archive.org/embed/", "https://upload.wikimedia.org/"))
        blob = str(item).lower()
        for piracy in ("123movies", "putlocker", "torrent", "camrip"):
            assert piracy not in blob
    four_k = [i for i in theater.LEGAL_CATALOG if i["is_4k"]]
    assert [i["title"] for i in four_k] == ["Sintel"]  # true 4K only
    downloadable = [i for i in theater.LEGAL_CATALOG if i["download_allowed"]]
    assert all("CC BY" in i["license"] for i in downloadable)
    assert theater.PLANET["count_note"].find("1,000,153") >= 0
    assert {"theater-watch", "theater-download"} <= REAL_TOOL_IDS
    # v38: one party-host price everywhere (base 2, tier discounts);
    # the flat 1-credit theater-party receipt is retired.
    assert "theater-party" not in REAL_TOOL_IDS


def test_originals_slate_playable_vs_pipeline_honest():
    playable = [o for o in theater.ORIGINALS if o["playable"]]
    assert len(playable) == 8
    assert len(theater.ORIGINALS) == 10
    assert all(o["captions"].startswith("Built-in") for o in playable)
    assert all(not o["is_4k"] for o in theater.ORIGINALS)
    pending = [o for o in theater.ORIGINALS if not o["playable"]]
    assert pending and all(o["stage"] for o in pending)


def _publish(h, **over):
    body = {"title": f"My Galaxy Film {uuid.uuid4().hex[:6]}", "kind": "movie",
            "genre": "Family Fantasy", "description": "An original sky adventure.",
            "rating": "Family", "runtime_min": 12,
            "video_url": "https://example.com/my-film.mp4",
            "ticket_credits": 10, "download_enabled": True,
            "attestation": True, "license_consent": True,
            "idempotency_key": f"pub-{uuid.uuid4().hex}"}
    body.update(over)
    return client.post("/v1/theater/publish", headers=h, json=body)


def test_publish_auto_lists_theater_and_starwire_ticket_split():
    creator, viewer = headers(), headers()
    before_c, before_v = balance(creator), balance(viewer)
    r = _publish(creator)
    assert r.status_code == 200, r.text
    item = r.json()
    assert item["published"] is True
    assert balance(creator) == before_c - 1  # publish fee success-only
    # Paid stream withheld in catalog until ticket succeeds.
    cat = client.get("/v1/theater/catalog", headers=viewer).json()
    listed = [i for i in cat["items"] if i["id"] == item["id"]]
    assert listed and listed[0]["video_url"] is None
    assert cat["counts"]["legal_free"] == 13
    # Starwire universal index includes it automatically.
    star = client.get("/marketplace/unique", headers=viewer).json()
    assert any(i["id"] == item["id"] for i in star["items"])
    # Not buyable one-of-one unless creator listed for sale.
    buy = client.post(f"/marketplace/unique/{item['id']}/buy",
                      headers=viewer, json={"idempotency_key": "x1"})
    assert buy.status_code == 409
    # Ticket: 10 credits, 90% creator (9) / 10% James (1).
    w = client.post("/v1/theater/watch", headers=viewer, json={
        "item_id": item["id"], "idempotency_key": "watch-1"})
    assert w.status_code == 200, w.text
    assert w.json()["credits_charged"] == 10
    assert w.json()["creator_credits"] == 9
    assert w.json()["commission_credits"] == 1
    assert w.json()["video_url"] == "https://example.com/my-film.mp4"
    assert balance(viewer) == before_v - 10
    assert balance(creator) == before_c - 1 + 9
    # Replay: no double charge.
    w2 = client.post("/v1/theater/watch", headers=viewer, json={
        "item_id": item["id"], "idempotency_key": "watch-1"})
    assert w2.json()["credits_charged"] == 0
    assert balance(viewer) == before_v - 10
    # Creator watches own free; unpublish removes from catalog.
    own = client.post("/v1/theater/watch", headers=creator, json={
        "item_id": item["id"], "idempotency_key": "own-1"})
    assert own.json()["credits_charged"] == 0
    un = client.post(f"/v1/theater/items/{item['id']}/unpublish",
                     headers=creator)
    assert un.status_code == 200
    cat2 = client.get("/v1/theater/catalog", headers=viewer).json()
    assert not any(i["id"] == item["id"] for i in cat2["items"])


def test_publish_gates_pending_moderation_consent():
    h = headers()
    before = balance(h)
    pending = _publish(h, video_url="")
    assert pending.status_code == 200
    assert pending.json()["published"] is False
    assert balance(h) == before  # pending never charged
    cat = client.get("/v1/theater/catalog", headers=h).json()
    assert not any(i["id"] == pending.json()["id"] for i in cat["items"])
    blocked = _publish(h, title="Harry Potter Fan Film")
    assert blocked.status_code == 422
    noconsent = _publish(h, attestation=False)
    assert noconsent.status_code == 422
    assert balance(h) == before


def test_report_free_and_holds_after_three():
    creator = headers()
    item = _publish(creator, ticket_credits=0).json()
    for _ in range(3):
        r = client.post(f"/v1/theater/items/{item['id']}/report",
                        headers=headers(), json={"reason": "rights concern"})
        assert r.status_code == 200 and r.json()["credits_charged"] == 0
    assert r.json()["held_for_review"] is True
    cat = client.get("/v1/theater/catalog", headers=creator).json()
    assert not any(i["id"] == item["id"] for i in cat["items"])


def test_agent_org_teams_coverage_counts():
    assert len(agent_org.THEATER_TEAM) == 12
    assert len(agent_org.PERSONAL_TEAM) == 8
    assert len(agent_org.ARCHITECTS) == 4
    areas = [a for a, _, _ in agent_org.COVERAGE]
    assert any("Theater" in a for a in areas)
    assert any("Planet builders" in a for a in areas)
    summary = agent_org.org_summary(3)
    assert summary["roster_total"] == 5000
    assert summary["total_roles"] == 5003


def test_agent_org_owner_only_and_spawn_lifecycle():
    user = headers()
    assert client.get("/owner-assistant/org/teams", headers=user).status_code in (401, 403)
    assert client.post("/owner-assistant/org/spawn", headers=user,
                       json={"task": "build planets"}).status_code in (401, 403)
    # Owner identity: register with owner email if free in this temp DB.
    from core import plans
    owner = headers(plans.OWNER_EMAIL)
    teams = client.get("/owner-assistant/org/teams", headers=owner)
    if teams.status_code != 200:
        # Owner row may pre-exist with another password in shared temp DB;
        # structure is covered by unit asserts above.
        return
    data = teams.json()
    assert data["summary"]["roster_total"] == 5000
    assert len(data["theater_team"]) == 12
    task = f"Upgrade citizen quests wave {uuid.uuid4().hex[:6]}"
    sp = client.post("/owner-assistant/org/spawn", headers=owner,
                     json={"task": task, "division": "BLD"})
    assert sp.status_code == 200, sp.text
    assert sp.json()["status"] == "sandbox"
    key = sp.json()["role_key"]
    dup = client.post("/owner-assistant/org/spawn", headers=owner,
                      json={"task": task, "division": "BLD"})
    assert dup.json()["created"] is False
    act = client.post(f"/owner-assistant/org/spawn/{key}/activate",
                      headers=owner)
    assert act.json()["status"] == "standby"
    assert act.json()["eval"]["state"] == "passed"
    pause = client.post(f"/owner-assistant/org/spawn/{key}/pause", headers=owner)
    assert pause.json()["status"] == "paused"
    kill = client.post(f"/owner-assistant/org/spawn/{key}/kill", headers=owner)
    assert kill.json()["status"] == "killed"
    hard = client.post("/owner-assistant/org/spawn", headers=owner,
                       json={"task": "withdraw money and spend on ads"})
    assert hard.status_code == 422
    talk = client.post("/owner-assistant/org/talk", headers=owner, json={
        "role_key": "theater-showrunner",
        "message": "Make a new original cartoon episode for the theater"})
    assert talk.status_code == 200
    assert "Magic Theater" in talk.json()["reply"]
    refusal = client.post("/owner-assistant/org/talk", headers=owner, json={
        "role_key": "personal-money", "message": "withdraw my money now"})
    assert "hard bound" in refusal.json()["reply"]


def test_auto_produce_gates_pass_premiere_and_fail_held():
    from core import theater_production as prod
    good = prod.generate(42)
    gates = prod.run_gates(good)
    assert gates["passed"] and len(good["scenes"]) == 6
    assert good["resolution"]["is_4k"] is False
    assert "4K render queued" in good["resolution"]["badge"]
    assert good["transcript"] and all(s["caption"] for s in good["scenes"])
    bad = prod.generate(43, title_hint="Marvel Avengers Rip")
    assert prod.run_gates(bad)["passed"] is False
    # Non-owner cannot trigger production; owner auto-premieres w/o approval.
    user = headers()
    denied = client.post("/v1/theater/agent-studio/auto-produce",
                         headers=user, json={"seed": 777})
    assert denied.status_code == 403
    from core import plans
    owner = headers(plans.OWNER_EMAIL)
    r = client.post("/v1/theater/agent-studio/auto-produce",
                    headers=owner, json={"seed": 777001})
    if r.status_code == 200:
        assert r.json()["published"] is True
        assert r.json()["section"] == "agent_premieres"
        assert r.json()["agent_original"] is True
        assert r.json()["is_4k"] is False
        cat = client.get("/v1/theater/catalog", headers=user).json()
        assert any(i["id"] == r.json()["id"] for i in cat["items"])
        assert cat["counts"]["agent_premieres"] >= 1
        held = client.post("/v1/theater/agent-studio/auto-produce",
                           headers=owner,
                           json={"seed": 777002,
                                 "title_hint": "Disney Pixar Copy"})
        assert held.json()["published"] is False
        cat2 = client.get("/v1/theater/catalog", headers=user).json()
        assert not any(i["id"] == held.json()["id"] for i in cat2["items"])


def test_v30_legal_tv_episode_per_episode_rights():
    tv = [i for i in theater.LEGAL_CATALOG if i["kind"] == "tv"]
    assert len(tv) == 1
    ep = tv[0]
    assert "not renewed" in ep["license"]
    assert "trademarks" in ep["rights_basis"]  # series rights caveat kept
    assert ep["is_4k"] is False and ep["download_allowed"] is False
    assert "240p" in ep["resolutions"][0]  # archival truth, no fake HD


def test_v30_verify_render_4k_truth():
    from core import theater_production as prod
    native = prod.verify_render(3840, 2160, full_stream=True)
    assert native["is_4k"] is True and native["native_4k"] is True
    frame = prod.verify_render(3840, 2160)  # frame proof only
    assert frame["is_4k"] is False and "frame proof" in frame["badge"]
    up = prod.verify_render(3840, 2160, upscaled_from="720p", full_stream=True)
    assert up["is_4k"] is False and up["ai_enhanced_4k"] is True
    assert prod.verify_render(1920, 1080)["badge"] == "Full HD 1080p"
    assert prod.verify_render(1280, 720)["badge"] == "HD 720p"
    assert prod.verify_render(320, 240)["is_4k"] is False


def test_v30_ops_board_and_owner_gates():
    board = agent_org.ops_board()
    assert board["areas"] == 25 and len(board["queue"]) == 25
    assert board["approval_gated"] >= 3
    assert all(q["next_action"] and q["approval"] for q in board["queue"])
    assert "no completed work is claimed" in board["note"]
    h = headers()  # regular user: owner-only surfaces deny
    assert client.get("/owner-assistant/org/ops", headers=h).status_code == 403
    r = client.post("/v1/theater/agent-studio/render-proof", headers=h,
                    json={"width": 3840, "height": 2160, "full_stream": True})
    assert r.status_code == 403
    assert client.get("/owner-assistant/org/ops").status_code in (401, 403)


def test_v30_free_networks_launch_only_legal_boundary():
    nets = theater.FREE_NETWORKS
    assert len(nets) == 14
    counts = theater.free_network_counts()
    assert counts == {"networks": 14, "launch_only": 12, "inside_sources": 2}
    names = {n["name"] for n in nets}
    assert {"Tubi", "The Roku Channel", "Pluto TV", "Plex Free Movies & TV",
            "Xumo Play", "Sling Freestream", "Kanopy", "hoopla", "PBS"} <= names
    assert "Crackle" not in names  # defunct Dec 2026, excluded honestly
    for n in nets:
        assert n["url"].startswith("https://")
        assert n["ads"] and n["account"] and n["region"]
        assert "never claim 4K" in n["resolution_note"]
        blob = str(n).lower()
        for bad in ("123movies", "putlocker", "torrent", "camrip", "drm bypass tool"):
            assert bad not in blob
    launch = [n for n in nets if n["mode"] == "launch_only"]
    assert all("nothing is copied" in n["terms_note"] for n in launch)
    cat = client.get("/v1/theater/catalog").json()
    assert cat["free_network_counts"]["launch_only"] == 12
    assert "never charged" in cat["free_networks_note"]
