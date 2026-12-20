"""Qwen (Alibaba) catalog. Signed-in read; keys presence only."""
from __future__ import annotations
from fastapi import APIRouter, Depends
import db_models as m
from core import qwen
from core.security import get_current_user
router = APIRouter(prefix="/qwen", tags=["qwen"])
@router.get("/catalog")
def catalog(user: m.User = Depends(get_current_user)):
    return qwen.catalog()
