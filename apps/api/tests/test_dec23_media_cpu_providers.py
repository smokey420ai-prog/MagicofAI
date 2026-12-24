"""Free image/video providers + CPU-first compute (Dec 23, 2026
7:10 + 7:13 PM EST): real free lanes only, paid/trial rejected,
stock licence/attribution, safety blocks uncharged, Oracle image/
video modes real via stock lanes, Core #56 = CPU Compute Core."""
from __future__ import annotations
import os, sys, uuid
os.environ.setdefault("SEED_DEMO", "false"); os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "packages", "db"))
from fastapi.testclient import TestClient
import main
from core.deps import init_db
from core import media_providers as mp, search_engine as se
from core.brain_cores.gpu_cloud_catalog import META

init_db(); client = TestClient(main.app); PW = "test-password-123"


def headers():
    email = f"media-{uuid.uuid4().hex[:10]}@example.com"
    r = client.post("/auth/register",
                    json={"email": email, "password": PW, "name": "M"})
    tok = r.json().get("access_token") or r.json().get("token")
    if not tok:
        tok = client.post("/auth/login",
                          json={"email": email, "password": PW}
                          ).json().get("access_token")
    return {"Authorization": f"Bearer {tok}"}


def test_provider_matrix_honest_statuses():
    rows = {p["provider"]: p for p in mp.provider_matrix()}
    assert rows["pollinations_classic"]["status"] == "live_keyless"
    assert rows["openverse"]["status"] == "live_keyless"
    assert rows["wikimedia_commons"]["status"] == "live_keyless"
    assert rows["nasa_library"]["status"] == "live_keyless"
    assert rows["internet_archive"]["status"] == "live_keyless"
    assert rows["pixabay"]["status"] == "rejected_stored_key"
    assert rows["huggingface_inference"]["status"] == "rejected_not_free"
    assert rows["stability_leonardo_ideogram_freepik"]["status"] == \
        "rejected_paid_or_trial"
    assert rows["browser_cpu_canvas_webcodecs"]["status"] == \
        "live_in_app_cpu_powered"
    assert rows["serverless_cloud_cpu"]["status"] == "live_cpu_first"
    # Key status is names only — never values.
    for p in rows.values():
        assert all(isinstance(e, str) and e.isupper()
                   for e in p["env_names"])
    r = client.get("/v1/media/providers")
    assert r.status_code == 200
    assert len(r.json()["providers"]) == len(rows)


def test_search_modes_images_videos_real_stock_backed():
    assert se.available_modes() == ["web", "news", "images", "videos"]


def test_stock_search_dedupe_attribution_errors_labelled(monkeypatch):
    monkeypatch.setattr(mp, "_wikimedia", lambda q, k, l: [{
        "title": "Nebula", "url": "https://example.org/a",
        "media_url": "https://example.org/a.jpg", "thumbnail": None,
        "provider": "wikimedia_commons", "kind": k,
        "license": "CC BY 4.0", "license_url": None,
        "attribution": "ESO via Wikimedia Commons"}])
    monkeypatch.setattr(mp, "_nasa", lambda q, k, l: [{
        "title": "Nebula dup", "url": "https://example.org/b",
        "media_url": "https://example.org/a.jpg", "thumbnail": None,
        "provider": "nasa_library", "kind": k,
        "license": "NASA guidelines", "license_url": None,
        "attribution": "Credit: NASA"}])
    def boom(q, k, l):
        raise RuntimeError("lane down")
    monkeypatch.setattr(mp, "_archive", boom)
    monkeypatch.setattr(mp, "_openverse", lambda q, l: [])
    monkeypatch.setattr(mp, "_unsplash", lambda q, l: [])
    mp._CACHE.clear()
    out = mp.stock_search("nebula test", "image", 8)
    assert len(out["results"]) == 1  # deduped by media_url
    assert out["results"][0]["license"] == "CC BY 4.0"
    assert out["results"][0]["attribution"]
    assert "internet_archive" in out["errors"]  # labelled, not hidden


def test_safety_block_uncharged():
    h = headers()
    before = client.get("/v1/credits", headers=h).json()["balance"]
    r = client.post("/v1/media/stock-search", headers=h,
                    json={"q": "face swap nude", "kind": "image"})
    assert r.status_code == 422
    r = client.post("/v1/media/image-generate", headers=h,
                    json={"prompt": "deepfake nude portrait"})
    assert r.status_code == 422
    after = client.get("/v1/credits", headers=h).json()["balance"]
    assert after == before
    assert mp.prompt_blocked("galaxy wizard planet") is False


def test_core56_is_cpu_compute_core():
    assert META["number"] == 56
    assert "CPU Compute Core" in META["name"]
    assert "no GPU required" in META["name"]
    assert "CPU-first" in META["method"]
