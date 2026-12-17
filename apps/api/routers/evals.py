"""Evals router (§73) — golden prompts + regression runs against the stub gateway.

POST /evals/runs executes every active golden prompt (optionally filtered
by studio) through the stub gateway, compares each output against the
stored baseline and the ``expected_contains`` substring, and records
regressions. Stub outputs are deterministic, so a regression means the
routing table or a baseline changed — which is exactly what the run is
meant to catch.
"""

from __future__ import annotations

import datetime as dt

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

import db_models as m

from core import gateway, prompt_improve
from core.deps import get_db
from core.ids import as_uuid
from core.security import get_current_user, require_owner
from schemas.evals import (
    AnalyzeRunOut,
    EvalResultOut,
    EvalRunDetailOut,
    EvalRunIn,
    EvalRunOut,
    GoldenPromptIn,
    GoldenPromptOut,
    PromptSuggestionOut,
)

router = APIRouter(prefix="/evals", tags=["evals"])

#: studio -> gateway job type used to execute its golden prompts.
#: Covers all 10 departments (intelligence build): story/image/music/
#: voice/comic/character/world/code/learning/business (+ video).
STUDIO_JOB_TYPES: dict[str, str] = {
    "image": "image",
    "video": "video",
    "voice": "voice",
    "story": "draft",
    "code": "code",
    "music": "music",
    "comic": "draft",
    "character": "draft",
    "world": "draft",
    "learning": "draft",
    "business": "plan",
}


def _stub_baseline(db: Session, job_type: str, prompt: str) -> str | None:
    routes = gateway.get_routes(db, job_type, "standard")
    if not routes:
        return None
    return gateway.stub_output_for(routes[0].provider, routes[0].model, prompt)


@router.post("/prompts", response_model=GoldenPromptOut, status_code=201)
def create_prompt(payload: GoldenPromptIn, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    if payload.studio not in STUDIO_JOB_TYPES:
        raise HTTPException(status_code=422, detail=f"studio must be one of {sorted(STUDIO_JOB_TYPES)}")
    row = m.GoldenPrompt(
        studio=payload.studio,
        name=payload.name,
        prompt=payload.prompt,
        expected_contains=payload.expected_contains,
        baseline_output=_stub_baseline(db, STUDIO_JOB_TYPES[payload.studio], payload.prompt),
        is_active=True,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.get("/prompts", response_model=list[GoldenPromptOut])
def list_prompts(
    studio: str | None = None,
    limit: int = Query(default=50, le=200),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(m.GoldenPrompt).filter(m.GoldenPrompt.is_active.is_(True))
    if studio:
        query = query.filter(m.GoldenPrompt.studio == studio)
    return query.order_by(m.GoldenPrompt.created_at.asc()).limit(limit).all()


@router.post("/runs", response_model=EvalRunOut)
def create_run(payload: EvalRunIn, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    if payload.studio and payload.studio not in STUDIO_JOB_TYPES:
        raise HTTPException(status_code=422, detail=f"studio must be one of {sorted(STUDIO_JOB_TYPES)}")
    query = db.query(m.GoldenPrompt).filter(m.GoldenPrompt.is_active.is_(True))
    if payload.studio:
        query = query.filter(m.GoldenPrompt.studio == payload.studio)
    prompts = query.order_by(m.GoldenPrompt.created_at.asc()).all()

    run = m.EvalRun(
        name=payload.name or f"Regression run {dt.datetime.now(dt.timezone.utc).date().isoformat()}",
        studio=payload.studio,
        status="running",
        total=len(prompts),
        triggered_by=user.email,
    )
    db.add(run)
    db.commit()
    db.refresh(run)

    passed = failed = regressions = 0
    for prompt in prompts:
        job_type = STUDIO_JOB_TYPES[prompt.studio]
        try:
            result = gateway.route_job(db, user, job_type=job_type, tier="standard", prompt=prompt.prompt)
            output = result["output"]
            provider, model = result["provider"], result["model"]
            error = None
        except gateway.GatewayError as exc:
            output, provider, model, error = None, None, None, str(exc)
        contains_ok = True
        if prompt.expected_contains and output is not None:
            contains_ok = prompt.expected_contains.lower() in output.lower()
        baseline_ok = True
        is_regression = False
        if prompt.baseline_output is not None and output is not None:
            baseline_ok = output == prompt.baseline_output
            is_regression = not baseline_ok
        ok = bool(output is not None and contains_ok and baseline_ok)
        if ok:
            passed += 1
        else:
            failed += 1
        if is_regression:
            regressions += 1
        db.add(m.EvalResult(
            eval_run_id=run.id,
            golden_prompt_id=prompt.id,
            studio=prompt.studio,
            provider=provider,
            model=model,
            output_text=output,
            baseline_output=prompt.baseline_output,
            passed=ok,
            regression=is_regression,
            score=100 if ok else 0,
            details={"expected_contains": prompt.expected_contains, "contains_ok": contains_ok,
                     "baseline_ok": baseline_ok, "error": error},
        ))
    run.status = "completed"
    run.passed = passed
    run.failed = failed
    run.regressions = regressions
    run.finished_at = dt.datetime.now(dt.timezone.utc)
    db.commit()
    db.refresh(run)
    return run


@router.get("/runs", response_model=list[EvalRunOut])
def list_runs(
    limit: int = Query(default=20, le=100),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return db.query(m.EvalRun).order_by(m.EvalRun.started_at.desc()).limit(limit).all()


@router.get("/runs/{run_id}", response_model=EvalRunDetailOut)
def get_run(run_id: str, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    try:
        rid = as_uuid(run_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Eval run not found")
    run = db.get(m.EvalRun, rid)
    if not run:
        raise HTTPException(status_code=404, detail="Eval run not found")
    results = db.query(m.EvalResult).filter(m.EvalResult.eval_run_id == run.id).all()
    out = EvalRunDetailOut.model_validate(run)
    out.results = [EvalResultOut.model_validate(r) for r in results]
    return out


@router.get("/results", response_model=list[EvalResultOut])
def list_results(
    run_id: str | None = None,
    limit: int = Query(default=50, le=200),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(m.EvalResult)
    if run_id:
        try:
            query = query.filter(m.EvalResult.eval_run_id == as_uuid(run_id))
        except ValueError:
            raise HTTPException(status_code=404, detail="Eval run not found")
    return query.order_by(m.EvalResult.created_at.desc()).limit(limit).all()


# ------------------------------------------------- prompt-library self-improvement
# Suggestions are staged proposals (approval-gated per the Dec 7 safety
# rule): analyzing a run never changes a prompt. A prompt changes only
# when a human explicitly applies a suggestion, and the previous prompt +
# version number are stored on the suggestion row for traceability.
#
# OWNER-ONLY (owner decision Dec 7, 2026): prompt self-improvement is agent
# machinery — invisible to non-owners. Every endpoint in this section
# requires the owner role server-side. The golden-prompt / eval-run
# endpoints above stay available to signed-in users.
def _get_run_or_404(db: Session, run_id: str) -> m.EvalRun:
    try:
        rid = as_uuid(run_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Eval run not found")
    run = db.get(m.EvalRun, rid)
    if not run:
        raise HTTPException(status_code=404, detail="Eval run not found")
    return run


@router.post("/runs/{run_id}/analyze", response_model=AnalyzeRunOut)
def analyze_run(
    run_id: str, user: m.User = Depends(require_owner), db: Session = Depends(get_db)
):
    run = _get_run_or_404(db, run_id)
    if run.status != "completed":
        raise HTTPException(status_code=409, detail=f"Eval run is {run.status}, not completed")
    created = prompt_improve.analyze_run(db, user, run)
    return {"run_id": str(run.id), "suggestions_created": len(created), "suggestions": created}


@router.get("/suggestions", response_model=list[PromptSuggestionOut])
def list_suggestions(
    status: str | None = None,
    studio: str | None = None,
    limit: int = Query(default=50, le=200),
    user: m.User = Depends(require_owner),
    db: Session = Depends(get_db),
):
    if status and status not in ("pending", "applied", "rejected"):
        raise HTTPException(status_code=422, detail="status must be pending | applied | rejected")
    return prompt_improve.list_suggestions(db, user, status=status, studio=studio, limit=limit)


@router.get("/suggestions/{suggestion_id}", response_model=PromptSuggestionOut)
def get_suggestion(
    suggestion_id: str, user: m.User = Depends(require_owner), db: Session = Depends(get_db)
):
    item = prompt_improve.get_suggestion(db, user, suggestion_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Suggestion not found")
    return item


@router.post("/suggestions/{suggestion_id}/apply", response_model=PromptSuggestionOut)
def apply_suggestion(
    suggestion_id: str, user: m.User = Depends(require_owner), db: Session = Depends(get_db)
):
    try:
        return prompt_improve.apply_suggestion(db, user, suggestion_id)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@router.post("/suggestions/{suggestion_id}/reject", response_model=PromptSuggestionOut)
def reject_suggestion(
    suggestion_id: str, user: m.User = Depends(require_owner), db: Session = Depends(get_db)
):
    try:
        return prompt_improve.reject_suggestion(db, user, suggestion_id)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@router.get("/prompts/{prompt_id}/history", response_model=list[PromptSuggestionOut])
def prompt_history(
    prompt_id: str, user: m.User = Depends(require_owner), db: Session = Depends(get_db)
):
    try:
        as_uuid(prompt_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Golden prompt not found")
    if not db.get(m.GoldenPrompt, as_uuid(prompt_id)):
        raise HTTPException(status_code=404, detail="Golden prompt not found")
    return prompt_improve.prompt_history(db, user, prompt_id)
