"""Kimi K2 catalog. Signed-in read; keys presence only."""
from __future__ import annotations
from fastapi import APIRouter, Depends
import db_models as m
from core import kimi_k2
from core.security import get_current_user
router = APIRouter(prefix="/kimi", tags=["kimi"])
@router.get("/catalog")
def catalog(user: m.User = Depends(get_current_user)):
    return kimi_k2.catalog()
