import os,sys
sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","..","..","packages","db"))
from core import blueprint as bp
from core.brain_cores import MODULES

def test_96_cores():  # v45 Dec 28, 2026: cores 73-96 bounded
    assert len(bp.CORES)==96
    assert [c["number"] for c in bp.CORES]==list(range(1,97))
    assert all(c["status"]=="tested" and "BOUNDED" in c["responsibility"] for c in bp.CORES[72:])
    assert bp.blueprint_all()["motherboards"]["count"]==4
    assert "universal_creation" in MODULES and "gpu_cloud_catalog" in MODULES
    assert bp.CORES[55]["status"]=="planned"  # GPU catalog-only, cloud-only

def test_canonical_overrides():
    c=bp.CANONICAL
    assert c["pricing"]=={"starter":5,"creator":10,"pro":20,"studio":50,"universe":70,"trial_days":7,"owner_free_forever":True,"studio_everything":True,"universe_everything":True}
    assert "PayPal not offered" in c["payments"] and "no refunds" in c["payments"]
    assert "Groq" in c["excluded_providers"]

def test_god_plan_tv_show():
    p=bp.god_plan("Make me an animated television show about an alien civilization")
    assert p["department"]=="creative_tv_movie" and len(p["tasks"])>=15
    assert all(t["status"] in bp.TASK_STATES for t in p["tasks"])
    assert not any(t["status"]=="running" for t in p["tasks"])  # never fake-running

def test_qc_and_continuity():
    assert bp.quality_check({"satisfies_request":1,"sections_complete":1,"format_ok":1,"saved":1,"openable":1})["passed"]
    assert bp.quality_check({"saved":0})["status"]=="needs_revision"
    r=bp.continuity_check([{"key":"eye_color","value":"green"}],{"eye_color":"blue"})
    assert not r["consistent"] and r["conflicts"][0]["key"]=="eye_color"

def test_skills_and_quote_and_ledger():
    assert len(bp.skills_library())>=90
    q=bp.business_quote("technology","Website design/development",2,2,"complex")
    assert q["quote_usd"]>99 and "Stripe" in q["payment"]
    statuses={r["status"] for r in bp.ledger()}
    assert statuses<={"planned","built","tested","operational"}
    assert any(r["system"]=="CloudMine" and r["status"]=="planned" for r in bp.ledger())
