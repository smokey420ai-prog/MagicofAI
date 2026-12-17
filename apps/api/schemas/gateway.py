"""Gateway schemas."""
from __future__ import annotations

import datetime as dt
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

from . import UUIDStr


class GatewayJobIn(BaseModel):
    job_type: str = Field(description="plan, chat, draft, image, video, voice, music, 3d, research, code, eval")
    tier: str = "standard"
    prompt: str = Field(default="", max_length=8000)
    project_id: str | None = None
    studio: str | None = None
    acceptance_evidence: dict[str, Any] | None = None
    voice_clone: bool = False


class GatewayJobOut(BaseModel):
    job_id: str
    trace_id: str
    job_type: str
    tier: str
    provider: str
    model: str
    status: str  # completed (real) | stub_completed
    stub: bool = True
    output: str
    cost_cents: int
    cost_estimated: bool = False  # True when cost is a published-price estimate
    audio_b64: str | None = None  # base64 MP3, voice jobs only (real ElevenLabs)
    attempts: list[dict[str, Any]] = []
    acceptance: dict[str, Any] | None = None
    note: str = ""


class TextJobIn(BaseModel):
    """Text-generation job routed through the gateway (job_type=chat)."""
    prompt: str = Field(max_length=8000)
    tier: str = "standard"
    project_id: str | None = None
    studio: str | None = None
    voice_clone: bool = False


class ProviderStatusOut(BaseModel):
    """Public provider status — configured true/false + model names only.
    Key values are NEVER returned."""
    provider: str
    display_name: str | None = None
    configured: bool
    capabilities: list[str] = []
    models: dict[str, str] = {}
    paid_only: bool = False  # True: no usable free tier (OpenAI, fal.ai, HF)
    free_tier: str | None = None  # free-tier terms when one exists
    note: str | None = None


class ProviderHealthOut(BaseModel):
    provider: str
    ok: bool
    latency_ms: int
    detail: str


class RouteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    job_type: str
    tier: str
    provider: str
    model: str
    priority: int
    est_cost_cents: int
    max_retries: int
    is_active: bool


class ProviderOut(BaseModel):
    provider: str
    display_name: str | None = None
    status: str  # stub | connected | disabled
    health: str | None = None  # ok | degraded | down
    health_detail: str | None = None


class ProviderUsageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    job_type: str
    tier: str
    provider: str
    model: str
    units: int
    cost_cents: int
    status: str
    job_ref: str | None = None
    created_at: dt.datetime


class AcceptanceCheckIn(BaseModel):
    output_type: str
    evidence: dict[str, Any] = {}


class AcceptanceCheckOut(BaseModel):
    output_type: str
    passed: bool
    checks: list[dict[str, Any]]
