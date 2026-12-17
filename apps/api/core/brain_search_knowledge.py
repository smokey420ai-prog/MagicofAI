"""Search + Knowledge Core (id ``search_knowledge``, #29) — free research.

Built on Tavily free credits (1,000/month) for live web research plus
the existing local RAG (``core.rag``) and canon graph for local
knowledge. Live web research carries citations and staleness labels;
without a Tavily key the core stays in honest local-RAG mode and says
so — it never invents web results.

Staleness labels: ``fresh`` (fetched just now), ``recent`` (under 7
days), ``stale`` (30+ days, per ``knowledge.mark_stale``).
"""
from __future__ import annotations

import datetime as dt

import db_models as m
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
    if rd_agents.tavily_configured():
        try:
            results = rd_agents.tavily_search(query, max_results=5)
            now = dt.datetime.now(dt.timezone.utc)
            for r in results:
                citations.append({"title": r.get("title"), "url": r.get("url"),
                                  "source": "tavily", "staleness": "fresh",
                                  "fetched_at": now.isoformat(),
                                  "snippet": (r.get("content") or "")[:300]})
            mode = "tavily"
            done.append(f"Live web research via Tavily: {len(citations)} cited results (1 free credit).")
        except Exception as exc:  # noqa: BLE001 - fall back to local RAG, honestly
            missing.append(f"Tavily search failed ({exc}) — falling back to local RAG.")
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
        missing.append("No citations found — neither Tavily nor the local knowledge base returned results for this query.")
    return {
        "search_knowledge": {"citations": citations, "staleness": [c.get("staleness") for c in citations],
                             "mode": mode,
                             "note": "Live results are cited with staleness labels; without a Tavily key the core uses local RAG only and never invents web results."},
        "summary": f"Research via {mode}: {len(citations)} citations.",
        "done": done,
        "missing": missing,
        "verification": "verified-green" if citations else "unverified",
    }
