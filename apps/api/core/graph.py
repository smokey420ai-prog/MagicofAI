"""Knowledge / canon graph queries — extends the existing canon CRUD.

Reads the ``canon_entities`` / ``canon_relations`` tables (see
routers/rag.py) and adds, with no model calls:
- entity neighbours (1..N hops) and shortest paths between entities
- cross-links: canon entities <-> characters / projects / stories
  (linked by canonical_id, e.g. ``character:<uuid>``, or by name)
- consistency checking expanded to sheet-vs-record checks: a
  character's stored sheet (expressions, poses, gear, palette, specs)
  is compared against the character record's own fields, and canon
  facts about the character are compared against the record too.
"""

from __future__ import annotations

from collections import deque

from sqlalchemy.orm import Session

import db_models as m

# Character record fields that a sheet may also carry. A mismatch is a
# consistency flag, not an error — the record is the source of truth.
SHEET_RECORD_FIELDS = {
    "height": "height",
    "weight": "weight",
    "age_range": "age_range",
    "age": "age_range",
    "role": "role",
    "alignment": "alignment",
    "affiliation": "affiliation",
    "name": "name",
}


def _entity_out(e: m.CanonEntity) -> dict:
    return {"id": str(e.id), "entity_type": e.entity_type, "name": e.name,
            "canonical_id": e.canonical_id, "data": e.data or {}}


def _relation_out(r: m.CanonRelation) -> dict:
    return {"id": str(r.id), "source_id": str(r.source_id), "target_id": str(r.target_id),
            "relation_type": r.relation_type, "data": r.data or {}}


def _adjacency(db: Session) -> dict[str, list[tuple[str, m.CanonRelation]]]:
    """Undirected adjacency: entity id -> [(neighbour id, relation)]."""
    adj: dict[str, list[tuple[str, m.CanonRelation]]] = {}
    for rel in db.query(m.CanonRelation).all():
        s, t = str(rel.source_id), str(rel.target_id)
        adj.setdefault(s, []).append((t, rel))
        adj.setdefault(t, []).append((s, rel))
    return adj


def neighbors(db: Session, entity_id: str, depth: int = 1) -> dict:
    """Breadth-first neighbours of an entity, up to ``depth`` hops."""
    from core.ids import as_uuid

    try:
        eid = as_uuid(entity_id)
    except ValueError:
        return {"entity": None, "neighbors": [], "depth": depth}
    entity = db.get(m.CanonEntity, eid)
    if entity is None:
        return {"entity": None, "neighbors": [], "depth": depth}
    adj = _adjacency(db)
    entities = {str(e.id): e for e in db.query(m.CanonEntity).all()}
    seen = {str(entity.id)}
    frontier = [(str(entity.id), 0)]
    found: list[dict] = []
    while frontier:
        current, d = frontier.pop(0)
        if d >= depth:
            continue
        for nid, rel in adj.get(current, []):
            if nid in seen:
                continue
            seen.add(nid)
            found.append({"entity": _entity_out(entities[nid]) if nid in entities else {"id": nid},
                          "hops": d + 1, "relation": _relation_out(rel)})
            frontier.append((nid, d + 1))
    return {"entity": _entity_out(entity), "neighbors": found, "depth": depth}


def shortest_path(db: Session, source_id: str, target_id: str) -> dict:
    """Shortest path between two canon entities (BFS). Empty path = no link."""
    from core.ids import as_uuid

    try:
        s, t = as_uuid(source_id), as_uuid(target_id)
    except ValueError:
        return {"path": [], "length": None}
    if s == t:
        return {"path": [str(s)], "length": 0}
    adj = _adjacency(db)
    prev: dict[str, str | None] = {str(s): None}
    queue: deque[str] = deque([str(s)])
    while queue:
        current = queue.popleft()
        for nid, _rel in adj.get(current, []):
            if nid in prev:
                continue
            prev[nid] = current
            if nid == str(t):
                path = [nid]
                while prev[path[-1]] is not None:
                    path.append(prev[path[-1]])  # type: ignore[arg-type]
                return {"path": list(reversed(path)), "length": len(path) - 1}
            queue.append(nid)
    return {"path": [], "length": None}


def cross_links(db: Session, user: m.User, entity_id: str) -> dict:
    """What in the user's own data links to this canon entity?

    Links are found by canonical_id (``character:<uuid>``,
    ``project:<uuid>``) and by name match against characters, projects
    and ingested story documents.
    """
    from core.ids import as_uuid

    try:
        eid = as_uuid(entity_id)
    except ValueError:
        return {"entity": None, "links": []}
    entity = db.get(m.CanonEntity, eid)
    if entity is None:
        return {"entity": None, "links": []}
    links: list[dict] = []
    name = entity.name.lower()
    for c in db.query(m.Character).filter(m.Character.user_id == user.id).all():
        if entity.canonical_id == f"character:{c.id}" or c.name.lower() == name:
            links.append({"type": "character", "id": str(c.id), "title": c.name,
                          "via": "canonical_id" if entity.canonical_id == f"character:{c.id}" else "name"})
    for p in db.query(m.Project).filter(m.Project.user_id == user.id).all():
        hit = entity.canonical_id == f"project:{p.id}"
        if not hit and p.story_text and name and name in p.story_text.lower():
            hit = True
        if hit or p.title.lower() == name:
            links.append({"type": "project", "id": str(p.id), "title": p.title,
                          "via": "canonical_id" if entity.canonical_id == f"project:{p.id}" else "story_text"})
    for mem in db.query(m.Memory).filter(
            m.Memory.user_id == user.id, m.Memory.memory_type == "document").all():
        text = str((mem.content or {}).get("text", ""))
        if name and name in text.lower():
            links.append({"type": "document", "id": str(mem.id),
                          "title": (mem.content or {}).get("title") or text[:60],
                          "via": "text_mention"})
    # Relations of this entity are cross-links too.
    for rel in db.query(m.CanonRelation).filter(
            (m.CanonRelation.source_id == eid) | (m.CanonRelation.target_id == eid)).all():
        other_id = rel.target_id if rel.source_id == eid else rel.source_id
        other = db.get(m.CanonEntity, other_id)
        links.append({"type": "canon_entity", "id": str(other_id),
                      "title": other.name if other else str(other_id),
                      "via": f"relation:{rel.relation_type}"})
    return {"entity": _entity_out(entity), "links": links}


def _norm(value: object) -> str:
    return str(value).strip().lower()


def sheet_consistency(db: Session, user: m.User) -> dict:
    """Sheet-vs-record checks for the user's characters.

    Compares each character's stored ``sheet`` JSON against the
    character record's own fields, and canon facts about the character
    (``entity_type='fact'`` with ``data.about == character:<uuid>`` or
    the character name) against the record. The record is the source
    of truth; a mismatch is flagged with both values.
    """
    characters = db.query(m.Character).filter(m.Character.user_id == user.id).all()
    facts = db.query(m.CanonEntity).filter(m.CanonEntity.entity_type == "fact").all()
    issues: list[dict] = []
    checked = 0
    for c in characters:
        sheet = (c.sheet or {}) if isinstance(c.sheet, dict) else {}
        record = {"height": c.height, "weight": c.weight, "age_range": c.age_range,
                  "role": c.role, "alignment": c.alignment, "affiliation": c.affiliation,
                  "name": c.name}
        # 1) sheet fields vs record fields
        for sheet_key, record_key in SHEET_RECORD_FIELDS.items():
            if sheet_key not in sheet:
                continue
            checked += 1
            sheet_val = sheet.get(sheet_key)
            record_val = record.get(record_key)
            if record_val is None or sheet_val is None:
                continue
            if _norm(sheet_val) != _norm(record_val):
                issues.append({
                    "character_id": str(c.id), "character": c.name,
                    "kind": "sheet_vs_record", "field": record_key,
                    "record_value": str(record_val), "sheet_value": str(sheet_val),
                    "detail": f"Character sheet says {record_key}={sheet_val!r} but the character record says {record_val!r}.",
                })
        # 2) canon facts about this character vs the record
        for fact in facts:
            data = fact.data or {}
            about = str(data.get("about") or "")
            if about not in (f"character:{c.id}", c.name, f"character:{c.name}"):
                continue
            attribute = str(data.get("attribute") or "")
            value = data.get("value")
            if value is None:
                continue
            record_key = SHEET_RECORD_FIELDS.get(attribute, attribute)
            record_val = record.get(record_key)
            if record_val is None:
                continue
            checked += 1
            if _norm(value) != _norm(record_val):
                issues.append({
                    "character_id": str(c.id), "character": c.name,
                    "kind": "fact_vs_record", "field": record_key,
                    "record_value": str(record_val), "sheet_value": str(value),
                    "detail": f"Canon fact '{fact.name}' says {record_key}={value!r} but the character record says {record_val!r}.",
                })
    return {"checked": checked, "characters_checked": len(characters),
            "issues": issues, "consistent": not issues}
