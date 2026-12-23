"""Owner evolution cycle (Dec 21, 2026 owner direction).

One owner-panel action: audit connectivity (presence/counts only,
never secret values), approve provably low-risk pending items
(hard bounds stay pending), run the self-evolving cycle, and
report honestly what is connected vs key-pending vs blocked.
No spending, credentials, auth/billing/security/financial changes,
deletion, or public publishing.
"""
from __future__ import annotations

import os

from sqlalchemy.orm import Session

import db_models as m
from . import approvals, brain_runtime, free_tools, key_health, self_evolving


def connectivity_audit(db: Session, owner: m.User) -> dict:
    keys = []
    for slug, meta in key_health.BRAIN_KEYS.items():
        present = all(bool(os.environ.get(v) or _setting(v)) for v in meta["env"])
        keys.append({"provider": slug, "display": meta["display"],
                     "category": meta["category"],
                     "env_present": present})
    tools = free_tools.catalog()
    pending = (db.query(m.ApprovalItem)
               .filter(m.ApprovalItem.status == "pending").all())
    verdicts = [approvals.classify_bulk_eligibility(db, i) for i in pending]
    return {
        "providers": {"total": len(keys),
                      "env_present": sum(k["env_present"] for k in keys),
                      "key_pending": [k["display"] for k in keys if not k["env_present"]],
                      "note": "Presence only; health is proven by real provider calls in KeyForge, never claimed here."},
        "tools": {"total": len(tools),
                  "keyless": sum(t["access"] == "keyless" for t in tools),
                  "configured": sum(bool(t.get("configured")) for t in tools)},
        "brain_runtime": brain_runtime.public_status(db, owner),
        "integrity": integrity_audit(),
        "approvals": {"pending": len(pending),
                      "low_risk_eligible": sum(v["eligible"] for v in verdicts),
                      "stay_pending": sum(not v["eligible"] for v in verdicts)},
    }


def _setting(name: str):
    try:
        from .config import env_or_setting
        return env_or_setting(name)
    except Exception:
        return None


def run_owner_evolution(db: Session, owner: m.User, dry_run: bool = False) -> dict:
    created = approvals.ensure_seed_approvals(db, owner)
    before = connectivity_audit(db, owner)
    sweep = approvals.approve_low_risk_pending(db, owner, dry_run=dry_run)
    cycle = None if dry_run else self_evolving.run_evolution_cycle(db, owner)
    return {"seeded": created, "connectivity": before,
            "approvals_sweep": sweep, "evolution_cycle": cycle,
            "dry_run": dry_run,
            "hard_bounds": ("Spending, credentials, auth/billing/security/"
                            "financial changes, deletion and public publishing "
                            "stay pending for explicit per-item approval."),
            "next_owner_step": ("Paste verified keys into Vercel "
                                "magic-of-ai-api Production, then redeploy; "
                                "key-pending providers join automatically.")}


def integrity_audit() -> dict:
    """Dec 23, 2026 full-rebuild evolution cycle: one dynamic,
    owner-only integrity snapshot of the whole platform. Counts are
    derived from the live catalogs (never hardcoded copy), wiring is
    proven by tool_wiring.audit(), and every check states its evidence.
    Presence/counts only — no secret values, no spending."""
    from . import blueprint, builder_team, makers, plans, tool_wiring
    wiring = tool_wiring.audit()
    prices = sorted(p["price_cents"] for p in plans.PLANS.values()
                    if p.get("price_cents"))
    checks = [
        {"name": "tool_catalog_401", "ok": wiring["catalog_total"] >= 401,
         "detail": f"{wiring['catalog_total']} cataloged tools"},
        {"name": "routed_tools_wired_everywhere",
         "ok": wiring["ok"] and wiring["routed_tools"] >= 74 and all(
             wiring["surface_coverage"].get(s) == wiring["routed_tools"]
             for s in ("tools", "brain", "gody", "workforce", "makers",
                       "studios")),
         "detail": f"{wiring['routed_tools']} routed, coverage "
                   f"{wiring['surface_coverage']}"},
        {"name": "makers_154", "ok": len(makers.MAKERS) >= 154,
         "detail": f"{len(makers.MAKERS)} makers"},
        {"name": "brain_cores_72", "ok": len(blueprint.CORES) >= 72,
         "detail": f"{len(blueprint.CORES)} brain cores, owner-only"},
        {"name": "workforce_20", "ok": len(builder_team.TEAM) >= 20,
         "detail": f"{len(builder_team.TEAM)} owner-only workforce agents"},
        {"name": "pricing_tiers", "ok": prices == [500, 1000, 2000, 5000, 7000, 10000],
         "detail": f"tier prices (cents) {prices}"},
        {"name": "owner_internals_not_in_universe",
         "ok": not (plans.UNIVERSE_FEATURES & plans.OWNER_ONLY_FEATURES),
         "detail": "Universe = all features; Multiverse $100 = all features + most credits/lowest costs/highest caps except owner-only internals"},
    ]
    return {"ok": all(c["ok"] for c in checks), "checks": checks,
            "counts": {"tools_catalog": wiring["catalog_total"],
                       "tools_routed": wiring["routed_tools"],
                       "makers": len(makers.MAKERS),
                       "brain_cores": len(blueprint.CORES),
                       "workforce_agents": len(builder_team.TEAM)},
            "note": "Dynamic counts from live catalogs; key-pending "
                    "providers join when James pastes keys into Vercel."}
