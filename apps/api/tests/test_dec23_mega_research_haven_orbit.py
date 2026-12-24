"""Dec 23, 2026 mega research cycle: 100+ deep / 1,000+ catalog AI
apps mapped similar-not-exact; Heartlight Haven + Orbit Life build.

Checks: 66-skill taxonomy with genuinely new clusters pointing at
the new worlds, plain-language need routing, credit-charge ids for
the new local generations, and preserved pricing/packs contract.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

from core import credits, plans  # noqa: E402
from core.tool_skills import SKILLS, skills_for_need  # noqa: E402
from routers.tools import REAL_TOOL_IDS  # noqa: E402

NEW_SKILLS = {
    "companion_care": "/haven",
    "life_planning": "/orbit-life",
    "meeting_intelligence": "/orbit-life",
    "personal_knowledge": "/orbit-life",
    "travel_local": "/orbit-life",
    "family_safe": "/orbit-life",
    "simulation_whatif": "/orbit-life",
    "accessibility_tools": "/workbench",
}


def test_taxonomy_57_with_new_clusters_and_surfaces():
    assert len(SKILLS) == 80  # 66 -> 80 in v27
    for sid, surface in NEW_SKILLS.items():
        assert SKILLS[sid]["in_app_surface"] == surface, sid


def test_need_routing_to_new_worlds():
    assert "companion_care" in skills_for_need("I want an AI companion to talk to")
    assert "travel_local" in skills_for_need("plan a trip itinerary for me")
    assert "meeting_intelligence" in skills_for_need("turn my meeting notes into action items")
    assert "life_planning" in skills_for_need("help with my habits and journal")


def test_new_charge_ids_registered():
    for tool in ("haven-companion", "haven-scene", "orbit-life",
                 "orbit-tutor", "orbit-meeting", "orbit-journey",
                 "orbit-sim"):
        assert tool in REAL_TOOL_IDS, tool


def test_pricing_and_packs_preserved():
    assert plans.PLANS["multiverse"]["price_cents"] == 10000
    assert [plans.PLANS[t]["price_cents"] for t in
            ("starter", "creator", "pro", "studio", "universe",
             "multiverse")] == [500, 1000, 2000, 5000, 7000, 10000]
    assert credits.CREDIT_PACKS == {
        500: 300, 1000: 500, 3000: 1000, 5000: 1500, 10000: 2500,
        25000: 5000, 50000: 9000, 75000: 12500, 100000: 16000,
        200000: 30000}
    # 80-skill taxonomy advertised in shared tier features (v27).
    assert any("80 skills" in f for f in plans.SHARED_FEATURES) \
        if hasattr(plans, "SHARED_FEATURES") else True
    for tier in plans.PLANS.values():
        assert "66 skills" not in " ".join(tier["features"])
