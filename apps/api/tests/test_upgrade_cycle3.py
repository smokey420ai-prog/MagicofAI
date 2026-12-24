"""Upgrade Cycle 3 tests (Dec 20, 2026): a11y skip link + touch
targets, global error fallback, lazy 3D/images, landing JSON-LD with
exact prices, API gzip + honest 500, Nova Cycle 3 ideas, approval
queue additions. Pricing/bounds unchanged.

    cd apps/api && ../../.venv-api/bin/python -m pytest tests/test_upgrade_cycle3.py -q
"""
from __future__ import annotations

import os
import sys
import tempfile

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "upgrade-cycle3-test.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

from core import approvals, idea_agent  # noqa: E402
from core.deps import init_db  # noqa: E402

init_db()
WEB = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "web")


def _read(rel: str) -> str:
    with open(os.path.join(WEB, rel), encoding="utf-8") as fh:
        return fh.read()


def test_skip_link_and_main_landmarks():
    assert 'href="#main-content"' in _read("app/layout.tsx")
    assert ".skip-link:focus" in _read("app/globals.css")
    assert "min-height:44px" in _read("app/globals.css")
    for rel in ("app/(user)/layout.tsx", "app/(owner)/layout.tsx", "app/page.tsx"):
        assert 'id="main-content"' in _read(rel), rel


def test_global_error_fallback():
    src = _read("app/global-error.tsx")
    assert "<html" in src and "reset()" in src and "creations are safe" in src


def test_lazy_3d_and_images():
    client = _read("components/Companions3DClient.tsx")
    assert "dynamic(" in client and "ssr: false" in client
    assert 'import Companion3D from' not in client  # three.js lazy
    assert 'loading="lazy"' in _read("components/ChatUI.tsx")
    assert 'loading="lazy"' in _read("components/BackgroundPicker.tsx")


def test_landing_json_ld_exact_prices_no_fake_ratings():
    src = _read("app/page.tsx")
    assert "application/ld+json" in src
    for price in ('"5.00"', '"10.00"', '"20.00"', '"50.00"'):
        assert price in src
    assert "aggregateRating" not in src and "review" not in src.lower().split("json_ld")[1].split("};")[0]


def test_api_gzip_and_honest_500():
    from fastapi.testclient import TestClient
    from main import create_app
    app = create_app()

    @app.get("/__cycle3_boom")
    def boom():
        raise RuntimeError("secret internals must not leak")

    client = TestClient(app, raise_server_exceptions=False)
    r = client.get("/__cycle3_boom")
    assert r.status_code == 500
    assert "secret internals" not in r.text
    assert "try again" in r.json()["detail"]
    plans = client.get("/subscriptions/plans",
                       headers={"Accept-Encoding": "gzip"})
    assert plans.status_code == 200
    data = plans.json()
    assert [p["price_cents"] for p in data] == [500, 1000, 2000, 5000, 7000, 10000]
    assert [p["credits"]["monthly"] for p in data] == [500, 1500, 4000, 10000, 15000, 30000]
    assert all(p["trial_days"] == 7 and p["credits"]["trial"] == 15000
               for p in data)


def test_nova_cycle3_ideas():
    titles = [i["title"] for i in idea_agent._SEED_IDEAS]
    for t in ("Weather-Reactive Galaxy — skies that match your day",
              "Story-to-Audiobook — one tap, full cast",
              "Companion Memory Timeline — your story together"):
        assert t in titles
    assert len(titles) == len(set(titles))


def test_approval_queue_cycle3_additions():
    titles = [s["title"] for s in approvals.APPROVAL_SEED_QUEUE]
    for t in ("Web push notifications (VAPID keys = credentials)",
              "Public creator profile pages (privacy policy first)",
              "Offline creation queue + sync conflict policy"):
        assert t in titles
    assert len(titles) == len(set(titles))
    # prior items still queued, nothing dropped
    assert "Creator storefronts + seller payouts (payments-adjacent)" in titles


# --- Cycle 3 adds: scanner / core maker / self-evolving / coding / roster
def _owner(db):
    import db_models as m
    owner = db.query(m.User).filter(m.User.role == "owner").first()
    if owner is None:
        owner = m.User(email="owner-cycle3@test.local", name="Owner",
                       role="owner", password_hash="x")
        db.add(owner)
        db.commit()
        db.refresh(owner)
    return owner


def test_core_scanner_registry_and_scan():
    from core import core_scanner
    from core.deps import SessionLocal
    reg = core_scanner.registry_audit()
    assert reg["cores_registered"] >= 49 and reg["ok"], reg["problems"]
    db = SessionLocal()
    try:
        scan = core_scanner.run_core_scan(db, _owner(db), queue=True)
        assert 0 <= scan["health_score"] <= 100
        assert set(scan["per_detector"]) == set(core_scanner.DETECTORS)
        assert scan["findings_total"] == sum(scan["severity_counts"].values())
        for f in scan["findings"]:
            assert f["route"] in ("approval", "workforce_task", "report_only")
            if f["severity"] in ("high", "critical"):
                assert f["route"] == "approval"
    finally:
        db.close()


def test_core_maker_scaffold_and_stage():
    from core import core_maker
    from core.deps import SessionLocal
    scaffold = core_maker.scaffold_core("Dream Weaver", "dream stories",
                                        "gateway text + memory")
    assert scaffold["core_id"] == "dream_weaver"
    assert scaffold["violations"] == []
    assert len(scaffold["files"]) == 2
    try:
        core_maker.scaffold_core("Research", "x", "y")
        raise AssertionError("duplicate core must be refused")
    except ValueError:
        pass
    db = SessionLocal()
    try:
        staged = core_maker.stage_new_core(db, _owner(db), "Dream Weaver",
                                           "dream stories", "gateway text")
        assert staged["status"] == "proposed" and staged["approval_item_id"]
    finally:
        db.close()


def test_self_evolving_cycle():
    from core import self_evolving
    from core.deps import SessionLocal
    db = SessionLocal()
    try:
        out = self_evolving.run_evolution_cycle(db, _owner(db))
        assert out["eval"]["total"] >= 10
        assert 0 <= out["eval"]["score"] <= 1
        assert out["core_scan"]["health_score"] >= 0
        assert "memory_growth" in out and "rollback" in out
    finally:
        db.close()


def test_coding_agents_routing_review_debug():
    from core import coding_agents
    routing = coding_agents.code_model_routing()
    assert routing["routing"], "free code models must route"
    assert all(r["free"] and r["provider"] not in ("openai", "fal.ai")
               for r in routing["routing"])
    clean = coding_agents.review_patch([
        {"path": "apps/api/core/example_cycle3.py", "action": "create",
         "content": "def ok():\n    return 1\n"},
        {"path": "apps/api/tests/test_example_cycle3.py", "action": "create",
         "content": "def test_ok():\n    assert True\n"}])
    assert clean["verdict"] == "clean", clean
    bad = coding_agents.review_patch([
        {"path": "apps/api/core/example_cycle3.py", "action": "create",
         "content": "x = eval('1')\n"}])
    assert bad["verdict"] == "blocked"
    assert coding_agents.debug_plan("ModuleNotFoundError: x")["kind"] == \
        "dependency/import"
    assert coding_agents.debug_plan("403 Forbidden")["approval_required"]


def test_workforce_profiles_all_20_and_roster():
    from core import agent_yaml, builder_team
    from core.deps import SessionLocal
    assert len(builder_team.TEAM) == 20
    for spec in builder_team.TEAM:
        profile = builder_team.AGENT_PROFILES[spec["role_key"]]
        for key in ("skills", "tools", "personality", "voice_style",
                    "memory_scope", "system_prompt"):
            assert profile[key], (spec["role_key"], key)
    db = SessionLocal()
    try:
        overview = builder_team.workforce_overview(db)
        assert len(overview["workforce"]) == 20
        assert all(a["profile"].get("skills")
                   for a in overview["workforce"])
        yaml_text = agent_yaml.export_yaml(db)
        assert "personality" in yaml_text and "workforce-idea" in yaml_text
        # Roster run (local): each agent's next task executes or queues
        # honestly under the risk policy; one agent never breaks the cycle.
        cycle = builder_team.run_cycle(db, _owner(db))
        assert cycle["agents"] == 20 and len(cycle["ran"]) == 20
        for entry in cycle["ran"]:
            assert "task" in entry or "error" in entry or "skipped" in entry
    finally:
        db.close()


def test_loading_screen_no_flash_and_route_loaders():
    layout = _read("app/layout.tsx")
    assert "splash-seen" in layout
    assert 'rel="preload"' in layout
    assert "wizard-dragon-loading.webp" in layout
    splash = _read("components/InitialSplash.tsx")
    assert "initial-splash" in splash and "maxHold" in splash
    assert "prefers-reduced-motion" in splash
    for rel in ("app/loading.tsx", "app/(user)/loading.tsx",
                "app/(owner)/loading.tsx"):
        assert "LoadingScreen" in _read(rel), rel
    screen = _read("components/LoadingScreen.tsx")
    assert "dragon-loading-shooting" in screen
    assert "width={1100}" in screen
    css = _read("app/globals.css")
    assert "html.splash-seen .initial-splash" in css
    assert "prefers-reduced-motion" in css
    asset = os.path.join(WEB, "public", "brand", "wizard-dragon-loading.webp")
    assert os.path.getsize(asset) < 200_000  # optimized, fast first paint


def test_studios_hub_tier_and_controls():
    hub = _read("app/(user)/studios/page.tsx")
    for href in ("/tv", "/movies", "/companions-3d", "/companions-2d",
                 "/crypto-agents", "/phone", "/wallpapers", "/avatar",
                 "/characters", "/games", "/comics", "/makers", "/music"):
        assert f'"{href}"' in hub, href
    tier = _read("lib/tier.ts")
    assert 'studio: 4' in tier and "atLeastTier" in tier
    wallpaper = _read("components/WallpaperMakerClient.tsx")
    assert 'atLeastTier(tier, "creator")' in wallpaper  # pro/studio not locked
    studio = _read("components/RealStudioClient.tsx")
    for token in ("aspect", "negative_prompt", "genre", "length",
                  "Download", "/universe", "Regenerate"):
        assert token in studio, token
    # Backend tier sets: Studio is a superset of Pro/Creator/Starter.
    from core import plans
    assert plans.STARTER_FEATURES <= plans.CREATOR_FEATURES
    assert plans.CREATOR_FEATURES <= plans.PRO_FEATURES
    assert plans.PRO_FEATURES <= plans.STUDIO_FEATURES
    assert plans.STUDIO_FEATURES <= plans.OWNER_FEATURES
    for feature in ("tv_movie_studio", "video_studio", "audiobook_studio",
                    "cgi_3d_studio", "crypto_agents", "ai_3d_companions"):
        assert feature in plans.STUDIO_FEATURES, feature
