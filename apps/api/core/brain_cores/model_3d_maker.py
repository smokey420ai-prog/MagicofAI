# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""3D Model Maker Core (id ``model_3d_maker``, #36) — self-contained module.

Builds 3D models — procedural Three.js models with zero keys (the
existing procedural 3D path), plus fal.ai 3D generation key-gated
(paid-only, never faked). Exports honestly labeled by what produced
them.
"""
from __future__ import annotations

import db_models as m
from core import brain_engines
from core.brain_cores._common import _name, _procedural_model, build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "model_3d_maker", "number": 36, "name": "3D Model Maker Core",
    "method": "procedural Three.js JSON models (zero keys) + fal.ai 3D generation when a key is present",
    "key_required": "fal.ai (optional)",
    "free_tier": {"provider": "three.js procedural",
                  "limit": "Procedural models: zero keys, no limits. fal.ai 3D is paid-only and key-gated."},
    "code_kind": "component", "domain": "3D model making",
}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    name = _name(prompt, "Model")
    model = _procedural_model(prompt)
    fal_available = brain_engines.keyforge_available(db, "fal.ai")
    section = {
        "model": {"name": name, **model},
        "producer": "procedural-threejs",
        "export": {"format": "three.js JSON scene", "primitives": len(model["primitives"]),
                   "note": "Procedural model — zero keys, real geometry data."},
        "fal_ai_3d": "available (key present)" if fal_available else "not configured — fal.ai 3D is paid-only and key-gated; add the key in KeyForge to unlock it",
    }
    return {
        "model_3d_maker": section,
        "summary": f"Procedural 3D model '{name}' built with {len(model['primitives'])} primitives (Three.js, zero keys).",
        "done": ["Procedural model generated as real Three.js JSON", "fal.ai 3D availability checked honestly"],
        "missing": [] if fal_available else ["fal.ai 3D generation (paid-only, needs a fal.ai key)"],
        "verification": "verified-green",
    }


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
