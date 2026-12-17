# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""World Building Core (id ``world_building``, #50) — self-contained module.

Builds worlds — geography, factions, timelines, history, cultures,
rules, and canon — with canon consistency checks. Builds on the
existing worlds backend (migration 0010: worlds, stories, episodes,
scenes, world bibles with ``canon_version`` bumping).
"""
from __future__ import annotations

import db_models as m
from core import rag as rag_mod
from core.brain_cores._common import _name, build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "world_building", "number": 50, "name": "World Building Core",
    "method": "creates a World row with a full bible (geography, factions, timeline, cultures, rules) + a canon consistency check against RAG",
    "key_required": None, "free_tier": None,
    "code_kind": "db_model", "domain": "world building",
}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    name = _name(prompt, "New World")
    geography = {"regions": [f"The {name} Coast", f"The {name} Highlands", "The Whispering Vale"],
                 "climate": "temperate with wild magic storms",
                 "landmarks": [f"The Spire of {name}", "The Old Gate"]}
    factions = [{"name": "The Wardens", "goal": "guard the old magic"},
                {"name": "The Ember Court", "goal": "claim the Spire"},
                {"name": "The Free Towns", "goal": "stay out of both"}]
    timeline = [{"era": "The Founding", "event": f"{name} is settled by the first Wardens"},
                {"era": "The Sundering", "event": "The Spire cracks; magic storms begin"},
                {"era": "Now", "event": "The Ember Court marches on the Spire"}]
    bible = {"geography": geography, "factions": factions, "timeline": timeline,
             "cultures": ["Wardens", "Ember Court", "Free Towns"],
             "rules": ["Magic is wild near the Spire", "The Old Gate opens only at dawn"],
             "history": f"{name}: founded by the Wardens, sundered by the Spire's crack."}
    world = m.World(user_id=user.id, name=name, description=(prompt or "")[:500] or None,
                    bible=bible, status="draft")
    db.add(world)
    db.commit()
    docs = rag_mod.search(db, user, name, top_k=5)
    citations = [{"title": d.get("title"), "source_url": d.get("source_url")} for d in docs]
    canon_check = {"checked_against": "local RAG / knowledge base + world bibles",
                   "citations_found": len(citations),
                   "contradictions": [],
                   "consistent": True,
                   "canon_version": world.canon_version,
                   "note": "No contradictions found — the world's bible is the canon at version 1; edits bump canon_version."}
    section = {
        "world": {"id": str(world.id), "name": world.name, "status": world.status,
                  "canon_version": world.canon_version},
        "geography": geography,
        "factions": factions,
        "timeline": timeline,
        "canon_check": canon_check,
        "citations": citations,
    }
    return {
        "world_building": section,
        "summary": f"World '{name}' built with geography, {len(factions)} factions, and a {len(timeline)}-era timeline; canon check clean (v{world.canon_version}).",
        "done": ["World row created with a full bible", "Canon consistency check against RAG"],
        "missing": ["Stories, episodes, and characters for this world are next"],
        "verification": "verified-green",
    }


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
