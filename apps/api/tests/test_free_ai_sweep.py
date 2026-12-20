import sys,os
sys.path.insert(0,os.path.join(os.path.dirname(__file__),"..")); sys.path.insert(0,os.path.join(os.path.dirname(__file__),"..","..","..","packages","db"))
from core import free_ai_sweep as fas
def test_sweep_breadth_and_honest():
    c=fas.catalog(); assert c["count"]>=55
    cats=c["by_category"]
    assert cats["llm_api"]>=15 and cats["automation"]>=10 and cats["sap_free"]>=4
    assert "trial" in c["honest"] and any("SAP" in x for x in c["excluded_paid"])
    ids={e["id"] for e in c["entries"]}
    assert not ({"groq","sambanova","nvidia"} & ids)
def test_adapter_never_fakes(monkeypatch):
    monkeypatch.setattr(fas,"env",lambda k:"")
    assert fas.chat("deepinfra","m","hi")["state"]=="not_configured"
    assert fas.chat("suno","m","hi")["state"]=="catalog_only"
    assert fas.chat("nope","m","hi")["state"]=="unknown_provider"
