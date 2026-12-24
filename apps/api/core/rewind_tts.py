"""Rewind.ai TTS lane for Lunachapter Tales narration (v42).

Provider named honestly: Rewind.ai, model hexgrad/kokoro-82m
(Kokoro-82M, Apache-2.0), voice af_heart default. Free account
verified Dec 24, 2026: 5,000 tokens/day + 10k signup, 24h reset,
no card. Paid plans exist — HARD STOP: this lane never auto-pays,
tops up, or upgrades; provider quota/429 means queued until the
next reset, uncharged. Env-gated on REWIND_API_KEY (absent =
state "key-pending", browser/CPU voice fallback, never faked).
REWIND_TTS_MODEL may override the model server-side; clients can
never choose a (paid) model.

Token-per-char rate is NOT publicly defined, so the lane self-
caps conservatively at an estimated 1 token/char against a
4,500 estimated-token daily self-budget (reserve under the
5,000 free pool), chunking text sentence-aware at <=900 chars.
The estimate is unverified until the first live run — status
says so plainly.

HONEST LIMITS: the daily usage counter and the audio cache are
in-process only. A serverless cold start resets both, so the
self-budget is a guardrail, not provider truth; the provider's
own quota response is the hard stop. Durable cache/usage is
queued on R2/B2. Cache: sha256(model|voice|text) -> audio bytes,
bounded ~32 entries / 16MB LRU; completed chunks are cached
immediately so a quota-interrupted chapter resumes without
re-spending the pool on finished chunks. Concatenated chunk
audio assumes a streamable format (mp3 frames); if the provider
returns WAV for a multi-chunk chapter, naive concatenation may
not play cleanly — a proper mux is queued, single-chunk audio is
always exact provider bytes.

Privacy/commercial: chapter text is sent to Rewind.ai (no
private/owner content — the router requires a rights attestation
and the frontend owes an AI disclosure; Rewind terms allow
commercial use in most cases, verify before commercial
publishing).
"""
from __future__ import annotations

import datetime as dt
import hashlib
import os
import re
import threading
from collections import OrderedDict

import httpx

PROVIDER = "Rewind.ai"
FEATURE = "Lunachapter Tales narration"
API_URL = "https://api.rewind.ai/v1/tts/"
DEFAULT_MODEL = "hexgrad/kokoro-82m"
DEFAULT_VOICE = "af_heart"
VOICE_RE = re.compile(r"^[a-z]{2}_[a-z]+$")
DAILY_FREE_TOKENS = 5_000
SELF_BUDGET = 4_500
MAX_CHUNK_CHARS = 900
MAX_TEXT_CHARS = 60_000
CACHE_MAX_ENTRIES = 32
CACHE_MAX_BYTES = 16 * 1024 * 1024

_LOCK = threading.Lock()
_USAGE: dict[str, int] = {}  # UTC date -> estimated tokens spent
_CACHE: "OrderedDict[str, tuple[bytes, str]]" = OrderedDict()
_CACHE_BYTES = 0


class RewindError(Exception):
    """Provider failure. quota=True means the free pool is spent
    (429/quota wording): queued until reset, never auto-pay."""

    def __init__(self, message: str, status: int | None = None,
                 quota: bool = False):
        super().__init__(message)
        self.status = status
        self.quota = quota


def _env(name: str) -> str:
    return (os.environ.get(name) or "").strip()


def configured() -> bool:
    return bool(_env("REWIND_API_KEY"))


def state() -> str:
    return "live" if configured() else "key-pending"


def model() -> str:
    return _env("REWIND_TTS_MODEL") or DEFAULT_MODEL


def valid_voice(voice: str) -> bool:
    return bool(voice) and len(voice) <= 32 \
        and bool(VOICE_RE.match(voice))


# --- chunking / estimate ---------------------------------------------

_SENTENCE_RE = re.compile(r"[^.!?…]+(?:[.!?…]+[\"'”’)]*)?\s*")


def chunk_text(text: str, max_chars: int = MAX_CHUNK_CHARS) -> list[str]:
    """Sentence-aware chunks of at most ``max_chars``. A single
    over-long sentence splits on whitespace, then hard-splits a
    single over-long word. Empty/whitespace text -> []."""
    cleaned = " ".join((text or "").split())
    if not cleaned:
        return []
    pieces: list[str] = []
    for sentence in _SENTENCE_RE.findall(cleaned):
        sentence = sentence.strip()
        if not sentence:
            continue
        while len(sentence) > max_chars:
            cut = sentence.rfind(" ", 0, max_chars + 1)
            if cut <= 0:
                cut = max_chars
                pieces.append(sentence[:cut])
                sentence = sentence[cut:].strip()
            else:
                pieces.append(sentence[:cut].strip())
                sentence = sentence[cut:].strip()
        if sentence:
            pieces.append(sentence)
    chunks: list[str] = []
    current = ""
    for piece in pieces:
        candidate = f"{current} {piece}".strip()
        if len(candidate) <= max_chars:
            current = candidate
        else:
            if current:
                chunks.append(current)
            current = piece
    if current:
        chunks.append(current)
    return chunks


def estimate_tokens(text: str) -> int:
    """Conservative self-cap estimate: 1 token per character of
    the chunked (whitespace-normalized) text."""
    return sum(len(c) for c in chunk_text(text))


# --- in-process usage + cache ----------------------------------------

def _today() -> str:
    return dt.datetime.now(dt.timezone.utc).date().isoformat()


def used_today() -> int:
    with _LOCK:
        return _USAGE.get(_today(), 0)


def remaining_today() -> int:
    return max(0, SELF_BUDGET - used_today())


def _record_usage(estimated_tokens: int) -> None:
    with _LOCK:
        today = _today()
        # Drop stale days so the dict never grows unbounded.
        for day in [d for d in _USAGE if d != today]:
            del _USAGE[day]
        _USAGE[today] = _USAGE.get(today, 0) + int(estimated_tokens)


def cache_key(voice: str, text: str) -> str:
    return hashlib.sha256(
        f"{model()}|{voice}|{text}".encode()).hexdigest()


def cache_get(voice: str, text: str) -> tuple[bytes, str] | None:
    with _LOCK:
        hit = _CACHE.get(cache_key(voice, text))
        if hit is not None:
            _CACHE.move_to_end(cache_key(voice, text))
        return hit


def cache_put(voice: str, text: str, audio: bytes,
              content_type: str) -> None:
    global _CACHE_BYTES
    if not audio or len(audio) > CACHE_MAX_BYTES:
        return
    with _LOCK:
        key = cache_key(voice, text)
        old = _CACHE.pop(key, None)
        if old is not None:
            _CACHE_BYTES -= len(old[0])
        _CACHE[key] = (audio, content_type)
        _CACHE_BYTES += len(audio)
        while len(_CACHE) > CACHE_MAX_ENTRIES \
                or _CACHE_BYTES > CACHE_MAX_BYTES:
            _, (evicted, _) = _CACHE.popitem(last=False)
            _CACHE_BYTES -= len(evicted)


def reset_state_for_tests() -> None:
    """Test seam: clear usage + cache (cold-start equivalent)."""
    global _CACHE_BYTES
    with _LOCK:
        _USAGE.clear()
        _CACHE.clear()
        _CACHE_BYTES = 0


# --- provider call ----------------------------------------------------

def call_provider(text: str, voice: str) -> tuple[bytes, str]:
    """One chunk via Rewind (OpenAI-format TTS body). Returns
    (audio bytes, content-type). Raises RewindError on any
    provider/transport failure; quota errors flagged. This is
    the mockable seam for tests."""
    try:
        resp = httpx.post(
            API_URL,
            headers={"Authorization": f"Bearer {_env('REWIND_API_KEY')}",
                     "Content-Type": "application/json"},
            json={"model": model(), "voice": voice, "input": text},
            timeout=30.0)
    except Exception as exc:  # transport failure, never fake audio
        raise RewindError(f"Rewind.ai unreachable: {exc}") from exc
    content_type = (resp.headers.get("content-type") or "") \
        .split(";")[0].strip().lower()
    if resp.status_code != 200 or content_type == "application/json":
        detail = ""
        try:
            body = resp.json()
            if isinstance(body, dict):
                err = body.get("error") or body.get("detail") \
                    or body.get("message") or ""
                detail = str(err.get("message") if isinstance(err, dict)
                             else err)[:300]
        except Exception:
            detail = (resp.text or "")[:300]
        lowered = detail.lower()
        quota = resp.status_code == 429 or any(
            word in lowered for word in
            ("quota", "rate limit", "insufficient", "exceeded",
             "tokens", "limit"))
        raise RewindError(
            detail or f"Rewind.ai HTTP {resp.status_code}",
            status=resp.status_code, quota=quota)
    if not resp.content:
        raise RewindError("Rewind.ai returned empty audio",
                          status=resp.status_code)
    return resp.content, content_type or "audio/mpeg"


def synthesize_chunk(text: str, voice: str) -> tuple[bytes, str, bool]:
    """(audio, content_type, from_cache). Cache hits spend no
    provider tokens and record no usage; a fresh chunk records
    its estimated usage only after provider success, then caches
    immediately so an interrupted chapter can resume."""
    hit = cache_get(voice, text)
    if hit is not None:
        return hit[0], hit[1], True
    audio, content_type = call_provider(text, voice)
    _record_usage(len(text))
    cache_put(voice, text, audio, content_type)
    return audio, content_type, False
