import sys,os
sys.path.insert(0,os.path.join(os.path.dirname(__file__),"..")); sys.path.insert(0,os.path.join(os.path.dirname(__file__),"..","..","..","packages","db"))
from core import search_engine as se

def test_provider_status_honest_split(monkeypatch):
    monkeypatch.setattr(se, "_configured", lambda env: env == "SERPER_API_KEY")
    status = {r["provider"]: r["state"] for r in se.provider_status()}
    assert status["serper"] == "configured"
    # verified free keys awaiting James's Vercel paste: never claimed live
    for p in ("tinyfish","exa","linkup","brave","you","diffbot"):
        assert status[p] == "key_pending_free", p
    for p in ("wikipedia","duckduckgo","hackernews"):
        assert status[p] == "keyless_free", p
    assert se.available_modes() == ["web","news","images","videos"]
    assert se.degraded() is False

def test_no_fake_modes_without_provider(monkeypatch):
    monkeypatch.setattr(se, "_configured", lambda env: False)
    assert se.available_modes() == ["web","news"]
    assert se.degraded() is True  # keyless-only, labeled
    r = se.search(None, None, "cats", mode="images")
    assert r["sources"] == [] and "not faked, not charged" in r["note"]

def test_news_keyless_real_rows_deduped(monkeypatch):
    monkeypatch.setattr(se, "_configured", lambda env: False)
    from core import free_providers, free_tools, serper_search
    # Hermetic: _mode_rows checks these directly — a real local key
    # must not turn this keyless test into a live provider call.
    monkeypatch.setattr(serper_search, "serper_configured", lambda: False)
    monkeypatch.setattr(free_providers, "brave_configured", lambda: False)
    monkeypatch.setattr(free_tools, "hackernews_search", lambda q, max_results=5: [
        {"title":"A","url":"https://example.com/a","summary":"s","source":"hackernews"},
        {"title":"A dup","url":"https://example.com/a/","summary":"s","source":"hackernews"},
        {"title":"B","url":"https://example.com/b","summary":"s","source":"hackernews"}])
    r = se.search(None, None, "ai news", mode="news")
    assert [s["url"] for s in r["sources"]] == ["https://example.com/a","https://example.com/b"]
    assert all(s["provider"] == "hackernews" for s in r["sources"])

def test_web_followup_context_and_citations(monkeypatch):
    monkeypatch.setattr(se, "_configured", lambda env: False)
    from core import brain_research, free_providers, jina_search
    seen = {}
    def fake_brief(db, user, topic):
        seen["topic"] = topic
        return {"mode":"wikipedia","confidence":60,
                "sources":[{"title":"T","url":"https://example.com/t","provider":"wikipedia","summary":"fact"}],
                "findings":[{"text":"fact","source":"https://example.com/t","citation":"[1]"}],
                "distillation":{"synthesis":"Answer [1]."}}
    monkeypatch.setattr(brain_research, "research_brief", fake_brief)
    monkeypatch.setattr(jina_search, "jina_configured", lambda: False)
    def no_fetch(url): raise RuntimeError("no fetch provider configured")
    monkeypatch.setattr(free_providers, "fetch_url_chain", no_fetch)
    r = se.search(None, None, "what about tomorrow?", mode="web",
                  history=[{"q":"weather in Ohio"}])
    assert "weather in Ohio" in seen["topic"] and "tomorrow" in seen["topic"]
    assert r["answer"] == "Answer [1]." and r["sources"][0]["read"] is False
    assert r["degraded"] is True and r["available_modes"] == ["web","news"]
