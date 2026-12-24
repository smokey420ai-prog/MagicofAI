"""Brain learning + fallback onto the brain (Dec 23, 2026).

Simulated provider failure -> fallback succeeds + single charge;
embed blocked -> launch fallback plan; dead tool -> equivalent/
alternative; stripper removes private content; aggregate-only user
signals; owner-free fallback; circuit breaker; eval gate.
"""
from __future__ import annotations

import os
import sys
import tempfile
import uuid
from pathlib import Path

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "brain-fallback.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402
from core import brain_fallback as bf  # noqa: E402
from core import free_directory  # noqa: E402
from core.deps import init_db  # noqa: E402

init_db()
client = TestClient(main.app)
PW = "test-password-123"
OWNER_EMAIL = "smokey420ai@gmail.com"
ROOT = Path(__file__).resolve().parents[3]


def register(email: str) -> dict:
    r = client.post("/auth/register",
                    json={"email": email, "password": PW, "name": "Brain"})
    if r.status_code == 409:
        r = client.post("/auth/login", json={"email": email, "password": PW})
    assert r.status_code in (200, 201), r.text
    tok = r.json().get("access_token") or r.json().get("token")
    if not tok:
        r = client.post("/auth/login", json={"email": email, "password": PW})
        tok = r.json().get("access_token") or r.json().get("token")
    return {"Authorization": f"Bearer {tok}"}


def fresh(email: str | None = None) -> dict:
    return register(email or f"brain-{uuid.uuid4().hex[:10]}@example.com")


def test_stripper_removes_private_content_and_identity():
    event = {
        "surface": "tools", "action": "launch", "tool": "Background Removal",
        "skill": "background_removal", "success": True, "latency_ms": 120,
        "credit_cost": 1, "prompt": "my private prompt about Jane",
        "content": "secret creation text", "email": "jane@example.com",
        "user_id": "123", "name": "Jane Doe", "api_key": "sk-1234567890",
        "password": "hunter2", "url": "https://example.com/private",
        "rating": 5, "liked": True,
    }
    agg = bf.strip_event(event)
    assert agg["mode"] == "anonymous_aggregate"
    for banned in ("prompt", "content", "email", "user_id", "name",
                   "api_key", "password", "url", "rating", "liked"):
        assert banned not in agg, banned
    assert agg["tool"] == "Background Removal" and agg["success"] is True
    assert "Jane" not in str(agg) and "sk-" not in str(agg)
    consented = bf.strip_event(event, consented=True)
    assert consented["mode"] == "consented_pseudonymous"
    assert consented["rating"] == 5 and "prompt" not in consented
    owner = bf.strip_event(event, owner=True)
    assert owner["mode"] == "owner_full" and "email" not in owner
    assert bf.strip_event(event, opted_out=True) is None
    adj = bf.aggregate_adjustments([event, {**event, "success": False}])
    assert adj["learned"] == 2
    assert adj["adjustments"]["Background Removal"]["success_rate"] == 0.5


def test_provider_failure_fallback_single_charge_owner_free():
    reg = bf.HealthRegistry(failure_threshold=3, cooldown_seconds=60)
    charges = []

    def charge(lane):
        charges.append(lane)
        return 1

    def down():
        raise RuntimeError("provider down")

    out = bf.run_with_fallback(
        [("provider_a", down), ("provider_b", lambda: "real result")],
        registry=reg, charge_once=charge)
    assert out["ok"] is True and out["result"] == "real result"
    assert out["lane"] == "provider_b" and out["degraded"] is True
    assert out["credits_charged"] == 1 and charges == ["provider_b"]
    assert reg.health("provider_a")["failures"] == 1
    assert reg.health("provider_b")["success_rate"] == 1.0

    # Owner path: charge fn returns 0, still exactly one call.
    owner_charges = []
    out = bf.run_with_fallback(
        [("provider_a", down), ("brain_local", lambda: "owner result")],
        registry=reg, charge_once=lambda lane: owner_charges.append(lane) or 0)
    assert out["ok"] and out["credits_charged"] == 0
    assert owner_charges == ["brain_local"]

    # All lanes fail: honest degraded failure, zero charge, no fabrication.
    charges.clear()
    out = bf.run_with_fallback(
        [("x1", down), ("x2", down)], registry=reg, charge_once=charge)
    assert out["ok"] is False and out["result"] is None
    assert out["credits_charged"] == 0 and charges == []


def test_circuit_breaker_and_eval_gate():
    reg = bf.HealthRegistry(failure_threshold=3, cooldown_seconds=600)
    for _ in range(3):
        reg.record("flaky", success=False, error_kind="Timeout")
    assert reg.circuit_open("flaky") is True
    calls = []
    out = bf.run_with_fallback(
        [("flaky", lambda: calls.append(1) or "no"),
         ("steady", lambda: "yes")], registry=reg)
    assert out["ok"] and out["lane"] == "steady" and calls == []
    assert out["attempts"][0]["status"] == "skipped_circuit_open"
    # Eval gate: not enough samples -> keep incumbent routing.
    gate = bf.eval_gate(reg, "steady", "flaky")
    assert gate["apply"] is False
    reg2 = bf.HealthRegistry()
    for _ in range(30):
        reg2.record("old", success=False)
        reg2.record("new", success=True)
    assert bf.eval_gate(reg2, "old", "new")["apply"] is True
    assert reg2.order(["old", "new"])[0] == "new"


def test_embed_blocked_and_dead_tool_fallback_plan():
    inside = free_directory.search(tier="inside", page_size=1)["tools"][0]
    plan = bf.fallback_plan(tool_url=inside["url"],
                            failure_kind="embed_blocked")
    kinds = [s["kind"] for s in plan["steps"]]
    assert "in_app_equivalent" in kinds
    assert "launch_handoff" in kinds  # embed -> official launch
    assert "alternative_tool" in kinds
    assert "provider_lanes" in kinds
    assert "distilled_knowledge" in kinds
    assert "failed" in plan["charge_rule"] and "owner always 0" in plan["charge_rule"]
    # Skill-only dead-tool path still finds equivalent + alternatives.
    plan2 = bf.fallback_plan(skill="I need to remove a background",
                             failure_kind="tool_dead")
    assert "background_removal" in plan2["skills"]
    assert plan2["steps"][0]["kind"] == "in_app_equivalent"
    assert any(s["kind"] == "alternative_tool" and s["runs_inside"]
               for s in plan2["steps"])


def test_learn_from_everything_and_owner_only_endpoint():
    summary = bf.learn_from_everything_summary()
    assert summary["tools_total"] == 250153  # v27 app/tool class total
    assert summary["catalog_total"] == 50153
    assert summary["generated_ai_app_worlds"] == 200000
    assert summary["runs_inside"] == 200614  # 614 catalog/embed + 200,000 generated
    assert summary["skills_taxonomy"] == 80  # v27 taxonomy 66 -> 80
    assert summary["tools_skill_tagged"] == 49725
    assert summary["keyless_fallbacks"]
    assert "never private content" in summary["privacy"]

    h = fresh()
    r = client.get("/tools/brain-learning", headers=h)
    assert r.status_code in (401, 403), r.text  # owner internals invisible
    r = client.post("/tools/fallback-plan", headers=h,
                    json={"skill": "background_removal",
                          "failure_kind": "embed_blocked"})
    assert r.status_code == 200, r.text
    assert r.json()["steps"] and r.json()["degraded"] is True
    owner = fresh(OWNER_EMAIL)
    r = client.get("/tools/brain-learning", headers=owner)
    assert r.status_code == 200, r.text
    assert r.json()["tools_total"] == 250153
    assert r.json()["skills_taxonomy"] == 80

    ui = (ROOT / "apps/web/components/FreeDirectoryClient.tsx").read_text()
    assert "Brain fallback: Launch official site" in ui
    assert "failed embed not charged" in ui
