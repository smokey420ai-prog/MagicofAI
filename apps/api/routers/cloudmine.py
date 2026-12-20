"""CloudMine router — honest scaffolding, read-only first (V4 §§21, 47).

User endpoints are read-only and show only their own allocations;
status/ledger for regular users are minimal safe summaries (no
global miner/pool/telemetry counts, no global reward totals).
Telemetry, pools, and rewards reads are OWNER-ONLY, as are miner
registration, telemetry ingest, cycles, and reconcile.
No hardware control: the 12-hour cycle is a durable NEXUS job
(countdown/schedule/history only). No payout is marked complete
without provider confirmation. BTC and USDT are separate assets.
"""
from __future__ import annotations

import datetime as dt
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import cloudmine as cm
from core import nexus
from core.deps import get_db
from core.ids import as_uuid
from core.security import get_current_user, require_owner

router = APIRouter(prefix="/v1/cloudmine", tags=["cloudmine"])


class MinerIn(BaseModel):
    manufacturer: str = Field(min_length=1)
    model: str = Field(min_length=1)
    serial: str = Field(min_length=1)
    worker_identity: str | None = None
    firmware: str | None = None
    nominal_hashrate_ths: float | None = None
    power_watts: int | None = None
    pool_endpoint: str | None = None


class TelemetryIn(BaseModel):
    miner_id: str = Field(min_length=1)
    hashrate_ths: float | None = None
    temperature_c: float | None = None
    power_watts: int | None = None
    shares_accepted: int = 0
    shares_rejected: int = 0
    source: str = "pool_api"


class PoolIn(BaseModel):
    name: str = Field(min_length=1)
    url: str = Field(min_length=1)


class CycleIn(BaseModel):
    duration_hours: int = 12
    auto_restart: bool = False


class RigBuilderIn(BaseModel):
    hardware: str = Field(min_length=1)
    quantity: int = 1
    target_hashrate_ths: float | None = None
    power_draw_w: int | None = None
    electricity_price_usd_kwh: float = 0.10
    cooling: str = "air"


class PayoutRequestIn(BaseModel):
    asset: str = "BTC"
    amount: float = Field(gt=0)
    network: str | None = None
    address: str = Field(min_length=1)


@router.get("/status")
def status(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    full = cm.cloudmine_status(db, user)
    if user.role == "owner":
        return full
    # Minimal safe summary: no global miner/pool/telemetry counts.
    return {
        "banner_text": full["banner_text"],
        "banner_kind": full["banner_kind"],
        "wallets": full["wallets"],
        "real_mining": full["real_mining"],
        "real_mining_note": full["real_mining_note"],
    }


@router.post("/miners", status_code=201)
def register_miner(payload: MinerIn, owner: m.User = Depends(require_owner),
                   db: Session = Depends(get_db)):
    existing = db.query(m.Miner).filter(m.Miner.serial == payload.serial).first()
    if existing is not None:
        raise HTTPException(status_code=409, detail=f"miner serial {payload.serial!r} already registered")
    row = m.Miner(user_id=owner.id, manufacturer=payload.manufacturer,
                  model=payload.model, serial=payload.serial,
                  worker_identity=payload.worker_identity, firmware=payload.firmware,
                  nominal_hashrate_ths=Decimal(str(payload.nominal_hashrate_ths)) if payload.nominal_hashrate_ths is not None else None,
                  power_watts=payload.power_watts, pool_endpoint=payload.pool_endpoint,
                  status="registered")
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"id": str(row.id), "serial": row.serial, "status": row.status,
            "note": "Registration is NOT proof the miner is online or hashing."}


@router.get("/miners")
def list_miners(user: m.User = Depends(get_current_user), db: Session = Depends(get_db),
                limit: int = Query(50, ge=1, le=200)):
    q = db.query(m.Miner)
    if user.role != "owner":
        q = q.filter(m.Miner.user_id == user.id)
    rows = q.order_by(m.Miner.created_at.desc()).limit(limit).all()
    return [{"id": str(r.id), "manufacturer": r.manufacturer, "model": r.model,
             "serial": r.serial, "status": r.status,
             "nominal_hashrate_ths": str(r.nominal_hashrate_ths) if r.nominal_hashrate_ths is not None else None,
             "last_verified_at": r.last_verified_at.isoformat() if r.last_verified_at else None}
            for r in rows]


@router.get("/miners/{miner_id}")
def get_miner(miner_id: str, user: m.User = Depends(get_current_user),
              db: Session = Depends(get_db)):
    try:
        mid = as_uuid(miner_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Miner not found")
    q = db.query(m.Miner).filter(m.Miner.id == mid)
    if user.role != "owner":
        q = q.filter(m.Miner.user_id == user.id)
    row = q.first()
    if row is None:
        raise HTTPException(status_code=404, detail="Miner not found")
    return {"id": str(row.id), "manufacturer": row.manufacturer, "model": row.model,
            "serial": row.serial, "worker_identity": row.worker_identity,
            "firmware": row.firmware, "status": row.status,
            "nominal_hashrate_ths": str(row.nominal_hashrate_ths) if row.nominal_hashrate_ths is not None else None,
            "power_watts": row.power_watts, "pool_endpoint": row.pool_endpoint,
            "last_verified_at": row.last_verified_at.isoformat() if row.last_verified_at else None}


@router.post("/telemetry", status_code=201)
def ingest_telemetry(payload: TelemetryIn, owner: m.User = Depends(require_owner),
                     db: Session = Depends(get_db)):
    """Ingest telemetry from a verified miner/pool source only. Impossible
    readings are rejected, never stored."""
    result = cm.ingest_telemetry(
        db, miner_id=payload.miner_id,
        hashrate_ths=Decimal(str(payload.hashrate_ths)) if payload.hashrate_ths is not None else None,
        temperature_c=Decimal(str(payload.temperature_c)) if payload.temperature_c is not None else None,
        power_watts=payload.power_watts,
        shares_accepted=payload.shares_accepted,
        shares_rejected=payload.shares_rejected,
        source=payload.source)
    if not result["stored"]:
        raise HTTPException(status_code=422, detail="; ".join(result["problems"]))
    return result


@router.get("/telemetry")
def list_telemetry(user: m.User = Depends(require_owner), db: Session = Depends(get_db),
                   miner_id: str | None = Query(None), limit: int = Query(50, ge=1, le=200)):
    q = db.query(m.MinerTelemetry).order_by(m.MinerTelemetry.recorded_at.desc())
    if miner_id:
        q = q.filter(m.MinerTelemetry.miner_id == miner_id)
    rows = q.limit(limit).all()
    now = dt.datetime.now(dt.timezone.utc)
    return [{"id": str(r.id), "miner_id": r.miner_id,
             "hashrate_ths": str(r.hashrate) if r.hashrate is not None else None,
             "temperature_c": str(r.temperature) if r.temperature is not None else None,
             "power_watts": r.power_watts, "shares_accepted": r.shares_accepted,
             "shares_rejected": r.shares_rejected,
             "recorded_at": r.recorded_at.isoformat() if r.recorded_at else None,
             "fresh": bool(r.recorded_at and (now - r.recorded_at).total_seconds() <= cm.TELEMETRY_FRESH_SECONDS)}
            for r in rows]


@router.post("/pools", status_code=201)
def create_pool(payload: PoolIn, owner: m.User = Depends(require_owner),
                db: Session = Depends(get_db)):
    row = m.PoolConnection(user_id=owner.id, name=payload.name, url=payload.url,
                           status="configured")
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"id": str(row.id), "name": row.name, "url": row.url, "status": row.status,
            "note": "A configured URL is not proof of a working pool connection."}


@router.get("/pools")
def list_pools(user: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    rows = db.query(m.PoolConnection).order_by(m.PoolConnection.created_at.desc()).all()
    return [{"id": str(r.id), "name": r.name, "url": r.url, "status": r.status,
             "last_tested_at": r.last_tested_at.isoformat() if r.last_tested_at else None} for r in rows]


@router.get("/rewards")
def list_rewards(user: m.User = Depends(require_owner), db: Session = Depends(get_db),
                 limit: int = Query(50, ge=1, le=200)):
    rows = db.query(m.PoolReward).order_by(m.PoolReward.recorded_at.desc()).limit(limit).all()
    return [{"id": str(r.id), "block_height": r.block_height,
             "amount_btc": str(r.amount_btc), "currency": r.currency,
             "status": r.status, "source": r.source,
             "provider_reference": r.provider_reference} for r in rows]


@router.get("/allocations")
def list_allocations(user: m.User = Depends(get_current_user), db: Session = Depends(get_db),
                     limit: int = Query(50, ge=1, le=200)):
    q = db.query(m.MiningAllocation).order_by(m.MiningAllocation.created_at.desc())
    if user.role != "owner":
        q = q.filter(m.MiningAllocation.user_id == user.id)
    rows = q.limit(limit).all()
    return [{"id": str(r.id), "pool_reward_id": str(r.pool_reward_id) if r.pool_reward_id else None,
             "amount_btc": str(r.amount_btc), "currency": r.currency, "status": r.status}
            for r in rows]


@router.get("/allocations/reconcile/{reward_id}")
def reconcile(reward_id: str, _owner: m.User = Depends(require_owner),
              db: Session = Depends(get_db)):
    try:
        rid = as_uuid(reward_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Reward not found")
    return cm.reconcile_allocations(db, rid)


@router.post("/cycles", status_code=201)
def create_cycle(payload: CycleIn, owner: m.User = Depends(require_owner),
                 db: Session = Depends(get_db)):
    """Schedule a mining cycle as a durable NEXUS job. The scheduler
    starts/stops NOTHING on real hardware."""
    job = nexus.create_task(db, owner, f"Mining cycle ({payload.duration_hours}h)",
                            kind="cloudmine_cycle",
                            idempotency_key=f"cycle-{owner.id}-{dt.datetime.now(dt.timezone.utc).isoformat()}",
                            description="12-hour mining cycle schedule (countdown/history only; no hardware control).")
    cycle = m.MiningCycle(user_id=owner.id, nexus_job_id=job.id,
                          duration_hours=payload.duration_hours,
                          auto_restart=payload.auto_restart, status="scheduled")
    db.add(cycle)
    db.commit()
    db.refresh(cycle)
    return {"id": str(cycle.id), "nexus_job_id": str(job.id),
            "duration_hours": cycle.duration_hours, "status": cycle.status,
            "note": "Scheduled only — the cycle scheduler alone starts/stops no real miner."}


@router.get("/cycles")
def list_cycles(user: m.User = Depends(get_current_user), db: Session = Depends(get_db),
                limit: int = Query(50, ge=1, le=200)):
    q = db.query(m.MiningCycle).order_by(m.MiningCycle.created_at.desc())
    if user.role != "owner":
        q = q.filter(m.MiningCycle.user_id == user.id)
    rows = q.limit(limit).all()
    return [{"id": str(r.id), "nexus_job_id": str(r.nexus_job_id) if r.nexus_job_id else None,
             "duration_hours": r.duration_hours, "status": r.status,
             "auto_restart": r.auto_restart} for r in rows]


@router.post("/rig-builder/calculate")
def rig_builder(payload: RigBuilderIn, user: m.User = Depends(get_current_user)):
    try:
        return cm.rig_builder_calculate(
            hardware=payload.hardware, quantity=payload.quantity,
            target_hashrate_ths=payload.target_hashrate_ths,
            power_draw_w=payload.power_draw_w,
            electricity_price_usd_kwh=payload.electricity_price_usd_kwh,
            cooling=payload.cooling)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@router.get("/ledger")
def ledger(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    summary = cm.ledger_summary(db, user)
    if user.role != "owner":
        # Own wallets only; global confirmed/unconfirmed reward totals
        # are owner financials.
        summary = {**summary, "confirmed_rewards_btc": None,
                   "unconfirmed_rewards_btc": None}
    return summary


@router.post("/payout-requests", status_code=201)
def request_payout(payload: PayoutRequestIn, user: m.User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    """Record a withdrawal REQUEST. It is never a payout until the
    provider confirms settlement."""
    if payload.asset not in ("BTC", "USDT"):
        raise HTTPException(status_code=422, detail="asset must be BTC or USDT (separate ledger assets)")
    row = m.MiningPayoutRequest(user_id=user.id, asset=payload.asset,
                                amount=Decimal(str(payload.amount)),
                                network=payload.network, address=payload.address,
                                status="requested")
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"id": str(row.id), "asset": row.asset, "amount": str(row.amount),
            "status": row.status,
            "note": "Withdrawal REQUEST recorded — not a payout. A payout is confirmed only after provider settlement."}


@router.get("/plans")
def planning_plans(user: m.User = Depends(get_current_user)):
    """The §21.9 customer plans as planning examples — not offers."""
    return {"plans": cm.PLANNING_PLANS, "note": cm.PLANS_NOTE}
