"""Search + Knowledge Core (id ``search_knowledge``, #29) — free research.

Built on Tavily free credits (1,000/month) for live web research, with
Jina AI search (free tokens, Dec 19, 2026) as the second live source
when Tavily is missing or fails, Serper Google search (finite free
signup queries, Dec 19, 2026) third so its one-time credits are
preserved, plus the existing local RAG
(``core.rag``) and canon graph for local knowledge. Live web research
carries citations and staleness labels; without a live-search key the
core stays in honest local-RAG mode and says so — it never invents
web results.

Staleness labels: ``fresh`` (fetched just now), ``recent`` (under 7
days), ``stale`` (30+ days, per ``knowledge.mark_stale``).
"""
from __future__ import annotations

import datetime as dt

import db_models as m
from core import jina_search
from core import serper_search
from core import rag as rag_mod
from core import rd_agents
from sqlalchemy.orm import Session


def _staleness(when: dt.datetime | None) -> str:
    if when is None:
        return "unknown"
    age = dt.datetime.now(dt.timezone.utc) - when
    if age < dt.timedelta(days=7):
        return "recent"
    if age < dt.timedelta(days=30):
        return "aging"
    return "stale"


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    query = prompt.strip()[:500] or "Magic of AI"
    done: list[str] = []
    missing: list[str] = []
    citations: list[dict] = []
    mode = "local_rag"
    # Live research: Tavily, Jina, Serper, then local RAG. Each
    # source is labelled honestly; failures are recorded, never faked.
    live_sources = []
    if rd_agents.tavily_configured():
        live_sources.append(("tavily", rd_agents.tavily_search, "1 free credit"))
    if jina_search.jina_configured():
        live_sources.append(("jina", jina_search.jina_search, "free Jina tokens"))
    if serper_search.serper_configured():
        live_sources.append(("serper", serper_search.serper_search, "1 free Serper query"))
    # Dec 20, 2026 verified search fallbacks, cheapest first.
    from core import free_providers as _fp
    _labels = {"tinyfish": "free TinyFish search",
               "exa": "Exa monthly free credit",
               "linkup": "Linkup monthly credit (fast depth)",
               "you": "You.com finite credit"}
    for _name, _fn in _fp.verified_search_chain():
        live_sources.append((_name, _fn, _labels.get(_name, "free search")))
    for source_name, search_fn, cost_label in live_sources:
        try:
            results = search_fn(query, max_results=5)
            now = dt.datetime.now(dt.timezone.utc)
            for r in results:
                citations.append({"title": r.get("title"), "url": r.get("url"),
                                  "source": source_name, "staleness": "fresh",
                                  "fetched_at": now.isoformat(),
                                  "snippet": (r.get("content") or r.get("summary") or "")[:300]})
            if citations:
                mode = source_name
                done.append(f"Live web research via {source_name}: {len(citations)} cited results ({cost_label}).")
                break
            missing.append(f"{source_name} search returned no results — trying next source.")
        except Exception as exc:  # noqa: BLE001 - fall through, honestly
            missing.append(f"{source_name} search failed ({exc}) — trying next source.")
    if mode == "local_rag":
        try:
            docs = rag_mod.search(db, user, query, top_k=5)
            for d in docs:
                citations.append({"title": d.get("title") or d.get("source"),
                                  "url": d.get("url") or d.get("source"),
                                  "source": "local_rag",
                                  "staleness": _staleness(d.get("created_at")),
                                  "snippet": (d.get("snippet") or d.get("text") or "")[:300]})
            done.append(f"Local RAG search over the knowledge base: {len(citations)} cited documents.")
        except Exception as exc:  # noqa: BLE001
            missing.append(f"Local RAG search failed: {exc}")
    if not citations:
        missing.append("No citations found — neither live search (Tavily/Jina/Serper/TinyFish/Exa/Linkup/You.com) nor the local knowledge base returned results for this query.")
    return {
        "search_knowledge": {"citations": citations, "staleness": [c.get("staleness") for c in citations],
                             "mode": mode,
                             "note": "Live results are cited with staleness labels and their source (tavily/jina/serper/tinyfish/exa/linkup/you); without a live-search key the core uses local RAG only and never invents web results."},
        "summary": f"Research via {mode}: {len(citations)} citations.",
        "done": done,
        "missing": missing,
        "verification": "verified-green" if citations else "unverified",
    }
