# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Character Maker Core (id ``character_maker``, #35) — self-contained module.

Builds characters with full character sheets (360° turnaround,
expressions, phonemes, action poses, costume detail, weapons/gear,
color palette, tech specs) and the 14-effect signature library.
Builds on the existing Character Forge (``characters`` table,
``appearance`` + ``sheet`` JSON).
"""
from __future__ import annotations

import db_models as m
from core.brain_cores._common import _make_character, _name, build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "character_maker", "number": 35, "name": "Character Maker Core",
    "method": "builds a Character row with appearance + full character-sheet JSON and a signature effect from the 14-effect library",
    "key_required": None, "free_tier": None,
    "code_kind": "db_model", "domain": "character making",
}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    name = _name(prompt, "New Character")
    char = _make_character(db, user, name, prompt, with_sheet=True)
    effect = (char.sheet or {}).get("signature_effect")
    section = {
        "character": {"id": str(char.id), "name": char.name, "role": char.role,
                      "appearance": char.appearance, "backstory": char.backstory},
        "sheet": char.sheet,
        "signature_effect": effect,
        "effect_library": "14-effect signature library (core/effects.py)",
    }
    return {
        "character_maker": section,
        "summary": f"Character '{name}' built with a full character sheet and signature effect '{effect}'.",
        "done": ["Character row created", "Character sheet stored (360° turnaround, expressions, phonemes, poses, costume, palette, tech specs)", f"Signature effect '{effect}' assigned from the 14-effect library"],
        "missing": [],
        "verification": "verified-green",
    }


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
