"""MCP servers router: user catalog, owner connect/discover/invoke,
Magic of AI own MCP JSON-RPC endpoint (auth; brain owner-only)."""
from __future__ import annotations
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
import db_models as m
from core import local_ai_servers as las
from core import mcp_servers as mc
from core.security import get_current_user, require_owner
router=APIRouter(prefix="/mcp",tags=["mcp"])
class DiscoverIn(BaseModel): server_id:str=""; url:str=""
class InvokeIn(BaseModel): server_id:str=""; url:str=""; tool:str; arguments:dict={}; approved:bool=False
@router.get("/catalog")
def catalog(user:m.User=Depends(get_current_user)):
    from core import plans
    return mc.catalog(plans.is_owner(user))
@router.get("/owner/local-ai")
def local_ai(owner:m.User=Depends(require_owner)): return las.catalog()
@router.post("/owner/discover")
def discover(body:DiscoverIn,owner:m.User=Depends(require_owner)):
    try: return mc.discover(body.server_id,body.url)
    except ValueError as e: raise HTTPException(422,str(e))
@router.post("/owner/invoke")
def invoke(body:InvokeIn,owner:m.User=Depends(require_owner)):
    try: return mc.invoke(body.server_id,body.tool,body.arguments,body.approved,body.url)
    except PermissionError as e: raise HTTPException(403,str(e))
    except ValueError as e: raise HTTPException(422,str(e))
@router.post("/server")
def server(body:dict,user:m.User=Depends(get_current_user)):
    return mc.own_rpc(body, bool(getattr(user,"is_owner",False) or getattr(user,"role","")=="owner"))
