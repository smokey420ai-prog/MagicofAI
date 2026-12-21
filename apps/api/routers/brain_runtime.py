"""Brain Runtime router — user-facing, NOT owner-only.

Prefix is /v1/runtime (deliberately not /v1/brain, which stays
owner-only): every signed-in user runs capabilities through the
brain; brain internals/agents/financials stay invisible.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

import db_models as m
from core import activity_learning, brain_runtime, gateway, nova_director, plans
from core.deps import get_db
from core.security import get_current_user

router = APIRouter(prefix="/v1/runtime", tags=["brain-runtime"])


class ExecuteIn(BaseModel):
    capability: str
    prompt: str = ""
    params: dict = {}
    tier: str = "standard"


class ParallelIn(BaseModel):
    requests: list[dict] = []


@router.get("/status")
def status(user: m.User = Depends(get_current_user),
           db: Session = Depends(get_db)):
    return brain_runtime.public_status(db, user)


@router.get("/capabilities")
def capabilities(user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    return {"capabilities": brain_runtime.public_status(db, user)
            ["capabilities"]}


@router.post("/execute")
def execute(body: ExecuteIn, user: m.User = Depends(get_current_user),
            db: Session = Depends(get_db)):
    try:
        return brain_runtime.execute(db, user, body.capability,
                                     prompt=body.prompt,
                                     params=body.params, tier=body.tier)
    except gateway.GatewayError as exc:
        raise gateway.to_http_error(exc)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc))


@router.post("/parallel")
def parallel(body: ParallelIn, user: m.User = Depends(get_current_user),
             db: Session = Depends(get_db)):
    try:
        return brain_runtime.execute_parallel(db, user, body.requests)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


class LearningConsentIn(BaseModel):
    preferences_consent: bool | None = None
    opt_out: bool | None = None


class FeedbackIn(BaseModel):
    surface: str = "app"
    action: str = "feedback"
    rating: int | None = None
    liked: bool | None = None
    preferences: dict = {}


@router.get("/learning-consent")
def learning_consent(user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    """How the brain learns from your activity + your choices."""
    return activity_learning.consent_state(db, user)


@router.post("/learning-consent")
def set_learning_consent(body: LearningConsentIn,
                         user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    if body.opt_out is not None:
        activity_learning.set_opt_out(db, user, body.opt_out)
    if body.preferences_consent is not None:
        activity_learning.set_preferences_consent(
            db, user, body.preferences_consent)
    return activity_learning.consent_state(db, user)


@router.post("/feedback")
def feedback(body: FeedbackIn,
             user: m.User = Depends(get_current_user),
             db: Session = Depends(get_db)):
    """Teach the brain from feedback/preferences (consent rules
    apply; content/credentials are scrubbed, never recorded)."""
    prefs = dict(body.preferences or {})
    if body.rating is not None:
        prefs["rating"] = max(1, min(5, body.rating))
    if body.liked is not None:
        prefs["liked"] = body.liked
    return activity_learning.record_activity(
        db, user, surface=body.surface[:40], action=body.action[:60],
        capability="feedback", ok=True, preferences=prefs)


@router.get("/learning-export")
def learning_export(user: m.User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    return activity_learning.export_learning_data(db, user)


@router.delete("/learning-data")
def learning_delete(user: m.User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    return activity_learning.delete_learning_data(db, user)


@router.get("/learning-summary")
def learning_summary(user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    """Owner-only aggregate of what the brain learned from activity."""
    if not plans.is_owner(user):
        raise HTTPException(status_code=403, detail="owner only")
    return activity_learning.aggregate_summary(db, user)

class NovaIn(BaseModel):
    tasks: list[dict] = []
    facts: list[dict] = []
    text: str = ""
    scenes: list[dict] = []
    target_minutes: float = 15.0


@router.post("/nova/timeline")
def nova_timeline(body: NovaIn, user: m.User = Depends(get_current_user)):
    return nova_director.project_timeline(body.tasks)


@router.post("/nova/continuity")
def nova_continuity(body: NovaIn, user: m.User = Depends(get_current_user)):
    return nova_director.continuity_guardian(body.facts, body.text)


@router.post("/nova/runtime")
def nova_runtime(body: NovaIn, user: m.User = Depends(get_current_user)):
    return nova_director.runtime_director(body.scenes, body.target_minutes)
