"""Brain Core models (migration 0011) — ONE BIG AI BRAIN.

The Brain Core is the single front door for all app AI. Fifty
numbered subsystems share these tables (no per-core state stores):

 1  Brain Core (front door + router)      -> brain_tasks
 2  Template / Scaffold Synthesis engine  -> brain_engine_runs (engine=template)
 3  Multi-Agent Coding Pipeline engine    -> brain_engine_runs (engine=multiagent)
 4  Test-Driven Self-Repair Loop engine   -> brain_engine_runs (engine=tdd_repair)
 5  Research Core                         -> brain_core_runs (core=research)
 6  Integration Core                      -> brain_core_runs (core=integration)
 7  Upgrade Core                          -> brain_core_runs (core=upgrade)
 8  Self-Improvement Core                 -> brain_core_runs (core=self_improvement)
 9  Self-Evolving + Self-Healing Core     -> brain_core_runs (core=self_evolving_healing)
10  Universal Generation Core             -> brain_core_runs (core=universal_generation)
11  Key Detector Core                     -> brain_detections (core=key_detector)
12  Code Gap Detector Core                -> brain_detections (core=code_gap_detector)
13  Dependency Detector Core              -> brain_detections (core=dependency_detector)
14  Performance Detector Core             -> brain_detections (core=performance_detector)
15  Security + Health Detector Core       -> brain_detections (core=security_health_detector)
16  Financial Core                        -> brain_payout_requests
17  Business Core                         -> service orders (existing tables)
18  Promoting Core                        -> promotional assets (existing tables)
19  Tax Core                              -> brain_tax_drafts
20  Paperwork + Documents Core            -> brain_paperwork
21  Crypto Core                           -> brain_crypto_holdings / brain_crypto_alerts / brain_trade_journal
22  Speed Core (Gemini free)              -> brain_core_runs (core=speed)
23  Long-Context Core (Gemini free)       -> brain_core_runs (core=long_context)
24  Local Models Core (Ollama)            -> brain_core_runs (core=local_models)
25  OpenRouter Core (free :free models)   -> brain_core_runs (core=openrouter)
26  Voice Core (Kokoro/Edge/Chatterbox)   -> brain_core_runs (core=voice)
27  Vision Core (Gemini/Ollama vision)    -> brain_core_runs (core=vision)
28  Image + Media Core (Pollinations)     -> brain_core_runs (core=image_media)
29  Search + Knowledge Core (Tavily/RAG)  -> brain_core_runs (core=search_knowledge)
30  Automation + Offline Core (zero-key)  -> brain_core_runs (core=automation_offline)
31  Payment Core (Stripe only, honest stub until keys) -> brain_core_runs (core=payment)
32  Withdrawal Core (owner payouts)       -> brain_payout_requests
33  Speech-to-Speech Core (faster-whisper / Kokoro / Edge TTS) -> brain_core_runs (core=speech_to_speech)
34  AI Avatar Maker Core                  -> characters (appearance JSON)
35  Character Maker Core                  -> characters (appearance + sheet JSON)
36  3D Model Maker Core (procedural Three.js / fal.ai) -> brain_core_runs (core=model_3d_maker)
37  Cartoon Maker Core (Pollinations frames + FFmpeg) -> brain_core_runs (core=cartoon_maker)
38  Voice Maker Core (Kokoro / Edge TTS / Chatterbox) -> brain_core_runs (core=voice_maker)
39  App + Website Maker Core              -> brain_engine_runs (template/multiagent) + projects
40  TV Show + Movie Maker Core            -> stories (17-stage pipeline)
41  Episode Maker Core                    -> episodes / scenes
42  Audiobook Maker Core                  -> brain_core_runs (core=audiobook_maker)
43  Comic Audiobook Maker Core            -> brain_core_runs (core=comic_audiobook_maker)
44  Moving Picture Book Maker Core        -> brain_core_runs (core=moving_picture_book_maker)
45  Novel Builder Core (Gemini + RAG/canon) -> brain_core_runs (core=novel_builder)
46  API Maker Core                        -> brain_engine_runs (template, tests run)
47  UI Maker Core (Galaxy theme)          -> brain_engine_runs (template)
48  Companion Maker Core                  -> characters + memory (companions)
49  Combiner Core                         -> brain_core_runs (core=combiner)
50  World Building Core                   -> worlds / world bibles (canon_version)
51  Security + Copyright Core             -> audit_logs / watermark + license records
52  Social Media Core                     -> posts / likes / follows (+ KeyForge platform links)
53  Publishing Core                       -> publications + approval queue (external publishes)
54  App Connector Core                    -> KeyForge integrations (discover / propose / link / health)

The Motherboard (core/motherboard.py) is the central substrate all 50
cores plug into: the model gateway + smart routing, RAG + canon graph,
long-term memory, NEXUS durable jobs, KeyForge integration status, cost
ledger, rules engine, and the 2-hour self-update cycle scheduler.

Shared state lives here and in the existing shared stores (canon graph,
knowledge base, NEXUS jobs, cost ledger, KeyForge status) — the cores
read/write through the brain module, never through private stores.

Honesty rules baked into the schema:
- a task is never ``succeeded`` while work is pending; terminal states
  are explicit (``succeeded | failed | cancelled``).
- ``verification`` is ``verified-green`` ONLY when a real check passed
  (syntax check / test run / real provider call). Anything else is
  ``unverified``, ``failed-with-details`` or ``needs_setup`` — never a
  fake pass. ``brain_verifications`` records the latest real result per
  engine/core so the roster endpoints never invent a verification.
- Engine/core ``last_verification`` is NULL until a real run happens;
  no seed rows fake one.
- Integration conflicts are explicit rows (``brain_conflicts``) — two
  cores never silently overwrite each other; area ownership is held in
  ``brain_area_locks`` and released when the work finishes.
"""
from __future__ import annotations

import uuid
from datetime import date, datetime
from typing import Any

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    JSON,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base, utcnow

_PK = lambda: mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)  # noqa: E731


def _ts() -> Any:
    return mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


# Task statuses: queued | running | awaiting_approval | succeeded |
# failed | cancelled | needs_setup | unverified (P0 Dec 20, 2026:
# needs_setup/unverified verification is never reported succeeded)
BRAIN_TASK_STATUSES = ("queued", "running", "awaiting_approval", "succeeded", "failed", "cancelled", "needs_setup", "unverified")
# Verification labels (shared rule for all ten subsystems):
# verified-green | unverified | failed-with-details | needs_setup | pending
BRAIN_VERIFICATIONS = ("verified-green", "unverified", "failed-with-details", "needs_setup", "pending")
BRAIN_KINDS = (
    "code", "research", "integration", "upgrade", "self_improvement",
    "self_healing", "generation", "create", "help", "build-agent", "other",
    "key_detector", "code_gap_detector", "dependency_detector",
    "performance_detector", "security_health_detector",
    "financial", "business", "promoting", "tax", "paperwork", "crypto",
    "speed", "long_context", "local_models", "openrouter", "voice", "vision",
    "image_media", "search_knowledge", "automation_offline",
    "payment", "withdrawal",
    "speech_to_speech", "avatar_maker", "character_maker", "model_3d_maker",
    "cartoon_maker", "voice_maker", "app_website_maker", "tv_movie_maker",
    "episode_maker", "audiobook_maker", "comic_audiobook_maker",
    "moving_picture_book_maker", "novel_builder", "api_maker", "ui_maker",
    "companion_maker", "combiner", "world_building",
    "security_copyright", "social_media", "publishing", "app_connector",
    "universal_creation", "gpu_cloud_catalog",
)
BRAIN_SCOPES = ("app", "project")
BRAIN_ENGINES = ("auto", "template", "multiagent", "tdd_repair", "workforce", "agent_factory", "assistant")
BRAIN_CORES = (
    "research", "integration", "upgrade", "self_improvement",
    "self_evolving_healing", "universal_generation",
    "key_detector", "code_gap_detector", "dependency_detector",
    "performance_detector", "security_health_detector",
    "financial", "business", "promoting", "tax", "paperwork_documents",
    "crypto",
    "speed", "long_context", "local_models", "openrouter", "voice", "vision",
    "image_media", "search_knowledge", "automation_offline",
    "payment", "withdrawal",
    "speech_to_speech", "avatar_maker", "character_maker", "model_3d_maker",
    "cartoon_maker", "voice_maker", "app_website_maker", "tv_movie_maker",
    "episode_maker", "audiobook_maker", "comic_audiobook_maker",
    "moving_picture_book_maker", "novel_builder", "api_maker", "ui_maker",
    "companion_maker", "combiner", "world_building",
    "security_copyright", "social_media", "publishing", "app_connector",
)
BRAIN_DETECTOR_CORES = (
    "key_detector", "code_gap_detector", "dependency_detector",
    "performance_detector", "security_health_detector",
)


class BrainTask(Base):
    """One Brain Core task: a user request classified, planned, routed,
    executed as a durable NEXUS job, verified, and reported.

    ``chain`` is the ordered subsystem list for multi-core flow
    (e.g. ["research", "universal_generation", "template",
    "integration", "upgrade"]); single-subsystem tasks have a 1-item
    chain. ``report`` is {"summary", "done": [...], "missing": [...]}.
    ``idempotency_key`` is unique per user (resubmits return the task).
    """

    __tablename__ = "brain_tasks"
    __table_args__ = (
        Index("ix_brain_tasks_user", "user_id"),
        Index("ix_brain_tasks_status", "status"),
        Index("ix_brain_tasks_kind", "kind"),
    )

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    prompt: Mapped[str] = mapped_column(Text, nullable=False)
    kind: Mapped[str] = mapped_column(String(50), nullable=False, default="other")
    engine: Mapped[str | None] = mapped_column(String(50))  # resolved engine/subsystem id (or "auto")
    scope: Mapped[str] = mapped_column(String(20), nullable=False, default="project")  # app | project
    project_id: Mapped[str | None] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="queued")
    verification: Mapped[str] = mapped_column(String(50), nullable=False, default="pending")
    plan_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("god_plans.id", ondelete="SET NULL"))
    nexus_job_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("tasks.id", ondelete="SET NULL"))
    chain: Mapped[list[str] | None] = mapped_column(JSON)
    report: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    error_detail: Mapped[str | None] = mapped_column(Text)
    idempotency_key: Mapped[str | None] = mapped_column(String(255))
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    approved_by: Mapped[str | None] = mapped_column(String(255))
    created_at: Mapped[datetime] = _ts()
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class BrainEngineRun(Base):
    """One run of a coding engine (2-4) — or of a neighbouring subsystem
    the Brain Core routes through (workforce, agent_factory, assistant).
    Every run records method, iterations, test results, verification
    status, artifacts (via brain_code_artifacts) and honest limits."""

    __tablename__ = "brain_engine_runs"
    __table_args__ = (Index("ix_brain_engine_runs_task", "task_id"),)

    id: Mapped[uuid.UUID] = _PK()
    task_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("brain_tasks.id", ondelete="CASCADE"), nullable=False)
    engine: Mapped[str] = mapped_column(String(50), nullable=False)  # template | multiagent | tdd_repair | workforce | agent_factory | assistant
    method: Mapped[str | None] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="running")  # running | completed | failed | needs_setup
    iterations: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    tests: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)  # [{name, passed, detail}]
    verification: Mapped[str] = mapped_column(String(50), nullable=False, default="pending")
    cost_cents: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    detail: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    started_at: Mapped[datetime] = _ts()
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class BrainCoreRun(Base):
    """One run of a core (5-10). Same shape as an engine run: method,
    ordered steps, iterations, tests, verification, artifacts, limits.
    ``detail`` carries the core-specific record (brief + sources for
    research, locks + conflicts for integration, proposal id for
    upgrade/self-improvement, healing events, generation provenance,
    agents_created for the Agent Factory path)."""

    __tablename__ = "brain_core_runs"
    __table_args__ = (Index("ix_brain_core_runs_task", "task_id"),)

    id: Mapped[uuid.UUID] = _PK()
    task_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("brain_tasks.id", ondelete="CASCADE"), nullable=False)
    core: Mapped[str] = mapped_column(String(50), nullable=False)  # research | integration | upgrade | self_improvement | self_evolving_healing | universal_generation
    method: Mapped[str | None] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="running")  # running | completed | failed | needs_setup
    steps: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)  # ordered step records
    iterations: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    tests: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)
    verification: Mapped[str] = mapped_column(String(50), nullable=False, default="pending")
    cost_cents: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    detail: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    started_at: Mapped[datetime] = _ts()
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class BrainVerification(Base):
    """The latest REAL verification result per engine/core (and the brain
    itself). Written only after a real check ran; the roster endpoints
    read the newest row per subject. No row = never verified (null)."""

    __tablename__ = "brain_verifications"
    __table_args__ = (Index("ix_brain_verifications_subject", "subject_type", "subject_id"),)

    id: Mapped[uuid.UUID] = _PK()
    subject_type: Mapped[str] = mapped_column(String(20), nullable=False)  # engine | core | brain
    subject_id: Mapped[str] = mapped_column(String(100), nullable=False)
    result: Mapped[str] = mapped_column(String(50), nullable=False)  # verified-green | unverified | failed-with-details | needs_setup
    detail: Mapped[str | None] = mapped_column(Text)
    verified_at: Mapped[datetime] = _ts()


class BrainCodeArtifact(Base):
    """One code artifact produced by an engine/core run. Content is the
    generated code itself; ``verification`` is the label that check
    earned (never claimed without the check in ``verification_method``).
    Artifacts are STORED here, not written to the repo: app-scope code
    reaches the repo only through the Code Factory staging + owner
    approval path (see Brain Core approve)."""

    __tablename__ = "brain_code_artifacts"
    __table_args__ = (
        Index("ix_brain_code_artifacts_task", "task_id"),
        Index("ix_brain_code_artifacts_path", "path"),
    )

    id: Mapped[uuid.UUID] = _PK()
    task_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("brain_tasks.id", ondelete="CASCADE"), nullable=False)
    engine_run_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("brain_engine_runs.id", ondelete="SET NULL"))
    core_run_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("brain_core_runs.id", ondelete="SET NULL"))
    path: Mapped[str] = mapped_column(String(512), nullable=False)
    language: Mapped[str] = mapped_column(String(50), nullable=False, default="python")
    content: Mapped[str] = mapped_column(Text, nullable=False)
    verification: Mapped[str] = mapped_column(String(50), nullable=False, default="unverified")
    verification_method: Mapped[str | None] = mapped_column(String(100))
    created_at: Mapped[datetime] = _ts()


class BrainConflict(Base):
    """An explicit Integration Core conflict record: two cores (or two
    steps) wanted the same file/area. The resolution is recorded —
    never a silent overwrite. ``status`` open until resolved."""

    __tablename__ = "brain_conflicts"
    __table_args__ = (Index("ix_brain_conflicts_task", "task_id"),)

    id: Mapped[uuid.UUID] = _PK()
    task_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("brain_tasks.id", ondelete="SET NULL"))
    area: Mapped[str] = mapped_column(String(512), nullable=False)  # file path or area name
    owner: Mapped[str] = mapped_column(String(100), nullable=False)  # subsystem holding the area
    competing: Mapped[str] = mapped_column(String(100), nullable=False)  # subsystem that wanted it
    resolution: Mapped[str | None] = mapped_column(String(255))  # e.g. kept_existing | renamed | merged | escalated
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="open")  # open | resolved
    detail: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = _ts()
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class BrainAreaLock(Base):
    """Durable lock/ownership of a file or area while a core works on it.
    Released when the work finishes; a second claim while held is a
    conflict (see brain_conflicts), never a silent overwrite."""

    __tablename__ = "brain_area_locks"
    __table_args__ = (Index("ix_brain_area_locks_area", "area"),)

    id: Mapped[uuid.UUID] = _PK()
    area: Mapped[str] = mapped_column(String(512), nullable=False)
    owner: Mapped[str] = mapped_column(String(100), nullable=False)  # subsystem id
    task_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("brain_tasks.id", ondelete="SET NULL"))
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="held")  # held | released
    acquired_at: Mapped[datetime] = _ts()
    released_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class BrainUpgradeScan(Base):
    """An Upgrade Core scan: outdated dependencies, stale prompts, weak
    evals, underperforming sections, brain health. ``findings`` is the
    scan output; ``proposal_id`` links the staged upgrade proposal (if
    one was drafted — staging only, never auto-applied)."""

    __tablename__ = "brain_upgrade_scans"
    __table_args__ = (Index("ix_brain_upgrade_scans_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    scan_type: Mapped[str] = mapped_column(String(100), nullable=False, default="full")
    findings: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)
    proposal_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("upgrade_proposals.id", ondelete="SET NULL"))
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="completed")  # completed | failed
    created_at: Mapped[datetime] = _ts()


class BrainImprovement(Base):
    """A Self-Improvement Core improvement: what is improved (app / a
    core / itself), the Evolution 1–5 scores on the 8 axes (explained),
    and the staged upgrade proposal it became. Staged only — the
    approval rules decide whether it ever applies."""

    __tablename__ = "brain_improvements"
    __table_args__ = (Index("ix_brain_improvements_task", "task_id"),)

    id: Mapped[uuid.UUID] = _PK()
    task_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("brain_tasks.id", ondelete="SET NULL"))
    core_run_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("brain_core_runs.id", ondelete="SET NULL"))
    proposal_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("upgrade_proposals.id", ondelete="SET NULL"))
    target: Mapped[str | None] = mapped_column(String(255))  # e.g. "app", "core:research", "self"
    scores: Mapped[dict[str, Any] | None] = mapped_column(JSON)  # evolution 1-5 x 8 axes, explained
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="staged")  # staged | applied | rejected | rolled_back
    created_at: Mapped[datetime] = _ts()


class BrainHealingEvent(Base):
    """A Self-Evolving + Self-Healing Core event: what broke, what was
    diagnosed, what was repaired (or escalated), and the before/after
    metric proving the change improved things. Low/Medium repairs run
    with logging; High/Critical are escalated for explicit approval —
    never auto-applied."""

    __tablename__ = "brain_healing_events"
    __table_args__ = (Index("ix_brain_healing_events_task", "task_id"),)

    id: Mapped[uuid.UUID] = _PK()
    task_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("brain_tasks.id", ondelete="SET NULL"))
    core_run_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("brain_core_runs.id", ondelete="SET NULL"))
    incident_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("incidents.id", ondelete="SET NULL"))
    repair_proposal_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("repair_proposals.id", ondelete="SET NULL"))
    action: Mapped[str] = mapped_column(String(255), nullable=False)
    before_metric: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    after_metric: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="detected")  # detected | diagnosed | repaired | escalated | failed
    created_at: Mapped[datetime] = _ts()


class BrainGeneration(Base):
    """A Universal Generation Core artifact with provenance: what was
    asked for, which provider/model really produced it (or the honest
    template path), what it cost, and whether it is real, a labelled
    stub/template build, or honestly gated (``needs_setup`` — never a
    faked artifact). ``artifact_ref`` holds the content or a reference
    to where it is stored; ``provenance`` records provider, model,
    cost, stub flag, and sources."""

    __tablename__ = "brain_generations"
    __table_args__ = (Index("ix_brain_generations_task", "task_id"),)

    id: Mapped[uuid.UUID] = _PK()
    task_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("brain_tasks.id", ondelete="SET NULL"))
    core_run_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("brain_core_runs.id", ondelete="SET NULL"))
    kind: Mapped[str] = mapped_column(String(50), nullable=False, default="text")  # text | code | image | video | music | voice | story | episode | game | character | world
    provider: Mapped[str | None] = mapped_column(String(100))
    model: Mapped[str | None] = mapped_column(String(255))
    prompt: Mapped[str | None] = mapped_column(Text)
    artifact_ref: Mapped[str | None] = mapped_column(Text)
    provenance: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="generated")  # generated | template | stub | needs_setup | failed
    verification: Mapped[str] = mapped_column(String(50), nullable=False, default="unverified")
    created_at: Mapped[datetime] = _ts()


class BrainDetection(Base):
    """One detection finding (cores 11–15): what was detected, where,
    with evidence and severity. Findings exist ONLY after a real scan
    — nothing is seeded. A finding is handed off (to the coding
    engines / Upgrade core) or queued (High/Critical security findings
    go to the approval queue); it is never silently fixed by the
    detecting core itself."""

    __tablename__ = "brain_detections"
    __table_args__ = (
        Index("ix_brain_detections_task", "task_id"),
        Index("ix_brain_detections_core", "core"),
    )

    id: Mapped[uuid.UUID] = _PK()
    task_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("brain_tasks.id", ondelete="SET NULL"))
    core_run_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("brain_core_runs.id", ondelete="SET NULL"))
    core: Mapped[str] = mapped_column(String(50), nullable=False)  # key_detector | code_gap_detector | dependency_detector | performance_detector | security_health_detector
    kind: Mapped[str] = mapped_column(String(100), nullable=False)  # e.g. missing_key | unimplemented_stub | outdated_dependency | slow_path | auth_gap
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    detail: Mapped[str | None] = mapped_column(Text)
    evidence: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    severity: Mapped[str] = mapped_column(String(20), nullable=False, default="low")  # low | medium | high | critical
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="open")  # open | handed_off | queued | resolved
    file_path: Mapped[str | None] = mapped_column(String(512))
    line_no: Mapped[int | None] = mapped_column(Integer)
    created_at: Mapped[datetime] = _ts()


class BrainCycle(Base):
    """One cycle run — either the 2-hour core-update cycle
    (``kind="self_update"``: detect → propose → verify → apply, updating
    and upgrading the CORES) or the 24-hour app-upgrade cycle
    (``kind="app_upgrade"``: gather verified self-upgrades → verify →
    apply as feature/skill upgrades for the APP itself).

    HONEST LIMIT: both cycles run only while the app is running — they
    cannot run while the app is off, because the app is local and not
    deployed. ``dry_run`` detects + drafts without creating proposals
    or applying anything."""

    __tablename__ = "brain_cycles"
    __table_args__ = (Index("ix_brain_cycles_status", "status"),)

    id: Mapped[uuid.UUID] = _PK()
    kind: Mapped[str] = mapped_column(String(50), nullable=False, default="self_update")  # self_update | feature_skill
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="running")  # running | completed | failed
    dry_run: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    findings: Mapped[dict[str, Any] | None] = mapped_column(JSON)  # per-core counts + totals
    proposals: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)  # staged (or would-be, when dry_run)
    applied: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)  # auto-applied (never in dry_run)
    queued: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)  # queued for explicit approval (incl. all hard-bound)
    error_detail: Mapped[str | None] = mapped_column(Text)
    started_at: Mapped[datetime] = _ts()
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = _ts()


class BrainTaxDraft(Base):
    """One Tax core prepared draft (core 19): a tax summary / estimate /
    prepared filing for a calendar year. ALWAYS labelled
    ``prepared_draft`` — never a filed return — until the owner
    explicitly approves filing/payment. Filing and paying tax need
    explicit owner approval, like all money movement."""

    __tablename__ = "brain_tax_drafts"
    __table_args__ = (Index("ix_brain_tax_drafts_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    task_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("brain_tasks.id", ondelete="SET NULL"))
    year: Mapped[int] = mapped_column(Integer, nullable=False)
    kind: Mapped[str] = mapped_column(String(50), nullable=False, default="summary")  # summary | estimate | prepared_filing | documents
    label: Mapped[str] = mapped_column(String(50), nullable=False, default="prepared_draft")
    summary: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    estimates: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="draft")  # draft | queued_for_approval | filed
    created_at: Mapped[datetime] = _ts()


class BrainPayoutRequest(Base):
    """One Financial core payout/refund request (core 16), recorded in
    the brain's own table for the task detail. The request is PREPARED
    and QUEUED only — money NEVER moves from the Brain Core. The real
    gate is the existing ``Withdrawal`` row + pending ``ApprovalItem``
    created by ``core.finance_agent.request_payout``; this row just
    links the brain task to it."""

    __tablename__ = "brain_payout_requests"
    __table_args__ = (Index("ix_brain_payout_requests_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    task_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("brain_tasks.id", ondelete="SET NULL"))
    kind: Mapped[str] = mapped_column(String(50), nullable=False, default="payout")  # payout | refund
    amount_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    currency: Mapped[str] = mapped_column(String(10), nullable=False, default="USD")
    destination: Mapped[str | None] = mapped_column(String(255))
    destination_type: Mapped[str | None] = mapped_column(String(50))  # stripe_business | debit_card (legacy values historical)
    withdrawal_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True))
    approval_item_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True))
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="queued")  # queued | approved | submitted | paid | failed
    # Debit-card Instant Payout execution (migration 0014): the Stripe
    # payout id (po_...) once submitted, and the Stripe fee actually
    # charged in cents (from the payout's balance transaction). Only
    # ever set for debit_card withdrawals executed via Stripe.
    stripe_payout_id: Mapped[str | None] = mapped_column(String(255))
    fee_cents: Mapped[int | None] = mapped_column(Integer)
    created_at: Mapped[datetime] = _ts()


class BrainPaperwork(Base):
    """One Paperwork + Documents core document (core 20), WITH its full
    signed copy. Every signature is audit-logged here: what was signed,
    when, by which core, with a complete copy of the document. Auto-sign
    covers ROUTINE paperwork only. A document that authorizes a payment
    or a money commitment (``money_related=True``) is NEVER auto-signed
    — it goes to the approval queue instead."""

    __tablename__ = "brain_paperwork"
    __table_args__ = (Index("ix_brain_paperwork_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    task_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("brain_tasks.id", ondelete="SET NULL"))
    document_ref: Mapped[str] = mapped_column(String(255), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    document_copy: Mapped[dict[str, Any] | None] = mapped_column(JSON)  # complete copy of the signed document
    signed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    signed_by: Mapped[str | None] = mapped_column(String(50))  # core id, e.g. paperwork_documents
    signed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    auto_sign: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    audit_log_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("audit_logs.id", ondelete="SET NULL"))
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="draft")  # draft | signed | queued_for_approval | rejected
    money_related: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    reason: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = _ts()


class BrainCryptoHolding(Base):
    """One user-entered crypto holding tracked by the Crypto core
    (core 21): portfolio tracking for holdings the owner entered
    themselves (including TOSHI). Prices are NEVER stored as facts
    from the core — they are fetched read-only from CoinGecko /
    DexScreener at read time and honestly reported missing when the
    source is unreachable."""

    __tablename__ = "brain_crypto_holdings"
    __table_args__ = (Index("ix_brain_crypto_holdings_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    symbol: Mapped[str] = mapped_column(String(50), nullable=False)  # e.g. BTC, TOSHI
    quantity: Mapped[Any] = mapped_column(Numeric(18, 8), nullable=False)
    source: Mapped[str] = mapped_column(String(50), nullable=False, default="user_entered")
    notes: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = _ts()


class BrainCryptoAlert(Base):
    """One Crypto core price alert (core 21): a condition on a symbol
    (e.g. ``price_above:0.001``) the owner asked to watch. Alerts are
    checked against live read-only quotes; they never fabricate a
    price and never place an order."""

    __tablename__ = "brain_crypto_alerts"
    __table_args__ = (Index("ix_brain_crypto_alerts_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    symbol: Mapped[str] = mapped_column(String(50), nullable=False)
    condition: Mapped[str] = mapped_column(String(255), nullable=False)
    target_price_cents: Mapped[int | None] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="active")  # active | triggered | disabled
    last_checked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = _ts()


class BrainTradeJournal(Base):
    """One Crypto core trade-journal entry (core 21): the research note
    attached to a paper trade. Paper trades are simulated fills from
    the existing paper-trading system (kill-switch-gated); the journal
    records WHY the trade was made and what the research said. Never
    financial advice; never a profit claim."""

    __tablename__ = "brain_trade_journal"
    __table_args__ = (Index("ix_brain_trade_journal_user", "user_id"),)

    id: Mapped[uuid.UUID] = _PK()
    user_id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    task_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("brain_tasks.id", ondelete="SET NULL"))
    paper_order_id: Mapped[uuid.UUID | None] = mapped_column(PG_UUID(as_uuid=True), ForeignKey("paper_orders.id", ondelete="SET NULL"))
    symbol: Mapped[str] = mapped_column(String(50), nullable=False)
    side: Mapped[str] = mapped_column(String(10), nullable=False)  # buy | sell
    quantity: Mapped[Any] = mapped_column(Numeric(18, 8), nullable=False)
    price_cents: Mapped[int | None] = mapped_column(Integer)
    note: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = _ts()
