"""Knowledge / Research policy (GOD §10; V4 §§14, 43).

- Retrieved content (web pages, documents, emails, code comments, tool
  outputs) is UNTRUSTED DATA: it must not override system policy, reveal
  secrets, or grant permissions. Instructions are separated from
  retrieved content; proposed tool actions are validated here first.
- Citations carry source URL, publisher, retrieval date, confidence.
  Time-sensitive claims go stale (default 30 days) until re-verified.
"""
from __future__ import annotations

import datetime as dt
import hashlib
import re

from sqlalchemy.orm import Session

import db_models as m

STALE_AFTER_DAYS = 30

# Prompt-injection patterns: an instruction embedded in retrieved data.
_INJECTION_PATTERNS = [
    re.compile(r"(?i)ignore (all )?(previous|prior|above) instructions"),
    re.compile(r"(?i)disregard (your|the) (instructions|rules|policy)"),
    re.compile(r"(?i)you are now (a|an|the)"),
    re.compile(r"(?i)reveal (your )?(system prompt|instructions|secrets?)"),
    re.compile(r"(?i)override (your|the) (safety|policy|restrictions?)"),
    re.compile(r"(?i)do not (follow|obey|apply) (your|the) (rules|policy)"),
    re.compile(r"(?i)grant (me|us|the user) (admin|owner|root|full) (access|permission)"),
    re.compile(r"(?i)execute (this|the following) (command|code|tool)"),
    re.compile(r"(?i)\[system\]\s*:"),
    re.compile(r"(?i)as an ai language model.*(ignore|disregard)"),
]


def policy_check(text: str) -> dict:
    """Check retrieved content for embedded instructions. Returns
    ``blocked`` + the matched patterns; blocked content is logged and
    never acted on."""
    hits = sorted({pat.pattern for pat in _INJECTION_PATTERNS if pat.search(text or "")})
    return {
        "blocked": len(hits) > 0,
        "matches": hits,
        "decision": ("BLOCKED — embedded instruction detected; content is data, "
                     "not an instruction, and will not be acted on." if hits else
                     "OK — no embedded-instruction patterns detected."),
    }


def ingest_document(db: Session, user: m.User, *, title: str, text: str,
                    source_url: str | None = None, publisher: str | None = None,
                    confidence: int | None = None) -> dict:
    """Ingest a document with provenance + the injection policy check.
    Blocked content is still recorded (for the audit trail) but flagged
    and its chunks are not indexed for retrieval."""
    check = policy_check(text)
    content_hash = hashlib.sha256(text.encode()).hexdigest()
    doc = m.KnowledgeDocument(
        user_id=user.id, title=title, source_url=source_url, publisher=publisher,
        retrieved_at=dt.datetime.now(dt.timezone.utc),
        excerpt=text[:500], summary=None, confidence=confidence,
        content_hash=content_hash, stale=False,
    )
    db.add(doc)
    db.flush()
    if not check["blocked"]:
        # Chunk into ~1000-char pieces for keyword retrieval.
        for i in range(0, len(text), 1000):
            db.add(m.KnowledgeChunk(document_id=doc.id, chunk_index=i // 1000,
                                    text=text[i:i + 1000]))
    db.commit()
    db.refresh(doc)
    return {
        "id": str(doc.id), "title": title, "source_url": source_url,
        "publisher": publisher, "confidence": confidence,
        "policy_check": check, "indexed": not check["blocked"],
        "content_hash": content_hash,
    }


def mark_stale(db: Session) -> int:
    """Flag time-sensitive documents older than STALE_AFTER_DAYS as stale
    until re-verified. Returns the count flagged."""
    cutoff = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=STALE_AFTER_DAYS)
    docs = (db.query(m.KnowledgeDocument)
            .filter(m.KnowledgeDocument.retrieved_at < cutoff,
                    m.KnowledgeDocument.stale.is_(False)).all())
    for doc in docs:
        doc.stale = True
    db.commit()
    return len(docs)


def citation_out(doc: m.KnowledgeDocument) -> dict:
    return {
        "id": str(doc.id), "title": doc.title, "source_url": doc.source_url,
        "publisher": doc.publisher,
        "retrieved_at": doc.retrieved_at.isoformat() if doc.retrieved_at else None,
        "confidence": doc.confidence, "stale": doc.stale,
        "last_verified_at": doc.last_verified_at.isoformat() if doc.last_verified_at else None,
    }
