"""Correlation IDs + idempotency helpers for the /v1 API surface.

- Every response carries ``X-Correlation-Id`` (client-supplied or
  generated). The value is also available to request handlers via
  :func:`get_correlation_id` for structured, secret-redacted logging.
- Idempotency keys (``Idempotency-Key`` header or body field) make
  retryable creates safe: NEXUS jobs and service orders store the key
  and return the existing row on a duplicate submit.
"""
from __future__ import annotations

import contextvars
import secrets
import uuid

from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware

CORRELATION_ID_CTX: contextvars.ContextVar[str | None] = contextvars.ContextVar(
    "correlation_id", default=None
)


def get_correlation_id() -> str | None:
    return CORRELATION_ID_CTX.get()


def new_correlation_id() -> str:
    return uuid.uuid4().hex


class CorrelationIdMiddleware(BaseHTTPMiddleware):
    """Echo/propagate ``X-Correlation-Id`` on every response."""

    async def dispatch(self, request: Request, call_next):  # noqa: ANN001, ANN202
        cid = request.headers.get("X-Correlation-Id") or new_correlation_id()
        CORRELATION_ID_CTX.set(cid)
        response = await call_next(request)
        response.headers["X-Correlation-Id"] = cid
        return response


def idempotency_key_from(request: Request, body_key: str | None = None) -> str:
    """Prefer the ``Idempotency-Key`` header; fall back to a body field;
    otherwise mint a fresh key (no dedup for that call)."""
    header = request.headers.get("Idempotency-Key")
    if header:
        return header.strip()
    if body_key:
        return body_key.strip()
    return f"auto-{secrets.token_hex(8)}"
