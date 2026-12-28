import os,sys,pytest
sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","..","..","packages","db"))
from core import blueprint_cycles as bc

def test_cycle_a_task_states_never_fake_running():
    assert bc.task_transition("planned","queued")["to"]=="queued"
    with pytest.raises(ValueError): bc.task_transition("queued","running")
    assert bc.task_transition("queued","running",execution_started=True)["to"]=="running"
    with pytest.raises(ValueError): bc.task_transition("completed","queued")

def test_cycle_a_skill_gate_and_model_selection():
    with pytest.raises(ValueError):
        bc.skill_gate({"name":"X","status":"tested"},"reviewed")
    assert bc.skill_gate({"name":"X","status":"tested","reviewer":"owner"},"reviewed")["evidence_ok"]
    r=bc.select_model([
      {"provider":"Groq","model_id":"g","modalities":["text"],"context":99999,"quality":1},
      {"provider":"PaidCo","model_id":"p","price_per_1k":1,"modalities":["text"],"context":99999},
      {"provider":"Gemini","model_id":"gem","modalities":["text"],"context":100000,"quality":.9,"latency_ms":500},
      {"provider":"TrainCo","model_id":"t","modalities":["text"],"context":100000,"trains_on_data":True},
    ],{"modality":"text","min_context":1000,"privacy":"private"})
    assert r["selected"]["model_id"]=="gem" and len(r["rejected"])==3
    assert bc.core_health()["core_count"]==96  # v45

def test_cycle_b_creative():
    m=bc.creative_manifest({"brief":{},"characters":[1],"assets":[{"id":1,"owner":"u","type":"image","source":"gen"}]})
    assert m["ready_for_production"] and m["completeness_pct"]>0
    assert not bc.character_package({"portrait":1})["is_3d_ready"]
    rt=bc.episode_runtime([{"title":"S1","dialogue":" ".join(["word"]*1300),"action_seconds":60}])
    assert rt["estimated_minutes"]>10 and rt["verdict"] in ("on target","too short","too long")
    assert bc.storyboard([{"title":"A"}])["count"]==1
    assert bc.game_design_check({"genre":"rpg"})["missing"]
    sp=bc.social_package({"text":"Hi #magic","owner":"j"})
    assert sp["status"]=="draft" and sp["ai_label_required"]

def test_cycle_c_business_owner():
    with pytest.raises(ValueError):
        bc.order_transition("paid_verified","in_production",payment_verified=False)
    o=bc.order_transition("paid_verified","in_production",payment_verified=True)
    assert o["all_sales_final"]
    om=bc.owner_metrics({"gross_sales_usd":100,"stripe_fees_usd":5,"tax_collected_usd":8,"expenses_usd":2})
    assert om["money"]["net_operating_usd"]==85
    assert bc.incident_step("detected","classified")["next"]=="isolated"
    lp=bc.learning_plan({"subject":"math"},[{"topic":"fractions","correct":False},{"topic":"fractions","correct":False}])
    assert lp["weak_areas"]==["fractions"] and lp["difficulty"]=="easier"
    assert bc.notification_route("payment_verified",{})["in_app"]
    s=bc.cycles_summary();assert len(s["nova_ideas"])==6 and len(s["approvals_queued"])==3
    assert s["canonical"]["pricing"]["studio"]==50
