"""Dec 23, 2026 mega-wire + evolution: tool graph, provider fabric,
96 cores since v45 Dec 28, 2026 (72 at Dec 23: 7 new functional), motherboard layers, privacy-safe learning,
brain-runtime tool_graph/workflow capabilities (planning 2 credits, owner free, no bypass).
"""
from core import blueprint, tool_graph
from core.brain_cores import MODULES

NEW = ["tool_graph", "search_synthesis", "workflow_composition",
       "provider_health_quota", "learning_eval", "quality_safety_filter",
       "recommendation"]


def test_tool_graph_counts_exact():
    s = tool_graph.graph_summary()
    assert s["directory_total"] == 49725
    assert s["in_app_catalog"] == 428
    assert s["grand_total"] == 50153
    assert s["embedded_verified"] == 186
    assert s["runs_inside_total"] == 614
    assert s["external_only"] == 49539
    assert all(c["in_app_surfaces"] and c["skills"] for c in s["categories"])
    assert "ONE version" in s["honesty"]


def test_workflow_plan_labels_every_step():
    plan = tool_graph.plan_workflow("make a logo and a promo song")
    kinds = {st["kind"] for st in plan["steps"]}
    assert "search" in kinds and "in_app" in kinds and "verify" in kinds
    for st in plan["steps"]:
        assert st["label"] and st["cost"]
        if st["kind"] == "external_free":
            assert "1 credit" in st["cost"] and "official site" in st["cost"]
            assert st["surface"].startswith("https://")
        if st["kind"] == "embedded_free":
            assert "1 credit" in st["cost"] and "owner free" in st["cost"]
            assert st["surface"].startswith("/tools?embed=")
    try:
        tool_graph.plan_workflow("  ")
        raise AssertionError("empty goal must raise")
    except ValueError:
        pass


def test_provider_fabric_truthful_no_values():
    f = tool_graph.provider_fabric()
    assert f["openrouter_default"] == "openrouter/free"
    for lane in f["lanes"]:
        assert lane["state"] in ("configured", "not_configured", "key_pending_free")
        assert "value" not in lane and "key_value" not in lane
    # verified-free lanes are configured-in-this-deployment or pending, never "live" claimed
    pending = {r["provider"] for r in f["lanes"] if r["state"] == "key_pending_free"}
    assert pending == set(f["key_pending"])
    assert "brave_search" in {r["provider"] for r in f["lanes"]}
    assert "never top up" in f["note"] or "$0" in f["note"]


def test_quality_guard():
    assert tool_graph.quality_guard(
        {"name": "Face Swap Pro", "url": "https://x.example", "keywords": ""})
    assert tool_graph.quality_guard(
        {"name": "Paid Only AI", "url": "https://x.example", "free_basis": "paid_only"})
    assert tool_graph.quality_guard(
        {"name": "HTTP Tool", "url": "http://x.example"})
    assert tool_graph.quality_guard(
        {"name": "NSFW Detector", "url": "https://x.example",
         "keywords": "nsfw-detection safety"}) == []
    from core import free_directory
    _, entries = free_directory._load()
    assert [e["name"] for e in entries if tool_graph.quality_guard(e)] == []


def test_learning_privacy():
    sig = tool_graph.learning_signal([
        {"tool": "search", "provider": "tavily", "success": True,
         "prompt": "private", "email": "a@b.c", "api_key": "secret"},
        {"tool": "search", "provider": "tavily", "success": False},
    ])
    assert sig["mode"] == "anonymous_aggregate" and sig["learned"] == 2
    assert sig["adjustments"]["tools"]["search"]["success_rate"] == 0.5
    blob = str(sig)
    assert "private" not in blob and "a@b.c" not in blob and "secret" not in blob
    out = tool_graph.learning_signal([{"tool": "x", "success": True}], opted_out=True)
    assert out["learned"] == 0 and out["mode"] == "opted_out"
    own = tool_graph.learning_signal([{"tool": "x", "success": True}], owner=True)
    assert own["mode"] == "owner_full"


def test_96_cores_new_functional():  # 72 at Dec 23, 96 since v45
    assert len(blueprint.CORES) == 96
    assert [c["number"] for c in blueprint.CORES] == list(range(1, 97))
    for i, cid in enumerate(NEW, start=66):
        assert cid in MODULES
        assert MODULES[cid].META["number"] == i
        assert MODULES[cid].META["owner_only"] is True
        r = MODULES[cid].run(None, None, None, "make a logo song video")
        assert r["verification"] == "verified-green", (cid, r)
        assert r["summary"]


def test_motherboard_bigger():
    from core import motherboard
    ids = {layer["id"] for layer in motherboard.ORCHESTRATION_LAYERS}
    assert {"core_registry", "tool_graph", "provider_fabric", "routing_graph",
            "health_eval_gates", "approval_bounds", "learning_loop",
            "rollback_logging"} <= ids


def test_brain_runtime_capabilities_registered():
    from core import brain_runtime
    assert brain_runtime.CAPABILITIES["tool_graph"][0] == "tool_graph"
    assert brain_runtime.CAPABILITIES["workflow"][0] == "workflow"
