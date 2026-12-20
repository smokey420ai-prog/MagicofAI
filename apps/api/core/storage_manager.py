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
def capacity():
    free=sum(t["free_gb"] for t in TIERS)
    return {"target_tb":1,"target_gb":1024,"free_total_gb":free,
      "gap_gb":round(1024-free,1),"percent_of_1tb":round(free/1024*100,1),
      "honest":"No free 1TB database exists. Free tiers above total ~"+str(free)+"GB. A real 1TB needs a paid tier James approves (e.g. R2 ~$15/mo per TB stored, Neon paid storage) — nothing bought.",
      "tiers":TIERS,
      "migration_path":["1. Enable free R2 (10GB) + B2 (10GB), keys in Vercel env","2. Archive Universe/media out of Postgres, keep DB lean","3. Compression + lifecycle: hot DB, warm object, cold archive","4. When usage nears free caps, James approves paid tier -> same code scales to 1TB+"]}
def archive_plan(items:list[dict]):
    out=[]
    for it in items or []:
        size=int(it.get("bytes",0)); kind=str(it.get("kind","media"))
        tier="neon" if kind in ("record","account","billing") else "r2" if size<50_000_000 else "b2"
        out.append({"id":it.get("id"),"kind":kind,"bytes":size,"tier":tier,
          "compress":kind in ("text","json","story","document"),"lifecycle":"hot" if kind=="record" else "warm"})
    return {"items":out,"total_bytes":sum(i["bytes"] for i in out)}
def compress_payload(data:dict):
    raw=json.dumps(data).encode(); comp=gzip.compress(raw)
    return {"raw_bytes":len(raw),"compressed_bytes":len(comp),
      "saved_percent":round((1-len(comp)/max(len(raw),1))*100,1),
      "sha256":hashlib.sha256(raw).hexdigest()}
