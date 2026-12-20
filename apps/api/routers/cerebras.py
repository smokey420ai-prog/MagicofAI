"""Cerebras catalog. Signed-in read; presence only."""
from __future__ import annotations
from fastapi import APIRouter, Depends
import db_models as m
from core import cerebras
from core.security import get_current_user
router = APIRouter(prefix="/cerebras", tags=["cerebras"])
@router.get("/catalog")
def catalog(user: m.User = Depends(get_current_user)):
    return cerebras.catalog()
