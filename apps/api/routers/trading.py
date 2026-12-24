"""Trading router — research + paper only (V4 §§20, 46).

NO live-order endpoints exist by design. Paper trades only, against
simulated balances, with simulated fills. Every market figure carries
source + timestamp + a delayed/real-time label.
"""
from __future__ import annotations

from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import alphavantage, credits, trading as tr
from core.deps import get_db
from core.ids import as_uuid
from core.security import get_current_user, require_owner

router = APIRouter(prefix="/v1/trading", tags=["trading"])


class WatchlistIn(BaseModel):
    name: str = Field(min_length=1)
    symbols: list[str] = []


class PaperOrderIn(BaseModel):
    symbol: str = Field(min_length=1)
    side: str = Field(min_length=1)
    quantity: Decimal = Field(gt=0)
    # Accepted for backward compatibility but IGNORED: fills use the
    # server-side market snapshot price only, never a client price.
    price_cents: int | None = None


class KillSwitchIn(BaseModel):
    on: bool


class RiskPolicyIn(BaseModel):
    max_daily_loss_cents: int = 10000
    max_position_cents: int = 100000
    symbol_allowlist: list[str] = []


@router.get("/market")
def market(symbols: str = Query("BTC,ETH", description="comma-separated symbols"),
           user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    credits.precheck(db, user, "search")
    result = tr.fetch_market(db, user, [s.strip() for s in symbols.split(",") if s.strip()])
    credits.spend(db, user, "search")  # success only; owner 0
    return result


@router.get("/stocks/search")
def stock_search(q: str = Query(..., min_length=1, description="company or symbol keywords"),
                 user: m.User = Depends(get_current_user)):
    """Alpha Vantage SYMBOL_SEARCH (free key, cached 24h). Honest 503
    when unconfigured, 502 on rate limit/failure — no fake results."""
    if not alphavantage.alphavantage_configured():
        raise HTTPException(status_code=503,
                            detail="Alpha Vantage is not configured (no API key)")
    credits.precheck(db, user, "search")
    try:
        results = alphavantage.symbol_search(q)
    except alphavantage.AlphaVantageError as exc:
        raise HTTPException(status_code=502, detail=str(exc))
    credits.spend(db, user, "search")  # success only; 503/502 uncharged
    return {"results": results, "source": "alphavantage",
            "note": "Symbol lookup only; quotes via /v1/trading/market are delayed, research only."}


@router.get("/market/history")
def market_history(symbol: str = Query("BTC"), user: m.User = Depends(get_current_user),
                   db: Session = Depends(get_db), limit: int = Query(20, ge=1, le=100)):
    rows = (db.query(m.MarketDataSnapshot).filter(m.MarketDataSnapshot.symbol == symbol.upper())
            .order_by(m.MarketDataSnapshot.fetched_at.desc()).limit(limit).all())
    return [{"symbol": r.symbol, "price_usd": str(r.price_usd) if r.price_usd is not None else None,
             "source": r.source, "data_type": r.data_type,
             "fetched_at": r.fetched_at.isoformat() if r.fetched_at else None} for r in rows]


@router.post("/watchlists", status_code=201)
def create_watchlist(payload: WatchlistIn, user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    credits.precheck(db, user, "watchlist_create")
    row = m.Watchlist(user_id=user.id, name=payload.name, symbols=payload.symbols)
    db.add(row)
    db.flush()
    credits.spend(db, user, "watchlist_create")
    db.refresh(row)
    return {"id": str(row.id), "name": row.name, "symbols": row.symbols}


@router.get("/watchlists")
def list_watchlists(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(m.Watchlist).filter(m.Watchlist.user_id == user.id).all()
    return [{"id": str(r.id), "name": r.name, "symbols": r.symbols} for r in rows]


@router.get("/paper/account")
def paper_account(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    acct = tr.get_or_create_paper_account(db, user)
    return {"id": str(acct.id), "name": acct.name, "balance_cents": acct.balance_cents,
            "currency": acct.currency, "simulated": acct.simulated,
            "note": "SIMULATED balance — not real money."}


@router.post("/paper/orders", status_code=201)
def place_paper_order(payload: PaperOrderIn, user: m.User = Depends(get_current_user),
                      db: Session = Depends(get_db)):
    credits.precheck(db, user, "paper_order")
    try:
        result = tr.place_paper_order(db, user, symbol=payload.symbol, side=payload.side,
                                      quantity=payload.quantity)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    credits.spend(db, user, "paper_order")  # filled paper order only; refusals uncharged
    return result


@router.get("/paper/orders")
def list_paper_orders(user: m.User = Depends(get_current_user), db: Session = Depends(get_db),
                      limit: int = Query(50, ge=1, le=200)):
    rows = (db.query(m.PaperOrder).filter(m.PaperOrder.user_id == user.id)
            .order_by(m.PaperOrder.created_at.desc()).limit(limit).all())
    return [{"id": str(r.id), "symbol": r.symbol, "side": r.side,
             "quantity": str(r.quantity), "price_cents": r.limit_price_cents,
             "status": r.status, "simulated": r.simulated} for r in rows]


@router.get("/paper/fills")
def list_paper_fills(user: m.User = Depends(get_current_user), db: Session = Depends(get_db),
                     limit: int = Query(50, ge=1, le=200)):
    order_ids = [o.id for o in db.query(m.PaperOrder.id).filter(m.PaperOrder.user_id == user.id).all()]
    rows = (db.query(m.PaperFill).filter(m.PaperFill.paper_order_id.in_(order_ids))
            .order_by(m.PaperFill.filled_at.desc()).limit(limit).all()) if order_ids else []
    return [{"id": str(r.id), "paper_order_id": str(r.paper_order_id),
             "price_cents": r.price_cents, "quantity": str(r.quantity),
             "simulated": r.simulated} for r in rows]


@router.get("/risk-policy")
def get_risk_policy(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    policy = (db.query(m.RiskPolicy).filter(m.RiskPolicy.user_id == user.id)
              .order_by(m.RiskPolicy.created_at.desc()).first())
    if policy is None:
        return {"kill_switch": True, "max_daily_loss_cents": 10000,
                "max_position_cents": 100000, "symbol_allowlist": None,
                "note": "Default policy: kill switch ON."}
    return {"id": str(policy.id), "kill_switch": policy.kill_switch,
            "max_daily_loss_cents": policy.max_daily_loss_cents,
            "max_position_cents": policy.max_position_cents,
            "symbol_allowlist": policy.symbol_allowlist}


@router.post("/risk-policy", status_code=201)
def set_risk_policy(payload: RiskPolicyIn, user: m.User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    policy = m.RiskPolicy(user_id=user.id,
                          max_daily_loss_cents=payload.max_daily_loss_cents,
                          max_position_cents=payload.max_position_cents,
                          symbol_allowlist=payload.symbol_allowlist,
                          kill_switch=True)
    db.add(policy)
    db.commit()
    db.refresh(policy)
    return {"id": str(policy.id), "kill_switch": policy.kill_switch,
            "max_daily_loss_cents": policy.max_daily_loss_cents,
            "max_position_cents": policy.max_position_cents,
            "symbol_allowlist": policy.symbol_allowlist}


@router.post("/kill-switch")
def kill_switch(payload: KillSwitchIn, user: m.User = Depends(get_current_user),
                db: Session = Depends(get_db)):
    policy = tr.set_kill_switch(db, user, payload.on)
    return {"kill_switch": policy.kill_switch,
            "note": "Kill switch ON halts all paper trading."}


@router.get("/audit")
def audit(user: m.User = Depends(get_current_user), db: Session = Depends(get_db),
          limit: int = Query(50, ge=1, le=200)):
    q = db.query(m.TradeAuditEvent)
    if user.role != "owner":
        q = q.filter(m.TradeAuditEvent.user_id == user.id)
    rows = q.order_by(m.TradeAuditEvent.created_at.desc()).limit(limit).all()
    return [{"id": str(r.id), "event_type": r.event_type, "detail": r.detail,
             "created_at": r.created_at.isoformat() if r.created_at else None} for r in rows]
