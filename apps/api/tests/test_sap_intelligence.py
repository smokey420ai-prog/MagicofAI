import sys,os
sys.path.insert(0,os.path.join(os.path.dirname(__file__),"..")); sys.path.insert(0,os.path.join(os.path.dirname(__file__),"..","..","..","packages","db"))
from core import sap_intelligence as sap
def test_sap_honest_enterprise():
    s=sap.status(); ids={c["id"] for c in s["catalog"]}
    assert {"sap_joule","sap_btp_ai_core","sap_business_ai","sap_accelerator_hub"}<=ids
    assert "enterprise paid" in s["honest"] and "nothing was signed up" in s["honest"]
    assert all(c["slots"] for c in s["catalog"])
def test_sap_templates_approval_bounds():
    assert sap.template("sap_invoice_intake")["approval_required"] is True
    assert sap.template("sap_order_status")["approval_required"] is False
    assert sap.template("nope")["ok"] is False
