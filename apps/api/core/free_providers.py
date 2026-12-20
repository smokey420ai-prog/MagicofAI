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
"""
from __future__ import annotations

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
    return bool(_key("RESEND_API_KEY"))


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
                      params={"key": key, "q": query, "per_page": max_results,
                              "safesearch": "true"}, timeout=20)
        return [{"title": h.get("tags", ""), "url": h.get("webformatURL", ""),
                 "page": h.get("pageURL", ""), "source": "pixabay"}
                for h in r.json().get("hits", [])] if r.status_code == 200 else []
    except Exception:  # noqa: BLE001
        return []


def geoapify_configured() -> bool:
    return bool(_key("GEOAPIFY_API_KEY"))


# ------------------------------------------- Round 2 free providers
# Slots ready-to-drop-in (Dec 19, 2026). Agnes/OVH route in the
# gateway (providers.py); search/STT slots are presence-tested in
# KeyForge until James's free signup verifies live endpoints with
# his key — endpoints are never guessed. Empty env = not configured.
def agnes_configured() -> bool:
    return bool(_key("AGNES_API_KEY"))


def tinyfish_configured() -> bool:
    return bool(_key("TINYFISH_API_KEY"))


def diffbot_configured() -> bool:
    return bool(_key("DIFFBOT_TOKEN"))


def linkup_configured() -> bool:
    return bool(_key("LINKUP_API_KEY"))


def ovh_configured() -> bool:
    return (_key("OVH_AI_ENDPOINTS_ENABLED").lower() in ("1", "true", "yes")
            and bool(_key("OVH_BASE_URL")) and bool(_key("OVH_MODEL")))


def gonka_configured() -> bool:
    return bool(_key("GONKA_BROKER_API_KEY"))


def you_configured() -> bool:
    return bool(_key("YDC_API_KEY"))


def speechmatics_configured() -> bool:
    return bool(_key("SPEECHMATICS_API_KEY"))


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
    "gladia": ("GLADIA_API_KEY", gladia_configured),
}
