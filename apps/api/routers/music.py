"""Stock music search (Jamendo, Dec 19, 2026).

Real Creative Commons tracks for music/audio makers, alongside the
Unsplash stock-photo pattern (``GET /v1/backgrounds/stock``). Every
track carries artist attribution and its exact CC license; NC
(non-commercial) licenses are labelled as such and can be filtered
out with ``commercial_only=true``. Tier gate: ``music_studio``
(Starter+, trial = Universe everything; owner everything free forever).
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import credits, jamendo, plans
from core.deps import get_db
from core.security import get_current_user

router = APIRouter(prefix="/v1", tags=["music"])


@router.get("/music/stock")
def stock_music(
    query: str = Query(default="galaxy ambient", min_length=1, max_length=200),
    limit: int = Query(default=12, ge=1, le=50),
    commercial_only: bool = Query(default=False),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Real Jamendo Creative Commons tracks with attribution + license.

    Free tier is rate-limited; results are cached server-side.
    ``commercial_only=true`` returns only tracks whose CC license
    allows commercial use (no NC term).
    """
    plans.require_feature(db, user, "music_studio")
    if not jamendo.jamendo_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Stock music is not configured yet (no Jamendo Client "
                "ID) — no track was fetched."
            ),
        )
    try:
        tracks = jamendo.search_tracks(
            query, limit=limit, commercial_only=commercial_only
        )
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)
        ) from exc
    return {
        "source": "jamendo",
        "query": query,
        "commercial_only": commercial_only,
        "tracks": tracks,
        "provider_note": jamendo.PROVIDER_NOTE,
    }


class MusicGenerateIn(BaseModel):
    prompt: str = Field(min_length=1, max_length=500)
    genre: str = "lofi"
    mood: str = "dreamy"
    lyrics: str | None = Field(default=None, max_length=4000)
    duration_s: int = 30
    # Dec 23, 2026 Music Studio upgrade (Suno-style workflow, honest
    # free lane): title/style/exclude/instrumental/vocal direction,
    # tempo + key control, and extend/remix/cover variations of the
    # user's own track via seed variation + parent link.
    title: str | None = Field(default=None, max_length=120)
    style_tags: str | None = Field(default=None, max_length=300)
    exclude_tags: str | None = Field(default=None, max_length=200)
    instrumental: bool = True
    vocal_style: str | None = Field(default=None, max_length=80)
    tempo_bpm: int | None = Field(default=None, ge=50, le=180)
    key_shift: int = Field(default=0, ge=-11, le=11)
    mode: str = "generate"  # generate|extend|remix|cover|variation
    variation: int = Field(default=0, ge=0, le=999)
    parent_creation_id: str | None = Field(default=None, max_length=64)


@router.post("/music/generate", status_code=201)
def generate_music(payload: MusicGenerateIn,
                   user: m.User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    """Real generated track (procedural composition, free/cloud):
    prompt/genre/mood/lyrics -> WAV saved to Universe, playable and
    downloadable. Universe = all features; Multiverse $100 = all features + most credits/lowest costs/highest caps; Starter+ capped by plan."""
    plans.require_feature(db, user, "music_studio")
    credits.precheck(db, user, "music")
    from core import music_gen
    mode = payload.mode if payload.mode in (
        "generate", "extend", "remix", "cover", "variation") else "generate"
    seed_extra = f"{mode}:{payload.variation}:{payload.style_tags or ''}"
    wav_bytes, meta = music_gen.compose(
        payload.prompt, payload.genre, payload.mood, payload.duration_s,
        bpm_override=payload.tempo_bpm, key_shift=payload.key_shift,
        seed_extra=seed_extra)
    meta = {**meta, "mode": mode, "variation": payload.variation,
            "title": payload.title, "style_tags": payload.style_tags,
            "exclude_tags": payload.exclude_tags,
            "instrumental": payload.instrumental,
            "vocal_style": payload.vocal_style,
            "parent_creation_id": payload.parent_creation_id,
            "vocal_note": ("Instrumental track." if payload.instrumental else
                           "Vocal direction saved; free lane does not sing "
                           "yet — lyrics can be spoken in Voice Studio "
                           "(labelled spoken), never claimed as singing.")}
    row = m.AiCreation(
        user_id=user.id, kind="music_track",
        title=(payload.title or
               f"{payload.genre.title()} — {payload.prompt[:80]}")[:200],
        prompt=payload.prompt, style=payload.genre,
        provider="procedural-composition",
        license="Generated in Magic of AI — yours to use; no third-party samples.",
        content_type="audio/wav", image_bytes=wav_bytes,
        text_content=payload.lyrics,
        meta={**meta, "lyrics_note": ("Lyrics stored as text; no singing is "
                                      "claimed. Spoken-lyrics TTS is labelled spoken.")
              if payload.lyrics else None})
    db.add(row)
    db.commit()
    credits.spend(db, user, "music")  # final charge on success only
    db.refresh(row)
    return {"creation_id": str(row.id), "title": row.title, **meta,
            "audio_url": f"/v1/makers/creations/{row.id}/audio",
            "download_url": f"/v1/makers/creations/{row.id}/download",
            "in_universe": True, "lyrics": payload.lyrics}


@router.get("/music/genres")
def music_genres(user: m.User = Depends(get_current_user)):
    from core import music_gen
    return {"genres": sorted(music_gen.GENRES), "moods": sorted(music_gen.MOODS),
            "engine": "procedural composition (real generated WAV, free/cloud)",
            "stock_note": "Jamendo stock search is separate; CC licensing, "
                          "commercial licensing pending."}
