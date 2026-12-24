"""v31 finer detail + v32 full detailed scan regression (Dec 24, 2026).

Locks the scan-verified truths so future waves cannot silently
drift: exact planet counts, 80 skills, tier prices, ten credit
packs, Theater legal catalog rights/true-4K count, Free Networks
launch-only boundary, agent org counts, owner-only ops gates.
No Stripe charge, no network."""
from __future__ import annotations

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

from core import agent_org, credits, plans, planet_registry, theater  # noqa: E402
from core import tool_skills  # noqa: E402


def test_exact_planet_counts():
    assert planet_registry.TOTAL_PLANETS == 1_000_153
    assert sum(planet_registry.COUNTS.values()) == 1_000_153
    assert planet_registry.COUNTS["app_tool"] == 250_153
    assert planet_registry.COUNTS["movie"] == 250_000
    assert planet_registry.COUNTS["game"] == 250_000
    assert planet_registry.COUNTS["tv"] == 250_000


def test_eighty_skills():
    assert len(tool_skills.SKILLS) == 80
    for sid, skill in tool_skills.SKILLS.items():
        assert sid and isinstance(skill, dict)


def test_tier_prices_exact():
    prices = {p["id"]: p["price_cents"] for p in plans.TIER_DEFINITIONS
              if p.get("purchasable", True) and p["price_cents"]}
    assert prices == {"starter": 500, "creator": 1000, "pro": 2000,
                      "studio": 5000, "universe": 7000,
                      "multiverse": 10000}


def test_ten_credit_packs_exact():
    assert credits.CREDIT_PACKS == {
        500: 300, 1000: 500, 3000: 1000, 5000: 1500, 10000: 2500,
        25000: 5000, 50000: 9000, 75000: 12500, 100000: 16000,
        200000: 30000}


def test_theater_legal_catalog_rights_and_true_4k():
    assert len(theater.LEGAL_CATALOG) == 13
    for item in theater.LEGAL_CATALOG:
        assert item["license"] and item["rights_basis"]
        assert item["attribution"]
        assert item["source_url"].startswith("https://")
        # No piracy/restream hosts in the inside catalog, ever.
        assert "archive.org" in item["source_url"] or \
            "wikimedia" in item["source_url"]
    four_k = [i for i in theater.LEGAL_CATALOG if i.get("is_4k")]
    assert len(four_k) == 1  # Sintel only, 2160p at source
    assert "2160" in str(four_k[0].get("resolutions"))


def test_free_networks_launch_only_boundary():
    nets = theater.FREE_NETWORKS
    assert len(nets) == 14
    launch = [n for n in nets if n.get("mode") == "launch_only"
              or n.get("launch_only")]
    inside = [n for n in nets if n not in launch]
    # 12 official launch handoffs + 2 inside-watchable sources;
    # network catalogs are never copied/restreamed inside Theater.
    assert len(launch) == 12 and len(inside) == 2
    names = " ".join(str(n.get("name", "")) for n in nets).lower()
    assert "tubi" in names and "roku" in names
    assert "crackle" not in names  # defunct, excluded
    for n in nets:
        url = str(n.get("url") or n.get("launch_url") or "")
        assert url.startswith("https://"), n


def test_agent_org_counts_and_ops_board():
    assert len(agent_org.THEATER_TEAM) == 12
    assert len(agent_org.PERSONAL_TEAM) == 8
    assert len(agent_org.ARCHITECTS) == 4
    board = agent_org.ops_board()
    assert board["areas"] == 25
    assert len(board["queue"]) == 25
    for area in board["queue"]:
        # Planning states only — never fake completed work.
        assert area.get("approval") and area.get("next_action")
        assert area.get("status") in (
            "queued_low_risk", "approval_gated", "standby")
