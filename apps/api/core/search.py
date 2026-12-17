"""Powerful full-text search over the user's own data — no model, $0.

Indexes (in-memory at query time, TF-IDF over the user's own corpus,
same hashed-vector approach as :mod:`core.rag`):
- projects (title, brief, story text)
- characters (name, role, backstory)
- stories (a project's ``story_text`` surfaced as its own result type)
- marketplace assets (public products: name, description, category)
- docs (the user's ingested RAG documents)

Ranking is cosine similarity of the query vector against each
document's TF-IDF vector; ties break by recency. Results carry a
snippet centred on the first query term.
"""

from __future__ import annotations

import re
from collections import Counter

from sqlalchemy.orm import Session

import db_models as m

from core import rag

_TOKEN_RE = re.compile(r"[a-z0-9]{2,}")

SEARCH_TYPES = ("project", "character", "story", "product", "document")

# Starter sees a ranked subset; the router clamps top_k by tier.


def _snippet(text: str, query: str, width: int = 200) -> str:
    terms = [t for t in _TOKEN_RE.findall(query.lower()) if len(t) >= 3]
    low = text.lower()
    pos = -1
    for term in terms:
        pos = low.find(term)
        if pos != -1:
            break
    if pos == -1:
        return text[:width] + ("…" if len(text) > width else "")
    start = max(0, pos - width // 3)
    end = min(len(text), pos + 2 * width // 3)
    return ("…" if start > 0 else "") + text[start:end] + ("…" if end < len(text) else "")


def _collect_docs(db: Session, user: m.User, types: set[str]) -> list[dict]:
    """Build the searchable corpus for this user. Each doc: type/id/title/text/created_at."""
    docs: list[dict] = []
    if "project" in types or "story" in types:
        for p in db.query(m.Project).filter(m.Project.user_id == user.id).all():
            text = " ".join(x for x in [p.title, p.brief, p.story_text] if x)
            if "project" in types:
                docs.append({"type": "project", "id": str(p.id), "title": p.title,
                             "text": text, "kind": p.kind, "status": p.status,
                             "created_at": p.created_at})
            if "story" in types and p.story_text:
                docs.append({"type": "story", "id": str(p.id), "title": f"{p.title} — story",
                             "text": p.story_text, "kind": p.kind, "status": p.status,
                             "created_at": p.created_at})
    if "character" in types:
        for c in db.query(m.Character).filter(m.Character.user_id == user.id).all():
            text = " ".join(x for x in [c.name, c.role, c.alignment, c.affiliation, c.backstory]
                            if x)
            docs.append({"type": "character", "id": str(c.id), "title": c.name,
                         "text": text, "kind": c.role, "status": None,
                         "created_at": c.created_at})
    if "product" in types:
        # Marketplace assets are public: every user can search them.
        for prod in db.query(m.Product).filter(m.Product.status == "active").all():
            text = " ".join(x for x in [prod.name, prod.category, prod.description] if x)
            docs.append({"type": "product", "id": str(prod.id), "title": prod.name,
                         "text": text, "kind": prod.category, "status": prod.status,
                         "created_at": prod.created_at})
    if "document" in types:
        for mem in db.query(m.Memory).filter(
                m.Memory.user_id == user.id, m.Memory.memory_type == "document").all():
            content = mem.content or {}
            text = str(content.get("text", ""))
            if not text:
                continue
            docs.append({"type": "document", "id": str(mem.id),
                         "title": content.get("title") or text[:60],
                         "text": text, "kind": content.get("source"),
                         "status": None, "created_at": mem.created_at})
    return docs


def search(
    db: Session,
    user: m.User,
    query: str,
    top_k: int = 10,
    types: set[str] | None = None,
) -> list[dict]:
    """TF-IDF ranked search. ``types`` filters result types; empty = all."""
    query = (query or "").strip()
    if not query:
        return []
    wanted = set(types) if types else set(SEARCH_TYPES)
    wanted &= set(SEARCH_TYPES)
    if not wanted:
        return []
    docs = _collect_docs(db, user, wanted)
    if not docs:
        return []
    # IDF over this corpus (same formula as core.rag).
    n = len(docs)
    df: Counter[str] = Counter()
    doc_terms: list[Counter[str]] = []
    for d in docs:
        terms = Counter(rag.tokenize(d["text"]))
        doc_terms.append(terms)
        for term in terms:
            df[term] += 1
    import math

    def idf(term: str) -> float:
        return math.log((1 + n) / (1 + df.get(term, 0))) + 1.0

    qterms = Counter(rag.tokenize(query))
    qvec = {t: (1.0 + math.log(c)) * idf(t) for t, c in qterms.items()}
    qnorm = math.sqrt(sum(v * v for v in qvec.values())) or 1.0
    scored: list[dict] = []
    for doc, terms in zip(docs, doc_terms):
        dvec = {t: (1.0 + math.log(c)) * idf(t) for t, c in terms.items()}
        dnorm = math.sqrt(sum(v * v for v in dvec.values())) or 1.0
        dot = sum(qvec.get(t, 0.0) * v for t, v in dvec.items())
        score = dot / (qnorm * dnorm)
        if score <= 0:
            continue
        scored.append({
            "type": doc["type"],
            "id": doc["id"],
            "title": doc["title"],
            "kind": doc.get("kind"),
            "status": doc.get("status"),
            "snippet": _snippet(doc["text"], query),
            "score": round(score, 4),
            "created_at": doc["created_at"].isoformat() if doc.get("created_at") else None,
        })
    scored.sort(key=lambda d: (d["score"], d["created_at"] or ""), reverse=True)
    return scored[: max(1, top_k)]


def search_counts(db: Session, user: m.User) -> dict[str, int]:
    """How many searchable items the user has, per type."""
    counts = {
        "project": db.query(m.Project).filter(m.Project.user_id == user.id).count(),
        "character": db.query(m.Character).filter(m.Character.user_id == user.id).count(),
        "story": db.query(m.Project).filter(
            m.Project.user_id == user.id, m.Project.story_text.isnot(None)).count(),
        "product": db.query(m.Product).filter(m.Product.status == "active").count(),
        "document": db.query(m.Memory).filter(
            m.Memory.user_id == user.id, m.Memory.memory_type == "document").count(),
    }
    counts["total"] = sum(counts.values())
    return counts
