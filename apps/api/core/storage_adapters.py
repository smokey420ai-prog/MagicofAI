"""Cloud-storage adapters — Dec 20, 2026. Fully wired adapters for
every connector with an official API (pCloud, Google Drive, OneDrive,
Dropbox, Box, Cloudflare R2, Backblaze B2, Supabase). Each activates
only when James installs its keys/OAuth tokens in Vercel env (never
chat); until then it reports honest not_configured — never faked.
TeraBox/Icedrive: manual export/import (no official public API).
MEGA/Filen/Internxt: worker/SDK paths, honest worker_required.
No cookies/passwords scraped, no ToS bypass, nothing bought."""
from __future__ import annotations
import base64, hashlib, hmac, datetime
import httpx
from core.config import env_or_setting as env
from core import storage_manager as sm

MAX_BYTES = 5_000_000  # serverless-safe cap per call; larger = archive bundle/manual
TIMEOUT = 30

ADAPTERS = {
 "pcloud":      {"mode":"official_api","required":["PCLOUD_ACCESS_TOKEN"]},
 "google_drive":{"mode":"official_api","required":["GOOGLE_DRIVE_CLIENT_ID","GOOGLE_DRIVE_CLIENT_SECRET","GOOGLE_DRIVE_REFRESH_TOKEN"]},
 "onedrive":    {"mode":"official_api","required":["ONEDRIVE_CLIENT_ID","ONEDRIVE_CLIENT_SECRET","ONEDRIVE_REFRESH_TOKEN"]},
 "dropbox":     {"mode":"official_api","required":["DROPBOX_CLIENT_ID","DROPBOX_CLIENT_SECRET","DROPBOX_REFRESH_TOKEN"]},
 "box":         {"mode":"official_api","required":["BOX_CLIENT_ID","BOX_CLIENT_SECRET","BOX_REFRESH_TOKEN"]},
 "r2":          {"mode":"official_api","required":["R2_ACCOUNT_ID","R2_ACCESS_KEY_ID","R2_SECRET_ACCESS_KEY","R2_BUCKET"]},
 "b2":          {"mode":"official_api","required":["B2_KEY_ID","B2_APPLICATION_KEY","B2_BUCKET"]},
 "supabase":    {"mode":"official_api","required":["SUPABASE_URL","SUPABASE_SERVICE_KEY"]},
 "terabox":     {"mode":"manual_export_import","required":[]},
 "icedrive":    {"mode":"manual_export_import","required":[]},
 "mega":        {"mode":"worker_required","required":["MEGA_SESSION_TOKEN"]},
 "filen":       {"mode":"worker_required","required":["FILEN_API_KEY"]},
 "internxt":    {"mode":"worker_required","required":["INTERNXT_API_TOKEN"]},
}
# Archive fallback order: real object tiers first, then OAuth drives.
ARCHIVE_CHAIN = ["r2","b2","supabase","google_drive","onedrive","box","pcloud","dropbox"]

def _missing(pid): return [k for k in ADAPTERS[pid]["required"] if not env(k)]
def status():
    cat = {c["id"]: c for c in sm.CONNECTORS}
    out = []
    for pid, a in ADAPTERS.items():
        miss = _missing(pid)
        state = ("manual_only" if a["mode"]=="manual_export_import"
                 else "worker_required" if a["mode"]=="worker_required"
                 else "configured" if not miss else "not_configured")
        out.append({"id":pid,"name":cat.get(pid,{}).get("name",pid),
          "mode":a["mode"],"state":state,"missing_slots":miss,
          "free_gb":cat.get(pid,{}).get("free_gb"),
          "operations":(["export_bundle","import_bundle"] if state=="manual_only"
                        else ["status"] if state=="worker_required"
                        else ["health","list","upload","download","delete"])})
    return {"adapters":out,"archive_chain":ARCHIVE_CHAIN,
      "configured":[a["id"] for a in out if a["state"]=="configured"],
      "honest":"Adapters are fully wired to official APIs and activate when James installs keys/OAuth tokens in Vercel env. not_configured/manual/worker states are real — nothing faked, no TeraBox cookies, nothing bought."}

def _guard(pid):
    if pid not in ADAPTERS: raise ValueError(f"unknown storage adapter {pid}")
    a = ADAPTERS[pid]
    if a["mode"] == "manual_export_import":
        return {"ok":False,"state":"manual_only","detail":"No official public API; use export bundle + upload yourself in the app, download + import to restore."}
    if a["mode"] == "worker_required":
        return {"ok":False,"state":"worker_required","detail":"Official SDK/CLI needs a persistent worker, not serverless; slot-ready, not live."}
    miss = _missing(pid)
    if miss: return {"ok":False,"state":"not_configured","missing_slots":miss,
                     "detail":"Install these in Vercel env (never chat) to activate."}
    return None

def _client(): return httpx.Client(timeout=TIMEOUT, follow_redirects=True)
def _err(r): return {"ok":False,"state":"provider_error","status":r.status_code,"detail":r.text[:300]}

def _oauth_refresh(url, cid, secret, refresh, extra=None):
    data = {"client_id":env(cid),"client_secret":env(secret),
            "refresh_token":env(refresh),"grant_type":"refresh_token",**(extra or {})}
    with _client() as c: r = c.post(url, data=data)
    if r.status_code != 200: raise RuntimeError(f"oauth refresh {r.status_code}: {r.text[:200]}")
    return r.json()["access_token"]

def _token(pid):
    if pid=="google_drive": return _oauth_refresh("https://oauth2.googleapis.com/token","GOOGLE_DRIVE_CLIENT_ID","GOOGLE_DRIVE_CLIENT_SECRET","GOOGLE_DRIVE_REFRESH_TOKEN")
    if pid=="onedrive": return _oauth_refresh("https://login.microsoftonline.com/common/oauth2/v2.0/token","ONEDRIVE_CLIENT_ID","ONEDRIVE_CLIENT_SECRET","ONEDRIVE_REFRESH_TOKEN",{"scope":"Files.ReadWrite offline_access"})
    if pid=="dropbox": return _oauth_refresh("https://api.dropboxapi.com/oauth2/token","DROPBOX_CLIENT_ID","DROPBOX_CLIENT_SECRET","DROPBOX_REFRESH_TOKEN")
    if pid=="box": return _oauth_refresh("https://api.box.com/oauth2/token","BOX_CLIENT_ID","BOX_CLIENT_SECRET","BOX_REFRESH_TOKEN")
    raise ValueError(pid)

def _r2_signed(method, key="", query="", payload=b""):
    acct, ak, sk, bucket = env("R2_ACCOUNT_ID"), env("R2_ACCESS_KEY_ID"), env("R2_SECRET_ACCESS_KEY"), env("R2_BUCKET")
    host = f"{acct}.r2.cloudflarestorage.com"; path = f"/{bucket}/{key}" if key else f"/{bucket}"
    now = datetime.datetime.now(datetime.timezone.utc)
    amz, day = now.strftime("%Y%m%dT%H%M%SZ"), now.strftime("%Y%m%d")
    payload_hash = hashlib.sha256(payload).hexdigest()
    canon = "\n".join([method, path, query, f"host:{host}\nx-amz-content-sha256:{payload_hash}\nx-amz-date:{amz}\n",
                       "host;x-amz-content-sha256;x-amz-date", payload_hash])
    scope = f"{day}/auto/s3/aws4_request"
    sts = f"AWS4-HMAC-SHA256\n{amz}\n{scope}\n{hashlib.sha256(canon.encode()).hexdigest()}"
    k = hmac.new(("AWS4"+sk).encode(), day.encode(), hashlib.sha256).digest()
    for part in ("auto","s3","aws4_request"): k = hmac.new(k, part.encode(), hashlib.sha256).digest()
    sig = hmac.new(k, sts.encode(), hashlib.sha256).hexdigest()
    headers = {"Authorization":f"AWS4-HMAC-SHA256 Credential={ak}/{scope}, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature={sig}",
               "x-amz-date":amz,"x-amz-content-sha256":payload_hash}
    return f"https://{host}{path}" + (f"?{query}" if query else ""), headers

def _b2_auth():
    with _client() as c:
        r = c.get("https://api.backblazeb2.com/b2api/v3/b2_authorize_account",
                  auth=(env("B2_KEY_ID"), env("B2_APPLICATION_KEY")))
    if r.status_code != 200: raise RuntimeError(f"b2 auth {r.status_code}")
    j = r.json(); api = j["apiInfo"]["storageApi"]
    return api["apiUrl"], api["downloadUrl"], j["authorizationToken"], api.get("accountId","")

def _b2_bucket_id(api, tok, acct):
    with _client() as c:
        r = c.post(f"{api}/b2api/v3/b2_list_buckets", headers={"Authorization":tok},
                   json={"accountId":acct,"bucketName":env("B2_BUCKET")})
    buckets = r.json().get("buckets",[]) if r.status_code==200 else []
    if not buckets: raise RuntimeError("b2 bucket not found")
    return buckets[0]["bucketId"]

def list_items(pid, path=""):
    g = _guard(pid)
    if g: return g
    try:
        with _client() as c:
            if pid=="pcloud":
                r=c.get("https://api.pcloud.com/listfolder",params={"folderid":0,"access_token":env("PCLOUD_ACCESS_TOKEN")})
                if r.status_code!=200 or r.json().get("result")!=0: return _err(r)
                items=[{"name":x.get("name"),"id":str(x.get("fileid") or x.get("folderid")),"bytes":x.get("size")} for x in r.json()["metadata"].get("contents",[])]
            elif pid=="google_drive":
                r=c.get("https://www.googleapis.com/drive/v3/files",headers={"Authorization":f"Bearer {_token(pid)}"},
                        params={"pageSize":50,"fields":"files(id,name,size,mimeType)"})
                if r.status_code!=200: return _err(r)
                items=[{"name":x["name"],"id":x["id"],"bytes":x.get("size")} for x in r.json().get("files",[])]
            elif pid=="onedrive":
                r=c.get("https://graph.microsoft.com/v1.0/me/drive/root/children",headers={"Authorization":f"Bearer {_token(pid)}"})
                if r.status_code!=200: return _err(r)
                items=[{"name":x["name"],"id":x["id"],"bytes":x.get("size")} for x in r.json().get("value",[])]
            elif pid=="dropbox":
                r=c.post("https://api.dropboxapi.com/2/files/list_folder",headers={"Authorization":f"Bearer {_token(pid)}"},
                         json={"path":path or "","limit":50})
                if r.status_code!=200: return _err(r)
                items=[{"name":x["name"],"id":x.get("id"),"path":x.get("path_display"),"bytes":x.get("size")} for x in r.json().get("entries",[])]
            elif pid=="box":
                r=c.get("https://api.box.com/2.0/folders/0/items",headers={"Authorization":f"Bearer {_token(pid)}"},params={"limit":50})
                if r.status_code!=200: return _err(r)
                items=[{"name":x["name"],"id":x["id"],"bytes":x.get("size")} for x in r.json().get("entries",[])]
            elif pid=="r2":
                url,h=_r2_signed("GET",query="list-type=2&max-keys=50"); r=c.get(url,headers=h)
                if r.status_code!=200: return _err(r)
                import re; items=[{"name":k,"id":k} for k in re.findall(r"<Key>([^<]+)</Key>",r.text)]
            elif pid=="b2":
                api,dl,tok,acct=_b2_auth(); bid=_b2_bucket_id(api,tok,acct)
                r=c.post(f"{api}/b2api/v3/b2_list_file_names",headers={"Authorization":tok},json={"bucketId":bid,"maxFileCount":50})
                if r.status_code!=200: return _err(r)
                items=[{"name":x["fileName"],"id":x["fileId"],"bytes":x.get("contentLength")} for x in r.json().get("files",[])]
            elif pid=="supabase":
                bucket=env("SUPABASE_BUCKET") or "magic-of-ai"
                r=c.post(f"{env('SUPABASE_URL').rstrip('/')}/storage/v1/object/list/{bucket}",
                         headers={"Authorization":f"Bearer {env('SUPABASE_SERVICE_KEY')}","apikey":env("SUPABASE_SERVICE_KEY")},
                         json={"prefix":path,"limit":50})
                if r.status_code!=200: return _err(r)
                items=[{"name":x["name"],"id":x.get("id")} for x in r.json()]
            else: return {"ok":False,"state":"unsupported"}
        return {"ok":True,"adapter":pid,"items":items[:50]}
    except Exception as e: return {"ok":False,"state":"error","detail":str(e)[:300]}

def health(pid):
    g=_guard(pid)
    if g: return g
    r=list_items(pid); return {"ok":r.get("ok",False),"adapter":pid,"state":"healthy" if r.get("ok") else r.get("state"),"items_seen":len(r.get("items",[]))}

def upload(pid, name, data: bytes):
    g=_guard(pid)
    if g: return g
    if len(data)>MAX_BYTES: return {"ok":False,"state":"too_large","detail":f"cap {MAX_BYTES} bytes per call; use archive bundle/manual for larger"}
    name=name.strip("/").replace("..","") or "magic-of-ai-upload.bin"
    try:
        with _client() as c:
            if pid=="pcloud":
                r=c.post("https://api.pcloud.com/uploadfile",params={"folderid":0,"access_token":env("PCLOUD_ACCESS_TOKEN")},
                         files={"file":(name,data)})
                if r.status_code!=200 or r.json().get("result")!=0: return _err(r)
                meta=r.json()["metadata"][0]; return {"ok":True,"adapter":pid,"id":str(meta.get("fileid")),"name":name,"bytes":len(data)}
            if pid=="google_drive":
                import json as _j
                meta={"name":name}; folder=env("GOOGLE_DRIVE_FOLDER_ID")
                if folder: meta["parents"]=[folder]
                boundary="magicofai-boundary"
                body=(f"--{boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{_j.dumps(meta)}\r\n"
                      f"--{boundary}\r\nContent-Type: application/octet-stream\r\n\r\n").encode()+data+f"\r\n--{boundary}--".encode()
                r=c.post("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart",
                         headers={"Authorization":f"Bearer {_token(pid)}","Content-Type":f"multipart/related; boundary={boundary}"},content=body)
                if r.status_code not in (200,201): return _err(r)
                return {"ok":True,"adapter":pid,"id":r.json()["id"],"name":name,"bytes":len(data)}
            if pid=="onedrive":
                r=c.put(f"https://graph.microsoft.com/v1.0/me/drive/root:/{name}:/content",
                        headers={"Authorization":f"Bearer {_token(pid)}","Content-Type":"application/octet-stream"},content=data)
                if r.status_code not in (200,201): return _err(r)
                return {"ok":True,"adapter":pid,"id":r.json()["id"],"name":name,"bytes":len(data)}
            if pid=="dropbox":
                import json as _j
                r=c.post("https://content.dropboxapi.com/2/files/upload",
                         headers={"Authorization":f"Bearer {_token(pid)}","Content-Type":"application/octet-stream",
                                  "Dropbox-API-Arg":_j.dumps({"path":f"/{name}","mode":"overwrite"})},content=data)
                if r.status_code!=200: return _err(r)
                return {"ok":True,"adapter":pid,"id":r.json().get("id"),"name":name,"bytes":len(data)}
            if pid=="box":
                import json as _j
                r=c.post("https://upload.box.com/api/2.0/files/content",headers={"Authorization":f"Bearer {_token(pid)}"},
                         data={"attributes":_j.dumps({"name":name,"parent":{"id":"0"}})},files={"file":(name,data)})
                if r.status_code not in (200,201): return _err(r)
                return {"ok":True,"adapter":pid,"id":r.json()["entries"][0]["id"],"name":name,"bytes":len(data)}
            if pid=="r2":
                url,h=_r2_signed("PUT",key=name,payload=data)
                r=c.put(url,headers=h,content=data)
                if r.status_code not in (200,201): return _err(r)
                return {"ok":True,"adapter":pid,"id":name,"name":name,"bytes":len(data)}
            if pid=="b2":
                api,dl,tok,acct=_b2_auth(); bid=_b2_bucket_id(api,tok,acct)
                r=c.post(f"{api}/b2api/v3/b2_get_upload_url",headers={"Authorization":tok},json={"bucketId":bid})
                if r.status_code!=200: return _err(r)
                up=r.json()
                r=c.post(up["uploadUrl"],headers={"Authorization":up["authorizationToken"],"X-Bz-File-Name":name,
                         "Content-Type":"application/octet-stream","X-Bz-Content-Sha1":hashlib.sha1(data).hexdigest()},content=data)
                if r.status_code!=200: return _err(r)
                return {"ok":True,"adapter":pid,"id":r.json()["fileId"],"name":name,"bytes":len(data)}
            if pid=="supabase":
                bucket=env("SUPABASE_BUCKET") or "magic-of-ai"
                r=c.post(f"{env('SUPABASE_URL').rstrip('/')}/storage/v1/object/{bucket}/{name}",
                         headers={"Authorization":f"Bearer {env('SUPABASE_SERVICE_KEY')}","apikey":env("SUPABASE_SERVICE_KEY"),
                                  "x-upsert":"true","Content-Type":"application/octet-stream"},content=data)
                if r.status_code not in (200,201): return _err(r)
                return {"ok":True,"adapter":pid,"id":name,"name":name,"bytes":len(data)}
        return {"ok":False,"state":"unsupported"}
    except Exception as e: return {"ok":False,"state":"error","detail":str(e)[:300]}

def download(pid, item_id):
    g=_guard(pid)
    if g: return g
    try:
        with _client() as c:
            if pid=="pcloud":
                r=c.get("https://api.pcloud.com/getfilelink",params={"fileid":item_id,"access_token":env("PCLOUD_ACCESS_TOKEN")})
                if r.status_code!=200 or r.json().get("result")!=0: return _err(r)
                j=r.json(); r=c.get(f"https://{j['hosts'][0]}{j['path']}")
            elif pid=="google_drive":
                r=c.get(f"https://www.googleapis.com/drive/v3/files/{item_id}",params={"alt":"media"},
                        headers={"Authorization":f"Bearer {_token(pid)}"})
            elif pid=="onedrive":
                r=c.get(f"https://graph.microsoft.com/v1.0/me/drive/items/{item_id}/content",
                        headers={"Authorization":f"Bearer {_token(pid)}"})
            elif pid=="dropbox":
                import json as _j
                r=c.post("https://content.dropboxapi.com/2/files/download",
                         headers={"Authorization":f"Bearer {_token(pid)}","Dropbox-API-Arg":_j.dumps({"path":item_id})})
            elif pid=="box":
                r=c.get(f"https://api.box.com/2.0/files/{item_id}/content",headers={"Authorization":f"Bearer {_token(pid)}"})
            elif pid=="r2":
                url,h=_r2_signed("GET",key=item_id); r=c.get(url,headers=h)
            elif pid=="b2":
                api,dl,tok,acct=_b2_auth()
                r=c.get(f"{dl}/file/{env('B2_BUCKET')}/{item_id}",headers={"Authorization":tok})
            elif pid=="supabase":
                bucket=env("SUPABASE_BUCKET") or "magic-of-ai"
                r=c.get(f"{env('SUPABASE_URL').rstrip('/')}/storage/v1/object/{bucket}/{item_id}",
                        headers={"Authorization":f"Bearer {env('SUPABASE_SERVICE_KEY')}","apikey":env("SUPABASE_SERVICE_KEY")})
            else: return {"ok":False,"state":"unsupported"}
            if r.status_code!=200: return _err(r)
            if len(r.content)>MAX_BYTES: return {"ok":False,"state":"too_large","bytes":len(r.content)}
            return {"ok":True,"adapter":pid,"id":item_id,"bytes":len(r.content),
                    "content_b64":base64.b64encode(r.content).decode()}
    except Exception as e: return {"ok":False,"state":"error","detail":str(e)[:300]}

def delete(pid, item_id, confirm=False):
    if not confirm: return {"ok":False,"state":"confirmation_required","detail":"Owner must confirm delete explicitly."}
    g=_guard(pid)
    if g: return g
    try:
        with _client() as c:
            if pid=="pcloud":
                r=c.get("https://api.pcloud.com/deletefile",params={"fileid":item_id,"access_token":env("PCLOUD_ACCESS_TOKEN")})
                ok=r.status_code==200 and r.json().get("result")==0
            elif pid=="google_drive":
                r=c.delete(f"https://www.googleapis.com/drive/v3/files/{item_id}",headers={"Authorization":f"Bearer {_token(pid)}"}); ok=r.status_code in (200,204)
            elif pid=="onedrive":
                r=c.delete(f"https://graph.microsoft.com/v1.0/me/drive/items/{item_id}",headers={"Authorization":f"Bearer {_token(pid)}"}); ok=r.status_code in (200,204)
            elif pid=="dropbox":
                r=c.post("https://api.dropboxapi.com/2/files/delete_v2",headers={"Authorization":f"Bearer {_token(pid)}"},json={"path":item_id}); ok=r.status_code==200
            elif pid=="box":
                r=c.delete(f"https://api.box.com/2.0/files/{item_id}",headers={"Authorization":f"Bearer {_token(pid)}"}); ok=r.status_code in (200,204)
            elif pid=="r2":
                url,h=_r2_signed("DELETE",key=item_id); r=c.delete(url,headers=h); ok=r.status_code in (200,204)
            elif pid=="b2":
                api,dl,tok,acct=_b2_auth(); bid=_b2_bucket_id(api,tok,acct)
                lr=c.post(f"{api}/b2api/v3/b2_list_file_names",headers={"Authorization":tok},json={"bucketId":bid,"prefix":item_id,"maxFileCount":1})
                files=lr.json().get("files",[]) if lr.status_code==200 else []
                if not files: return {"ok":False,"state":"not_found"}
                r=c.post(f"{api}/b2api/v3/b2_delete_file_version",headers={"Authorization":tok},
                         json={"fileName":files[0]["fileName"],"fileId":files[0]["fileId"]}); ok=r.status_code==200
            elif pid=="supabase":
                bucket=env("SUPABASE_BUCKET") or "magic-of-ai"
                r=c.delete(f"{env('SUPABASE_URL').rstrip('/')}/storage/v1/object/{bucket}/{item_id}",
                           headers={"Authorization":f"Bearer {env('SUPABASE_SERVICE_KEY')}","apikey":env("SUPABASE_SERVICE_KEY")}); ok=r.status_code in (200,204)
            else: return {"ok":False,"state":"unsupported"}
            return {"ok":ok,"adapter":pid,"id":item_id} if ok else _err(r)
    except Exception as e: return {"ok":False,"state":"error","detail":str(e)[:300]}

def archive_execute(items):
    """Route archive items through configured adapters (chain order),
    records stay in Neon, cold bundles get a TeraBox manual manifest."""
    plan = sm.archive_plan(items); results = []
    configured = [p for p in ARCHIVE_CHAIN if not _missing(p)]
    for it, p in zip(items or [], plan["items"]):
        entry = {"id":it.get("id"),"planned_tier":p["tier"],"manual_cold_archive":p["manual_cold_archive"]}
        if p["tier"] == "neon":
            entry.update({"ok":True,"state":"stays_in_neon"}); results.append(entry); continue
        data = base64.b64decode(it["content_b64"]) if it.get("content_b64") else None
        if data is None:
            entry.update({"ok":False,"state":"plan_only","detail":"No content_b64 supplied; routing planned, nothing uploaded."})
            results.append(entry); continue
        done = None
        for pid in configured:
            r = upload(pid, str(it.get("name") or it.get("id") or "archive.bin"), data)
            if r.get("ok"): done = r; break
            entry.setdefault("attempts",[]).append({"adapter":pid,"state":r.get("state")})
        if done: entry.update({"ok":True,"state":"archived","adapter":done["adapter"],"remote_id":done.get("id")})
        else: entry.update({"ok":False,"state":"no_configured_adapter" if not configured else "all_adapters_failed",
                            "detail":"Enable R2/B2 free tier or an OAuth drive (keys in Vercel) to archive for real; TeraBox manual bundle remains available."})
        results.append(entry)
    return {"results":results,"configured_chain":configured,
            "terabox_manifest":[r["id"] for r in results if r.get("manual_cold_archive")],
            "honest":"Uploads only happen to configured official-API adapters; otherwise plan/manual states, never faked."}
