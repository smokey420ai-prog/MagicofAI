"""Eval schemas (golden prompts + regression runs, §73)."""
from __future__ import annotations

import datetime as dt
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

from . import UUIDStr


class GoldenPromptIn(BaseModel):
    studio: str = Field(description="image, video, voice, story, code, music, comic, character, world, learning, business")
    name: str
    prompt: str
    expected_contains: str | None = None


class GoldenPromptOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    studio: str
    name: str
    prompt: str
    expected_contains: str | None = None
    baseline_output: str | None = None
    is_active: bool
    created_at: dt.datetime


class EvalRunIn(BaseModel):
    studio: str | None = Field(default=None, description="Run only this studio's prompts; null = all")
    name: str | None = None


class EvalResultOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    eval_run_id: UUIDStr
    golden_prompt_id: UUIDStr | None = None
    studio: str | None = None
    provider: str | None = None
    model: str | None = None
    output_text: str | None = None
    baseline_output: str | None = None
    passed: bool
    regression: bool
    score: float | None = None
    details: dict[str, Any] | None = None


class EvalRunOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    name: str | None = None
    studio: str | None = None
    status: str
    total: int
    passed: int
    failed: int
    regressions: int
    triggered_by: str | None = None
    started_at: dt.datetime
    finished_at: dt.datetime | None = None


class EvalRunDetailOut(EvalRunOut):
    results: list[EvalResultOut] = []


# ------------------------------------------------- prompt-library self-improvement
class PromptSuggestionOut(BaseModel):
    """One staged prompt-improvement proposal (approval-gated: a suggestion
    never changes a prompt until explicitly applied)."""

    id: UUIDStr
    golden_prompt_id: str | None = None
    studio: str | None = None
    run_id: str | None = None
    failure_pattern: str | None = None
    failure_signature: str | None = None
    action: str | None = None  # revise_prompt | update_baseline | investigate
    suggestion: str | None = None
    proposed_prompt: str | None = None
    proposed_expected_contains: str | None = None
    proposed_baseline_output: str | None = None
    ai_generated: bool = False
    status: str = "pending"  # pending | applied | rejected
    version: int | None = None
    previous_prompt: str | None = None
    applied_at: str | None = None
    applied_by: str | None = None
    created_at: str | None = None


class AnalyzeRunOut(BaseModel):
    run_id: UUIDStr
    suggestions_created: int
    suggestions: list[PromptSuggestionOut] = []
