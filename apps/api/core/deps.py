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


_PROD_ENV_NAMES = {"prod", "production", "staging", "stage", "preview"}
_LOCAL_ENV_NAMES = {"dev", "development", "local", "test", "testing"}
# Platform indicators that mean "this process is publicly hosted",
# whatever ENV claims. Vercel sets VERCEL/VERCEL_ENV/VERCEL_URL in
# build and function environments (preview deployments included —
# they are public URLs, so they fail closed too).
_SERVERLESS_ENV_VARS = (
    "VERCEL", "VERCEL_ENV", "VERCEL_URL", "VERCEL_REGION",
    "AWS_LAMBDA_FUNCTION_NAME", "AWS_EXECUTION_ENV",
    "FUNCTION_TARGET", "K_SERVICE", "NETLIFY", "RENDER",
    "FLY_APP_NAME", "RAILWAY_ENVIRONMENT", "DYNO",
)

# Placeholder signing keys that must never sign real sessions.
_INSECURE_SECRET_KEYS = {
    "", "dev-secret-key-change-me", "change-me-to-a-long-random-string",
    "change-me", "secret", "dev-secret",
}


def _env_names() -> set[str]:
    """ENV values from every source (process env + settings/.env).

    Either source saying prod wins (fail-closed): a stray ENV=dev in
    one place cannot override a prod value in the other."""
    names = set()
    for raw in (os.environ.get("ENV"), os.environ.get("APP_ENV"), settings.ENV):
        if raw and raw.strip():
            names.add(raw.strip().lower())
    return names


def is_prod_or_serverless() -> bool:
    """True in production/staging or on any hosted/serverless platform
    (Vercel included), regardless of a stray ENV=dev. Gates demo and
    header auth, Stripe mocks, secure cookies, the in-process
    scheduler, and create_all-on-startup."""
    if _env_names() & _PROD_ENV_NAMES:
        return True
    return any((os.environ.get(name) or "").strip() for name in _SERVERLESS_ENV_VARS)


def is_explicit_local_dev() -> bool:
    """True ONLY when local dev was explicitly opted into
    (ENV=dev|local|test via env or .env) and no prod/serverless
    indicator is present. Unset ENV defaults to prod in config, so
    this is False by default — demo/header identity and Stripe mocks
    stay off unless a developer deliberately turns them on locally."""
    if is_prod_or_serverless():
        return False
    return bool(_env_names() & _LOCAL_ENV_NAMES)


def effective_env() -> str:
    """Honest environment label for /health: prod whenever any
    prod/serverless indicator is present, even if ENV says dev."""
    if is_prod_or_serverless():
        return "prod"
    names = _env_names() & _LOCAL_ENV_NAMES
    return sorted(names)[0] if names else "prod"


def _explicit_flag(name: str) -> bool:
    """True only for an explicit true/1/yes in process env or settings."""
    raw = (os.environ.get(name) or getattr(settings, name, "") or "").strip().lower()
    return raw in ("true", "1", "yes")


def stripe_mock_enabled() -> bool:
    """Stripe mock checkout/unsigned webhook/mock portal: explicit
    STRIPE_MOCK_ENABLED=true AND explicit local dev. Impossible on
    Vercel/serverless/prod even if the flag is set there."""
    return _explicit_flag("STRIPE_MOCK_ENABLED") and is_explicit_local_dev()


def insecure_default_secret() -> bool:
    """True when prod/serverless would sign tokens with a known
    placeholder SECRET_KEY. Callers fail closed (no token issue or
    acceptance) instead of letting anyone forge a session."""
    if not is_prod_or_serverless():
        return False
    return (settings.SECRET_KEY or "").strip() in _INSECURE_SECRET_KEYS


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


_connect_args = ({"check_same_thread": False} if settings.is_sqlite
                 # psycopg: fail a dead Neon connect in 10s, not the
                 # OS default, inside the 60s function cap.
                 else {"connect_timeout": 10})
_engine_kwargs: dict = {"connect_args": _connect_args, "future": True}
if not settings.is_sqlite:
    # Serverless/Neon-friendly pool: tiny per-instance pool, verify
    # connections on checkout (instances freeze between requests),
    # recycle before Neon closes idle connections. v41: pool_timeout
    # 10s (was SQLAlchemy default 30s) so a saturated pool fails fast
    # and retryable instead of eating half the 60s function budget.
    # Prod DATABASE_URL should be Neon's POOLED connection string
    # (the "-pooler" host) so many function instances share PgBouncer
    # instead of exhausting direct connections — config name only,
    # value lives in Vercel env, never in code.
    _engine_kwargs.update(
        pool_pre_ping=True, pool_size=2, max_overflow=2,
        pool_recycle=300, pool_timeout=10,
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
    if is_prod_or_serverless():
        # Demo users must never be seeded into a public deployment,
        # even if SEED_DEMO is left on in the platform env.
        return {"seeded": False, "reason": "SEED_DEMO ignored in prod/serverless"}
    db = SessionLocal()
    try:
        result = m.seed_demo(db, owner_email=settings.OWNER_EMAIL)
        result["roster"] = m.seed_roster(db, owner_email=settings.OWNER_EMAIL)
        return result
    finally:
        db.close()
