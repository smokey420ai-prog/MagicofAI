"""Free-AI sweep catalog + adapter. Owner catalog; chat owner-only."""
from __future__ import annotations
from fastapi import APIRouter, Depends
from pydantic import BaseModel
import db_models as m
from core import free_ai_sweep as fas
from core.security import get_current_user, require_owner
router=APIRouter(prefix="/free-ai",tags=["free-ai"])
class ChatIn(BaseModel): provider:str; model:str; prompt:str
@router.get("/catalog")
def catalog(user:m.User=Depends(get_current_user)): return fas.catalog()
@router.post("/owner/chat")
def chat(body:ChatIn,owner:m.User=Depends(require_owner)): return fas.chat(body.provider,body.model,body.prompt)
