"""Expanded Master Blueprint endpoints: ledger (public info),
GOD AI plan/QC/continuity, skills, business quote. Brain detail
owner-only via /v1/brain; this surface is product information."""
from __future__ import annotations
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
import db_models as m
from core import blueprint as bp
from core.deps import get_db
from core.security import get_current_user
from sqlalchemy.orm import Session
router=APIRouter(prefix="/blueprint",tags=["blueprint"])
class PlanIn(BaseModel): request:str
class QCIn(BaseModel): deliverable:dict
class ContinuityIn(BaseModel): facts:list[dict]=[]; proposed:dict={}
class QuoteIn(BaseModel):
    category:str; service:str; deliverables:int=1; revisions:int=1; complexity:str="standard"
def _wrap(fn,*a,**k):
    try: return fn(*a,**k)
    except ValueError as e: raise HTTPException(422,str(e))
@router.get("")
def all_blueprint(): return bp.blueprint_all()
@router.get("/ledger")
def ledger(): return {"ledger":bp.ledger(),"canonical_overrides":bp.CANONICAL}
@router.get("/cores")
def cores(): return {"count":len(bp.CORES),"cores":bp.CORES}
@router.get("/skills")
def skills(): return {"count":len(bp.skills_library()),"skills":bp.skills_library(),"lifecycle":bp.SKILL_LIFECYCLE}
@router.get("/nexus")
def nexus(): return bp.nexus_status()
@router.get("/models")
def models(): return bp.model_ecosystem()
@router.post("/god-plan")
def god_plan(body:PlanIn,user:m.User=Depends(get_current_user),db:Session=Depends(get_db)):
    return _wrap(bp.god_plan,body.request)
@router.post("/quality-check")
def qc(body:QCIn,user:m.User=Depends(get_current_user),db:Session=Depends(get_db)):
    return bp.quality_check(body.deliverable)
@router.post("/continuity")
def continuity(body:ContinuityIn,user:m.User=Depends(get_current_user),db:Session=Depends(get_db)):
    return bp.continuity_check(body.facts,body.proposed)
@router.post("/business-quote")
def quote(body:QuoteIn,user:m.User=Depends(get_current_user),db:Session=Depends(get_db)):
    return _wrap(bp.business_quote,body.category,body.service,body.deliverables,body.revisions,body.complexity)
