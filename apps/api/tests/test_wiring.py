"""Wire-everything contract tests (Dec 20, 2026 final pass).

Every named system must be reachable end-to-end: Gody, Promo team,
companions, crypto agents, workforce (20 incl. Nova), brain (96 cores),
motherboard, KeyForge/health, talk-to-talk, Approval Buttons,
notifications, Universe — with owner-only internals gated server-side.

    cd apps/api && ../../.venv-api/bin/python -m pytest tests/test_wiring.py -q
"""
from __future__ import annotations

import os
import sys
import tempfile
import uuid

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "wiring-test.db"))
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


def register(email: str) -> dict:
    r = client.post("/auth/register",
                    json={"email": email, "password": PW, "name": "Wire"})
    if r.status_code != 201:
        r = client.post("/auth/login", json={"email": email, "password": PW})
        assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def owner() -> dict:
    return register("smokey420ai@gmail.com")


def fresh_user() -> dict:
    return register(f"wire-{uuid.uuid4().hex[:8]}@example.com")


# ------------------------------------------------------------ route map
def test_named_systems_have_routes():
    paths = set(main.app.openapi()["paths"])
    required = [
        "/v1/owner/workforce", "/v1/owner/workforce/run-now",
        "/v1/owner/workforce/{role_key}/talk",
        "/owner/approvals", "/v1/brain/overview", "/v1/brain/cores",
        "/v1/brain/motherboard", "/v1/keyforge/registry",
        "/promo/team", "/promo/team/run", "/promo/queue",
        "/v1/companions/catalog", "/v1/companions/{companion_id}/chat",
        "/v1/crypto-agents/catalog", "/v1/crypto-agents/market",
        "/v1/crypto-agents/portfolio", "/v1/universe",
        "/v1/notifications", "/assistant/chat", "/assistant/status",
        "/voice/talk", "/v1/speech/speak", "/v1/makers/catalog",
        "/v1/my-agents", "/v1/my-memory", "/subscriptions/plans",
    ]
    missing = [p for p in required if p not in paths]
    assert not missing, f"missing routes: {missing}"
    assert len(paths) >= 600


def test_owner_internals_gated_for_users_and_anon():
    user = fresh_user()
    for path in ("/v1/owner/workforce", "/owner/approvals",
                 "/v1/brain/overview", "/v1/keyforge/registry",
                 "/promo/team", "/finance/summary"):
        assert client.get(path).status_code in (401, 403), path
        assert client.get(path, headers=user).status_code in (401, 403), path


def test_workforce_roster_twenty_incl_nova():
    r = client.get("/v1/owner/workforce", headers=owner())
    assert r.status_code == 200, r.text
    body = r.json()
    agents = body.get("agents") or body.get("workforce") or []
    names = " ".join(str(a) for a in agents).lower()
    assert len(agents) == 20, body
    assert "nova" in names


def test_promo_team_five_agents():
    r = client.get("/promo/team", headers=owner())
    assert r.status_code == 200, r.text
    text = r.text.lower()
    for name in ("promo", "spark", "orbit", "echo", "lens"):
        assert name in text, name


def test_brain_96_cores_and_motherboard():  # v45: 4 motherboards
    h = owner()
    r = client.get("/v1/brain/cores", headers=h)
    assert r.status_code == 200, r.text
    cores = r.json().get("cores") or r.json()
    assert len(cores) == 92  # cores #5-96; #1 brain + #2-4 engines in overview
    assert sorted(c["number"] for c in cores) == list(range(5, 97))
    assert all(c.get("motherboard") for c in cores)
    mb = client.get("/v1/brain/motherboard", headers=h)
    assert mb.status_code == 200 and mb.json().get("plugged_in") == 96
    assert mb.json().get("motherboard_count") == 4
    assert [len(b["core_ids"]) for b in mb.json()["motherboards"]] == [24, 24, 24, 24]
    ov = client.get("/v1/brain/overview", headers=h)
    assert ov.status_code == 200, ov.text


def test_trial_user_surfaces():
    h = fresh_user()
    for path in ("/v1/companions/catalog", "/v1/crypto-agents/catalog",
                 "/v1/makers/catalog", "/v1/universe",
                 "/v1/notifications", "/assistant/status"):
        r = client.get(path, headers=h)
        assert r.status_code == 200, (path, r.status_code, r.text[:200])


def test_pricing_tiers_and_credits():
    r = client.get("/subscriptions/plans")
    assert r.status_code == 200
    plans = {p["id"]: p for p in r.json()}
    assert [plans[k]["price_cents"] for k in
            ("starter", "creator", "pro", "studio", "universe")] == [500, 1000, 2000, 5000, 7000]
    assert [plans[k]["credits"]["monthly"] for k in
            ("starter", "creator", "pro", "studio", "universe")] == [500, 1500, 4000, 10000, 15000]
    assert plans["starter"]["credits"]["trial"] == 15000
    assert plans["starter"]["trial_days"] == 7


def test_linkedin_tools_hardwired():
    h = fresh_user()
    r = client.post("/v1/tools/finetune-recipe", headers=h,
                    json={"tool": "unsloth", "base_model": "m", "dataset": "d.jsonl"})
    assert r.status_code == 200 and "lora" in r.json()["config_yaml"]
    r = client.post("/v1/tools/finetune-recipe", headers=h, json={"tool": "axolotl"})
    assert r.status_code == 200 and "adapter: lora" in r.json()["config_yaml"]
    assert client.get("/v1/tools/openwebui-config", headers=h).status_code == 200
    # MindsDB-pattern analytics is owner-only.
    assert client.post("/v1/owner/tools/analytics-query", headers=h,
                       json={"question": "users"}).status_code in (401, 403)
    r = client.post("/v1/owner/tools/analytics-query", headers=owner(),
                    json={"question": "how many users and approvals"})
    assert r.status_code == 200 and r.json()["money_moved"] is False
    # Talkd-style YAML export/import, owner-only.
    assert client.get("/v1/owner/workforce/agents.yaml",
                      headers=h).status_code in (401, 403)
    r = client.get("/v1/owner/workforce/agents.yaml", headers=owner())
    assert r.status_code == 200 and "workforce-idea" in r.text
    r = client.post("/v1/owner/workforce/agents.yaml/import", headers=owner(),
                    json={"yaml_text": r.text})
    assert r.status_code == 200 and len(r.json()["confirmed"]) == 20
    # Marimo export of a saved lesson.
    r = client.post("/v1/learning/lessons", headers=h,
                    json={"title": "T", "level": "beginner",
                          "content": {"goals": ["g"]}, "quiz": []})
    assert r.status_code in (200, 201), r.text
    lid = r.json()["id"]
    r = client.get(f"/v1/learning/lessons/{lid}/marimo.py", headers=h)
    assert r.status_code == 200 and "marimo.App" in r.text
    # OpenCode/Cerebras adapters exist, key-pending (not configured).
    from core import providers
    assert "opencode" in providers.ADAPTERS and "cerebras" in providers.ADAPTERS


def test_2d_character_companion_makers(monkeypatch=None):
    from core import styles, wallpapers
    assert set(styles.TWO_D_STYLES) == {
        "2d-realistic", "2d-cartoon", "2d-anime", "2d-chibi",
        "2d-comic", "2d-painterly", "2d-pixel"}
    orig = wallpapers._fetch_image
    wallpapers._fetch_image = lambda p, w, h: (b"\x89PNG-test", "image/png",
                                               "https://example.test/x.png",
                                               "pollinations", "test")
    try:
        h = fresh_user()  # trial = full access incl. Studio-everything trial
        r = client.get("/v1/companions/catalog", headers=h)
        assert r.status_code == 200 and len(r.json()["styles_2d"]) == 7
        r = client.post("/v1/companions", headers=h, json={
            "name": "Pixel Pal", "mode": "2d", "style": "2d-pixel",
            "appearance": "violet hair, galaxy hoodie",
            "personality": "playful", "voice": "playful-scout", "effect": "cosmic"})
        assert r.status_code == 201, r.text
        comp = r.json()
        assert comp["mode"] == "2d" and comp["style"] == "2d-pixel"
        r = client.post(f"/v1/companions/{comp['id']}/art", headers=h,
                        json={"style": "2d-anime"})
        assert r.status_code == 200, r.text
        assert r.json()["in_universe"] is True and r.json()["provider"] == "pollinations"
        r = client.post(f"/v1/companions/{comp['id']}/chat", headers=h,
                        json={"message": "hello"})
        assert r.status_code == 200 and r.json()["reply"]
        # Bad style rejected.
        assert client.post("/v1/companions", headers=h, json={
            "name": "X", "mode": "2d", "style": "2d-nope"}).status_code == 422
        # Character 2D art + sheet.
        r = client.post("/characters", headers=h, json={
            "name": "Anime Hero", "style_preset": "2d-anime"})
        assert r.status_code in (200, 201), r.text
        cid = r.json()["id"]
        r = client.post(f"/characters/{cid}/art", headers=h, json={"style": "2d-chibi"})
        assert r.status_code == 200 and r.json()["in_universe"] is True
        assert client.get(f"/characters/{cid}/sheet", headers=h).status_code == 200
    finally:
        wallpapers._fetch_image = orig


def test_music_studio_real_generation():
    h = fresh_user()
    r = client.get("/v1/music/genres", headers=h)
    assert r.status_code == 200 and "lofi" in r.json()["genres"]
    r = client.post("/v1/music/generate", headers=h, json={
        "prompt": "galaxy lofi rainy night", "genre": "lofi",
        "mood": "dreamy", "lyrics": "stars over the city", "duration_s": 12})
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["in_universe"] is True and body["bpm"] == 82
    assert "not a neural music model" in body["honest_note"]
    r = client.get(body["audio_url"], headers=h)
    assert r.status_code == 200 and r.content[:4] == b"RIFF" and len(r.content) > 100_000


def test_real_studios_and_messages():
    from core import wallpapers
    orig = wallpapers._fetch_image
    wallpapers._fetch_image = lambda p, w, h: (b"\x89PNG-test", "image/png",
                                               "https://example.test/x.png",
                                               "pollinations", "test")
    try:
        h = fresh_user()
        r = client.post("/v1/studios/image", headers=h,
                        json={"prompt": "galaxy wizard", "style": "2d-anime",
                              "kind": "cartoon_frame"})
        assert r.status_code == 201 and r.json()["in_universe"] is True
    finally:
        wallpapers._fetch_image = orig
    # Real DMs between two users.
    import uuid as _uuid
    name_b = f"dm{_uuid.uuid4().hex[:8]}"
    r = client.post("/auth/register", json={
        "email": f"{name_b}@example.com", "password": PW, "name": "DM B"})
    assert r.status_code == 201
    username_b = r.json()["user"]["username"]
    h = fresh_user()
    r = client.post("/v1/messages", headers=h,
                    json={"to_username": username_b, "content": "hello real DM"})
    assert r.status_code == 201, r.text
    r = client.get("/v1/messages/conversations", headers=h)
    assert r.status_code == 200 and len(r.json()["conversations"]) >= 1
    # Public cache headers for speed.
    r = client.get("/subscriptions/plans")
    assert "s-maxage=60" in r.headers.get("cache-control", "")
