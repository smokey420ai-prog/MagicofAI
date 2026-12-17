"""Local RAG (Part XIV §76 memory upgrades) — free, in-process retrieval.

No external API calls, no downloaded weights: documents are embedded as
deterministic hashed TF-IDF vectors (word unigrams + bigrams hashed into
a fixed 512-dim space) and stored as JSON in the existing
``memory_embeddings`` table, next to a ``memories`` row that holds the
source text. IDF is computed at query time from the user's own corpus,
so retrieval improves as more documents are ingested. Cosine similarity
ranks results; every hit carries a citation (source + snippet).

Honest limits: hashed TF-IDF is lexical, not semantic — it matches
shared words, not meaning. The recommended upgrade is nomic-embed-text-v1.5
(Apache 2.0) + pgvector, but that stack is not adopted in this pass:
there is no Ollama binary and no torch in this environment, and local dev
runs on sqlite (no pgvector extension). TF-IDF is the documented
zero-dependency fallback and stays the default; a real embedding model
replaces :func:`embed_text` only, and stored rows carry ``model`` so a
future embedding model can coexist with a re-ingest. The storage, API
and citation shape stay the same.
"""

from __future__ import annotations

import hashlib
import math
import re
from collections import Counter

from sqlalchemy.orm import Session

import db_models as m

from . import brain_learning as bl

DIM = 512
MODEL = "tfidf-hash-v1"
_TOKEN_RE = re.compile(r"[a-z0-9]{2,}")


def tokenize(text: str) -> list[str]:
    """Lowercased word unigrams + adjacent bigrams (``word1_word2``)."""
    words = _TOKEN_RE.findall(text.lower())
    grams = list(words)
    grams.extend(f"{a}_{b}" for a, b in zip(words, words[1:]))
    return grams


def _hash_index(term: str) -> int:
    return int.from_bytes(hashlib.md5(term.encode("utf-8")).digest()[:4], "little") % DIM


def embed_text(text: str) -> list[float]:
    """Deterministic TF vector: ``1 + log(tf)`` per hashed term index."""
    vec = [0.0] * DIM
    for term, count in Counter(tokenize(text)).items():
        vec[_hash_index(term)] += 1.0 + math.log(count)
    return vec


def _idf_weights(embeddings: list[list[float]]) -> list[float]:
    """IDF per dimension from the corpus: log((1+N)/(1+df)) + 1."""
    n = len(embeddings)
    if n == 0:
        return [1.0] * DIM
    df = [0] * DIM
    for emb in embeddings:
        for i, v in enumerate(emb):
            if v:
                df[i] += 1
    return [math.log((1 + n) / (1 + d)) + 1.0 for d in df]


def _cosine(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0 or nb == 0:
        return 0.0
    return dot / (na * nb)


def _bm25_scores(query: str, docs) -> dict[str, float]:
    """Okapi BM25 (k1=1.5, b=0.75) over document texts, keyed by doc id."""
    qterms = [t for t in _TOKEN_RE.findall(query.lower()) if len(t) >= 2]
    if not qterms or not docs:
        return {}
    tokenized = []
    for _row, mem in docs:
        text = str((mem.content or {}).get("text", ""))
        tokenized.append((str(mem.id), _TOKEN_RE.findall(text.lower())))
    n = len(tokenized)
    avg_len = sum(len(t) for _i, t in tokenized) / max(1, n) or 1.0
    df = Counter()
    for _i, toks in tokenized:
        df.update(set(toks))
    scores: dict[str, float] = {}
    for doc_id, toks in tokenized:
        tf = Counter(toks)
        dl = len(toks) or 1
        s = 0.0
        for term in qterms:
            if term not in tf:
                continue
            idf = math.log(1 + (n - df[term] + 0.5) / (df[term] + 0.5))
            s += idf * (tf[term] * 2.5) / (tf[term] + 1.5 * (0.25 + 0.75 * dl / avg_len))
        scores[doc_id] = s
    return scores


def _snippet(text: str, query: str, width: int = 240) -> str:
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
    prefix = "…" if start > 0 else ""
    suffix = "…" if end < len(text) else ""
    return prefix + text[start:end] + suffix


def ingest_text(
    db: Session,
    user: m.User,
    text: str,
    source: str,
    title: str | None = None,
    project_id: str | None = None,
) -> dict:
    """Embed ``text`` and store it as a Memory + MemoryEmbedding row.

    Idempotent per user: re-ingesting identical text returns the existing
    document instead of duplicating it.
    """
    text = text.strip()
    if not text:
        raise ValueError("text must not be empty")
    content_hash = hashlib.sha256(text.encode("utf-8")).hexdigest()
    existing = (
        db.query(m.MemoryEmbedding)
        .filter(m.MemoryEmbedding.user_id == user.id, m.MemoryEmbedding.content_hash == content_hash)
        .first()
    )
    if existing is not None and existing.memory_id is not None:
        mem = db.get(m.Memory, existing.memory_id)
        return {"document_id": str(existing.memory_id), "duplicate": True,
                "title": (mem.content or {}).get("title") if mem else None, "source": source}

    mem = m.Memory(
        user_id=user.id,
        memory_type="document",
        content={"text": text, "title": title or text[:60], "source": source,
                 "project_id": project_id},
        tags=[source] + ([f"project:{project_id}"] if project_id else []),
    )
    db.add(mem)
    db.flush()
    db.add(m.MemoryEmbedding(
        memory_id=mem.id, user_id=user.id, embedding=embed_text(text),
        model=MODEL, content_hash=content_hash,
    ))
    db.commit()
    db.refresh(mem)
    return {"document_id": str(mem.id), "duplicate": False,
            "title": title or text[:60], "source": source}


def search(
    db: Session,
    user: m.User,
    query: str,
    top_k: int = 5,
    project_id: str | None = None,
) -> list[dict]:
    """Cosine retrieval over the user's ingested documents, with citations."""
    query = query.strip()
    if not query:
        return []
    rows = (
        db.query(m.MemoryEmbedding)
        .filter(m.MemoryEmbedding.user_id == user.id, m.MemoryEmbedding.model == MODEL)
        .all()
    )
    # Memory banks are read here too: the assistant, workforce, and Brain
    # Core router all ground through this search, so learned knowledge
    # improves later work. Bank hits are skipped for project-scoped
    # searches (they are user-level, not project documents).
    bank_hits: list[dict] = []
    if project_id is None:
        try:
            bank_hits = bl.search_banks(db, user, query, limit=top_k)
        except Exception:  # noqa: BLE001 - a bank failure must not break RAG
            bank_hits = []
    if not rows:
        return bank_hits[: max(1, top_k)]
    # Load the Memory rows for citation text (skip orphaned embeddings).
    mem_ids = [r.memory_id for r in rows if r.memory_id is not None]
    mems = {mm.id: mm for mm in db.query(m.Memory).filter(m.Memory.id.in_(mem_ids)).all()} if mem_ids else {}
    docs: list[tuple[m.MemoryEmbedding, m.Memory]] = [
        (r, mems[r.memory_id]) for r in rows if r.memory_id in mems
    ]
    if project_id:
        docs = [d for d in docs if (d[1].content or {}).get("project_id") == project_id]
    if not docs:
        return bank_hits[: max(1, top_k)]
    idf = _idf_weights([list(r.embedding or []) for r, _ in docs])
    qvec = embed_text(query)
    qvec = [v * idf[i] for i, v in enumerate(qvec)]
    # Hybrid retrieval (Dec 13, 2026 upgrade): TF-IDF cosine + BM25 exact
    # -term ranking, fused with Reciprocal Rank Fusion (k=60) — BM25
    # catches exact names/numbers cosine dilutes; cosine catches
    # paraphrase-ish overlap BM25 misses.
    cos_scores: dict[str, float] = {}
    for emb_row, mem in docs:
        vec = [v * idf[i] for i, v in enumerate(emb_row.embedding or [])]
        cos_scores[str(mem.id)] = _cosine(qvec, vec)
    bm25_scores = _bm25_scores(query, docs)
    cos_rank = {d: i + 1 for i, d in enumerate(
        sorted(cos_scores, key=lambda d: -cos_scores[d])) if cos_scores[d] > 0}
    bm_rank = {d: i + 1 for i, d in enumerate(
        sorted(bm25_scores, key=lambda d: -bm25_scores[d])) if bm25_scores[d] > 0}
    scored: list[dict] = []
    for emb_row, mem in docs:
        doc_id = str(mem.id)
        # x30 rescales RRF to the 0..1 range bank hits use, so the
        # merged sort stays comparable.
        score = 30.0 * ((1.0 / (60 + cos_rank[doc_id]) if doc_id in cos_rank else 0.0) +
                        (1.0 / (60 + bm_rank[doc_id]) if doc_id in bm_rank else 0.0))
        if score <= 0:
            continue
        content = mem.content or {}
        text = str(content.get("text", ""))
        scored.append({
            "document_id": str(mem.id),
            "title": content.get("title") or text[:60],
            "source": content.get("source") or "memory",
            "project_id": content.get("project_id"),
            "snippet": _snippet(text, query),
            "score": round(score, 4),
            "created_at": mem.created_at.isoformat() if mem.created_at else None,
        })
    scored.sort(key=lambda d: d["score"], reverse=True)
    merged = scored + bank_hits
    merged.sort(key=lambda d: d["score"], reverse=True)
    return merged[: max(1, top_k)]


def list_documents(db: Session, user: m.User, limit: int = 50) -> list[dict]:
    """The user's ingested RAG documents (Memory rows of type ``document``)."""
    mems = (
        db.query(m.Memory)
        .filter(m.Memory.user_id == user.id, m.Memory.memory_type == "document")
        .order_by(m.Memory.created_at.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "document_id": str(mm.id),
            "title": (mm.content or {}).get("title"),
            "source": (mm.content or {}).get("source"),
            "project_id": (mm.content or {}).get("project_id"),
            "chars": len(str((mm.content or {}).get("text", ""))),
            "created_at": mm.created_at.isoformat() if mm.created_at else None,
        }
        for mm in mems
    ]


def delete_document(db: Session, user: m.User, document_id: str) -> bool:
    """Delete a document and its embedding. Returns True when removed."""
    from core.ids import as_uuid

    try:
        mid = as_uuid(document_id)
    except ValueError:
        return False
    mem = (
        db.query(m.Memory)
        .filter(m.Memory.id == mid, m.Memory.user_id == user.id,
                m.Memory.memory_type == "document")
        .first()
    )
    if mem is None:
        return False
    db.query(m.MemoryEmbedding).filter(m.MemoryEmbedding.memory_id == mem.id).delete()
    db.delete(mem)
    db.commit()
    return True
