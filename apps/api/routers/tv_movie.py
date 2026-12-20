"""TV Show Maker + Movie Maker studios (Dec 19, 2026 — owner direction).

Idea/prompt -> title, logline, cast, episode/season structure (TV) or
acts/scenes (movie), script, scene storyboard images (Pollinations,
AI Horde fallback naming), voiceover/dialogue audio on demand
(ElevenLabs), trailer/teaser package, saved as a real Project row
(Universe Library), exportable JSON package.
Honest limit: this is a script+storyboard+audio production package.
Persistent full video rendering is NOT claimed — no rendered video
is faked. Tier: Creator+/trial (tv_movie_studio), owner unlimited.
"""
from __future__ import annotations

import json
import re
import urllib.parse
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import credits, gateway, plans, voice
from core.deps import get_db
from core.gateway import GatewayError, to_http_error
from core.ids import as_uuid
from core.security import get_current_user

router = APIRouter(prefix="/v1/tv-movie", tags=["tv-movie"])
LIMIT_NOTE = ("Production package: script + storyboard images + voiceover audio + trailer package. "
              "Persistent full video rendering is a labeled limit — no rendered video is claimed.")


def _storyboard_url(prompt: str, seed: int) -> str:
    q = urllib.parse.quote(prompt[:300])
    return f"https://image.pollinations.ai/prompt/{q}?width=1280&height=720&seed={seed}&nologo=true"


def _fallback_package(kind: str, idea: str, genre: str, tone: str, episodes: int) -> dict[str, Any]:
    title = " ".join(idea.strip().split()[:5]).title() or "Untitled Galaxy"
    cast = [
        {"name": "Nova", "role": "Lead", "description": "Driven hero at the center of the story."},
        {"name": "Gody", "role": "Mentor", "description": "Wizard guide with a secret."},
        {"name": "Onyx", "role": "Antagonist", "description": "Shadow rival who wants the same prize."},
    ]
    if kind == "tv":
        structure = [{"season": 1, "episodes": [
            {"number": i + 1, "title": f"Episode {i + 1}: The Turn",
             "summary": f"{idea} — stakes rise, a choice cannot be undone, next hook opens."}
            for i in range(episodes)]}]
        scenes = [{"scene": i + 1, "heading": f"INT. GALAXY STATION - {'DAY' if i % 2 else 'NIGHT'}",
                   "action": f"Beat {i + 1} of the pilot: {idea}",
                   "dialogue": "NOVA: We don't get a second sky. We move now."} for i in range(6)]
    else:
        structure = [{"act": 1, "title": "Setup", "summary": idea},
                     {"act": 2, "title": "Confrontation", "summary": "The plan fails; cost rises."},
                     {"act": 3, "title": "Resolution", "summary": "The choice that cannot be undone."}]
        scenes = [{"scene": i + 1, "heading": f"EXT. OUTER SPACE - {'DAY' if i % 2 else 'NIGHT'}",
                   "action": f"Beat {i + 1}: {idea}",
                   "dialogue": "NOVA: Wish upon a galaxy star — then fly."} for i in range(8)]
    return {"title": title, "logline": f"A {tone} {genre} story: {idea}", "cast": cast,
            "structure": structure, "scenes": scenes,
            "script": "\n\n".join(f"{s['heading']}\n{s['action']}\n{s['dialogue']}" for s in scenes),
            "trailer": {"teaser_script": f"In a galaxy of wishes… {title}. Coming soon to Magic of AI.",
                        "tagline": "Wish upon a galaxy star.", "duration_s": 30}}


def _parse_package(text: str, kind: str, idea: str, genre: str, tone: str,
                   episodes: int) -> tuple[dict[str, Any], bool]:
    """Returns (package, template_fallback). Template fallback is
    always labeled as such — never passed off as AI-generated."""
    mjson = re.search(r"\{.*\}", text or "", re.S)
    if mjson:
        try:
            data = json.loads(mjson.group(0))
            if isinstance(data, dict) and data.get("title") and data.get("scenes"):
                return data, False
        except Exception:
            pass
    pkg = _fallback_package(kind, idea, genre, tone, episodes)
    if text and len(text) > 200:
        pkg["script"] = text[:12000]
    return pkg, True


def _out(row: m.Project) -> dict[str, Any]:
    meta = row.meta or {}
    pkg = meta.get("package") or {}
    template = bool(pkg.get("template_fallback")
                    or row.status == "template_fallback_package")
    return {"id": str(row.id), "kind": row.kind, "title": row.title, "status": row.status,
            "brief": row.brief, "package": meta.get("package"), "limit_note": LIMIT_NOTE,
            "generation_source": ("template_fallback" if template else "ai_model"),
            "template_fallback": template, "stub": template,
            "created_at": row.created_at.isoformat() if row.created_at else None,
            "in_universe": True}


class GenerateIn(BaseModel):
    kind: str = Field(pattern="^(tv|movie)$")
    idea: str = Field(min_length=3, max_length=2000)
    genre: str = Field(default="sci-fi fantasy", max_length=80)
    tone: str = Field(default="epic", max_length=80)
    episodes: int = Field(default=6, ge=1, le=12)
    storyboard_panels: int = Field(default=6, ge=1, le=8)


@router.post("/generate", status_code=201)
def generate(payload: GenerateIn, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "tv_movie_studio")
    label = "TV show (season 1 episode structure + pilot script)" if payload.kind == "tv" else "movie (3 acts + scenes)"
    prompt = (
        f"Create a {label} production package as JSON only with keys: title, logline, "
        "cast (array of {name, role, description}, 3-5), structure (TV: [{season, episodes:[{number,title,summary}]}]; "
        "movie: [{act,title,summary}]), scenes (array of {scene, heading, action, dialogue}, 6-8), "
        "script (formatted script text), trailer ({teaser_script, tagline, duration_s}). "
        f"Idea: {payload.idea}. Genre: {payload.genre}. Tone: {payload.tone}. "
        f"Episodes: {payload.episodes}. Original characters only, no copyrighted franchises.")
    mark = credits.pending_mark(db)
    try:
        result = gateway.route_job(db, user, job_type="draft", tier="standard", prompt=prompt)
    except GatewayError as exc:
        credits.refund_since(db, user, mark, "gateway_job",
                             "gateway failure")
        raise to_http_error(exc)
    pkg, template = _parse_package(
        result.get("output") or "", payload.kind, payload.idea,
        payload.genre, payload.tone, payload.episodes)
    if result.get("stub"):
        template = True
    if template:
        # No real model output: the template package is free.
        credits.refund_since(db, user, mark, "gateway_job",
                             "template fallback — no model output")
    pkg["template_fallback"] = template
    pkg["generation_source"] = "template_fallback" if template else "ai_model"
    scenes = pkg.get("scenes") or []
    pkg["storyboard"] = [
        {"scene": s.get("scene", i + 1),
         "caption": (s.get("action") or s.get("heading") or "")[:200],
         "image_url": _storyboard_url(
             f"cinematic film storyboard frame, {payload.genre}, {s.get('action','')} {s.get('heading','')}, galaxy nebula lighting, 16:9",
             seed=1000 + i * 77),
         "provider": "pollinations (AI Horde fallback in Image Studio)"}
        for i, s in enumerate(scenes[:payload.storyboard_panels])]
    pkg["kind"] = payload.kind
    pkg["render_state"] = "storyboard_package"
    pkg["limit_note"] = LIMIT_NOTE
    row = m.Project(user_id=user.id, title=str(pkg.get("title") or "Untitled")[:255],
                    kind=f"{payload.kind}_show" if payload.kind == "tv" else "movie",
                    status=("template_fallback_package" if template
                            else "storyboard_package"),
                    brief=payload.idea,
                    story_text=str(pkg.get("script") or "")[:20000],
                    meta={"package": pkg, "genre": payload.genre, "tone": payload.tone})
    db.add(row); db.commit(); db.refresh(row)
    return _out(row)


@router.get("/projects")
def list_projects(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (db.query(m.Project).filter(m.Project.user_id == user.id,
                                       m.Project.kind.in_(["tv_show", "movie"]))
            .order_by(m.Project.created_at.desc()).limit(50).all())
    return {"projects": [_out(r) for r in rows],
            "unlocked": plans.has_feature(db, user, "tv_movie_studio"), "limit_note": LIMIT_NOTE}


def _get(db: Session, user: m.User, project_id: str) -> m.Project:
    try:
        pid = as_uuid(project_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Project not found")
    row = (db.query(m.Project).filter(m.Project.id == pid, m.Project.user_id == user.id,
                                      m.Project.kind.in_(["tv_show", "movie"])).first())
    if row is None:
        raise HTTPException(status_code=404, detail="Project not found")
    return row


@router.get("/projects/{project_id}")
def get_project(project_id: str, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _out(_get(db, user, project_id))


@router.get("/projects/{project_id}/export")
def export_project(project_id: str, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = _get(db, user, project_id)
    pkg = (row.meta or {}).get("package") or {}
    return {"export_format": "magic-of-ai-tv-movie-package-v1", "title": row.title,
            "kind": row.kind, "status": row.status,
            "generation_source": pkg.get("generation_source")
            or ("template_fallback" if row.status == "template_fallback_package"
                else "ai_model"),
            "template_fallback": bool(pkg.get("template_fallback")
                                      or row.status == "template_fallback_package"),
            "script": pkg.get("script"), "storyboard": pkg.get("storyboard"),
            "cast": pkg.get("cast"), "structure": pkg.get("structure"),
            "trailer": pkg.get("trailer"), "limit_note": LIMIT_NOTE,
            "audio_note": "Generate voiceover via POST /v1/tv-movie/projects/{id}/voiceover (ElevenLabs MP3)."}


class VoiceoverIn(BaseModel):
    text: str | None = Field(default=None, max_length=1000)
    part: str = Field(default="trailer", pattern="^(trailer|script|dialogue)$")


@router.post("/projects/{project_id}/voiceover")
def voiceover(project_id: str, payload: VoiceoverIn,
              user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "tv_movie_studio")
    row = _get(db, user, project_id)
    pkg = (row.meta or {}).get("package") or {}
    text = (payload.text or "").strip()
    if not text:
        if payload.part == "trailer":
            text = (pkg.get("trailer") or {}).get("teaser_script") or row.title
        elif payload.part == "dialogue":
            text = " ".join(s.get("dialogue", "") for s in (pkg.get("scenes") or [])[:4])
        else:
            text = (pkg.get("script") or "")[:1000]
    if not text.strip():
        raise HTTPException(status_code=422, detail="No text to voice.")
    try:
        return voice.synthesize(db, user, text[:1000])
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Voiceover failed: {exc}")
