"""Lunachapter Tales narration via Rewind.ai TTS (v42).

- GET /v1/narration/status (signed-in): honest lane state,
  free-pool/self-budget numbers, estimated usage today, and the
  estimate/commercial/privacy notes (core.rewind_tts docstring
  carries the full limits: in-process counter/cache reset on
  cold start; provider quota is the hard stop; never auto-pay).
- POST /v1/narration/estimate {text} (signed-in, free): chars,
  estimated tokens (conservative 1/char), chunk count, whether
  the uncached remainder fits today's self-budget.
- POST /v1/narration/synthesize {text, voice?, rights_attested,
  title?, idempotency_key?} (signed-in): rights_attested is
  required (422 without — chapter text goes to Rewind.ai, so
  the member attests they hold the rights; AI disclosure is
  owed on publish). Env absent -> 503 key-pending with the
  browser/CPU voice fallback, uncharged. Budget for ALL
  uncached chunks is checked upfront: over the remaining
  self-budget -> 429 queued-next-reset, NO provider call, no
  partial spend of the pool, uncharged. Provider quota/error
  mid-chapter -> 429 queued / 502, completed chunks stay cached
  so resume does not re-spend, uncharged.

Credits (existing policy, unchanged): Lunachapter Tales
audiobook generation is CREDIT_COSTS["audiobook"] = 20 base
credits (tier rate applies, owner James 0), enforced server-side
by core.credits precheck (locked account 403, insufficient 402,
both before any provider spend) + spend_idempotent ONLY after
the full audio succeeds. Send idempotency_key (body or
Idempotency-Key header) per chapter generation: retries/replays
with the same key never double-charge; without a key each
successful synthesize is a new charge. Cache hits save provider
tokens, not credits — the charge is for the generation, and a
same-key replay is the free path. Failed/queued/key-pending
synthesis charges nothing. Voice is allowlist-pattern only and
the model is fixed server-side (REWIND_TTS_MODEL override);
clients can never select a paid model.
"""
from __future__ import annotations

import re
import uuid

from fastapi import APIRouter, Depends, Header, HTTPException
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m
from core import credits, rewind_tts as rw
from core.deps import get_db
from core.security import get_current_user

router = APIRouter(prefix="/v1/narration", tags=["narration"])

_IDEMPOTENCY_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9\-_:.]{0,119}$")
_FALLBACK = "browser/CPU voice"
_CREDITS_NOTE = ("Lunachapter Tales audiobook generation: "
                 "20 base credits on success only (tier rate "
                 "applies, owner James 0); estimate/status are "
                 "free; key-pending/queued/failed synthesis "
                 "charges nothing. Send idempotency_key per "
                 "chapter so retries never double-charge.")


def _status_payload() -> dict:
    return {
        "provider": rw.PROVIDER,
        "feature": rw.FEATURE,
        "state": rw.state(),
        "enabled": rw.configured(),
        "model": rw.model(),
        "voice": rw.DEFAULT_VOICE,
        "daily_free_tokens": rw.DAILY_FREE_TOKENS,
        "self_budget": rw.SELF_BUDGET,
        "estimated_used_today": rw.used_today(),
        "estimated_remaining": rw.remaining_today(),
        "reset": "24h/midnight UTC per provider",
        "estimate_note": "1 token/char conservative estimate, "
                         "rate unverified until first live run",
        "commercial_note": "Kokoro-82M Apache-2.0 model; "
                           "Rewind terms commercial in most "
                           "cases — rights attestation + AI "
                           "disclosure required, verify before "
                           "commercial publishing",
        "privacy_note": "chapter text is sent to Rewind.ai; "
                        "no private/owner content",
        "fallback": None if rw.configured() else _FALLBACK,
        "credits_note": _CREDITS_NOTE,
        "honest_limit": "Usage counter and audio cache are "
                        "in-process and reset on cold start; "
                        "the self-budget is a guardrail, the "
                        "provider quota response is the hard "
                        "stop. Paid plans are never auto-bought.",
    }


@router.get("/status")
def narration_status(user: m.User = Depends(get_current_user)):
    return _status_payload()


class EstimateIn(BaseModel):
    text: str = Field(min_length=1, max_length=rw.MAX_TEXT_CHARS)
    voice: str = Field(default=rw.DEFAULT_VOICE, max_length=32)


def _chunks_or_422(text: str, voice: str) -> list[str]:
    if not rw.valid_voice(voice):
        raise HTTPException(
            status_code=422,
            detail="voice must be a Kokoro voice id like "
                   "'af_heart' (pattern ^[a-z]{2}_[a-z]+$).")
    chunks = rw.chunk_text(text)
    if not chunks:
        raise HTTPException(status_code=422,
                            detail="text is empty")
    return chunks


@router.post("/estimate")
def narration_estimate(body: EstimateIn,
                       user: m.User = Depends(get_current_user)):
    chunks = _chunks_or_422(body.text, body.voice)
    estimated = sum(len(c) for c in chunks)
    cached = sum(1 for c in chunks
                 if rw.cache_get(body.voice, c) is not None)
    needed = sum(len(c) for c in chunks
                 if rw.cache_get(body.voice, c) is None)
    remaining = rw.remaining_today()
    return {
        "provider": rw.PROVIDER, "feature": rw.FEATURE,
        "state": rw.state(), "model": rw.model(),
        "voice": body.voice,
        "chars": len(" ".join(body.text.split())),
        "estimated_tokens": estimated,
        "estimated_tokens_uncached": needed,
        "chunks": len(chunks), "cached_chunks": cached,
        "fits_today": needed <= remaining,
        "remaining": remaining,
        "self_budget": rw.SELF_BUDGET,
        "credits_charged": 0, "credits_note": _CREDITS_NOTE,
    }


class SynthesizeIn(BaseModel):
    text: str = Field(min_length=1, max_length=rw.MAX_TEXT_CHARS)
    voice: str = Field(default=rw.DEFAULT_VOICE, max_length=32)
    rights_attested: bool = False
    title: str | None = Field(default=None, max_length=200)
    idempotency_key: str | None = Field(default=None,
                                        max_length=120)


@router.post("/synthesize")
def narration_synthesize(
        body: SynthesizeIn,
        idempotency_key_header: str | None = Header(
            default=None, alias="Idempotency-Key"),
        user: m.User = Depends(get_current_user),
        db: Session = Depends(get_db)):
    if not body.rights_attested:
        raise HTTPException(
            status_code=422,
            detail="rights_attested is required: chapter text "
                   "is sent to Rewind.ai for narration, so "
                   "attest you hold the rights to this text "
                   "(AI disclosure is required on publish). "
                   "Nothing was sent or charged.")
    chunks = _chunks_or_422(body.text, body.voice)
    idem = (body.idempotency_key or idempotency_key_header
            or "").strip()
    if idem and not _IDEMPOTENCY_RE.match(idem):
        raise HTTPException(status_code=422,
                            detail="idempotency_key shape invalid")
    estimated = sum(len(c) for c in chunks)
    if not rw.configured():
        return JSONResponse(status_code=503, content={
            "state": "key-pending", "enabled": False,
            "provider": rw.PROVIDER, "feature": rw.FEATURE,
            "fallback": _FALLBACK, "credits_charged": 0,
            "estimated_tokens": estimated, "chunks": len(chunks),
            "detail": "Rewind.ai narration is key-pending "
                      "(REWIND_API_KEY not set); use the "
                      "browser/CPU voice fallback. Nothing "
                      "was sent or charged."})
    needed = sum(len(c) for c in chunks
                 if rw.cache_get(body.voice, c) is None)
    remaining = rw.remaining_today()
    if needed > remaining:
        return JSONResponse(status_code=429, content={
            "state": "queued-next-reset", "enabled": True,
            "provider": rw.PROVIDER, "feature": rw.FEATURE,
            "fallback": _FALLBACK, "credits_charged": 0,
            "estimated_tokens": estimated,
            "estimated_tokens_uncached": needed,
            "remaining": remaining, "chunks": len(chunks),
            "reset": "24h/midnight UTC per provider",
            "detail": "Today's free narration pool cannot "
                      "cover this chapter whole, so nothing "
                      "was synthesized or charged (no partial "
                      "spend). It is queued for the next "
                      "reset, or use the browser/CPU voice "
                      "now. Paid plans are never auto-bought."})
    # Existing audiobook policy: locked 403 / insufficient 402
    # BEFORE provider spend; charge only after full success.
    credits.precheck(db, user, "audiobook")
    audio_parts: list[bytes] = []
    content_type = "audio/mpeg"
    cache_hits = 0
    for index, chunk in enumerate(chunks):
        try:
            audio, chunk_type, from_cache = rw.synthesize_chunk(
                chunk, body.voice)
        except rw.RewindError as exc:
            status = 429 if exc.quota else 502
            return JSONResponse(status_code=status, content={
                "state": ("queued-next-reset" if exc.quota
                          else "provider-error"),
                "provider": rw.PROVIDER, "feature": rw.FEATURE,
                "fallback": _FALLBACK, "credits_charged": 0,
                "completed_chunks": index,
                "total_chunks": len(chunks),
                "reset": "24h/midnight UTC per provider",
                "detail": ("Rewind.ai free pool is spent; "
                           "this chapter is queued for the "
                           "next reset. Completed chunks are "
                           "cached, so resume will not "
                           "re-spend them. Nothing was charged "
                           "and no paid plan was bought."
                           if exc.quota else
                           "Rewind.ai narration failed "
                           f"({exc}); completed chunks are "
                           "cached for resume. Nothing was "
                           "charged — try again or use the "
                           "browser/CPU voice.")})
        audio_parts.append(audio)
        if index == 0:
            content_type = chunk_type or content_type
        cache_hits += 1 if from_cache else 0
    charge = credits.spend_idempotent(
        db, user, "audiobook",
        f"narration:{idem}" if idem else f"narration:{uuid.uuid4().hex}",
        note="Lunachapter Tales narration (Rewind.ai)")
    cache_label = ("hit" if cache_hits == len(chunks)
                   else "partial" if cache_hits else "miss")
    return Response(
        content=b"".join(audio_parts), media_type=content_type,
        headers={
            "X-Narration-Provider": rw.PROVIDER,
            "X-Narration-Model": rw.model(),
            "X-Narration-Voice": body.voice,
            "X-Narration-Estimated-Tokens": str(estimated),
            "X-Narration-Chunks": str(len(chunks)),
            "X-Narration-Cache": cache_label,
            "X-Credits-Charged": str(charge["credits_charged"]),
            "X-Credits-Charged-Now": str(
                bool(charge.get("charged_now"))).lower(),
        })
