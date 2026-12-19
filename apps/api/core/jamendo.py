"""Jamendo stock music (free tier) — real Creative Commons tracks.

Wired Dec 19, 2026 at owner direction (Jamendo chosen over Freesound):
- Search: ``GET https://api.jamendo.com/v3.0/tracks`` with the owner's
  ``client_id`` (``JAMENDO_CLIENT_ID``). The client id is never returned
  to callers — Jamendo embeds it in pagination URLs, which are dropped.
- Attribution is preserved on every result: track name, artist, album,
  Jamendo share URL, and the exact Creative Commons license URL.
- License honesty: most Jamendo tracks are CC BY-NC (non-commercial).
  Every result is labelled with its license family and whether
  commercial use is allowed; commercial-friendly tracks (no NC term)
  sort first, and ``commercial_only=True`` filters NC tracks out.
  NC tracks must not be used in paid/commercial work — the label says
  so on every result.

Free tier honesty: Jamendo's free API is rate-limited; search results
are cached in-process for an hour. Failures surface honestly — no
track is faked. Activates ONLY when ``JAMENDO_CLIENT_ID`` is set.
"""
from __future__ import annotations

import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request

from core.config import settings

JAMENDO_API_BASE = "https://api.jamendo.com/v3.0"
JAMENDO_TIMEOUT_S = 20
# Free API is rate-limited — cache searches so repeat queries are free.
CACHE_TTL_S = 3600
_cache: dict[tuple, tuple[float, list[dict]]] = {}

PROVIDER_NOTE = (
    "Real Creative Commons music from Jamendo (free tier). Artist "
    "attribution and the exact CC license are included with every "
    "track; NC licenses are non-commercial only."
)

_LICENSE_RE = re.compile(
    r"creativecommons\.org/licenses/([a-z\-]+)/([0-9.]+)", re.IGNORECASE
)


def jamendo_configured() -> bool:
    """True only when the owner configured a Jamendo Client ID."""
    return bool((getattr(settings, "JAMENDO_CLIENT_ID", "") or "").strip())


def _license_info(license_ccurl: str) -> dict:
    """Parse a CC license URL into an honest, human label."""
    match = _LICENSE_RE.search(license_ccurl or "")
    if not match:
        return {
            "license": "Creative Commons (see license URL)",
            "license_code": "",
            "commercial_use_allowed": False,
            "license_note": (
                "License could not be parsed — check the license URL "
                "before any use; treated as non-commercial."
            ),
        }
    code = match.group(1).lower()
    version = match.group(2)
    terms = code.split("-")
    commercial = "nc" not in terms
    label = "CC " + "-".join(t.upper() for t in terms) + f" {version}"
    if commercial:
        note = (
            f"{label}: commercial use allowed with artist attribution"
            + ("; derivatives must share alike." if "sa" in terms else ".")
            + (" No derivatives allowed." if "nd" in terms else "")
        )
    else:
        note = (
            f"{label}: NON-COMMERCIAL only — do not use in paid or "
            "commercial work. Attribution required."
            + (" Derivatives must share alike." if "sa" in terms else "")
            + (" No derivatives allowed." if "nd" in terms else "")
        )
    return {
        "license": label,
        "license_code": code,
        "commercial_use_allowed": commercial,
        "license_note": note,
    }


def _track_out(track: dict) -> dict:
    artist = track.get("artist_name") or "Unknown artist"
    name = track.get("name") or "Untitled track"
    license_ccurl = track.get("license_ccurl") or ""
    return {
        "id": str(track.get("id", "")),
        "source": "jamendo",
        "name": name,
        "artist_name": artist,
        "album_name": track.get("album_name") or "",
        "duration_s": track.get("duration"),
        "audio_url": track.get("audio") or "",
        "download_url": track.get("audiodownload") or "",
        "download_allowed": bool(track.get("audiodownload_allowed")),
        "image_url": track.get("image") or "",
        "share_url": track.get("shareurl") or "",
        "license_ccurl": license_ccurl,
        "attribution": f'"{name}" by {artist} (via Jamendo)',
        **_license_info(license_ccurl),
    }


def search_tracks(
    query: str, limit: int = 12, commercial_only: bool = False
) -> list[dict]:
    """Search Jamendo tracks. Raises RuntimeError on failure — callers
    surface it honestly. Results labelled source=jamendo with full
    attribution + license; commercial-friendly tracks sort first;
    cached in-process for CACHE_TTL_S (free-tier rate limits)."""
    if not jamendo_configured():
        raise RuntimeError("Jamendo is not configured (no JAMENDO_CLIENT_ID)")
    clean = " ".join((query or "").split()).strip()[:200]
    if not clean:
        raise RuntimeError("Jamendo search needs a non-empty query")
    limit = max(1, min(int(limit), 50))
    cache_key = (clean.lower(), limit, bool(commercial_only))
    hit = _cache.get(cache_key)
    if hit and (time.monotonic() - hit[0]) < CACHE_TTL_S:
        return [dict(t) for t in hit[1]]
    params = {
        "client_id": settings.JAMENDO_CLIENT_ID,
        "format": "json",
        "limit": str(limit),
        "search": clean,
        "audioformat": "mp32",
        "include": "licenses",
        "order": "popularity_total",
    }
    url = JAMENDO_API_BASE + "/tracks/?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(
        url, headers={"Accept": "application/json"}, method="GET"
    )
    try:
        with urllib.request.urlopen(req, timeout=JAMENDO_TIMEOUT_S) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        if exc.code in (403, 429):
            raise RuntimeError(
                "Jamendo rate limit reached (free tier); try again "
                "later — no track was fetched."
            ) from exc
        raise RuntimeError(f"Jamendo request failed: HTTP {exc.code}") from exc
    except urllib.error.URLError as exc:
        raise RuntimeError(f"Jamendo request failed: {exc}") from exc
    headers = data.get("headers") or {}
    if headers.get("status") != "success":
        # Never echo Jamendo pagination URLs — they embed the client id.
        raise RuntimeError(
            "Jamendo request failed: "
            + str(headers.get("error_message") or "unknown error")[:200]
        )
    tracks = [_track_out(t) for t in (data.get("results") or [])]
    if commercial_only:
        tracks = [t for t in tracks if t["commercial_use_allowed"]]
    # Prefer licenses that allow commercial use; stable within groups.
    tracks.sort(key=lambda t: not t["commercial_use_allowed"])
    _cache[cache_key] = (time.monotonic(), tracks)
    return [dict(t) for t in tracks]
