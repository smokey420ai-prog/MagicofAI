"""Learning / Research / Knowledge router (V4 §§14, 43; GOD §10).

- POST /v1/learning/policy-check — prompt-injection policy check on
  retrieved content (data, never instructions)
- POST /v1/learning/documents — ingest with provenance + policy check
- GET /v1/learning/documents[/{id}] — citations + staleness
- POST /v1/learning/documents/{id}/reverify — re-verify a stale claim
- POST /v1/learning/lessons — create a lesson
- GET /v1/learning/lessons[/{id}]
- POST /v1/learning/lessons/{id}/progress — record progress
"""
from __future__ import annotations

import datetime as dt

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import credits
from core import knowledge as kn
from core.deps import get_db
from core.ids import as_uuid
from core.security import get_current_user

router = APIRouter(prefix="/v1/learning", tags=["learning"])


class PolicyCheckIn(BaseModel):
    text: str = Field(min_length=1)


class DocumentIn(BaseModel):
    title: str = Field(min_length=1)
    text: str = Field(min_length=1)
    source_url: str | None = None
    publisher: str | None = None
    confidence: int | None = Field(default=None, ge=0, le=100)


class LessonIn(BaseModel):
    title: str = Field(min_length=1)
    level: str = "beginner"
    content: dict | None = None
    quiz: list[dict] | None = None


class ProgressIn(BaseModel):
    progress: dict


@router.post("/policy-check")
def policy_check(payload: PolicyCheckIn, user: m.User = Depends(get_current_user)):
    return kn.policy_check(payload.text)


@router.post("/documents", status_code=201)
def ingest_document(payload: DocumentIn, user: m.User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    # Credits-everywhere: ingesting a learning document costs
    # credits ("learning", owner 0); charged only on success.
    credits.precheck(db, user, "learning")
    out = kn.ingest_document(db, user, title=payload.title, text=payload.text,
                              source_url=payload.source_url,
                              publisher=payload.publisher,
                              confidence=payload.confidence)
    credits.spend(db, user, "learning")
    return out


@router.get("/documents")
def list_documents(user: m.User = Depends(get_current_user), db: Session = Depends(get_db),
                   limit: int = Query(50, ge=1, le=200)):
    kn.mark_stale(db)
    q = db.query(m.KnowledgeDocument)
    if user.role != "owner":
        q = q.filter(m.KnowledgeDocument.user_id == user.id)
    rows = q.order_by(m.KnowledgeDocument.created_at.desc()).limit(limit).all()
    return [kn.citation_out(r) for r in rows]


@router.get("/documents/{doc_id}")
def get_document(doc_id: str, user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    try:
        did = as_uuid(doc_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Document not found")
    q = db.query(m.KnowledgeDocument).filter(m.KnowledgeDocument.id == did)
    if user.role != "owner":
        q = q.filter(m.KnowledgeDocument.user_id == user.id)
    row = q.first()
    if row is None:
        raise HTTPException(status_code=404, detail="Document not found")
    chunks = (db.query(m.KnowledgeChunk).filter(m.KnowledgeChunk.document_id == row.id)
              .order_by(m.KnowledgeChunk.chunk_index).all())
    return {**kn.citation_out(row),
            "excerpt": row.excerpt,
            "chunks": [{"index": c.chunk_index, "text": c.text[:500]} for c in chunks]}


@router.post("/documents/{doc_id}/reverify")
def reverify_document(doc_id: str, user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    try:
        did = as_uuid(doc_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Document not found")
    # v24 authz fix: scope to owner-or-own like get_document; another
    # user's document is a 404, never mutable by id alone.
    q = db.query(m.KnowledgeDocument).filter(m.KnowledgeDocument.id == did)
    if user.role != "owner":
        q = q.filter(m.KnowledgeDocument.user_id == user.id)
    row = q.first()
    if row is None:
        raise HTTPException(status_code=404, detail="Document not found")
    credits.precheck(db, user, "learning")
    row.stale = False
    row.last_verified_at = dt.datetime.now(dt.timezone.utc)
    db.flush()
    credits.spend(db, user, "learning")  # success only; owner 0
    return kn.citation_out(row)


@router.post("/lessons", status_code=201)
def create_lesson(payload: LessonIn, user: m.User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    credits.precheck(db, user, "learning")  # owner 0; locked blocked
    row = m.Lesson(user_id=user.id, title=payload.title, level=payload.level,
                   content=payload.content or {}, quiz=payload.quiz or [],
                   progress={})
    db.add(row)
    db.flush()
    credits.spend(db, user, "learning")  # commits lesson + ledger
    db.refresh(row)
    return {"id": str(row.id), "title": row.title, "level": row.level,
            "status": row.status}


@router.get("/lessons")
def list_lessons(user: m.User = Depends(get_current_user), db: Session = Depends(get_db),
                 limit: int = Query(50, ge=1, le=200)):
    rows = (db.query(m.Lesson).filter(m.Lesson.user_id == user.id)
            .order_by(m.Lesson.created_at.desc()).limit(limit).all())
    return [{"id": str(r.id), "title": r.title, "level": r.level,
             "status": r.status, "progress": r.progress} for r in rows]


@router.get("/lessons/{lesson_id}")
def get_lesson(lesson_id: str, user: m.User = Depends(get_current_user),
               db: Session = Depends(get_db)):
    try:
        lid = as_uuid(lesson_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Lesson not found")
    row = (db.query(m.Lesson).filter(m.Lesson.id == lid, m.Lesson.user_id == user.id).first())
    if row is None:
        raise HTTPException(status_code=404, detail="Lesson not found")
    return {"id": str(row.id), "title": row.title, "level": row.level,
            "content": row.content, "quiz": row.quiz, "progress": row.progress,
            "status": row.status}


@router.post("/lessons/{lesson_id}/progress")
def lesson_progress(lesson_id: str, payload: ProgressIn,
                    user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    try:
        lid = as_uuid(lesson_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Lesson not found")
    row = (db.query(m.Lesson).filter(m.Lesson.id == lid, m.Lesson.user_id == user.id).first())
    if row is None:
        raise HTTPException(status_code=404, detail="Lesson not found")
    row.progress = payload.progress
    if payload.progress.get("completed"):
        row.status = "completed"
    db.commit()
    return {"id": str(row.id), "status": row.status, "progress": row.progress}


@router.get("/lessons/{lesson_id}/marimo.py")
def lesson_marimo_export(lesson_id: str,
                         user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    """Marimo reactive-notebook export of a lesson (Dec 20, 2026):
    a runnable .py notebook the member can open in marimo (free,
    open-source) — export only, nothing executes server-side."""
    from fastapi.responses import PlainTextResponse
    try:
        lid = as_uuid(lesson_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Lesson not found")
    row = (db.query(m.Lesson)
           .filter(m.Lesson.id == lid, m.Lesson.user_id == user.id).first())
    if row is None:
        raise HTTPException(status_code=404, detail="Lesson not found")
    import json as _json
    content = _json.dumps(row.content or {}, indent=2)[:8000]
    quiz = _json.dumps(row.quiz or [], indent=2)[:4000]
    src = (
        'import marimo\n\n__generated_with = "magic-of-ai"\n'
        'app = marimo.App(width="medium")\n\n\n'
        '@app.cell\ndef _():\n    import marimo as mo\n    return (mo,)\n\n\n'
        '@app.cell\ndef _(mo):\n'
        f'    mo.md("# {row.title} ({row.level})\\n\\n'
        'Exported from Magic of AI Learning Studio.")\n    return\n\n\n'
        '@app.cell\ndef _():\n'
        f'    lesson_content = {content!r}\n'
        f'    quiz = {quiz!r}\n'
        '    return lesson_content, quiz\n\n\n'
        'if __name__ == "__main__":\n    app.run()\n')
    return PlainTextResponse(src, media_type="text/x-python")
