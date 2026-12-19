"""AssemblyAI transcription (free credits) — real speech-to-text.

Wired Dec 19, 2026 at owner direction (AssemblyAI chosen over DeepL):
- Upload: ``POST https://api.assemblyai.com/v2/upload`` (raw audio
  bytes) returns an ``upload_url``; a public ``audio_url`` can be
  submitted directly without uploading.
- Submit: ``POST /v2/transcript`` with ``{"audio_url": ...}``.
- Poll: ``GET /v2/transcript/{id}`` until ``completed``/``error`` or
  the caller's time budget runs out. AssemblyAI is asynchronous, so
  a job that is still ``queued``/``processing`` when the budget ends
  is returned as an honest *pending* state with its transcript id —
  completion is never faked, and the id can be polled again later
  (``GET /voice/transcribe/{transcript_id}``).

Free-credit honesty: AssemblyAI signup credits are finite. When they
run out, calls fail honestly (HTTP error surfaced, no text invented)
and the voice path falls through to the next STT provider. No card,
no spending by this build. Activates ONLY when ``ASSEMBLYAI_API_KEY``
is set; the key is never returned to callers.
"""
from __future__ import annotations

import time

from core.config import env_or_setting

ASSEMBLYAI_API_BASE = "https://api.assemblyai.com/v2"
# Per-request HTTP timeout; the overall poll budget is separate and
# must stay inside the Vercel 60s function cap (upload + submit +
# polling + response overhead).
REQUEST_TIMEOUT_S = 20
DEFAULT_POLL_BUDGET_S = 40
POLL_INTERVAL_S = 2.0

PROVIDER_NOTE = (
    "Real speech-to-text by AssemblyAI (free signup credits, finite). "
    "Jobs are asynchronous: a pending result carries a transcript id "
    "to poll again — completion is never faked."
)


def _key() -> str:
    return env_or_setting("ASSEMBLYAI_API_KEY")


def assemblyai_configured() -> bool:
    """True only when the owner configured an AssemblyAI API key."""
    return bool(_key())


def _headers() -> dict:
    return {
        "authorization": _key(),
        "content-type": "application/json",
    }


def _result_out(data: dict) -> dict:
    """Shape an AssemblyAI transcript object into the app result dict.
    ``transcribed`` is True only on a real completed transcript."""
    status = str(data.get("status") or "")
    text = (data.get("text") or "").strip() if status == "completed" else ""
    out = {
        "source": "assemblyai",
        "provider": "assemblyai",
        "transcript_id": data.get("id"),
        "status": status or "unknown",
        "transcribed": bool(text),
        "pending": status in ("queued", "processing"),
        "stub": False,
        "text": text or None,
        "confidence": data.get("confidence"),
        "audio_duration_s": data.get("audio_duration"),
        "language_code": data.get("language_code"),
        "provider_note": PROVIDER_NOTE,
    }
    if status == "completed":
        out["detail"] = (
            "Real AssemblyAI transcription."
            if text else "AssemblyAI completed but returned no text."
        )
    elif status == "error":
        out["detail"] = (
            "AssemblyAI transcription failed: "
            + str(data.get("error") or "unknown error")[:300]
            + " — no text was produced."
        )
    elif out["pending"]:
        out["detail"] = (
            f"AssemblyAI transcription is still {status}; poll "
            f"GET /voice/transcribe/{data.get('id')} for the result. "
            "No text yet — none is faked."
        )
    else:
        out["detail"] = f"AssemblyAI returned status '{status}'; no text was produced."
    return out


def _request(method: str, path: str, headers: dict | None = None, **kwargs) -> dict:
    import httpx

    if not assemblyai_configured():
        raise RuntimeError("AssemblyAI is not configured (no ASSEMBLYAI_API_KEY)")
    merged = {**_headers(), **(headers or {})}
    try:
        with httpx.Client(timeout=REQUEST_TIMEOUT_S) as client:
            resp = client.request(
                method, ASSEMBLYAI_API_BASE + path, headers=merged, **kwargs
            )
    except Exception as exc:  # noqa: BLE001 - surfaced honestly by callers
        raise RuntimeError(f"AssemblyAI request failed: {exc}") from exc
    if resp.status_code not in (200, 201):
        # Never echo the key; AssemblyAI error bodies do not contain it.
        raise RuntimeError(
            f"AssemblyAI request failed: HTTP {resp.status_code}: "
            f"{resp.text[:200]}"
        )
    return resp.json()


def upload_audio(audio_bytes: bytes) -> str:
    """Upload raw audio bytes; returns the AssemblyAI upload_url."""
    if not audio_bytes:
        raise RuntimeError("AssemblyAI upload needs non-empty audio bytes")
    data = _request(
        "POST", "/upload",
        content=audio_bytes,
        headers={**_headers(), "content-type": "application/octet-stream"},
    )
    upload_url = data.get("upload_url") or ""
    if not upload_url:
        raise RuntimeError("AssemblyAI upload returned no upload_url")
    return upload_url


def submit_transcript(audio_url: str) -> dict:
    """Submit an audio URL for transcription; returns the job object."""
    url = (audio_url or "").strip()
    if not url.startswith(("https://", "http://")):
        raise RuntimeError("AssemblyAI transcription needs an http(s) audio_url")
    return _request("POST", "/transcript", json={"audio_url": url})


def get_transcript(transcript_id: str) -> dict:
    """Fetch one transcript job by id (honest current status)."""
    tid = (transcript_id or "").strip()
    if not tid or "/" in tid or ".." in tid:
        raise RuntimeError("Invalid AssemblyAI transcript id")
    return _result_out(_request("GET", f"/transcript/{tid}"))


def _poll(transcript_id: str, budget_s: float) -> dict:
    deadline = time.monotonic() + max(0.0, budget_s)
    while True:
        result = get_transcript(transcript_id)
        if not result["pending"] or time.monotonic() >= deadline:
            return result
        time.sleep(min(POLL_INTERVAL_S, max(0.0, deadline - time.monotonic())))


def transcribe_url(audio_url: str, poll_budget_s: float = DEFAULT_POLL_BUDGET_S) -> dict:
    """Transcribe a public audio URL, polling within the time budget.
    Returns a completed transcript, or an honest pending state with
    the transcript id if AssemblyAI has not finished in time."""
    job = submit_transcript(audio_url)
    result = _result_out(job)
    if result["pending"] and result["transcript_id"]:
        result = _poll(result["transcript_id"], poll_budget_s)
    return result


def transcribe_bytes(
    audio_bytes: bytes, poll_budget_s: float = DEFAULT_POLL_BUDGET_S
) -> dict:
    """Upload audio bytes and transcribe them (same honest pending
    behaviour as ``transcribe_url``)."""
    upload_url = upload_audio(audio_bytes)
    return transcribe_url(upload_url, poll_budget_s=poll_budget_s)
