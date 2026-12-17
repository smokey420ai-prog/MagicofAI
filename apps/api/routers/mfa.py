"""Owner MFA router — TOTP enrollment/verification (V4 §24.1, GOD §13.1).
Owner-only. Free (authenticator app)."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import mfa as mfa_core
from core.deps import get_db
from core.security import require_owner

router = APIRouter(prefix="/v1/mfa", tags=["mfa"])


class VerifyIn(BaseModel):
    code: str = Field(min_length=6, max_length=12)


@router.get("/status")
def status(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    enr = mfa_core.get_enrollment(db, owner)
    return {
        "enrolled": enr is not None,
        "enabled": bool(enr and enr.enabled),
        "last_used_at": enr.last_used_at.isoformat() if enr and enr.last_used_at else None,
    }


@router.post("/enroll")
def enroll(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    return mfa_core.enroll(db, owner)


@router.post("/verify")
def verify(payload: VerifyIn, owner: m.User = Depends(require_owner),
           db: Session = Depends(get_db)):
    if mfa_core.verify_enrollment(db, owner, payload.code):
        return {"enabled": True}
    raise HTTPException(status_code=422, detail="Invalid TOTP code — MFA not enabled")


@router.post("/disable")
def disable(payload: VerifyIn, owner: m.User = Depends(require_owner),
            db: Session = Depends(get_db)):
    if mfa_core.disable_mfa(db, owner, payload.code):
        return {"enabled": False}
    raise HTTPException(status_code=422, detail="Invalid TOTP code — MFA still enabled")
