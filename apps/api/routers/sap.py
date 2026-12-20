"""SAP intelligence: owner catalog/templates. Enterprise paid honest."""
from __future__ import annotations
from fastapi import APIRouter, Depends
import db_models as m
from core import sap_intelligence as sap
from core.security import require_owner
router=APIRouter(prefix="/sap",tags=["sap"])
@router.get("/owner/status")
def status(owner:m.User=Depends(require_owner)): return sap.status()
@router.get("/owner/templates/{tid}")
def template(tid:str,owner:m.User=Depends(require_owner)): return sap.template(tid)
