"""Model gateway router (Part XIV §69–§70, §74).

POST /gateway/jobs routes one job through the gateway (tier gate,
budget/quota guardrails, smart routing across real providers then the
stub fallback chain, per-job cost ledger, §72 acceptance checks).
POST /gateway/text is the text-generation job path. Provider/routing/
health surfaces (GET /gateway/providers/status, GET /gateway/providers,
GET /gateway/routes, POST /gateway/providers/{provider}/health) are
OWNER-ONLY: which providers are configured, how jobs route, and live
probes are internal operations detail, invisible to regular users.
With no provider credentials configured every job returns an
honestly-labelled stub result.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

import db_models as m

from core import acceptance, free_models, gateway, providers
from core.deps import get_db
from core.security import get_current_user, require_owner
from schemas.gateway import (
    AcceptanceCheckIn,
    AcceptanceCheckOut,
    GatewayJobIn,
    GatewayJobOut,
    ProviderHealthOut,
    ProviderOut,
    ProviderStatusOut,
    ProviderUsageOut,
    RouteOut,
    TextJobIn,
)

router = APIRouter(prefix="/gateway", tags=["gateway"])


@router.post("/jobs", response_model=GatewayJobOut)
def submit_job(payload: GatewayJobIn, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    try:
        result = gateway.route_job(
            db,
            user,
            job_type=payload.job_type,
            tier=payload.tier,
            prompt=payload.prompt,
            project_id=payload.project_id,
            studio=payload.studio,
            acceptance_evidence=payload.acceptance_evidence,
            voice_clone=payload.voice_clone,
        )
    except gateway.GatewayError as exc:
        raise gateway.to_http_error(exc)
    return result


@router.post("/text", response_model=GatewayJobOut)
def submit_text_job(payload: TextJobIn, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Text-generation job path through the gateway: real when a text
    provider is configured (OpenAI/Gemini/OpenRouter/NVIDIA NIM/HF/Ollama), stub otherwise."""
    try:
        result = gateway.route_job(
            db,
            user,
            job_type="chat",
            tier=payload.tier,
            prompt=payload.prompt,
            project_id=payload.project_id,
            studio=payload.studio,
            voice_clone=payload.voice_clone,
        )
    except gateway.GatewayError as exc:
        raise gateway.to_http_error(exc)
    return result


@router.get("/providers/status", response_model=list[ProviderStatusOut])
def provider_status(user: m.User = Depends(require_owner)):
    """Which providers are configured — booleans + model names only.
    API key values are never returned."""
    return [ProviderStatusOut(**s) for s in providers.provider_status()]


@router.post("/providers/{provider}/health", response_model=ProviderHealthOut)
def provider_health(provider: str, user: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """Live health probe for one provider; records a health-check row."""
    if provider not in providers.ADAPTERS:
        raise HTTPException(status_code=404, detail=f"Unknown provider '{provider}'; "
                            f"must be one of {sorted(providers.ADAPTERS)}")
    result = providers.health_check(provider)
    db.add(m.ProviderHealthCheck(
        provider_connection_id=None,
        provider=provider,
        status="ok" if result["ok"] else "down",
        latency_ms=result["latency_ms"],
        detail=result["detail"],
    ))
    db.commit()
    return ProviderHealthOut(**result)


@router.get("/routes", response_model=list[RouteOut])
def list_routes(
    job_type: str | None = None,
    tier: str | None = None,
    user: m.User = Depends(require_owner),
    db: Session = Depends(get_db),
):
    gateway.ensure_default_routes(db)
    query = db.query(m.ModelRoutingPolicy).filter(m.ModelRoutingPolicy.is_active.is_(True))
    if job_type:
        query = query.filter(m.ModelRoutingPolicy.job_type == job_type)
    if tier:
        query = query.filter(m.ModelRoutingPolicy.tier == tier)
    return query.order_by(
        m.ModelRoutingPolicy.job_type, m.ModelRoutingPolicy.tier, m.ModelRoutingPolicy.priority
    ).all()


@router.get("/providers", response_model=list[ProviderOut])
def list_providers(user: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    gateway.ensure_default_providers(db)
    conns = db.query(m.ProviderConnection).order_by(m.ProviderConnection.provider).all()
    out: list[ProviderOut] = []
    for conn in conns:
        latest = (
            db.query(m.ProviderHealthCheck)
            .filter(m.ProviderHealthCheck.provider == conn.provider)
            .order_by(m.ProviderHealthCheck.checked_at.desc())
            .first()
        )
        out.append(ProviderOut(
            provider=conn.provider,
            display_name=conn.display_name,
            status=conn.status,
            health=latest.status if latest else None,
            health_detail=latest.detail if latest else None,
        ))
    return out


@router.get("/jobs", response_model=list[ProviderUsageOut])
def list_jobs(
    limit: int = Query(default=20, le=100),
    offset: int = 0,
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(m.ProviderUsage)
        .filter(m.ProviderUsage.user_id == user.id)
        .order_by(m.ProviderUsage.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return rows


@router.post("/acceptance/check", response_model=AcceptanceCheckOut)
def check_acceptance(payload: AcceptanceCheckIn, user: m.User = Depends(get_current_user)):
    try:
        return acceptance.check_output(payload.output_type, payload.evidence)
    except ValueError as exc:
        from fastapi import HTTPException

        raise HTTPException(status_code=422, detail=str(exc))


@router.get("/free-models")
def list_free_models(live: bool = False, user: m.User = Depends(require_owner)):
    """Owner-only free model catalog: every genuinely free LLM API
    model, quality-ranked, 0 paid models. ?live=true merges the live
    public free lists (OpenRouter/Kilo/Pollinations/AI Horde/LLM7/
    Requesty) deduped against the static catalog."""
    return free_models.catalog(live=live)
