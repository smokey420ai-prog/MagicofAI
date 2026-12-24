"""Brain Runtime: whole app off the brain, brain off providers +
AI/non-AI tools, learning loop, guards — mocked, no spending."""
import os
import sys
import time
import types

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(os.path.dirname(__file__),
                                "..", "..", "..", "packages", "db"))

from core import brain_runtime as br  # noqa: E402


class FakeUser:
    id = "u1"
    email = "user@example.com"
    role = "user"


class FakeDB:
    def query(self, *a):
        return self

    def filter(self, *a):
        return self

    def first(self):
        return None  # no owner row -> learning skips, never breaks

    def rollback(self):
        pass


def test_capabilities_cover_app():
    for cap in ("chat", "text", "research", "code", "image",
                "voice", "search", "tool", "nonai"):
        assert cap in br.CAPABILITIES


def test_public_status_hides_internals(monkeypatch):
    monkeypatch.setattr(br.plans, "get_user_tier", lambda db, u: "trial")
    st = br.public_status(FakeDB(), FakeUser())
    blob = str(st).lower()
    for forbidden in ("api_key", "secret", "financial", "agent",
                      "keyforge", "core"):
        assert forbidden not in blob, forbidden
    assert st["free_tools"]["total"] > 0
    assert st["parallel"]["global_cap"] >= 1


def test_nonai_tool_through_brain(monkeypatch):
    monkeypatch.setattr(br.plans, "require_feature",
                        lambda db, u, f: None)
    # Credits gate (everything costs credits) needs a real DB session;
    # this unit test fakes the ledger boundary, charge logic itself is
    # covered by the credit-economy suites.
    monkeypatch.setattr(br.credits, "precheck", lambda db, u, a: 1)
    monkeypatch.setattr(br.credits, "spend", lambda db, u, a: 1)
    out = br.execute(FakeDB(), FakeUser(), "nonai",
                     params={"tool": "convert",
                             "params": {"value": 1,
                                        "from_unit": "km",
                                        "to_unit": "m",
                                        "kind": "length"}})
    assert out["via"] == "brain"
    assert out["result"]


def test_parallel_tools_at_once(monkeypatch):
    monkeypatch.setattr(br.plans, "require_feature",
                        lambda db, u, f: None)
    monkeypatch.setattr(br.plans, "require_min_tier",
                        lambda db, u, tier, what="": None)
    monkeypatch.setattr(br.free_tools, "tool_min_tier",
                        lambda tid: "starter")
    monkeypatch.setattr(br.credits, "precheck", lambda db, u, a: None)
    monkeypatch.setattr(br.credits, "spend", lambda db, u, a: 1)

    def slow(tool, params):
        time.sleep(0.3)
        return {"tool": tool, "configured": True, "result": {}}

    monkeypatch.setattr(br.free_tools, "invoke", slow)
    reqs = [{"capability": "tool",
             "params": {"tool": f"t{i}"}} for i in range(4)]
    t0 = time.monotonic()
    out = br.execute_parallel(FakeDB(), FakeUser(), reqs)
    assert out["ok_count"] == 4
    assert time.monotonic() - t0 < 1.0, "not parallel"


def test_gateway_capability_learns_metadata_only(monkeypatch):
    learned = []
    monkeypatch.setattr(
        br, "_learn",
        lambda db, user=None, **kw: learned.append(kw))
    monkeypatch.setattr(
        br.gateway, "route_job",
        lambda db, u, kind, tier="standard", prompt="": {
            "provider": "gemini", "model": "flash", "stub": False,
            "output": "hi"})
    out = br.execute(FakeDB(), FakeUser(), "chat",
                     prompt="secret user prompt")
    assert out["via"] == "brain" and out["output"] == "hi"
    assert learned and learned[0]["provider"] == "gemini"
    assert "secret user prompt" not in str(learned)


def test_unknown_capability_rejected():
    try:
        br.execute(FakeDB(), FakeUser(), "nope")
        raise AssertionError("should reject")
    except ValueError:
        pass


def test_brain_learns_ai_and_nonai_skills():
    src = br.skill_sources()
    assert src["ai_models"]["providers"] > 10
    assert src["ai_models"]["catalog_models"] > 50
    assert "convert" in src["nonai_models_tools"]["creator_tools"]
    assert src["nonai_models_tools"]["free_data_tools"]
    from core import brain_learning as bl
    for source in ("nonai_creator_tools", "nonai_data_tools",
                   "nonai_rules", "nonai_planning",
                   "nonai_calculators"):
        assert source in bl.LEARN_SOURCES
        assert source in bl.PROVIDER_SKILLS
    # AI model sources still there, banned providers still out
    assert "gemini" in bl.LEARN_SOURCES
    assert "groq" not in bl.LEARN_SOURCES
