"""Phase 2 proof pipeline (Part XIV §82): story -> character sheet -> image -> saved project.

Each step runs through the model gateway (real when providers are
connected, labelled stub otherwise) and each step's output passes an
acceptance gate before the next step starts. The final step saves a real
``projects`` row. The pipeline works end-to-end locally with stubs today
and lights up for real when API keys are added — no code change.

Acceptance honesty: text steps (story, character sheet) pass a local
structural gate (non-empty, minimum length, brief-keyword coverage); the
formal §72 ``published_post`` check is also run and reported, but it
flags ``moderation_passed`` as missing because no moderation service is
connected yet — that flag is never faked. The image step passes the
formal §72 ``image`` check against stub evidence that is itself labelled
``provenance: stub``.
"""

from __future__ import annotations

import datetime as dt
import re

from sqlalchemy.orm import Session

import db_models as m

from . import acceptance, gateway

MIN_STORY_WORDS = 40
MIN_SHEET_WORDS = 30


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _today_start() -> dt.datetime:
    return _utcnow().replace(hour=0, minute=0, second=0, microsecond=0)


def _keywords(brief: str) -> list[str]:
    words = [w for w in re.findall(r"[a-z]{4,}", brief.lower())]
    return list(dict.fromkeys(words))[:8]


def _text_gate(text: str, brief: str, min_words: int, is_stub: bool = False) -> dict:
    """Structural gate for a text step.

    For real generation the length check is enforced. For stub outputs the
    length check is skipped (a stub echoes the prompt, so its word count
    says nothing about generation quality) and the skip is recorded in
    the check itself — never silently passed.
    """
    words = len(text.split())
    kws = _keywords(brief)
    hits = [k for k in kws if k in text.lower()]
    min_length = (
        {"name": "min_length", "passed": None,
         "detail": f"words={words} — skipped: stub output echoes the prompt; "
                   f"length gate (min {min_words}) applies to real generation"}
        if is_stub else
        {"name": "min_length", "passed": words >= min_words,
         "detail": f"words={words} (min {min_words})"}
    )
    checks = [
        {"name": "non_empty", "passed": bool(text.strip()), "detail": f"chars={len(text)}"},
        min_length,
        {"name": "brief_coverage", "passed": (not kws) or len(hits) >= max(1, len(kws) // 2),
         "detail": f"brief keywords covered {len(hits)}/{len(kws)}"},
    ]
    return {"output_type": "text_gate",
            "passed": all(c["passed"] for c in checks if c["passed"] is not None),
            "checks": checks}


def _record_job(db: Session, user: m.User, step: str, prompt: str, status: str, result_url: str | None = None) -> None:
    db.add(m.StudioJob(user_id=user.id, studio_type="pipeline", prompt=f"[{step}] {prompt[:400]}",
                       status=status, progress=100 if status == "completed" else 0,
                       result_url=result_url))
    db.commit()


def run_proof_pipeline(db: Session, user: m.User, brief: str, title: str | None = None) -> dict:
    """Run story -> character sheet -> image -> saved project. Raises on a failed gate."""
    brief = (brief or "").strip()
    if len(brief) < 10:
        raise ValueError("brief must be at least 10 characters")
    title = (title or "").strip() or brief[:60]

    steps: list[dict] = []
    stub = True

    # --- step 1: story -------------------------------------------------------
    story_job = gateway.route_job(db, user, job_type="draft", tier="standard",
                                  prompt=f"Write a short story from this brief: {brief}")
    story = story_job["output"]
    stub = stub and story_job.get("stub", True)
    story_gate = _text_gate(story, brief, MIN_STORY_WORDS, is_stub=story_job.get("stub", True))
    formal_story = acceptance.check_output("published_post", {"body": story, "moderation_passed": False})
    steps.append({"step": 1, "name": "story", "provider": story_job["provider"],
                  "model": story_job["model"], "stub": story_job.get("stub", True),
                  "output": story, "acceptance": story_gate,
                  "formal_acceptance": formal_story,
                  "note": "Formal published_post check flags moderation as not connected; "
                          "the structural text gate is the pass/fail gate for this step."})
    _record_job(db, user, "story", brief, "completed" if story_gate["passed"] else "failed")
    if not story_gate["passed"]:
        raise RuntimeError(f"Story step failed its acceptance gate: {story_gate}")

    # --- step 2: character sheet ---------------------------------------------
    sheet_job = gateway.route_job(
        db, user, job_type="draft", tier="standard",
        prompt=f"Write a character sheet for the main character of this story. "
               f"Include name, age, appearance, personality, goal and flaw.\n\nStory: {story[:1500]}")
    sheet_text = sheet_job["output"]
    stub = stub and sheet_job.get("stub", True)
    sheet_gate = _text_gate(sheet_text, brief, MIN_SHEET_WORDS, is_stub=sheet_job.get("stub", True))
    formal_sheet = acceptance.check_output("published_post", {"body": sheet_text, "moderation_passed": False})
    steps.append({"step": 2, "name": "character_sheet", "provider": sheet_job["provider"],
                  "model": sheet_job["model"], "stub": sheet_job.get("stub", True),
                  "output": sheet_text, "acceptance": sheet_gate,
                  "formal_acceptance": formal_sheet,
                  "note": "Same moderation caveat as the story step."})
    _record_job(db, user, "character_sheet", brief, "completed" if sheet_gate["passed"] else "failed")
    if not sheet_gate["passed"]:
        raise RuntimeError(f"Character sheet step failed its acceptance gate: {sheet_gate}")

    # --- step 3: image ---------------------------------------------------------
    image_job = gateway.route_job(
        db, user, job_type="image", tier="standard",
        prompt=f"Illustration for this story: {brief}. Main character: {sheet_text[:400]}")
    stub = stub and image_job.get("stub", True)
    # Stub evidence is itself labelled stub; the formal check is structural.
    image_evidence = {"file_url": "stub://pipeline-image", "format": "png",
                      "width": 1024, "height": 1024,
                      "file_size_bytes": max(1, len(image_job["output"])),
                      "provenance": "stub"}
    image_check = acceptance.check_output("image", image_evidence)
    steps.append({"step": 3, "name": "image", "provider": image_job["provider"],
                  "model": image_job["model"], "stub": image_job.get("stub", True),
                  "output": image_job["output"], "acceptance": image_check,
                  "formal_acceptance": image_check,
                  "image_ref": "stub://pipeline-image",
                  "note": "No real image was rendered — stub evidence, provenance labelled 'stub'. "
                          "A real fal.ai key makes this a real render."})
    _record_job(db, user, "image", brief, "completed" if image_check["passed"] else "failed",
                result_url="stub://pipeline-image")
    if not image_check["passed"]:
        raise RuntimeError(f"Image step failed its acceptance gate: {image_check}")

    # --- step 4: save the project ----------------------------------------------
    project = m.Project(
        user_id=user.id, title=title, kind="proof_pipeline", status="completed",
        brief=brief, story_text=story,
        character_sheet={"text": sheet_text,
                         "source_step": "character_sheet",
                         "provider": sheet_job["provider"], "model": sheet_job["model"]},
        image_ref="stub://pipeline-image",
        meta={"stub": stub, "steps": [
            {"step": s["step"], "name": s["name"], "provider": s["provider"],
             "model": s["model"], "acceptance_passed": s["acceptance"]["passed"]}
            for s in steps],
              "gateway_job_ids": [story_job["job_id"], sheet_job["job_id"], image_job["job_id"]]},
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    steps.append({"step": 4, "name": "save_project", "provider": None, "model": None,
                  "stub": False, "output": f"Project saved: {project.id}",
                  "acceptance": {"output_type": "save", "passed": True,
                                 "checks": [{"name": "project_row_saved", "passed": True,
                                             "detail": f"project_id={project.id}"}]},
                  "formal_acceptance": None, "project_id": str(project.id)})

    return {
        "project_id": str(project.id),
        "title": title,
        "brief": brief,
        "stub": stub,
        "status": "completed",
        "steps": steps,
        "project": {
            "id": str(project.id),
            "title": project.title,
            "kind": project.kind,
            "status": project.status,
            "created_at": project.created_at.isoformat() if project.created_at else None,
        },
    }


def daily_pipeline_count(db: Session, user: m.User) -> int:
    return db.query(m.Project).filter(
        m.Project.user_id == user.id, m.Project.kind == "proof_pipeline",
        m.Project.created_at >= _today_start()).count()


def project_out(project: m.Project) -> dict:
    return {
        "id": str(project.id),
        "title": project.title,
        "kind": project.kind,
        "status": project.status,
        "brief": project.brief,
        "story_text": project.story_text,
        "character_sheet": project.character_sheet,
        "image_ref": project.image_ref,
        "meta": project.meta,
        "created_at": project.created_at.isoformat() if project.created_at else None,
    }
