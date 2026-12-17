"""Database engine / session wiring.

Sync SQLAlchemy for simplicity. sqlite is the local-dev default
(``check_same_thread=False`` so BackgroundTasks threads can write);
any Postgres URL works via env var without code changes.

The canonical ``db_models`` use ``postgresql.UUID`` primary keys. Postgres
handles those natively; on sqlite we compile them to ``CHAR(32)`` and adapt
``uuid.UUID`` <-> hex strings, so the same models run on both backends.
In Python, UUID attributes are always ``uuid.UUID`` objects either way.

Serverless (Vercel + Neon): Postgres engines use a small pool with
pre-ping and recycling so frozen/thawed function instances do not hand
out dead connections and many concurrent instances do not exhaust
Neon's connection limit (use Neon's pooled connection string in prod).
"""

from __future__ import annotations

import os
import sqlite3
import uuid

from sqlalchemy import create_engine
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.orm import Session, sessionmaker

import db_models as m

from .config import settings


@compiles(PG_UUID, "sqlite")
def _pg_uuid_sqlite(element, compiler, **kw):  # noqa: ANN001, ANN202
    # PG UUID bind processor emits value.hex (32 chars) on non-native dialects.
    return "CHAR(32)"


if settings.is_sqlite:
    sqlite3.register_adapter(uuid.UUID, lambda u: u.hex)


def normalize_database_url(url: str) -> str:
    """Force the psycopg (v3) driver for plain Postgres URLs.

    SQLAlchemy maps a bare ``postgresql://`` URL to psycopg2, which is
    not installed; Neon/Vercel integrations hand out bare URLs, while
    the repo .env already carries ``postgresql+psycopg://``. Normalise
    so either form works. sqlite and explicit-driver URLs pass through.
    """
    for prefix in ("postgresql://", "postgres://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix):]
    return url


def is_prod_or_serverless() -> bool:
    """True in production or on Vercel (VERCEL=1 is set in build and
    function environments). Gates the in-process scheduler and
    create_all-on-startup, neither of which belongs on serverless."""
    return settings.ENV == "prod" or bool(os.environ.get("VERCEL"))


def should_init_db() -> bool:
    """Whether lifespan should run create_all. INIT_DB_ON_STARTUP
    true/false wins; unset = on outside prod, off in prod/Vercel
    (Alembic migrations run at build time there)."""
    raw = (os.environ.get("INIT_DB_ON_STARTUP") or settings.INIT_DB_ON_STARTUP or "").strip().lower()
    if raw in ("true", "1", "yes"):
        return True
    if raw in ("false", "0", "no"):
        return False
    return not is_prod_or_serverless()


_connect_args = {"check_same_thread": False} if settings.is_sqlite else {}
_engine_kwargs: dict = {"connect_args": _connect_args, "future": True}
if not settings.is_sqlite:
    # Serverless/Neon-friendly pool: tiny per-instance pool, verify
    # connections on checkout (instances freeze between requests),
    # recycle before Neon closes idle connections.
    _engine_kwargs.update(
        pool_pre_ping=True, pool_size=2, max_overflow=2, pool_recycle=300
    )

engine = create_engine(normalize_database_url(settings.DATABASE_URL), **_engine_kwargs)
SessionLocal = sessionmaker(bind=engine, class_=Session, expire_on_commit=False, autoflush=False)


def get_db() -> Session:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_user_by_email(db: Session, email: str) -> m.User | None:
    """Read-only user lookup by email (used by the 2-hour core-update and
    24-hour app-upgrade schedulers in ``core/brain_cycle.py``). Returns
    None when no such user exists; never creates or modifies rows."""
    return db.query(m.User).filter(m.User.email == email).first()


def init_db() -> None:
    m.Base.metadata.create_all(bind=engine)


def maybe_seed() -> dict:
    """Seed demo data on startup when SEED_DEMO=true and tables are empty.

    The 21-avatar roster is seeded idempotently on every startup with
    SEED_DEMO=true, even when the demo users already exist — so an
    existing database still gains the roster rows (``seed_demo`` itself
    still skips when users exist).
    """
    if not settings.SEED_DEMO:
        return {"seeded": False, "reason": "SEED_DEMO not set"}
    db = SessionLocal()
    try:
        result = m.seed_demo(db, owner_email=settings.OWNER_EMAIL)
        result["roster"] = m.seed_roster(db, owner_email=settings.OWNER_EMAIL)
        return result
    finally:
        db.close()
