"""Consent records — revocable likeness / voice consent (V4 §10.2, §41.3).

- ``GET /v1/consent`` — the caller's own records, newest first.
- ``POST /v1/consent`` — grant consent (kind=likeness|voice).
  A fresh grant after a revocation re-activates use.
- ``POST /v1/consent/{id}/revoke`` — revoke one of the caller's own
  records. Revoked consent blocks likeness use in stories/TV and
  voice cloning immediately (enforced server-side in the worlds and
  voice routers); there is no override.

Consent is per-user and never shared: a user can only see, grant or
revoke their own records.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import consent
from core.deps import get_db
from core.security import get_current_user

router = APIRouter(prefix="/v1/consent", tags=["consent"])


class ConsentIn(BaseModel):
    kind: str = Field(description="likeness | voice")
    scope: str = "personal_use"
    subject: str | None = Field(
        default=None, max_length=255,
        description="Who/what the consent covers, e.g. 'my own likeness' or a character name")


@router.get("")
def list_consent(limit: int = Query(default=50, ge=1, le=100),
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    rows = (db.query(m.ConsentRecord)
            .filter(m.ConsentRecord.user_id == user.id)
            .order_by(m.ConsentRecord.created_at.desc())
            .limit(limit).all())
    return [consent.consent_out(r) for r in rows]


@router.post("", status_code=201)
def grant(payload: ConsentIn, user: m.User = Depends(get_current_user),
          db: Session = Depends(get_db)):
    try:
        record = consent.grant_consent(db, user, kind=payload.kind,
                                       scope=payload.scope, subject=payload.subject)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    return consent.consent_out(record)


@router.post("/{record_id}/revoke")
def revoke(record_id: str, user: m.User = Depends(get_current_user),
           db: Session = Depends(get_db)):
    record = consent.revoke_consent(db, user, record_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Consent record not found")
    return consent.consent_out(record)


@router.get("/status")
def status(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Which likeness/voice uses are currently allowed for the caller."""
    return {
        "likeness": consent.has_active_consent(db, user, "likeness"),
        "voice": consent.has_active_consent(db, user, "voice"),
        "detail": ("Active consent gates likeness use in stories/TV and voice "
                   "cloning; revoked or missing consent blocks both."),
    }
