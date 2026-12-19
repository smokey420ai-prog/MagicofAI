"""OpenWeather current weather + forecast (free tier).

Wired Dec 19, 2026 at owner direction:
- Current: ``GET https://api.openweathermap.org/data/2.5/weather``
- Forecast: ``GET https://api.openweathermap.org/data/2.5/forecast``
  (5-day / 3-hour), by city name or latitude/longitude, with the
  owner's ``OPENWEATHER_API_KEY``. The key is never returned to
  callers and never appears in error messages.
- Every result is labelled ``source=openweather`` with attribution.

Free tier honesty: 60 calls/minute, 1,000,000 calls/month. Results
are cached in-process for 30 minutes so repeat lookups are free.
New OpenWeather keys can take minutes to ~2 hours to activate; a 401
is reported honestly as pending activation / invalid key — weather
is never faked. Activates ONLY when ``OPENWEATHER_API_KEY`` is set.
"""
from __future__ import annotations

import json
import time
import urllib.error
import urllib.parse
import urllib.request

from core.config import settings

OPENWEATHER_API_BASE = "https://api.openweathermap.org/data/2.5"
OPENWEATHER_TIMEOUT_S = 15
CACHE_TTL_S = 1800  # 30 min — weather changes slowly, free tier lasts
_cache: dict[tuple, tuple[float, dict]] = {}

PROVIDER_NOTE = (
    "Real weather data from OpenWeather (free tier), cached up to "
    "30 minutes. New API keys can take minutes to ~2 hours to "
    "activate; until then lookups report that honestly."
)

_VALID_UNITS = {"imperial", "metric", "standard"}


def openweather_configured() -> bool:
    """True only when the owner configured an OpenWeather API key."""
    return bool((getattr(settings, "OPENWEATHER_API_KEY", "") or "").strip())


def _clean_units(units: str) -> str:
    units = (units or "imperial").strip().lower()
    return units if units in _VALID_UNITS else "imperial"


def _location_params(city: str | None, lat, lon) -> dict:
    if lat is not None and lon is not None:
        try:
            lat_f, lon_f = float(lat), float(lon)
        except (TypeError, ValueError):
            raise RuntimeError("Latitude/longitude must be numbers")
        if not (-90 <= lat_f <= 90 and -180 <= lon_f <= 180):
            raise RuntimeError("Latitude/longitude out of range")
        return {"lat": f"{lat_f:.6f}", "lon": f"{lon_f:.6f}"}
    clean = " ".join((city or "").split()).strip()[:120]
    if not clean:
        raise RuntimeError("Weather lookup needs a city or lat/lon")
    return {"q": clean}


def _fetch(path: str, params: dict) -> dict:
    if not openweather_configured():
        raise RuntimeError("OpenWeather is not configured (no OPENWEATHER_API_KEY)")
    query = dict(params)
    query["appid"] = settings.OPENWEATHER_API_KEY
    url = OPENWEATHER_API_BASE + path + "?" + urllib.parse.urlencode(query)
    req = urllib.request.Request(
        url, headers={"Accept": "application/json"}, method="GET"
    )
    try:
        with urllib.request.urlopen(req, timeout=OPENWEATHER_TIMEOUT_S) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        if exc.code == 401:
            raise RuntimeError(
                "OpenWeather rejected the API key (HTTP 401). New keys "
                "can take minutes to ~2 hours to activate — if it was "
                "just created, wait and retry; otherwise the key is "
                "invalid. No weather was fetched."
            ) from exc
        if exc.code == 404:
            raise RuntimeError(
                "OpenWeather could not find that place (HTTP 404) — "
                "check the city name. No weather was fetched."
            ) from exc
        if exc.code == 429:
            raise RuntimeError(
                "OpenWeather rate limit reached (free tier); try again "
                "later — no weather was fetched."
            ) from exc
        raise RuntimeError(f"OpenWeather request failed: HTTP {exc.code}") from exc
    except urllib.error.URLError as exc:
        raise RuntimeError(f"OpenWeather request failed: {exc.reason}") from exc


def _condition(weather_list) -> dict:
    first = (weather_list or [{}])[0] or {}
    return {
        "condition": first.get("main") or "",
        "description": first.get("description") or "",
        "icon": first.get("icon") or "",
    }


def _current_out(data: dict, units: str) -> dict:
    main = data.get("main") or {}
    wind = data.get("wind") or {}
    sys_block = data.get("sys") or {}
    coord = data.get("coord") or {}
    return {
        "source": "openweather",
        "attribution": "Weather data by OpenWeather",
        "city": data.get("name") or "",
        "country": sys_block.get("country") or "",
        "lat": coord.get("lat"),
        "lon": coord.get("lon"),
        "units": units,
        "temp": main.get("temp"),
        "feels_like": main.get("feels_like"),
        "temp_min": main.get("temp_min"),
        "temp_max": main.get("temp_max"),
        "humidity_pct": main.get("humidity"),
        "pressure_hpa": main.get("pressure"),
        "wind_speed": wind.get("speed"),
        "wind_deg": wind.get("deg"),
        "cloudiness_pct": (data.get("clouds") or {}).get("all"),
        "observed_at_unix": data.get("dt"),
        "timezone_offset_s": data.get("timezone"),
        **_condition(data.get("weather")),
    }


def _forecast_out(data: dict, units: str, limit: int) -> dict:
    city = data.get("city") or {}
    coord = city.get("coord") or {}
    entries = []
    for item in (data.get("list") or [])[:limit]:
        main = item.get("main") or {}
        wind = item.get("wind") or {}
        entries.append({
            "at_unix": item.get("dt"),
            "at_text": item.get("dt_txt") or "",
            "temp": main.get("temp"),
            "feels_like": main.get("feels_like"),
            "humidity_pct": main.get("humidity"),
            "wind_speed": wind.get("speed"),
            "precip_probability": item.get("pop"),
            **_condition(item.get("weather")),
        })
    return {
        "source": "openweather",
        "attribution": "Weather data by OpenWeather",
        "city": city.get("name") or "",
        "country": city.get("country") or "",
        "lat": coord.get("lat"),
        "lon": coord.get("lon"),
        "units": units,
        "timezone_offset_s": city.get("timezone"),
        "entries": entries,
    }


def _cached(kind: str, params: dict, units: str, limit: int, build) -> dict:
    cache_key = (kind, tuple(sorted(params.items())), units, limit)
    hit = _cache.get(cache_key)
    if hit and (time.monotonic() - hit[0]) < CACHE_TTL_S:
        return json.loads(json.dumps(hit[1]))
    result = build()
    _cache[cache_key] = (time.monotonic(), result)
    return json.loads(json.dumps(result))


def current_weather(city=None, lat=None, lon=None, units="imperial") -> dict:
    """Current weather by city or lat/lon. Raises RuntimeError honestly."""
    units = _clean_units(units)
    params = _location_params(city, lat, lon)
    return _cached(
        "current", params, units, 0,
        lambda: _current_out(_fetch("/weather", {**params, "units": units}), units),
    )


def forecast(city=None, lat=None, lon=None, units="imperial", limit=16) -> dict:
    """5-day/3-hour forecast (first ``limit`` entries). Raises honestly."""
    units = _clean_units(units)
    limit = max(1, min(int(limit), 40))
    params = _location_params(city, lat, lon)
    return _cached(
        "forecast", params, units, limit,
        lambda: _forecast_out(
            _fetch("/forecast", {**params, "units": units}), units, limit
        ),
    )
