# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""AI Avatar Maker Core (id ``avatar_maker``, #34) — self-contained module.

Builds full AI avatars — face, body, skin, hairstyles, outfits, shoes,
colors, accessories, voice presets. Builds on the existing avatar
customizer + Character Forge (the ``characters`` table with
``appearance`` JSON). Images via Pollinations (free, no key) where a
model key is absent.
"""
from __future__ import annotations

import db_models as m
from core.brain_cores._common import _make_character, _name, _poll, build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "avatar_maker", "number": 34, "name": "AI Avatar Maker Core",
    "method": "builds a Character row with full appearance JSON (face, body, skin, hair, outfit, shoes, colors, accessories, voice preset) + a Pollinations portrait",
    "key_required": None,
    "free_tier": {"provider": "pollinations",
                  "limit": "Free image generation, no key, no account (published Dec 2026 — re-check; limits change)."},
    "code_kind": "db_model", "domain": "avatar making",
}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    name = _name(prompt, "New Avatar")
    char = _make_character(db, user, name, prompt, with_sheet=False)
    portrait = _poll(f"avatar portrait of {name}, {char.appearance['hairstyle']} hair, {char.appearance['outfit']}, cinematic")
    avatar = {"id": str(char.id), "name": char.name, "appearance": char.appearance,
              "portrait": portrait}
    section = {
        "avatar": avatar,
        "appearance": char.appearance,
        "portrait_source": portrait.get("source", "pollinations"),
        "portrait_status": "generated" if portrait.get("url") and not portrait.get("error") else "unavailable — honest error, nothing faked",
    }
    return {
        "avatar_maker": section,
        "summary": f"Avatar '{name}' built and saved (character {char.id}).",
        "done": ["Character row created with full appearance JSON", "Portrait attempted via Pollinations (free, no key)"],
        "missing": [] if not portrait.get("error") else [portrait.get("error", "portrait unavailable")],
        "verification": "verified-green" if not portrait.get("error") else "unverified",
    }


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
