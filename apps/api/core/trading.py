"""Trading Intelligence — research + paper only (V4 §§20, 46).

- Default mode research-only. NO live-order endpoints exist by design.
- Market data: CoinGecko API for crypto (free Demo key when
  configured, else keyless public) and Alpha Vantage for stocks/ETFs
  (free key, ~25 requests/day, quotes cached 1 hour), read-only.
  Every quote carries source + timestamp + a delayed/real-time label.
- Paper trades execute against SIMULATED balances with SIMULATED fills,
  visibly labeled. No fabricated prices, positions, returns, or fills.
- Kill switch (default ON in the risk policy) halts paper trading.
- Model outputs are research, not guaranteed predictions; the platform
  is not an investment adviser.
"""
from __future__ import annotations

import datetime as dt
from decimal import Decimal, ROUND_HALF_UP

from sqlalchemy.orm import Session

import db_models as m
from core import alphavantage, coingecko

COINGECKO_BASE = coingecko.COINGECKO_BASE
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


# Alpha Vantage free tier is ~25 requests/day; cap stock lookups per
# market request so one call cannot burn the day's quota (quotes are
# cached 1 hour per symbol in core/alphavantage.py).
MAX_STOCK_SYMBOLS_PER_REQUEST = 5


def fetch_market(db: Session, user: m.User, symbols: list[str]) -> dict:
    """Read-only market fetch: CoinGecko for known crypto symbols,
    Alpha Vantage for other symbols (stocks/ETFs) when configured.
    On any failure the response says so honestly — no fabricated
    prices, ever."""
    ids = [SYMBOL_TO_COINGECKO_ID[s.upper()] for s in symbols if s.upper() in SYMBOL_TO_COINGECKO_ID]
    non_crypto = [s for s in symbols if s.upper() not in SYMBOL_TO_COINGECKO_ID]
    quotes: list[dict] = []
    stock_errors: dict[str, str] = {}
    source_note = coingecko.coingecko_source_label()
    if non_crypto and alphavantage.alphavantage_configured():
        source_note += " + alphavantage api (free key, stock quotes cached 1h)"
    if ids:
        try:
            data = coingecko.simple_price(ids)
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
            if not non_crypto:
                return {"quotes": [], "source": source_note, "error": f"CoinGecko request failed: {exc}",
                        "data_type": "delayed",
                        "note": "No prices are shown when the source is unreachable — prices are never fabricated."}
            stock_errors["_crypto"] = f"CoinGecko request failed: {exc}"
    # Stocks/ETFs via Alpha Vantage (free key, cached 1h, capped per
    # request to protect the ~25/day quota). Unconfigured or failed
    # symbols stay honestly unknown — never a fabricated price.
    unknown = list(non_crypto)
    if non_crypto and alphavantage.alphavantage_configured():
        unknown = []
        for symbol in non_crypto[:MAX_STOCK_SYMBOLS_PER_REQUEST]:
            try:
                q = alphavantage.global_quote(symbol)
            except Exception as exc:  # noqa: BLE001
                stock_errors[symbol.upper()] = str(exc)
                unknown.append(symbol)
                continue
            now = _utcnow()
            db.add(m.MarketDataSnapshot(
                symbol=q["symbol"], source="alphavantage",
                price_usd=Decimal(str(q["price_usd"])),
                volume_24h_usd=Decimal(str(q["volume"])) if q.get("volume") else None,
                data_type="delayed"))
            quotes.append({**q, "fetched_at": now.isoformat()})
        for symbol in non_crypto[MAX_STOCK_SYMBOLS_PER_REQUEST:]:
            stock_errors[symbol.upper()] = (
                f"skipped: max {MAX_STOCK_SYMBOLS_PER_REQUEST} stock symbols per "
                "request on the Alpha Vantage free tier (~25 requests/day)")
            unknown.append(symbol)
        if any(q.get("source") == "alphavantage" for q in quotes):
            db.commit()
            _audit(db, user, "market_fetch",
                   {"symbols": non_crypto, "source": "alphavantage"})
    result = {"quotes": quotes, "unknown_symbols": unknown,
            "source": source_note, "data_type": "delayed",
            "note": "Prices are delayed public data, not real-time; research only, not investment advice."}
    if stock_errors:
        result["errors"] = stock_errors
    return result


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


def holdings(db: Session, user: m.User, symbol: str) -> Decimal:
    """Net paper quantity held for a symbol (buys - sells, filled)."""
    rows = (db.query(m.PaperOrder)
            .filter(m.PaperOrder.user_id == user.id,
                    m.PaperOrder.symbol == symbol.upper(),
                    m.PaperOrder.status == "filled").all())
    qty = Decimal(0)
    for r in rows:
        q = Decimal(str(r.quantity))
        qty += q if r.side == "buy" else -q
    return qty


def place_paper_order(db: Session, user: m.User, *, symbol: str, side: str,
                      quantity: Decimal, price_cents: int | None = None,
                      price_usd: Decimal | None = None) -> dict:
    """Place + immediately fill a PAPER order against the simulated
    balance. The fill is labeled simulated; nothing here is real money.
    Refuses when the kill switch is on or the risk policy is breached.

    Price is SERVER-side only: callers pass a server-fetched
    ``price_usd`` (Decimal, sub-cent safe) or nothing, in which case
    the last stored market snapshot is used. A client-supplied price
    is never accepted (the router drops it). ``price_cents`` remains
    for internal legacy callers and is converted to Decimal USD.
    Notional/balance math is Decimal; only the stored
    ``limit_price_cents`` column is rounded (min 1c), while the exact
    price is returned as ``price_usd``."""
    if side not in ("buy", "sell"):
        raise ValueError("side must be buy | sell")
    quantity = Decimal(str(quantity))
    if quantity <= 0:
        raise ValueError("quantity must be > 0")
    if kill_switch_on(db, user):
        raise ValueError("kill switch is ON — paper trading halted. "
                         "Turn it off explicitly to paper trade.")
    acct = get_or_create_paper_account(db, user)
    policy = (db.query(m.RiskPolicy).filter(m.RiskPolicy.user_id == user.id)
              .order_by(m.RiskPolicy.created_at.desc()).first())
    if price_usd is None and price_cents is not None:
        price_usd = Decimal(price_cents) / Decimal(100)
    if price_usd is None:
        # Last stored snapshot price, else refuse — never invent a price.
        snap = (db.query(m.MarketDataSnapshot).filter(m.MarketDataSnapshot.symbol == symbol.upper())
                .order_by(m.MarketDataSnapshot.fetched_at.desc()).first())
        if snap is None or snap.price_usd is None:
            raise ValueError(f"no market price available for {symbol} — fetch market data first; prices are never fabricated")
        price_usd = Decimal(str(snap.price_usd))
    price_usd = Decimal(str(price_usd))
    if price_usd <= 0:
        raise ValueError("no valid server price available — never fabricated")
    # Exact Decimal notional in cents (sub-cent prices stay exact).
    notional = int((price_usd * quantity * 100).quantize(
        Decimal("1"), rounding=ROUND_HALF_UP))
    stored_price_cents = max(1, int((price_usd * 100).quantize(
        Decimal("1"), rounding=ROUND_HALF_UP)))
    if policy is not None:
        if policy.symbol_allowlist and symbol.upper() not in [s.upper() for s in policy.symbol_allowlist]:
            raise ValueError(f"{symbol} is not on the symbol allowlist")
        if notional > policy.max_position_cents:
            raise ValueError(f"order notional {notional}c exceeds max position {policy.max_position_cents}c")
    if side == "buy" and notional > acct.balance_cents:
        raise ValueError("insufficient SIMULATED balance")
    if side == "sell":
        held = holdings(db, user, symbol)
        if quantity > held:
            raise ValueError(
                f"insufficient paper holdings: you hold {held} "
                f"{symbol.upper()} (paper), cannot sell {quantity}")
    order = m.PaperOrder(paper_account_id=acct.id, user_id=user.id,
                         symbol=symbol.upper(), side=side, quantity=quantity,
                         order_type="market", limit_price_cents=stored_price_cents,
                         status="filled", simulated=True)
    db.add(order)
    db.flush()
    fill = m.PaperFill(paper_order_id=order.id, price_cents=stored_price_cents,
                       quantity=quantity, simulated=True)
    db.add(fill)
    if side == "buy":
        acct.balance_cents -= notional
    else:
        acct.balance_cents += notional
    db.commit()
    db.refresh(order)
    _audit(db, user, "paper_order", {"symbol": symbol, "side": side,
                                     "quantity": str(quantity),
                                     "price_usd": format(price_usd.normalize(), "f"),
                                     "price_cents": stored_price_cents,
                                     "simulated": True})
    return {
        "order_id": str(order.id),
        "symbol": symbol.upper(), "side": side, "quantity": str(quantity),
        "price_usd": format(price_usd.normalize(), "f"),
        "price_cents": stored_price_cents, "notional_cents": notional,
        "status": "filled", "simulated": True,
        "simulated_balance_cents": acct.balance_cents,
        "note": "SIMULATED fill against a SIMULATED balance — not real money, not a real trade.",
    }
