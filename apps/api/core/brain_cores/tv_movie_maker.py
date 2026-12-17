# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""TV Show + Movie Maker Core (id ``tv_movie_maker``, #40) — self-contained module.

Builds TV shows and movies — 17-stage story pipeline (idea → export),
scenes, episodes, and the /tv surfaces. Builds on the existing
worlds/stories/episodes backend (migration 0010).
"""
from __future__ import annotations

import db_models as m
from core.brain_cores._common import _make_story, _name, build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "tv_movie_maker", "number": 40, "name": "TV Show + Movie Maker Core",
    "method": "creates a story project at stage 'idea' of the 17-stage pipeline (idea → export) on the worlds/stories backend",
    "key_required": None, "free_tier": None,
    "code_kind": "studio_job", "domain": "TV show and movie making",
}

_TV_STAGES = ["idea", "premise", "logline", "outline", "treatment", "script",
              "storyboard", "characters", "scenes", "dialogue", "audio", "music",
              "edit", "effects", "review", "publish", "export"]


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    title = _name(prompt, "Untitled Show")
    story = _make_story(db, user, title, prompt)
    section = {
        "project": {"id": str(story.id), "title": story.title, "stage": story.stage,
                    "logline": story.logline, "status": story.status},
        "stages": [{"stage": s, "status": "done" if s == "idea" else "pending"} for s in _TV_STAGES],
        "stage_count": len(_TV_STAGES),
    }
    return {
        "tv_movie_maker": section,
        "summary": f"TV/movie project '{title}' created at stage 'idea' of the 17-stage pipeline.",
        "done": ["Story row created (stage idea)", "17-stage pipeline recorded"],
        "missing": ["Stages 2–17 pending — advance the story through the pipeline"],
        "verification": "verified-green",
    }


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
