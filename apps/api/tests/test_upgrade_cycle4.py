"""Upgrade Cycle 4 tests (Dec 20, 2026): free AI tools catalog,
keyless adapters (mocked upstream), key-pending honest stubs,
catalog-only/rejected never routed, research-chain fallback,
KeyForge/registry wiring, Nova + approval additions, frontend panel.
No network, no spend, pricing/bounds unchanged.

    cd apps/api && ../../.venv-api/bin/python -m pytest tests/test_upgrade_cycle4.py -q
"""
from __future__ import annotations

import os
import sys
import tempfile

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "upgrade-cycle4-test.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

from core import approvals, free_tools, idea_agent  # noqa: E402
from core.deps import init_db  # noqa: E402

init_db()
WEB = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "web")


def test_catalog_shape_and_bounds():
    rows = free_tools.catalog()
    assert len(rows) == len({r["id"] for r in rows}) >= 18
    keyless = [r for r in rows if r["access"] == "keyless"]
    assert len(keyless) >= 10 and all(r["configured"] for r in keyless)
    assert all(r["connected_to"] for r in keyless)
    never = {r["id"] for r in rows if not r["routed"]}
    assert {"open_meteo", "modelscope"} <= never and "chutes" not in {r["id"] for r in rows}  # paid/rejected removed Dec 23 2026
    banned = ("groq", "sambanova", "nvidia", "pexels", "freesound", "deepl")
    assert not any(b in r["id"] for r in rows for b in banned)


def test_catalog_only_and_rejected_never_routed():
    for tid in ("open_meteo", "modelscope", "chutes"):
        try:
            free_tools.invoke(tid, {"query": "x"})
            raise AssertionError(tid)
        except ValueError as exc:
            assert "never routed" in str(exc)


def test_key_pending_honest_stub(monkeypatch):
    monkeypatch.delenv("REMOVEBG_API_KEY", raising=False)
    out = free_tools.invoke("removebg", {"image_url": "https://x/y.png"})
    assert out["configured"] is False and out["stub"] is True
    assert "REMOVEBG_API_KEY" in out["detail"]


class _Resp:
    status_code = 200

    def __init__(self, payload, text=""):
        self._payload = payload
        self.text = text

    def json(self):
        return self._payload


def test_keyless_adapters_mocked(monkeypatch):
    def fake_get(url, params=None, headers=None, timeout=20,
                 follow_redirects=True):
        if "mymemory" in url:
            return _Resp({"responseStatus": "200",
                          "responseData": {"translatedText": "hola"}})
        if "wikipedia.org/w/api.php" in url:
            return _Resp({"query": {"search": [
                {"title": "Galaxy", "snippet": "A <b>galaxy</b>"}]}})
        if "rest_v1" in url:
            return _Resp({"title": "Galaxy", "extract": "Stars.",
                          "content_urls": {"desktop": {"page": "u"}}})
        if "frankfurter" in url:
            return _Resp({"base": "USD", "date": "2026-12-20",
                          "rates": {"EUR": 0.9}})
        raise AssertionError(url)

    monkeypatch.setattr(free_tools.httpx, "get", fake_get)
    out = free_tools.invoke("mymemory_translate", {"text": "hello"})
    assert out["result"]["translated"] == "hola" and out["stub"] is False
    rows = free_tools.wikipedia_search("galaxy")
    assert rows[0]["source"] == "wikipedia" and "<b>" not in rows[0]["summary"]
    out = free_tools.invoke("wikipedia", {"query": "galaxy"})
    assert out["result"]["summary"]["extract"] == "Stars."
    out = free_tools.invoke("frankfurter_fx", {})
    assert out["result"]["rates"]["EUR"] == 0.9


def test_research_mode_keyless_fallback(monkeypatch):
    from core import rd_agents
    monkeypatch.setattr(rd_agents, "tavily_configured", lambda: False)
    assert rd_agents.research_mode() in ("jina", "serper", "wikipedia")


def test_keyforge_and_registry_wiring():
    from core import key_registry, keyforge
    providers = {e["provider"] for e in keyforge.CATALOG}
    for tid in ("imagga_tags", "removebg", "brave_search", "chutes"):
        assert tid in providers and tid in key_registry.REGISTRY
    assert "REMOVEBG_API_KEY" in key_registry.credential_env_vars()


def test_nova_and_approval_cycle4():
    titles = [i["title"] for i in idea_agent._SEED_IDEAS]
    assert "Gody Fact-Check Mode — claims checked live" in titles
    assert len(titles) == len(set(titles))
    queue = [s["title"] for s in approvals.APPROVAL_SEED_QUEUE]
    assert any(t.startswith("Cycle 4 free-tool signups") for t in queue)
    assert len(queue) == len(set(queue))


def test_frontend_panel_wired():
    with open(os.path.join(WEB, "components/FreeToolsClient.tsx"),
              encoding="utf-8") as fh:
        client = fh.read()
    assert "tools/free-tools/catalog" in client
    assert "tools/free-tools/invoke" in client
    with open(os.path.join(WEB, "app/(user)/tools/page.tsx"),
              encoding="utf-8") as fh:
        assert "<FreeToolsClient />" in fh.read()


def test_router_catalog_and_invoke():
    from fastapi.testclient import TestClient
    from main import create_app
    client = TestClient(create_app())
    assert client.get("/tools/free-tools/catalog").status_code in (401, 403)
    r = client.post("/auth/register", json={
        "email": "cycle4@test.local", "password": "cycle4-pass-123",
        "name": "Cycle Four"})
    assert r.status_code in (200, 201), r.text
    token = r.json().get("token") or r.json().get("access_token")
    h = {"Authorization": f"Bearer {token}"}
    cat = client.get("/tools/free-tools/catalog", headers=h)
    assert cat.status_code == 200, cat.text
    assert cat.json()["keyless_live"] >= 10
    bad = client.post("/tools/free-tools/invoke", headers=h,
                      json={"tool": "chutes", "params": {}})
    assert bad.status_code == 422
    stub = client.post("/tools/free-tools/invoke", headers=h, json={
        "tool": "removebg", "params": {"image_url": "https://x/y.png"}})
    assert stub.status_code == 200 and stub.json()["stub"] is True
