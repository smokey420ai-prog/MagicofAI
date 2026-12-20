"""Free AI / data tools (Cycle 4, Dec 20, 2026 — owner: "add free AI
tools as many as you can find for free and connect them to everything").

Single source of truth: catalog, router, KeyForge, key registry and
config all read TOOLS. Spend-safe by construction:
- keyless tools call fixed public endpoints only (no user-supplied URL,
  so no SSRF), with timeouts and response caps;
- key_pending tools do nothing until James adds the free key in Vercel
  env (never chat) — honest "not configured", never faked;
- catalog_only / rejected entries are NEVER routed (non-commercial
  terms, real-name gates, or no free tier — researched Dec 20, 2026).
Groq/SambaNova/NVIDIA/Pexels/Freesound/DeepL stay out per owner rule.
"""
from __future__ import annotations

import re
import xml.etree.ElementTree as ET

import httpx

from .config import env_or_setting

# id, display, category, access, env_var, free_limits, caution, docs_url,
# connected_to (surfaces that can call it through /v1/free-tools/invoke
# or the research chain)
TOOLS = [
    # --- keyless, live now -------------------------------------------
    ("mymemory_translate", "MyMemory Translate", "language", "keyless", "",
     "5,000 chars/day anonymous (500 bytes/lookup); no signup",
     "Commercial terms not stated — fallback translator, labelled.",
     "https://mymemory.translated.net/doc/usagelimits.php",
     ["gody", "studios", "companions", "tools"]),
    ("languagetool_check", "LanguageTool Grammar Check", "language",
     "keyless", "", "Public API free, rate-limited, 20KB/request",
     "Public endpoint fair-use; premium rules need a key (not bought).",
     "https://languagetool.org/http-api/",
     ["gody", "studios", "tools", "workforce"]),
    ("wikipedia", "Wikipedia Summary + Search", "knowledge", "keyless", "",
     "Free, CC BY-SA, no key", "Attribution: Wikipedia CC BY-SA.",
     "https://en.wikipedia.org/api/rest_v1/",
     ["gody", "brain", "research", "workforce", "tools"]),
    ("wikidata", "Wikidata Entity Search", "knowledge", "keyless", "",
     "Free, CC0, no key", "",
     "https://www.wikidata.org/w/api.php",
     ["brain", "research", "tools"]),
    ("duckduckgo_answers", "DuckDuckGo Instant Answers", "knowledge",
     "keyless", "", "Free instant-answer API, no key",
     "Instant answers only, not full web search.",
     "https://duckduckgo.com/api",
     ["gody", "brain", "research", "workforce"]),
    ("dictionary", "Free Dictionary (dictionaryapi.dev)", "language",
     "keyless", "", "Free, no key, English entries + phonetics", "",
     "https://dictionaryapi.dev/",
     ["gody", "studios", "tools"]),
    ("openlibrary", "Open Library Book Search", "knowledge", "keyless", "",
     "Free, no key (Internet Archive)", "",
     "https://openlibrary.org/developers/api",
     ["studios", "tools", "research"]),
    ("crossref", "Crossref Scholarly Works", "research", "keyless", "",
     "Free, no key, polite pool", "",
     "https://api.crossref.org/",
     ["brain", "research", "workforce"]),
    ("semantic_scholar", "Semantic Scholar Paper Search", "research",
     "keyless", "", "Free Graph API, shared rate limit without key",
     "Optional free key raises limits (SEMANTIC_SCHOLAR_API_KEY).",
     "https://api.semanticscholar.org/graph/v1",
     ["brain", "research", "workforce"]),
    ("arxiv", "arXiv Paper Search", "research", "keyless", "",
     "Free, no key, 3s between calls fair-use", "",
     "https://export.arxiv.org/api/query",
     ["brain", "research", "workforce"]),
    ("frankfurter_fx", "Frankfurter FX Rates (ECB)", "data", "keyless", "",
     "Free, no key, ECB reference rates", "Reference rates, not trading.",
     "https://api.frankfurter.app/",
     ["crypto", "tools", "finance_watch"]),
    # --- key-pending: free signup by James, key into Vercel env ------
    ("imagga_tags", "Imagga Image Tagging", "vision", "key_pending",
     "IMAGGA_API_KEY", "Free plan 100 req/mo, attribution required",
     "Attribution 'Powered by Imagga' on free plan.",
     "https://imagga.com/auto-tagging-demo",
     ["studios", "vision", "tools"]),
    ("removebg", "remove.bg Background Removal", "vision", "key_pending",
     "REMOVEBG_API_KEY", "Free 50 preview calls/mo",
     "Free previews are low-res; full-res is paid (never bought).",
     "https://www.remove.bg/api",
     ["studios", "avatar", "tools"]),
    ("photoroom_sandbox", "Photoroom Background Removal (sandbox)",
     "vision", "key_pending", "PHOTOROOM_API_KEY",
     "Sandbox key free 1,000 calls/mo, watermarked",
     "Sandbox results watermarked — preview only, labelled.",
     "https://www.photoroom.com/api",
     ["studios", "tools"]),
    ("voicerss_tts", "VoiceRSS Text-to-Speech", "voice", "key_pending",
     "VOICERSS_API_KEY", "Free plan 350 req/day, 40+ languages",
     "Fallback voice only; Gody voice stays license-gated ElevenLabs.",
     "https://www.voicerss.org/api/",
     ["voice", "companions", "tools"]),
    ("brave_search", "Brave Search API", "research", "key_pending",
     "BRAVE_SEARCH_API_KEY", "Free tier monthly query allowance, no card",
     "Verify current free allowance at signup; finite queries last.",
     "https://brave.com/search/api/",
     ["brain", "research", "workforce"]),
    ("llamaparse", "LlamaParse Document Parsing", "documents",
     "key_pending", "LLAMAPARSE_API_KEY",
     "Free tier daily page allowance, no card",
     "Verify allowance at signup; OCR.space stays primary.",
     "https://www.llamaindex.ai/llamaparse",
     ["rag", "tools", "workforce"]),
    # --- catalog only / rejected: NEVER routed ------------------------
    ("open_meteo", "Open-Meteo Weather (non-commercial)", "data",
     "catalog_only", "OPEN_METEO_API_KEY",
     "Keyless free API is NON-COMMERCIAL only (10k calls/day)",
     "Paid app = commercial: not routed. OpenWeather stays weather.",
     "https://open-meteo.com/en/terms", []),
    ("modelscope", "ModelScope API-Inference (non-commercial)", "model",
     "catalog_only", "MODELSCOPE_API_KEY",
     "Free Magicube credits but non-commercial + Alibaba real-name gate",
     "Not routed: non-commercial terms + real-name verification.",
     "https://modelscope.cn/docs/model-service/API-Inference/intro", []),
    ("chutes", "Chutes.ai (no free tier)", "model", "rejected",
     "CHUTES_API_KEY",
     "REJECTED Dec 20, 2026: free tier ended Mar 2026, top-up required",
     "Never routed; slot only so it is not re-researched.",
     "https://chutes.ai/pricing", []),
]

TOOL_IDS = [t[0] for t in TOOLS]
_BY_ID = {t[0]: t for t in TOOLS}
_UA = {"User-Agent": "MagicOfAI/1.0 (free-tools; contact owner)"}


def catalog() -> list[dict]:
    out = []
    for tid, name, cat, access, env, limits, caution, docs, wired in TOOLS:
        configured = access == "keyless" or bool(env and env_or_setting(env))
        out.append({"id": tid, "name": name, "category": cat,
                    "access": access, "env_var": env or None,
                    "free_limits": limits, "caution": caution,
                    "docs_url": docs, "connected_to": wired,
                    "configured": configured,
                    "routed": access in ("keyless", "key_pending")})
    return out


def _get(url: str, params: dict | None = None) -> httpx.Response:
    r = httpx.get(url, params=params, headers=_UA, timeout=20,
                  follow_redirects=True)
    if r.status_code != 200:
        raise RuntimeError(f"HTTP {r.status_code}: {r.text[:160]}")
    return r


def _q(p: dict, *names: str) -> str:
    for n in names:
        v = str(p.get(n) or "").strip()
        if v:
            return v[:500]
    raise ValueError(f"missing parameter: {'/'.join(names)}")


def invoke(tool_id: str, params: dict | None = None) -> dict:
    """Run one free tool. Honest errors; never fakes a result."""
    p = params or {}
    entry = _BY_ID.get(tool_id)
    if entry is None:
        raise ValueError(f"unknown free tool: {tool_id}")
    _id, _name, _cat, access, env, *_rest = entry
    if access in ("catalog_only", "rejected"):
        raise ValueError(f"{tool_id} is catalog-only and never routed "
                         f"({entry[6]})")
    if access == "key_pending" and not env_or_setting(env):
        return {"tool": tool_id, "configured": False, "stub": True,
                "detail": f"Free key pending: James sign up free, set "
                          f"{env} in Vercel env (never chat)."}
    fn = _IMPL.get(tool_id)
    if fn is None:  # key-pending adapters below cover all routed ids
        raise ValueError(f"{tool_id} has no adapter")
    result = fn(p)
    return {"tool": tool_id, "configured": True, "stub": False,
            "result": result}


# ------------------------------------------------------------- adapters
def _mymemory(p):
    text = _q(p, "text", "q")[:480]
    src = str(p.get("source") or "en")[:8]
    dst = str(p.get("target") or "es")[:8]
    data = _get("https://api.mymemory.translated.net/get",
                {"q": text, "langpair": f"{src}|{dst}"}).json()
    if str(data.get("responseStatus")) != "200" or data.get("quotaFinished"):
        raise RuntimeError(f"MyMemory: {data.get('responseDetails') or 'quota/error'}")
    return {"translated": data["responseData"]["translatedText"],
            "source": src, "target": dst,
            "note": "MyMemory fallback translator (commercial terms "
                    "not stated)."}


def _languagetool(p):
    text = _q(p, "text")[:8000]
    r = httpx.post("https://api.languagetool.org/v2/check",
                   data={"text": text,
                         "language": str(p.get("language") or "en-US")},
                   headers=_UA, timeout=25)
    if r.status_code != 200:
        raise RuntimeError(f"LanguageTool HTTP {r.status_code}")
    matches = [{"message": m.get("message"), "offset": m.get("offset"),
                "length": m.get("length"),
                "replacements": [x.get("value") for x in
                                 (m.get("replacements") or [])[:3]],
                "rule": (m.get("rule") or {}).get("id")}
               for m in r.json().get("matches", [])[:30]]
    return {"matches": matches, "count": len(matches)}


def wikipedia_search(query: str, max_results: int = 5) -> list[dict]:
    """Research-chain shape: [{title,url,summary,source}]."""
    data = _get("https://en.wikipedia.org/w/api.php",
                {"action": "query", "list": "search", "srsearch": query,
                 "srlimit": max_results, "format": "json"}).json()
    out = []
    for row in data.get("query", {}).get("search", []):
        title = row.get("title", "")
        out.append({"title": title,
                    "url": "https://en.wikipedia.org/wiki/"
                           + title.replace(" ", "_"),
                    "summary": re.sub(r"<[^>]+>", "",
                                      row.get("snippet", ""))[:600],
                    "source": "wikipedia"})
    return out


def duckduckgo_search(query: str, max_results: int = 5) -> list[dict]:
    resp = _get("https://api.duckduckgo.com/",
                {"q": query, "format": "json", "no_html": 1})
    try:
        data = resp.json()
    except ValueError:
        return []  # DDG sometimes answers non-JSON; honest empty
    out = []
    if data.get("AbstractText"):
        out.append({"title": data.get("Heading") or query,
                    "url": data.get("AbstractURL", ""),
                    "summary": data["AbstractText"][:600],
                    "source": "duckduckgo"})
    for topic in data.get("RelatedTopics", [])[:max_results]:
        if isinstance(topic, dict) and topic.get("Text"):
            out.append({"title": topic["Text"][:90],
                        "url": topic.get("FirstURL", ""),
                        "summary": topic["Text"][:600],
                        "source": "duckduckgo"})
    return out[:max_results]


def _wikipedia(p):
    q = _q(p, "query", "q", "title")
    rows = wikipedia_search(q, 5)
    summary = None
    if rows:
        try:
            title = rows[0]["title"].replace(" ", "_")
            s = _get(f"https://en.wikipedia.org/api/rest_v1/page/summary/{title}").json()
            summary = {"title": s.get("title"), "extract": s.get("extract"),
                       "url": (s.get("content_urls") or {}).get(
                           "desktop", {}).get("page")}
        except Exception:
            summary = None
    return {"summary": summary, "results": rows,
            "attribution": "Wikipedia, CC BY-SA"}


def _wikidata(p):
    q = _q(p, "query", "q")
    data = _get("https://www.wikidata.org/w/api.php",
                {"action": "wbsearchentities", "search": q,
                 "language": "en", "format": "json", "limit": 8}).json()
    return {"entities": [{"id": e.get("id"), "label": e.get("label"),
                          "description": e.get("description")}
                         for e in data.get("search", [])]}


def _dictionary(p):
    word = re.sub(r"[^A-Za-z'-]", "", _q(p, "word", "query"))[:60]
    if not word:
        raise ValueError("word required")
    data = _get(f"https://api.dictionaryapi.dev/api/v2/entries/en/{word}").json()
    entry = data[0] if isinstance(data, list) and data else {}
    return {"word": entry.get("word", word),
            "phonetic": entry.get("phonetic"),
            "meanings": [{"part_of_speech": m.get("partOfSpeech"),
                          "definitions": [d.get("definition") for d in
                                          m.get("definitions", [])[:3]]}
                         for m in entry.get("meanings", [])[:5]]}


def _openlibrary(p):
    q = _q(p, "query", "q")
    data = _get("https://openlibrary.org/search.json",
                {"q": q, "limit": 8}).json()
    return {"books": [{"title": d.get("title"),
                       "authors": d.get("author_name", [])[:3],
                       "first_publish_year": d.get("first_publish_year"),
                       "key": d.get("key")}
                      for d in data.get("docs", [])]}


def _crossref(p):
    q = _q(p, "query", "q")
    data = _get("https://api.crossref.org/works",
                {"query": q, "rows": 8}).json()
    return {"works": [{"title": (i.get("title") or [""])[0],
                       "doi": i.get("DOI"), "type": i.get("type"),
                       "publisher": i.get("publisher")}
                      for i in data.get("message", {}).get("items", [])]}


def _semantic_scholar(p):
    q = _q(p, "query", "q")
    headers = dict(_UA)
    key = env_or_setting("SEMANTIC_SCHOLAR_API_KEY")
    if key:
        headers["x-api-key"] = key
    r = httpx.get("https://api.semanticscholar.org/graph/v1/paper/search",
                  params={"query": q, "limit": 8,
                          "fields": "title,year,abstract,url"},
                  headers=headers, timeout=20)
    if r.status_code != 200:
        raise RuntimeError(f"Semantic Scholar HTTP {r.status_code} "
                           "(shared keyless rate limit; free key raises it)")
    return {"papers": [{"title": d.get("title"), "year": d.get("year"),
                        "url": d.get("url"),
                        "abstract": (d.get("abstract") or "")[:400]}
                       for d in r.json().get("data", [])]}


def _arxiv(p):
    q = _q(p, "query", "q")
    xml = _get("https://export.arxiv.org/api/query",
               {"search_query": f"all:{q}", "max_results": 8}).text
    ns = {"a": "http://www.w3.org/2005/Atom"}
    root = ET.fromstring(xml)
    papers = []
    for e in root.findall("a:entry", ns):
        papers.append({
            "title": " ".join((e.findtext("a:title", "", ns)).split()),
            "summary": " ".join((e.findtext("a:summary", "", ns)).split())[:400],
            "url": e.findtext("a:id", "", ns)})
    return {"papers": papers}


def _frankfurter(p):
    base = re.sub(r"[^A-Z]", "", str(p.get("base") or "USD").upper())[:3]
    symbols = re.sub(r"[^A-Z,]", "",
                     str(p.get("symbols") or "EUR,GBP,JPY").upper())[:40]
    data = _get("https://api.frankfurter.app/latest",
                {"from": base, "to": symbols}).json()
    return {"base": data.get("base"), "date": data.get("date"),
            "rates": data.get("rates"),
            "note": "ECB reference rates, not trading prices."}


def _imagga(p):
    url = _q(p, "image_url", "url")
    if not url.startswith("https://"):
        raise ValueError("image_url must be https")
    secret = env_or_setting("IMAGGA_API_SECRET")
    r = httpx.get("https://api.imagga.com/v2/tags",
                  params={"image_url": url},
                  auth=(env_or_setting("IMAGGA_API_KEY"), secret),
                  headers=_UA, timeout=25)
    if r.status_code != 200:
        raise RuntimeError(f"Imagga HTTP {r.status_code}")
    tags = r.json().get("result", {}).get("tags", [])
    return {"tags": [{"tag": t.get("tag", {}).get("en"),
                      "confidence": t.get("confidence")}
                     for t in tags[:15]],
            "attribution": "Powered by Imagga"}


def _removebg(p):
    url = _q(p, "image_url", "url")
    if not url.startswith("https://"):
        raise ValueError("image_url must be https")
    r = httpx.post("https://api.remove.bg/v1.0/removebg",
                   data={"image_url": url, "size": "preview"},
                   headers={**_UA, "X-Api-Key":
                            env_or_setting("REMOVEBG_API_KEY")}, timeout=40)
    if r.status_code != 200:
        raise RuntimeError(f"remove.bg HTTP {r.status_code}: {r.text[:160]}")
    import base64
    return {"image_png_base64": base64.b64encode(r.content).decode(),
            "note": "Free preview size (low-res), labelled."}


def _photoroom(p):
    url = _q(p, "image_url", "url")
    if not url.startswith("https://"):
        raise ValueError("image_url must be https")
    r = httpx.post("https://sdk.photoroom.com/v1/segment",
                   data={"image_url": url},
                   headers={**_UA, "x-api-key":
                            env_or_setting("PHOTOROOM_API_KEY")}, timeout=40)
    if r.status_code != 200:
        raise RuntimeError(f"Photoroom HTTP {r.status_code}")
    import base64
    return {"image_png_base64": base64.b64encode(r.content).decode(),
            "note": "Sandbox result may be watermarked."}


def _voicerss(p):
    text = _q(p, "text")[:500]
    r = httpx.get("https://api.voicerss.org/",
                  params={"key": env_or_setting("VOICERSS_API_KEY"),
                          "hl": str(p.get("language") or "en-us"),
                          "src": text, "c": "MP3"}, headers=_UA, timeout=30)
    if r.status_code != 200 or r.content[:5] == b"ERROR":
        raise RuntimeError(f"VoiceRSS: {r.text[:160]}")
    import base64
    return {"audio_mp3_base64": base64.b64encode(r.content).decode()}


def _brave(p):
    q = _q(p, "query", "q")
    r = httpx.get("https://api.search.brave.com/res/v1/web/search",
                  params={"q": q, "count": 8},
                  headers={**_UA, "X-Subscription-Token":
                           env_or_setting("BRAVE_SEARCH_API_KEY")}, timeout=20)
    if r.status_code != 200:
        raise RuntimeError(f"Brave HTTP {r.status_code}")
    return {"results": [{"title": x.get("title"), "url": x.get("url"),
                         "summary": (x.get("description") or "")[:400]}
                        for x in r.json().get("web", {}).get("results", [])]}


def _llamaparse(p):
    raise RuntimeError("LlamaParse key present but upload flow not wired "
                       "yet — use OCR.space / RAG upload (honest stub).")


_IMPL = {
    "mymemory_translate": _mymemory,
    "languagetool_check": _languagetool,
    "wikipedia": _wikipedia,
    "wikidata": _wikidata,
    "duckduckgo_answers": lambda p: {
        "results": duckduckgo_search(_q(p, "query", "q"))},
    "dictionary": _dictionary,
    "openlibrary": _openlibrary,
    "crossref": _crossref,
    "semantic_scholar": _semantic_scholar,
    "arxiv": _arxiv,
    "frankfurter_fx": _frankfurter,
    "imagga_tags": _imagga,
    "removebg": _removebg,
    "photoroom_sandbox": _photoroom,
    "voicerss_tts": _voicerss,
    "brave_search": _brave,
    "llamaparse": _llamaparse,
}
