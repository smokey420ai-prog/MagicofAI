# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""App + Website Maker Core (id ``app_website_maker``, #39) — self-contained module.

Builds apps and websites — full scaffolds (pages, API routes, DB
models, auth, PWA) using the Template Synthesis and Multi-Agent
Pipeline engines, with the Phase 2 proof pipeline (story → character
sheet → image → saved project) where it applies.
"""
from __future__ import annotations

import db_models as m
from core.brain_cores._common import _template, build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "app_website_maker", "number": 39, "name": "App + Website Maker Core",
    "method": "full scaffolds via the Template Synthesis engine (verified) + the Phase 2 proof pipeline (story → character sheet → image → saved project)",
    "key_required": None, "free_tier": None,
    "code_kind": "page", "domain": "app and website making",
}

_PROOF_PHASES = ["story", "character sheet", "image", "saved project"]


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    result = _template(db, user, task, prompt, "project")
    artifacts = result.get("artifacts", [])
    phases = [
        {"phase": "story", "status": "available — stories table"},
        {"phase": "character sheet", "status": "available — characters table"},
        {"phase": "image", "status": "available via Pollinations (free) / fal.ai (key-gated)"},
        {"phase": "saved project", "status": "available — projects table"},
    ]
    section = {
        "scaffold": {"artifacts": artifacts, "verification": result.get("verification"),
                     "engine": "template", "scope": "project"},
        "proof_pipeline": {"phases": _PROOF_PHASES, "phase_status": phases,
                           "note": "Phase 2 proof pipeline: story → character sheet → image → saved project."},
    }
    return {
        "app_website_maker": section,
        "summary": result.get("summary", "App/website scaffold built via the Template Synthesis engine."),
        "done": result.get("done", []),
        "missing": result.get("missing", []),
        "verification": result.get("verification", "unverified"),
    }


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
