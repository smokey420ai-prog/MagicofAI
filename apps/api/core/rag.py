"""RAG (Part XIV §76 memory upgrades) — Voyage semantic + local TF-IDF.

Documents are stored as JSON vectors in the existing
``memory_embeddings`` table, next to a ``memories`` row that holds the
source text; every row records its embedding ``model``. Two vector
spaces coexist and are NEVER mixed in one dot product:

- ``voyage-3-lite`` (512-dim, semantic) via Voyage AI when
  ``VOYAGE_API_KEY`` is configured (wired Dec 19, 2026, free-tier
  token grant, finite). New ingests use Voyage; re-ingesting an
  older document upgrades its row to Voyage in place.
- ``tfidf-hash-v1`` (512-dim hashed TF-IDF, lexical) — the
  zero-dependency local embedder. It remains the fallback when no
  Voyage key is set or a Voyage call fails, and pre-Voyage rows
  keep searching in their own space.

Retrieval computes cosine per space with a query vector from the
SAME model (Voyage ``input_type="query"`` for Voyage rows, local
TF-IDF + corpus IDF for TF-IDF rows), fuses the per-space cosine
ranks with a global BM25 exact-term rank via Reciprocal Rank
Fusion, and merges memory-bank hits. Every hit carries a citation
(source + snippet) and its ``embedding_model``. If the Voyage
query call fails, Voyage rows still rank by BM25 — search never
breaks and results are never fabricated.
"""

from __future__ import annotations

import hashlib
import math
import re
from collections import Counter

from sqlalchemy.orm import Session

import db_models as m

from . import brain_learning as bl
from . import voyage as voyage_mod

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


def _embed_document(text: str) -> tuple[list[float], str]:
    """Embed a document: Voyage semantic when configured, else local.

    Returns ``(vector, model)``. A Voyage failure (quota, network,
    bad key) falls back to the local TF-IDF embedder labelled with
    its own model — ingest never blocks on the external API.
    """
    if voyage_mod.voyage_configured():
        try:
            return voyage_mod.embed_text(text, input_type="document"), voyage_mod.VOYAGE_MODEL
        except Exception:  # noqa: BLE001 — honest local fallback
            pass
    return embed_text(text), MODEL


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
        upgraded = False
        # Re-ingest is the migration path: a pre-Voyage (TF-IDF) row
        # upgrades to a Voyage vector in place when Voyage is live.
        if existing.model != voyage_mod.VOYAGE_MODEL and voyage_mod.voyage_configured():
            vector, model = _embed_document(text)
            if model == voyage_mod.VOYAGE_MODEL:
                existing.embedding = vector
                existing.model = model
                db.commit()
                upgraded = True
        return {"document_id": str(existing.memory_id), "duplicate": True,
                "title": (mem.content or {}).get("title") if mem else None, "source": source,
                "embedding_model": existing.model, "upgraded": upgraded}

    mem = m.Memory(
        user_id=user.id,
        memory_type="document",
        content={"text": text, "title": title or text[:60], "source": source,
                 "project_id": project_id},
        tags=[source] + ([f"project:{project_id}"] if project_id else []),
    )
    db.add(mem)
    db.flush()
    vector, model = _embed_document(text)
    db.add(m.MemoryEmbedding(
        memory_id=mem.id, user_id=user.id, embedding=vector,
        model=model, content_hash=content_hash,
    ))
    db.commit()
    db.refresh(mem)
    return {"document_id": str(mem.id), "duplicate": False,
            "title": title or text[:60], "source": source,
            "embedding_model": model, "upgraded": False}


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
        .filter(m.MemoryEmbedding.user_id == user.id,
                m.MemoryEmbedding.model.in_([MODEL, voyage_mod.VOYAGE_MODEL]))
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
    # Hybrid retrieval (Dec 13, 2026 upgrade; Voyage space added
    # Dec 19, 2026): per-space cosine + BM25 exact-term ranking,
    # fused with Reciprocal Rank Fusion (k=60) — BM25 catches exact
    # names/numbers cosine dilutes; Voyage cosine catches meaning;
    # TF-IDF cosine catches lexical overlap. Cosine is computed
    # ONLY within a model space (query vector from the same model);
    # spaces meet only as ranks, never as mixed dot products.
    cos_rank: dict[str, int] = {}
    local_docs = [(r, mem) for r, mem in docs if r.model == MODEL]
    if local_docs:
        idf = _idf_weights([list(r.embedding or []) for r, _ in local_docs])
        qvec = [v * idf[i] for i, v in enumerate(embed_text(query))]
        local_scores = {
            str(mem.id): _cosine(
                qvec, [v * idf[i] for i, v in enumerate(r.embedding or [])])
            for r, mem in local_docs
        }
        cos_rank.update({d: i + 1 for i, d in enumerate(
            sorted(local_scores, key=lambda d: -local_scores[d]))
            if local_scores[d] > 0})
    voyage_docs = [(r, mem) for r, mem in docs
                   if r.model == voyage_mod.VOYAGE_MODEL]
    if voyage_docs and voyage_mod.voyage_configured():
        try:
            vqvec = voyage_mod.embed_text(query, input_type="query")
        except Exception:  # noqa: BLE001 — BM25 still ranks these rows
            vqvec = None
        if vqvec is not None:
            voyage_scores = {
                str(mem.id): _cosine(vqvec, list(r.embedding or []))
                for r, mem in voyage_docs
                if len(r.embedding or []) == len(vqvec)
            }
            cos_rank.update({d: i + 1 for i, d in enumerate(
                sorted(voyage_scores, key=lambda d: -voyage_scores[d]))
                if voyage_scores[d] > 0})
    bm25_scores = _bm25_scores(query, docs)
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
            "embedding_model": emb_row.model,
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
