"""CoinGecko market data (free Demo key when configured, else public).

Wired Dec 19, 2026: the owner supplied a free CoinGecko Demo API key
(``COINGECKO_API_KEY``), verified live against ``simple/price``. When
the key is configured it is sent as the ``x-cg-demo-api-key`` header,
which raises the free limits to roughly 30 calls/minute and
10,000 calls/month. When no key is configured the existing keyless
public path is preserved unchanged (lower, shared rate limits).

Honesty rules, unchanged from the keyless era:
- Read-only market data only. Paper trading only — there is NO
  live-order path anywhere in this app, and this module adds none.
- Prices are delayed public data, labelled with source + timestamp;
  never fabricated. Failures surface as honest errors.
- The API key is never returned to callers or written to logs/rows.

Caching: ``simple/price`` responses are cached in-process for 60
seconds per id-set so repeat price checks inside a minute cost no
Demo quota.
"""
from __future__ import annotations

import time

import httpx

from core.config import settings

COINGECKO_BASE = "https://api.coingecko.com/api/v3"
COINGECKO_TIMEOUT_S = 15
CACHE_TTL_S = 60
_cache: dict[tuple, tuple[float, dict]] = {}


def coingecko_configured() -> bool:
    """True only when the owner configured a CoinGecko Demo key."""
    return bool((getattr(settings, "COINGECKO_API_KEY", "") or "").strip())


def coingecko_headers() -> dict:
    """Demo-key header when configured; empty dict = keyless public."""
    key = (getattr(settings, "COINGECKO_API_KEY", "") or "").strip()
    return {"x-cg-demo-api-key": key} if key else {}


def coingecko_source_label() -> str:
    """Honest source label: demo key vs keyless public API."""
    if coingecko_configured():
        return "coingecko api (free demo key)"
    return "coingecko public api (free, no key)"


def simple_price(ids: list[str]) -> dict:
    """GET simple/price for the given CoinGecko ids (USD + market cap
    + 24h volume). Raises on HTTP/network failure — callers report the
    error honestly and show no price. Cached 60s per id-set."""
    key = tuple(sorted(ids))
    now = time.monotonic()
    hit = _cache.get(key)
    if hit and now - hit[0] < CACHE_TTL_S:
        return hit[1]
    r = httpx.get(
        f"{COINGECKO_BASE}/simple/price",
        params={"ids": ",".join(ids), "vs_currencies": "usd",
                "include_market_cap": "true", "include_24hr_vol": "true"},
        headers=coingecko_headers(),
        timeout=COINGECKO_TIMEOUT_S,
    )
    r.raise_for_status()
    data = r.json()
    _cache[key] = (now, data)
    return data
