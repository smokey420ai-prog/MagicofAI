"""Magic of AI — FastAPI backend entrypoint.

Run from the repo root::

    PYTHONPATH=$REPO_ROOT/packages/db uvicorn main:app --app-dir apps/api --reload

or simply from inside ``apps/api`` (this module bootstraps ``sys.path`` so
``import db_models`` resolves to ``packages/db/db_models`` either way)::

    cd apps/api && uvicorn main:app --reload
"""

from __future__ import annotations

import os
import sys

# --- path bootstrap: make `db_models` (packages/db) importable -------------
_THIS_DIR = os.path.dirname(os.path.abspath(__file__))
_REPO_ROOT = os.path.abspath(os.path.join(_THIS_DIR, "..", ".."))
for _p in (_THIS_DIR, os.path.join(_REPO_ROOT, "packages", "db")):
    if _p not in sys.path:
        sys.path.insert(0, _p)
# ----------------------------------------------------------------------------

from contextlib import asynccontextmanager  # noqa: E402

from fastapi import FastAPI, Request  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402
from fastapi.middleware.gzip import GZipMiddleware  # noqa: E402
from fastapi.responses import JSONResponse  # noqa: E402

import db_models as m  # noqa: E402
from core.config import settings  # noqa: E402
from core.deps import SessionLocal, effective_env, init_db, is_explicit_local_dev, is_prod_or_serverless, maybe_seed, should_init_db  # noqa: E402
from core.tracing import CorrelationIdMiddleware  # noqa: E402
from routers import loot_progress, narration, realtime, royale, starphone, agent_factory, agent_org, planets, media_providers, brain_runtime, blueprint, companions, creator_commission, crypto_agents, credits, agents, analytics, assistant, auth, billing, brain, brain_learning, characters, cloudmine, code, consent, cost, cron, evals, feed, finance, free_ai, gateway, graph, keyforge, learning, makers, marketplace, mcp, music, mfa, n8n, news, nexus, owner, owner_assistant, pipeline, planning, promo, qwen, cerebras, kimi, rag, rd, rules, sap, search, self_repair, services, share, storage, studios, subscriptions, support, tools, theater, trading, tv_movie, users, v11, v11_gaps, vision, voice, wallpapers, weather, worlds  # noqa: E402
import ws  # noqa: E402


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Schema: local/dev keeps create_all-on-startup; in prod / on
    # Vercel serverless, Alembic migrations run at build time
    # (scripts/vercel_migrate.py), so cold starts skip create_all
    # unless INIT_DB_ON_STARTUP=true forces it.
    if should_init_db():
        init_db()
    # Demo seed only when SEED_DEMO=true (never in production: the
    # owner registers himself on the live site to set his password).
    result = maybe_seed()
    if result.get("seeded"):
        print(f"[startup] seeded demo data: {result}")
    # Brain Core 2-hour self-update cycle (in-process asyncio scheduler).
    # HONEST LIMIT: it runs only while the app is running — it cannot run
    # while the app is off. On serverless there is no long-lived process,
    # so the scheduler is not started in prod / on Vercel at all; cycles
    # there the trigger is Vercel Cron hitting GET /v1/cron/brain-cycle
    # (routers/cron.py, CRON_SECRET-protected; Hobby plan = daily tick).
    scheduler_started = False
    if not is_prod_or_serverless():
        try:
            from core import brain_cycle
            brain_cycle.start_cycle_scheduler(settings.OWNER_EMAIL)
            scheduler_started = True
        except Exception:
            pass
    yield
    if scheduler_started:
        try:
            from core import brain_cycle
            brain_cycle.stop_cycle_scheduler()
        except Exception:
            pass


def create_app() -> FastAPI:
    # User-facing OpenAPI title is "Magic of AI API". settings.APP_NAME
    # (core/config.py) still carries the legacy default and is not
    # overridden here — see the rebrand follow-up for config.py.
    # Debug never on in prod / on Vercel, even if DEBUG is left unset
    # (settings default is True for local dev).
    # Public API docs/schema are local-dev only. In production (and
    # whenever local dev was not explicitly opted into) /docs, /redoc
    # and /openapi.json do not exist, so owner-only surfaces (agents,
    # brain/cores, controls, financials, KeyForge) are not advertised
    # to outsiders. This changes docs exposure only; every API route
    # keeps working exactly as before.
    _docs_enabled = is_explicit_local_dev()
    app = FastAPI(title="Magic of AI API",
                  debug=settings.DEBUG and not is_prod_or_serverless(),
                  docs_url="/docs" if _docs_enabled else None,
                  redoc_url="/redoc" if _docs_enabled else None,
                  openapi_url="/openapi.json" if _docs_enabled else None,
                  lifespan=lifespan)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    # Correlation IDs on every response (V4 §17 / GOD §16).
    app.add_middleware(CorrelationIdMiddleware)
    # Cycle 3 speed: gzip large JSON (catalogs/plans) for direct API
    # clients; small responses untouched.
    app.add_middleware(GZipMiddleware, minimum_size=1024)

    @app.exception_handler(Exception)
    async def _honest_500(request: Request, exc: Exception):
        # Never leak stack traces/internals; honest, retryable message.
        return JSONResponse(status_code=500, content={
            "detail": "Something went wrong on our side. "
                      "Please try again in a moment."})

    # Security + Copyright core (#51): audit-log every 403 on an
    # owner-only surface (brain, R&D, agents, promo, finance, owner,
    # KeyForge). The user/role is resolved best-effort; a logging
    # failure never changes the response.
    _OWNER_ONLY_PREFIXES = ("/v1/brain", "/rd", "/agents", "/promo", "/finance", "/owner", "/v1/keyforge", "/n8n/owner", "/sap/owner")

    @app.middleware("http")
    async def _audit_owner_denials(request: Request, call_next):
        response = await call_next(request)
        if response.status_code == 403 and any(request.url.path.startswith(p) for p in _OWNER_ONLY_PREFIXES):
            try:
                from core import security
                db = SessionLocal()
                try:
                    user = None
                    try:
                        user = security.get_current_user(request, db)
                    except Exception:
                        user = None
                    db.add(m.AuditLog(
                        user_id=user.id if user else None, action="access_denied",
                        resource_type="owner_only", resource_id=request.url.path,
                        details={"path": request.url.path, "method": request.method},
                        status="failure"))
                    db.commit()
                finally:
                    db.close()
            except Exception:
                pass
        return response


    # Speed (epic pass): public catalog/pricing GETs are cacheable at
    # the edge for 60s (stale-while-revalidate 300s) — faster pages,
    # fewer cold function hits. Authenticated/personal data never cached.
    _CACHEABLE = ("/subscriptions/plans", "/health", "/characters/styles/presets",
                  "/characters/effects", "/v1/music/genres",
                  "/v1/planets/counts", "/v1/network/status")

    @app.middleware("http")
    async def _cache_public(request: Request, call_next):
        response = await call_next(request)
        if request.method == "GET" and request.url.path in _CACHEABLE \
                and response.status_code == 200:
            response.headers["Cache-Control"] = \
                "public, s-maxage=60, stale-while-revalidate=300"
        return response

    # REST routers
    app.include_router(auth.router)
    app.include_router(users.router)
    app.include_router(feed.router)
    app.include_router(assistant.router)
    app.include_router(studios.router)
    app.include_router(marketplace.router)
    app.include_router(billing.router)
    app.include_router(subscriptions.router)
    app.include_router(credits.router)
    app.include_router(creator_commission.router)
    app.include_router(gateway.router)
    app.include_router(characters.router)
    app.include_router(evals.router)
    app.include_router(cost.router)
    app.include_router(owner.router)
    app.include_router(owner_assistant.router)
    app.include_router(agent_org.router)
    app.include_router(rag.router)
    app.include_router(search.router)
    app.include_router(search.rec_router)
    app.include_router(graph.router)
    app.include_router(planning.router)
    app.include_router(analytics.router)
    app.include_router(rules.router)
    app.include_router(tools.router)
    app.include_router(agents.router)
    app.include_router(voice.router)
    app.include_router(companions.router)
    app.include_router(tv_movie.router)
    app.include_router(theater.router)
    app.include_router(vision.router)
    app.include_router(pipeline.router)
    app.include_router(rd.router)
    app.include_router(promo.router)
    app.include_router(finance.router)

    # V4 + PERSONAL GOD AI delta routers (all under /v1)
    app.include_router(nexus.router)
    app.include_router(keyforge.router)
    app.include_router(agent_factory.router)
    app.include_router(code.router)
    app.include_router(self_repair.router)
    app.include_router(cloudmine.router)
    app.include_router(trading.router)
    app.include_router(crypto_agents.router)
    app.include_router(services.router)
    app.include_router(learning.router)
    app.include_router(support.router)
    app.include_router(mfa.router)
    app.include_router(worlds.router)
    app.include_router(wallpapers.router)
    app.include_router(makers.router)
    app.include_router(music.router)
    app.include_router(weather.router)
    app.include_router(news.router)
    app.include_router(consent.router)
    app.include_router(v11.router)
    app.include_router(v11_gaps.router)
    app.include_router(brain.router)
    app.include_router(brain_runtime.router)  # user-facing brain runtime (/v1/runtime)
    app.include_router(cron.router)
    app.include_router(share.router)
    app.include_router(brain_learning.router)
    app.include_router(blueprint.router)
    app.include_router(mcp.router)
    app.include_router(storage.router)
    app.include_router(n8n.router)
    app.include_router(sap.router)
    app.include_router(free_ai.router)
    app.include_router(planets.router)
    app.include_router(starphone.router)
    app.include_router(royale.router)
    app.include_router(loot_progress.router)  # v41 loot/story
    app.include_router(realtime.router)  # v42 Starstream (Apinator, env-gated)
    app.include_router(narration.router)  # v42 Lunachapter narration (Rewind, env-gated)
    app.include_router(planets.network_router)
    app.include_router(media_providers.router)
    app.include_router(qwen.router)
    app.include_router(cerebras.router)
    app.include_router(kimi.router)

    # WebSocket routes
    app.include_router(ws.router)

    @app.get("/health", tags=["system"])
    def health():
        # Effective env: prod whenever Vercel/serverless/prod
        # indicators are present, even if ENV was left as dev.
        return {"status": "ok", "env": effective_env()}

    return app


app = create_app()
