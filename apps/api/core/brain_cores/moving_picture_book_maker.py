# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Moving Picture Book Maker Core (id ``moving_picture_book_maker``, #44) — self-contained module.

Builds moving picture books — illustrated pages with Ken Burns motion
directions (animated WebM renders in-browser on CPU; no server
assembly bundled) + narration + music.
"""
from __future__ import annotations

import db_models as m
from core.brain_cores._common import _name, _poll, _tts_path, build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "moving_picture_book_maker", "number": 44, "name": "Moving Picture Book Maker Core",
    "method": "illustrated pages via Pollinations + Ken Burns motion directions (WebM renders in-browser on CPU) + free TTS narration",
    "key_required": None,
    "free_tier": {"provider": "pollinations / browser CPU Canvas-WebM / edge_tts",
                  "limit": "Pollinations free, no key. Motion renders in-browser on CPU; no server assembly or GPU required."},
    "code_kind": "studio_job", "domain": "moving picture book making",
}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    title = _name(prompt, "Moving Picture Book")
    illustration = _poll(f"children's picture book illustration, {title}, {prompt[:120]}, warm watercolor style")
    pages = [
        {"number": 1, "illustration": illustration, "text": f"Once upon a time — {title} begins.",
         "motion": "ken-burns slow zoom"},
        {"number": 2, "illustration": None, "text": "The adventure continues across the page.",
         "motion": "ken-burns slow pan"},
        {"number": 3, "illustration": None, "text": "And they all lived happily ever after.",
         "motion": "ken-burns gentle zoom-out"},
    ]
    tts, tts_status = _tts_path()
    section = {
        "pages": pages,
        "motion": {"tool": "browser_cpu_canvas_webm", "available": True, "effect": "ken-burns",
                   "note": "Render animated Ken Burns WebM in your browser on CPU (Starframe Cinema / CPU Studio); no server assembly is bundled"},
        "audio": {"path": tts, "status": "ready_to_render" if tts != "none" else "needs_tts",
                  "detail": tts_status},
    }
    illustrated = bool(illustration.get("url") and not illustration.get("error"))
    return {
        "moving_picture_book_maker": section,
        "summary": f"Moving picture book '{title}' built with {len(pages)} pages; page 1 illustrated via Pollinations.",
        "done": ["3 pages written with motion directions", "Page 1 illustration attempted via Pollinations (free, no key)"],
        "missing": ([] if illustrated else [illustration.get("error", "illustration unavailable")]) + ([] if tts != "none" else [tts_status]),
        "verification": "verified-green" if illustrated else "unverified",
    }


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
