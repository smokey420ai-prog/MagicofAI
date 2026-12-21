"""Brain Learning router — owner-only (server-side ``require_owner``).

- GET /v1/brain/learning/capabilities — expiry-insurance registry
- GET /v1/brain/learning/capabilities/{id} — one capability + its banks
- POST /v1/brain/learning/learn — learn pass for one provider
- POST /v1/brain/learning/learn-anything — general learn-anything loop
- POST /v1/brain/learning/check-expiry — expiry sweep + fallback report
- GET /v1/brain/learning/fallbacks/{provider} — distilled fallbacks
- POST /v1/brain/learning/capabilities/{id}/run — run a distilled skill offline
- POST /v1/brain/learning/capabilities/{id}/rollback — roll skills back a version
- POST /v1/brain/learning/consolidate — consolidation step
- POST /v1/brain/learning/experience — record an experience-bank entry
- GET /v1/brain/learning/growth — bank counts + what was learned lately
- GET /v1/brain/learning/events — audit log (what, when, from where)
- POST /v1/brain/learning/research — multi-source research, distilled to banks
- GET /v1/brain/learning/activity-patterns — privacy-safe activity patterns
- POST /v1/brain/learning/eval-research-learning — golden research/learning evals

Distilled content is the brain's own original work, never copied
proprietary code or model weights, and never a credential. A distilled
skill is labelled as a local approximation, never as parity with the
provider it was learned from.
"""
from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import brain_learning as bl
from core.deps import get_db
from core.security import require_owner

router = APIRouter(prefix="/v1/brain/learning", tags=["brain-learning"])


class LearnIn(BaseModel):
    provider: str = Field(min_length=1)
    topic: str = Field(min_length=1)
    note: str | None = None


class LearnAnythingIn(BaseModel):
    topic: str = Field(min_length=1)
    source: str = "web"  # web | eval | user_interaction


class RunSkillIn(BaseModel):
    input_text: str = ""


class RollbackIn(BaseModel):
    version: int = Field(ge=1)


class ExperienceIn(BaseModel):
    kind: str = Field(min_length=1)  # success | failure | lesson | eval
    title: str = Field(min_length=1)
    content: str = Field(min_length=1)
    source: str | None = None
    outcome: dict | None = None


def _capability_or_404(db: Session, owner: m.User, capability_id: str) -> m.LearnedCapability:
    try:
        cid = uuid.UUID(str(capability_id))
    except ValueError:
        raise HTTPException(status_code=404, detail="capability not found")
    cap = db.get(m.LearnedCapability, cid)
    if cap is None or cap.owner_id != owner.id:
        raise HTTPException(status_code=404, detail="capability not found")
    return cap


@router.get("/capabilities")
def list_capabilities(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    return {"capabilities": bl.list_capabilities(db, owner)}


@router.get("/capabilities/{capability_id}")
def get_capability(capability_id: str, owner: m.User = Depends(require_owner),
                   db: Session = Depends(get_db)):
    cap = _capability_or_404(db, owner, capability_id)
    skills = (db.query(m.SkillsBankEntry)
              .filter(m.SkillsBankEntry.capability_id == cap.id)
              .order_by(m.SkillsBankEntry.version.desc()).all())
    knowledge = (db.query(m.KnowledgeBankEntry)
                 .filter(m.KnowledgeBankEntry.capability_id == cap.id)
                 .order_by(m.KnowledgeBankEntry.learned_at.desc()).all())
    events = (db.query(m.LearningEvent)
              .filter(m.LearningEvent.capability_id == cap.id)
              .order_by(m.LearningEvent.created_at.desc()).limit(20).all())
    return {"capability": bl._capability_out(cap),
            "skills": [bl._skill_out(s) for s in skills],
            "knowledge": [bl._knowledge_out(k) for k in knowledge],
            "events": [bl._event_out(e) for e in events]}


@router.post("/learn", status_code=201)
def learn(payload: LearnIn, owner: m.User = Depends(require_owner),
          db: Session = Depends(get_db)):
    try:
        return bl.learn_from_provider(db, owner, payload.provider, payload.topic,
                                      note=payload.note)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@router.post("/learn-anything", status_code=201)
def learn_anything(payload: LearnAnythingIn, owner: m.User = Depends(require_owner),
                   db: Session = Depends(get_db)):
    try:
        return bl.learn_anything(db, owner, payload.topic, source=payload.source)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@router.post("/learn-all")
def learn_all(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    return bl.learn_all_providers(db, owner)

@router.get("/coverage")
def coverage(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    return bl.learning_coverage(db, owner)

@router.post("/eval-skills")
def eval_skills(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    return bl.eval_distilled_skills(db, owner)

@router.post("/check-expiry")
def check_expiry(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    return bl.check_provider_expiry(db, owner)


@router.get("/fallbacks/{provider}")
def fallbacks(provider: str, owner: m.User = Depends(require_owner),
              db: Session = Depends(get_db)):
    return bl.fallback_for(db, owner, provider)


@router.post("/capabilities/{capability_id}/run")
def run_skill(capability_id: str, payload: RunSkillIn,
              owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    cap = _capability_or_404(db, owner, capability_id)
    result = bl.run_skill(db, owner, cap.slug, payload.input_text)
    if not result.get("ran"):
        raise HTTPException(status_code=422, detail=result.get("error", "skill could not run"))
    return result


@router.post("/capabilities/{capability_id}/rollback")
def rollback(capability_id: str, payload: RollbackIn,
             owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    result = bl.rollback_capability(db, owner, capability_id, payload.version)
    if not result.get("rolled_back"):
        raise HTTPException(status_code=422, detail=result.get("error", "rollback failed"))
    return result


@router.post("/consolidate")
def consolidate(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    return bl.consolidate_banks(db, owner)


@router.post("/experience", status_code=201)
def record_experience(payload: ExperienceIn, owner: m.User = Depends(require_owner),
                      db: Session = Depends(get_db)):
    try:
        entry = bl.record_experience(db, owner, kind=payload.kind, title=payload.title,
                                     content=payload.content, source=payload.source,
                                     outcome=payload.outcome)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    return {"entry": bl._experience_out(entry)}


@router.get("/growth")
def growth(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    return bl.growth(db, owner)


@router.get("/events")
def events(owner: m.User = Depends(require_owner), db: Session = Depends(get_db),
           limit: int = Query(50, ge=1, le=200)):
    return {"events": bl.list_events(db, owner, limit=limit)}


class ResearchIn(BaseModel):
    topic: str = Field(min_length=1)
    max_providers: int = Field(default=3, ge=1, le=6)
    bank: bool = True


@router.post("/research")
def research(payload: ResearchIn, owner: m.User = Depends(require_owner),
             db: Session = Depends(get_db)):
    """Multi-source research brief; by default the distillation is
    banked (knowledge + skill + experience + audit event)."""
    from core import brain_research, research_distill
    raw, notes, mode = brain_research.collect_sources(
        db, owner, payload.topic, max_providers=payload.max_providers)
    brief = brain_research.research_brief_from_raw(
        db, owner, payload.topic, raw, notes, mode)
    result = {"brief": brief, "banked": False}
    if payload.bank:
        banked = research_distill.distill_to_banks(
            db, owner, payload.topic, raw,
            provider_label=mode.split("+")[0])
        result.update({"banked": bool(banked.get("banked")),
                       "deduped": bool(banked.get("deduped")),
                       "reason": banked.get("reason"),
                       "knowledge_entry_id": banked.get("knowledge_entry_id"),
                       "skill_id": banked.get("skill_id")})
    return result


@router.get("/activity-patterns")
def activity_patterns(owner: m.User = Depends(require_owner),
                      db: Session = Depends(get_db),
                      min_cell: int = Query(5, ge=2, le=100)):
    from core import research_distill
    return research_distill.activity_patterns(db, owner, min_cell=min_cell)


@router.post("/eval-research-learning")
def eval_research_learning(owner: m.User = Depends(require_owner),
                           db: Session = Depends(get_db)):
    from core import research_distill
    return research_distill.eval_research_learning(db, owner)
