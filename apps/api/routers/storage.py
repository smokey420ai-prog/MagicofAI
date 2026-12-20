"""Storage manager: owner usage/tiers/archive plan. No spending."""
from __future__ import annotations
from fastapi import APIRouter, Depends
from pydantic import BaseModel
import db_models as m
from core import storage_manager as sm
from core import storage_adapters as sa
import base64
from core.security import get_current_user, require_owner
router=APIRouter(prefix="/storage",tags=["storage"])
class PlanIn(BaseModel): items:list[dict]=[]
@router.get("/capacity")
def capacity(user:m.User=Depends(get_current_user)): return sm.capacity()
@router.get("/connectors")
def connectors(user:m.User=Depends(get_current_user)): return sm.connectors()
@router.post("/owner/archive-plan")
def plan(body:PlanIn,owner:m.User=Depends(require_owner)): return sm.archive_plan(body.items)
@router.post("/owner/compress-check")
def compress(body:dict,owner:m.User=Depends(require_owner)): return sm.compress_payload(body)

class UploadIn(BaseModel): name:str; content_b64:str
class ItemIn(BaseModel): item_id:str; confirm:bool=False
@router.get("/adapters")
def adapters(user:m.User=Depends(get_current_user)): return sa.status()
@router.post("/owner/adapters/{pid}/health")
def adapter_health(pid:str,owner:m.User=Depends(require_owner)): return sa.health(pid)
@router.post("/owner/adapters/{pid}/list")
def adapter_list(pid:str,owner:m.User=Depends(require_owner)): return sa.list_items(pid)
@router.post("/owner/adapters/{pid}/upload")
def adapter_upload(pid:str,body:UploadIn,owner:m.User=Depends(require_owner)):
    return sa.upload(pid,body.name,base64.b64decode(body.content_b64))
@router.post("/owner/adapters/{pid}/download")
def adapter_download(pid:str,body:ItemIn,owner:m.User=Depends(require_owner)): return sa.download(pid,body.item_id)
@router.post("/owner/adapters/{pid}/delete")
def adapter_delete(pid:str,body:ItemIn,owner:m.User=Depends(require_owner)): return sa.delete(pid,body.item_id,body.confirm)
@router.post("/owner/archive-execute")
def archive_execute(body:PlanIn,owner:m.User=Depends(require_owner)): return sa.archive_execute(body.items)
