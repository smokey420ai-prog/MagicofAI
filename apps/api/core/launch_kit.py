"""Creator Launch Kit (Cycle 5 new feature/skill, Dec 20, 2026).

One call turns a creation idea into a launch pack using only free
tools: share QR code (goQR.me), color palette (The Color API),
upcoming public holidays for promo timing (Nager.Date), keyword +
sentiment read (local NLP, own code), and commercial-license media
suggestions (Openverse). Every section fails honestly on its own —
a dead upstream yields an ``error`` note for that section, never a
faked result. Saved as an AiCreation (kind ``launch_kit``) so it
shows in the Universe/library like other creations. No credits:
free tools only. Tier: ``creator_launch_kit`` (Starter and up;
Universe = all features; Multiverse = all features + most credits/lowest costs/highest caps; 5 credits on success, owner free).
"""
from __future__ import annotations

import datetime as dt
import json

import db_models as m
from sqlalchemy.orm import Session

from . import free_tools


def _section(tool: str, params: dict) -> dict:
    try:
        out = free_tools.invoke(tool, params)
        return out.get("result") or {"stub": True,
                                     "detail": out.get("detail")}
    except Exception as exc:  # noqa: BLE001 - honest per-section error
        return {"error": f"{tool} unavailable: {exc}"[:300]}


def build_launch_kit(db: Session, user: m.User, *, title: str,
                     description: str = "", share_url: str = "",
                     seed_hex: str = "7C3AED", country: str = "US",
                     save: bool = True) -> dict:
    title = (title or "").strip()[:200]
    if not title:
        raise ValueError("title required")
    description = (description or title)[:2000]
    share_url = (share_url or "").strip()[:900]
    if share_url and not share_url.startswith(("https://", "http://")):
        raise ValueError("share_url must be http(s)")
    year = dt.datetime.now(dt.timezone.utc).year
    kit = {
        "title": title,
        "qr": _section("qr_code", {"data": share_url or title}),
        "palette": _section("color_palette", {"hex": seed_hex}),
        "promo_holidays": _section(
            "nager_holidays", {"year": year, "country": country}),
        "text_read": _section("local_text_nlp", {"text": description}),
        "media_suggestions": _section(
            "openverse_media", {"query": title, "kind": "images"}),
        "note": ("Free-tool launch pack. Media keeps per-item CC "
                 "licenses — keep attribution. Holidays are promo "
                 "timing ideas, nothing is posted automatically."),
    }
    # Trim holidays to the next few from today for promo planning.
    holidays = kit["promo_holidays"].get("holidays")
    if isinstance(holidays, list):
        today = dt.date.today().isoformat()
        upcoming = [h for h in holidays if (h.get("date") or "") >= today]
        kit["promo_holidays"] = {**kit["promo_holidays"],
                                 "holidays": upcoming[:6]}
    if save:
        row = m.AiCreation(
            user_id=user.id, kind="launch_kit", title=title,
            prompt=description, provider="free_tools",
            content_type="application/json",
            text_content=json.dumps(kit)[:20000],
            meta={"share_url": share_url or None, "country": country,
                  "seed_hex": seed_hex, "cycle": 5})
        db.add(row)
        db.commit()
        db.refresh(row)
        kit["creation_id"] = str(row.id)
        kit["saved_to_universe"] = True
    else:
        kit["saved_to_universe"] = False
    return kit
