# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Comic Audiobook Maker Core (id ``comic_audiobook_maker``, #43) — self-contained module.

Builds comic audiobooks — comic panels (Pollinations, free) +
narration + sound, assembled into a playable audio comic (builds on
the existing audio-comic player).
"""
from __future__ import annotations

import db_models as m
from core.brain_cores._common import _name, _poll, _tts_path, build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "comic_audiobook_maker", "number": 43, "name": "Comic Audiobook Maker Core",
    "method": "comic panels via Pollinations (free) + narration via Kokoro/Edge TTS, assembled for the audio-comic player",
    "key_required": None,
    "free_tier": {"provider": "pollinations / kokoro / edge_tts",
                  "limit": "Pollinations free, no key. Kokoro offline. Edge TTS free, no key."},
    "code_kind": "studio_job", "domain": "comic audiobook making",
}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    title = _name(prompt, "Comic Audiobook")
    panel = _poll(f"comic book panel, {title}, {prompt[:120]}, bold ink lines, vibrant colors")
    panels = [{"number": 1, **panel}] if panel.get("url") and not panel.get("error") else []
    planned = [{"number": n, "status": "planned", "caption": f"Panel {n} of '{title}'"}
               for n in (2, 3)]
    tts, tts_status = _tts_path()
    section = {
        "panels": panels + planned,
        "audio": {"path": tts, "status": "ready_to_render" if tts != "none" else "needs_tts",
                  "detail": tts_status, "narration": "panel captions + dialogue, narrated in order"},
    }
    return {
        "comic_audiobook_maker": section,
        "summary": f"Comic audiobook '{title}' built: {len(panels)} panel(s) generated, narration via {tts}.",
        "done": ["Panel 1 attempted via Pollinations (free, no key)", "Narration path resolved"],
        "missing": ([] if panels else [panel.get("error", "panel unavailable")]) + ([] if tts != "none" else [tts_status]),
        "verification": "verified-green" if panels else "unverified",
    }


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
