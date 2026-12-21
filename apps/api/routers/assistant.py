"""Avatar assistant chat — the Magic of AI wizard (Gody).

Uses the canonical ``assistant_conversations`` / ``assistant_messages``
tables. POST /assistant/chat runs the wizard brain
(``core/assistant_brain.py``): the reply is grounded in the user's own
projects and knowledge (RAG retrieval first, with citations), uses
short-term conversation memory + long-term RAG/canon recall, plans the
request into visible steps, and executes via the agent workforce
(creation requests) or the model gateway (answers) — explaining what it
did and why. With no provider connected the brain answers honestly from
local facts and says so; with a key set (Gemini free tier is the default)
the same pipeline answers with a real model.

Streaming (``stream: true``) sends Server-Sent Events::

    data: {"type": "step", "step": {"id": ..., "title": ..., "status": "done", ...}}
    data: {"type": "citations", "citations": [{...}]}
    data: {"type": "delta", "delta": "Hello"}          (reply text, word by word)
    ...
    data: {"type": "brain", "brain": {...}}            (full plan + citations + explanation)
    data: [DONE]

Set ``{"stream": false}`` for a single JSON response instead:
``{"conversation_id", "message", "brain"}``.
"""

from __future__ import annotations

import asyncio
import json
import re

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

import db_models as m

from core import assistant_brain, plans, providers, vision, voice
from core.deps import get_db
from core.ids import as_uuid
from core.security import get_current_user
from schemas.assistant import (
    AssistantBrainOut,
    ChatMessageIn,
    ChatMessageOut,
    ConversationListOut,
    ConversationOut,
)

router = APIRouter(prefix="/assistant", tags=["assistant"])


def _get_or_create_conversation(
    db: Session, user: m.User, conversation_id: str | None, first_msg: str
) -> m.AssistantConversation:
    if conversation_id:
        try:
            conv = (
                db.query(m.AssistantConversation)
                .filter(
                    m.AssistantConversation.id == as_uuid(conversation_id),
                    m.AssistantConversation.user_id == user.id,
                )
                .first()
            )
        except ValueError:
            conv = None
        if not conv:
            raise HTTPException(status_code=404, detail="Conversation not found")
        return conv
    conv = m.AssistantConversation(user_id=user.id, title=(first_msg[:60] or "New conversation"))
    db.add(conv)
    db.flush()
    return conv


def _brain_out(brain: dict) -> dict:
    return AssistantBrainOut.model_validate(brain).model_dump(mode="json")


# Owner-only visibility (Dec 8, 2026 — restated and expanded): ONLY the
# owner sees the cores, the brain, the agents, the controls, the
# financials, and everything happening in the background. Regular users
# see only what they can make / mine / trade. The wizard still chats
# with regular users, but shows NO agent internals, NO core names, NO
# job IDs, NO costs, and NO background activity.
_NON_OWNER_FORBIDDEN = re.compile(
    r"\b(brain core|core|agent|workforce|critic|gateway|nexus|keyforge|"
    r"r&d|upgrade|job id|task id|cost|credit|token|model|provider|"
    r"research core|integration core|financial|payout|withdrawal)\b",
    re.IGNORECASE)


def _strip_for_non_owner(brain_json: dict) -> dict:
    """Strip every background/internal trace from the wizard's brain
    payload for non-owners. Applied to BOTH the JSON and the stream
    responses (the stream renders from the same ``brain_json``)."""
    brain_json["agent_run_id"] = None
    brain_json["cost_cents"] = None
    brain_json["provider"] = None
    brain_json["model"] = None
    brain_json["fast_provider"] = None
    # Memory banks are the owner's learned knowledge — never shown to
    # non-owners: drop bank citations and the whole memory_bank block.
    brain_json["citations"] = [c for c in brain_json.get("citations", [])
                               if c.get("kind") != "memory_bank"]
    brain_json["memory_bank"] = None
    # Fast-mode note for non-owners stays generic — no provider names
    # (same rule as provider/model above). The boolean stays: whether
    # the fast route is connected is already visible via /assistant/status.
    if brain_json.get("fast_mode"):
        brain_json["fast_note"] = (
            "Fast mode ready — using the fastest free route first."
            if brain_json.get("fast_available")
            else "Fast mode needs setup — the fast route isn't connected yet."
        )
    kept_steps = []
    for step in brain_json.get("plan_steps", []):
        text = f"{step.get('title', '')} {step.get('detail', '')}"
        if _NON_OWNER_FORBIDDEN.search(text):
            continue
        kept_steps.append(step)
    brain_json["plan_steps"] = kept_steps
    brain_json["explanation"] = [
        line for line in brain_json.get("explanation", [])
        if not _NON_OWNER_FORBIDDEN.search(line)
    ]
    return brain_json


@router.get("/status")
def status(user: m.User = Depends(get_current_user)):
    """What the wizard can actually do right now (no secrets).

    Honest capability report: which providers are configured, whether
    vision and voice are live, and what the brain does with them.
    """
    configured = providers.configured_adapters()
    text_live = any("text" in a.capabilities for a in configured.values())
    _fast_provider = assistant_brain.fast_provider()
    fast_live = _fast_provider is not None
    # When nothing is configured the status still names the PRIMARY fast
    # provider (Gemini) so the UI can say which key unlocks Fast mode.
    fast_provider_name = _fast_provider or "gemini"
    fast_model = assistant_brain.FAST_MODELS[fast_provider_name]
    # Owner-exclusivity (Dec 7, 2026): the agent workforce is invisible to
    # non-owners, so the capability text never names it to them. The owner
    # sees the full description; everyone else gets a generic one.
    multi_step = (
        "Creation requests run the agent workforce (planner → writer → critic → editor); answers go through the model gateway."
        if plans.is_owner(user)
        else "Creation requests are planned step by step; answers go through the model gateway."
    )
    return {
        "wizard": assistant_brain.WIZARD_NAME,
        "avatar": "/logo-wizard.webp",
        "real_model_connected": text_live,
        "providers": providers.provider_status(),
        "fast": {
            # Fast mode (Gemini-first chat + workforce). The web toggle reads
            # this: ready when a fast provider key is set, otherwise the UI
            # shows the honest "needs a Gemini key" state with the KeyForge
            # step (owner) — never a fake fast path.
            "available": fast_live,
            "provider": fast_provider_name,
            "model": fast_model,
            "note": (f"Fast mode ready — {fast_provider_name} ({fast_model}) is connected."
                     if fast_live else
                     "Fast mode needs a Gemini key — add a free GEMINI_API_KEY in KeyForge."),
        },
        "vision": vision.vision_status(),
        "voice": voice.voice_status(),
        "capabilities": {
            "rag_grounding": "Every answer searches your memory, canon and projects first and cites what it used.",
            "conversation_memory": "Recent turns in this conversation + long-term RAG/canon recall.",
            "multi_step_planning": multi_step,
            "maker_skills": "Ask Gody to make a logo, sticker, meme, profile picture, wallpaper, background, thumbnail, book cover, ringtone, coloring page, flyer, business card, greeting card, tattoo design, room design, or pet portrait right in chat — or ask for names, a poem, a recipe, a workout plan, a resume, or to enhance a prompt. Gody can also start a story or create a character for you right in chat. It generates for real and saves to your gallery.",
            "explanation": "Every reply ships plan steps, citations and a plain-language explanation of what the wizard did.",
        },
        "detail": (
            "Wizard brain live with a real model."
            if text_live else
            "Wizard brain running on honest stubs — set GEMINI_API_KEY (free tier, "
            "no card) to unlock real generation. Memory, planning and citations work either way."
        ),
    }


@router.post("/chat")
def chat(payload: ChatMessageIn, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    conv = _get_or_create_conversation(db, user, payload.conversation_id, payload.message)
    if not payload.conversation_id and payload.history:
        # Seed the new conversation with the client's prior turns so
        # Gody keeps context (Round 2: history was dropped web-side,
        # starting a new conversation per message). The trailing turn
        # is the current message itself — it is added just below.
        turns = list(payload.history[-20:])
        if turns and turns[-1].role == "user" and turns[-1].text.strip() == payload.message.strip():
            turns = turns[:-1]
        for turn in turns:
            if turn.role in ("user", "assistant") and turn.text.strip():
                db.add(m.AssistantMessage(conversation_id=conv.id, role=turn.role,
                                          content=turn.text[:4000]))
        db.flush()
    db.add(m.AssistantMessage(conversation_id=conv.id, role="user", content=payload.message))

    brain = assistant_brain.answer(db, user, payload.message, conversation_id=str(conv.id),
                                   fast=payload.fast)
    try:
        from core import activity_learning
        activity_learning.record_activity(
            db, user, surface="gody", action="chat",
            capability="chat",
            provider=str(brain.get("provider") or "brain"),
            model=str(brain.get("model") or ""), ok=True,
            preferences={"fast": bool(payload.fast)})
    except Exception:
        pass
    reply_text = brain["reply"]
    assistant_msg = m.AssistantMessage(conversation_id=conv.id, role="assistant", content=reply_text)
    db.add(assistant_msg)
    db.commit()
    db.refresh(assistant_msg)
    brain_json = _brain_out(brain)
    # Owner-exclusivity (Dec 7, 2026; expanded Dec 8, 2026): the brain may
    # call the workforce server-side for any user, but workforce run
    # details are owner-only. Non-owners never receive an agent_run_id,
    # a cost, a provider/model, a core name, a job ID, or any background
    # step — the UI shows them at most a generic "working" state.
    if not plans.is_owner(user):
        brain_json = _strip_for_non_owner(brain_json)

    if not payload.stream:
        return {
            "conversation_id": str(conv.id),
            "message": ChatMessageOut.model_validate(assistant_msg).model_dump(mode="json"),
            "brain": brain_json,
        }

    async def event_stream():
        # Plan steps first (what the wizard did), then citations, then the
        # reply text word-by-word, then the full brain payload.
        for step in brain_json["plan_steps"]:
            yield f"data: {json.dumps({'type': 'step', 'step': step})}\n\n"
            await asyncio.sleep(0.01)
        yield f"data: {json.dumps({'type': 'citations', 'citations': brain_json['citations']})}\n\n"
        for word in reply_text.split(" "):
            yield f"data: {json.dumps({'type': 'delta', 'delta': word + ' '})}\n\n"
            await asyncio.sleep(0.01)
        yield f"data: {json.dumps({'type': 'brain', 'brain': brain_json})}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Conversation-Id": str(conv.id),
            "X-Message-Id": str(assistant_msg.id),
        },
    )


@router.get("/conversations", response_model=list[ConversationListOut])
def list_conversations(
    limit: int = Query(default=20, le=100),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    convs = (
        db.query(m.AssistantConversation)
        .filter(m.AssistantConversation.user_id == user.id)
        .order_by(m.AssistantConversation.started_at.desc())
        .limit(limit)
        .all()
    )
    out = []
    for c in convs:
        count = db.query(m.AssistantMessage).filter(m.AssistantMessage.conversation_id == c.id).count()
        out.append(
            ConversationListOut(id=str(c.id), title=c.title, started_at=c.started_at, message_count=count)
        )
    return out


@router.get("/conversations/{conversation_id}", response_model=ConversationOut)
def get_conversation(
    conversation_id: str, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)
):
    try:
        cid = as_uuid(conversation_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Conversation not found")
    conv = (
        db.query(m.AssistantConversation)
        .filter(m.AssistantConversation.id == cid, m.AssistantConversation.user_id == user.id)
        .first()
    )
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return ConversationOut(
        id=str(conv.id),
        title=conv.title,
        started_at=conv.started_at,
        ended_at=conv.ended_at,
        messages=[ChatMessageOut.model_validate(msg) for msg in conv.messages],
    )
