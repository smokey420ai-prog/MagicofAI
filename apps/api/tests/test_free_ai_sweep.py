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
    assert fas.chat("deepinfra","m","hi")["state"]=="paid_no_free"
    assert fas.chat("suno","m","hi")["state"]=="catalog_only"
    assert fas.chat("nope","m","hi")["state"]=="unknown_provider"
def test_provider_universe_dec21_honest():
    from core import provider_universe as pu
    c=fas.catalog(); ids={e["id"] for e in c["entries"]}
    for pid in ["anthropic_claude","openai_chatgpt","perplexity","canva_ai","adobe_firefly",
                "fireflies_ai","otter_ai","windsurf","cursor","fathom","notion_ai","notebooklm",
                "microsoft_copilot","deepseek","grok_xai","gamma_app","synthesia","descript",
                "capcut","krisp","bolt_new","clickup_ai","jasper_ai","qwen4_35b_a3b","genie_4",
                "synthid_detector","mistral_large_4","mimo_v2_6","receipt_maker","dreambeans"]:
        assert pid in ids, pid
    assert pu.counts()["count"]>=70
    q=c["key_queue"]; assert q["prior_queue"]==["Monday.com","HubSpot","Wrike","GoDaddy","Lovable","Krisp"]
    assert "DeepAI" in q["then"] and "Claude (Anthropic)" not in q["then"]
    # never fake integration: paid/catalog/skipped/model all refuse
    for pid,state in [("anthropic_claude","paid_api_slot"),("meta_ai","catalog_only_no_api"),
                      ("deepl","owner_skipped"),("qwen4_35b_a3b","model_catalog"),
                      ("flito","unverified_name")]:
        r=fas.chat(pid,"m","hi"); assert r["ok"] is False and r["state"]==state and r["free_equivalent"]
    assert "NOT integration" in c["honest"]
