"""Upgrade Cycle 5 tests (Dec 20, 2026): expanded free tools,
approved-items sweep, Creator Launch Kit, KeyForge zero-orphan audit,
Character/Companion/Avatar options. No network, no spend.

    cd apps/api && ../../.venv-api/bin/python -m pytest tests/test_upgrade_cycle5.py -q
"""
from __future__ import annotations

import os
import sys
import tempfile

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "upgrade-cycle5-test.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

from core import (approvals, character_options, effects, free_tools,  # noqa: E402
                  idea_agent, key_registry, plans, styles)
from core.deps import init_db  # noqa: E402

init_db()
WEB = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "web")

CYCLE5_KEYLESS = {
    "nominatim_geocode", "nager_holidays", "open_food_facts",
    "pubmed_search", "openalex_works", "hackernews_search",
    "stackexchange_search", "npm_package_search", "pypi_package",
    "qr_code", "color_palette", "iconify_search", "sunrise_sunset",
    "usgs_earthquakes", "openfda_drug", "musicbrainz_search",
    "tvmaze_search", "openverse_media", "purgomalum_filter",
    "local_text_nlp", "mempool_bitcoin", "internet_archive_search",
    "gbif_species",
}
CYCLE5_NEVER = {
    "ip_api_geo", "osrm_demo", "giphy_search", "tenor_gif",
    "perspective_api", "rest_countries", "libretranslate_hosted",
    "fred_economic", "rawg_games", "stooq_quote",
}


def test_catalog_cycle5_shape_and_bounds():
    rows = free_tools.catalog()
    by_id = {r["id"]: r for r in rows}
    assert len(rows) == len(by_id) >= 54
    assert CYCLE5_KEYLESS <= set(by_id)
    assert all(by_id[t]["access"] == "keyless" and by_id[t]["configured"]
               and by_id[t]["connected_to"] for t in CYCLE5_KEYLESS)
    # Dec 23, 2026: rejected tools (e.g. Tenor, shut down) are hidden
    # from the user catalog entirely; the rest stay catalog-only.
    assert all(not by_id[t]["routed"] for t in CYCLE5_NEVER if t in by_id)
    assert "tenor_gif" not in by_id and "perspective_api" not in by_id
    banned = ("groq", "sambanova", "nvidia", "pexels", "freesound", "deepl")
    assert not any(b in r["id"] for r in rows for b in banned)
    # Every routed tool has an adapter; never-routed have none routed.
    for r in rows:
        if r["routed"]:
            assert r["id"] in free_tools._IMPL, r["id"]


def test_never_routed_and_key_pending_stub(monkeypatch):
    for tid in CYCLE5_NEVER:
        try:
            free_tools.invoke(tid, {"query": "x"})
            raise AssertionError(tid)
        except ValueError as exc:
            assert "never routed" in str(exc)
    monkeypatch.delenv("NASA_API_KEY", raising=False)
    out = free_tools.invoke("nasa_apod", {})
    assert out["configured"] is False and out["stub"] is True
    assert "NASA_API_KEY" in out["detail"]


def test_local_nlp_and_validation():
    out = free_tools.invoke(
        "local_text_nlp",
        {"text": "I love this amazing galaxy. It is great and beautiful."})
    r = out["result"]
    assert r["sentiment_label"] == "positive" and r["keywords"]
    assert "not a model" in r["note"]
    for tid, params in (("sunrise_sunset", {"lat": 999, "lng": 0}),
                        ("color_palette", {"hex": "zz"}),
                        ("nager_holidays", {"country": "USA"})):
        try:
            free_tools.invoke(tid, params)
            raise AssertionError(tid)
        except ValueError:
            pass


class _Resp:
    status_code = 200
    content = b"\x89PNG" + b"x" * 100
    text = ""

    def __init__(self, payload):
        self._payload = payload

    def json(self):
        return self._payload


def test_cycle5_adapters_mocked(monkeypatch):
    def fake_get(url, params=None, headers=None, timeout=20,
                 follow_redirects=True):
        if "nominatim" in url:
            return _Resp([{"display_name": "Paris", "lat": "48.8",
                           "lon": "2.3", "type": "city"}])
        if "qrserver" in url:
            return _Resp({})
        if "openalex" in url:
            return _Resp({"results": [{"title": "Galaxies",
                                       "publication_year": 2026,
                                       "doi": "10.1/x",
                                       "primary_location": {}}]})
        raise AssertionError(url)

    monkeypatch.setattr(free_tools.httpx, "get", fake_get)
    out = free_tools.invoke("nominatim_geocode", {"query": "Paris"})
    assert out["result"]["places"][0]["name"] == "Paris"
    assert "OpenStreetMap" in out["result"]["attribution"]
    out = free_tools.invoke("qr_code", {"data": "https://example.com"})
    assert out["result"]["image_png_base64"]
    rows = free_tools.openalex_search("galaxies")
    assert rows[0]["source"] == "openalex"


def test_keyforge_zero_orphans():
    audit = key_registry.orphan_audit()
    assert audit["orphan_count"] == 0, audit
    assert audit["registry_providers"] == audit["keyforge_providers"] >= 150
    fmap = key_registry.key_feature_map()
    assert all(fmap[p] for p in key_registry.REGISTRY)
    for tid in ("nasa_apod", "openaq_air", "usda_fooddata"):
        assert tid in key_registry.REGISTRY and fmap[tid]
    assert fmap["fred_economic"] == ["owner_keyforge_catalog_only"]
    envs = key_registry.credential_env_vars()
    for env in ("IMAGGA_API_SECRET", "SEMANTIC_SCHOLAR_API_KEY",
                "OPENALEX_API_KEY", "NASA_API_KEY"):
        assert env in envs


def test_approved_sweep_executes_only_approved():
    from core.deps import SessionLocal
    import db_models as m
    db = SessionLocal()
    owner = m.User(email="owner5@test.local", password_hash="x",
                   role="owner", name="Owner Five")
    db.add(owner)
    db.commit()
    db.refresh(owner)
    approved = approvals.create_approval(
        db, owner, title="Cycle5 sweep approved", kind="generic_test",
        detail="already approved elsewhere")
    approved.status = "approved"
    pending = approvals.create_approval(
        db, owner, title="Cycle5 sweep pending", kind="generic_test")
    db.commit()
    results = approvals.execute_approved_unexecuted(db, owner)
    mine = [r for r in results if r["title"] == "Cycle5 sweep approved"]
    assert mine and mine[0]["execution"]["ok"]
    db.refresh(pending)
    assert pending.status == "pending"  # never auto-approved
    # Idempotent: second sweep does not re-execute.
    again = approvals.execute_approved_unexecuted(db, owner)
    assert not [r for r in again if r["title"] == "Cycle5 sweep approved"]
    db.close()


def test_launch_kit_feature_and_tiers():
    assert "creator_launch_kit" in plans.STARTER_FEATURES
    assert "creator_launch_kit" in plans.STUDIO_FEATURES  # Studio = all
    assert "creator_launch_kit" not in plans.FREE_FEATURES


def test_character_options_catalog():
    assert len(character_options.POSES) >= 16
    assert len(character_options.OUTFITS) >= 18
    assert len(character_options.VOICES) >= 10
    assert len(character_options.PERSONALITIES) >= 12
    ok = character_options.validate_options(
        {"pose": "casting-spell", "outfit": "wizard-robes",
         "traits": ["brave", "kind"], "dimension": "anime",
         "memory_facts": ["likes tea"]})
    assert ok["pose"] == "casting-spell"
    frag = character_options.prompt_fragment(ok, "arcane")
    assert "casting spell pose" in frag and "arcane" in frag
    for bad in ({"pose": "nope"}, {"traits": ["nope"]},
                {"dimension": "4d"}):
        try:
            character_options.validate_options(bad)
            raise AssertionError(bad)
        except ValueError:
            pass
    # New styles + effects; Gody preset stays realistic.
    for sid in ("3d-render", "3d-anime", "realistic-portrait",
                "neon-cyberpunk", "dark-fantasy"):
        assert styles.is_valid_preset(sid)
    assert styles.CINEMATIC_REALISTIC == "cinematic-realistic"
    for eid in ("crystal", "gold", "prism", "thorn"):
        assert effects.is_valid_effect(eid)
    assert effects.effect_tier("crystal") == "starter"
    assert effects.effect_tier("gold") == "creator"


def test_nova_and_approval_cycle5():
    titles = [i["title"] for i in idea_agent._SEED_IDEAS]
    assert any(t.startswith("Launch Kit Pro") for t in titles)
    assert len(titles) == len(set(titles))
    queue = [s["title"] for s in approvals.APPROVAL_SEED_QUEUE]
    assert any(t.startswith("Cycle 5 free-tool signups") for t in queue)
    assert len(queue) == len(set(queue))


def test_frontend_cycle5_wired():
    with open(os.path.join(WEB, "components/LaunchKitClient.tsx"),
              encoding="utf-8") as fh:
        assert "tools/launch-kit" in fh.read()
    with open(os.path.join(WEB, "components/FreeToolsClient.tsx"),
              encoding="utf-8") as fh:
        client = fh.read()
    assert "nominatim_geocode" in client and "qr_code" in client
    with open(os.path.join(WEB, "components/CharacterOptionsPanel.tsx"),
              encoding="utf-8") as fh:
        assert "characters/options" in fh.read()
    with open(os.path.join(WEB, "app/(user)/tools/page.tsx"),
              encoding="utf-8") as fh:
        assert "<LaunchKitClient />" in fh.read()
    with open(os.path.join(WEB, "app/(user)/companions/page.tsx"),
              encoding="utf-8") as fh:
        assert "<CharacterOptionsPanel />" in fh.read()


def test_router_launch_kit_and_companion_options(monkeypatch):
    from fastapi.testclient import TestClient
    from main import create_app
    # Keep Launch Kit sections offline-honest: local NLP real, the
    # network sections report errors instead of faking.
    def boom(*a, **k):
        raise RuntimeError("offline test")
    monkeypatch.setattr(free_tools.httpx, "get", boom)
    client = TestClient(create_app())
    r = client.post("/auth/register", json={
        "email": "cycle5@test.local", "password": "cycle5-pass-123",
        "name": "Cycle Five"})
    assert r.status_code in (200, 201), r.text
    token = r.json().get("token") or r.json().get("access_token")
    h = {"Authorization": f"Bearer {token}"}
    kit = client.post("/tools/launch-kit", headers=h, json={
        "title": "Galaxy launch party", "description": "amazing galaxy fun"})
    assert kit.status_code == 200, kit.text
    body = kit.json()
    assert body["saved_to_universe"] is True and body["creation_id"]
    assert body["text_read"]["sentiment_label"] in ("positive", "neutral")
    assert "error" in body["qr"]  # honest, not faked
    opts = client.get("/characters/options", headers=h)
    assert opts.status_code == 200, opts.text
    assert "casting-spell" in opts.json()["options"]["poses"]
    comp = client.post("/v1/companions", headers=h, json={
        "name": "Pip", "form": "fairy", "personality": "mischievous",
        "voice": "cheerful-sprite", "effect": "crystal", "mode": "2d",
        "style": "2d-anime", "is_public": True,
        "options": {"pose": "dancing", "outfit": "neon-idol",
                    "traits": ["funny"], "memory_facts": ["loves stars"]}})
    assert comp.status_code == 201, comp.text
    assert comp.json()["options"]["pose"] == "dancing"
    assert comp.json()["is_public"] is True
    assert comp.json()["memory_count"] == 1
    bad = client.post("/v1/companions", headers=h, json={
        "name": "Bad", "options": {"pose": "nope"}})
    assert bad.status_code == 422
    cat = client.get("/tools/free-tools/catalog", headers=h)
    assert cat.json()["keyless_live"] >= 34
