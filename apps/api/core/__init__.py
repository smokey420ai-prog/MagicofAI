"""Magic of AI API — ``core`` package.

Import-time environment fix (Dec 8, 2026, verified by the Brain Core
verification pass): httpx 0.28.1 cannot parse this sandbox's ``no_proxy``
list. The list contains bracketed IPv6 entries (``[::1]``,
``[fd8b:4f84:7d32:99::1]``); httpx's ``get_environment_proxies()`` turns
each one into a proxy mount ``all://*[::1]``, whose URL parse fails with
``InvalidURL: Invalid port: ':1]'`` — so EVERY default ``httpx`` client
fails to construct, before any request is made. That silently broke all
outbound free-tier calls (Pollinations, CoinGecko, DexScreener, Tavily,
Groq, Gemini, OpenRouter) even though the egress proxy itself works
(curl reaches them fine) and direct connections do not (this sandbox
requires the proxy; direct HTTPS fails with ``SSL: WRONG_VERSION_NUMBER``).

Fix: un-bracket bracketed IPv6 entries in ``no_proxy``/``NO_PROXY`` and
drop duplicates. httpx itself re-brackets bare IPv6 (``::1`` ->
``all://[::1]``) when it builds the mounts, so bare form is the correct
one to leave in the environment. This runs on the first ``import core.*``
— before any request handler constructs an httpx client — so every
default-trust_env call site in the app benefits with no per-site change.
It only touches the two ``no_proxy`` variables, only when they contain
bracketed entries; in environments without those entries it is a no-op.
"""

from __future__ import annotations

import os


def _normalize_no_proxy() -> None:
    """Un-bracket bracketed IPv6 entries in no_proxy/NO_PROXY.

    httpx 0.28.1 (``_utils.get_environment_proxies``) treats a bracketed
    entry such as ``[::1]`` as a plain hostname and mounts it as
    ``all://*[::1]``; ``URLPattern`` then dies parsing ``:1]`` as a port.
    Bare IPv6 (``::1``) is detected by httpx's ``is_ipv6_hostname`` and
    mounted correctly as ``all://[::1]``. Duplicates are dropped so the
    list stays clean.
    """
    for key in ("no_proxy", "NO_PROXY"):
        raw = os.environ.get(key)
        if not raw:
            continue
        seen: set[str] = set()
        parts: list[str] = []
        for entry in raw.split(","):
            entry = entry.strip()
            if not entry:
                continue
            if entry.startswith("[") and entry.endswith("]"):
                entry = entry[1:-1]
            if entry in seen:
                continue
            seen.add(entry)
            parts.append(entry)
        cleaned = ",".join(parts)
        if cleaned != raw:
            os.environ[key] = cleaned


_normalize_no_proxy()
