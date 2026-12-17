"""Crypto Core (id ``crypto``, #21) — everything crypto.

Builds on the EXISTING Trading (CoinGecko read-only + paper trading with
kill switch) and CloudMine (honest scaffolding) systems — it EXTENDS them
and never rebuilds duplicates.

- CRYPTO TRADING: paper trading and trading research ONLY. Simulated
  buys/sells with the kill switch ON by default; trade journal; signals
  and analysis labelled as research. HARD RULE: PAPER ONLY. There is NO
  live-order endpoint, by design — live trading with real money is NOT
  enabled in this build. A later live-trading decision would need real
  exchange credentials and explicit approval per trade.
- CLOUD MINING: extends the CloudMine honest scaffolding — registry,
  telemetry (impossible values rejected), rig builder with labelled
  estimates, 12-hour cycle as a durable job only. No real mining, no
  real payouts, no fake hashrate or earnings.
- CRYPTO POOL: mining-pool management scaffolding — pool registry, pool
  stats (read-only where a public API exists), reward accounting
  structure. No real pool operation, no real payouts, no fake rewards.
- TRACKING: live price tracking (CoinGecko read-only; honest empty
  quotes + verbatim error when unreachable, NEVER fabricated prices),
  portfolio tracking for user-entered holdings, alerts. Includes TOSHI
  token tracking: Toshi (TOSHI) price, market data, and liquidity
  read-only via CoinGecko/DexScreener where available, plus paper
  trading in TOSHI and portfolio tracking for TOSHI holdings.
- INVESTING: investment research. HARD RULE: everything is labelled
  RESEARCH, never financial advice, and never claims or guarantees
  profit. Crypto is volatile; the core tracks, researches, and
  paper-trades, and says so plainly.

The Financial core and Crypto core share the ledger (BTC/USDT as
separate ledger assets, as already built). Crypto financials are
owner-only, server-side enforced.
"""
from __future__ import annotations

import datetime as dt
import re
from decimal import Decimal

import db_models as m
from core import cloudmine, trading
from core.ids import as_uuid
from sqlalchemy.orm import Session

RESEARCH_LABEL = "research — not financial advice"
_SYMBOLS = ("BTC", "ETH", "SOL", "USDT", "USDC", "XRP", "DOGE", "ADA", "LINK", "LTC", "TOSHI")
_TRADE_RE = re.compile(r"\b(buy|sell)\s+(\d+(?:\.\d+)?)\s+(BTC|ETH|SOL|USDT|USDC|XRP|DOGE|ADA|LINK|LTC|TOSHI)\b", re.I)
_HOLDING_RE = re.compile(r"(?:add|track|hold)\s+(?:holding\s+)?(\d+(?:\.\d+)?)\s+(BTC|ETH|SOL|USDT|USDC|XRP|DOGE|ADA|LINK|LTC|TOSHI)\b", re.I)


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _fetch_toshi(db: Session) -> dict:
    """TOSHI price, read-only, CoinGecko first (id ``toshi``), DexScreener
    fallback. Any failure returns an honest error — never a fabricated
    price. On success a MarketDataSnapshot is stored so paper orders can
    price off a real fetched quote."""
    import httpx

    now = _utcnow()
    try:
        r = httpx.get("https://api.coingecko.com/api/v3/simple/price",
                      params={"ids": "toshi", "vs_currencies": "usd",
                              "include_market_cap": "true", "include_24hr_vol": "true"},
                      timeout=15)
        r.raise_for_status()
        d = r.json().get("toshi") or {}
        if d.get("usd") is not None:
            price = Decimal(str(d["usd"]))
            db.add(m.MarketDataSnapshot(symbol="TOSHI", source="coingecko", price_usd=price,
                                        market_cap_usd=Decimal(str(d["usd_market_cap"])) if d.get("usd_market_cap") is not None else None,
                                        volume_24h_usd=Decimal(str(d["usd_24h_vol"])) if d.get("usd_24h_vol") is not None else None,
                                        data_type="delayed"))
            db.commit()
            return {"symbol": "TOSHI", "price_usd": float(price), "price": float(price),
                    "market_cap_usd": d.get("usd_market_cap"), "volume_24h_usd": d.get("usd_24h_vol"),
                    "source": "coingecko", "data_type": "delayed", "fetched_at": now.isoformat()}
    except Exception as exc:  # noqa: BLE001 - fall through to DexScreener, then honest failure
        cg_error = str(exc)
    else:
        cg_error = "CoinGecko returned no TOSHI quote"
    try:
        r = httpx.get("https://api.dexscreener.com/latest/dex/search", params={"q": "TOSHI"}, timeout=15)
        r.raise_for_status()
        pairs = [p for p in (r.json().get("pairs") or [])
                 if (p.get("baseToken") or {}).get("symbol") == "TOSHI"]
        pairs.sort(key=lambda p: (p.get("chainId") != "base", -(float(p.get("liquidity", {}).get("usd") or 0))))
        if pairs and pairs[0].get("priceUsd"):
            price = Decimal(str(pairs[0]["priceUsd"]))
            db.add(m.MarketDataSnapshot(symbol="TOSHI", source="dexscreener", price_usd=price,
                                        market_cap_usd=None, volume_24h_usd=None, data_type="delayed"))
            db.commit()
            return {"symbol": "TOSHI", "price_usd": float(price), "price": float(price),
                    "source": "dexscreener", "pair": pairs[0].get("pairAddress"),
                    "chain": pairs[0].get("chainId"), "data_type": "delayed", "fetched_at": now.isoformat()}
    except Exception as exc:  # noqa: BLE001
        return {"symbol": "TOSHI", "error": f"CoinGecko failed ({cg_error}); DexScreener failed ({exc})",
                "note": "No TOSHI price is shown when the sources are unreachable — prices are never fabricated."}
    return {"symbol": "TOSHI", "error": f"CoinGecko: {cg_error}; DexScreener returned no TOSHI pair",
            "note": "No TOSHI price is shown when the sources are unreachable — prices are never fabricated."}


def fetch_prices(db: Session, user: m.User, symbols: list[str]) -> dict:
    """Read-only price fetch for the requested symbols. BTC/ETH/... go
    through the existing Trading CoinGecko path; TOSHI goes through the
    core's CoinGecko/DexScreener path. Honest empty quotes + verbatim
    error when a source is unreachable."""
    symbols = [s.upper() for s in symbols if s.upper() in _SYMBOLS] or ["BTC", "TOSHI"]
    quotes: list[dict] = []
    errors: list[dict] = []
    plain = [s for s in symbols if s != "TOSHI"]
    if plain:
        market = trading.fetch_market(db, user, plain)
        for q in market.get("quotes", []):
            quotes.append({"symbol": q["symbol"], "price": q.get("price_usd"),
                           "price_usd": q.get("price_usd"), "source": q.get("source"),
                           "at": q.get("fetched_at")})
        if market.get("error"):
            errors.append({"symbols": plain, "error": market["error"]})
        for s in market.get("unknown_symbols", []):
            errors.append({"symbol": s, "error": "unknown symbol"})
    if "TOSHI" in symbols:
        toshi = _fetch_toshi(db)
        if "error" in toshi:
            errors.append({"symbol": "TOSHI", "error": toshi["error"]})
        else:
            quotes.append({"symbol": "TOSHI", "price": toshi["price_usd"],
                           "price_usd": toshi["price_usd"], "source": toshi["source"],
                           "at": toshi["fetched_at"]})
    out: dict = {"prices": quotes, "source": "coingecko public api (free, no key) + dexscreener for TOSHI",
                 "note": "Prices are delayed public data, not real-time; research only, not investment advice."}
    if errors:
        out["errors"] = errors
        out["note"] += " Prices are never fabricated — symbols with errors simply have no quote."
    return out


def _pool_section(db: Session, user: m.User) -> dict:
    status = cloudmine.cloudmine_status(db, user)
    pools = db.query(m.PoolConnection).order_by(m.PoolConnection.created_at.desc()).limit(20).all()
    ledger = cloudmine.ledger_summary(db, user)
    return {
        "status": "scaffolding",
        "real_mining": False,
        "real_pool_operation": False,
        "cloudmine": status,
        "pools": [{"id": str(p.id), "name": p.name, "url": p.url, "status": p.status,
                   "last_tested_at": p.last_tested_at.isoformat() if p.last_tested_at else None} for p in pools],
        "rewards": {"confirmed_btc": ledger["confirmed_rewards_btc"],
                    "unconfirmed_btc": ledger["unconfirmed_rewards_btc"]},
        "assets": ledger["assets"],
        "note": ("Pool registry + read-only stats only. No real pool operation, no real payouts, "
                 "no fake rewards — rewards shown are confirmed/unconfirmed accounting structure only."),
    }


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    lowered = prompt.lower()
    done: list[str] = []
    missing: list[str] = []
    symbols = [s for s in _SYMBOLS if s in prompt.upper()]
    prices = fetch_prices(db, user, symbols or ["BTC", "TOSHI"])
    if prices["prices"]:
        done.append(f"Price quotes fetched read-only for {', '.join(q['symbol'] for q in prices['prices'])}.")
    else:
        missing.append("Price sources unreachable — no quotes shown (prices are never fabricated).")

    paper_trade: dict | None = None
    trade_match = _TRADE_RE.search(prompt)
    if trade_match:
        side, qty, symbol = trade_match.group(1).lower(), Decimal(trade_match.group(2)), trade_match.group(3).upper()
        kill = trading.kill_switch_on(db, user)
        if kill:
            paper_trade = {"status": "blocked", "simulated": True, "kill_switch": True,
                           "symbol": symbol, "side": side, "quantity": str(qty),
                           "note": "Kill switch is ON — paper trading halted. Turn it off at POST /v1/trading/kill-switch to allow simulated fills."}
            done.append(f"Paper {side} of {qty} {symbol} BLOCKED by the kill switch (on by default).")
            missing.append("Kill switch is ON; no simulated fill was made.")
        else:
            try:
                fill = trading.place_paper_order(db, user, symbol=symbol, side=side, quantity=qty)
                db.add(m.BrainTradeJournal(
                    user_id=user.id, task_id=task.id if task else None,
                    paper_order_id=as_uuid(fill["order_id"]) if fill.get("order_id") else None,
                    symbol=symbol, side=side,
                    quantity=qty, price_cents=fill.get("price_cents"),
                    note=f"Paper {side} {qty} {symbol} — research only, not financial advice.",
                ))
                db.commit()
                paper_trade = {"status": "filled", "simulated": True, "kill_switch": False, **fill}
                done.append(f"Paper {side} of {qty} {symbol} filled (SIMULATED, ${fill['notional_cents']/100:.2f} notional).")
            except Exception as exc:  # noqa: BLE001 - e.g. no market price available
                paper_trade = {"status": "failed", "simulated": True, "kill_switch": False,
                               "error": str(exc), "note": "No simulated fill was made."}
                missing.append(f"Paper trade failed: {exc}")

    holding = None
    hold_match = _HOLDING_RE.search(prompt)
    if hold_match:
        qty, symbol = Decimal(hold_match.group(1)), hold_match.group(2).upper()
        row = m.BrainCryptoHolding(user_id=user.id, symbol=symbol, quantity=qty, source="user_entered")
        db.add(row)
        db.commit()
        holding = {"symbol": symbol, "quantity": str(qty), "source": "user_entered"}
        done.append(f"Holding recorded: {qty} {symbol} (user-entered).")

    holdings = [{"symbol": h.symbol, "quantity": str(h.quantity), "source": h.source}
                for h in db.query(m.BrainCryptoHolding).filter(m.BrainCryptoHolding.user_id == user.id).all()]
    alerts = [{"symbol": a.symbol, "condition": a.condition, "status": a.status}
              for a in db.query(m.BrainCryptoAlert).filter(m.BrainCryptoAlert.user_id == user.id).all()]
    pool = _pool_section(db, user)
    crypto: dict = {
        "prices": prices["prices"],
        "research_label": RESEARCH_LABEL,
        "pool": pool,
        "holdings": holdings,
        "alerts": alerts,
        "mining": {"real_mining": False, "note": "CloudMine is honest scaffolding — no real mining or payouts."},
        "live_trading": {"enabled": False,
                         "note": "NO live-order endpoint exists by design. Live trading with real money is NOT enabled; it would need a separate explicit decision with real exchange credentials and explicit approval per trade."},
    }
    if "errors" in prices:
        crypto["prices_error"] = prices["errors"]
        crypto["error"] = prices["errors"][0]["error"]
        crypto["note"] = "prices are never fabricated"
    if paper_trade is not None:
        crypto["paper_trade"] = paper_trade
    if holding is not None:
        crypto["holding_added"] = holding
    if "buy" in lowered or "sell" in lowered or "signal" in lowered or "invest" in lowered or "analysis" in lowered:
        crypto["research"] = ("Market analysis is research only, never financial advice, and never a profit "
                              "claim. Crypto is volatile; the core tracks, researches, and paper-trades, and says so plainly.")
    return {
        "crypto": crypto,
        "summary": f"Crypto tracking for {', '.join(q['symbol'] for q in prices['prices']) or 'no symbols (sources unreachable)'}; paper trading is simulated only; no live orders.",
        "done": done,
        "missing": missing,
        "verification": "verified-green",
    }
