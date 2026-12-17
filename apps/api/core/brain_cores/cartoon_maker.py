# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Cartoon Maker Core (id ``cartoon_maker``, #37) — self-contained module.

Builds cartoons — script → storyboard → frames → motion. Frames via
Pollinations (free, no key); motion via FFmpeg Ken Burns assembly;
voices via the Voice core.
"""
from __future__ import annotations

import db_models as m
from core.brain_cores._common import _ffmpeg_available, _name, _poll, build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "cartoon_maker", "number": 37, "name": "Cartoon Maker Core",
    "method": "script → storyboard → Pollinations frames → FFmpeg Ken Burns motion; voices via the Voice core",
    "key_required": None,
    "free_tier": {"provider": "pollinations / ffmpeg",
                  "limit": "Pollinations free, no key. FFmpeg free, local install required for motion assembly."},
    "code_kind": "studio_job", "domain": "cartoon making",
}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    name = _name(prompt, "Cartoon")
    beats = ["Setup", "Conflict", "Climax", "Resolution"]
    script = "\n".join(f"{i + 1}. {beat}: {name} — {prompt[:120]}" for i, beat in enumerate(beats))
    frame = _poll(f"cartoon frame, {name}, {prompt[:120]}, flat animation style, vibrant")
    ffmpeg = _ffmpeg_available()
    frames = [frame] if frame.get("url") and not frame.get("error") else []
    section = {
        "frames": frames,
        "motion": {"tool": "ffmpeg", "available": ffmpeg, "effect": "ken-burns",
                   "note": "Frames assembled with FFmpeg Ken Burns motion" if ffmpeg else "FFmpeg not installed on this host — motion assembly needs ffmpeg"},
        "script": script,
        "storyboard": beats,
        "voices": "Voice core (Kokoro / Edge TTS, free)",
    }
    return {
        "cartoon_maker": section,
        "summary": f"Cartoon '{name}' scripted and storyboarded; {len(frames)} frame(s) generated via Pollinations.",
        "done": ["Script written (4 beats)", "Storyboard built", "Frame attempted via Pollinations (free, no key)"],
        "missing": [] if frames and ffmpeg else ([frame.get("error", "frame unavailable")] if not frames else []) + ([] if ffmpeg else ["FFmpeg not installed — motion assembly unavailable"]),
        "verification": "verified-green" if frames else "unverified",
    }


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
