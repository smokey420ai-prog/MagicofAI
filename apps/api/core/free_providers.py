"""More free AI providers (Dec 19, 2026 — owner: "get more free AI keys",
no paid services). Each is key-gated: empty env = honestly not configured,
existing fallbacks keep working. Keys drop into Vercel env; never in chat.

Verified free tiers (Dec 2026 research, docs/DEC19-MORE-FREE-AI-KEYS-DELTA.md):
- Exa search: $10 credit/mo resets monthly, no card (~2,500 lite searches)
- Firecrawl search/scrape: 1,000 credits/mo, no card
- Deepgram STT/TTS: $200 signup credit, no card, no expiry (finite)
- Cartesia TTS/STT: 20,000 credits/mo free plan, no card (commercial use
  needs Pro — labelled; used only as fallback voice)
- Resend email: 3,000 emails/mo, 100/day free (password-reset fallback)
SiliconFlow text lives in providers.py (gateway adapter).
Dec 20, 2026 evening: 13 providers verified live through secure-entry
connectors (Resend, Exa, SiliconFlow, Z.ai, Gonka, Agnes, TinyFish,
Diffbot, Linkup, You.com, Speechmatics, Requesty, Soniox) — real
adapters/routing below; keys still must be pasted into Vercel env by
James (connector proof is not app-runtime proof). Soniox is metered:
never auto-routed without SONIOX_METERED_ENABLED=true opt-in.
"""
from __future__ import annotations

import json
import time

import httpx

from .config import env_or_setting


def _key(name: str) -> str:
    return env_or_setting(name)


# --------------------------------------------------------------------- Exa
def exa_configured() -> bool:
    return bool(_key("EXA_API_KEY"))


def exa_search(query: str, max_results: int = 5) -> list[dict]:
    """Exa neural search. Raises RuntimeError on failure (caller falls back)."""
    key = _key("EXA_API_KEY")
    if not key:
        raise RuntimeError("Exa not configured (EXA_API_KEY empty)")
    try:
        r = httpx.post("https://api.exa.ai/search",
                       headers={"x-api-key": key, "Content-Type": "application/json"},
                       json={"query": query, "numResults": max_results,
                             "type": "lite",
                             "contents": {"highlights": True}},
                       timeout=25)
    except httpx.HTTPError as exc:
        raise RuntimeError(f"Exa request failed: {exc}") from exc
    if r.status_code != 200:
        raise RuntimeError(f"Exa HTTP {r.status_code}: {r.text[:200]}")
    out = []
    for item in r.json().get("results", []):
        highlights = item.get("highlights") or []
        out.append({"title": item.get("title") or item.get("url", ""),
                    "url": item.get("url", ""),
                    "summary": (highlights[0] if highlights else item.get("text", ""))[:600],
                    "source": "exa"})
    return out


# ---------------------------------------------------------------- Firecrawl
def firecrawl_configured() -> bool:
    return bool(_key("FIRECRAWL_API_KEY"))


def firecrawl_search(query: str, max_results: int = 5) -> list[dict]:
    key = _key("FIRECRAWL_API_KEY")
    if not key:
        raise RuntimeError("Firecrawl not configured (FIRECRAWL_API_KEY empty)")
    try:
        r = httpx.post("https://api.firecrawl.dev/v2/search",
                       headers={"Authorization": f"Bearer {key}",
                                "Content-Type": "application/json"},
                       json={"query": query, "limit": max_results},
                       timeout=30)
    except httpx.HTTPError as exc:
        raise RuntimeError(f"Firecrawl request failed: {exc}") from exc
    if r.status_code != 200:
        raise RuntimeError(f"Firecrawl HTTP {r.status_code}: {r.text[:200]}")
    data = r.json().get("data") or {}
    rows = data.get("web") if isinstance(data, dict) else data
    out = []
    for item in rows or []:
        out.append({"title": item.get("title") or item.get("url", ""),
                    "url": item.get("url", ""),
                    "summary": (item.get("description") or item.get("markdown", ""))[:600],
                    "source": "firecrawl"})
    return out


# ----------------------------------------------------------------- Deepgram
def deepgram_configured() -> bool:
    return bool(_key("DEEPGRAM_API_KEY"))


def deepgram_transcribe(audio_bytes: bytes, filename: str = "audio.webm") -> dict:
    """Deepgram Nova STT (prerecorded). Honest result dict like AssemblyAI's."""
    key = _key("DEEPGRAM_API_KEY")
    if not key:
        return {"transcribed": False, "text": None, "stub": True,
                "provider": "deepgram",
                "detail": "Deepgram not configured (DEEPGRAM_API_KEY empty)."}
    try:
        r = httpx.post("https://api.deepgram.com/v1/listen",
                       params={"model": "nova-3", "smart_format": "true"},
                       headers={"Authorization": f"Token {key}",
                                "Content-Type": "application/octet-stream"},
                       content=audio_bytes, timeout=60)
    except httpx.HTTPError as exc:
        return {"transcribed": False, "text": None, "stub": False,
                "provider": "deepgram", "detail": f"Deepgram request failed: {exc}"}
    if r.status_code != 200:
        return {"transcribed": False, "text": None, "stub": False,
                "provider": "deepgram",
                "detail": f"Deepgram HTTP {r.status_code}: {r.text[:200]}"}
    try:
        alt = r.json()["results"]["channels"][0]["alternatives"][0]
        text = (alt.get("transcript") or "").strip()
    except (KeyError, IndexError, TypeError):
        text = ""
    if not text:
        return {"transcribed": False, "text": None, "stub": False,
                "provider": "deepgram", "detail": "Deepgram produced no text."}
    return {"transcribed": True, "text": text, "stub": False,
            "provider": "deepgram", "detail": "Real Deepgram Nova transcription."}


def deepgram_tts(text: str) -> bytes | None:
    key = _key("DEEPGRAM_API_KEY")
    if not key or not text.strip():
        return None
    try:
        r = httpx.post("https://api.deepgram.com/v1/speak",
                       params={"model": "aura-2-thalia-en"},
                       headers={"Authorization": f"Token {key}",
                                "Content-Type": "application/json"},
                       json={"text": text[:2000]}, timeout=45)
    except httpx.HTTPError:
        return None
    return r.content if r.status_code == 200 and r.content else None


# ----------------------------------------------------------------- Cartesia
def cartesia_configured() -> bool:
    return bool(_key("CARTESIA_API_KEY"))


def cartesia_tts(text: str) -> bytes | None:
    """Cartesia Sonic TTS fallback. Free plan: no commercial-use license —
    fallback only behind ElevenLabs/Deepgram, labelled in voice detail."""
    key = _key("CARTESIA_API_KEY")
    if not key or not text.strip():
        return None
    voice_id = _key("CARTESIA_VOICE_ID") or "694f9389-aac1-45b6-b726-9d9369183238"
    try:
        r = httpx.post("https://api.cartesia.ai/tts/bytes",
                       headers={"X-API-Key": key,
                                "Cartesia-Version": "2024-11-13",
                                "Content-Type": "application/json"},
                       json={"model_id": "sonic-3",
                             "transcript": text[:2000],
                             "voice": {"mode": "id", "id": voice_id},
                             "output_format": {"container": "mp3",
                                               "encoding": "mp3",
                                               "sample_rate": 44100}},
                       timeout=45)
    except httpx.HTTPError:
        return None
    return r.content if r.status_code == 200 and r.content else None


# ------------------------------------------------------------------- Resend
def resend_configured() -> bool:
    """Key present (health/catalog)."""
    return bool(_key("RESEND_API_KEY"))


def resend_delivery_configured() -> bool:
    """Safe for regular-user email: key + verified-domain sender.
    Onboarding sender only delivers to the account owner, so it must
    never count as delivery-configured for password resets."""
    return bool(_key("RESEND_API_KEY") and _key("RESEND_FROM"))


def resend_send(to: str, subject: str, text: str, sender: str = "") -> bool:
    """Resend transactional email (free 3,000/mo). Password-reset fallback
    behind Brevo SMTP. Sender defaults to Resend's onboarding address
    (only delivers to the account owner until a domain is verified —
    set RESEND_FROM once verified)."""
    key = _key("RESEND_API_KEY")
    if not key:
        return False
    sender = sender or _key("RESEND_FROM") or "Magic of AI <onboarding@resend.dev>"
    try:
        r = httpx.post("https://api.resend.com/emails",
                       headers={"Authorization": f"Bearer {key}",
                                "Content-Type": "application/json"},
                       json={"from": sender, "to": [to],
                             "subject": subject, "text": text},
                       timeout=20)
    except httpx.HTTPError:
        return False
    return r.status_code in (200, 201)


# ------------------------------------------- Brain upgrades Dec 19, 2026
# More free keys (research-verified, no card): Speechify/Rime TTS,
# OCR.space, Pixabay, Geoapify. Key-gated; empty env = not configured.

def speechify_configured() -> bool:
    return bool(_key("SPEECHIFY_API_KEY"))


def speechify_tts(text: str) -> bytes | None:
    """Speechify Simba TTS — free 500K chars/mo, commercial OK."""
    key = _key("SPEECHIFY_API_KEY")
    if not key or not text.strip():
        return None
    try:
        r = httpx.post("https://api.speechify.ai/v1/audio/speech",
                       headers={"Authorization": f"Bearer {key}",
                                "Content-Type": "application/json"},
                       json={"input": text[:2000], "voice_id": "george",
                             "audio_format": "mp3", "model": "simba-english"},
                       timeout=45)
    except httpx.HTTPError:
        return None
    if r.status_code != 200:
        return None
    try:
        import base64
        return base64.b64decode(r.json()["audio_data"])
    except Exception:  # noqa: BLE001
        return r.content or None


def rime_configured() -> bool:
    return bool(_key("RIME_API_KEY"))


def ocr_space_configured() -> bool:
    return bool(_key("OCR_SPACE_API_KEY"))


def ocr_space_image(image_url: str) -> dict:
    """OCR.space — free 25K conversions/mo."""
    key = _key("OCR_SPACE_API_KEY")
    if not key:
        return {"ok": False, "text": None, "detail": "OCR.space not configured"}
    try:
        r = httpx.post("https://api.ocr.space/parse/imageurl",
                       data={"apikey": key, "url": image_url, "OCREngine": "2"},
                       timeout=45)
        data = r.json()
        text = (data.get("ParsedResults") or [{}])[0].get("ParsedText", "").strip()
        return {"ok": bool(text), "text": text or None,
                "detail": "OCR.space" if text else str(data.get("ErrorMessage"))[:160]}
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "text": None, "detail": str(exc)[:160]}


def pixabay_configured() -> bool:
    return bool(_key("PIXABAY_API_KEY"))


def pixabay_search(query: str, max_results: int = 8) -> list[dict]:
    key = _key("PIXABAY_API_KEY")
    if not key:
        return []
    try:
        r = httpx.get("https://pixabay.com/api/",
                      params={"key": key, "q": query, "per_page": max(3, min(int(max_results), 200)),
                              "safesearch": "true"}, timeout=20)
        return [{"title": h.get("tags", ""), "url": h.get("webformatURL", ""),
                 "page": h.get("pageURL", ""), "source": "pixabay"}
                for h in r.json().get("hits", [])] if r.status_code == 200 else []
    except Exception:  # noqa: BLE001
        return []


def geoapify_configured() -> bool:
    return bool(_key("GEOAPIFY_API_KEY"))


# ------------------------------------------- Round 2 free providers
# Verified live Dec 20, 2026 via secure-entry connectors (endpoints
# below are the verified shapes, never guessed). Empty env = honestly
# not configured; existing fallbacks keep working. No paid routing:
# Linkup stays on fast depth, Soniox stays opt-in metered only.
def agnes_configured() -> bool:
    return bool(_key("AGNES_API_KEY"))


def _key_any(*names: str) -> str:
    for name in names:
        value = _key(name)
        if value:
            return value
    return ""


def _search_rows(rows, source: str, max_results: int) -> list[dict]:
    out = []
    for item in rows or []:
        if not isinstance(item, dict):
            continue
        summary = (item.get("summary") or item.get("snippet")
                   or item.get("content") or item.get("description") or "")
        if not summary and item.get("snippets"):
            summary = " ".join(item["snippets"])
        out.append({"title": item.get("title") or item.get("name")
                    or item.get("url", ""),
                    "url": item.get("url", ""),
                    "summary": str(summary)[:600], "source": source})
        if len(out) >= max_results:
            break
    return out


# ---------------------------------------------------------------- TinyFish
def tinyfish_configured() -> bool:
    return bool(_key("TINYFISH_API_KEY"))


def tinyfish_search(query: str, max_results: int = 5) -> list[dict]:
    """TinyFish TinySearch (free tier, verified Dec 20, 2026)."""
    key = _key("TINYFISH_API_KEY")
    if not key:
        raise RuntimeError("TinyFish not configured (TINYFISH_API_KEY empty)")
    try:
        r = httpx.get("https://api.search.tinyfish.ai",
                      params={"query": query},
                      headers={"X-API-Key": key}, timeout=25,
                      follow_redirects=False)
    except httpx.HTTPError as exc:
        raise RuntimeError(f"TinyFish request failed: {exc}") from exc
    if r.status_code != 200:
        raise RuntimeError(f"TinyFish HTTP {r.status_code}: {r.text[:200]}")
    data = r.json()
    rows = (data.get("results") or data.get("data") or []) if isinstance(data, dict) else data
    return _search_rows(rows, "tinyfish", max_results)


def tinyfish_fetch(url: str) -> dict:
    """TinyFish TinyFetch: page -> markdown (free tier)."""
    key = _key("TINYFISH_API_KEY")
    if not key:
        raise RuntimeError("TinyFish not configured (TINYFISH_API_KEY empty)")
    try:
        r = httpx.post("https://api.fetch.tinyfish.ai",
                       headers={"X-API-Key": key,
                                "Content-Type": "application/json"},
                       json={"urls": [url], "format": "markdown"},
                       timeout=30, follow_redirects=False)
    except httpx.HTTPError as exc:
        raise RuntimeError(f"TinyFish fetch failed: {exc}") from exc
    if r.status_code != 200:
        raise RuntimeError(f"TinyFish fetch HTTP {r.status_code}: {r.text[:200]}")
    data = r.json()
    items = (data.get("results") or data.get("data") or []) if isinstance(data, dict) else []
    first = items[0] if items and isinstance(items[0], dict) else {}
    content = first.get("markdown") or first.get("content") or first.get("text") or ""
    return {"title": first.get("title") or url, "url": first.get("url") or url,
            "summary": content[:600], "content": content, "source": "tinyfish"}


# ----------------------------------------------------------------- Diffbot
def diffbot_configured() -> bool:
    return bool(_key_any("DIFFBOT_TOKEN", "DIFFBOT_API_KEY"))


def diffbot_extract(url: str) -> dict:
    """Diffbot Analyze/extract (10k calls/mo free, verified Dec 20,
    2026). Diffbot extracts a known URL; it is not a query search, so
    it enriches/fetches rather than joining the query chain."""
    token = _key_any("DIFFBOT_TOKEN", "DIFFBOT_API_KEY")
    if not token:
        raise RuntimeError("Diffbot not configured (DIFFBOT_TOKEN empty)")
    try:
        r = httpx.get("https://api.diffbot.com/v3/analyze",
                      params={"token": token, "url": url},
                      headers={"Accept": "application/json"}, timeout=30,
                      follow_redirects=False)
    except httpx.HTTPError as exc:
        raise RuntimeError(f"Diffbot request failed: {exc}") from exc
    if r.status_code != 200:
        raise RuntimeError(f"Diffbot HTTP {r.status_code}: {r.text[:200]}")
    objects = r.json().get("objects") or []
    first = objects[0] if objects and isinstance(objects[0], dict) else {}
    text = first.get("text") or ""
    return {"title": first.get("title") or url,
            "url": first.get("pageUrl") or url,
            "summary": text[:600], "content": text,
            "type": first.get("type"), "source": "diffbot"}


# ------------------------------------------------------------------ Linkup
def linkup_configured() -> bool:
    return bool(_key("LINKUP_API_KEY"))


def linkup_search(query: str, max_results: int = 5) -> list[dict]:
    """Linkup search ($20/mo credit, verified Dec 20, 2026).
    Depth pinned to fast — deeper modes cost more and are never
    auto-routed (no-spending rule)."""
    key = _key("LINKUP_API_KEY")
    if not key:
        raise RuntimeError("Linkup not configured (LINKUP_API_KEY empty)")
    try:
        r = httpx.post("https://api.linkup.so/v1/search",
                       headers={"Authorization": f"Bearer {key}",
                                "Content-Type": "application/json"},
                       json={"q": query, "depth": "fast",
                             "outputType": "searchResults",
                             "maxResults": max_results},
                       timeout=30, follow_redirects=False)
    except httpx.HTTPError as exc:
        raise RuntimeError(f"Linkup request failed: {exc}") from exc
    if r.status_code != 200:
        raise RuntimeError(f"Linkup HTTP {r.status_code}: {r.text[:200]}")
    return _search_rows(r.json().get("results"), "linkup", max_results)


# ----------------------------------------------------------------- You.com
def you_configured() -> bool:
    return bool(_key_any("YDC_API_KEY", "YOUCOM_API_KEY"))


youcom_configured = you_configured


def you_search(query: str, max_results: int = 5) -> list[dict]:
    """You.com Web Search (verified Dec 20, 2026). Canonical env
    YDC_API_KEY; YOUCOM_API_KEY accepted as alias."""
    key = _key_any("YDC_API_KEY", "YOUCOM_API_KEY")
    if not key:
        raise RuntimeError("You.com not configured (YDC_API_KEY empty)")
    try:
        r = httpx.post("https://ydc-index.io/v1/search",
                       headers={"X-API-Key": key,
                                "Content-Type": "application/json"},
                       json={"query": query, "count": max_results},
                       timeout=25, follow_redirects=False)
    except httpx.HTTPError as exc:
        raise RuntimeError(f"You.com request failed: {exc}") from exc
    if r.status_code != 200:
        raise RuntimeError(f"You.com HTTP {r.status_code}: {r.text[:200]}")
    raw = r.json().get("results", {})
    rows = raw.get("web", []) if isinstance(raw, dict) else raw
    return _search_rows(rows, "you", max_results)


youcom_search = you_search


# ------------------------------------------------------------------ Brave
def brave_configured() -> bool:
    return bool(_key("BRAVE_SEARCH_API_KEY"))


def brave_search(query: str, max_results: int = 5) -> list[dict]:
    """Brave web search (one search verified Dec 21, 2026: 200, 3
    results). WARNING: Brave has NO standalone free plan. Search is
    $5 per 1,000 requests prepaid, each plan includes $5/month credit
    (about 1,000 searches, resets monthly), and a card is required to
    activate. Keep the prepaid amount at $0 so only the monthly credit
    is ever used and nothing is charged; never top up. Fallback only,
    behind the truly free/cheaper lanes."""
    key = _key("BRAVE_SEARCH_API_KEY")
    if not key:
        raise RuntimeError("Brave not configured (BRAVE_SEARCH_API_KEY empty)")
    try:
        r = httpx.get("https://api.search.brave.com/res/v1/web/search",
                      params={"q": query, "count": max(1, min(max_results, 5))},
                      headers={"X-Subscription-Token": key,
                               "Accept": "application/json"},
                      timeout=20, follow_redirects=False)
    except httpx.HTTPError as exc:
        raise RuntimeError(f"Brave request failed: {exc}") from exc
    if r.status_code != 200:
        raise RuntimeError(f"Brave HTTP {r.status_code}: {r.text[:200]}")
    rows = ((r.json().get("web") or {}).get("results")) or []
    return _search_rows(rows, "brave", max_results)


def verified_search_chain() -> list[tuple[str, object]]:
    """Configured verified search fallbacks, cheapest first:
    TinyFish (free) -> Exa ($10/mo resets) -> Linkup ($20/mo credit)
    -> Brave ($5/mo credit, card required, prepay must stay $0)
    -> You.com ($100/60d finite, preserved last). Diffbot is URL
    extract, not query search (see diffbot_extract)."""
    chain = []
    if tinyfish_configured():
        chain.append(("tinyfish", tinyfish_search))
    if exa_configured():
        chain.append(("exa", exa_search))
    if linkup_configured():
        chain.append(("linkup", linkup_search))
    if brave_configured():
        chain.append(("brave", brave_search))
    if you_configured():
        chain.append(("you", you_search))
    return chain


def fetch_url_chain(url: str) -> dict:
    """Fetch/extract one URL: TinyFish fetch, then Diffbot extract.
    Raises RuntimeError with every failure if neither is configured
    or both fail — never fakes page content."""
    errors = []
    for name, fn in (("tinyfish", tinyfish_fetch), ("diffbot", diffbot_extract)):
        configured = tinyfish_configured() if name == "tinyfish" else diffbot_configured()
        if not configured:
            continue
        try:
            result = fn(url)
            if result.get("content"):
                return result
            errors.append(f"{name}: empty content")
        except RuntimeError as exc:
            errors.append(str(exc))
    raise RuntimeError("; ".join(errors) or
                       "No fetch provider configured (TINYFISH_API_KEY / DIFFBOT_TOKEN)")


# ------------------------------------------------------------------- OVH
def ovh_configured() -> bool:
    return (_key("OVH_AI_ENDPOINTS_ENABLED").lower() in ("1", "true", "yes")
            and bool(_key("OVH_BASE_URL")) and bool(_key("OVH_MODEL")))


def gonka_configured() -> bool:
    return bool(_key("GONKA_BROKER_API_KEY"))


# ------------------------------------------------------------ Speechmatics
def speechmatics_configured() -> bool:
    return bool(_key("SPEECHMATICS_API_KEY"))


def _speechmatics_base() -> str:
    region = (_key("SPEECHMATICS_REGION") or "us1").lower()
    if region not in ("us1", "eu1"):
        region = "us1"
    return f"https://{region}.asr.api.speechmatics.com"


def speechmatics_transcribe(audio_bytes: bytes, filename: str = "audio.webm",
                            poll_budget_s: float = 35.0) -> dict:
    """Speechmatics batch STT ($100 credit/12mo; fresh key verified
    Dec 20, 2026). Standard model to preserve credit. Honest
    pending state if the job outlives the poll budget."""
    key = _key("SPEECHMATICS_API_KEY")
    if not key:
        return {"transcribed": False, "text": None, "stub": True,
                "provider": "speechmatics",
                "detail": "Speechmatics not configured (SPEECHMATICS_API_KEY empty)."}
    base = _speechmatics_base()
    headers = {"Authorization": f"Bearer {key}"}
    config = {"type": "transcription",
              "transcription_config": {"language": "en", "model": "standard"}}
    try:
        r = httpx.post(f"{base}/v2/jobs", headers=headers,
                       files={"data_file": (filename or "audio.webm", audio_bytes)},
                       data={"config": json.dumps(config)},
                       timeout=60, follow_redirects=False)
    except httpx.HTTPError as exc:
        return {"transcribed": False, "text": None, "stub": False,
                "provider": "speechmatics",
                "detail": f"Speechmatics request failed: {exc}"}
    if r.status_code not in (200, 201):
        return {"transcribed": False, "text": None, "stub": False,
                "provider": "speechmatics",
                "detail": f"Speechmatics HTTP {r.status_code}: {r.text[:200]}"}
    job_id = (r.json() or {}).get("id")
    if not job_id:
        return {"transcribed": False, "text": None, "stub": False,
                "provider": "speechmatics",
                "detail": "Speechmatics returned no job id."}
    deadline = time.monotonic() + max(0.0, poll_budget_s)
    status = "running"
    while True:
        try:
            jr = httpx.get(f"{base}/v2/jobs/{job_id}", headers=headers,
                           timeout=20, follow_redirects=False)
            job = (jr.json() or {}).get("job") or {}
            status = job.get("status") or status
        except httpx.HTTPError:
            pass
        if status in ("done", "rejected", "deleted"):
            break
        if time.monotonic() >= deadline:
            return {"transcribed": False, "text": None, "stub": False,
                    "pending": True, "provider": "speechmatics",
                    "transcript_id": job_id, "status": status,
                    "detail": "Speechmatics job still running; no text yet."}
        time.sleep(2)
    if status != "done":
        return {"transcribed": False, "text": None, "stub": False,
                "provider": "speechmatics", "transcript_id": job_id,
                "status": status,
                "detail": f"Speechmatics job {status}; no text was produced."}
    try:
        tr = httpx.get(f"{base}/v2/jobs/{job_id}/transcript",
                       params={"format": "txt"}, headers=headers,
                       timeout=20, follow_redirects=False)
    except httpx.HTTPError as exc:
        return {"transcribed": False, "text": None, "stub": False,
                "provider": "speechmatics", "transcript_id": job_id,
                "detail": f"Speechmatics transcript fetch failed: {exc}"}
    text = tr.text.strip() if tr.status_code == 200 else ""
    return {"transcribed": bool(text), "text": text or None, "stub": False,
            "provider": "speechmatics", "transcript_id": job_id,
            "detail": ("Real Speechmatics transcription." if text
                       else "Speechmatics produced no text.")}


# ------------------------------------------------------------------ Soniox
def soniox_configured() -> bool:
    return bool(_key("SONIOX_API_KEY"))


def soniox_metered_enabled() -> bool:
    """Metered guard: key presence alone NEVER routes Soniox (no
    recurring free tier; ~$0.10/audio-hour). Explicit owner opt-in
    SONIOX_METERED_ENABLED=true = confirmed credit/spending approval."""
    return _key("SONIOX_METERED_ENABLED").lower() in ("1", "true", "yes")


def soniox_transcribe(audio_bytes: bytes, filename: str = "audio.webm",
                      poll_budget_s: float = 35.0) -> dict:
    """Soniox async STT (verified Dec 20, 2026), fallback only behind
    the metered guard above. Upload -> create -> poll -> transcript;
    uploaded file/transcription deleted best-effort afterwards."""
    key = _key("SONIOX_API_KEY")
    if not key:
        return {"transcribed": False, "text": None, "stub": True,
                "provider": "soniox",
                "detail": "Soniox not configured (SONIOX_API_KEY empty)."}
    if not soniox_metered_enabled():
        return {"transcribed": False, "text": None, "stub": True,
                "provider": "soniox", "metered_guard": True,
                "detail": ("Soniox is metered with no recurring free tier; "
                           "not routed without SONIOX_METERED_ENABLED=true "
                           "(owner opt-in / confirmed credit).")}
    headers = {"Authorization": f"Bearer {key}"}
    base = "https://api.soniox.com"
    file_id = transcription_id = None
    try:
        up = httpx.post(f"{base}/v1/files", headers=headers,
                        files={"file": (filename or "audio.webm", audio_bytes)},
                        timeout=60, follow_redirects=False)
        if up.status_code not in (200, 201):
            return {"transcribed": False, "text": None, "stub": False,
                    "provider": "soniox",
                    "detail": f"Soniox upload HTTP {up.status_code}: {up.text[:200]}"}
        file_id = (up.json() or {}).get("id")
        cr = httpx.post(f"{base}/v1/transcriptions", headers=headers,
                        json={"model": "stt-async-v4", "file_id": file_id},
                        timeout=30, follow_redirects=False)
        if cr.status_code not in (200, 201):
            return {"transcribed": False, "text": None, "stub": False,
                    "provider": "soniox",
                    "detail": f"Soniox create HTTP {cr.status_code}: {cr.text[:200]}"}
        transcription_id = (cr.json() or {}).get("id")
        deadline = time.monotonic() + max(0.0, poll_budget_s)
        status = "queued"
        while True:
            gr = httpx.get(f"{base}/v1/transcriptions/{transcription_id}",
                           headers=headers, timeout=20, follow_redirects=False)
            status = (gr.json() or {}).get("status") or status
            if status in ("completed", "error"):
                break
            if time.monotonic() >= deadline:
                return {"transcribed": False, "text": None, "stub": False,
                        "pending": True, "provider": "soniox",
                        "transcript_id": transcription_id, "status": status,
                        "detail": "Soniox job still running; no text yet."}
            time.sleep(2)
        if status != "completed":
            return {"transcribed": False, "text": None, "stub": False,
                    "provider": "soniox", "transcript_id": transcription_id,
                    "status": status,
                    "detail": "Soniox job errored; no text was produced."}
        tr = httpx.get(f"{base}/v1/transcriptions/{transcription_id}/transcript",
                       headers=headers, timeout=20, follow_redirects=False)
        data = tr.json() if tr.status_code == 200 else {}
        text = (data.get("text") or "").strip()
        if not text and data.get("tokens"):
            text = "".join(t.get("text", "") for t in data["tokens"]
                           if isinstance(t, dict)).strip()
        return {"transcribed": bool(text), "text": text or None, "stub": False,
                "provider": "soniox", "transcript_id": transcription_id,
                "detail": ("Real Soniox transcription (metered, opt-in)."
                           if text else "Soniox produced no text.")}
    except httpx.HTTPError as exc:
        return {"transcribed": False, "text": None, "stub": False,
                "provider": "soniox",
                "detail": f"Soniox request failed: {exc}"}
    finally:
        for path in (f"/v1/transcriptions/{transcription_id}" if transcription_id else None,
                     f"/v1/files/{file_id}" if file_id else None):
            if path:
                try:
                    httpx.delete(f"{base}{path}", headers=headers, timeout=10,
                                 follow_redirects=False)
                except httpx.HTTPError:
                    pass


def gladia_configured() -> bool:
    return bool(_key("GLADIA_API_KEY"))


ROUND2_SLOTS = {
    "agnes": ("AGNES_API_KEY", agnes_configured),
    "tinyfish": ("TINYFISH_API_KEY", tinyfish_configured),
    "diffbot": ("DIFFBOT_TOKEN", diffbot_configured),
    "linkup": ("LINKUP_API_KEY", linkup_configured),
    "ovh": ("OVH_AI_ENDPOINTS_ENABLED+OVH_BASE_URL+OVH_MODEL", ovh_configured),
    "gonka": ("GONKA_BROKER_API_KEY", gonka_configured),
    "you": ("YDC_API_KEY", you_configured),
    "speechmatics": ("SPEECHMATICS_API_KEY", speechmatics_configured),
    "soniox": ("SONIOX_API_KEY", soniox_configured),
    "gladia": ("GLADIA_API_KEY", gladia_configured),
}


def brave_mode_search(query: str, mode: str, max_results: int = 10) -> list[dict]:
    """Brave news/images/videos (monthly credit only, prepay $0 —
    see brave_search warning; never top up). Raises on failure."""
    if mode not in ("news", "images", "videos"):
        raise RuntimeError(f"Brave mode not supported: {mode}")
    key = _key("BRAVE_SEARCH_API_KEY")
    if not key:
        raise RuntimeError("Brave not configured (BRAVE_SEARCH_API_KEY empty)")
    try:
        r = httpx.get(f"https://api.search.brave.com/res/v1/{mode}/search",
                      params={"q": query, "count": max(1, min(max_results, 20))},
                      headers={"X-Subscription-Token": key,
                               "Accept": "application/json"},
                      timeout=20, follow_redirects=False)
    except httpx.HTTPError as exc:
        raise RuntimeError(f"Brave {mode} request failed: {exc}") from exc
    if r.status_code != 200:
        raise RuntimeError(f"Brave {mode} HTTP {r.status_code}: {r.text[:200]}")
    rows = r.json().get("results") or []
    out = []
    for item in rows[:max_results]:
        if not isinstance(item, dict):
            continue
        props = item.get("properties") or {}
        thumb = (item.get("thumbnail") or {}).get("src") or ""
        url = item.get("url") or props.get("url") or ""
        if not url:
            continue
        out.append({"title": item.get("title") or url, "url": url,
                    "summary": str(item.get("description") or "")[:600],
                    "thumbnail": thumb, "source": "brave"})
    return out
