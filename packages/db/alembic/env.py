"""Alembic environment for the AI Creator of Life database package.

The database URL is resolved from the ``DATABASE_URL`` environment variable
(first choice) or the ``sqlalchemy.url`` in ``alembic.ini`` (fallback).
``.env`` files are loaded when python-dotenv is available.
"""

from __future__ import annotations

import os
import sys
from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool

# packages/db is the alembic "here"; db_models lives next to it.
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

try:  # optional: load .env for local development
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:  # pragma: no cover
    pass

from db_models import Base  # noqa: E402

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

db_url = os.environ.get("DATABASE_URL") or config.get_main_option("sqlalchemy.url")
config.set_main_option("sqlalchemy.url", db_url)

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    """Run migrations in 'offline' mode."""
    context.configure(
        url=db_url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def _ensure_version_table(connection) -> None:
    """Pre-create ``alembic_version`` with a wide ``version_num`` column.

    Alembic's default version table is VARCHAR(32), but revision
    ``0003_intelligence_projects_agent_runs`` is 37 chars, so a stock
    ``alembic upgrade head`` fails on Postgres with
    ``StringDataRightTruncation`` (SQLite never enforced the length, which
    is why this only surfaces on Postgres). Alembic reuses an existing
    version table as-is, so creating it first — and widening it if it
    already exists from a partial run — makes upgrades work on any fresh
    Postgres (local or Neon) with no manual steps.
    """
    from sqlalchemy import text

    connection.execute(
        text(
            "CREATE TABLE IF NOT EXISTS alembic_version ("
            "version_num VARCHAR(255) NOT NULL, "
            "CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num))"
        )
    )
    # The widening ALTER is Postgres-only syntax: SQLite rejects
    # "ALTER COLUMN ... TYPE" outright, and SQLite never enforces the
    # VARCHAR length anyway, so the CREATE above is already wide enough
    # there. (Dec 10, 2026: this unconditionally ran on every dialect and
    # broke `alembic upgrade head` on any fresh SQLite database.)
    if connection.dialect.name == "postgresql":
        connection.execute(
            text(
                "ALTER TABLE alembic_version "
                "ALTER COLUMN version_num TYPE VARCHAR(255)"
            )
        )
    connection.commit()


def run_migrations_online() -> None:
    """Run migrations in 'online' mode."""
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    with connectable.connect() as connection:
        _ensure_version_table(connection)
        context.configure(connection=connection, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
