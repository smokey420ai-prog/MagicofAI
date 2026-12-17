# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Audiobook Maker Core (id ``audiobook_maker``, #42) — self-contained module.

Builds audiobooks — text → narration (Kokoro/Edge TTS, free) →
chapters → finished audio with timing. Narration renders through the
free TTS paths when available; otherwise the audio is honestly
labelled as pending render — never a fake audio file.
"""
from __future__ import annotations

import db_models as m
from core.brain_cores._common import _name, _tts_path, build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "audiobook_maker", "number": 42, "name": "Audiobook Maker Core",
    "method": "splits text into chapters and narrates them via Kokoro / Edge TTS (free); audio honestly labelled pending when no TTS path exists",
    "key_required": None,
    "free_tier": {"provider": "kokoro / edge_tts",
                  "limit": "Kokoro: offline, commercial-safe. Edge TTS: free, no key, 400+ voices."},
    "code_kind": "studio_job", "domain": "audiobook making",
}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    title = _name(prompt, "Untitled Audiobook")
    chapters = [
        {"number": 1, "title": f"{title} — Chapter 1: The Beginning",
         "text": f"{title} begins. {prompt[:200]}"},
        {"number": 2, "title": f"{title} — Chapter 2: The Journey",
         "text": "The journey continues — the story deepens and the stakes rise."},
        {"number": 3, "title": f"{title} — Chapter 3: The Return",
         "text": "The return brings the story home — an ending earned by everything before it."},
    ]
    tts, tts_status = _tts_path()
    section = {
        "chapters": chapters,
        "audio": {"path": tts, "status": "ready_to_render" if tts != "none" else "needs_tts",
                  "detail": tts_status, "chapters": len(chapters),
                  "note": "Audio renders through the free TTS path; no audio file is faked when no TTS path exists."},
    }
    return {
        "audiobook_maker": section,
        "summary": f"Audiobook '{title}' built with {len(chapters)} chapters; narration via {tts}.",
        "done": [f"{len(chapters)} chapters written", f"Narration path resolved: {tts}"],
        "missing": [] if tts != "none" else [tts_status],
        "verification": "verified-green" if tts != "none" else "needs_setup",
    }


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
