# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Streaming AI intelligence — the research feed for the ONE brain.

The Research core + R&D agents continuously research new AI technology
and AI intelligence online (new models, new free tiers, new tools, new
techniques, new benchmarks) and stream the findings into the
motherboard and the cores.

HONEST LIMIT (state it in the UI copy too): this is a SCHEDULED
research feed — one research pass per 2-hour cycle plus an on-demand
"research now" run — not a literal second-by-second feed of the whole
internet. Free tiers change often; the stream re-checks each
technology's live status every pass and reports honestly when a tier
changes or is exhausted. The brain never claims a tier that no longer
exists.

How a pass works
----------------
- Tavily key present (1,000 free credits/mo): live web searches for
  new AI technology; each result becomes a stream entry with its source
  URL, status ``queued`` (new tech goes through the normal proposal →
  test-gate → approval path before it is wired into the motherboard —
  never silently, never without a test).
- No Tavily key (``queue_doc`` mode): a local research pass re-checks
  every technology already on the motherboard (``motherboard.
  TECHNOLOGIES``) — is its key/config present right now, what does it
  unlock, what is its published free-tier limit — and records an entry
  only when the signal CHANGED since the last entry for that
  technology (first pass records every technology once). No spam, no
  fabricated findings: every entry carries its source.

Storage reuses the existing R&D tables — no new migration: stream
entries are ``ResearchTopic`` rows with ``section="brain_stream"`` and
stream runs are ``ResearchRun`` rows with ``trigger="brain_stream"``.
The entry payload (technology, summary, status, free_tier) is stored
as JSON in ``detail``; the stream status (``wired_in`` | ``queued`` |
``not_applicable``) maps onto the topic status column (done | queued |
skipped) so the R&D queue views stay consistent.
"""
from __future__ import annotations

import datetime as dt
import json
import re

import db_models as m
from core import motherboard
from sqlalchemy.orm import Session

SECTION = "brain_stream"
TRIGGER = "brain_stream"

STREAM_STATUSES = ("wired_in", "queued", "not_applicable")

# ResearchTopic.status values the stream statuses map onto.
_STATUS_MAP = {"wired_in": "done", "queued": "queued", "not_applicable": "skipped"}
_STATUS_UNMAP = {v: k for k, v in _STATUS_MAP.items()}

_URL_RE = re.compile(r"https?://[^\s)>\"]+")

# Live web-research queries (Tavily mode only — 1 free credit each).
_TAVILY_QUERIES = (
    "new free AI models free tier 2026",
    "new free AI developer tools inference",
)


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _source_url(source: str | None) -> str | None:
    if not source:
        return None
    match = _URL_RE.search(source)
    return match.group(0).rstrip(".,") if match else None


def _key_signal(db: Session, provider: str):
    """Live key/config signal for a motherboard technology.

    Adapter-backed providers answer through the motherboard registry;
    Tavily answers through the R&D helper; OpenRouter through env/KeyForge;
    everything else needs no key (``None`` — not applicable, not missing).
    """
    if provider in motherboard.ADAPTERS:
        return motherboard.provider_configured(db, provider)
    if provider == "tavily":
        from core import rd_agents
        return rd_agents.tavily_configured()
    if provider == "openrouter":
        from core import brain_engines
        from core.config import env_or_setting
        return bool(env_or_setting("OPENROUTER_API_KEY")) or brain_engines.keyforge_available(db, "openrouter")
    return None


def _local_pass(db: Session) -> list[dict]:
    """Re-check every motherboard technology and return NEW entries only
    (signal changed since the last entry for that technology)."""
    prior: dict[str, dict] = {}
    rows = (db.query(m.ResearchTopic)
            .filter(m.ResearchTopic.section == SECTION)
            .order_by(m.ResearchTopic.created_at.desc()).limit(300).all())
    for row in rows:
        try:
            payload = json.loads(row.detail or "")
        except (ValueError, TypeError):
            continue
        tech = payload.get("technology")
        if tech and tech not in prior:
            prior[tech] = payload

    today = _utcnow().date().isoformat()
    entries: list[dict] = []
    for tech in motherboard.TECHNOLOGIES:
        key_present = _key_signal(db, tech["provider"])
        signal = {"key_present": key_present, "status": "wired_in"}
        last = prior.get(tech["name"])
        if last and last.get("key_present") == key_present and last.get("status") == "wired_in":
            continue  # unchanged since the last entry — no spam
        if key_present is True:
            summary = (f"{tech['name']} — re-checked {today}: key/config present; live on the "
                       f"motherboard for {tech['kind']}. Published limit: {tech['limit']} "
                       f"(published Dec 2026 — re-check; free tiers change).")
        elif key_present is False:
            summary = (f"{tech['name']} — re-checked {today}: not configured; it would unlock "
                       f"{tech['kind']} ({tech['limit']}, published Dec 2026 — re-check; "
                       f"free tiers change). Add the key in KeyForge to enable it.")
        else:
            summary = (f"{tech['name']} — re-checked {today}: no key needed; live on the "
                       f"motherboard for {tech['kind']}. Published limit: {tech['limit']} "
                       f"(published Dec 2026 — re-check; free tiers change).")
        free_tier: dict = {"provider": tech["provider"], "limit": tech["limit"]}
        if tech.get("catch"):
            free_tier["catch"] = tech["catch"]
        entries.append({
            "title": f"{tech['name']} — status re-checked {today}",
            "technology": tech["name"],
            "source": tech["source"],
            "source_url": _source_url(tech["source"]),
            "summary": summary,
            "status": "wired_in",
            "free_tier": free_tier,
            "key_present": key_present,
        })
    return entries


def _tavily_pass() -> tuple[list[dict], str | None]:
    """Live web research (Tavily mode). Returns (entries, error)."""
    from core import rd_agents

    entries: list[dict] = []
    seen_urls: set[str] = set()
    error: str | None = None
    for query in _TAVILY_QUERIES:
        try:
            results = rd_agents.tavily_search(query, max_results=4)
        except Exception as exc:  # noqa: BLE001 - Tavily failure falls back to local pass
            error = str(exc)
            break
        for r in results:
            url = (r.get("url") or "").strip()
            if not url or url in seen_urls:
                continue
            seen_urls.add(url)
            entries.append({
                "title": (r.get("title") or url)[:250],
                "technology": (r.get("title") or url)[:250],
                "source": url,
                "source_url": url[:2048],
                "summary": (r.get("summary") or "")[:600],
                "status": "queued",
                "free_tier": None,
                "key_present": None,
            })
    return entries, error


def entry_out(topic: m.ResearchTopic) -> dict:
    """One stream entry in the API contract shape."""
    try:
        payload = json.loads(topic.detail or "")
        if not isinstance(payload, dict):
            raise ValueError("detail is not a JSON object")
    except (ValueError, TypeError):
        payload = {"technology": topic.title, "summary": topic.detail or "",
                   "status": _STATUS_UNMAP.get(topic.status, "queued"),
                   "free_tier": None}
    entry: dict = {
        "id": str(topic.id),
        "title": topic.title,
        "technology": payload.get("technology") or topic.title,
        "source": payload.get("source") or topic.source_url or "",
        "source_url": topic.source_url,
        "found_at": topic.created_at.isoformat() if topic.created_at else None,
        "summary": payload.get("summary") or "",
        "status": payload.get("status") or _STATUS_UNMAP.get(topic.status, "queued"),
    }
    if payload.get("free_tier"):
        entry["free_tier"] = payload["free_tier"]
    return entry


def list_entries(db: Session, limit: int = 50) -> list[dict]:
    rows = (db.query(m.ResearchTopic)
            .filter(m.ResearchTopic.section == SECTION)
            .order_by(m.ResearchTopic.created_at.desc()).limit(limit).all())
    return [entry_out(r) for r in rows]


def list_runs(db: Session, limit: int = 20) -> list[dict]:
    rows = (db.query(m.ResearchRun)
            .filter(m.ResearchRun.trigger == TRIGGER)
            .order_by(m.ResearchRun.created_at.desc()).limit(limit).all())
    return [{
        "run_id": str(r.id),
        "started_at": r.created_at.isoformat() if r.created_at else None,
        "finished_at": r.finished_at.isoformat() if r.finished_at else None,
        "entries_found": len(r.findings or []),
        "status": r.status,
    } for r in rows]


def run_stream(db: Session, user: m.User, *, origin: str = "manual") -> dict:
    """Run one research pass and append its entries to the stream.

    ``origin`` is ``manual`` (on-demand "research now") or ``scheduled``
    (the 2-hour cycle's research pass). Never raises for research
    failures — they are recorded on the run instead. Returns the run
    summary dict."""
    from core import rd_agents

    mode = rd_agents.research_mode()
    run = m.ResearchRun(topic_id=None, trigger=TRIGGER, mode=mode, status="running")
    db.add(run)
    db.commit()
    db.refresh(run)

    entries: list[dict] = []
    sources: list[dict] = []
    error: str | None = None
    try:
        if mode == "tavily":
            entries, error = _tavily_pass()
            if not entries:
                # Tavily found nothing (or failed) — fall back to the
                # local re-check so the pass still reports real status.
                entries = _local_pass(db)
        else:
            entries = _local_pass(db)
    except Exception as exc:  # noqa: BLE001 - research must not crash the run
        error = f"research stream failed: {exc}"
        entries = []

    for e in entries:
        topic = m.ResearchTopic(
            title=e["title"][:250],
            detail=json.dumps({
                "technology": e["technology"],
                "source": e["source"],
                "summary": e["summary"],
                "status": e["status"],
                "free_tier": e.get("free_tier"),
                "key_present": e.get("key_present"),
            }),
            source_url=(e.get("source_url") or "")[:2048] or None,
            section=SECTION,
            status=_STATUS_MAP.get(e["status"], "queued"),
            created_by_id=user.id,
        )
        db.add(topic)
        if e.get("source_url"):
            sources.append({"title": e["technology"], "url": e["source_url"]})
    run.findings = entries
    run.sources = sources
    run.proposals_created = 0
    run.error = error
    run.status = "completed"
    run.finished_at = _utcnow()
    db.commit()
    db.refresh(run)
    return {
        "run_id": str(run.id),
        "status": run.status,
        "started_at": run.created_at.isoformat() if run.created_at else None,
        "finished_at": run.finished_at.isoformat() if run.finished_at else None,
        "entries_found": len(entries),
        "entries": entries,
        "mode": mode,
        "origin": origin,
        "error": error,
    }
