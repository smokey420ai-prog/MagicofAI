"""Planet-exploration allowance per tier (Dec 23, 2026).

Distinct NEW planets per calendar month:
  Starter 1,000 · Creator 5,000 · Pro 15,000 · Studio 30,000 ·
  Universe 45,000 · Multiverse unlimited (all) · 7-day trial 45,000
  (same as Universe) · owner unlimited · locked/free 0 new planets
  (revisits of already-explored planets always allowed).

Period note: the billing period here is the CALENDAR month
(``YYYY-MM``, resetting on the 1st of next month, UTC) — the same
period key monthly credit grants use (``core.credits.ensure_grants``).
It is deliberately NOT the subscription anniversary date: a user who
subscribes mid-month gets a fresh planet allowance (and credit grant)
on the 1st, matching credits. If anniversary-based periods are ever
wanted, both credits and planets should move together.

Ledger: no new table / no migration. Each first exploration writes an
``AppEvent(event_type='planet_explored', feature=planet_id[:100],
meta={planet_id, period, tier})`` row. Revisiting a planet explored
in ANY prior period never counts again and writes no new row
(idempotent). Owner/Multiverse explorations are still recorded (for
metrics / explored_count) but never blocked.

Credits truth (reported in status): the credit ledger balance never
expires in code — unspent monthly/pack credits roll over month to
month, and the balance is kept (but not spendable) while locked.
"""
from __future__ import annotations

import datetime as dt

from fastapi import HTTPException, status as http_status
from sqlalchemy.orm import Session

import db_models as m

from . import credits, plans

#: Distinct new planets per calendar month. None = unlimited/all.
PLANET_ALLOWANCE: dict[str, int | None] = {
    "locked": 0,
    "free": 0,
    "starter": 1000,
    "creator": 5000,
    "pro": 15000,
    "studio": 30000,
    "universe": 45000,
    "trial": 45000,       # 7-day trial = Universe allowance
    "multiverse": None,   # unlimited / all planets
    "owner": None,        # unlimited, free forever
}

EVENT_TYPE = "planet_explored"

_PACKS_NOTE = ("Credit packs add to the same ledger balance and never "
               "expire; buying a pack does not change the planet "
               "allowance — upgrade tier for more new planets.")
_ROLLOVER_NOTE = ("Credits roll over: the ledger balance never expires "
                  "in code, unspent credits carry into next month, and "
                  "the balance is kept (not spendable) while locked "
                  "until a subscription unlocks the account.")


def allowance_for_tier(tier: str | None) -> int | None:
    """New-planet allowance for a tier; None = unlimited. Unknown = 0."""
    return PLANET_ALLOWANCE.get((tier or "").strip().lower(), 0)


def _now() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _period(now: dt.datetime | None = None) -> str:
    return (now or _now()).strftime("%Y-%m")


def _reset_date(now: dt.datetime | None = None) -> str:
    now = now or _now()
    if now.month == 12:
        first = dt.date(now.year + 1, 1, 1)
    else:
        first = dt.date(now.year, now.month + 1, 1)
    return first.isoformat()


def _explored(db: Session, user: m.User) -> tuple[set[str], set[str]]:
    """(explored ever, explored in current period) distinct planet ids."""
    period = _period()
    ever: set[str] = set()
    current: set[str] = set()
    rows = (db.query(m.AppEvent)
            .filter(m.AppEvent.user_id == user.id,
                    m.AppEvent.event_type == EVENT_TYPE)
            .all())
    for row in rows:
        meta = row.meta if isinstance(row.meta, dict) else {}
        planet_id = str(meta.get("planet_id") or row.feature or "").strip()
        if not planet_id:
            continue
        ever.add(planet_id)
        row_period = meta.get("period")
        if not row_period and row.created_at is not None:
            row_period = row.created_at.strftime("%Y-%m")
        if row_period == period:
            current.add(planet_id)
    return ever, current


def status(db: Session, user: m.User) -> dict:
    """Planet allowance + credit summary for the current period."""
    tier = "owner" if plans.is_owner(user) else plans.get_user_tier(db, user)
    allowance = allowance_for_tier(tier)
    unlimited = allowance is None
    _, current = _explored(db, user)
    explored_count = len(current)
    grant = credits.ensure_grants(db, user)
    if unlimited and tier == "owner":
        credit_balance = None
        monthly = None
    else:
        credit_balance = grant.get("balance")
        if credit_balance is None:
            credit_balance = credits.balance(db, user)
        monthly = grant.get("monthly_allowance")
        if monthly is None:
            monthly = credits.MONTHLY_CREDITS.get(tier, 0)
    owner = tier == "owner"
    return {
        "tier": tier,
        # James/owner entitlement (Dec 23, 2026): ALL current and
        # future planets/galaxies/worlds, unlimited exploration,
        # no allowance meter/lock/teaser, every action 0 credits.
        "all_planets": unlimited,
        "owner_all_planets": owner,
        "meter_visible": not owner,
        "lock_applies": not owner,
        "credit_cost": 0 if owner else None,
        "allowance": allowance,
        "explored_count": explored_count,
        "remaining": (None if unlimited
                      else max(0, allowance - explored_count)),
        "period": _period(),
        "reset_date": _reset_date(),
        "unlimited": unlimited,
        "credits": {
            "balance": credit_balance,
            "monthly_allowance": monthly,
            "packs_note": _PACKS_NOTE,
            "rollover_note": _ROLLOVER_NOTE,
        },
    }


def explore(db: Session, user: m.User, planet_id: str) -> dict:
    """Explore a planet. Revisits never count / never blocked.

    A new planet counts toward the current calendar-month period.
    Raises HTTP 403 with a structured detail dict when the allowance
    is exhausted (or the account is locked/free: 0 new planets).
    Owner/Multiverse are recorded for metrics but never blocked.
    """
    planet_id = (planet_id or "").strip()
    if not (1 <= len(planet_id) <= 200):
        raise HTTPException(
            status_code=422,
            detail="planet_id must be 1-200 characters.")
    ever, current = _explored(db, user)
    if planet_id in ever:
        return {**status(db, user), "planet_id": planet_id,
                "counted": False, "revisit": True}

    st = status(db, user)
    if not st["unlimited"] and len(current) >= (st["allowance"] or 0):
        locked = st["tier"] in ("locked", "free")
        raise HTTPException(
            status_code=http_status.HTTP_403_FORBIDDEN,
            detail={
                "code": "trial_ended" if locked
                        else "planet_allowance_exhausted",
                "message": (
                    "Your 7-day free trial ended and your account is "
                    "locked. Subscribe ($5-$100/mo) to explore new "
                    "planets — planets you already explored stay open, "
                    "and your credit balance is kept."
                    if locked else
                    f"You have explored {len(current)} new planets this "
                    f"month, your {st['tier']} allowance. Revisits stay "
                    f"open; new planets reset on {st['reset_date']}, or "
                    "upgrade for more."),
                "explored": len(current),
                "allowance": st["allowance"],
                "reset_date": st["reset_date"],
                "upgrade_hint": (
                    "Subscribe ($5-$100/mo) to unlock new planets."
                    if locked else
                    "Upgrade your tier for a larger monthly new-planet "
                    "allowance (Multiverse is unlimited), or wait for "
                    f"the {st['reset_date']} reset."),
            })

    db.add(m.AppEvent(
        user_id=user.id,
        event_type=EVENT_TYPE,
        feature=planet_id[:100],
        meta={"planet_id": planet_id, "period": _period(),
              "tier": st["tier"]},
    ))
    db.commit()
    return {**status(db, user), "planet_id": planet_id,
            "counted": True, "revisit": False}
