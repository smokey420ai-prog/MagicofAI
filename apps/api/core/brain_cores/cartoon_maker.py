# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Cartoon Maker Core (id ``cartoon_maker``, #37) — self-contained module.

Builds cartoons — script → storyboard → frames → motion. Frames via
Pollinations (free, no key); animated Ken Burns motion renders in
the user's browser on CPU (Canvas/WebM; no server assembly bundled);
voices via the Voice core.
"""
from __future__ import annotations

import db_models as m
from core.brain_cores._common import _name, _poll, build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "cartoon_maker", "number": 37, "name": "Cartoon Maker Core",
    "method": "script → storyboard → Pollinations frames → Ken Burns motion directions (animated WebM renders in-browser on CPU); voices via the Voice core",
    "key_required": None,
    "free_tier": {"provider": "pollinations / browser CPU Canvas-WebM",
                  "limit": "Pollinations free, no key. Motion renders in-browser on CPU; no server assembly or GPU required."},
    "code_kind": "studio_job", "domain": "cartoon making",
}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    name = _name(prompt, "Cartoon")
    beats = ["Setup", "Conflict", "Climax", "Resolution"]
    script = "\n".join(f"{i + 1}. {beat}: {name} — {prompt[:120]}" for i, beat in enumerate(beats))
    frame = _poll(f"cartoon frame, {name}, {prompt[:120]}, flat animation style, vibrant")
    frames = [frame] if frame.get("url") and not frame.get("error") else []
    section = {
        "frames": frames,
        "motion": {"tool": "browser_cpu_canvas_webm", "available": True, "effect": "ken-burns",
                   "note": "Render animated Ken Burns WebM in your browser on CPU (Starframe Cinema / CPU Studio); no server assembly is bundled"},
        "script": script,
        "storyboard": beats,
        "voices": "Voice core (Kokoro / Edge TTS, free)",
    }
    return {
        "cartoon_maker": section,
        "summary": f"Cartoon '{name}' scripted and storyboarded; {len(frames)} frame(s) generated via Pollinations.",
        "done": ["Script written (4 beats)", "Storyboard built", "Frame attempted via Pollinations (free, no key)"],
        "missing": [] if frames else [frame.get("error", "frame unavailable")],
        "verification": "verified-green" if frames else "unverified",
    }


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
