"""Weather lookup (OpenWeather, Dec 19, 2026).

Real current weather + 5-day forecast for Gody and the planners,
by city name or latitude/longitude. Results are labelled
``source=openweather`` and cached server-side for 30 minutes
(free tier: 60 calls/minute, 1M/month). New OpenWeather keys can
take minutes to ~2 hours to activate — until then the route
reports that honestly (502) instead of faking weather.
Signed-in users; no tier gate (cached, cheap).
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status

import db_models as m

from core import openweather
from core.security import get_current_user

router = APIRouter(prefix="/v1", tags=["weather"])


def _lookup(kind: str, city, lat, lon, units, limit=None):
    if not openweather.openweather_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Weather is not configured yet (no OpenWeather API "
                "key) — no weather was fetched."
            ),
        )
    try:
        if kind == "current":
            result = openweather.current_weather(
                city=city, lat=lat, lon=lon, units=units
            )
        else:
            result = openweather.forecast(
                city=city, lat=lat, lon=lon, units=units, limit=limit
            )
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)
        ) from exc
    result["provider_note"] = openweather.PROVIDER_NOTE
    return result


@router.get("/weather/current")
def weather_current(
    city: str | None = Query(default=None, max_length=120),
    lat: float | None = Query(default=None, ge=-90, le=90),
    lon: float | None = Query(default=None, ge=-180, le=180),
    units: str = Query(default="imperial"),
    user: m.User = Depends(get_current_user),
):
    """Current OpenWeather conditions for a city or lat/lon."""
    return _lookup("current", city, lat, lon, units)


@router.get("/weather/forecast")
def weather_forecast(
    city: str | None = Query(default=None, max_length=120),
    lat: float | None = Query(default=None, ge=-90, le=90),
    lon: float | None = Query(default=None, ge=-180, le=180),
    units: str = Query(default="imperial"),
    limit: int = Query(default=16, ge=1, le=40),
    user: m.User = Depends(get_current_user),
):
    """OpenWeather 5-day/3-hour forecast (first ``limit`` entries)."""
    return _lookup("forecast", city, lat, lon, units, limit=limit)
