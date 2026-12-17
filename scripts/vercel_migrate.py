"""Vercel build step for the Magic of AI API project.

Runs after dependencies are installed, before deploy (see
``[tool.vercel.scripts] build`` in the root ``pyproject.toml``), with
the project's environment variables available.

What it does, in order:

1. Alembic ``upgrade head`` against ``DATABASE_URL`` (Neon in prod).
   A migration error fails the build loudly (non-zero exit) so a
   broken schema never deploys silently.
2. Idempotent production seed WITHOUT any users: the 8 marketplace
   products, the 6 feature flags, the platform system settings, and
   the 6 built-in agents. Existing rows (matched by name / key /
   role_key) are left untouched, so re-running on every deploy never
   duplicates rows and never resets owner-changed settings.

Deliberately NOT seeded: users of any kind. There is no passwordless
owner or demo account in production — the owner registers himself on
the live site with his own password (auth register grants role
``owner`` to the owner email), and the 21-avatar roster is seeded
idempotently at that moment. Product ``sales_count`` is 0 and
``rating`` is NULL: no fake sales or ratings on a fresh storefront.

``DATABASE_URL`` is never printed. If it is missing the build fails
(so a misconfigured project is noticed immediately); a sqlite URL is
accepted only outside Vercel, for local testing.
"""

from __future__ import annotations

import os
import re
import sqlite3
import sys
import uuid
from decimal import Decimal

_REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
for _p in (os.path.join(_REPO_ROOT, "packages", "db"), os.path.join(_REPO_ROOT, "apps", "api")):
    if _p not in sys.path:
        sys.path.insert(0, _p)


def _redact(text: str, secret_url: str) -> str:
    """Strip the database URL (and any postgres URL) from error text."""
    if secret_url:
        text = text.replace(secret_url, "<DATABASE_URL>")
    return re.sub(r"postgres(?:ql)?(?:\+\w+)?://\S+", "<DATABASE_URL>", text)


def _normalize_database_url(url: str) -> str:
    """Force psycopg (v3) for bare Postgres URLs (SQLAlchemy would
    otherwise pick psycopg2, which is not installed). Mirrors
    core/deps.py normalize_database_url."""
    for prefix in ("postgresql://", "postgres://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix):]
    return url


# --- production seed data (mirrors db_models.seed.seed_demo, honest) -------
# Same 8 products (name / category / price / description) as the demo
# seed, but sales_count=0 and rating=None: nothing has sold yet.
PRODUCT_ROWS = [
    ("Nebula Character Pack", "Characters", 29,
     "12 sci-fi characters with full backstories, dialogue packs and expressions."),
    ("Velvet Voice — Female", "Voices", 19,
     "Warm cinematic female voice. 4 tones, 32 languages."),
    ("Galaxy Avatar Bundle", "Avatar Packs", 39,
     "25 cosmic avatar skins + animated idle loops."),
    ("Neon City Backgrounds", "Backgrounds", 14,
     "40 ultra-wide neon cityscapes, 8K, commercial license."),
    ("Viral Shorts Templates", "Templates", 24,
     "60 hook-tested short-form templates with captions & timing."),
    ("Oracle Voice — Male", "Voices", 19,
     "Deep narrator voice. Ideal for audiobooks & docs."),
    ("Fantasy Realms Pack", "Characters", 34,
     "10 fantasy heroes with quests, lore and companion dialogue."),
    ("Studio Lighting LUTs", "Templates", 12,
     "35 cinematic color grades for AI-generated video."),
]

FLAG_ROWS = [
    ("voice_pipeline_v2", True, "Next-gen TTS with lower latency"),
    ("video_studio_beta", False, "Phase 3 video generation for 5% of users"),
    ("social_feed_ranking_v3", True, "New relevance model for Home feed"),
    ("user_seller_accounts", False, "Marketplace selling (deferred to later phase)"),
    ("mandatory_owner_mfa", True, "Require MFA on all owner sessions"),
    ("tv_app", False, "Big-screen experience (later phase)"),
]

# Keys match the demo seed; platform_name carries the current brand.
# plan_price = Starter $5/mo, plan_price_creator = Creator $10/mo,
# trial_days = 7 (owner direction Dec 16, 2026). Pricing unchanged.
SETTING_ROWS = [
    ("platform_name", "Magic of AI"),
    ("trial_days", 7),
    ("plan_price", 5),
    ("plan_price_creator", 10),
    ("signup_open", True),
    ("maintenance", False),
]

AGENT_ROWS = [
    ("Ops Orchestrator", "ops-orchestrator", "Task routing & scheduling", True,
     {"tools": ["scheduler", "feature_flags"]}),
    ("Sentinel", "moderator", "Content moderation", True,
     {"tools": ["flagging", "review_queue"], "auto_flag": True}),
    ("Growth Analyst", "growth-analyst", "Metrics & experiments", True,
     {"tools": ["analytics", "experiments"]}),
    ("Concierge", "support", "User support triage", False,
     {"tools": ["helpdesk", "macros"]}),
    ("Ledger Keeper", "revenue-analyst", "Revenue reconciliation", True,
     {"tools": ["ledger", "stripe"]}),
    ("Studio Hand", "content-creator", "Render queue management", True,
     {"tools": ["render_queue", "studios"]}),
]


def run_migrations(database_url: str) -> None:
    from alembic import command
    from alembic.config import Config

    db_pkg = os.path.join(_REPO_ROOT, "packages", "db")
    cfg = Config(os.path.join(db_pkg, "alembic.ini"))
    # alembic.ini's script_location is relative; pin it absolute so the
    # build works from any cwd. env.py reads DATABASE_URL from the
    # environment first (load_dotenv there does not override it).
    cfg.set_main_option("script_location", os.path.join(db_pkg, "alembic"))
    os.environ["DATABASE_URL"] = database_url
    command.upgrade(cfg, "head")


def seed_production(database_url: str) -> dict:
    from sqlalchemy import create_engine, inspect, text
    from sqlalchemy.dialects.postgresql import UUID as PG_UUID
    from sqlalchemy.ext.compiler import compiles
    from sqlalchemy.orm import Session

    import db_models as m

    is_sqlite = database_url.startswith("sqlite")
    if is_sqlite:
        # Same sqlite UUID adaptation as apps/api/core/deps.py, so the
        # seed also works against a local throwaway sqlite file.
        @compiles(PG_UUID, "sqlite")
        def _pg_uuid_sqlite(element, compiler, **kw):  # noqa: ANN001, ANN202
            return "CHAR(32)"

        sqlite3.register_adapter(uuid.UUID, lambda u: u.hex)

    engine_kwargs: dict = {"future": True}
    if is_sqlite:
        engine_kwargs["connect_args"] = {"check_same_thread": False}
    else:
        engine_kwargs.update(pool_pre_ping=True, pool_size=2,
                             max_overflow=2, pool_recycle=300)
    engine = create_engine(database_url, **engine_kwargs)
    try:
        added = {"products": 0, "feature_flags": 0, "system_settings": 0, "agents": 0}
        with Session(engine) as db:
            existing_products = {p.name for p in db.query(m.Product).all()}
            for name, category, price, description in PRODUCT_ROWS:
                if name in existing_products:
                    continue
                db.add(m.Product(
                    name=name, category=category, description=description,
                    price=Decimal(price), rating=None, sales_count=0,
                    status="active"))
                added["products"] += 1

            existing_flags = {f.key for f in db.query(m.FeatureFlag).all()}
            for key, enabled, description in FLAG_ROWS:
                if key in existing_flags:
                    continue
                db.add(m.FeatureFlag(key=key, enabled=enabled, description=description))
                added["feature_flags"] += 1

            existing_settings = {s.key for s in db.query(m.SystemSetting).all()}
            for key, value in SETTING_ROWS:
                if key in existing_settings:
                    continue
                db.add(m.SystemSetting(key=key, value=value))
                added["system_settings"] += 1

            existing_agents = {a.role_key for a in db.query(m.Agent).all()}
            for name, role_key, description, active, caps in AGENT_ROWS:
                if role_key in existing_agents:
                    continue
                db.add(m.Agent(
                    name=name, role_key=role_key, description=description,
                    status="running" if active else "paused", is_active=active,
                    capabilities=caps, last_activity=None))
                added["agents"] += 1

            db.commit()
            totals = {
                "products": db.query(m.Product).count(),
                "feature_flags": db.query(m.FeatureFlag).count(),
                "system_settings": db.query(m.SystemSetting).count(),
                "agents": db.query(m.Agent).count(),
                # Reported, never seeded: must be 0 on a fresh prod DB
                # until the owner registers himself.
                "users": db.query(m.User).count(),
            }
        with engine.connect() as conn:
            table_count = len(inspect(engine).get_table_names())
            current = conn.execute(
                text("SELECT version_num FROM alembic_version")).scalar()
        return {"added": added, "totals": totals,
                "table_count": table_count, "alembic_current": current}
    finally:
        engine.dispose()


def alembic_head() -> str:
    from alembic.config import Config
    from alembic.script import ScriptDirectory

    db_pkg = os.path.join(_REPO_ROOT, "packages", "db")
    cfg = Config(os.path.join(db_pkg, "alembic.ini"))
    cfg.set_main_option("script_location", os.path.join(db_pkg, "alembic"))
    heads = ScriptDirectory.from_config(cfg).get_heads()
    return heads[0] if len(heads) == 1 else ",".join(heads)


def main() -> int:
    raw_url = (os.environ.get("DATABASE_URL") or "").strip()
    if not raw_url:
        print("[vercel_migrate] ERROR: DATABASE_URL is not set; "
              "refusing to deploy without migrations.", file=sys.stderr)
        return 1
    if raw_url.startswith("sqlite") and os.environ.get("VERCEL"):
        print("[vercel_migrate] ERROR: DATABASE_URL is sqlite on Vercel; "
              "production must point at Neon Postgres.", file=sys.stderr)
        return 1
    database_url = _normalize_database_url(raw_url)
    try:
        run_migrations(database_url)
        result = seed_production(database_url)
        head = alembic_head()
    except Exception as exc:  # noqa: BLE001 - fail the build loudly
        print(f"[vercel_migrate] ERROR: {type(exc).__name__}: "
              f"{_redact(str(exc), raw_url)}", file=sys.stderr)
        return 1
    print(f"[vercel_migrate] migrations ok: alembic current="
          f"{result['alembic_current']} head={head} "
          f"tables={result['table_count']}")
    print(f"[vercel_migrate] production seed added={result['added']} "
          f"totals={result['totals']} (users are never seeded)")
    if result["alembic_current"] != head:
        print("[vercel_migrate] ERROR: database is not at alembic head.",
              file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
