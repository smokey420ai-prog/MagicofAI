"""Shared schema helpers."""

from typing import Annotated

from pydantic import BeforeValidator

# Canonical db_models use UUID primary keys; the API surface exposes them as
# strings. Coerces uuid.UUID -> str on both sqlite and Postgres.
UUIDStr = Annotated[str, BeforeValidator(lambda v: str(v) if v is not None else v)]
