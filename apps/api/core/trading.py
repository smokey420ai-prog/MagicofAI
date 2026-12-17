"""Trading Intelligence — research + paper only (V4 §§20, 46).

- Default mode research-only. NO live-order endpoints exist by design.
- Market data: CoinGecko public API (free, no key), read-only. Every
  quote carries source + timestamp + a delayed/real-time label.
- Paper trades execute against SIMULATED balances with SIMULATED fills,
  visibly labeled. No fabricated prices, positions, returns, or fills.
- Kill switch (default ON in the risk policy) halts paper trading.
- Model outputs are research, not guaranteed predictions; the platform
  is not an investment adviser.
"""
from __future__ import annotations

import datetime as dt
from decimal import Decimal

import httpx
from sqlalchemy.orm import Session

import db_models as m

COINGECKO_BASE = "https://api.coingecko.com/api/v3"
# CoinGecko ids for the symbols the research surface supports.
SYMBOL_TO_COINGECKO_ID = {
    "BTC": "bitcoin", "ETH": "ethereum", "SOL": "solana",
    "USDT": "tether", "USDC": "usd-coin", "XRP": "ripple",
    "DOGE": "dogecoin", "ADA": "cardano", "LINK": "chainlink",
    "LTC": "litecoin",
}


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _audit(db: Session, user: m.User, event_type: str, detail: dict) -> None:
    db.add(m.TradeAuditEvent(user_id=user.id, event_type=event_type, detail=detail))
    db.commit()


def fetch_market(db: Session, user: m.User, symbols: list[str]) -> dict:
    """Read-only CoinGecko fetch (no key). On any failure the response
    says so honestly — no fabricated prices, ever."""
    ids = [SYMBOL_TO_COINGECKO_ID[s.upper()] for s in symbols if s.upper() in SYMBOL_TO_COINGECKO_ID]
    unknown = [s for s in symbols if s.upper() not in SYMBOL_TO_COINGECKO_ID]
    quotes: list[dict] = []
    source_note = "coingecko public api (free, no key)"
    if ids:
        try:
            r = httpx.get(f"{COINGECKO_BASE}/simple/price",
                          params={"ids": ",".join(ids), "vs_currencies": "usd",
                                  "include_market_cap": "true", "include_24hr_vol": "true"},
                          timeout=15)
            r.raise_for_status()
            data = r.json()
            now = _utcnow()
            for symbol in symbols:
                cid = SYMBOL_TO_COINGECKO_ID.get(symbol.upper())
                if cid and cid in data:
                    d = data[cid]
                    snap = m.MarketDataSnapshot(
                        symbol=symbol.upper(), source="coingecko",
                        price_usd=Decimal(str(d.get("usd"))) if d.get("usd") is not None else None,
                        market_cap_usd=Decimal(str(d.get("usd_market_cap"))) if d.get("usd_market_cap") is not None else None,
                        volume_24h_usd=Decimal(str(d.get("usd_24h_vol"))) if d.get("usd_24h_vol") is not None else None,
                        data_type="delayed")
                    db.add(snap)
                    quotes.append({
                        "symbol": symbol.upper(),
                        "price_usd": d.get("usd"),
                        "market_cap_usd": d.get("usd_market_cap"),
                        "volume_24h_usd": d.get("usd_24h_vol"),
                        "source": "coingecko",
                        "data_type": "delayed",
                        "fetched_at": now.isoformat(),
                    })
            db.commit()
            _audit(db, user, "market_fetch", {"symbols": symbols, "source": "coingecko"})
        except Exception as exc:  # noqa: BLE001
            return {"quotes": [], "source": source_note, "error": f"CoinGecko request failed: {exc}",
                    "data_type": "delayed",
                    "note": "No prices are shown when the source is unreachable — prices are never fabricated."}
    return {"quotes": quotes, "unknown_symbols": unknown,
            "source": source_note, "data_type": "delayed",
            "note": "Prices are delayed public data, not real-time; research only, not investment advice."}


def kill_switch_on(db: Session, user: m.User) -> bool:
    policy = (db.query(m.RiskPolicy).filter(m.RiskPolicy.user_id == user.id)
              .order_by(m.RiskPolicy.created_at.desc()).first())
    return True if policy is None else bool(policy.kill_switch)


def set_kill_switch(db: Session, user: m.User, on: bool) -> m.RiskPolicy:
    policy = (db.query(m.RiskPolicy).filter(m.RiskPolicy.user_id == user.id)
              .order_by(m.RiskPolicy.created_at.desc()).first())
    if policy is None:
        policy = m.RiskPolicy(user_id=user.id, kill_switch=on)
        db.add(policy)
    else:
        policy.kill_switch = on
    db.commit()
    db.refresh(policy)
    _audit(db, user, "kill_switch", {"on": on})
    return policy


def get_or_create_paper_account(db: Session, user: m.User) -> m.PaperAccount:
    acct = (db.query(m.PaperAccount).filter(m.PaperAccount.user_id == user.id)
            .order_by(m.PaperAccount.created_at).first())
    if acct is None:
        acct = m.PaperAccount(user_id=user.id, name="Paper account",
                              balance_cents=10_000_000, simulated=True)
        db.add(acct)
        db.commit()
        db.refresh(acct)
    return acct


def place_paper_order(db: Session, user: m.User, *, symbol: str, side: str,
                      quantity: Decimal, price_cents: int | None = None) -> dict:
    """Place + immediately fill a PAPER order against the simulated
    balance. The fill is labeled simulated; nothing here is real money.
    Refuses when the kill switch is on or the risk policy is breached."""
    if side not in ("buy", "sell"):
        raise ValueError("side must be buy | sell")
    if kill_switch_on(db, user):
        raise ValueError("kill switch is ON — paper trading halted")
    acct = get_or_create_paper_account(db, user)
    policy = (db.query(m.RiskPolicy).filter(m.RiskPolicy.user_id == user.id)
              .order_by(m.RiskPolicy.created_at.desc()).first())
    if price_cents is None:
        # Last stored snapshot price, else refuse — never invent a price.
        snap = (db.query(m.MarketDataSnapshot).filter(m.MarketDataSnapshot.symbol == symbol.upper())
                .order_by(m.MarketDataSnapshot.fetched_at.desc()).first())
        if snap is None or snap.price_usd is None:
            raise ValueError(f"no market price available for {symbol} — fetch market data first; prices are never fabricated")
        price_cents = int(snap.price_usd * 100)
    notional = int(price_cents * quantity)
    if policy is not None:
        if policy.symbol_allowlist and symbol.upper() not in [s.upper() for s in policy.symbol_allowlist]:
            raise ValueError(f"{symbol} is not on the symbol allowlist")
        if notional > policy.max_position_cents:
            raise ValueError(f"order notional {notional}c exceeds max position {policy.max_position_cents}c")
    if side == "buy" and notional > acct.balance_cents:
        raise ValueError("insufficient SIMULATED balance")
    order = m.PaperOrder(paper_account_id=acct.id, user_id=user.id,
                         symbol=symbol.upper(), side=side, quantity=quantity,
                         order_type="market", limit_price_cents=price_cents,
                         status="filled", simulated=True)
    db.add(order)
    db.flush()
    fill = m.PaperFill(paper_order_id=order.id, price_cents=price_cents,
                       quantity=quantity, simulated=True)
    db.add(fill)
    if side == "buy":
        acct.balance_cents -= notional
    else:
        acct.balance_cents += notional
    db.commit()
    db.refresh(order)
    _audit(db, user, "paper_order", {"symbol": symbol, "side": side,
                                     "quantity": str(quantity), "price_cents": price_cents,
                                     "simulated": True})
    return {
        "order_id": str(order.id),
        "symbol": symbol.upper(), "side": side, "quantity": str(quantity),
        "price_cents": price_cents, "notional_cents": notional,
        "status": "filled", "simulated": True,
        "simulated_balance_cents": acct.balance_cents,
        "note": "SIMULATED fill against a SIMULATED balance — not real money, not a real trade.",
    }
