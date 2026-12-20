import sys,os,base64
sys.path.insert(0,os.path.join(os.path.dirname(__file__),"..")); sys.path.insert(0,os.path.join(os.path.dirname(__file__),"..","..","..","packages","db"))
from core import storage_adapters as sa

def test_all_connectors_have_adapter(monkeypatch):
    for k in list(os.environ):
        if any(k.startswith(p) for p in ("R2_","B2_","SUPABASE_","PCLOUD_","GOOGLE_DRIVE_","ONEDRIVE_","DROPBOX_","BOX_")):
            monkeypatch.delenv(k,raising=False)
    # settings .env may hold values; force missing via env patch on module env fn
    monkeypatch.setattr(sa,"env",lambda k:"")
    s=sa.status(); by={a["id"]:a for a in s["adapters"]}
    assert set(by)=={"terabox","mega","pcloud","icedrive","filen","internxt","google_drive","onedrive","dropbox","box","r2","b2","supabase"}
    assert by["terabox"]["state"]=="manual_only" and by["mega"]["state"]=="worker_required"
    assert by["r2"]["state"]=="not_configured" and "R2_BUCKET" in by["r2"]["missing_slots"]
    assert s["configured"]==[]

def test_guards_never_fake(monkeypatch):
    monkeypatch.setattr(sa,"env",lambda k:"")
    assert sa.upload("terabox","x.bin",b"hi")["state"]=="manual_only"
    assert sa.upload("r2","x.bin",b"hi")["state"]=="not_configured"
    assert sa.delete("r2","x")["state"]=="confirmation_required"
    r=sa.archive_execute([{"id":1,"kind":"record","bytes":10},
                          {"id":2,"kind":"media","name":"a.bin","content_b64":base64.b64encode(b"hi").decode()}])
    assert r["results"][0]["state"]=="stays_in_neon"
    assert r["results"][1]["state"]=="no_configured_adapter" and not r["results"][1]["ok"]

def test_configured_upload_routes(monkeypatch):
    vals={"R2_ACCOUNT_ID":"a","R2_ACCESS_KEY_ID":"k","R2_SECRET_ACCESS_KEY":"s","R2_BUCKET":"b"}
    monkeypatch.setattr(sa,"env",lambda k:vals.get(k,""))
    monkeypatch.setattr(sa,"upload",lambda pid,name,data:{"ok":True,"adapter":pid,"id":name})
    r=sa.archive_execute([{"id":3,"kind":"media","name":"m.bin","content_b64":base64.b64encode(b"hi").decode()}])
    assert r["results"][0]["state"]=="archived" and r["results"][0]["adapter"]=="r2"
