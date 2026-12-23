"""R&D / upgrade-proposal schemas (agent self-improvement)."""

from __future__ import annotations

import datetime as dt
from typing import Any

from pydantic import BaseModel, ConfigDict

from . import UUIDStr


class TopicIn(BaseModel):
    title: str
    detail: str | None = None
    source_url: str | None = None
    section: str = "general"


class TopicOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    title: str
    detail: str | None = None
    source_url: str | None = None
    section: str = "general"
    status: str
    created_at: dt.datetime


class ResearchRunIn(BaseModel):
    topic_id: str | None = None
    topic_text: str | None = None
    section: str | None = None


class ResearchRunOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    topic_id: UUIDStr | None = None
    trigger: str
    mode: str
    status: str
    findings: list[dict[str, Any]] | None = None
    sources: list[dict[str, Any]] | None = None
    proposals_created: int
    error: str | None = None
    created_at: dt.datetime
    finished_at: dt.datetime | None = None


class ProposalFileIn(BaseModel):
    path: str
    action: str  # create | modify | delete
    content: str | None = None
    base_sha256: str | None = None


class ProposalIn(BaseModel):
    title: str
    summary: str | None = None
    category: str = "general"
    section: str = "general"
    sources: list[dict[str, Any]] = []
    files: list[ProposalFileIn]
    research_run_id: str | None = None
    # Evolution 1-5 scores on 8 axes (GOD §8), each {score, reason}.
    scores: dict[str, Any] | None = None


class ProposalFileOut(BaseModel):
    path: str
    action: str
    lines: int


class ProposalOut(BaseModel):
    id: UUIDStr
    research_run_id: UUIDStr | None = None
    title: str
    summary: str | None = None
    category: str
    section: str = "general"
    status: str
    sources: list[dict[str, Any]] = []
    files: list[ProposalFileOut] = []
    file_contents: list[dict[str, Any]] = []
    diff_summary: str | None = None
    test_results: dict[str, Any] = {}
    scores: dict[str, Any] | None = None
    version: int | None = None
    approval_item_id: UUIDStr | None = None
    created_by: str
    created_at: dt.datetime
    decided_at: dt.datetime | None = None
    applied_at: dt.datetime | None = None
    # Intrinsic risk truth (Dec 22, 2026): low = bulk-approvable.
    risk_tier: str = "medium"
    hard_bound: bool = False
    bulk_eligible: bool = False
    risk_reasons: list[str] = []


class AppliedVersionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    proposal_id: UUIDStr
    version: int
    backup_dir: str | None = None
    files: list[dict[str, Any]] | None = None
    status: str
    applied_at: dt.datetime
    rolled_back_at: dt.datetime | None = None


class RdStatusOut(BaseModel):
    research_mode: str
    tavily_configured: bool
    tavily_free_credits_per_month: int
    queued_topics: int
    proposed: int
    approved: int
    applied: int
    latest_version: int | None = None
    sections: list[str] = []


class PreapprovalStatusOut(BaseModel):
    active: bool
    state: str
    start: str
    end: str
    revoked: bool
    days_remaining: int


class PreapprovalRenewIn(BaseModel):
    end_date: str | None = None


class ApprovalQueueItemOut(BaseModel):
    id: UUIDStr
    kind: str  # upgrade_proposal | approval_item
    title: str
    detail: str | None = None
    risk: str | None = None
    status: str
    created_at: dt.datetime | None = None
    proposal: ProposalOut | None = None
    payload: dict[str, Any] | None = None
    # Computed tier/bulk/expiry (additive, Dec 21, 2026).
    risk_tier: str | None = None
    hard_bound: bool = False
    bulk_eligible: bool = False
    expires_at: dt.datetime | None = None
    expired: bool = False
    days_left: float | None = None
    requested_by: str | None = None


class ChangeLogEntryOut(BaseModel):
    kind: str  # upgrade | preapproval_event
    version: int | None = None
    proposal_id: UUIDStr | None = None
    title: str | None = None
    section: str | None = None
    summary: str | None = None
    sources: list[dict[str, Any]] | None = None
    diff_summary: str | None = None
    test_results: dict[str, Any] | None = None
    status: str | None = None
    auto_applied: bool | None = None
    applied_at: dt.datetime | None = None
    rolled_back_at: dt.datetime | None = None
    can_rollback: bool | None = None
    action: str | None = None
    details: dict[str, Any] | None = None
    created_at: dt.datetime | None = None


class SystemStatusOut(BaseModel):
    app_version: str
    api_env: str
    research_mode: str
    tavily_configured: bool
    migration_head: str | None = None
    migration_applied: str | None = None
    migration_current: bool | None = None
    providers: list[dict[str, Any]] = []
    providers_configured: int = 0
    studio_jobs_running: int = 0
    latest_eval_run: dict[str, Any] | None = None
    latest_upgrade_version: int | None = None
    preapproval: PreapprovalStatusOut


class MigrateOut(BaseModel):
    ok: bool
    mode: str  # upgrade | stamp
    output_tail: str


class RebuildIn(BaseModel):
    mode: str = "api"  # api | web


class RebuildOut(BaseModel):
    ok: bool
    mode: str
    output_tail: str
