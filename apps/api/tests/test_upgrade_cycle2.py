"""Upgrade Cycle 2 tests (Dec 20, 2026): no-demo sweep — mock layer
retired, owner moderation/agents/flags/settings wired to real
endpoints, honest Gody unavailable state, Nova Cycle 2 ideas,
approval queue refresh, settings/flag audit logging.

    cd apps/api && ../../.venv-api/bin/python -m pytest tests/test_upgrade_cycle2.py -q
"""
from __future__ import annotations

import os
import sys
import tempfile

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "upgrade-cycle2-test.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

import db_models as m  # noqa: E402
from core import approvals, idea_agent  # noqa: E402
from core.deps import SessionLocal, init_db  # noqa: E402

init_db()
WEB = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "web")


def _read(rel: str) -> str:
    with open(os.path.join(WEB, rel), encoding="utf-8") as fh:
        return fh.read()


def _web_sources():
    for base in ("app", "components", "lib"):
        for root, _dirs, files in os.walk(os.path.join(WEB, base)):
            for name in files:
                if name.endswith((".ts", ".tsx")):
                    path = os.path.join(root, name)
                    with open(path, encoding="utf-8") as fh:
                        yield os.path.relpath(path, WEB), fh.read()


def test_mock_layer_retired_everywhere():
    for rel, src in _web_sources():
        assert 'lib/mock' not in src, rel
        assert 'from "./mock"' not in src, rel
        assert "lyraReply" not in src, rel
    tombstone = _read("lib/mock.ts")
    assert "RETIRED" in tombstone and "export {}" in tombstone
    # No invented finance/analytics/agents/moderation data anywhere.
    for rel, src in _web_sources():
        for marker in ("MockOverview", "MockRevenue", "MockAnalytics",
                       "platformSettings", "taskQueue"):
            assert marker not in src, (rel, marker)


def test_owner_screens_wired_to_real_endpoints():
    mod = _read("app/(owner)/owner/moderation/Client.tsx")
    assert 'godGet<Item[]>("owner/moderation"' in mod
    assert "owner/moderation/${item.id}" in mod and '"remove"' in mod
    flags = _read("app/(owner)/owner/flags/Client.tsx")
    assert 'godGet<Flag[]>("owner/flags"' in flags
    assert "owner/flags/${encodeURIComponent(f.key)}" in flags
    agents = _read("app/(owner)/owner/agents/Client.tsx")
    assert 'godGet<Agent[]>("owner/agents"' in agents
    assert 'godGet<Task[]>("owner/tasks"' in agents
    assert "owner/agents/${agent.id}" in agents
    settings = _read("app/(owner)/owner/settings/Client.tsx")
    assert 'godGet<Setting[]>("owner/settings"' in settings
    assert "godPut<Setting>" in settings
    assert "demo — not saved" not in settings
    for name in ("moderation", "agents", "flags", "settings"):
        assert 'from "./Client"' in _read(f"app/(owner)/owner/{name}/page.tsx")
    assert "export async function godPut" in _read("lib/god.ts")


def test_gody_unavailable_is_honest_no_demo_reply():
    route = _read("app/api/assistant/chat/route.ts")
    assert "status: 502" in route and "no demo reply" in route
    assert 'intent: "demo"' not in route
    api = _read("lib/api.ts")
    assert "honest unavailable state, no demo reply" in api
    assert 'intent: "demo"' not in api


def test_studio3d_is_real_hub_not_placeholder():
    page = _read("app/(owner)/owner/studio3d/page.tsx")
    for href in ("/companions-3d", "/avatar", "/characters/new",
                 "/companions-2d", "/studios"):
        assert href in page
    assert "Later phase" not in page and '"Planned"' not in page


def test_nova_cycle2_ideas_ranked():
    titles = [i["title"] for i in idea_agent._SEED_IDEAS]
    for needle in ("Gody Morning Briefing", "Galaxy Radio",
                   "Creator Storefronts"):
        assert any(needle in t for t in titles), needle
    ranked = idea_agent._rank([dict(i) for i in idea_agent._SEED_IDEAS])
    assert ranked[0]["rank_score"] >= ranked[-1]["rank_score"]
    storefront = next(i for i in idea_agent._SEED_IDEAS
                      if "Creator Storefronts" in i["title"])
    assert storefront["risk"] == "high"  # payments-adjacent: approval-gated


def test_approval_queue_cycle2_refresh():
    titles = [s["title"] for s in approvals.APPROVAL_SEED_QUEUE]
    # Obsolete: settings endpoint already existed, Cycle 2 wired it.
    assert not any("Owner settings save endpoint" in t for t in titles)
    assert any("Creator storefronts" in t for t in titles)
    assert any("Auto-moderation" in t for t in titles)
    db = SessionLocal()
    try:
        created = approvals.ensure_seed_approvals(db)
        assert approvals.ensure_seed_approvals(db) == []  # deduped
        assert set(created) <= set(titles)
    finally:
        db.close()


def test_settings_and_flag_writes_audit_logged():
    owner_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                  "..", "routers", "owner.py"),
                     encoding="utf-8").read()
    assert 'action="settings.updated"' in owner_src
    assert "flag.{'enabled'" in owner_src
    # Audit rows exist for the model the router writes.
    assert hasattr(m, "AuditLog")
