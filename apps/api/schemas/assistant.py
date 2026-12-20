"""Assistant (avatar chat) schemas (canonical db_models.ai)."""

from __future__ import annotations

import datetime as dt

from pydantic import BaseModel, ConfigDict, Field

from . import UUIDStr


class HistoryTurnIn(BaseModel):
    role: str = Field(max_length=16)  # user | assistant
    text: str = Field(default="", max_length=4000)


class ChatMessageIn(BaseModel):
    message: str = Field(max_length=8000)
    conversation_id: str | None = None  # UUID string
    # Prior turns from the client, used ONLY to seed a brand-new
    # conversation (e.g. first message after the web layer dropped the
    # id, or a stale id). With a valid conversation_id the server-side
    # history is authoritative and this is ignored.
    history: list[HistoryTurnIn] = Field(default_factory=list, max_length=40)
    stream: bool = True
    fast: bool = False  # Fast mode: prefer the first configured fast provider (Gemini first) when its key is set; honest "needs key" status otherwise


class ChatMessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    conversation_id: UUIDStr
    role: str
    content: str
    created_at: dt.datetime


class ConversationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    title: str | None = None
    started_at: dt.datetime
    ended_at: dt.datetime | None = None
    messages: list[ChatMessageOut] = []


class PlanStepOut(BaseModel):
    id: str
    title: str
    detail: str
    kind: str
    status: str


class CitationOut(BaseModel):
    kind: str
    source: str | None = None
    title: str | None = None
    snippet: str = ""
    score: float = 0.0
    document_id: str | None = None


class AssistantBrainOut(BaseModel):
    """What the wizard did behind a reply: plan steps, RAG citations,
    and a plain-language explanation. The web UI renders this as the
    wizard's thinking panel."""

    stub: bool
    provider: str | None = None
    model: str | None = None
    cost_cents: int | None = None
    plan_steps: list[PlanStepOut] = []
    citations: list[CitationOut] = []
    explanation: list[str] = []
    agent_run_id: str | None = None
    intent: str = "answer"
    department: str | None = None
    # Fast mode (Gemini-first): requested by the caller, available only when
    # a fast provider key is configured. ``fast_note`` is the honest human-readable
    # state for the UI ("Fast mode ready" / "Fast mode needs a Gemini key").
    # ``fast_provider`` names the provider Fast mode would use (None when none
    # is configured); non-owners always see None here.
    fast_mode: bool = False
    fast_available: bool | None = None
    fast_provider: str | None = None
    fast_note: str | None = None
    # Memory banks (Brain Learning): distilled knowledge the answer was
    # grounded in, with the bank entries used. Always None for non-owners
    # (stripped by _strip_for_non_owner) — the banks are owner-only.
    memory_bank: dict | None = None
    # AI Makers (continue-build 5): when Gody actually generates a
    # creation from chat (logo/sticker/meme/profile picture/wallpaper/
    # background), the creation payload rides here so the UI can show
    # the image + download link. It is the user's own creation — safe
    # for non-owners, no internals.
    creation: dict | None = None


class ConversationListOut(BaseModel):
    id: UUIDStr
    title: str | None = None
    started_at: dt.datetime
    message_count: int = 0
