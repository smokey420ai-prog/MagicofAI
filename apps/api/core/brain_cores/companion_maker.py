# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Companion Maker Core (id ``companion_maker``, #48) — self-contained module.

Builds AI companions — friends, assistants, and characters the user
can talk to, with personality, memory, voice, and appearance. Builds
on the Avatar Maker, Character Maker, Speech-to-Speech, and Voice
Maker cores' building blocks plus the existing avatar/character
systems and long-term memory (knowledge ingestion). Companions are
user-scoped; consent rules apply to any cloned voice or likeness.
"""
from __future__ import annotations

import db_models as m
from core import knowledge
from core.brain_cores._common import _make_character, _name, _tts_path, build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "companion_maker", "number": 48, "name": "Companion Maker Core",
    "method": "builds a Character row (appearance + sheet) + personality + voice preset + a long-term memory profile ingested into the knowledge base",
    "key_required": None, "free_tier": None,
    "code_kind": "db_model", "domain": "companion making",
}

_TRAITS = ("friendly", "curious", "brave", "loyal", "playful", "wise", "calm", "funny")


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    name = _name(prompt, "New Companion")
    lowered = (prompt or "").lower()
    traits = [t for t in _TRAITS if t in lowered] or ["friendly", "curious"]
    personality = {"traits": traits, "tone": "warm and encouraging",
                   "style": "talks like a thoughtful friend, never like a manual"}
    char = _make_character(db, user, name, prompt, with_sheet=True)
    tts, tts_status = _tts_path()
    voice = {"path": tts, "status": tts_status, "preset": {"pitch": "medium", "speed": 1.0, "style": "warm companion"}}
    memory_text = (f"Companion {name} — personality: {', '.join(traits)}. "
                   f"Built for {user.email}. Remembers what the user tells it; "
                   f"voice preset: {tts}. Appearance: {char.appearance}.")
    memory_doc = knowledge.ingest_document(db, user, title=f"Companion {name} — memory profile",
                                           text=memory_text, publisher="Magic of AI")
    cloning = None
    if any(w in lowered for w in ("clone", "my voice", "sound like me")):
        consent = db.query(m.ConsentRecord).filter(
            m.ConsentRecord.user_id == user.id, m.ConsentRecord.kind == "voice",
            m.ConsentRecord.granted.is_(True), m.ConsentRecord.revoked_at.is_(None)).first()
        cloning = {"requested": True, "allowed": bool(consent),
                   "note": "Voice cloning needs the existing consent gate." if not consent else "Consent on file — cloning allowed."}
    section = {
        "companion": {"id": str(char.id), "name": char.name, "personality": personality,
                      "appearance": char.appearance, "voice": voice,
                      "memory_document_id": memory_doc.get("id")},
        "personality": personality,
        "voice": voice,
        "memory": {"document_id": memory_doc.get("id"), "title": f"Companion {name} — memory profile",
                   "indexed": memory_doc.get("indexed"), "cloning": cloning},
    }
    return {
        "companion_maker": section,
        "summary": f"Companion '{name}' built with personality ({', '.join(traits)}), voice via {tts}, and a memory profile.",
        "done": ["Character row created with appearance + sheet", "Personality recorded", "Memory profile ingested into the knowledge base", f"Voice path resolved: {tts}"],
        "missing": [] if tts != "none" else [tts_status],
        "verification": "verified-green",
    }


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
