"""Storage manager: owner usage/tiers/archive plan. No spending."""
from __future__ import annotations
from fastapi import APIRouter, Depends
from pydantic import BaseModel
import db_models as m
from core import storage_manager as sm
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
