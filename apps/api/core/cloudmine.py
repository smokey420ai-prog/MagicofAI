"""CloudMine honest scaffolding (V4 §§21, 47; delta §4 truth rules).

- Registration != online: a miner is ``online`` only after verified
  telemetry with accepted shares.
- Telemetry carries source + freshness; impossible readings are
  rejected, never stored as real.
- BTC and USDT are SEPARATE ledger assets; ASICs mine BTC only.
- Rewards are ``estimated`` until pool-confirmed; allocations must
  reconcile to their reward batch.
- The 12-hour cycle scheduler is a durable NEXUS job — it starts/stops
  nothing on real hardware (no tested, authorized adapter exists).
- Rig Builder returns LABELED estimates with assumptions; the §21.8
  hardware prices are historical planning examples, not live stock.
- Mining plan prices ($129/$289/$899/$3,999) are planning examples,
  not offers — never sold through this code.
"""
from __future__ import annotations

import datetime as dt
from decimal import Decimal

from sqlalchemy.orm import Session

import db_models as m

# Sanity bounds for telemetry validation (impossible readings rejected).
MAX_HASHRATE_THS = Decimal("1000")      # per single miner
MAX_TEMP_C = Decimal("120")
MIN_TEMP_C = Decimal("-40")
MAX_POWER_W = 100_000
TELEMETRY_FRESH_SECONDS = 300           # a sample older than this is stale

# §21.8 planning prices — HISTORICAL EXAMPLES ONLY, labeled as such.
HISTORICAL_HARDWARE_PRICES = {
    "S21-class ASIC": 4200,
    "T21-class ASIC": 3100,
    "GPU card": 899,
    "CPU node": 699,
    "5000W PSU": 399,
    "360mm liquid cooling": 189,
}
PLANNING_EXAMPLE_NOTE = ("Historical planning examples from the V4 blueprint "
                         "(§21.8) — not live stock, not current prices, not an offer.")

# §21.9 customer plans — planning examples, not offers.
PLANNING_PLANS = [
    {"name": "Starter", "hashrate_ths": 10, "price_usd_example": 129},
    {"name": "Basic", "hashrate_ths": 25, "price_usd_example": 289},
    {"name": "Pro", "hashrate_ths": 100, "price_usd_example": 899},
    {"name": "Advanced", "hashrate_ths": 500, "price_usd_example": 3999},
]
PLANS_NOTE = ("Planning examples only (V4 §21.9) — do not sell until capacity, "
              "economics, legal/compliance, custody, disclosures, and payout "
              "operations are validated.")


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def validate_telemetry(*, hashrate_ths, temperature_c, power_watts,
                       shares_accepted: int, shares_rejected: int) -> list[str]:
    """Return a list of problems with a telemetry sample (empty = valid).
    Impossible readings are rejected, never stored as real."""
    problems: list[str] = []
    if hashrate_ths is not None and (hashrate_ths < 0 or hashrate_ths > MAX_HASHRATE_THS):
        problems.append(f"hashrate {hashrate_ths} TH/s is impossible for one miner (max {MAX_HASHRATE_THS})")
    if temperature_c is not None and (temperature_c < MIN_TEMP_C or temperature_c > MAX_TEMP_C):
        problems.append(f"temperature {temperature_c}C is outside {MIN_TEMP_C}..{MAX_TEMP_C}")
    if power_watts is not None and (power_watts < 0 or power_watts > MAX_POWER_W):
        problems.append(f"power {power_watts}W is impossible for one miner (max {MAX_POWER_W})")
    if shares_accepted < 0 or shares_rejected < 0:
        problems.append("share counts cannot be negative")
    return problems


def ingest_telemetry(db: Session, *, miner_id: str, hashrate_ths=None,
                     temperature_c=None, power_watts=None,
                     shares_accepted: int = 0, shares_rejected: int = 0,
                     source: str = "pool_api") -> dict:
    """Store a telemetry sample after validation, with source + timestamp.
    Returns the stored row + freshness label. A miner becomes ``online``
    only when a sample shows accepted shares."""
    problems = validate_telemetry(hashrate_ths=hashrate_ths, temperature_c=temperature_c,
                                  power_watts=power_watts,
                                  shares_accepted=shares_accepted,
                                  shares_rejected=shares_rejected)
    if problems:
        return {"stored": False, "problems": problems}
    row = m.MinerTelemetry(miner_id=miner_id, hashrate=hashrate_ths,
                           temperature=temperature_c, power_watts=power_watts,
                           shares_accepted=shares_accepted,
                           shares_rejected=shares_rejected)
    db.add(row)
    # Mark the miner online only on verified accepted shares.
    miner = db.query(m.Miner).filter(m.Miner.serial == miner_id).first()
    if miner is not None and shares_accepted > 0:
        miner.status = "online"
        miner.last_verified_at = _utcnow()
    db.commit()
    db.refresh(row)
    return {"stored": True, "id": str(row.id), "source": source,
            "freshness": "fresh", "recorded_at": row.recorded_at.isoformat()}


def reconcile_allocations(db: Session, pool_reward_id) -> dict:
    """Check allocations for a reward batch sum to the batch amount."""
    reward = db.get(m.PoolReward, pool_reward_id)
    if reward is None:
        return {"ok": False, "reason": "reward not found"}
    allocations = db.query(m.MiningAllocation).filter(
        m.MiningAllocation.pool_reward_id == pool_reward_id).all()
    total = sum((a.amount_btc for a in allocations), Decimal("0"))
    return {
        "ok": total == reward.amount_btc,
        "reward_btc": str(reward.amount_btc),
        "allocated_btc": str(total),
        "difference_btc": str(reward.amount_btc - total),
        "reward_status": reward.status,
        "note": "Only confirmed rewards feed allocations; estimated rewards never credit balances.",
    }


def rig_builder_calculate(*, hardware: str, quantity: int = 1,
                          target_hashrate_ths: float | None = None,
                          power_draw_w: int | None = None,
                          electricity_price_usd_kwh: float = 0.10,
                          cooling: str = "air") -> dict:
    """Pure estimate calculator. EVERYTHING is labeled an estimate with
    its assumptions; nothing here is a live price or a promise."""
    unit_price = HISTORICAL_HARDWARE_PRICES.get(hardware)
    if unit_price is None:
        raise ValueError(f"unknown hardware {hardware!r}; known: {sorted(HISTORICAL_HARDWARE_PRICES)}")
    watts = power_draw_w if power_draw_w is not None else 3250
    daily_kwh = watts * quantity * 24 / 1000
    monthly_kwh = daily_kwh * 30
    return {
        "estimate": True,
        "hardware": hardware,
        "quantity": quantity,
        "target_hashrate_ths": target_hashrate_ths,
        "power_draw_w_per_unit": watts,
        "cooling": cooling,
        "hardware_budget_usd_estimate": unit_price * quantity,
        "daily_energy_kwh_estimate": round(daily_kwh, 2),
        "monthly_energy_kwh_estimate": round(monthly_kwh, 2),
        "daily_electricity_cost_usd_estimate": round(daily_kwh * electricity_price_usd_kwh, 2),
        "monthly_electricity_cost_usd_estimate": round(monthly_kwh * electricity_price_usd_kwh, 2),
        "electricity_price_usd_kwh_assumed": electricity_price_usd_kwh,
        "assumptions": [
            "Hardware price is a HISTORICAL EXAMPLE from V4 §21.8 — not live stock or a current price.",
            "Electricity price is the caller's assumption, not a tariff.",
            "No mining revenue is estimated here — revenue needs a verified pool, difficulty, and price; none is assumed.",
            "Power draw is the caller's assumption (default 3250W per ASIC).",
        ],
        "hardware_price_note": PLANNING_EXAMPLE_NOTE,
    }


def ledger_summary(db: Session, user: m.User) -> dict:
    """BTC and USDT as SEPARATE ledger assets; customer / company /
    unconfirmed kept apart. No combined money number anywhere."""
    btc_wallets = db.query(m.Wallet).filter(m.Wallet.user_id == user.id,
                                            m.Wallet.currency == "BTC").all()
    usdt_wallets = db.query(m.Wallet).filter(m.Wallet.user_id == user.id,
                                             m.Wallet.currency == "USDT").all()
    confirmed = db.query(m.PoolReward).filter(m.PoolReward.status.in_(("confirmed", "reconciled"))).all()
    unconfirmed = db.query(m.PoolReward).filter(m.PoolReward.status == "estimated").all()
    return {
        "assets": {
            "BTC": {"wallets": [{"address": w.address, "balance": str(w.balance)} for w in btc_wallets],
                    "note": "BTC is the mined asset (SHA-256 ASICs mine BTC only)."},
            "USDT": {"wallets": [{"address": w.address, "balance": str(w.balance)} for w in usdt_wallets],
                     "note": "USDT is a reporting/payout denomination only — never 'mined'."},
        },
        "confirmed_rewards_btc": str(sum((r.amount_btc for r in confirmed), Decimal("0"))),
        "unconfirmed_rewards_btc": str(sum((r.amount_btc for r in unconfirmed), Decimal("0"))),
        "note": "Customer balances, company balances, and unconfirmed rewards are separate figures.",
    }


def cloudmine_status(db: Session, user: m.User) -> dict:
    """The truthful status payload the web banner renders from.
    The old banner text ('no miners, workers, pools or wallet tables
    exist') is STALE: the tables exist — the endpoints are what's new."""
    return {
        "banner_text": ("CloudMine scaffolding is live (read-only): miners, workers, pools, "
                        "and wallet tables exist and the API serves them. No real mining "
                        "without verified hardware and a confirmed pool connection; no "
                        "payouts without provider confirmation."),
        "banner_kind": "info",
        "miners_registered": db.query(m.Miner).count(),
        "miners_online_verified": db.query(m.Miner).filter(m.Miner.status == "online").count(),
        "pool_connections": db.query(m.PoolConnection).count(),
        "wallets": db.query(m.Wallet).filter(m.Wallet.user_id == user.id).count(),
        "telemetry_samples": db.query(m.MinerTelemetry).count(),
        "real_mining": False,
        "real_mining_note": "No hardware is online and no pool has confirmed accepted shares in this build.",
    }
