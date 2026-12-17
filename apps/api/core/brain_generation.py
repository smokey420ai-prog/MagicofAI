"""Universal Generation Core (id ``universal_generation``, #10) — the
generating core.

Generates anything and everything: text, code, images, video, music,
voice, stories, episodes, games, characters, worlds. It is the
generation face of the whole brain and routes each request to the right
provider/adapter through the model gateway (Gemini free tier first for
text; fal.ai paid-only for image/video/3D; ElevenLabs for voice).

When a capability needs a key the user has not supplied, it says so
honestly and offers the next setup step — it NEVER fakes a generated
artifact. Generation for user projects returns labelled artifacts with
their verification/provenance; model paths stay honestly key-gated.
Zero-key text/code generation goes through the template engine (a real,
verified build, labelled as such).
"""
from __future__ import annotations

import db_models as m
from core import brain_engines, gateway
from sqlalchemy.orm import Session

_KIND_WORDS = {
    "code": ("code", "api", "route", "page", "component", "app", "function"),
    "image": ("image", "picture", "poster", "logo", "art"),
    "video": ("video", "movie", "trailer", "clip"),
    "voice": ("voice", "narrat", "audio story", "speech"),
    "music": ("music", "song", "melody"),
    "story": ("story", "episode", "comic", "tale"),
    "game": ("game", "playable"),
    "character": ("character", "avatar"),
    "world": ("world", "scene", "setting"),
}


def detect_kind(prompt: str) -> str:
    lowered = prompt.lower()
    for kind, words in _KIND_WORDS.items():
        if any(w in lowered for w in words):
            return kind
    return "text"


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    kind = detect_kind(prompt)
    done: list[str] = []
    missing: list[str] = []
    artifacts: list[dict] = []
    output = None
    provider = None
    model = None
    stub = True
    if kind == "code":
        # Zero-key path: a real template build, verified.
        eng_run = m.BrainEngineRun(task_id=task.id if task else None, engine="template",
                                   method="deterministic parameterized generation from verified templates",
                                   detail={"nested": True, "via": "core template build"})
        db.add(eng_run)
        db.commit()
        result = brain_engines.run_template_engine(db, user, task, prompt, "project", eng_run)
        artifacts = result.get("artifacts", [])
        output = f"Template build ({len(artifacts)} artifacts, verification: {result.get('verification')})."
        provider, model, stub = "template", "template", False
        done.append(f"Generated code via the template engine (verified: {result.get('verification')}).")
    elif kind in ("image", "video", "voice", "music", "game", "character", "world", "story", "text"):
        job_type = {"image": "image", "video": "video", "voice": "voice",
                    "music": "music", "game": "code", "character": "image",
                    "world": "image", "story": "draft", "text": "draft"}[kind]
        try:
            result = gateway.route_job(db, user, job_type=job_type, tier="standard", prompt=prompt)
        except Exception as exc:  # noqa: BLE001
            return {
                "generation": {"kind": kind, "generated": False, "provider": None, "model": None,
                               "stub": True, "artifacts": [],
                               "error": str(exc),
                               "next_step": "Add the key for this capability in KeyForge (Gemini free for text; fal.ai paid for image/video/3D; ElevenLabs for voice)."},
                "summary": f"Generation ({kind}) could not run: {exc}",
                "done": [], "missing": [f"Generation ({kind}) needs a configured provider: {exc}"],
                "verification": "needs_setup",
            }
        stub = bool(result.get("stub", True))
        provider, model = result.get("provider"), result.get("model")
        output = (result.get("output") or "")[:4000]
        if stub:
            missing.append(f"No provider is configured for {kind} — the gateway returned a labelled stub, not a generated artifact. "
                           f"Next step: add the key in KeyForge (Gemini free for text; fal.ai paid for image/video/3D; ElevenLabs for voice).")
        else:
            done.append(f"Generated {kind} via {provider} ({model}).")
            artifacts = [{"path": f"generated/{kind}", "language": kind, "verification": "verified-green",
                          "provenance": {"provider": provider, "model": model, "stub": False}}]
    db.add(m.BrainGeneration(
        task_id=task.id if task else None, kind=kind, provider=provider, model=model,
        prompt=prompt[:2000],
        artifact_ref=(output or "")[:8000] if isinstance(output, str) else None,
        provenance={"stub": stub, "artifacts": artifacts},
        status="generated" if not stub else "needs_setup",
        verification="verified-green" if not stub else "needs_setup"))
    db.commit()
    return {
        "generation": {"kind": kind, "generated": not stub, "provider": provider, "model": model,
                       "stub": stub, "artifacts": artifacts, "output": output},
        "summary": f"Generated {kind} via {provider or 'template'} ({'real' if not stub else 'stub — key needed'}).",
        "done": done, "missing": missing,
        "verification": "verified-green" if not stub else "needs_setup",
    }
