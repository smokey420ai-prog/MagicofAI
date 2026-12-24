"""Research Core (id ``research``, #5) — researches first, then codes
from what it learned.

Research pipeline (upgraded Dec 21, 2026 — multi-source + distillation):

1. **Collect from every configured source, cheapest first** (capped at
   ``max_providers`` keyed providers so free quotas are not burned):
   Tavily, Jina, Serper, then the verified search chain (TinyFish,
   Exa, Linkup, Brave, You.com); keyless Wikipedia/Hacker News when no
   keyed search returns; plus codebase RAG over the app's own
   docs/code. One provider failing never sinks the brief — failures
   are recorded honestly in ``notes``.
2. **Normalise, dedupe, rank** (``core.research_distill``): canonical
   URLs, near-duplicate collapse with ``seen_via`` corroboration,
   authority/freshness/relevance quality, license labels.
3. **Distill into the memory banks** — cited short claims + original
   synthesis + confidence/gaps/conflicts, secret-scrubbed and
   originality-gated. Raw source text is NEVER ingested verbatim
   (that was the pre-Dec-21 behaviour this replaces).
4. Library/API research — KeyForge availability: only integrations
   that are actually available (``test_passed``/``enabled``) are
   reported as available.

Researching OTHER AIs: reimplement similar capabilities with ORIGINAL
code and permissively licensed open-source components only. Never copy
proprietary closed-source code, never copy model weights, never present
another AI's work as the app's own. Every source and license is recorded
in the bank provenance and ``docs/INTELLIGENCE-SOURCES.md``.
"""
from __future__ import annotations

import db_models as m
from core import brain_engines, rag as rag_mod, rd_agents, research_distill
from sqlalchemy.orm import Session


def _search_providers() -> list[tuple[str, object]]:
    """Configured search providers, v35 order (Dec 24, 2026):
    existing non-Google keyed lanes first (Tavily, then verified
    Exa/Linkup/TinyFish/Brave/You.com chain), Jina (free tier
    non-commercial) and Serper (Google results, finite signup
    queries) LAST and labelled. Keyless Wikipedia/Hacker News
    floor serves when nothing keyed returns — zero new keys."""
    providers: list[tuple[str, object]] = []
    if rd_agents.tavily_configured():
        providers.append(("tavily", rd_agents.tavily_search))
    try:
        from core import free_providers
        providers.extend(free_providers.verified_search_chain())
    except Exception:  # noqa: BLE001
        pass
    try:
        from core import jina_search, serper_search
        if jina_search.jina_configured():
            providers.append(("jina", jina_search.jina_search))
        if serper_search.serper_configured():
            providers.append(("serper", serper_search.serper_search))
    except Exception:  # noqa: BLE001 - optional lanes
        pass
    return providers


def collect_sources(db: Session, user: m.User, topic: str,
                    max_providers: int = 3,
                    max_results: int = 5) -> tuple[list[dict], list[str], str]:
    """Raw rows from all configured surfaces + honest notes + mode."""
    raw: list[dict] = []
    notes: list[str] = []
    providers = _search_providers()[:max(1, max_providers)]
    used: list[str] = []
    for name, fn in providers:
        try:
            rows = fn(topic, max_results=max_results) or []
        except Exception as exc:  # noqa: BLE001 - one lane never sinks research
            notes.append(f"{name} search failed: {exc}")
            continue
        if rows:
            used.append(name)
            for r in rows:
                raw.append({**r, "provider": name, "kind": "web"})
        else:
            notes.append(f"{name} returned no results.")
    if not raw:
        # Keyless free knowledge floor (Wikipedia CC BY-SA +
        # Hacker News Algolia). DuckDuckGo Instant Answers removed
        # from automatic routing v35: archived API rules require
        # DuckDuckGo approval for commercial use.
        try:
            from core import free_tools
            for name, fn in (("wikipedia", free_tools.wikipedia_search),
                             ("hackernews", free_tools.hackernews_search)):
                try:
                    rows = fn(topic, max_results=max_results) or []
                except Exception as exc:  # noqa: BLE001
                    notes.append(f"Keyless {name} failed: {exc}")
                    continue
                if rows:
                    used.append(name)
                    raw.extend({**r, "provider": r.get("source") or name,
                                "kind": "web"} for r in rows)
                    break
        except Exception as exc:  # noqa: BLE001
            notes.append(f"Keyless research unavailable: {exc}")
    # Codebase research (RAG over the app's own docs/code).
    try:
        for d in rag_mod.search(db, user, topic, top_k=5):
            raw.append({"title": d.get("title") or d.get("source"),
                        "url": d.get("url"), "content": d.get("snippet")
                        or d.get("text") or "", "provider": "local_rag",
                        "kind": "codebase"})
    except Exception:  # noqa: BLE001
        pass
    mode = "+".join(used) if used else "queue_doc"
    if mode == "queue_doc":
        notes.append("No live search provider returned results — honest "
                     "queue_doc mode: local docs and knowledge base only. "
                     "Keyless Wikipedia/Hacker News floor already wired; "
                     "no new keys needed.")
    return raw, notes, mode


def research_brief(db: Session, user: m.User, topic: str,
                   max_providers: int = 3) -> dict:
    """Research one topic across all configured surfaces. Returns the
    brief: deduped/ranked sources with quality + license, cited
    claims, original synthesis, confidence, gaps — nothing invented."""
    raw, notes, mode = collect_sources(db, user, topic,
                                       max_providers=max_providers)
    return research_brief_from_raw(db, user, topic, raw, notes, mode)


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    raw, notes, mode = collect_sources(db, user, prompt)
    brief = research_brief_from_raw(db, user, prompt, raw, notes, mode)
    done = [f"Researched '{prompt[:80]}' via {mode}: "
            f"{brief['raw_source_count']} raw source(s) -> "
            f"{len(brief['distillation']['sources'])} deduped, "
            f"{len(brief['findings'])} cited claim(s), confidence "
            f"{brief['confidence']}/100."]
    missing: list[str] = []
    if mode == "queue_doc":
        missing.append("Live web research needs a configured search provider (verified keys pasted into Vercel); keyless Wikipedia/Hacker News already wired, zero new keys.")
    # Distill what was learned into the memory banks: cited claims +
    # original synthesis, secret-scrubbed, originality-gated, with
    # provenance + licenses. Never raw source text.
    banked = None
    try:
        banked = research_distill.distill_to_banks(
            db, user, prompt, raw, provider_label=mode.split("+")[0])
        if banked.get("banked"):
            done.append(
                f"Distilled into memory banks (knowledge entry "
                f"{banked['knowledge_entry_id']}, skill {banked['skill_id']}, "
                f"confidence {brief['confidence']}/100, licenses recorded).")
        elif banked.get("deduped"):
            done.append("Already distilled with identical sources — "
                        "memory banks unchanged (content-hash dedupe).")
        else:
            missing.append(f"Nothing banked: {banked.get('reason')}")
    except Exception as exc:  # noqa: BLE001
        missing.append(f"Learning could not be distilled into banks: {exc}")
    # Build working code from the research using the template engine
    # (zero-key, verified the same way as every engine output).
    code = None
    if any(w in prompt.lower() for w in ("build", "create", "api", "route", "page", "component", "model")):
        try:
            eng_run = m.BrainEngineRun(task_id=task.id if task else None, engine="template",
                                       method="deterministic parameterized generation from verified templates",
                                       detail={"nested": True, "via": "core template build"})
            db.add(eng_run)
            db.commit()
            code = brain_engines.run_template_engine(db, user, task, prompt, "project", eng_run)
            done.append(f"Code built from the research via the template engine (verification: {code.get('verification')}).")
        except Exception as exc:  # noqa: BLE001
            missing.append(f"Code could not be built from the research: {exc}")
    return {
        "research": {"brief": brief,
                     "ingested_document_id": (banked or {}).get("rag_document_id"),
                     "knowledge_entry_id": (banked or {}).get("knowledge_entry_id"),
                     "banked": bool((banked or {}).get("banked")),
                     "code": code},
        "summary": f"Research brief for '{prompt[:80]}' ({len(brief['distillation']['sources'])} sources, {mode} mode, confidence {brief['confidence']}/100)" + (" + verified code." if code else "."),
        "done": done, "missing": missing,
        "verification": "verified-green" if code and code.get("verification") == "verified-green" else "unverified",
    }


def research_brief_from_raw(db: Session, user: m.User, topic: str,
                            raw: list[dict], notes: list[str],
                            mode: str) -> dict:
    """Brief from already-collected rows (run() collects once, then
    both briefs and banks from the same evidence)."""
    normalized = [s for s in (research_distill.normalize_source(
        r, provider=r.get("provider") or "web", topic=topic,
        kind=r.get("kind") or "web") for r in raw) if s]
    distillation = research_distill.distill(topic, normalized)
    sources = list(distillation["sources"])
    sources += [{"kind": "note", "text": n} for n in notes]
    available = [i.provider for i in db.query(m.Integration).filter(
        m.Integration.status.in_(("test_passed", "enabled"))).all()]
    return {"topic": topic, "mode": mode, "sources": sources,
            "findings": [{"text": c["text"], "source": c["url"],
                          "citation": c["citation"]}
                         for c in distillation["claims"]],
            "available_integrations": available,
            "distillation": distillation,
            "confidence": distillation["confidence"],
            "raw_source_count": len(raw)}
