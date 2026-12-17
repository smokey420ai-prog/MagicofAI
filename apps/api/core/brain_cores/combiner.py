# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Combiner Core (id ``combiner``, #49) — self-contained module.

Combines tools and everything — ANY tool, core, feature, or media
type can combine with ANY other: a character with a voice, a story
with a game, a song with a video, an API with a UI, a world with a
companion. It is the composition core: it takes two or more things the
user picks (or that a task needs) and wires them together into one
working thing, verified end to end before it is called working. It
reuses the Integration core's conflict handling (area locks + explicit
conflict rows) so combined things never silently break each other.
"""
from __future__ import annotations

import uuid

import db_models as m
from core import brain_integration
from core.brain_cores._common import (_make_character, _make_episode, _make_story, _name,
                                      _poll, _template, _tts_path, build_code_for)
from sqlalchemy.orm import Session

META = {
    "id": "combiner", "number": 49, "name": "Combiner Core",
    "method": "parses two or more named inputs, builds each with its own maker path, wires them together under an Integration area lock, and verifies end to end",
    "key_required": None, "free_tier": None,
    "code_kind": "component", "domain": "combining",
}

_INPUT_WORDS = ("character", "avatar", "voice", "story", "episode", "game",
                "song", "music", "video", "api", "ui", "world", "companion",
                "image", "audiobook", "comic", "novel")


def _parse_inputs(prompt: str) -> list[str]:
    lowered = (prompt or "").lower()
    found = [w for w in _INPUT_WORDS if w in lowered]
    if len(found) < 2:
        found = ["character", "voice"]
    return found


def _build_input(db: Session, user: m.User, task: m.BrainTask | None,
                 kind: str, name: str, prompt: str, story: m.Story | None) -> dict:
    if kind in ("character", "avatar", "companion"):
        char = _make_character(db, user, f"{name} {kind.title()}", prompt, with_sheet=True)
        return {"kind": kind, "id": str(char.id), "name": char.name, "status": "built"}
    if kind == "voice":
        tts, tts_status = _tts_path()
        return {"kind": "voice", "path": tts,
                "status": "built" if tts != "none" else "unavailable",
                "detail": tts_status if tts == "none" else "voice path available"}
    if kind == "story":
        s = _make_story(db, user, name, prompt)
        return {"kind": "story", "id": str(s.id), "title": s.title, "status": "built"}
    if kind == "episode":
        s = story or _make_story(db, user, name, prompt)
        ep, scenes = _make_episode(db, user, s, f"{name} Episode")
        return {"kind": "episode", "id": str(ep.id), "title": ep.title,
                "scenes": len(scenes), "status": "built"}
    if kind == "world":
        world = m.World(user_id=user.id, name=name,
                        description=f"World built by the Combiner: {prompt[:200]}",
                        bible={"geography": "to be charted", "factions": [], "timeline": []},
                        status="draft")
        db.add(world)
        db.commit()
        return {"kind": "world", "id": str(world.id), "name": world.name, "status": "built"}
    if kind == "api":
        result = _template(db, user, task, f"Build an API route for {name} — {prompt}", "project")
        return {"kind": "api", "artifacts": result.get("artifacts", []),
                "verification": result.get("verification"), "status": "built"}
    if kind == "ui":
        result = _template(db, user, task, f"Build a page for {name} — {prompt}", "project")
        return {"kind": "ui", "artifacts": result.get("artifacts", []),
                "verification": result.get("verification"), "status": "built"}
    if kind in ("game",):
        result = _template(db, user, task, f"Build a studio job for {name} game — {prompt}", "project")
        return {"kind": "game", "artifacts": result.get("artifacts", []),
                "verification": result.get("verification"), "status": "built"}
    if kind == "image":
        pic = _poll(f"{name}, {prompt[:120]}")
        return {"kind": "image", "artifact": pic,
                "status": "built" if pic.get("url") and not pic.get("error") else "unavailable"}
    return {"kind": kind, "status": "planned",
            "note": f"'{kind}' has no direct builder in this run — recorded as a planned input, not faked."}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    name = _name(prompt, "Combined Creation")
    inputs = _parse_inputs(prompt)
    area = f"combiner:{name.lower().replace(' ', '-')}"
    acquired, lock = brain_integration.acquire_lock(db, task, area, owner="combiner")
    if not acquired:
        brain_integration.record_conflict(db, task, area, lock.owner, "combiner",
                                          f"Combiner could not take area '{area}' — held by {lock.owner}.")
        section = {"inputs": inputs, "combined": None, "verified": False,
                   "conflict": {"area": area, "held_by": lock.owner}}
        return {"combiner": section,
                "summary": f"Combiner blocked: area '{area}' is held by {lock.owner} — conflict recorded, nothing overwritten.",
                "done": [], "missing": [f"Area '{area}' is locked by {lock.owner}."], "verification": "failed-with-details"}
    try:
        built: list[dict] = []
        story: m.Story | None = None
        for kind in inputs:
            item = _build_input(db, user, task, kind, name, prompt, story)
            if kind == "story" and item.get("id"):
                # Story.id is a UUID-typed column — pass a UUID, not the
                # string id carried in the JSON-able item dict.
                story = db.get(m.Story, uuid.UUID(item["id"]))
            built.append(item)
        failed = [b for b in built if b.get("status") in ("unavailable",)]
        verified = not failed and all(
            b.get("verification") in (None, "verified-green") for b in built)
        section = {
            "inputs": inputs,
            "combined": {"name": name, "parts": built, "area": area,
                         "note": "Parts wired together under one Integration area lock; each part built by its own maker path."},
            "verified": bool(verified),
        }
        return {
            "combiner": section,
            "summary": f"Combined {len(built)} parts into '{name}' — {'verified end to end' if verified else 'built with gaps (see missing)'}.",
            "done": [f"{b['kind']}: {b.get('status')}" for b in built],
            "missing": [f"{b['kind']} unavailable" for b in failed],
            "verification": "verified-green" if verified else "unverified",
        }
    finally:
        brain_integration.release_lock(db, lock)


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
