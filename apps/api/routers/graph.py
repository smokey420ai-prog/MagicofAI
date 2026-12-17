"""Canon graph queries router (extends the /rag/canon CRUD in routers/rag.py).

- GET /graph/neighbors/{entity_id}?depth=2 — BFS neighbours
- GET /graph/path?source_id=..&target_id=.. — shortest path
- GET /graph/cross-links/{entity_id} — canon entity <-> characters,
  projects, stories and documents
- GET /graph/consistency/sheets — sheet-vs-record consistency checks

Read-only; tier-gated on the same RAG flags as the canon CRUD.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

import db_models as m

from core import graph, plans
from core.deps import get_db
from core.security import get_current_user

router = APIRouter(prefix="/graph", tags=["graph"])


@router.get("/neighbors/{entity_id}")
def neighbors(
    entity_id: str,
    depth: int = Query(default=1, ge=1, le=3),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plans.require_feature(db, user, "rag_basic")
    return graph.neighbors(db, entity_id, depth=depth)


@router.get("/path")
def path(
    source_id: str,
    target_id: str,
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plans.require_feature(db, user, "rag_basic")
    return graph.shortest_path(db, source_id, target_id)


@router.get("/cross-links/{entity_id}")
def cross_links(
    entity_id: str,
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plans.require_feature(db, user, "rag_basic")
    return graph.cross_links(db, user, entity_id)


@router.get("/consistency/sheets")
def sheet_consistency(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "rag_basic")
    return graph.sheet_consistency(db, user)
