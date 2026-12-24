"""Upgrade cycle 1 tests (Dec 20, 2026): realistic Gody (not 3D),
exact credits, Nova seed ideas, approval seed queue dedupe, evals.

    cd apps/api && ../../.venv-api/bin/python -m pytest tests/test_upgrade_cycle.py -q
"""
from __future__ import annotations

import os
import sys
import tempfile

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "upgrade-cycle-test.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

import db_models as m  # noqa: E402
from core import approvals, credits, eval_suite, idea_agent  # noqa: E402
from core.deps import SessionLocal, init_db  # noqa: E402
from routers.companions import CATALOG  # noqa: E402

init_db()
WEB = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "web")


def _read(rel: str) -> str:
    with open(os.path.join(WEB, rel), encoding="utf-8") as fh:
        return fh.read()


def test_gody_realistic_everywhere_not_3d():
    gody = next(c for c in CATALOG if c["id"] == "gody")
    assert gody["look"] == "realistic"
    assert gody["portrait"].endswith("gody-realistic-portrait.webp")
    assert all(c.get("look") != "realistic" for c in CATALOG if c["id"] != "gody")
    # No Gody surface renders the Three.js figure any more.
    assert "three" not in _read("components/Assistant3D.tsx")
    assert "GodyRealistic" in _read("components/AssistantSection.tsx")
    assert "GodyRealistic" in _read("app/(user)/home/page.tsx")
    assert "Assistant3D" not in _read("app/(user)/home/page.tsx")
    assert "gody-realistic-portrait" in _read("components/WizardAvatar.tsx")
    assert "WizardAvatar" in _read("components/TalkToTalk.tsx")
    companions = _read("components/Companions3DClient.tsx")
    assert "GodyRealistic" in companions and "Companion3D" in companions
    for img in ("gody-realistic-hero.webp", "gody-realistic-portrait.webp",
                "gody-realistic-talking.webp"):
        assert os.path.getsize(os.path.join(WEB, "public", "brand", img)) > 10_000


def test_no_simulated_studio_jobs():
    assert "410" in _read("app/api/studios/jobs/route.ts")
    api = _read("lib/api.ts")
    assert "localJobResult" not in api and "demo mix" not in api
    assert "demo checkout" not in _read("components/TierGate.tsx")


def test_exact_credits_and_pricing_eval():
    assert credits.MONTHLY_CREDITS == {
        "free": 0, "starter": 500, "creator": 1500,
        "pro": 4000, "studio": 10000, "universe": 15000,
        "multiverse": 30000, "trial": 15000}
    ev = eval_suite.run_eval_suite()
    names = {c["name"]: c["ok"] for c in ev["checks"]}
    assert names["monthly_credits_exact"] and names["gody_realistic_not_3d"]
    assert ev["ok"], [c for c in ev["checks"] if not c["ok"]]


def test_nova_seed_ideas_include_upgrade_cycle():
    titles = [i["title"] for i in idea_agent._SEED_IDEAS]
    assert any("Realistic Gody Expression Pack" in t for t in titles)
    assert any("Creator Streaks" in t for t in titles)
    assert len(titles) >= 8


def test_approval_seed_queue_enqueues_once():
    db = SessionLocal()
    try:
        first = approvals.ensure_seed_approvals(db)
        second = approvals.ensure_seed_approvals(db)
        assert len(first) == len(approvals.APPROVAL_SEED_QUEUE)
        assert second == []
        rows = (db.query(m.ApprovalItem)
                .filter(m.ApprovalItem.requested_by == "workforce-upgrade-cycle")
                .all())
        assert len(rows) == len(approvals.APPROVAL_SEED_QUEUE)
        assert all(r.status == "pending" and r.kind == "idea" for r in rows)
    finally:
        db.close()
