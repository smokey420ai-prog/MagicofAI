"""Expanded Master Blueprint endpoints: ledger, GOD AI plan/QC/
continuity, skills, business quote, 3-cycle panels.

OWNER-ONLY (P0 fix Dec 20, 2026): every endpoint here exposes brain /
core / owner-metrics detail, so every route requires ``require_owner``
server-side — no public or regular-user access to blueprint detail.
"""
from __future__ import annotations
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
import db_models as m
from core import blueprint as bp
from core.deps import get_db
from core.security import require_owner
from sqlalchemy.orm import Session
router=APIRouter(prefix="/blueprint",tags=["blueprint"],
                 dependencies=[Depends(require_owner)])
class PlanIn(BaseModel): request:str
class QCIn(BaseModel): deliverable:dict
class ContinuityIn(BaseModel): facts:list[dict]=[]; proposed:dict={}
class QuoteIn(BaseModel):
    category:str; service:str; deliverables:int=1; revisions:int=1; complexity:str="standard"
def _wrap(fn,*a,**k):
    try: return fn(*a,**k)
    except ValueError as e: raise HTTPException(422,str(e))
@router.get("")
def all_blueprint(_owner:m.User=Depends(require_owner)): return bp.blueprint_all()
@router.get("/ledger")
def ledger(_owner:m.User=Depends(require_owner)): return {"ledger":bp.ledger(),"canonical_overrides":bp.CANONICAL}
@router.get("/cores")
def cores(_owner:m.User=Depends(require_owner)): return {"count":len(bp.CORES),"cores":bp.CORES}
@router.get("/skills")
def skills(_owner:m.User=Depends(require_owner)): return {"count":len(bp.skills_library()),"skills":bp.skills_library(),"lifecycle":bp.SKILL_LIFECYCLE}
@router.get("/nexus")
def nexus(_owner:m.User=Depends(require_owner)): return bp.nexus_status()
@router.get("/models")
def models(_owner:m.User=Depends(require_owner)): return bp.model_ecosystem()
@router.post("/god-plan")
def god_plan(body:PlanIn,user:m.User=Depends(require_owner),db:Session=Depends(get_db)):
    return _wrap(bp.god_plan,body.request)
@router.post("/quality-check")
def qc(body:QCIn,user:m.User=Depends(require_owner),db:Session=Depends(get_db)):
    return bp.quality_check(body.deliverable)
@router.post("/continuity")
def continuity(body:ContinuityIn,user:m.User=Depends(require_owner),db:Session=Depends(get_db)):
    return bp.continuity_check(body.facts,body.proposed)
@router.post("/business-quote")
def quote(body:QuoteIn,user:m.User=Depends(require_owner),db:Session=Depends(get_db)):
    return _wrap(bp.business_quote,body.category,body.service,body.deliverables,body.revisions,body.complexity)

# --- 3-cycle blueprint upgrade endpoints (A/B/C), owner-only ---
from core import blueprint_cycles as bc
class DictIn(BaseModel): data:dict={}
@router.get("/cycles")
def cycles(_owner:m.User=Depends(require_owner)): return bc.cycles_summary()
@router.get("/cycles/core-health")
def core_health(_owner:m.User=Depends(require_owner)): return bc.core_health()
def _post(fn):
    def handler(body:DictIn,user:m.User=Depends(require_owner),db:Session=Depends(get_db)):
        return _wrap(fn,**body.data)
    return handler
router.post("/cycles/task-transition")(_post(bc.task_transition))
router.post("/cycles/skill-gate")(_post(bc.skill_gate))
router.post("/cycles/select-model")(_post(bc.select_model))
router.post("/cycles/creative-manifest")(_post(lambda project: bc.creative_manifest(project)))
router.post("/cycles/character-package")(_post(lambda char: bc.character_package(char)))
router.post("/cycles/episode-runtime")(_post(bc.episode_runtime))
router.post("/cycles/storyboard")(_post(lambda scenes: bc.storyboard(scenes)))
router.post("/cycles/game-design")(_post(lambda g: bc.game_design_check(g)))
router.post("/cycles/social-package")(_post(lambda post: bc.social_package(post)))
router.post("/cycles/order-transition")(_post(bc.order_transition))
router.post("/cycles/owner-metrics")(_post(lambda raw: bc.owner_metrics(raw)))
router.post("/cycles/incident-step")(_post(bc.incident_step))
router.post("/cycles/learning-plan")(_post(bc.learning_plan))
router.post("/cycles/notification-route")(_post(bc.notification_route))
