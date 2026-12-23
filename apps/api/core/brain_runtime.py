"""Brain Runtime — the whole app runs off the AI brain (Dec 20, 2026).

James's directive: all users and the whole app/website use the
providers; the brain learns off the providers; the whole app runs
off the AI brain; the brain runs off providers + AI tools + non-AI
tools.

Architecture (honest, layered on what already exists):
- ONE user-facing entry: ``execute()`` / ``execute_parallel()``.
  Every capability — chat/text/research/code/plan/draft/eval/image/
  voice (gateway jobs over all configured providers/models), web
  search + AI tools (free_tools), and non-AI deterministic tools
  (creator_tools) — is dispatched BY the brain, never by a feature
  calling a provider directly.
- Providers/tools run in parallel through ``brain_parallel``
  (per-provider free-tier caps + global cap; race/collect/fallback).
- Learning sources: AI models' skills/features (every provider/
  lane/model capability) AND non-AI models/tools' skills/features
  (deterministic creator/data/rules/planning/calculator tools) —
  see ``skill_sources()``; brain_learning LEARN_SOURCES covers both.
- Learning loop: every run records an experience-bank lesson
  (capability, provider/tool, outcome, latency) under the owner
  account so the brain learns from real provider behaviour across
  ALL users. Privacy: user prompts/content are NEVER recorded —
  only operational metadata. Original-work rule stands (see
  brain_learning): distilled skills/knowledge, never proprietary
  code or weights.
- Guards: tier features + credits are enforced by the gateway /
  plans layer exactly as before (charge only on real success, no
  refunds, owner unlimited). Free tools stay free. Spend guards in
  adapters (free allowlists, Soniox metered off) are untouched —
  the runtime can never route a paid model.
- Owner-only internals (agents/cores/brain controls/financials/
  KeyForge) stay hidden: ``public_status()`` exposes capability
  names and configured counts only — no keys, no financials, no
  agent/core internals.
"""
from __future__ import annotations

import asyncio
import time
from typing import Any

from sqlalchemy.orm import Session

import db_models as m

from . import (brain_parallel, creator_tools, credits, free_tools, gateway,
               plans, tool_wiring)
from .config import settings

# capability -> (kind, description). kind: gateway job type |
# "search" (parallel free search/knowledge tools) | "tool" (one
# free AI/data tool) | "nonai" (deterministic creator tool).
CAPABILITIES: dict[str, tuple[str, str]] = {
    "chat": ("chat", "Gody chat / conversation"),
    "text": ("draft", "Text generation / drafting"),
    "research": ("research", "Research synthesis"),
    "code": ("code", "Code generation"),
    "plan": ("plan", "Planning"),
    "eval": ("eval", "Evaluation"),
    "image": ("image", "Image generation"),
    "voice": ("voice", "Voice / speech"),
    "search": ("search", "Parallel web + knowledge search"),
    "fetch": ("fetch", "Fetch/extract a URL (TinyFish/Diffbot)"),
    "tool": ("tool", "Free AI/data tool (translate, grammar, papers…)"),
    "nonai": ("nonai", "Non-AI deterministic creator tool"),
    "tool_graph": ("tool_graph", "50,153-tool graph recommendations (inside-first) (directory + in-app equivalents)"),
    "workflow": ("workflow", "Multi-tool workflow plan (in-app + external free steps, labeled)"),
}

# Parallel search fan-out: keyless knowledge/search tools that take
# a query. Key-pending search providers join via the research chain
# in the gateway; these run simultaneously through the brain.
SEARCH_TOOLS = ("wikipedia", "duckduckgo_answers", "wikidata",
                "crossref", "semantic_scholar", "arxiv",
                "openlibrary", "dictionary", "europe_pmc",
                "gutendex_books", "conceptnet_lookup",
                "dbpedia_lookup", "hackernews_search",
                "openalex_works", "pubmed_search")

NONAI_TOOLS = {
    "video_bitrate": creator_tools.video_bitrate_estimator,
    "print_size": creator_tools.image_print_size,
    "audio_size": creator_tools.audio_file_size,
    "convert": creator_tools.convert_units,
    "timecode": creator_tools.seconds_to_timecode,
    "color_harmony": creator_tools.color_harmony,
    "music_scale": creator_tools.music_scale,
    "music_chord": creator_tools.music_chord,
    "reference": creator_tools.reference_data,
    # Dec 20 late non-AI tools (local, deterministic, $0)
    "slugify": creator_tools.slugify_text,
    "hashtags": creator_tools.hashtag_builder,
    "reading_time": creator_tools.reading_time,
    "text_case": creator_tools.text_case,
    "password_strength": creator_tools.password_strength,
    "aspect_ratio": creator_tools.aspect_ratio_calculator,
    "percentage": creator_tools.percentage_calculator,
    "loan_estimate": creator_tools.loan_estimate,
    "bmi_estimate": creator_tools.bmi_estimate,
    "color_contrast": creator_tools.color_contrast,
    "gradient_css": creator_tools.gradient_css,
    "timestamp_convert": creator_tools.timestamp_convert,
    "roman_numeral": creator_tools.roman_numeral,
    "social_length": creator_tools.social_length_check,
    "username_ideas": creator_tools.username_ideas,
}


def _owner(db: Session) -> m.User | None:
    return (db.query(m.User)
            .filter(m.User.email == settings.OWNER_EMAIL).first())


def _learn(db: Session, user: m.User | None = None, *, capability: str,
           provider: str, ok: bool, ms: int, detail: str = "",
           preferences: dict | None = None) -> None:
    """Learn from this run: privacy-safe activity learning (owner
    full, consented pseudonymous preferences, default anonymous
    aggregate, opt-out records nothing). Never user content."""
    try:
        from . import activity_learning
        if user is not None:
            activity_learning.record_activity(
                db, user, surface="brain_runtime", action=capability,
                capability=capability, provider=provider, ok=ok,
                ms=ms, preferences=preferences, detail=detail)
            return
        owner = _owner(db)
        if owner is None:
            return
        from . import brain_learning
        brain_learning.record_experience(
            db, owner, kind="success" if ok else "failure",
            title=f"brain-runtime {capability} via {provider}",
            content="Operational metadata only; no user content.",
            source=provider,
            outcome={"capability": capability, "provider": provider,
                     "ok": ok, "ms": ms})
    except Exception:  # noqa: BLE001
        try: db.rollback()
        except Exception: pass


def skill_sources() -> dict:
    """What the brain learns skills/features FROM: AI models and
    non-AI models/tools, enumerated from the live catalogs."""
    from . import free_lanes
    ai_models = sum(len(lane[7]) for lane in free_lanes.LANES)
    tools = free_tools.catalog()
    return {
        "ai_models": {
            "providers": len(free_lanes.LANES),
            "catalog_models": ai_models,
            "skills": ["chat", "research", "code", "plan", "draft",
                       "eval", "image", "voice", "search", "stt",
                       "embeddings", "email"],
        },
        "nonai_models_tools": {
            "creator_tools": sorted(NONAI_TOOLS),
            "free_data_tools": [t["id"] for t in tools
                                if t["routed"]],
            "skills": ["calculators", "converters", "color/music "
                       "theory", "rules", "planning", "reference "
                       "data", "dictionary/books/papers/fx lookup"],
        },
        "rule": ("Brain distills original skills/knowledge from AI "
                 "models AND non-AI tools; never proprietary code, "
                 "weights, or user content."),
    }


def public_status(db: Session, user: m.User) -> dict:
    """User-safe runtime status: capabilities + counts, no internals."""
    tools = free_tools.catalog()
    return {
        "runtime": "brain",
        "note": ("The whole app runs off the AI brain; the brain runs "
                 "off all configured providers, AI tools and non-AI "
                 "tools in parallel, and learns from every run."),
        "tier": plans.get_user_tier(db, user),
        "capabilities": [
            {"id": cid, "kind": kind, "description": desc}
            for cid, (kind, desc) in CAPABILITIES.items()],
        "free_tools": {
            "surface_coverage": tool_wiring.audit()["surface_coverage"],
            "total": len(tools),
            "keyless_live": sum(1 for t in tools
                                if t["access"] == "keyless"),
            "configured": sum(1 for t in tools if t["configured"]),
        },
        "nonai_tools": sorted(NONAI_TOOLS),
        "parallel": {"global_cap": brain_parallel.GLOBAL_CAP,
                     "modes": ["race", "collect", "fallback"]},
        "learning": ("Every run teaches the brain (provider/tool, "
                     "outcome, latency — never your content)."),
        "learning_sources": {
            "ai_model_providers": skill_sources()["ai_models"]
            ["providers"],
            "ai_catalog_models": skill_sources()["ai_models"]
            ["catalog_models"],
            "nonai_tools": len(NONAI_TOOLS),
            "note": ("Brain learns skills/features from AI models "
                     "and from non-AI models/tools."),
        },
    }


def execute(db: Session, user: m.User, capability: str,
            prompt: str = "", params: dict | None = None,
            tier: str = "standard") -> dict:
    """Run one capability through the brain for any signed-in user."""
    params = params or {}
    if capability not in CAPABILITIES:
        raise ValueError(
            f"unknown capability {capability!r}; "
            f"must be one of {sorted(CAPABILITIES)}")
    kind = CAPABILITIES[capability][0]
    t0 = time.monotonic()
    if kind in ("tool_graph", "workflow"):
        # Dec 23, 2026: no free bypass via brain — recommendations
        # cost search (1), workflow planning costs workflow_plan (2),
        # charged on success; owner always 0; locked blocked.
        plans.require_feature(db, user, "creator_tools")
        from . import tool_graph as _tg
        goal = prompt or str(params.get("goal") or params.get("q") or "")
        if not goal.strip():
            raise ValueError(f"{capability} needs a goal/query")
        action = "workflow_plan" if kind == "workflow" else "search"
        credits.precheck(db, user, action)
        result = (_tg.recommend_tools(goal, limit=5) if kind == "tool_graph"
                  else _tg.plan_workflow(goal))
        charged = credits.spend(db, user, action)
        _learn(db, user, capability=capability, provider="tool_graph",
               ok=True, ms=int((time.monotonic() - t0) * 1000))
        return {"capability": capability, "via": "brain",
                "provider": "tool_graph", "result": result,
                "credits_charged": charged}

    if kind == "search":
        return _search(db, user, prompt or str(params.get("q", "")))
    if kind == "fetch":
        plans.require_feature(db, user, "creator_tools")
        credits.precheck(db, user, "search")
        from . import free_providers
        url = str(params.get("url") or prompt or "")
        if not url.startswith(("http://", "https://")):
            raise ValueError("fetch needs an http(s) url")
        try:
            result = free_providers.fetch_url_chain(url)
        except Exception as exc:
            _learn(db, user, capability=capability, provider="fetch_chain",
                   ok=False, ms=int((time.monotonic() - t0) * 1000),
                   detail=str(exc)[:160])
            raise
        _learn(db, user, capability=capability,
               provider=str(result.get("source") or "fetch_chain"), ok=True,
               ms=int((time.monotonic() - t0) * 1000))
        return {"capability": capability, "via": "brain", "result": result,
                "credits_charged": credits.spend(db, user, "search")}
    if kind == "tool":
        plans.require_feature(db, user, "creator_tools")
        tool_id = str(params.get("tool", ""))
        # Dec 23, 2026: brain path enforces the same per-tool tier
        # gate + credits as the tools page (no bypass; owner 0).
        min_tier = free_tools.tool_min_tier(tool_id)
        if min_tier is None:
            raise ValueError(f"unknown free tool: {tool_id}")
        plans.require_min_tier(db, user, min_tier,
                               what=f"AI tool '{tool_id}'")
        credits.precheck(db, user, "search")
        try:
            result = free_tools.invoke(tool_id, params.get("params") or {})
        except Exception as exc:
            _learn(db, user, capability=capability, provider=tool_id or "tool",
                   ok=False, ms=int((time.monotonic() - t0) * 1000),
                   detail=str(exc)[:160])
            raise
        ok = bool(result.get("configured")) and not result.get("stub")
        _learn(db, user, capability=capability, provider=tool_id, ok=ok,
               ms=int((time.monotonic() - t0) * 1000))
        charged = credits.spend(db, user, "search") if ok else 0
        return {"capability": capability, "via": "brain",
                "provider": tool_id, "result": result,
                "credits_charged": charged}
    if kind == "nonai":
        plans.require_feature(db, user, "creator_tools")
        tool_id = str(params.get("tool", ""))
        fn = NONAI_TOOLS.get(tool_id)
        if fn is None:
            raise ValueError(
                f"unknown nonai tool {tool_id!r}; "
                f"must be one of {sorted(NONAI_TOOLS)}")
        args = {k: v for k, v in (params.get("params") or {}).items()
                if k in fn.__code__.co_varnames}
        credits.precheck(db, user, "creator_tool")  # owner 0, locked blocked
        try:
            result = fn(**args)
        except TypeError as exc:  # missing/wrong params -> 422, not 500
            raise ValueError(f"nonai tool {tool_id!r}: {exc}") from exc
        _learn(db, user, capability=capability, provider=f"nonai:{tool_id}",
               ok=True, ms=int((time.monotonic() - t0) * 1000))
        return {"capability": capability, "via": "brain",
                "provider": f"nonai:{tool_id}", "result": result,
                "credits_charged": credits.spend(db, user, "creator_tool")}

    # Gateway job: tier gate + credits + provider routing/fallback
    # all enforced inside route_job (charge only on real success).
    try:
        job = gateway.route_job(db, user, kind, tier=tier,
                                prompt=prompt)
    except Exception as exc:
        _learn(db, user, capability=capability, provider="gateway", ok=False,
               ms=int((time.monotonic() - t0) * 1000),
               detail=str(exc)[:160])
        raise
    _learn(db, user, capability=capability,
           provider=str(job.get("provider", "gateway")),
           ok=not job.get("stub"),
           ms=int((time.monotonic() - t0) * 1000),
           detail=f"model {job.get('model')}")
    return {"capability": capability, "via": "brain", **job}


def _search(db: Session, user: m.User, query: str) -> dict:
    """Parallel search: all keyless search/knowledge tools at once
    through the brain; every result (and failure) teaches it."""
    plans.require_feature(db, user, "creator_tools")
    credits.precheck(db, user, "search")
    if not query.strip():
        raise ValueError("search needs a query")
    jobs = [
        brain_parallel.Job(
            provider=tool_id, model=tool_id, kind="search",
            run=(lambda tid=tool_id: free_tools.invoke(
                tid, {"q": query, "query": query, "text": query,
                      "word": query})))
        for tool_id in SEARCH_TOOLS
    ]
    # Verified keyed search joins the same parallel fan-out once its
    # key is pasted into Vercel (cheapest-first chain members).
    from . import free_providers
    for name, fn in free_providers.verified_search_chain():
        jobs.append(brain_parallel.Job(
            provider=name, model=name, kind="search",
            run=(lambda f=fn: {"configured": True,
                               "result": {"results": f(query,
                                                       max_results=5)}})))
    results = asyncio.run(brain_parallel.collect(jobs, timeout=25))
    out = []
    for r in results:
        ok = r.ok and isinstance(r.value, dict) \
            and bool(r.value.get("configured")) \
            and not r.value.get("stub")
        _learn(db, user, capability="search", provider=r.provider, ok=ok,
               ms=r.ms, detail="" if ok else (r.error or "stub")[:160])
        out.append({"tool": r.provider, "ok": ok, "ms": r.ms,
                    "result": r.value if ok else None,
                    "error": None if ok else (r.error or "unavailable")})
    ok_count = sum(1 for r in out if r["ok"])
    from . import search_engine
    return {"capability": "search", "via": "brain", "query": query,
            "search_engine": {"modes": search_engine.available_modes(),
                              "degraded": search_engine.degraded(),
                              "providers": search_engine.provider_status()},
            "parallel": True, "results": out, "ok_count": ok_count,
            "credits_charged": credits.spend(db, user, "search")
            if ok_count else 0}


def execute_parallel(db: Session, user: m.User,
                     requests: list[dict]) -> dict:
    """Batch: many tool/nonai/search requests, all at once through
    the brain (capped). Gateway jobs stay sequential per request so
    credit/tier accounting is exact — never parallel-charged."""
    plans.require_feature(db, user, "creator_tools")
    jobs: list[brain_parallel.Job] = []
    labels: list[str] = []
    for req in requests[:32]:  # hard batch cap, free-tier safe
        cap = str(req.get("capability", "tool"))
        params = req.get("params") or {}
        if cap == "tool":
            tid = str(params.get("tool", ""))
            min_tier = free_tools.tool_min_tier(tid)
            if min_tier is None:
                raise ValueError(f"unknown free tool: {tid}")
            plans.require_min_tier(db, user, min_tier,
                                   what=f"AI tool '{tid}'")
            credits.precheck(db, user, "search")
            jobs.append(brain_parallel.Job(
                provider=tid or "tool", model=tid, kind="tool",
                run=(lambda t=tid, p=params: free_tools.invoke(
                    t, p.get("params") or {}))))
            labels.append(f"tool:{tid}")
        elif cap == "nonai":
            tid = str(params.get("tool", ""))
            fn = NONAI_TOOLS.get(tid)
            if fn is None:
                raise ValueError(f"unknown nonai tool {tid!r}")
            args = {k: v for k, v in (params.get("params") or {}).items()
                    if k in fn.__code__.co_varnames}
            jobs.append(brain_parallel.Job(
                provider=f"nonai:{tid}", model=tid, kind="nonai",
                run=(lambda f=fn, a=args: f(**a))))
            labels.append(f"nonai:{tid}")
        else:
            raise ValueError(
                "parallel batch supports tool/nonai; search and "
                f"gateway capabilities use execute (got {cap!r}; "
                "exact credit accounting)")
    results = asyncio.run(brain_parallel.collect(jobs, timeout=30))
    out: list[dict[str, Any]] = []
    for label, r in zip(labels, results):
        _learn(db, user, capability=label.split(":")[0], provider=r.provider,
               ok=r.ok, ms=r.ms,
               detail="" if r.ok else r.error[:160])
        out.append({"request": label, "ok": r.ok, "ms": r.ms,
                    "result": r.value if r.ok else None,
                    "error": None if r.ok else r.error})
    charged = 0
    for label, r in zip(labels, results):
        if label.startswith("tool:") and r.ok and isinstance(r.value, dict) \
                and r.value.get("configured") and not r.value.get("stub"):
            charged += credits.spend(db, user, "search")
    return {"via": "brain", "parallel": True, "results": out,
            "ok_count": sum(1 for r in out if r["ok"]),
            "credits_charged": charged}
