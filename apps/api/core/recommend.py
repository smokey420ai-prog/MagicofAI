"""Smart recommendations — "because you made X, try Y".

Content-based only, no model calls: similarity comes from shared
words (TF-IDF over the user's own text, same approach as core.rag),
shared canon entities, same department/studio, and shared tags in
project ``meta`` / product ``meta``. Every recommendation carries a
human-readable ``reason`` so the user can see why it was suggested.
"""

from __future__ import annotations

import math
from collections import Counter

from sqlalchemy.orm import Session

import db_models as m

from core import rag

# Studios the user has actually used, in order — drives "try this studio".
STUDIO_LABELS = {
    "story": "Story Studio", "image": "Image Studio", "music": "Music Studio",
    "voice": "Voice Studio", "video": "Video Studio", "comic": "Comic Studio",
    "movie": "TV & Movie Studio", "cartoon": "Cartoon & Anime Maker",
    "audiobook": "Audiobook Studio", "game": "Game Maker", "3d": "CGI & 3D Studio",
    "text": "Story Studio",
}


def _tokens(text: str) -> Counter[str]:
    return Counter(rag.tokenize(text or ""))


def _cosine(a: Counter[str], b: Counter[str]) -> float:
    if not a or not b:
        return 0.0
    dot = sum(a.get(t, 0) * v for t, v in b.items())
    na = math.sqrt(sum(v * v for v in a.values()))
    nb = math.sqrt(sum(v * v for v in b.values()))
    return dot / (na * nb) if na and nb else 0.0


def _project_text(p: m.Project) -> str:
    return " ".join(x for x in [p.title, p.brief, p.story_text] if x)


def recommend_for_project(db: Session, user: m.User, project_id: str, limit: int = 5) -> list[dict]:
    """Similar projects, related marketplace assets, next-studio steps."""
    from core.ids import as_uuid

    try:
        pid = as_uuid(project_id)
    except ValueError:
        return []
    project = db.get(m.Project, pid)
    if project is None or project.user_id != user.id:
        return []
    recs: list[dict] = []
    base_tokens = _tokens(_project_text(project))
    base_tags = set((project.meta or {}).get("tags", []) or [])
    # Similar projects (same kind / shared words / shared tags).
    for other in db.query(m.Project).filter(
            m.Project.user_id == user.id, m.Project.id != pid).all():
        score = _cosine(base_tokens, _tokens(_project_text(other)))
        tags = set((other.meta or {}).get("tags", []) or [])
        if base_tags & tags:
            score += 0.15 * len(base_tags & tags)
        if other.kind == project.kind:
            score += 0.1
        if score <= 0.05:
            continue
        recs.append({"type": "project", "id": str(other.id), "title": other.title,
                     "score": round(score, 3),
                     "reason": f"Because you made “{project.title}” — similar {other.kind} project"
                               + (f" sharing tags {sorted(base_tags & tags)}" if base_tags & tags else "") + "."})
    # Marketplace assets whose description shares words with the project.
    for prod in db.query(m.Product).filter(m.Product.status == "active").all():
        score = _cosine(base_tokens, _tokens(" ".join(x for x in [prod.name, prod.category, prod.description] if x)))
        if score <= 0.08:
            continue
        recs.append({"type": "product", "id": str(prod.id), "title": prod.name,
                     "score": round(score, 3),
                     "reason": f"Because you made “{project.title}” — this {prod.category or 'marketplace asset'} matches its themes."})
    # Next step: the studio that usually follows this kind of project.
    next_studio = {"proof_pipeline": "image", "story": "image"}.get(project.kind)
    if next_studio:
        recs.append({"type": "studio", "id": next_studio,
                     "title": STUDIO_LABELS.get(next_studio, next_studio),
                     "score": 0.5,
                     "reason": f"Because you made “{project.title}” — turn it into images next in {STUDIO_LABELS.get(next_studio, next_studio)}."})
    recs.sort(key=lambda r: r["score"], reverse=True)
    return recs[: max(1, limit)]


def recommend_for_character(db: Session, user: m.User, character_id: str, limit: int = 5) -> list[dict]:
    """Related characters (same affiliation/world), linked canon entities."""
    from core.ids import as_uuid

    try:
        cid = as_uuid(character_id)
    except ValueError:
        return []
    character = db.get(m.Character, cid)
    if character is None or character.user_id != user.id:
        return []
    recs: list[dict] = []
    base_tokens = _tokens(" ".join(x for x in [character.name, character.role, character.backstory] if x))
    for other in db.query(m.Character).filter(
            m.Character.user_id == user.id, m.Character.id != cid).all():
        score = _cosine(base_tokens, _tokens(" ".join(x for x in [other.name, other.role, other.backstory] if x)))
        shared: list[str] = []
        if character.affiliation and character.affiliation == other.affiliation:
            score += 0.3
            shared.append(f"affiliation “{character.affiliation}”")
        if character.alignment and character.alignment == other.alignment:
            score += 0.1
            shared.append(f"alignment “{character.alignment}”")
        if score <= 0.05:
            continue
        recs.append({"type": "character", "id": str(other.id), "title": other.name,
                     "score": round(score, 3),
                     "reason": f"Because you made {character.name} — {other.name} shares "
                               + (", ".join(shared) if shared else "a similar story") + "."})
    # Canon entities that mention this character.
    for ent in db.query(m.CanonEntity).all():
        if ent.canonical_id == f"character:{character.id}":
            continue
        data = ent.data or {}
        if character.name.lower() in (ent.name or "").lower() or character.name.lower() in str(data).lower():
            recs.append({"type": "canon_entity", "id": str(ent.id), "title": ent.name,
                         "score": 0.4,
                         "reason": f"Because you made {character.name} — canon mentions them in “{ent.name}”."})
    recs.sort(key=lambda r: r["score"], reverse=True)
    return recs[: max(1, limit)]


def recommend_for_user(db: Session, user: m.User, limit: int = 5) -> list[dict]:
    """Home-page recommendations: most recent project + most-used studio."""
    recs: list[dict] = []
    latest = (
        db.query(m.Project)
        .filter(m.Project.user_id == user.id)
        .order_by(m.Project.updated_at.desc())
        .first()
    )
    if latest is not None:
        recs.extend(recommend_for_project(db, user, str(latest.id), limit=limit))
    if len(recs) < limit:
        # Most-used studio -> suggest its sibling studio.
        counts = Counter(
            row[0] for row in db.query(m.StudioJob.studio_type)
            .filter(m.StudioJob.user_id == user.id).all()
        )
        if counts:
            top_studio, _n = counts.most_common(1)[0]
            sibling = {"image": "video", "video": "image", "music": "voice",
                       "voice": "music", "story": "comic", "comic": "story"}.get(top_studio)
            if sibling:
                recs.append({"type": "studio", "id": sibling,
                             "title": STUDIO_LABELS.get(sibling, sibling), "score": 0.3,
                             "reason": f"Because you use {STUDIO_LABELS.get(top_studio, top_studio)} most — try {STUDIO_LABELS.get(sibling, sibling)} next."})
    # Dedupe, keep order.
    seen: set[tuple[str, str]] = set()
    out: list[dict] = []
    for r in recs:
        key = (r["type"], r["id"])
        if key in seen:
            continue
        seen.add(key)
        out.append(r)
    return out[: max(1, limit)]
