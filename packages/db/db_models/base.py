"""Shared SQLAlchemy 2.0 typed declarative base for AI Creator of Life."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy.orm import DeclarativeBase


def utcnow() -> datetime:
    """Timezone-aware UTC now, used as the Python-side default for timestamps."""
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    """Root declarative base. All models inherit from this; Alembic targets
    ``Base.metadata`` as its autogenerate target."""

    def __repr__(self) -> str:  # pragma: no cover - debugging helper
        pk = getattr(self, "id", None)
        return f"<{type(self).__name__}(id={pk})>"


UUID_DEFAULT = uuid.uuid4
