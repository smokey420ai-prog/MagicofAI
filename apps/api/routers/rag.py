"""RAG retrieval + canon graph router (Part XIV §76).

- ``/rag/ingest`` / ``/rag/search`` / ``/rag/documents`` — local TF-IDF
  retrieval over the user's own projects/canon, with citations.
- ``/rag/canon/*`` — CRUD + consistency checks over
  ``canon_entities`` / ``canon_relations``.

Tier enforcement (server-side): Starter gets ``rag_basic`` (top 3
results); Creator/owner/trial get ``rag_full`` (up to 10 results).
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import credits, plans, rag
from core.deps import get_db
from core.ids import as_uuid
from core.security import get_current_user, require_owner

router = APIRouter(prefix="/rag", tags=["rag"])


def _top_k(db: Session, user: m.User, requested: int) -> int:
    if plans.has_feature(db, user, "rag_full"):
        return max(1, min(requested, 10))
    plans.require_feature(db, user, "rag_basic")
    return max(1, min(requested, 3))


# --------------------------------------------------------------------- RAG
class IngestIn(BaseModel):
    text: str = Field(min_length=1)
    source: str = Field(default="manual", description="e.g. project, story, note, upload")
    title: str | None = None
    project_id: str | None = None


class IngestOut(BaseModel):
    document_id: str
    duplicate: bool
    title: str | None = None
    source: str
    embedding_model: str | None = None
    upgraded: bool = False


class SearchHit(BaseModel):
    document_id: str
    title: str | None = None
    source: str | None = None
    project_id: str | None = None
    snippet: str
    embedding_model: str | None = None
    score: float
    created_at: str | None = None


@router.post("/ingest", response_model=IngestOut, status_code=201)
def ingest(payload: IngestIn, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "rag_basic")
    # Credits-everywhere: adding to personal memory costs credits
    # ("memory_ingest", owner 0), charged only on success; a
    # duplicate re-ingest that adds nothing is not charged.
    credits.precheck(db, user, "memory_ingest")
    try:
        out = rag.ingest_text(db, user, payload.text, payload.source, payload.title, payload.project_id)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    if not (isinstance(out, dict) and out.get("duplicate")):
        credits.spend(db, user, "memory_ingest")
    return out


@router.get("/search", response_model=list[SearchHit])
def search(
    q: str = Query(min_length=1),
    top_k: int = Query(default=5, ge=1, le=10),
    project_id: str | None = None,
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Credits-everywhere: memory search costs credits ("search",
    # owner 0), charged only when it returns real hits — an empty
    # search is never charged (same rule as internet search).
    credits.precheck(db, user, "search")
    hits = rag.search(db, user, q, top_k=_top_k(db, user, top_k), project_id=project_id)
    if hits:
        credits.spend(db, user, "search")
    return hits


@router.get("/documents")
def list_documents(
    limit: int = Query(default=50, ge=1, le=100),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plans.require_feature(db, user, "rag_basic")
    return rag.list_documents(db, user, limit=limit)


@router.delete("/documents/{document_id}", status_code=204)
def delete_document(document_id: str, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "rag_basic")
    if not rag.delete_document(db, user, document_id):
        raise HTTPException(status_code=404, detail="Document not found")


# ------------------------------------------------------------------- canon
class CanonEntityIn(BaseModel):
    entity_type: str = Field(description="character | world | fact | object")
    name: str
    canonical_id: str
    data: dict | None = None


class CanonEntityOut(BaseModel):
    id: str
    entity_type: str
    name: str
    canonical_id: str
    data: dict | None = None
    created_at: str | None = None
    updated_at: str | None = None


class CanonRelationIn(BaseModel):
    source_id: str
    target_id: str
    relation_type: str = Field(description="lives_in | knows | owns | ...")
    data: dict | None = None


class CanonRelationOut(BaseModel):
    id: str
    source_id: str
    target_id: str
    relation_type: str
    data: dict | None = None
    created_at: str | None = None


def _entity_out(e: m.CanonEntity) -> dict:
    return {"id": str(e.id), "entity_type": e.entity_type, "name": e.name,
            "canonical_id": e.canonical_id, "data": e.data,
            "created_at": e.created_at.isoformat() if e.created_at else None,
            "updated_at": e.updated_at.isoformat() if e.updated_at else None}


def _relation_out(r: m.CanonRelation) -> dict:
    return {"id": str(r.id), "source_id": str(r.source_id), "target_id": str(r.target_id),
            "relation_type": r.relation_type, "data": r.data,
            "created_at": r.created_at.isoformat() if r.created_at else None}


def _get_entity(db: Session, entity_id: str) -> m.CanonEntity:
    try:
        eid = as_uuid(entity_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Canon entity not found")
    row = db.get(m.CanonEntity, eid)
    if not row:
        raise HTTPException(status_code=404, detail="Canon entity not found")
    return row


@router.post("/canon/entities", response_model=CanonEntityOut, status_code=201)
def create_entity(payload: CanonEntityIn, user: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "rag_basic")
    if payload.entity_type not in ("character", "world", "fact", "object"):
        raise HTTPException(status_code=422, detail="entity_type must be character | world | fact | object")
    if db.query(m.CanonEntity).filter(m.CanonEntity.canonical_id == payload.canonical_id).first():
        raise HTTPException(status_code=409, detail=f"canonical_id '{payload.canonical_id}' already exists")
    row = m.CanonEntity(entity_type=payload.entity_type, name=payload.name,
                        canonical_id=payload.canonical_id, data=payload.data or {})
    db.add(row)
    db.commit()
    db.refresh(row)
    return _entity_out(row)


@router.get("/canon/entities", response_model=list[CanonEntityOut])
def list_entities(
    entity_type: str | None = None,
    q: str | None = None,
    limit: int = Query(default=50, ge=1, le=100),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plans.require_feature(db, user, "rag_basic")
    query = db.query(m.CanonEntity)
    if entity_type:
        query = query.filter(m.CanonEntity.entity_type == entity_type)
    if q:
        query = query.filter(m.CanonEntity.name.ilike(f"%{q}%"))
    return [_entity_out(e) for e in query.order_by(m.CanonEntity.created_at.desc()).limit(limit).all()]


@router.get("/canon/entities/{entity_id}", response_model=CanonEntityOut)
def get_entity(entity_id: str, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "rag_basic")
    return _entity_out(_get_entity(db, entity_id))


@router.patch("/canon/entities/{entity_id}", response_model=CanonEntityOut)
def update_entity(entity_id: str, payload: CanonEntityIn, user: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "rag_basic")
    row = _get_entity(db, entity_id)
    if payload.canonical_id != row.canonical_id and db.query(m.CanonEntity).filter(
            m.CanonEntity.canonical_id == payload.canonical_id).first():
        raise HTTPException(status_code=409, detail=f"canonical_id '{payload.canonical_id}' already exists")
    row.entity_type = payload.entity_type
    row.name = payload.name
    row.canonical_id = payload.canonical_id
    row.data = payload.data or {}
    db.commit()
    db.refresh(row)
    return _entity_out(row)


@router.delete("/canon/entities/{entity_id}", status_code=204)
def delete_entity(entity_id: str, user: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "rag_basic")
    db.delete(_get_entity(db, entity_id))
    db.commit()


@router.post("/canon/relations", response_model=CanonRelationOut, status_code=201)
def create_relation(payload: CanonRelationIn, user: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "rag_basic")
    _get_entity(db, payload.source_id)
    _get_entity(db, payload.target_id)
    try:
        source_id, target_id = as_uuid(payload.source_id), as_uuid(payload.target_id)
    except ValueError:
        raise HTTPException(status_code=422, detail="source_id/target_id must be UUIDs")
    if source_id == target_id:
        raise HTTPException(status_code=422, detail="A relation cannot point at itself")
    row = m.CanonRelation(source_id=source_id, target_id=target_id,
                          relation_type=payload.relation_type, data=payload.data or {})
    db.add(row)
    db.commit()
    db.refresh(row)
    return _relation_out(row)


@router.get("/canon/relations", response_model=list[CanonRelationOut])
def list_relations(
    entity_id: str | None = None,
    relation_type: str | None = None,
    limit: int = Query(default=100, ge=1, le=200),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plans.require_feature(db, user, "rag_basic")
    query = db.query(m.CanonRelation)
    if entity_id:
        try:
            eid = as_uuid(entity_id)
        except ValueError:
            raise HTTPException(status_code=422, detail="entity_id must be a UUID")
        query = query.filter((m.CanonRelation.source_id == eid) | (m.CanonRelation.target_id == eid))
    if relation_type:
        query = query.filter(m.CanonRelation.relation_type == relation_type)
    return [_relation_out(r) for r in query.order_by(m.CanonRelation.created_at.desc()).limit(limit).all()]


@router.delete("/canon/relations/{relation_id}", status_code=204)
def delete_relation(relation_id: str, user: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "rag_basic")
    try:
        rid = as_uuid(relation_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Canon relation not found")
    row = db.get(m.CanonRelation, rid)
    if not row:
        raise HTTPException(status_code=404, detail="Canon relation not found")
    db.delete(row)
    db.commit()


@router.get("/canon/consistency")
def consistency_check(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Flag contradictory facts: same entity + attribute with different values.

    Facts are ``entity_type='fact'`` rows whose ``data`` carries
    ``{"about": <canonical_id>, "attribute": <name>, "value": <v>}``.
    A conflict is one (about, attribute) with 2+ distinct values.
    """
    plans.require_feature(db, user, "rag_basic")
    facts = db.query(m.CanonEntity).filter(m.CanonEntity.entity_type == "fact").all()
    grouped: dict[tuple[str, str], dict[str, list[str]]] = {}
    for fact in facts:
        data = fact.data or {}
        about = str(data.get("about") or fact.canonical_id)
        attribute = str(data.get("attribute") or "value")
        value = str(data.get("value")) if data.get("value") is not None else None
        if value is None:
            continue
        grouped.setdefault((about, attribute), {}).setdefault(value, []).append(fact.name)
    conflicts = [
        {"about": about, "attribute": attribute,
         "values": [{"value": v, "facts": names} for v, names in values.items()]}
        for (about, attribute), values in grouped.items() if len(values) > 1
    ]
    return {"checked_facts": len(facts), "conflicts": conflicts,
            "consistent": not conflicts}
