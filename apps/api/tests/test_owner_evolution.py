"""Owner evolution + Nova Director (Dec 21, 2026)."""
import os, sys, tempfile
os.environ.setdefault("DATABASE_URL","sqlite:///"+os.path.join(tempfile.mkdtemp(),"owner-evo.db"))
os.environ.setdefault("SEED_DEMO","false"); os.environ.setdefault("ENV","dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED","true")
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","..","..","packages","db"))
from fastapi.testclient import TestClient
import main, db_models as m
from core import nova_director, owner_evolution
from core.deps import SessionLocal, init_db
init_db(); client=TestClient(main.app)


def test_nova_timeline():
    out = nova_director.project_timeline([
        {"title": "A", "status": "done"},
        {"title": "B", "status": "awaiting_approval"},
        {"title": "C", "status": "bogus"}])
    assert out["total"] == 3 and out["progress_pct"] == 33.3
    assert out["awaiting_approval"] == 1 and out["counts"]["queued"] == 1


def test_nova_continuity():
    out = nova_director.continuity_guardian(
        [{"subject": "Gody", "value": "realistic wizard"}],
        "Gody is a robot. Later, Gody is realistic wizard.")
    assert not out["ok"] and out["alerts"][0]["subject"] == "Gody"
    assert nova_director.continuity_guardian(
        [{"subject": "Gody", "value": "realistic wizard"}],
        "Gody is realistic wizard.")["ok"]


def test_nova_runtime():
    out = nova_director.runtime_director(
        [{"title": "S1", "dialogue": " ".join(["word"] * 150),
          "action_seconds": 30}], target_minutes=15)
    assert out["estimated_seconds"] == 90.0 and not out["on_target"]


def test_owner_evolution_dry_run():
    r=client.post("/auth/register",json={"email":"smokey420ai@gmail.com","password":"test-password-123","name":"Test"})
    if r.status_code!=201:
        r=client.post("/auth/login",json={"email":"smokey420ai@gmail.com","password":"test-password-123"})
    assert r.status_code in (200,201), r.text
    db=SessionLocal()
    try:
        owner=db.query(m.User).filter(m.User.email=="smokey420ai@gmail.com").first()
        out = owner_evolution.run_owner_evolution(db, owner, dry_run=True)
    finally:
        db.close()
    assert out["dry_run"] and out["evolution_cycle"] is None
    assert out["connectivity"]["providers"]["total"] > 10
    assert out["connectivity"]["tools"]["total"] >= 80
    titles = [a["title"] for a in out["approvals_sweep"]["approved"]]
    assert any("Nova: GOD AI" in t for t in titles)
    pending = [p["title"] for p in out["approvals_sweep"]["still_pending"]]
    assert any("payouts" in t for t in pending)  # hard bound stays
