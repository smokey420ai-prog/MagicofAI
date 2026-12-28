"""v45 brain expansion (Dec 28, 2026): 72 -> 96 cores, 4 motherboards.

Cores 73-96 are real_bounded (deterministic checklist/report only;
live surfaces execute in the web client / existing services). Four
motherboards (Perception/Embodiment, World/Planets, Agents/Social,
Economy/Ops; 24 cores each) partition all 96 subsystems exactly once
and orchestrate existing cloud free/keyless CPU servers, the Neon
database and existing systems — no GPU, no new server/database,
owner-only internals, Sovereign unchanged. Evals 18 -> 20.
Offline: no provider calls, no spending, no keys.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(os.path.dirname(__file__),
                                "..", "..", "..", "packages", "db"))

import db_models as m  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402

from core import blueprint as bp  # noqa: E402
from core import brain_knowledge as bk  # noqa: E402
from core import motherboard as mb  # noqa: E402
from core.brain_cores import META, MODULES  # noqa: E402

V45 = (
    "vr_presence", "locomotion_comfort", "avatar_embodiment",
    "companion_orchestration", "planet_walkthrough", "royale_arena",
    "spatial_audio", "haptics_feedback", "first_person_camera",
    "block_safety", "onboarding_guide", "owner_menu", "phone_controls",
    "living_face_expression", "wardrobe_outfit", "citizen_life",
    "quest_moons_arc", "wrist_starphone", "sector_map_navigation",
    "ship_garage_travel", "hud_vitals", "world_weather_daynight",
    "cloud_cpu_orchestration", "database_systems_orchestration",
)


def _db():
    engine = create_engine("sqlite://")
    m.Base.metadata.create_all(engine)
    return sessionmaker(bind=engine)()


def test_registry_96_complete_and_synced():
    assert len(MODULES) == 92  # core modules #5-96
    assert sorted(META[c]["number"] for c in MODULES) == list(range(5, 97))
    assert len(bp.CORES) == 96  # + Brain Core #1 + engines #2-4
    assert [c["number"] for c in bp.CORES] == list(range(1, 97))
    # Blueprint, modules and motherboard partition agree on every id.
    assert {c["id"] for c in bp.CORES} == (
        {"brain", "template", "multiagent", "tdd_repair"} | set(MODULES))
    for cid, mod in MODULES.items():
        assert mod.META["id"] == cid and META[cid]["owner_only"] is True
        assert callable(mod.run) and callable(mod.build_code)
        assert mod.__file__.endswith(f"brain_cores/{cid}.py")


def test_v45_cores_bounded_honest_and_runnable():
    for i, cid in enumerate(V45, start=73):
        mod = MODULES[cid]
        assert mod.META["number"] == i
        assert mod.META["implementation"] == "real_bounded"
        assert mod.META["key_required"] is None
        assert META[cid]["upgraded"] == "2026-12-28"
        truth = bk.core_truth(cid)
        assert truth["implementation"] == "real_bounded", cid
        assert "checklist" in truth["note"]
        # Runs with no DB/user/task: no provider, DB write, or spending.
        r = mod.run(None, None, None, "v45 check")
        assert r["verification"] == "verified-green", (cid, r)
        report = r[cid]
        assert report["bounded"] is True and report["owner_only"] is True
        assert report["checklist"] and report["dormant"]
        assert "no provider" in report["executes"]
        assert r["missing"] == report["dormant"]  # dormant never hidden
    # Blueprint labels them bounded/tested, never operational.
    for row in bp.CORES[72:]:
        assert row["status"] == "tested"
        assert "BOUNDED" in row["responsibility"]


def test_truth_counts_honest():
    truth = bk.core_registry_truth()
    assert truth["total_subsystems"] == 96
    assert truth["core_modules"] == 92
    assert truth["numbers_1_to_96_complete"]
    assert truth["numbers_1_to_72_complete"]  # legacy first-72 key
    assert truth["by_implementation"] == {"real_function": 60,
                                           "real_bounded": 36}
    assert truth["by_activation"] == {"active": 84,
                                       "provider_gated": 8,
                                       "approval_gated": 4}
    assert truth["planned_dormant"] == []
    assert truth["core_56"]["id"] == "gpu_cloud_catalog"


def test_four_motherboards_partition_and_orchestration():
    assert [b["id"] for b in mb.MOTHERBOARDS] == [
        "perception_embodiment", "world_planets", "agents_social",
        "economy_ops"]
    slots = [cid for b in mb.MOTHERBOARDS for cid in b["core_ids"]]
    assert [len(b["core_ids"]) for b in mb.MOTHERBOARDS] == [24] * 4
    assert len(slots) == len(set(slots)) == 96  # exactly once each
    assert set(slots) == {c["id"] for c in bp.CORES}
    for board in mb.MOTHERBOARDS:
        assert board["owner_only"] is True
        orch = board["orchestrates"]
        assert set(orch) == {"servers", "databases", "systems", "cpus"}
        blob = " ".join(v for vals in orch.values() for v in vals)
        assert "no GPU" in blob, board["id"]
    # Spot-check placements the v45 direction named.
    assert mb.board_for_core("vr_presence") == "perception_embodiment"
    assert mb.board_for_core("royale_arena") == "world_planets"
    assert mb.board_for_core("planet_walkthrough") == "world_planets"
    assert mb.board_for_core("companion_orchestration") == "agents_social"
    assert mb.board_for_core("block_safety") == "agents_social"
    assert mb.board_for_core("owner_menu") == "economy_ops"
    assert mb.board_for_core("cloud_cpu_orchestration") == "economy_ops"
    assert mb.board_for_core("brain") == "agents_social"
    assert mb.board_for_core("no-such-core") is None
    # New-core META board matches the partition.
    for cid in V45:
        assert MODULES[cid].META["motherboard"] == mb.board_for_core(cid)
    status = mb.motherboards_status()
    assert [b["core_count"] for b in status] == [24] * 4
    assert all(b["owner_only"] for b in status)


def test_brain_overview_and_motherboard_status_owner_surface():
    from core import brain
    db = _db()
    overview = brain.overview(db)
    assert len(overview["cores"]) == 92
    assert overview["registry_truth"]["total_subsystems"] == 96
    assert overview["registry_truth"]["numbers_1_to_96_complete"]
    assert overview["registry_truth"]["motherboard_count"] == 4
    assert len(overview["motherboards"]) == 4
    assert all(c["motherboard"] for c in overview["cores"])
    assert all(c["truth"]["evidence"] for c in overview["cores"])
    status = mb.status(db)
    assert status["plugged_in"] == 96 and status["core_count"] == 96
    assert status["motherboard_count"] == 4
    assert len(status["cores"]) == 92
    assert all(c["motherboard"] for c in status["cores"])
    layer = next(l for l in status["orchestration_layers"]
                 if l["id"] == "core_registry")
    assert "96 cores" in layer["name"]


def test_evals_20_of_20_and_owner_only_boards():
    out = bk.run_evals()
    assert (out["passed"], out["total"], out["all_passed"]) == (20, 20, True), \
        [r for r in out["results"] if not r["passed"]]
    # Motherboard/brain internals never leak to non-owner audiences.
    for audience in ("public", "gody", "user", "citizen", "anon"):
        ans = bk.answer("What are the four motherboards?",
                        audience=audience)
        assert ans and ans["denied"] and not ans["facts"], audience
    owner = bk.answer("What are the four motherboards?", audience="owner")
    assert owner and not owner["denied"]
    assert "Perception/Embodiment" in owner["answer"]


def test_eval_suite_gate_names_96_and_boards():
    # The suite gate itself is exercised by the eval-suite tests; here
    # pin the check names/counts it must report (no silent drift).
    import inspect

    from core import eval_suite
    src = inspect.getsource(eval_suite.run_eval_suite)
    assert "brain_cores_96" in src
    assert "motherboards_4_partition_96" in src
    assert "brain_cores_72" not in src
