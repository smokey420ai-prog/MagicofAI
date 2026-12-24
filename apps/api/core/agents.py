"""Agent workforce (Part XIV §76 agent upgrades) — multi-agent orchestration.

Orchestration is a `LangGraph <https://github.com/langchain-ai/langgraph>`_
(MIT) state graph: planner → writer → critic → (editor → writer)*
→ finalize. Each node is a role; the critic's score drives the conditional
edge (retry via the editor while the score is below threshold and attempts
remain). Tool use: gateway text generation, RAG retrieval, §72 acceptance
checks. Memory: short-term (assistant conversation turns) + long-term
(RAG / canon). Every node writes its output as an ``AgentRunStep`` row and
the run ends with a self-evaluation report (scores, acceptance results,
best attempt).

Everything the agents produce today goes through the stub gateway, so
outputs are honestly labelled ``[STUB]``; the orchestration, memory,
scoring and retry logic are real and work the same once providers connect.
"""

from __future__ import annotations

import datetime as dt
import re
from typing import TypedDict

from sqlalchemy.orm import Session

import db_models as m

from . import acceptance, brain_learning as bl, gateway, rag

ROLES = ("planner", "writer", "critic", "editor")

#: department -> §72 acceptance output type used for the formal check
#: (None = no formal check exists for free-form text; the critic rubric
#: is the gate there, and the report says so).
DEPARTMENT_ACCEPTANCE: dict[str, str | None] = {
    "story": "published_post",
    "image": "image",
    "music": "song",
    "voice": "voice_line",
    "comic": "published_post",
    "character": "published_post",
    "world": "published_post",
    "code": "code_change",
    "learning": "published_post",
    "business": "published_post",
}

DEPARTMENTS = tuple(DEPARTMENT_ACCEPTANCE)

PASS_SCORE = 70.0  # critic rubric score (0-100) needed to stop retrying


class AgentState(TypedDict, total=False):
    task: str
    department: str
    max_attempts: int
    context: str
    history_turns: int
    grounding: list
    plan: str
    draft: str
    score: float
    critic_notes: str
    formal_acceptance: dict | None
    attempts_made: int
    best: dict
    best_score: float
    stub: bool


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _add_step(db: Session, run: m.AgentRun, role: str, content: str,
              score: float | None = None, acceptance_result: dict | None = None) -> m.AgentRunStep:
    step = m.AgentRunStep(run_id=run.id, role=role, content=content,
                          score=score, acceptance=acceptance_result)
    db.add(step)
    db.commit()
    db.refresh(step)
    return step


def _short_term_memory(db: Session, user: m.User, conversation_id: str | None, limit: int = 10) -> list[dict]:
    """Recent assistant turns for this run (short-term memory)."""
    if not conversation_id:
        return []
    from core.ids import as_uuid

    try:
        cid = as_uuid(conversation_id)
    except ValueError:
        return []
    conv = (
        db.query(m.AssistantConversation)
        .filter(m.AssistantConversation.id == cid, m.AssistantConversation.user_id == user.id)
        .first()
    )
    if conv is None:
        return []
    msgs = (
        db.query(m.AssistantMessage)
        .filter(m.AssistantMessage.conversation_id == conv.id)
        .order_by(m.AssistantMessage.created_at.desc())
        .limit(limit)
        .all()
    )
    return [{"role": mm.role, "content": mm.content} for mm in reversed(msgs)]


def _critic_score(draft: str, task: str) -> tuple[float, list[str]]:
    """Local rubric (0–100): length, task-keyword coverage, structure.

    Stub gateway output echoes the prompt, so keyword coverage is a real
    signal even before providers connect; with real generation the same
    rubric still applies.
    """
    notes: list[str] = []
    score = 0.0
    words = len(draft.split())
    if words >= 150:
        score += 30.0
        notes.append(f"length {words} words (>= 150)")
    elif words >= 50:
        score += 20.0
        notes.append(f"length {words} words (50-149)")
    elif words >= 10:
        score += 10.0
        notes.append(f"length {words} words (10-49)")
    else:
        notes.append(f"length {words} words (< 10)")

    keywords = [w for w in re.findall(r"[a-z]{4,}", task.lower())]
    keywords = list(dict.fromkeys(keywords))[:8]
    if keywords:
        hits = [k for k in keywords if k in draft.lower()]
        coverage = len(hits) / len(keywords)
        score += 40.0 * coverage
        notes.append(f"keyword coverage {len(hits)}/{len(keywords)}: {', '.join(hits) or 'none'}")
    else:
        score += 40.0
        notes.append("no keywords to cover")

    paras = [p for p in draft.split("\n") if p.strip()]
    if len(paras) >= 2:
        score += 15.0
        notes.append(f"structure: {len(paras)} paragraphs")
    else:
        notes.append("structure: single block")
    if draft.strip().endswith((".", "!", "?", '"', "”")):
        score += 15.0
        notes.append("ends with terminal punctuation")
    else:
        notes.append("does not end with terminal punctuation")
    return round(min(100.0, score), 2), notes


def _formal_acceptance(department: str, draft: str) -> dict | None:
    """§72 check where the evidence is genuinely available.

    For text departments the formal ``published_post`` check needs a
    moderation verdict no local component can honestly supply yet, so it
    is reported as ``not_applicable`` with the reason instead of faking a
    pass. Image/code departments get a real structural check when the
    draft carries evidence; otherwise the same honest skip.
    """
    output_type = DEPARTMENT_ACCEPTANCE.get(department)
    if output_type in ("published_post",):
        return {"output_type": output_type, "passed": None,
                "note": "not_applicable: moderation verdict is not connected yet — "
                        "the critic rubric is the gate for text until moderation lands"}
    if output_type == "code_change":
        try:
            return acceptance.check_output("code_change", {"diff": draft, "tests_passed": False})
        except ValueError:
            return None
    return None


def run_agent_job(
    db: Session,
    user: m.User,
    task: str,
    department: str = "story",
    max_attempts: int = 3,
    conversation_id: str | None = None,
    preferred_provider: str | None = None,
) -> dict:
    """Run one multi-agent job synchronously and persist run + steps.

    ``preferred_provider`` (e.g. ``"gemini"`` for Fast mode) is passed to
    every gateway call so the whole workforce prefers that provider when
    it is configured; when it is not, routing is unchanged.
    """
    if department not in DEPARTMENTS:
        raise ValueError(f"department must be one of {sorted(DEPARTMENTS)}")
    max_attempts = max(1, min(max_attempts, 5))

    run = m.AgentRun(user_id=user.id, task=task, department=department,
                     status="running", conversation_id=None)
    if conversation_id:
        try:
            from core.ids import as_uuid

            run.conversation_id = as_uuid(conversation_id)
        except ValueError:
            run.conversation_id = None
    db.add(run)
    db.commit()
    db.refresh(run)

    history = _short_term_memory(db, user, conversation_id)
    grounding = rag.search(db, user, task, top_k=3)
    context_bits = []
    if history:
        context_bits.append("Recent conversation:\n" + "\n".join(
            f"- {h['role']}: {h['content'][:200]}" for h in history))
    if grounding:
        context_bits.append("Retrieved memory (citations):\n" + "\n".join(
            f"- [{g['source']}] {g['snippet'][:200]}" for g in grounding))
    # Memory banks: learned knowledge improves the plan/draft, not just
    # the RAG hits above — the workforce reads the banks explicitly.
    try:
        bank_hits = bl.search_banks(db, user, task, limit=3)
    except Exception:  # noqa: BLE001 - a bank failure must not break the workforce
        bank_hits = []
    if bank_hits:
        context_bits.append("Memory banks — learned knowledge (citations):\n" + "\n".join(
            f"- [{h['bank']}] {h['title']}: {h['snippet'][:200]}" for h in bank_hits))
    context = "\n\n".join(context_bits)

    # --- LangGraph nodes (closures over db/user/run) -------------------------
    def planner_node(state: AgentState) -> dict:
        prompt = f"Plan how to complete this {department} task: {task}"
        if state.get("context"):
            prompt += f"\n\nContext:\n{state['context']}"
        result = gateway.route_job(db, user, job_type="plan", tier="standard", prompt=prompt,
                                   preferred_provider=preferred_provider)
        _add_step(db, run, "planner", result["output"])
        return {"plan": result["output"], "stub": bool(result.get("stub", True))}

    def writer_node(state: AgentState) -> dict:
        attempt = state.get("attempts_made", 0) + 1
        if attempt == 1:
            prompt = f"Complete this {department} task. Plan: {state['plan']}\n\nTask: {task}"
        else:
            prompt = (
                f"Revise the previous draft for this {department} task. "
                f"Critic notes: {state.get('critic_notes', '')}\n\n"
                f"Plan: {state['plan']}\n\nTask: {task}"
            )
        if state.get("context"):
            prompt += f"\n\nContext:\n{state['context']}"
        result = gateway.route_job(db, user, job_type="draft", tier="standard", prompt=prompt,
                                   preferred_provider=preferred_provider)
        _add_step(db, run, "writer", result["output"])
        return {"draft": result["output"], "attempts_made": attempt,
                "stub": state.get("stub", True) and bool(result.get("stub", True))}

    def critic_node(state: AgentState) -> dict:
        score, notes = _critic_score(state["draft"], task)
        formal = _formal_acceptance(department, state["draft"])
        _add_step(db, run, "critic", "Critic rubric: " + "; ".join(notes),
                  score=score, acceptance_result=formal)
        best = state.get("best") or {}
        if not best or score > best.get("score", -1):
            best = {"attempt": state["attempts_made"], "score": score,
                    "draft": state["draft"], "critic_notes": "; ".join(notes),
                    "formal_acceptance": formal}
        return {"score": score, "critic_notes": "; ".join(notes),
                "formal_acceptance": formal, "best": best,
                "best_score": best["score"]}

    def editor_node(state: AgentState) -> dict:
        result = gateway.route_job(
            db, user, job_type="draft", tier="standard",
            prompt=f"Editor pass: improve this draft toward the critic notes. "
                   f"Notes: {state.get('critic_notes', '')}\n\nDraft: {state['draft']}",
            preferred_provider=preferred_provider,
        )
        _add_step(db, run, "editor", result["output"])
        return {"stub": state.get("stub", True) and bool(result.get("stub", True))}

    def finalize_node(state: AgentState) -> dict:
        best = state["best"]
        passed = best["score"] >= PASS_SCORE
        eval_report = {
            "department": department,
            "attempts_made": state["attempts_made"],
            "best_attempt": best["attempt"],
            "best_score": best["score"],
            "pass_threshold": PASS_SCORE,
            "passed": passed,
            "formal_acceptance": best["formal_acceptance"],
            "grounding_citations": state.get("grounding", []),
            "history_turns_used": state.get("history_turns", 0),
            "stub": state.get("stub", True),
            "note": "STUB generation — outputs are gateway stubs until a real provider is connected; "
                    "orchestration, memory, scoring and retry logic are real.",
        }
        run.status = "completed"
        run.attempts = state["attempts_made"]
        run.best_score = best["score"]
        run.result = {"draft": best["draft"], "department": department,
                      "stub": eval_report["stub"]}
        run.eval_report = eval_report
        run.updated_at = _utcnow()
        db.commit()
        db.refresh(run)
        return {}

    def _after_critic(state: AgentState) -> str:
        if state["score"] >= PASS_SCORE or state["attempts_made"] >= state["max_attempts"]:
            return "finalize"
        return "editor"

    # Lazy: langgraph+langchain import is ~1s of cold start and
    # only an actual agent run needs it (v41 runtime pass).
    from langgraph.graph import END, StateGraph
    graph = StateGraph(AgentState)
    graph.add_node("planner", planner_node)
    graph.add_node("writer", writer_node)
    graph.add_node("critic", critic_node)
    graph.add_node("editor", editor_node)
    graph.add_node("finalize", finalize_node)
    graph.set_entry_point("planner")
    graph.add_edge("planner", "writer")
    graph.add_edge("writer", "critic")
    graph.add_conditional_edges("critic", _after_critic,
                                {"finalize": "finalize", "editor": "editor"})
    graph.add_edge("editor", "writer")
    graph.add_edge("finalize", END)
    app = graph.compile()

    app.invoke({
        "task": task, "department": department, "max_attempts": max_attempts,
        "context": context, "history_turns": len(history), "grounding": grounding,
        "attempts_made": 0, "stub": True,
    })
    db.refresh(run)
    return run_out(db, run)


def _run_memory_bank(db: Session, run: m.AgentRun) -> dict:
    """Bank entries the workforce read for this run's task, so the caller
    can see older learning improving later work. Never fails the run."""
    try:
        user = db.get(m.User, run.user_id)
        if user is None:
            return {"entries_used": [], "count": 0}
        hits = bl.search_banks(db, user, run.task or "", limit=5)
        return {"entries_used": hits, "count": len(hits)}
    except Exception:  # noqa: BLE001 - bank reads must not break run output
        return {"entries_used": [], "count": 0}


def run_out(db: Session, run: m.AgentRun) -> dict:
    steps = (
        db.query(m.AgentRunStep)
        .filter(m.AgentRunStep.run_id == run.id)
        .order_by(m.AgentRunStep.created_at.asc())
        .all()
    )
    return {
        "id": str(run.id),
        "task": run.task,
        "department": run.department,
        "status": run.status,
        "attempts": run.attempts,
        "best_score": float(run.best_score) if run.best_score is not None else None,
        "result": run.result,
        "eval_report": run.eval_report,
        "conversation_id": str(run.conversation_id) if run.conversation_id else None,
        "created_at": run.created_at.isoformat() if run.created_at else None,
        # Memory banks the workforce read for this task (cited, ranked by
        # relevance + recency) — older learning improving later work.
        "memory_bank": _run_memory_bank(db, run),
        "steps": [
            {
                "id": str(s.id),
                "role": s.role,
                "content": s.content,
                "score": float(s.score) if s.score is not None else None,
                "acceptance": s.acceptance,
                "created_at": s.created_at.isoformat() if s.created_at else None,
            }
            for s in steps
        ],
    }


def daily_run_count(db: Session, user: m.User) -> int:
    today = _utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    return db.query(m.AgentRun).filter(
        m.AgentRun.user_id == user.id, m.AgentRun.created_at >= today).count()
