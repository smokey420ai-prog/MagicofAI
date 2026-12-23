"""Content studios — async generation jobs.

POST /studios/jobs creates a job and returns immediately (202). A FastAPI
BackgroundTask then simulates progress 0 → 100 and writes a mock result.
GET /studios/jobs/{id} polls status. At launch every studio is mocked; the
job lifecycle (queued → running → done) is real so the frontend can build
against it.

Voice/audiobook jobs are the exception: when ELEVENLABS_API_KEY is set,
``_run_voice_job`` synthesises the prompt with ElevenLabs v4 (audiobook,
long-form) or v4 Turbo (voice) and stores the MP3 through the same job
lifecycle; the mock simulator remains the fallback when no key is set or
the provider call fails.
"""

from __future__ import annotations

import base64
import datetime as dt
import time
import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

import db_models as m

from core import credits, plans, providers, rules as rules_engine
from core.deps import SessionLocal, get_db
from core.ids import as_uuid
from core.security import get_current_user
from schemas.studio import STUDIO_TYPES, StudioJobCreate, StudioJobListOut, StudioJobOut

router = APIRouter(prefix="/studios", tags=["studios"])


def _job_out(job: m.StudioJob) -> StudioJobOut:
    out = StudioJobOut.model_validate(job)
    # Real only when a real audio data URI was produced; mock URLs
    # and unfinished jobs are labelled stub/simulated.
    out.stub = not (job.result_url or "").startswith("data:audio/")
    return out

#: studio_type -> required entitlement feature (server-side tier gate).
STUDIO_FEATURES: dict[str, str] = {
    "text": "story_studio",
    "image": "image_studio",
    "music": "music_studio",
    "voice": "voice_studio_basic",
    "audiobook": "audiobook_studio",  # Creator only
    "video": "video_studio",  # Creator only
    "avatar": "avatar_maker_basic",
}

# Keep the mock simulation quick for tests/dev.
_SIM_STEPS = (0, 15, 35, 60, 85, 100)
_SIM_SLEEP_S = 0.4


def _record_studio_tts_cost(db: Session, job: m.StudioJob, real: bool) -> None:
    """Record one voice/audiobook job's TTS spend in the gateway cost
    ledger (``cost_records`` + ``provider_usage``) and stamp
    ``job.cost_cents``. Idempotent: a job whose ``cost_cents`` is
    already set is never costed twice.

    Honest costing (free build): the ElevenLabs API does not report a
    per-call charge and plan rates vary, so no charge is invented —
    real TTS is recorded at 0 cents with a description saying the call
    is provider-billed; stub jobs are recorded at 0 as would-be cost.
    The ledger row is the proof the spend was accounted for, not a
    fake price.
    """
    if job.cost_cents is not None:
        return
    provider = "elevenlabs" if real else "elevenlabs-stub"
    description = (
        "ElevenLabs TTS via studio voice job (provider-billed; the "
        "ElevenLabs API reports no per-call charge, so no charge is "
        "invented here)"
        if real else
        "STUB voice job — no real TTS, no charge (would-be cost 0)")
    db.add(m.ProviderUsage(
        user_id=job.user_id, project_id=None, job_type="voice", tier="standard",
        provider=provider, model="eleven-v4" if real else "eleven-v3-stub",
        units=1, cost_cents=0, status="completed" if real else "stub",
        job_ref=str(job.id),
    ))
    db.add(m.CostRecord(
        user_id=job.user_id, project_id=None, studio=job.studio_type,
        job_type="voice", provider=provider, cost_cents=0, currency="USD",
        period=dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d"),
        description=description,
    ))
    job.cost_cents = 0
    db.commit()


def _fire_story_finished(db: Session, job: m.StudioJob) -> None:
    """Auto-fire ``story_finished`` rules when a text-studio job
    completes (e.g. draft a character sheet). Rule runs are recorded
    in ``rule_runs`` by ``evaluate_rules``. A rule failure must never
    break the job lifecycle, so errors are swallowed here — the
    explicit ``POST /rules/fire`` endpoint stays the manual path."""
    try:
        rules_engine.evaluate_rules(db, "story_finished", {
            "user_id": str(job.user_id), "job_id": str(job.id),
            "studio_type": job.studio_type, "prompt": job.prompt,
        })
    except Exception:  # noqa: BLE001 - rules never break job completion
        pass


def _simulate_job_progress(job_id: uuid.UUID) -> None:
    """Background worker: advance progress 0 → 100, then attach a mock result."""
    db = SessionLocal()
    try:
        for progress in _SIM_STEPS:
            job = db.get(m.StudioJob, job_id)
            if job is None:
                return
            job.status = "running" if progress < 100 else "done"
            job.progress = progress
            if progress == 100:
                job.result_url = f"https://cdn.magicofai.app/mock/{job.studio_type}/{job.id}.bin"
            db.commit()
            if progress < 100:
                time.sleep(_SIM_SLEEP_S)
        job = db.get(m.StudioJob, job_id)
        if job is not None and job.status == "done":
            if job.studio_type in ("voice", "audiobook"):
                _record_studio_tts_cost(db, job, real=False)
            if job.studio_type == "text":
                _fire_story_finished(db, job)
    finally:
        db.close()


def _run_voice_job(job_id: uuid.UUID) -> None:
    """Background worker for voice/audiobook studios (ElevenLabs v4 plan).

    When ELEVENLABS_API_KEY is set, synthesise the prompt with v4
    (audiobook = long-form) or v4 Turbo (voice), chunking long text to fit
    the 10,000-char/request cap, and store the MP3 as a base64 data URI in
    ``result_url`` through the existing job lifecycle (queued → running →
    done). Chunked MP3 frames are concatenated byte-wise, which plays
    correctly in standard players. On any provider failure — or with no
    key set — fall back to the mock simulator so the lifecycle still
    completes honestly as a stub.
    """
    db = SessionLocal()
    try:
        job = db.get(m.StudioJob, job_id)
        if job is None:
            return
        # Commercial guard (P0 Dec 20, 2026): ElevenLabs free plan is
        # non-commercial — real TTS only for the owner's own jobs;
        # regular-user voice/audiobook jobs take the honest stub path
        # until a commercial-licensed TTS route exists.
        job_user = db.get(m.User, job.user_id)
        if job_user is None or not plans.is_owner(job_user):
            raise providers.ProviderUnavailableError(
                "ElevenLabs free plan is non-commercial (owner/demo only)")
        adapter = providers.ElevenLabsAdapter()
        if not adapter.is_configured():
            raise providers.ProviderUnavailableError("ElevenLabs not configured")
        long_form = job.studio_type == "audiobook"
        chunks = providers.chunk_text_for_tts(job.prompt)
        audio = bytearray()
        for i, chunk in enumerate(chunks):
            result = adapter.synthesize_speech(chunk, long_form=long_form)
            audio += result.data or b""
            job.status = "running"
            job.progress = int(90 * (i + 1) / max(1, len(chunks)))
            db.commit()
        job.status = "done"
        job.progress = 100
        job.result_url = "data:audio/mpeg;base64," + base64.b64encode(bytes(audio)).decode("ascii")
        db.commit()
        # Real TTS spend goes into the cost ledger (0 cents, provider-
        # billed — see _record_studio_tts_cost; no charge is invented).
        _record_studio_tts_cost(db, job, real=True)
    except Exception:
        # Real TTS failed (or no key): the mock simulator is the fallback.
        _simulate_job_progress(job_id)
    finally:
        db.close()


@router.post("/jobs", response_model=StudioJobOut, status_code=status.HTTP_202_ACCEPTED)
def create_job(
    payload: StudioJobCreate,
    background: BackgroundTasks,
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.studio_type not in STUDIO_TYPES:
        raise HTTPException(status_code=422, detail=f"studio_type must be one of {STUDIO_TYPES}")
    # Server-side tier gate (canonical two-tier split).
    plans.require_feature(db, user, STUDIO_FEATURES[payload.studio_type])
    # Dec 23, 2026 integrity fix: simulated jobs are never charged.
    # Only real generation may spend credits; every current studio
    # path except owner voice TTS is a labelled simulation, and the
    # owner is free — so no studio_job spend happens here. Charging
    # returns only when a real user generation path lands.
    job = m.StudioJob(
        user_id=user.id,
        studio_type=payload.studio_type,
        prompt=payload.prompt,
        status="queued",
        progress=0,
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    if payload.studio_type in ("voice", "audiobook"):
        background.add_task(_run_voice_job, job.id)
    else:
        background.add_task(_simulate_job_progress, job.id)
    return _job_out(job)


@router.get("/jobs", response_model=StudioJobListOut)
def list_jobs(
    studio_type: str | None = None,
    limit: int = Query(default=20, le=100),
    offset: int = 0,
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(m.StudioJob).filter(m.StudioJob.user_id == user.id)
    if studio_type:
        query = query.filter(m.StudioJob.studio_type == studio_type)
    total = query.count()
    jobs = query.order_by(m.StudioJob.created_at.desc()).offset(offset).limit(limit).all()
    return StudioJobListOut(items=[_job_out(j) for j in jobs], total=total)


@router.get("/jobs/{job_id}", response_model=StudioJobOut)
def get_job(job_id: str, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    try:
        jid = as_uuid(job_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Job not found")
    job = db.query(m.StudioJob).filter(m.StudioJob.id == jid, m.StudioJob.user_id == user.id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return _job_out(job)
