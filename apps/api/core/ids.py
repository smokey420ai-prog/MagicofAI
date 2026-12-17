"""UUID helpers.

The canonical ``db_models`` use PostgreSQL UUID primary keys everywhere.
This backend also runs on sqlite for local dev (see ``core.deps``), where
UUIDs are stored as 32-char hex. In Python they are always ``uuid.UUID``
objects on both backends — normalize with :func:`as_uuid` at trust
boundaries (path params, token subjects, dev headers).
"""

from __future__ import annotations

import uuid


def as_uuid(value: str | uuid.UUID) -> uuid.UUID:
    """Coerce ``value`` to a ``uuid.UUID`` (raises ValueError if malformed)."""
    if isinstance(value, uuid.UUID):
        return value
    return uuid.UUID(str(value).strip())


def uuid_str(value: str | uuid.UUID | None) -> str | None:
    """Render a UUID-ish value as a canonical string for JSON/tokens."""
    if value is None:
        return None
    return str(value)
