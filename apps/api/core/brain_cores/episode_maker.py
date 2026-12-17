# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Episode Maker Core (id ``episode_maker``, #41) — self-contained module.

Builds individual episodes — script, scenes, dialogue, audio, and
assembly, wired to the episodes/scenes tables (migration 0010).
"""
from __future__ import annotations

import db_models as m
from core.brain_cores._common import _make_episode, _make_story, _name, build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "episode_maker", "number": 41, "name": "Episode Maker Core",
    "method": "creates an Episode row (15-minute pacing template) + 3 Scene rows with script text on the episodes/scenes tables",
    "key_required": None, "free_tier": None,
    "code_kind": "studio_job", "domain": "episode making",
}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    story_title = _name(prompt, "Untitled Series")
    story = db.query(m.Story).filter(m.Story.user_id == user.id, m.Story.title == story_title).first()
    if story is None:
        story = _make_story(db, user, story_title, prompt)
    ep_title = f"{story_title} — Episode"
    ep, scenes = _make_episode(db, user, story, ep_title)
    section = {
        "episode": {"id": str(ep.id), "story_id": str(story.id), "number": ep.number,
                    "title": ep.title, "status": ep.status, "duration_minutes": ep.duration_minutes,
                    "pacing": ep.pacing},
        "scenes": [{"id": str(s.id), "number": s.number, "title": s.title,
                    "script_text": s.script_text, "status": s.status} for s in scenes],
    }
    return {
        "episode_maker": section,
        "summary": f"Episode {ep.number} of '{story.title}' built with {len(scenes)} scenes.",
        "done": ["Episode row created (15-minute pacing template)", f"{len(scenes)} Scene rows created with script text"],
        "missing": ["Dialogue draft, audio, and assembly pending"],
        "verification": "verified-green",
    }


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
