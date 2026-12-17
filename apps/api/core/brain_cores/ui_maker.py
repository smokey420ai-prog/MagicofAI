# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""UI Maker Core (id ``ui_maker``, #47) — self-contained module.

Builds user interfaces — pages, components, and layouts in the Galaxy
theme (starfield, nebula, glassmorphism) using the Grok workspace
design-ui skills, with 48px touch targets and reduced-motion support.
"""
from __future__ import annotations

import db_models as m
from core.brain_cores._common import _template, build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "ui_maker", "number": 47, "name": "UI Maker Core",
    "method": "builds Galaxy-theme pages/components via the template engine (verified) with 48px touch targets and reduced-motion support",
    "key_required": None, "free_tier": None,
    "code_kind": "page", "domain": "UI making",
}

GALAXY_THEME = {
    "name": "galaxy",
    "starfield": True,
    "nebula": ["#8B5CF6", "#22D3EE", "#1E1B4B"],
    "glassmorphism": True,
    "touch_target_px": 48,
    "reduced_motion": True,
    "accent": "#8B5CF6",
    "note": "Galaxy AI technology theme: deep-space cosmic look (starfields, nebula gradients, glowing accents).",
}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    result = _template(db, user, task, f"Build a page for {prompt} in the Galaxy theme (starfield, nebula, glassmorphism, 48px touch targets, reduced-motion support)", "project")
    artifacts = result.get("artifacts", [])
    section = {
        "page": {"artifacts": artifacts, "verification": result.get("verification"),
                 "engine": "template", "scope": "project"},
        "theme": GALAXY_THEME,
    }
    return {
        "ui_maker": section,
        "summary": result.get("summary", "Galaxy-theme UI page built via the Template Synthesis engine."),
        "done": result.get("done", []),
        "missing": result.get("missing", []),
        "verification": result.get("verification", "unverified"),
    }


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
