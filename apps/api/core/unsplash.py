"""Unsplash stock photos (free tier) — real photography for backgrounds.

Wired Dec 19, 2026 at owner direction (Unsplash chosen over Pexels):
- Search: ``GET https://api.unsplash.com/search/photos`` with
  ``Authorization: Client-ID <UNSPLASH_ACCESS_KEY>``.
- Attribution is preserved on every result (photographer name,
  photographer profile link, photo page link) and stored on the
  wallpaper row's license text when a photo is used.
- Download tracking: per Unsplash API guidelines, when a photo is
  actually used (set as a background / saved as a wallpaper) the app
  triggers the photo's ``links.download_location`` endpoint.

Free/demo tier honesty: a new Unsplash app starts in Demo mode at
50 requests/hour. Search results are cached in-process for an hour
to stretch that budget; rate-limit (403/429) and other failures
surface honestly — no photo is faked and no row is created.
Activates ONLY when ``UNSPLASH_ACCESS_KEY`` is configured.
"""
from __future__ import annotations

import json
import time
import urllib.error
import urllib.parse
import urllib.request

from core.config import settings

UNSPLASH_API_BASE = "https://api.unsplash.com"
UNSPLASH_TIMEOUT_S = 20
# Demo mode is 50 req/hour — cache searches so repeat queries are free.
CACHE_TTL_S = 3600
_cache: dict[tuple, tuple[float, list[dict]]] = {}

LICENSE = (
    "Unsplash stock photo (free to use under the Unsplash License; "
    "attribution preserved — see photographer credit)."
)
PROVIDER_NOTE = (
    "Real stock photo from Unsplash (free tier, Demo mode 50 requests/hour). "
    "Photographer attribution is shown with the photo."
)


def unsplash_configured() -> bool:
    """True only when the owner configured an Unsplash Access Key."""
    return bool((getattr(settings, "UNSPLASH_ACCESS_KEY", "") or "").strip())


def _get_json(url: str) -> dict:
    req = urllib.request.Request(
        url,
        headers={
            "Authorization": f"Client-ID {settings.UNSPLASH_ACCESS_KEY}",
            "Accept-Version": "v1",
            "Accept": "application/json",
        },
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=UNSPLASH_TIMEOUT_S) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        if exc.code in (403, 429):
            raise RuntimeError(
                "Unsplash rate limit reached (Demo mode: 50 requests/hour); "
                "try again later — no photo was fetched."
            ) from exc
        raise RuntimeError(f"Unsplash request failed: HTTP {exc.code}") from exc
    except urllib.error.URLError as exc:
        raise RuntimeError(f"Unsplash request failed: {exc}") from exc


def _photo_out(photo: dict) -> dict:
    user = photo.get("user") or {}
    urls = photo.get("urls") or {}
    links = photo.get("links") or {}
    photographer = user.get("name") or user.get("username") or "Unknown photographer"
    return {
        "id": photo.get("id", ""),
        "source": "unsplash",
        "description": photo.get("alt_description") or photo.get("description") or "",
        "width": photo.get("width"),
        "height": photo.get("height"),
        "color": photo.get("color"),
        "thumb_url": urls.get("thumb") or urls.get("small") or "",
        "small_url": urls.get("small") or "",
        "regular_url": urls.get("regular") or "",
        "full_url": urls.get("full") or urls.get("raw") or "",
        "photo_page_url": links.get("html") or "",
        "download_location": links.get("download_location") or "",
        "photographer_name": photographer,
        "photographer_url": (user.get("links") or {}).get("html") or "",
        "attribution": f"Photo by {photographer} on Unsplash",
        "license": LICENSE,
    }


def search_photos(
    query: str, per_page: int = 12, orientation: str | None = None
) -> list[dict]:
    """Search Unsplash photos. Raises RuntimeError on failure — callers
    surface it honestly. Results labelled source=unsplash with full
    attribution; cached in-process for CACHE_TTL_S (Demo rate limit)."""
    if not unsplash_configured():
        raise RuntimeError("Unsplash is not configured (no UNSPLASH_ACCESS_KEY)")
    clean = " ".join((query or "").split()).strip()[:200]
    if not clean:
        raise RuntimeError("Unsplash search needs a non-empty query")
    per_page = max(1, min(int(per_page), 30))
    if orientation not in (None, "landscape", "portrait", "squarish"):
        raise RuntimeError("orientation must be landscape, portrait, or squarish")
    cache_key = (clean.lower(), per_page, orientation or "")
    hit = _cache.get(cache_key)
    if hit and (time.monotonic() - hit[0]) < CACHE_TTL_S:
        return [dict(p) for p in hit[1]]
    params = {
        "query": clean,
        "per_page": str(per_page),
        "content_filter": "high",
    }
    if orientation:
        params["orientation"] = orientation
    url = UNSPLASH_API_BASE + "/search/photos?" + urllib.parse.urlencode(params)
    data = _get_json(url)
    results = [_photo_out(p) for p in (data.get("results") or [])]
    _cache[cache_key] = (time.monotonic(), results)
    return [dict(p) for p in results]


def trigger_download(download_location: str) -> bool:
    """Trigger Unsplash download tracking for a photo actually used.

    Per Unsplash API guidelines this must be called when a photo is
    downloaded/used. Only api.unsplash.com URLs are accepted (SSRF
    guard). Returns True on success; failures are reported, not hidden,
    but never block the user's already-fetched photo.
    """
    if not unsplash_configured():
        return False
    parsed = urllib.parse.urlparse(download_location or "")
    if parsed.scheme != "https" or parsed.netloc != "api.unsplash.com":
        raise RuntimeError("download_location must be an api.unsplash.com URL")
    try:
        _get_json(download_location)
        return True
    except RuntimeError:
        return False
