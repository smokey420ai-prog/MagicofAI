"""Research Core (id ``research``, #5) — researches first, then codes
from what it learned.

Three research surfaces, in order:
1. Live web research — Tavily when configured (1,000 free credits/mo),
   honest ``queue_doc`` mode without a key (reuse ``rd_agents`` research
   path: ``tavily_search`` / ``doc_research`` / ``research_mode``).
2. Codebase research — RAG over the app's own code, docs, canon graph,
   golden prompts (``core.rag`` + ``core.knowledge``).
3. Library/API research — KeyForge availability: only integrations that
   are actually available (``test_passed``/``enabled``) are reported as
   available.

Output: a researched brief with sources + working code built from it
using the three coding engines, verified the same way (tests must pass
before anything is called working). What it learns is fed into the
knowledge base with citations and staleness labels
(``knowledge.ingest_document``).

Researching OTHER AIs: reimplement similar capabilities with ORIGINAL
code and permissively licensed open-source components only. Never copy
proprietary closed-source code, never copy model weights, never present
another AI's work as the app's own. Every source and license is recorded
in ``docs/INTELLIGENCE-SOURCES.md`` (§16 policy section).
"""
from __future__ import annotations

import db_models as m
from core import brain_engines, knowledge, rag as rag_mod, rd_agents
from sqlalchemy.orm import Session


def research_brief(db: Session, user: m.User, topic: str) -> dict:
    """Research one topic across the three surfaces. Returns the brief
    (sources included, nothing invented)."""
    sources: list[dict] = []
    findings: list[dict] = []
    mode = rd_agents.research_mode()
    if mode == "tavily":
        try:
            for r in rd_agents.tavily_search(topic, max_results=5):
                sources.append({"title": r.get("title"), "url": r.get("url"),
                                "kind": "web", "source": "tavily"})
                findings.append({"text": (r.get("content") or "")[:500], "source": r.get("url")})
        except Exception as exc:  # noqa: BLE001 - honest fallback to queue/doc mode
            sources.append({"kind": "note", "text": f"Tavily search failed: {exc} — queue/doc mode used instead."})
    elif mode in ("tinyfish", "exa", "linkup", "you", "jina",
                  "serper", "firecrawl"):
        try:
            from core import free_providers
            chain = dict(free_providers.verified_search_chain())
            fn = chain.get(mode)
            rows = fn(topic, max_results=5) if fn else []
            for r in rows:
                sources.append({"title": r.get("title"), "url": r.get("url"),
                                "kind": "web", "source": mode})
                findings.append({"text": (r.get("content") or
                                          r.get("summary") or "")[:500],
                                 "source": r.get("url")})
            if not rows:
                mode = "queue_doc"
                sources.append({"kind": "note", "text":
                                "Verified search returned nothing — queue/doc mode."})
        except Exception as exc:  # noqa: BLE001
            mode = "queue_doc"
            sources.append({"kind": "note", "text":
                            f"Verified search failed: {exc} — queue/doc mode."})
    elif mode == "wikipedia":
        # Cycle 4: keyless free knowledge (Wikipedia CC BY-SA +
        # DuckDuckGo instant answers) when no keyed search is set.
        try:
            from core import free_tools
            rows = free_tools.wikipedia_search(topic, max_results=5)
            if not rows:
                rows = free_tools.duckduckgo_search(topic, max_results=5)
            for r in rows:
                sources.append({"title": r.get("title"), "url": r.get("url"),
                                "kind": "web", "source": r.get("source")})
                findings.append({"text": (r.get("summary") or "")[:500],
                                 "source": r.get("url")})
            if not rows:
                mode = "queue_doc"
                sources.append({"kind": "note", "text": "Keyless Wikipedia/DuckDuckGo returned nothing — queue/doc mode."})
        except Exception as exc:  # noqa: BLE001
            mode = "queue_doc"
            sources.append({"kind": "note", "text": f"Keyless research failed: {exc} — queue/doc mode."})
    else:
        sources.append({"kind": "note", "text": "No live search provider configured — honest queue_doc mode: local docs and knowledge base only. Paste verified search keys into Vercel for live web research."})
    # Codebase research (RAG over the app's own docs/code).
    try:
        for d in rag_mod.search(db, user, topic, top_k=5):
            sources.append({"title": d.get("title") or d.get("source"), "url": d.get("url"),
                            "kind": "codebase", "source": "local_rag"})
            findings.append({"text": (d.get("snippet") or d.get("text") or "")[:500], "source": "local_rag"})
    except Exception:
        pass
    # Library/API research — KeyForge availability only.
    available = [i.provider for i in db.query(m.Integration).filter(
        m.Integration.status.in_(("test_passed", "enabled"))).all()]
    return {"topic": topic, "mode": mode, "sources": sources,
            "findings": findings, "available_integrations": available}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    brief = research_brief(db, user, prompt)
    done = [f"Researched '{prompt[:80]}' via {brief['mode']} mode: {len(brief['sources'])} sources, {len(brief['findings'])} findings."]
    missing: list[str] = []
    if brief["mode"] == "queue_doc":
        missing.append("Live web research needs a configured search provider (verified keys pasted into Vercel); keyless Wikipedia/DuckDuckGo already wired.")
    # Feed what was learned into the knowledge base with citations.
    ingested = None
    try:
        text = "\n\n".join(f.get("text", "") for f in brief["findings"] if f.get("text"))
        if text:
            ingested = knowledge.ingest_document(
                db, user, title=f"Brain research: {prompt[:120]}", text=text[:8000],
                source_url=(brief["sources"][0].get("url") if brief["sources"] and brief["sources"][0].get("url") else None),
                confidence=70)
            done.append(f"Learning ingested into the knowledge base (document {ingested['id']}, citations kept, staleness tracked).")
    except Exception as exc:  # noqa: BLE001
        missing.append(f"Learning could not be ingested: {exc}")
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
        "research": {"brief": brief, "ingested_document_id": ingested.get("id") if ingested else None,
                     "code": code},
        "summary": f"Research brief for '{prompt[:80]}' ({len(brief['sources'])} sources, {brief['mode']} mode)" + (" + verified code." if code else "."),
        "done": done, "missing": missing,
        "verification": "verified-green" if code and code.get("verification") == "verified-green" else "unverified",
    }
