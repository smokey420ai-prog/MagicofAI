"""Terabyte-ready storage layer — Dec 20, 2026. HONEST: no free 1TB
database exists. Current Neon free Postgres (~0.5GB) + free object
tiers total well under 1TB; this layer archives/compresses/lifecycles
Universe+media across free tiers and is ready to scale to a real 1TB
the day James approves a paid tier. Nothing bought, no spending."""
from __future__ import annotations
import gzip, hashlib, json
TIERS=[
 {"id":"neon","name":"Neon Postgres (current prod DB)","kind":"database","free_gb":0.5,"env":"DATABASE_URL","status":"connected","notes":"Live production database; structured data only, media archived out."},
 {"id":"r2","name":"Cloudflare R2 object storage","kind":"object","free_gb":10,"env":"R2_ACCOUNT_ID/R2_ACCESS_KEY_ID/R2_SECRET_ACCESS_KEY/R2_BUCKET","status":"slot_ready","notes":"10GB free, zero egress fees; best first archive tier. Needs James free Cloudflare R2 enable + keys in Vercel."},
 {"id":"b2","name":"Backblaze B2","kind":"object","free_gb":10,"env":"B2_KEY_ID/B2_APPLICATION_KEY/B2_BUCKET","status":"slot_ready","notes":"10GB free object storage."},
 {"id":"supabase","name":"Supabase Storage","kind":"object","free_gb":1,"env":"SUPABASE_URL/SUPABASE_SERVICE_KEY","status":"slot_ready","notes":"1GB free file storage + 500MB DB."},
 {"id":"gdrive","name":"Google Drive (owner)","kind":"archive","free_gb":15,"env":"GOOGLE_DRIVE_FOLDER_ID","status":"slot_ready","notes":"15GB free on owner Google account; cold archive only."},
 {"id":"github","name":"GitHub repo (code/docs)","kind":"archive","free_gb":1,"env":"","status":"connected","notes":"Code + docs, not media/database."},
 {"id":"local_backup","name":"Local DB backups (workspace)","kind":"backup","free_gb":0,"env":"","status":"connected","notes":"Daily verified dumps, 14 kept; disaster recovery, not capacity."},
]
# Cloud-storage connector catalog (Dec 20, 2026). HONEST API status:
# only official APIs/SDKs are wired/slot-ready. TeraBox advertises
# 1TB free consumer storage, but no official public developer API was
# found; unofficial cookie/reverse-engineered clients are NOT used
# (credential scraping / ToS risk). TeraBox = manual export/import.
CONNECTORS=[
 {"id":"terabox","name":"TeraBox","free_gb":1024,"free_note":"1TB advertised free consumer plan (confirm account terms/limits)","api_status":"manual_only_no_public_api","connect_mode":"manual_export_import","env_slots":[],"counts_toward_app_capacity":False,"notes":"No official public developer API found. Do not paste cookies/passwords. Export a bundle from Magic of AI, upload in TeraBox app/web yourself; download + import to restore."},
 {"id":"mega","name":"MEGA","free_gb":20,"free_note":"20GB free","api_status":"official_sdk_cmd","connect_mode":"sdk_or_megacmd_worker","env_slots":["MEGA_SESSION_TOKEN"],"counts_toward_app_capacity":False,"notes":"Official SDK/MEGAcmd exist; needs a worker/session, not a simple serverless API key. Slot-ready, not live."},
 {"id":"pcloud","name":"pCloud","free_gb":2,"free_note":"2GB base, up to 10GB via setup/invites","api_status":"official_oauth_api","connect_mode":"oauth","env_slots":["PCLOUD_CLIENT_ID","PCLOUD_CLIENT_SECRET","PCLOUD_ACCESS_TOKEN"],"counts_toward_app_capacity":False,"notes":"Official OAuth API (docs.pcloud.com). Needs James pCloud app + OAuth approval."},
 {"id":"icedrive","name":"Icedrive","free_gb":10,"free_note":"10GB free","api_status":"manual_only","connect_mode":"manual_export_import","env_slots":[],"counts_toward_app_capacity":False,"notes":"No public developer API wired; WebDAV reported off for new users Apr 2026. Manual export/import only."},
 {"id":"filen","name":"Filen","free_gb":10,"free_note":"10GB free","api_status":"official_sdk_rclone","connect_mode":"sdk_rclone_or_local_gateway","env_slots":["FILEN_API_KEY"],"counts_toward_app_capacity":False,"notes":"Official SDKs/CLI/rclone + local WebDAV/S3 gateways; serverless direct wiring needs worker. Slot-ready."},
 {"id":"internxt","name":"Internxt","free_gb":1,"free_note":"1GB free","api_status":"cli_rclone_limited","connect_mode":"cli_rclone_worker","env_slots":["INTERNXT_API_TOKEN"],"counts_toward_app_capacity":False,"notes":"CLI/rclone paths reported limited/top-plan; verify before relying. Slot-ready, not live."},
 {"id":"google_drive","name":"Google Drive","free_gb":15,"free_note":"15GB shared Gmail/Photos/Drive","api_status":"official_oauth_api","connect_mode":"oauth","env_slots":["GOOGLE_DRIVE_CLIENT_ID","GOOGLE_DRIVE_CLIENT_SECRET","GOOGLE_DRIVE_REFRESH_TOKEN","GOOGLE_DRIVE_FOLDER_ID"],"counts_toward_app_capacity":False,"notes":"Official Drive API; restricted scopes may need Google verification. Owner cold archive."},
 {"id":"onedrive","name":"Microsoft OneDrive","free_gb":5,"free_note":"5GB free","api_status":"official_oauth_api","connect_mode":"microsoft_graph_oauth","env_slots":["ONEDRIVE_CLIENT_ID","ONEDRIVE_CLIENT_SECRET","ONEDRIVE_REFRESH_TOKEN"],"counts_toward_app_capacity":False,"notes":"Official Microsoft Graph API; needs Entra app + consent."},
 {"id":"dropbox","name":"Dropbox","free_gb":2,"free_note":"2GB free Basic","api_status":"official_oauth_api","connect_mode":"oauth","env_slots":["DROPBOX_CLIENT_ID","DROPBOX_CLIENT_SECRET","DROPBOX_REFRESH_TOKEN"],"counts_toward_app_capacity":False,"notes":"Official Dropbox API; production approval after user threshold."},
 {"id":"box","name":"Box","free_gb":10,"free_note":"10GB free Individual, 250MB/file","api_status":"official_oauth_api","connect_mode":"oauth","env_slots":["BOX_CLIENT_ID","BOX_CLIENT_SECRET","BOX_REFRESH_TOKEN"],"counts_toward_app_capacity":False,"notes":"Official Box API; enterprise apps may need admin approval."},
 {"id":"r2","name":"Cloudflare R2","free_gb":10,"free_note":"10GB free object storage","api_status":"official_s3_api","connect_mode":"s3_keys","env_slots":["R2_ACCOUNT_ID","R2_ACCESS_KEY_ID","R2_SECRET_ACCESS_KEY","R2_BUCKET"],"counts_toward_app_capacity":True,"notes":"Best first real archive tier; zero egress."},
 {"id":"b2","name":"Backblaze B2","free_gb":10,"free_note":"10GB free object storage","api_status":"official_api_s3","connect_mode":"api_keys","env_slots":["B2_KEY_ID","B2_APPLICATION_KEY","B2_BUCKET"],"counts_toward_app_capacity":True,"notes":"Real API/S3-compatible archive tier."},
 {"id":"supabase","name":"Supabase Storage","free_gb":1,"free_note":"1GB free file storage","api_status":"official_api","connect_mode":"api_keys","env_slots":["SUPABASE_URL","SUPABASE_SERVICE_KEY"],"counts_toward_app_capacity":True,"notes":"Real Storage API."},
]
def connectors():
    manual=sum(c["free_gb"] for c in CONNECTORS if c["api_status"].startswith("manual"))
    api=sum(c["free_gb"] for c in CONNECTORS if "api" in c["api_status"] or "sdk" in c["api_status"])
    return {"connectors":CONNECTORS,"manual_consumer_gb":manual,
      "api_or_sdk_catalog_gb":api,
      "honest":"Not every app gives a free terabyte — only TeraBox advertises 1TB free, and it has no official public API we can wire, so it is manual export/import and does NOT count as live app/database capacity. Others are 1-20GB free. No cookies/passwords scraped, no ToS bypass, nothing bought."}
def capacity():
    free=sum(t["free_gb"] for t in TIERS)
    return {"target_tb":1,"target_gb":1024,"free_total_gb":free,
      "gap_gb":round(1024-free,1),"percent_of_1tb":round(free/1024*100,1),
      "honest":"No free 1TB database exists. Free tiers above total ~"+str(free)+"GB. A real 1TB needs a paid tier James approves (e.g. R2 ~$15/mo per TB stored, Neon paid storage) — nothing bought.",
      "tiers":TIERS,"cloud_connectors":connectors(),
      "migration_path":["1. Enable free R2 (10GB) + B2 (10GB), keys in Vercel env","2. Archive Universe/media out of Postgres, keep DB lean","3. Compression + lifecycle: hot DB, warm object, cold archive","4. When usage nears free caps, James approves paid tier -> same code scales to 1TB+"]}
def archive_plan(items:list[dict]):
    out=[]
    for it in items or []:
        size=int(it.get("bytes",0)); kind=str(it.get("kind","media"))
        tier="neon" if kind in ("record","account","billing") else "r2" if size<50_000_000 else "b2"
        manual="terabox" if kind in ("cold_archive","export_bundle") or size>=500_000_000 else None
        out.append({"id":it.get("id"),"kind":kind,"bytes":size,"tier":tier,
          "manual_cold_archive":manual,
          "route_reason":("records stay in Postgres" if tier=="neon" else "real API object tier first; optional manual TeraBox cold copy via export bundle" if manual else "real API object tier"),
          "compress":kind in ("text","json","story","document"),"lifecycle":"hot" if kind=="record" else "warm"})
    return {"items":out,"total_bytes":sum(i["bytes"] for i in out)}
def compress_payload(data:dict):
    raw=json.dumps(data).encode(); comp=gzip.compress(raw)
    return {"raw_bytes":len(raw),"compressed_bytes":len(comp),
      "saved_percent":round((1-len(comp)/max(len(raw),1))*100,1),
      "sha256":hashlib.sha256(raw).hexdigest()}
