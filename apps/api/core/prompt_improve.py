"""Self-improvement loop — eval feedback into the prompt library
(AI DEPTH worker, Dec 7 2026).

When eval runs fail or score low, this module turns the failure patterns
into improvement suggestions, stores them, and lets a human review and
apply them to golden prompts — with versioning, so every prompt change
is traceable.

Safety rule (from the Dec 7 user note on agent self-improvement):
upgrades are staged as proposals and go live ONLY after explicit
approval — here, an explicit ``apply`` call. Suggestions never change
a prompt on their own, and the loop never spends money, touches
credentials, or changes auth/billing/security code.

Storage: suggestions live as ``Memory`` rows with
``memory_type="prompt_suggestion"`` (no new table needed); the JSON
``content`` carries the proposal, the failure signature, the previous
prompt, and the version number, so the full history of a golden prompt
is queryable.

Suggestion generation is rule-based first (failure-pattern analysis of
the run's ``EvalResult`` rows). When a real text provider is configured
the gateway is also asked to draft a revised prompt; that proposal is
marked ``ai_generated: true``. With no provider configured the loop
still works end to end on rules alone — nothing is ever faked.
"""

from __future__ import annotations

import datetime as dt

from sqlalchemy.orm import Session

import db_models as m

from . import gateway
from .ids import as_uuid

SUGGESTION_TYPE = "prompt_suggestion"


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


# --------------------------------------------------------------------- storage
def _suggestion_out(mem: m.Memory) -> dict:
    content = mem.content or {}
    return {
        "id": str(mem.id),
        "golden_prompt_id": content.get("golden_prompt_id"),
        "studio": content.get("studio"),
        "run_id": content.get("run_id"),
        "failure_pattern": content.get("failure_pattern"),
        "failure_signature": content.get("failure_signature"),
        "action": content.get("action"),
        "suggestion": content.get("suggestion"),
        "proposed_prompt": content.get("proposed_prompt"),
        "proposed_expected_contains": content.get("proposed_expected_contains"),
        "proposed_baseline_output": content.get("proposed_baseline_output"),
        "ai_generated": bool(content.get("ai_generated")),
        "status": content.get("status", "pending"),
        "version": content.get("version"),
        "previous_prompt": content.get("previous_prompt"),
        "applied_at": content.get("applied_at"),
        "applied_by": content.get("applied_by"),
        "created_at": mem.created_at.isoformat() if mem.created_at else None,
    }


def _store_suggestion(db: Session, user: m.User, content: dict) -> m.Memory:
    mem = m.Memory(
        user_id=user.id,
        memory_type=SUGGESTION_TYPE,
        content=content,
        tags=["prompt_suggestion", content.get("studio", ""), content.get("status", "pending")],
    )
    db.add(mem)
    db.commit()
    db.refresh(mem)
    return mem


def _pending_exists(db: Session, user: m.User, signature: str) -> bool:
    rows = (
        db.query(m.Memory)
        .filter(m.Memory.user_id == user.id, m.Memory.memory_type == SUGGESTION_TYPE)
        .all()
    )
    for row in rows:
        content = row.content or {}
        if (content.get("failure_signature") == signature
                and content.get("status") == "pending"):
            return True
    return False


def _next_version(db: Session, golden_prompt_id: str) -> int:
    """Next version number for a golden prompt (1-based, from applied rows)."""
    rows = (
        db.query(m.Memory)
        .filter(m.Memory.memory_type == SUGGESTION_TYPE)
        .all()
    )
    versions = [
        (r.content or {}).get("version", 0)
        for r in rows
        if (r.content or {}).get("golden_prompt_id") == golden_prompt_id
        and (r.content or {}).get("status") == "applied"
    ]
    return (max(versions) + 1) if versions else 1


# -------------------------------------------------------------- failure analysis
def _failure_pattern(result: m.EvalResult) -> str | None:
    """Rule-based classification of one failed eval result."""
    details = result.details or {}
    if result.output_text is None:
        return "error"
    patterns = []
    if details.get("contains_ok") is False:
        patterns.append("contains")
    if details.get("baseline_ok") is False:
        patterns.append("baseline")
    if not patterns:
        return "failed"  # failed without a recorded sub-check
    return "+".join(patterns)


def _rule_based_proposal(prompt: m.GoldenPrompt, result: m.EvalResult,
                         pattern: str) -> dict:
    """A concrete, reviewable proposal from the failure pattern alone."""
    details = result.details or {}
    if pattern == "error":
        return {
            "action": "investigate",
            "suggestion": (
                f"Eval for '{prompt.name}' errored instead of producing output "
                f"({details.get('error') or 'no output'}). Check the provider / "
                "routing for this studio before changing the prompt — no prompt "
                "change is proposed."),
            "proposed_prompt": None,
            "proposed_expected_contains": None,
            "proposed_baseline_output": None,
        }
    if pattern == "baseline":
        return {
            "action": "update_baseline",
            "suggestion": (
                f"'{prompt.name}' produced different output than its stored baseline "
                "— the routing or provider changed, not necessarily the prompt. "
                "Accept the new output as the baseline, or investigate the routing change."),
            "proposed_prompt": None,
            "proposed_expected_contains": None,
            "proposed_baseline_output": result.output_text,
        }
    if "contains" in pattern:
        expected = prompt.expected_contains or ""
        proposed = (
            prompt.prompt.rstrip()
            + (f"\n\nMake sure your answer includes this exact phrase: “{expected}”."
               if expected else "")
        )
        suggestion = (
            f"'{prompt.name}' failed its expected-contains check"
            + (f" — the output did not include “{expected}”." if expected else ".")
            + " The proposed prompt asks for the expected phrase explicitly.")
        if "baseline" in pattern:
            suggestion += (" It also regressed against its baseline, so review "
                           "whether the routing changed before applying.")
        return {
            "action": "revise_prompt",
            "suggestion": suggestion,
            "proposed_prompt": proposed,
            "proposed_expected_contains": prompt.expected_contains,
            "proposed_baseline_output": None,
        }
    return {
        "action": "investigate",
        "suggestion": f"'{prompt.name}' failed with no recorded sub-check — review the run output manually.",
        "proposed_prompt": None,
        "proposed_expected_contains": None,
        "proposed_baseline_output": None,
    }


def _ai_proposal(db: Session, user: m.User, prompt: m.GoldenPrompt,
                 result: m.EvalResult, pattern: str) -> str | None:
    """Ask a real text model (when one is configured) to draft a revised
    prompt. Returns the draft, or None when no real model is available or
    the call fails. Never fakes an AI proposal."""
    ask = (
        "You improve prompts for an AI eval suite. A golden prompt failed its eval.\n\n"
        f"Studio: {prompt.studio}\n"
        f"Current prompt: {prompt.prompt}\n"
        f"Expected the output to contain: {prompt.expected_contains or '(none set)'}\n"
        f"Failure pattern: {pattern}\n"
        f"Actual output: {(result.output_text or '')[:500]}\n\n"
        "Reply with ONLY the revised prompt text (no explanation, no quotes, "
        "no markdown fences). Keep the original intent; fix only what failed.")
    try:
        out = gateway.route_job(db, user, job_type="eval", tier="standard", prompt=ask)
    except Exception:  # noqa: BLE001 - AI proposal is optional
        return None
    if out.get("stub") or not (out.get("output") or "").strip():
        return None
    text = out["output"].strip()
    if text.startswith("[STUB]"):
        return None
    # Strip accidental fences / quotes the model may add.
    text = text.removeprefix("```").removesuffix("```").strip().strip('"').strip()
    return text[:4000] if text else None


# ------------------------------------------------------------------ public API
def analyze_run(db: Session, user: m.User, run: m.EvalRun) -> list[dict]:
    """Generate improvement suggestions from one completed eval run.

    One suggestion per failed golden prompt (deduplicated against pending
    ones with the same failure signature). Returns the created suggestions.
    """
    results = db.query(m.EvalResult).filter(m.EvalResult.eval_run_id == run.id).all()
    created: list[dict] = []
    for result in results:
        if result.passed or result.golden_prompt_id is None:
            continue
        prompt = db.get(m.GoldenPrompt, result.golden_prompt_id)
        if prompt is None:
            continue
        pattern = _failure_pattern(result) or "failed"
        signature = f"{prompt.id}:{pattern}"
        if _pending_exists(db, user, signature):
            continue
        proposal = _rule_based_proposal(prompt, result, pattern)
        ai_generated = False
        if proposal["action"] == "revise_prompt":
            ai_draft = _ai_proposal(db, user, prompt, result, pattern)
            if ai_draft and ai_draft != proposal["proposed_prompt"]:
                proposal["proposed_prompt"] = ai_draft
                proposal["suggestion"] += " A real model also drafted the revised prompt below."
                ai_generated = True
        content = {
            "golden_prompt_id": str(prompt.id),
            "studio": prompt.studio,
            "run_id": str(run.id),
            "failure_pattern": pattern,
            "failure_signature": signature,
            "action": proposal["action"],
            "suggestion": proposal["suggestion"],
            "proposed_prompt": proposal["proposed_prompt"],
            "proposed_expected_contains": proposal["proposed_expected_contains"],
            "proposed_baseline_output": proposal["proposed_baseline_output"],
            "ai_generated": ai_generated,
            "status": "pending",
            "version": None,
            "previous_prompt": None,
            "applied_at": None,
            "applied_by": None,
        }
        created.append(_suggestion_out(_store_suggestion(db, user, content)))
    return created


def list_suggestions(db: Session, user: m.User, status: str | None = None,
                     studio: str | None = None, limit: int = 50) -> list[dict]:
    rows = (
        db.query(m.Memory)
        .filter(m.Memory.user_id == user.id, m.Memory.memory_type == SUGGESTION_TYPE)
        .order_by(m.Memory.created_at.desc())
        .limit(500)
        .all()
    )
    out = []
    for row in rows:
        item = _suggestion_out(row)
        if status and item["status"] != status:
            continue
        if studio and item["studio"] != studio:
            continue
        out.append(item)
        if len(out) >= limit:
            break
    return out


def get_suggestion(db: Session, user: m.User, suggestion_id: str) -> dict | None:
    try:
        mid = as_uuid(suggestion_id)
    except ValueError:
        return None
    row = (
        db.query(m.Memory)
        .filter(m.Memory.id == mid, m.Memory.user_id == user.id,
                m.Memory.memory_type == SUGGESTION_TYPE)
        .first()
    )
    return _suggestion_out(row) if row else None


def apply_suggestion(db: Session, user: m.User, suggestion_id: str) -> dict:
    """Apply a pending suggestion to its golden prompt (explicit approval).

    ``revise_prompt`` replaces the prompt (and expected_contains when a new
    one is proposed) and recomputes the stub baseline; ``update_baseline``
    accepts the run's output as the new baseline. Either way the previous
    prompt and the new version number are stored on the suggestion row, so
    the change is traceable via ``prompt_history``.
    """
    try:
        mid = as_uuid(suggestion_id)
    except ValueError:
        raise ValueError("Suggestion not found")
    row = (
        db.query(m.Memory)
        .filter(m.Memory.id == mid, m.Memory.user_id == user.id,
                m.Memory.memory_type == SUGGESTION_TYPE)
        .first()
    )
    if row is None:
        raise ValueError("Suggestion not found")
    content = dict(row.content or {})
    if content.get("status") != "pending":
        raise ValueError(f"Suggestion is already {content.get('status')}")
    try:
        prompt = db.get(m.GoldenPrompt, as_uuid(content["golden_prompt_id"]))
    except ValueError:
        prompt = None
    if prompt is None:
        raise ValueError("The golden prompt for this suggestion no longer exists")
    if content.get("action") not in ("revise_prompt", "update_baseline"):
        raise ValueError(
            f"Action '{content.get('action')}' cannot be applied — "
            "it needs a human to investigate first.")
    version = _next_version(db, str(prompt.id))
    content["previous_prompt"] = prompt.prompt
    content["version"] = version
    if content["action"] == "revise_prompt" and content.get("proposed_prompt"):
        prompt.prompt = content["proposed_prompt"]
        if content.get("proposed_expected_contains") is not None:
            prompt.expected_contains = content["proposed_expected_contains"]
        # Recompute the stub baseline for the new prompt.
        from routers.evals import STUDIO_JOB_TYPES  # local import: avoids a cycle at module load

        job_type = STUDIO_JOB_TYPES.get(prompt.studio, "draft")
        routes = gateway.get_routes(db, job_type, "standard")
        prompt.baseline_output = (
            gateway.stub_output_for(routes[0].provider, routes[0].model, prompt.prompt)
            if routes else None
        )
    elif content["action"] == "update_baseline" and content.get("proposed_baseline_output"):
        prompt.baseline_output = content["proposed_baseline_output"]
    content["status"] = "applied"
    content["applied_at"] = _utcnow().isoformat()
    content["applied_by"] = user.email
    row.content = content
    row.tags = ["prompt_suggestion", content.get("studio", ""), "applied"]
    db.commit()
    db.refresh(row)
    db.refresh(prompt)
    return _suggestion_out(row)


def reject_suggestion(db: Session, user: m.User, suggestion_id: str) -> dict:
    """Mark a pending suggestion rejected (it stays on record, unapplied)."""
    try:
        mid = as_uuid(suggestion_id)
    except ValueError:
        raise ValueError("Suggestion not found")
    row = (
        db.query(m.Memory)
        .filter(m.Memory.id == mid, m.Memory.user_id == user.id,
                m.Memory.memory_type == SUGGESTION_TYPE)
        .first()
    )
    if row is None:
        raise ValueError("Suggestion not found")
    content = dict(row.content or {})
    if content.get("status") != "pending":
        raise ValueError(f"Suggestion is already {content.get('status')}")
    content["status"] = "rejected"
    row.content = content
    row.tags = ["prompt_suggestion", content.get("studio", ""), "rejected"]
    db.commit()
    db.refresh(row)
    return _suggestion_out(row)


def prompt_history(db: Session, user: m.User, golden_prompt_id: str) -> list[dict]:
    """Applied/rejected suggestions for one golden prompt, newest first —
    the version trace for that prompt."""
    rows = (
        db.query(m.Memory)
        .filter(m.Memory.user_id == user.id, m.Memory.memory_type == SUGGESTION_TYPE)
        .order_by(m.Memory.created_at.desc())
        .all()
    )
    return [
        _suggestion_out(row) for row in rows
        if (row.content or {}).get("golden_prompt_id") == golden_prompt_id
        and (row.content or {}).get("status") in ("applied", "rejected")
    ]


__all__ = ["analyze_run", "list_suggestions", "get_suggestion",
           "apply_suggestion", "reject_suggestion", "prompt_history"]
