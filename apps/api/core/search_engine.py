"""Magic of AI search engine (Dec 23, 2026) — one real internet
search service every AI surface calls: /search UI, Gody/brain
research, brain-runtime search capability (user agents/assistants,
makers), owner workforce research. Free routes only; paid search
APIs are never used.

Provider reality (honest, env-driven — a provider activates the
moment James pastes its verified free key into Vercel, no code
change; key VALUES are never read out or logged here):
- Keyed earlier lanes: Tavily first; Jina (free tier
  non-commercial) and Serper (Google results, finite signup
  queries) demoted LAST in v35 (Dec 24, 2026).
- Verified Dec 20-21, 2026 but key-pending until James pastes into
  Vercel Production: TinyFish, Exa, Linkup, Brave Search, You.com
  (+ Diffbot/TinyFish for reading top pages). Brave: prepay stays
  $0, auto-reload off, monthly credit only — never top up.
- Keyless free always: Wikipedia + Hacker News (news). DuckDuckGo
  Instant Answers is catalog-only in v35 — its archived API rules
  require DuckDuckGo approval for commercial use, so it is not
  auto-routed in the paid app. Zero new keys for James.
Fallback is automatic cheapest-first; a pending/down/rate-limited
provider falls through to the next and the response labels degraded
mode. Results are never fabricated: no source = no charge upstream.
Modes: web + news always real; images/videos only when a configured
free provider (Serper/Brave) actually supports them — no fake tabs.
Public web only: no paywall/login/robots bypass when reading pages.
"""
from __future__ import annotations

from sqlalchemy.orm import Session

import db_models as m

_PENDING = "key_pending_free"   # verified free key, awaiting James's Vercel paste
_LIVE = "configured"            # env key present in this deployment
_KEYLESS = "keyless_free"
_OFF = "not_configured"


def _configured(env: str) -> bool:
    from core.config import env_or_setting
    return bool((env_or_setting(env) or "").strip())


def provider_status() -> list[dict]:
    """Real per-provider status for owner audit / KeyForge view.
    Presence only — never key values."""
    rows = [
        ("tavily", "TAVILY_API_KEY", ["web"], False,
         "free tier; first keyed lane"),
        ("jina", "JINA_API_KEY", ["web", "read"], False,
         "free token grant, NON-COMMERCIAL free tier — demoted last, review before scale"),
        ("serper", "SERPER_API_KEY", ["web", "news", "images", "videos"], False,
         "finite signup queries; GOOGLE results — demoted last (other-AI-besides-Google rule)"),
        ("tinyfish", "TINYFISH_API_KEY", ["web", "read"], True,
         "verified free Dec 2026; activates when James pastes into Vercel"),
        ("exa", "EXA_API_KEY", ["web"], True,
         "verified free Dec 2026; activates when James pastes into Vercel"),
        ("linkup", "LINKUP_API_KEY", ["web"], True,
         "verified free Dec 2026; activates when James pastes into Vercel"),
        ("brave", "BRAVE_SEARCH_API_KEY", ["web", "news", "images", "videos"], True,
         "verified Dec 2026; prepay $0 + auto-reload off, monthly credit only, never top up"),
        ("you", "YDC_API_KEY", ["web"], True,
         "verified Dec 2026; finite credit preserved last in chain"),
        ("diffbot", "DIFFBOT_TOKEN", ["read"], True,
         "verified free Dec 2026; page extract for reading top results"),
    ]
    out = []
    for name, env, modes, pending, note in rows:
        state = _LIVE if _configured(env) else (_PENDING if pending else _OFF)
        out.append({"provider": name, "env": env, "state": state,
                    "modes": modes, "note": note})
    for name, modes in (("wikipedia", ["web"]),
                        ("hackernews", ["news"])):
        out.append({"provider": name, "env": "", "state": _KEYLESS,
                    "modes": modes,
                    "note": "keyless free public API — zero keys, always on"})
    out.append({"provider": "duckduckgo", "env": "",
                "state": "license_hold", "modes": ["web"],
                "note": "keyless but commercial use needs DuckDuckGo "
                        "approval — catalog only, not auto-routed"})
    return out


def available_modes() -> list[str]:
    # Web + news always real. Images/videos are real too since the
    # Dec 23, 2026 media wave: Serper/Brave when keyed, otherwise
    # keyless free stock lanes (Openverse/Wikimedia/NASA/Internet
    # Archive, licence + attribution per item) — never fake tabs.
    return ["web", "news", "images", "videos"]


def degraded() -> bool:
    """True when no keyed provider is configured in this deployment
    (keyless-only search) — labeled honestly, never hidden."""
    return not any(r["state"] == _LIVE for r in provider_status())


def _expand(query: str, history: list[dict] | None) -> str:
    """Follow-up context: fold the previous question into the query
    so 'what about tomorrow?' still searches the right topic."""
    prior = [str(h.get("q", "")).strip() for h in (history or [])
             if isinstance(h, dict) and str(h.get("q", "")).strip()]
    if not prior:
        return query
    return f"{prior[-1]} — follow-up: {query}"[:500]


def _read_top(sources: list[dict], limit: int = 3) -> list[dict]:
    """Read top result pages for real content via configured free
    readers (Jina reader, then TinyFish/Diffbot extract). Public
    pages only; failures leave the snippet and say so."""
    read = 0
    for src in sources:
        url = src.get("url") or ""
        if not url.startswith("http") or read >= limit:
            src.setdefault("read", False)
            continue
        excerpt = ""
        via = ""
        try:
            from core import jina_search
            if jina_search.jina_configured():
                excerpt = jina_search.jina_read(url)[:1200]
                via = "jina_reader"
        except Exception:  # noqa: BLE001 - fall through honestly
            excerpt = ""
        if not excerpt:
            try:
                from core import free_providers
                result = free_providers.fetch_url_chain(url)
                excerpt = str(result.get("content") or "")[:1200]
                via = str(result.get("source") or "fetch_chain")
            except Exception:  # noqa: BLE001 - snippet-only is honest
                excerpt = ""
        src["read"] = bool(excerpt)
        if excerpt:
            src["excerpt"] = excerpt
            src["read_via"] = via
            read += 1
    return sources


def _dedupe(rows: list[dict]) -> list[dict]:
    seen, out = set(), []
    for r in rows:
        url = (r.get("url") or "").strip().rstrip("/").lower()
        if not url or url in seen:
            continue
        seen.add(url)
        out.append({"title": r.get("title") or url, "url": r["url"],
                    "snippet": (r.get("summary") or r.get("snippet")
                                or r.get("content") or "")[:600],
                    "provider": r.get("source") or r.get("provider") or "web",
                    **({"thumbnail": r["thumbnail"]} if r.get("thumbnail") else {}),
                    **{k: r[k] for k in ("media_url", "license",
                                         "attribution")
                       if r.get(k)}})
    return out


def _mode_rows(query: str, mode: str, max_results: int = 10) -> list[dict]:
    """News/images/videos rows from whichever configured free
    provider supports the mode; keyless Hacker News for news."""
    rows: list[dict] = []
    errors: list[str] = []
    # v35: non-Google first — Brave before Serper (Google results).
    try:
        from core import free_providers
        if free_providers.brave_configured():
            rows += free_providers.brave_mode_search(query, mode, max_results)
    except Exception as exc:  # noqa: BLE001
        errors.append(f"brave {mode}: {exc}")
    if len(rows) < 3:
        try:
            from core import serper_search
            if serper_search.serper_configured():
                rows += serper_search.serper_mode_search(query, mode, max_results)
        except Exception as exc:  # noqa: BLE001
            errors.append(f"serper {mode}: {exc}")
    if mode in ("images", "videos") and len(rows) < 3:
        try:
            from core import media_providers as _mp
            stock = _mp.stock_search(
                query, "video" if mode == "videos" else "image",
                max_results)
            for r in stock["results"]:
                rows.append({
                    "title": r["title"], "url": r["url"],
                    "provider": r["provider"],
                    "snippet": f"{r['license']} — {r['attribution']}",
                    "thumbnail": r.get("thumbnail"),
                    "media_url": r.get("media_url"),
                    "license": r["license"],
                    "attribution": r["attribution"],
                })
            errors.extend(f"{k}: {v}" for k, v in
                          stock["errors"].items())
        except Exception as exc:  # noqa: BLE001
            errors.append(f"stock {mode}: {exc}")
    if mode == "news" and len(rows) < 3:
        try:
            from core import free_tools
            rows += free_tools.hackernews_search(query, max_results=max_results)
        except Exception as exc:  # noqa: BLE001
            errors.append(f"hackernews: {exc}")
    return _dedupe(rows)[:max_results]


def search(db: Session, user: m.User, query: str, mode: str = "web",
           history: list[dict] | None = None) -> dict:
    """One search through the engine. Caller handles credits: charge
    only when ``sources`` is non-empty (owner free upstream)."""
    mode = mode if mode in ("web", "news", "images", "videos") else "web"
    expanded = _expand(query, history)
    modes = available_modes()
    base = {"query": query, "mode": mode, "available_modes": modes,
            "degraded": degraded(),
            "providers": provider_status()}
    if mode != "web":
        if mode not in modes:
            return {**base, "answer": "", "findings": [], "sources": [],
                    "confidence": 0,
                    "note": (f"No live {mode} source returned — not charged.")}
        sources = _mode_rows(expanded, mode)
        return {**base, "answer": "", "findings": [], "sources": sources,
                "confidence": 70 if sources else 0,
                "note": (f"Live {mode} results from free providers"
                         + (" (keyless stock lanes with licence + "
                            "attribution per item)."
                            if mode in ("images", "videos") else ".")
                         if sources else
                         f"No live {mode} source returned — not charged.")}
    from core import brain_research, free_directory
    from core import tool_graph as _tg
    _rec = _tg.recommend_tools(query, limit=5)
    catalog_tools = _rec["external_free"]
    brief = brain_research.research_brief(db, user, expanded)
    sources = [s for s in brief.get("sources", []) if s.get("url")]
    sources = _read_top(sources[:10])
    for s in sources:
        s.setdefault("snippet", (s.get("summary") or s.get("content") or "")[:600])
    return {**base, "catalog_tools": catalog_tools,
            "in_app_surfaces": _rec["in_app_surfaces"],
            "engine_mode": brief.get("mode"),
            "confidence": brief.get("confidence"),
            "answer": brief.get("distillation", {}).get("synthesis") or "",
            "findings": brief.get("findings", []),
            "sources": sources,
            "note": ("Live web results with citations."
                     if sources else
                     "No live source returned — not charged. Try again or reword.")}
