# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Shared helpers for the per-core modules in ``core/brain_cores/``.

These are utilities only — no core's domain logic lives here. Each core
module in this package is self-contained: its own ``META``, its own
``run()``, and its own ``build_code()`` (code-building in its own
domain, verified by the template engine's real syntax check + tests).
Cores never import each other's modules; they talk through the Brain
Core router and the shared job/state systems only.
"""
from __future__ import annotations

import datetime as dt
import re
import shutil

import db_models as m
from core import brain_engines, brain_image_media
from core import voice as voice_core
from sqlalchemy.orm import Session

_NAME_RE = re.compile(r"\b(?i:named|called|titled?)\s+([A-Za-z][A-Za-z0-9\-]*)((?:\s+[A-Z][A-Za-z0-9\-]*){0,2})")
_PHRASE_RE = re.compile(r"\b(?:for|about)\s+([A-Za-z0-9][A-Za-z0-9 _\-]{0,60})", re.I)


def _name(prompt: str, default: str) -> str:
    # "named Lyra who is friendly" -> "Lyra" (a name is the first word
    # plus any following CAPITALIZED words, e.g. "Jon Snow"); the old
    # greedy phrase capture swallowed the rest of the sentence.
    found = _NAME_RE.search(prompt or "")
    if found:
        return (found.group(1) + found.group(2)).strip().strip(".,;:!?\"'")
    found = _PHRASE_RE.search(prompt or "")
    if found:
        return found.group(1).strip().strip(".,;:!?\"'")
    words = [w for w in re.split(r"\W+", prompt or "") if len(w) > 2][:3]
    return " ".join(words).title() or default


def _template(db: Session, user: m.User, task: m.BrainTask | None, prompt: str,
              scope: str = "project") -> dict:
    """Run the template engine with its own BrainEngineRun row.

    The row is marked ``nested``: it is a template build done *inside*
    a core, not a top-level engine stage, so ``task_detail_out`` does
    not list it among the task's engine runs (its artifacts live in the
    calling core's detail instead).
    """
    eng_run = m.BrainEngineRun(
        task_id=task.id if task else None, engine="template",
        method="deterministic parameterized generation from verified templates",
        detail={"nested": True, "via": "core template build"})
    db.add(eng_run)
    db.commit()
    return brain_engines.run_template_engine(db, user, task, prompt, scope, eng_run)


_CODE_KIND_PHRASE = {
    "api_route": "Build an API route",
    "page": "Build a page",
    "component": "Build a component",
    "db_model": "Build a database model",
    "studio_job": "Build a studio job",
}


def build_code_for(db: Session, user: m.User, task: m.BrainTask | None,
                   prompt: str, code_kind: str, domain: str) -> dict:
    """A core's own code-building: a verified template build in its
    own domain. Returns artifacts + the real verification result.

    With a task, the build runs through the template engine with its
    own BrainEngineRun row. Standalone (no task — e.g. the module
    self-check), it renders + syntax-verifies the same templates
    directly, since BrainEngineRun rows require a task.
    """
    phrase = _CODE_KIND_PHRASE.get(code_kind, "Build a component")
    name = _name(prompt, domain)
    full_prompt = f"{phrase} for {name} ({domain}) — {prompt}"
    if task is not None:
        result = _template(db, user, task, full_prompt, "project")
        return {"domain": domain, "code_kind": code_kind,
                "artifacts": result.get("artifacts", []),
                "verification": result.get("verification", "unverified"),
                "summary": result.get("summary", "")}
    artifacts = brain_engines.template_artifacts(full_prompt, "project")
    all_ok = True
    for art in artifacts:
        check = brain_engines.verify_source(art["content"], art["language"],
                                            art["path"].rsplit("/", 1)[-1])
        if check["passed"] and check["method"] == "structural":
            art["verification"] = "unverified"
        else:
            art["verification"] = "verified-green" if check["passed"] else "failed-with-details"
        art["verification_method"] = check["method"]
        all_ok = all_ok and check["passed"] and check["method"] != "structural"
    return {"domain": domain, "code_kind": code_kind, "artifacts": artifacts,
            "verification": "verified-green" if all_ok else "unverified",
            "summary": f"Verified {code_kind} build for {domain} (standalone, no task)."}


def _poll(prompt: str) -> dict:
    """One live Pollinations attempt (60s timeout inside)."""
    return brain_image_media._pollinations(prompt)


def _voice_status() -> dict:
    return voice_core.voice_status()


def _tts_path() -> tuple[str, str]:
    """Best available free TTS path + why. (path, status)."""
    status = _voice_status()
    if status.get("tts_local_available"):
        return "kokoro", "available"
    try:
        import edge_tts  # noqa: F401
        return "edge_tts", "available"
    except Exception:
        pass
    if status.get("tts_connected"):
        return "elevenlabs", "available (paid-only, key-gated)"
    return "none", "needs_setup — install kokoro (pip install kokoro soundfile numpy) or add ELEVENLABS_API_KEY"


def _stt_path(db: Session) -> tuple[str, str]:
    status = _voice_status()
    if status.get("stt_local_available"):
        return "faster-whisper", "available (local)"
    if status.get("stt_connected"):
        return "openai-whisper", "available"
    return "none", "needs_setup — install faster-whisper or add OPENAI_API_KEY"


def _appearance(prompt: str) -> dict:
    lowered = (prompt or "").lower()

    def _pick(default: str, options: tuple[str, ...]) -> str:
        for opt in options:
            if opt in lowered:
                return opt
        return default

    return {
        "face": _pick("oval", ("round", "oval", "square", "heart")),
        "body": _pick("average", ("slim", "athletic", "average", "stocky")),
        "skin": _pick("warm tan", ("fair", "warm tan", "deep brown", "olive", "pale")),
        "hairstyle": _pick("short dark", ("long black", "short dark", "curly brown", "silver braid", "blonde bob", "red ponytail")),
        "outfit": _pick("traveller's coat", ("wizard robe", "traveller's coat", "leather armour", "starfleet uniform", "street clothes")),
        "shoes": _pick("boots", ("boots", "sneakers", "sandals", "heels")),
        "colors": ["#8B5CF6", "#22D3EE"],
        "accessories": ["satchel"] if "satchel" in lowered else [],
        "voice_preset": "warm narrator",
    }


def _sheet(name: str, role: str | None, effect_id: str) -> dict:
    return {
        "turnaround_360": ["front", "side", "back", "three-quarter"],
        "expressions": ["neutral", "happy", "angry", "surprised", "sad", "determined"],
        "phonemes": ["A", "E", "I", "O", "U", "M", "B", "F", "L", "rest"],
        "action_poses": ["standing", "walking", "running", "casting", "fighting"],
        "costume_detail": f"{name}'s signature outfit, full front/back construction notes",
        "weapons_gear": [],
        "color_palette": ["#8B5CF6", "#22D3EE", "#F5F3FF"],
        "tech_specs": {"style_preset": "cinematic-realistic", "rig": "humanoid-biped", "effect": effect_id},
        "signature_effect": effect_id,
        "role": role or "character",
    }


def _make_character(db: Session, user: m.User, name: str, prompt: str,
                    with_sheet: bool = True) -> m.Character:
    from core import effects
    appearance = _appearance(prompt)
    role = None
    lowered = (prompt or "").lower()
    for candidate in ("wizard", "warrior", "ranger", "mage", "knight", "rogue", "healer"):
        if candidate in lowered:
            role = candidate
            break
    effect_id = effects.suggest_effect_for(role, prompt)
    char = m.Character(
        user_id=user.id, name=name, role=role,
        backstory=(prompt or "")[:500] or None,
        style_preset="cinematic-realistic",
        appearance=appearance,
        sheet=_sheet(name, role, effect_id) if with_sheet else None,
    )
    db.add(char)
    db.commit()
    return char


def _make_story(db: Session, user: m.User, title: str, prompt: str) -> m.Story:
    story = m.Story(
        user_id=user.id, title=title, stage="idea",
        logline=(prompt or "")[:280] or None,
        content={"premise": prompt, "stages_completed": ["idea"]},
    )
    db.add(story)
    db.commit()
    return story


def _make_episode(db: Session, user: m.User, story: m.Story, title: str) -> tuple[m.Episode, list[m.Scene]]:
    number = db.query(m.Episode).filter(m.Episode.story_id == story.id).count() + 1
    ep = m.Episode(
        user_id=user.id, story_id=story.id, number=number, title=title,
        synopsis=f"Episode {number} of {story.title}", status="draft",
        duration_minutes=15,
        pacing={"cold_open": 2, "act_one": 5, "act_two": 5, "act_three": 3},
    )
    db.add(ep)
    db.commit()
    scenes: list[m.Scene] = []
    for i, beat in enumerate(("Cold open", "Rising action", "Climax and tag"), start=1):
        scene = m.Scene(
            user_id=user.id, episode_id=ep.id, number=i, title=f"{beat} — {title}",
            description=f"Scene {i} ({beat.lower()}) of episode {number}.",
            script_text=f"[{beat}] {title}: the story moves forward — dialogue and action to be drafted.",
            status="draft",
        )
        db.add(scene)
        scenes.append(scene)
    db.commit()
    return ep, scenes


def _procedural_model(prompt: str) -> dict:
    lowered = (prompt or "").lower()
    if any(w in lowered for w in ("robot", "mech", "android")):
        primitives = [
            {"type": "box", "size": [1.2, 1.6, 0.8], "position": [0, 1.2, 0], "material": "metal"},
            {"type": "sphere", "radius": 0.5, "position": [0, 2.4, 0], "material": "glass"},
            {"type": "cylinder", "radius": 0.15, "height": 1.0, "position": [-0.8, 1.0, 0], "material": "metal"},
            {"type": "cylinder", "radius": 0.15, "height": 1.0, "position": [0.8, 1.0, 0], "material": "metal"},
        ]
    elif any(w in lowered for w in ("tree", "forest", "nature")):
        primitives = [
            {"type": "cylinder", "radius": 0.3, "height": 2.0, "position": [0, 1.0, 0], "material": "bark"},
            {"type": "cone", "radius": 1.2, "height": 2.5, "position": [0, 3.0, 0], "material": "foliage"},
        ]
    else:
        primitives = [
            {"type": "box", "size": [1, 1, 1], "position": [0, 0.5, 0], "material": "stone"},
            {"type": "sphere", "radius": 0.4, "position": [0, 1.4, 0], "material": "crystal"},
        ]
    return {"kind": "procedural-threejs", "primitives": primitives, "scene": "three.js JSON scene"}


def _record(db: Session, core: str, kind: str, title: str, severity: str,
            detail: str | None = None, evidence: dict | None = None,
            file_path: str | None = None, line_no: int | None = None,
            task_id=None) -> m.BrainDetection:
    """File one detection finding (real scan only — nothing seeded)."""
    row = m.BrainDetection(task_id=task_id, core=core, kind=kind, title=title,
                           detail=detail, evidence=evidence or {}, severity=severity,
                           status="open", file_path=file_path, line_no=line_no)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def _ffmpeg_available() -> bool:
    return shutil.which("ffmpeg") is not None


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)
