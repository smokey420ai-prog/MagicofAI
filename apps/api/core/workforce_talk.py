"""Talk to the workforce like employees (Dec 20, 2026).

Owner-only speech-to-speech per agent: text or audio in (AssemblyAI
STT via ``core.voice.transcribe``, browser-recognition transcript
accepted as text), reply in the agent's role/personality with its
real task/status context, spoken back in its per-agent voice preset
(ElevenLabs TTS via ``core.speech.speak``, browser-speech fallback
labelled). Transcripts are saved as an AssistantConversation +
messages per agent.

Voice commands: status report, run my/your next task, run the
workforce, approve/reject item N. Approval actions by voice NEVER
execute on first ask: the response returns ``pending_confirmation``
and execution happens only when the owner confirms
(``confirm=true`` with the pending item echoed back). Money and
credentials are never handled by voice at all.
"""

from __future__ import annotations

import base64
import re

from fastapi import HTTPException
from sqlalchemy.orm import Session

import db_models as m

from . import builder_team, risk_policy, speech, v11, voice

_MONEY_CREDENTIAL = re.compile(
    r"\b(payout|withdraw|send money|transfer money|move money|refund|"
    r"rotate (the |my )?key|api key|password|credential|secret key|"
    r"passkey)\b", re.I)
_APPROVE_RE = re.compile(
    r"\b(approve|reject|deny|decline)\b[^0-9#]*#?\s*(\d+)?", re.I)
_CONFIRM_WORDS = ("confirm", "yes", "do it", "go ahead", "confirmed")


def parse_command(text: str) -> dict:
    """Parse one spoken/typed workforce command. Pure + testable."""
    heard = (text or "").strip()
    lower = heard.lower()
    if not heard:
        return {"command": "empty"}
    if _MONEY_CREDENTIAL.search(lower) and re.search(
            r"\b(approve|reject|do|run|send|move|rotate|change|give|tell|show|what)\b",
            lower):
        # Asking about status of money is chat; acting on it is blocked.
        if re.search(r"\b(approve|send|move|rotate|change|withdraw|refund)\b", lower):
            return {"command": "blocked_money_credentials",
                    "reason": "Money and credentials are never handled by voice."}
    match = _APPROVE_RE.search(lower)
    if match and ("item" in lower or "approval" in lower or "idea" in lower
                  or match.group(2)):
        action = "approved" if match.group(1).lower() == "approve" else "rejected"
        return {"command": "decide_approval", "decision": action,
                "item_number": int(match.group(2)) if match.group(2) else None}
    if re.search(r"\brun\b.*\b(workforce|team|everyone|all agents)\b", lower) \
            or "run the workforce" in lower:
        return {"command": "run_workforce"}
    if re.search(r"\brun\b.*\b(next task|your task|my task)\b", lower) \
            or lower in ("run it", "run next", "next task"):
        return {"command": "run_next_task"}
    if re.search(r"\b(status|report|how'?s it going|what are you (working on|doing)|"
                 r"update me|progress)\b", lower):
        return {"command": "status"}
    if lower.rstrip(".!") in _CONFIRM_WORDS or lower.startswith("confirm"):
        return {"command": "confirm"}
    return {"command": "chat"}


def _pending_approvals(db: Session) -> list[m.ApprovalItem]:
    return (db.query(m.ApprovalItem)
            .filter(m.ApprovalItem.status == "pending")
            .order_by(m.ApprovalItem.created_at.asc()).all())


def _agent_context(db: Session, agent: m.Agent) -> dict:
    tasks = (db.query(m.AgentTask).filter(m.AgentTask.agent_id == agent.id)
             .order_by(m.AgentTask.assigned_at.desc()).limit(10).all())
    return {
        "name": agent.name, "role_key": agent.role_key,
        "status": agent.status,
        "ongoing_duty": (agent.capabilities or {}).get("ongoing_duty"),
        "queued": [t.title for t in tasks if t.status == "queued"][:5],
        "awaiting_approval": [t.title for t in tasks
                              if t.status == "awaiting_approval"][:5],
        "recent_completed": [t.title for t in tasks
                             if t.status == "completed"][:3],
        "recent_failed": [{"title": t.title, "error": t.error_message}
                          for t in tasks if t.status == "failed"][:3],
    }


def _status_reply(db: Session, agent: m.Agent) -> str:
    ctx = _agent_context(db, agent)
    pending = _pending_approvals(db)
    parts = [f"I'm {agent.name}, currently {agent.status}. "
             f"My ongoing duty: {ctx['ongoing_duty']}"]
    parts.append(f"I have {len(ctx['queued'])} queued task(s)"
                 + (f", next up: {ctx['queued'][0]}." if ctx["queued"] else "."))
    if ctx["awaiting_approval"]:
        parts.append(f"{len(ctx['awaiting_approval'])} of my tasks wait on your approval.")
    if ctx["recent_completed"]:
        parts.append(f"Recently completed: {ctx['recent_completed'][0]}.")
    if ctx["recent_failed"]:
        parts.append(f"One failure to know about: {ctx['recent_failed'][0]['title']}.")
    if pending:
        listing = "; ".join(f"item {i + 1}: {item.title}"
                            for i, item in enumerate(pending[:5]))
        parts.append(f"{len(pending)} approval item(s) wait on you — {listing}. "
                     "Say approve or reject item N and I'll ask you to confirm.")
    else:
        parts.append("No approvals are waiting on you.")
    return " ".join(parts)


def _save_transcript(db: Session, owner: m.User, agent: m.Agent,
                     heard: str, reply: str) -> str:
    title = f"Workforce talk: {agent.name}"[:255]
    convo = (db.query(m.AssistantConversation)
             .filter(m.AssistantConversation.user_id == owner.id,
                     m.AssistantConversation.title == title)
             .order_by(m.AssistantConversation.started_at.desc()).first())
    if convo is None:
        convo = m.AssistantConversation(user_id=owner.id, title=title)
        db.add(convo)
        db.flush()
    db.add(m.AssistantMessage(conversation_id=convo.id, role="user",
                              content=heard[:4000]))
    db.add(m.AssistantMessage(conversation_id=convo.id, role="assistant",
                              content=reply[:4000]))
    db.commit()
    return str(convo.id)


def talk(db: Session, owner: m.User, role_key: str, *,
         text: str | None = None, audio_b64: str | None = None,
         filename: str = "audio.webm", confirm: bool = False,
         pending_confirmation: dict | None = None,
         speak_reply: bool = True) -> dict:
    """One talk turn with one workforce agent. Owner-only (router)."""
    builder_team.ensure_team(db)
    agent = db.query(m.Agent).filter(m.Agent.role_key == role_key).first()
    if agent is None or role_key not in builder_team.ROLE_KEYS:
        raise HTTPException(status_code=404, detail="Workforce agent not found")
    speaker = (agent.capabilities or {}).get("speaker") or "member_agent"
    profile = speech.profile_for(db, speaker)

    heard = (text or "").strip()
    stt = None
    if not heard and audio_b64:
        try:
            data = base64.b64decode(audio_b64, validate=True)
        except Exception:
            raise HTTPException(status_code=422, detail="audio_b64 is not valid base64")
        if len(data) > 10 * 1024 * 1024:
            raise HTTPException(status_code=413, detail="Audio upload is limited to 10 MB")
        stt = voice.transcribe(data, filename=filename or "audio.webm")
        heard = (stt.get("text") or "").strip()
        if not heard:
            return {"agent": agent.name, "role_key": role_key, "heard": None,
                    "reply": None, "audio_b64": None, "stt": stt,
                    "voice_preset": profile,
                    "detail": stt.get("detail") or "I couldn't hear that — try again."}
    if not heard and not confirm:
        raise HTTPException(status_code=422, detail="Say something or send text.")

    command = parse_command(heard) if heard else {"command": "confirm"}
    reply: str
    extra: dict = {}
    pending_out = None

    # --- confirmation step: execute a previously returned pending item
    wants_confirm = confirm or command["command"] == "confirm"
    if wants_confirm and pending_confirmation:
        from . import approvals
        item_id = pending_confirmation.get("approval_item_id")
        decision = pending_confirmation.get("decision")
        item = None
        if item_id:
            try:
                import uuid as _uuid
                item = db.get(m.ApprovalItem, _uuid.UUID(str(item_id)))
            except ValueError:
                item = None
        if item is None or decision not in ("approved", "rejected"):
            reply = ("I don't have a valid pending confirmation to execute. "
                     "Ask me to approve or reject an item first.")
            extra = {"executed": False}
        elif item.kind in ("payout", "withdrawal", "money_movement", "refund"):
            reply = ("That item moves money, so I can't decide it by voice. "
                     "Use the approval board and your passkey path.")
            extra = {"executed": False, "blocked": "money_by_voice"}
        else:
            result = approvals.decide_approval(db, owner, item, decision)
            execution = result["execution"]
            reply = (f"Confirmed. Item {pending_confirmation.get('item_number')} "
                     f"({item.title}) is {result['status']}. "
                     + (f"Execution: {execution.get('action')}."
                        if execution.get("ok") else
                        f"Execution failed: {execution.get('error', 'unknown')[:200]}"))
            extra = {"executed": bool(execution.get("executed")),
                     "execution": execution, "approval_item_id": str(item.id),
                     "decision": decision}
    elif command["command"] == "blocked_money_credentials":
        reply = ("I can't do money or credentials by voice — that's a hard "
                 "rule. Use the owner approval board and your passkey for "
                 "withdrawals, and secure entry for keys.")
        extra = {"executed": False, "blocked": "money_credentials_by_voice"}
    elif command["command"] == "decide_approval":
        pending = _pending_approvals(db)
        number = command.get("item_number")
        if not pending:
            reply = "No approval items are waiting right now."
            extra = {"executed": False}
        elif number is None or not (1 <= number <= len(pending)):
            listing = "; ".join(f"item {i + 1}: {item.title}"
                                for i, item in enumerate(pending[:5]))
            reply = f"Which item? Waiting: {listing}."
            extra = {"executed": False}
        else:
            item = pending[number - 1]
            if item.kind in ("payout", "withdrawal", "money_movement", "refund"):
                reply = (f"Item {number} ({item.title}) moves money, so it "
                         "can't be decided by voice. Use the approval board "
                         "and your passkey path.")
                extra = {"executed": False, "blocked": "money_by_voice"}
            else:
                decision = command["decision"]
                pending_out = {"approval_item_id": str(item.id),
                               "item_number": number, "decision": decision,
                               "kind": item.kind, "title": item.title}
                reply = (f"You want to {'approve' if decision == 'approved' else 'reject'} "
                         f"item {number}: {item.title} ({item.kind}). "
                         "Say confirm, or send confirm=true, and I'll execute it. "
                         "Nothing has happened yet.")
                extra = {"executed": False}
    elif command["command"] == "status":
        reply = _status_reply(db, agent)
    elif command["command"] == "run_next_task":
        task = (db.query(m.AgentTask)
                .filter(m.AgentTask.agent_id == agent.id,
                        m.AgentTask.status == "queued")
                .order_by(m.AgentTask.priority.desc(),
                          m.AgentTask.assigned_at.asc()).first())
        if task is None:
            reply = "My queue is empty. Run the workforce and my ongoing duty reseeds."
            extra = {"executed": False}
        else:
            result = builder_team.run_task(db, owner, str(task.id))
            reply = (f"Ran my next task: {result['title']} — status "
                     f"{result['status']}."
                     + (" It needs your approval, so it's on the board."
                        if result["status"] == "awaiting_approval" else ""))
            extra = {"executed": result["status"] == "completed", "task": result}
    elif command["command"] == "run_workforce":
        cycle = builder_team.run_cycle(db, owner)
        done = sum(1 for r in cycle["ran"]
                   if (r.get("task") or {}).get("status") == "completed")
        waiting = sum(1 for r in cycle["ran"]
                      if (r.get("task") or {}).get("status") == "awaiting_approval")
        reply = (f"Workforce cycle done: {done} task(s) completed, "
                 f"{waiting} waiting on your approval, "
                 f"{len(cycle['ran'])} agents reported in.")
        extra = {"executed": True, "cycle": cycle}
    elif command["command"] == "confirm":
        reply = ("Nothing is pending confirmation. Ask me to approve or "
                 "reject an item first, then confirm.")
        extra = {"executed": False}
    else:  # chat in role, with real context
        ctx = _agent_context(db, agent)
        _prof = (agent.capabilities or {}).get("profile") or {}
        prompt = (f"You are {agent.name}, an owner-only workforce agent for "
                  f"Magic of AI. Persona: {profile.get('persona')}. "
                  f"Personality: {_prof.get('personality', '')} "
                  f"Skills: {', '.join(_prof.get('skills', []))}. "
                  f"Rules: {_prof.get('system_prompt', '')} "
                  f"Your ongoing duty: {ctx['ongoing_duty']}. "
                  f"Queued tasks: {ctx['queued']}. Awaiting approval: "
                  f"{ctx['awaiting_approval']}. Recently completed: "
                  f"{ctx['recent_completed']}.\n{risk_policy.POLICY_TEXT}\n"
                  f"The owner says: \"{heard[:1000]}\"\n"
                  "Reply like an employee in 1-4 spoken sentences, plain "
                  "words, no markdown. Never claim you spent, published, "
                  "moved money or touched credentials.")
        reply, provider, model = v11.real_text(db, owner, prompt)
        extra = {"provider": provider, "model": model}

    conversation_id = _save_transcript(db, owner, agent, heard or "(confirm)", reply)

    audio_out, audio_format, browser_speech, tts_detail = None, None, {
        "voice_name": profile["browser_voice"], "rate": profile["rate"],
        "pitch": profile["pitch"]}, "Speech output off for this turn."
    if speak_reply:
        try:
            spoken = speech.speak(db, owner, speaker, reply[:1000])
            audio_out = spoken.get("audio_b64")
            audio_format = spoken.get("audio_format")
            browser_speech = spoken.get("browser_speech") or browser_speech
            tts_detail = spoken.get("detail")
        except Exception as exc:  # honest degrade to browser TTS
            tts_detail = f"Cloud voice unavailable ({type(exc).__name__}); browser voice fallback."

    return {"agent": agent.name, "role_key": role_key, "speaker": speaker,
            "heard": heard, "command": command, "reply": reply,
            "audio_b64": audio_out, "audio_format": audio_format,
            "browser_speech": browser_speech, "voice_preset": profile,
            "tts_detail": tts_detail, "stt": stt,
            "pending_confirmation": pending_out,
            "conversation_id": conversation_id,
            "context": _agent_context(db, agent), **extra}
