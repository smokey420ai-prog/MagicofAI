"""Voyage AI embeddings (free tier) for RAG/memory semantic search.

Wired Dec 19, 2026 at owner direction:
- ``POST https://api.voyageai.com/v1/embeddings`` with the owner's
  ``VOYAGE_API_KEY`` sent as a Bearer token (never returned to
  callers, never in error messages).
- Model ``voyage-3-lite`` (512 dimensions) — chosen for the free
  tier's generous token grant and small stored vectors; the model
  name is recorded on every ``memory_embeddings`` row so Voyage
  vectors are never mixed with the local TF-IDF space in
  ``core/rag.py``.

Free-tier honesty: the signup token grant is finite (published
Dec 2026: 200M free tokens for voyage-3-lite, then paid per
token — no paid usage is authorized by this build), and accounts
without a payment method are rate-limited hard (3 requests/min,
verified Dec 19, 2026 when rapid ingests returned 429). Repeat
texts/queries are cached in-process to stretch that budget, and
batching is supported for multi-document embeds. When the key
is absent or a call fails, RAG falls back to the local hashed
TF-IDF embedder and labels rows with that model instead; a
Voyage failure never blocks ingest or search. Activates ONLY
when ``VOYAGE_API_KEY`` is set.
"""
from __future__ import annotations

import hashlib
import json
import urllib.error
import urllib.request

from core.config import env_or_setting

VOYAGE_BASE = "https://api.voyageai.com/v1"
VOYAGE_MODEL = "voyage-3-lite"
VOYAGE_DIM = 512
VOYAGE_TIMEOUT_S = 20
# Voyage accepts large batches; keep requests modest so one call
# stays well inside the serverless time cap.
MAX_BATCH = 128

PROVIDER_NOTE = (
    "Semantic embeddings by Voyage AI (voyage-3-lite, 512-dim, "
    "free-tier token grant; finite). Documents embedded before "
    "the key was added keep their local TF-IDF vectors and are "
    "searched in their own space; re-ingesting a document "
    "upgrades it to Voyage. Local TF-IDF remains the fallback "
    "when Voyage is unconfigured or fails."
)


def voyage_configured() -> bool:
    """True only when the owner configured a Voyage API key."""
    return bool(env_or_setting("VOYAGE_API_KEY"))


# In-process cache: free-tier rate limit is 3 requests/min without
# a payment method, so repeat queries/documents must not re-spend.
_cache: dict[tuple[str, str], list[float]] = {}
_CACHE_MAX = 512


def _cache_key(text: str, input_type: str) -> tuple[str, str]:
    return (input_type, hashlib.sha256(text.encode("utf-8")).hexdigest())


def embed_texts(texts: list[str], input_type: str = "document") -> list[list[float]]:
    """Embed a batch of texts. Raises RuntimeError honestly on failure.

    ``input_type`` is ``"document"`` for stored text and ``"query"``
    for search queries (Voyage optimizes each side separately).
    """
    key = env_or_setting("VOYAGE_API_KEY")
    if not key:
        raise RuntimeError("Voyage AI is not configured (no VOYAGE_API_KEY)")
    clean = [t.strip() for t in texts]
    if not clean or any(not t for t in clean):
        raise RuntimeError("Voyage embedding needs non-empty text")
    if input_type not in ("document", "query"):
        raise RuntimeError("Voyage input_type must be 'document' or 'query'")
    results: list[list[float] | None] = [None] * len(clean)
    misses: list[int] = []
    for i, text in enumerate(clean):
        hit = _cache.get(_cache_key(text, input_type))
        if hit is not None:
            results[i] = list(hit)
        else:
            misses.append(i)
    if not misses:
        return [v for v in results if v is not None]
    fresh: list[list[float]] = []
    miss_texts = [clean[i] for i in misses]
    for start in range(0, len(miss_texts), MAX_BATCH):
        batch = miss_texts[start:start + MAX_BATCH]
        payload = json.dumps({
            "input": batch,
            "model": VOYAGE_MODEL,
            "input_type": input_type,
        }).encode("utf-8")
        req = urllib.request.Request(
            VOYAGE_BASE + "/embeddings",
            data=payload,
            headers={
                "Accept": "application/json",
                "Content-Type": "application/json",
                "Authorization": f"Bearer {key}",
                "User-Agent": "MagicOfAI/1.0",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=VOYAGE_TIMEOUT_S) as resp:
                data = json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            detail = ""
            try:
                body = json.loads(exc.read().decode("utf-8"))
                detail = str(body.get("detail") or body.get("message") or "")[:200]
            except Exception:  # noqa: BLE001 — error body is best-effort
                detail = ""
            if exc.code in (401, 403):
                raise RuntimeError(
                    f"Voyage AI rejected the API key (HTTP {exc.code}) — "
                    "the key is invalid or missing. No embedding was made."
                ) from exc
            if exc.code == 429:
                raise RuntimeError(
                    "Voyage AI rate limit / free-tier quota reached "
                    "(HTTP 429); no embedding was made and no paid "
                    "usage was bought."
                ) from exc
            raise RuntimeError(
                f"Voyage AI request failed: HTTP {exc.code}"
                + (f" ({detail})" if detail else "")
            ) from exc
        except urllib.error.URLError as exc:
            raise RuntimeError(f"Voyage AI request failed: {exc.reason}") from exc
        rows = data.get("data") or []
        rows = sorted(rows, key=lambda r: r.get("index", 0))
        batch_vectors = [list(r.get("embedding") or []) for r in rows]
        if len(batch_vectors) != len(batch) or any(
                len(v) != VOYAGE_DIM for v in batch_vectors):
            raise RuntimeError(
                "Voyage AI returned an unexpected embedding shape "
                f"({len(batch_vectors)} vectors for {len(batch)} texts); "
                "nothing was stored from this call."
            )
        fresh.extend(batch_vectors)
    for i, vector in zip(misses, fresh):
        if len(_cache) >= _CACHE_MAX:
            _cache.clear()
        _cache[_cache_key(clean[i], input_type)] = list(vector)
        results[i] = vector
    return [v for v in results if v is not None]


def embed_text(text: str, input_type: str = "document") -> list[float]:
    """Embed one text (document by default, or a search query)."""
    return embed_texts([text], input_type=input_type)[0]
