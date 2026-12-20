"""Alpha Vantage stock market data (free key, read-only).

Wired Dec 19, 2026: the owner supplied a free Alpha Vantage API key
(``ALPHA_VANTAGE_API_KEY``), verified live against ``GLOBAL_QUOTE``.
Adds stock/ETF quotes alongside the existing CoinGecko crypto path
(core/coingecko.py, core/trading.py).

Honesty rules:
- Read-only market data only. Paper trading only — there is NO
  live-order path anywhere in this app, and this module adds none.
- Free-tier quotes are delayed / end-of-day style data, labelled
  ``source=alphavantage`` + ``data_type=delayed`` with the latest
  trading day Alpha Vantage reports; never presented as real-time
  and never fabricated. Failures surface as honest errors.
- The API key is never returned to callers or written to logs/rows.
  Alpha Vantage takes the key as a query parameter, so error
  messages here never include the request URL.

Free tier is tight (~25 requests/day), so caching is aggressive:
quotes are cached in-process for 1 hour per symbol and symbol
searches for 24 hours per query. Alpha Vantage signals rate limits
with a 200 response carrying a ``Note``/``Information`` field —
that is detected and raised as an honest rate-limit error, and the
empty/failed result is NOT cached as a quote.
"""
from __future__ import annotations

import re
import time

import httpx

from core.config import settings

ALPHAVANTAGE_BASE = "https://www.alphavantage.co/query"
ALPHAVANTAGE_TIMEOUT_S = 20
QUOTE_CACHE_TTL_S = 3600  # 1 hour — free tier is ~25 requests/day
SEARCH_CACHE_TTL_S = 24 * 3600
_quote_cache: dict[str, tuple[float, dict]] = {}
_search_cache: dict[str, tuple[float, list]] = {}

_SYMBOL_RE = re.compile(r"^[A-Za-z0-9.\-]{1,12}$")


class AlphaVantageError(RuntimeError):
    """Honest Alpha Vantage failure (rate limit, bad symbol, HTTP)."""


def alphavantage_configured() -> bool:
    return bool((getattr(settings, "ALPHA_VANTAGE_API_KEY", "") or "").strip())


def _api_key() -> str:
    return (getattr(settings, "ALPHA_VANTAGE_API_KEY", "") or "").strip()


def _get(params: dict) -> dict:
    """GET the Alpha Vantage query endpoint. Raises AlphaVantageError
    with a key-free message on any failure, including the 200-with-
    Note/Information rate-limit shape."""
    key = _api_key()
    if not key:
        raise AlphaVantageError("Alpha Vantage is not configured (no API key)")
    try:
        r = httpx.get(ALPHAVANTAGE_BASE,
                      params={**params, "apikey": key},
                      timeout=ALPHAVANTAGE_TIMEOUT_S)
    except Exception as exc:  # noqa: BLE001
        raise AlphaVantageError(f"Alpha Vantage request failed: {type(exc).__name__}") from exc
    if r.status_code != 200:
        raise AlphaVantageError(f"Alpha Vantage responded HTTP {r.status_code}")
    try:
        data = r.json()
    except Exception as exc:  # noqa: BLE001
        raise AlphaVantageError("Alpha Vantage returned non-JSON data") from exc
    if not isinstance(data, dict):
        raise AlphaVantageError("Alpha Vantage returned unexpected data")
    # Rate limit / premium-only notices arrive as 200 + Note/Information.
    for field in ("Note", "Information"):
        if data.get(field):
            raise AlphaVantageError(
                "Alpha Vantage free-tier rate limit reached "
                "(~25 requests/day) — try again later; no quote is shown "
                "rather than a fabricated one")
    if data.get("Error Message"):
        raise AlphaVantageError("Alpha Vantage rejected the request (invalid symbol or parameters)")
    return data


def _f(value) -> float | None:
    try:
        return float(value) if value not in (None, "") else None
    except (TypeError, ValueError):
        return None


def global_quote(symbol: str) -> dict:
    """GLOBAL_QUOTE for one stock/ETF symbol, cached 1 hour.

    Returns a labelled quote dict; raises AlphaVantageError honestly
    on rate limit / unknown symbol / failure — never a fake price."""
    sym = (symbol or "").strip().upper()
    if not _SYMBOL_RE.match(sym):
        raise AlphaVantageError(f"invalid stock symbol: {symbol!r}")
    now = time.monotonic()
    hit = _quote_cache.get(sym)
    if hit and now - hit[0] < QUOTE_CACHE_TTL_S:
        return hit[1]
    data = _get({"function": "GLOBAL_QUOTE", "symbol": sym})
    q = data.get("Global Quote") or {}
    price = _f(q.get("05. price"))
    if not q or price is None:
        raise AlphaVantageError(f"Alpha Vantage returned no quote for {sym}")
    quote = {
        "symbol": q.get("01. symbol") or sym,
        "price_usd": price,
        "open_usd": _f(q.get("02. open")),
        "high_usd": _f(q.get("03. high")),
        "low_usd": _f(q.get("04. low")),
        "volume": int(_f(q.get("06. volume")) or 0) or None,
        "latest_trading_day": q.get("07. latest trading day"),
        "previous_close_usd": _f(q.get("08. previous close")),
        "change_usd": _f(q.get("09. change")),
        "change_percent": q.get("10. change percent"),
        "source": "alphavantage",
        "data_type": "delayed",
    }
    _quote_cache[sym] = (now, quote)
    return quote


# Built-in common-symbol fallback (Dec 19 2026): when the Alpha Vantage
# free tier (~25 req/day) is rate-limited, symbol search still answers for
# well-known tickers instead of erroring. Clearly labeled source.
_FALLBACK_SYMBOLS = [
    ("AAPL","Apple Inc"),("MSFT","Microsoft"),("NVDA","NVIDIA"),("AMZN","Amazon"),
    ("GOOGL","Alphabet (Google)"),("META","Meta Platforms"),("TSLA","Tesla"),
    ("AMD","Advanced Micro Devices"),("NFLX","Netflix"),("IBM","IBM"),
    ("SPY","SPDR S&P 500 ETF"),("QQQ","Invesco QQQ Trust"),("DIS","Walt Disney"),
    ("JPM","JPMorgan Chase"),("V","Visa"),("WMT","Walmart"),("COIN","Coinbase"),
    ("PLTR","Palantir"),("INTC","Intel"),("BA","Boeing"),
]

def _fallback_search(kw: str) -> list[dict]:
    return [{"symbol": sym, "name": name, "type": "Equity", "region": "United States",
             "currency": "USD", "source": "builtin_fallback_rate_limited"}
            for sym, name in _FALLBACK_SYMBOLS
            if kw in sym.lower() or kw in name.lower()]

def symbol_search(keywords: str) -> list[dict]:
    """SYMBOL_SEARCH for stock/ETF symbols, cached 24 hours."""
    kw = (keywords or "").strip().lower()
    if not kw:
        raise AlphaVantageError("search keywords are required")
    now = time.monotonic()
    hit = _search_cache.get(kw)
    if hit and now - hit[0] < SEARCH_CACHE_TTL_S:
        return hit[1]
    try:
        data = _get({"function": "SYMBOL_SEARCH", "keywords": kw})
    except AlphaVantageError:
        fb = _fallback_search(kw)
        if fb:
            return fb
        raise
    results = []
    for row in data.get("bestMatches") or []:
        results.append({
            "symbol": row.get("1. symbol"),
            "name": row.get("2. name"),
            "type": row.get("3. type"),
            "region": row.get("4. region"),
            "currency": row.get("8. currency"),
            "source": "alphavantage",
        })
    _search_cache[kw] = (now, results)
    return results
