import sys,os
sys.path.insert(0,os.path.join(os.path.dirname(__file__),"..")); sys.path.insert(0,os.path.join(os.path.dirname(__file__),"..","..","..","packages","db"))
from core import storage_manager as sm
def test_honest_capacity():
    c=sm.capacity(); assert c["free_total_gb"]<100 and c["gap_gb"]>900 and "No free 1TB" in c["honest"]
def test_archive_and_compress():
    assert sm.archive_plan([{"id":1,"kind":"media","bytes":1000}])["items"][0]["tier"]=="r2"
    assert sm.compress_payload({"a":"x"*1000})["saved_percent"]>50

def test_cloud_connectors_honest():
    c=sm.connectors(); by={x["id"]:x for x in c["connectors"]}
    assert by["terabox"]["free_gb"]==1024
    assert by["terabox"]["api_status"]=="manual_only_no_public_api"
    assert by["terabox"]["env_slots"]==[] and not by["terabox"]["counts_toward_app_capacity"]
    assert by["mega"]["free_gb"]==20 and by["pcloud"]["api_status"]=="official_oauth_api"
    assert by["google_drive"]["free_gb"]==15 and by["dropbox"]["free_gb"]==2
    assert "only TeraBox" in c["honest"]
    plan=sm.archive_plan([{"id":9,"kind":"cold_archive","bytes":600_000_000}])["items"][0]
    assert plan["manual_cold_archive"]=="terabox" and plan["tier"]=="b2"

def test_local_ai_catalog_never_routed():
    from core import local_ai_servers as las
    c=las.catalog(); ids={s["id"] for s in c["servers"]}
    assert ids=={"ollama","lm_studio","vllm","llama_cpp","gpt4all","jan","localai","text_generation_webui","local_ai_mobile"}
    assert c["routed"] is False
    assert all(s["status"]=="catalog_only_never_routed" and s["cloud_equivalent"] for s in c["servers"])
