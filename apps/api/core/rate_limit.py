"""Simple free auth rate limiting — in-memory sliding windows.

No external service, no schema change, no cost. Buckets are keyed by
a hash of (action, scope, identifier) so raw emails/IPs are not kept
in the store. Honest limit: on serverless each warm instance has its
own counters, so this blunts brute force / credential stuffing per
instance rather than enforcing a global quota; the per-email buckets
still cap guessing against any one account from a given instance,
and password hashing (scrypt) remains the primary cost barrier.

Callers check ``exceeded`` before the attempt and ``record`` the
attempts that count (e.g. failed logins), or use ``enforce`` to
record-and-check in one step (register / password-reset requests).
A limited caller gets an honest 429 with ``Retry-After``.
"""

from __future__ import annotations

import hashlib
import threading
import time
from collections import deque

from fastapi import HTTPException, Request

_LOCK = threading.Lock()
_BUCKETS: dict[str, deque[float]] = {}
_MAX_BUCKETS = 50_000  # hard cap so the store itself cannot grow unbounded


def _key(action: str, scope: str, identifier: str) -> str:
    digest = hashlib.sha256(f"{action}|{scope}|{identifier}".encode()).hexdigest()
    return digest


def client_ip(request: Request) -> str:
    """Best-effort client IP. X-Forwarded-For is only trusted when a
    platform proxy is in front (prod/serverless, where the platform
    sets it); the per-email buckets do not depend on IP at all, so
    spoofing the header cannot lift the per-account cap."""
    from core.deps import is_prod_or_serverless

    if is_prod_or_serverless():
        forwarded = request.headers.get("x-forwarded-for", "")
        if forwarded:
            return forwarded.split(",")[0].strip() or "unknown"
    return request.client.host if request.client else "unknown"


def _prune(bucket: deque[float], window_s: float, now: float) -> None:
    cutoff = now - window_s
    while bucket and bucket[0] <= cutoff:
        bucket.popleft()


def _retry_after(bucket: deque[float], window_s: float, now: float) -> int:
    if not bucket:
        return 1
    return max(1, int(bucket[0] + window_s - now) + 1)


def _raise_429(retry_after: int) -> None:
    raise HTTPException(
        status_code=429,
        detail="Too many attempts. Please wait and try again.",
        headers={"Retry-After": str(retry_after)},
    )


def exceeded(action: str, scope: str, identifier: str, *, limit: int,
             window_s: float) -> int | None:
    """Retry-After seconds if this bucket is already at its limit,
    else None. Does not record an attempt."""
    now = time.monotonic()
    with _LOCK:
        bucket = _BUCKETS.get(_key(action, scope, identifier))
        if not bucket:
            return None
        _prune(bucket, window_s, now)
        if len(bucket) >= limit:
            return _retry_after(bucket, window_s, now)
        return None


def check(action: str, scope: str, identifier: str, *, limit: int,
          window_s: float) -> None:
    """Raise honest 429 if the bucket is at its limit (no recording)."""
    retry = exceeded(action, scope, identifier, limit=limit, window_s=window_s)
    if retry is not None:
        _raise_429(retry)


def record(action: str, scope: str, identifier: str, *, window_s: float) -> None:
    now = time.monotonic()
    with _LOCK:
        if len(_BUCKETS) >= _MAX_BUCKETS:
            # Drop expired/empty buckets first; if still full, drop the
            # oldest-inserted bucket rather than growing without bound.
            for key in [k for k, b in _BUCKETS.items() if not b]:
                del _BUCKETS[key]
            while len(_BUCKETS) >= _MAX_BUCKETS:
                _BUCKETS.pop(next(iter(_BUCKETS)))
        bucket = _BUCKETS.setdefault(_key(action, scope, identifier), deque())
        _prune(bucket, window_s, now)
        bucket.append(now)


def enforce(action: str, scope: str, identifier: str, *, limit: int,
            window_s: float) -> None:
    """Record this attempt, raising 429 once the limit is exceeded.
    The attempt that crosses the limit is rejected, not processed."""
    check(action, scope, identifier, limit=limit, window_s=window_s)
    record(action, scope, identifier, window_s=window_s)


def clear(action: str, scope: str, identifier: str) -> None:
    with _LOCK:
        _BUCKETS.pop(_key(action, scope, identifier), None)


def reset_all() -> None:
    """Test helper: drop every bucket."""
    with _LOCK:
        _BUCKETS.clear()
