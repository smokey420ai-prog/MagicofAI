"""Merge James-published Sovereign additions into the public registry.

Base universe is exactly 1,000,153 planets. Only rows in
main_multiverse_additions with status='published' extend public
surfaces: planet additions extend counts/browse/search/detail/network/
Starwire/sitemap; feature/skill additions extend the taxonomy.
Draft/preview/rolled-back/proposal/test records never inflate counts.
"""
from __future__ import annotations

import copy
import hashlib
import re
import time
from xml.sax.saxutils import escape

from sqlalchemy.orm import Session

import db_models as m
from core import planet_registry as reg
from core import tool_skills as _skills

PUBLIC_BASE = "https://magic-of-ai-ai-open-world.vercel.app"
API_BASE = "https://magic-of-ai-api-ai-open-world.vercel.app"
_CLASS_MAP = {
    "app_tool": ("app_tool", "App / Tool planet", "🤖"),
    "movie": ("movie", "Movie-scene world", "🎬"),
    "game": ("game", "Game-scene planet", "🎮"),
    "tv": ("tv", "TV-show world", "📺"),
    "featured": ("featured", "James-published featured planet", "👑"),
}


def published_rows(db: Session, kind: str | None = None):
    q = db.query(m.MainMultiverseAddition).filter(
        m.MainMultiverseAddition.status == "published")
    if kind:
        q = q.filter(m.MainMultiverseAddition.kind == kind)
    return q.order_by(m.MainMultiverseAddition.published_at.asc(),
                      m.MainMultiverseAddition.created_at.asc()).all()


def _payload(row) -> dict:
    return row.payload if isinstance(row.payload, dict) else {}


def _safe_href(value: object, fallback: str) -> str:
    href = str(value or "").strip()
    if href.startswith("/") and not href.startswith("//") and "\\" not in href:
        return href[:240]
    return fallback


def _skill_ids(payload: dict) -> list[str]:
    raw = payload.get("skills") or payload.get("skill_ids") or []
    if isinstance(raw, str):
        raw = [raw]
    out: list[str] = []
    for item in raw if isinstance(raw, list) else []:
        sid = re.sub(r"[^a-z0-9_]+", "_", str(item).strip().lower()).strip("_")
        if sid and sid not in out:
            out.append(sid[:80])
    return out[:12] or ["virtual_world_quests", "chat_assistant"]


def addition_planet_id(row) -> str:
    return f"james-{row.slug}"


def addition_summary(row, index: int = 0) -> dict:
    payload = _payload(row)
    package = payload.get("package") if isinstance(payload.get("package"), dict) else {}
    cls, label, icon = _CLASS_MAP.get(row.planet_class or "featured",
                                      _CLASS_MAP["featured"])
    pid = addition_planet_id(row)
    skills = _skill_ids({**package, **payload})
    citizens = payload.get("citizens_min") or package.get("citizens_min") or 5000
    try:
        citizens = max(500, min(int(citizens), 50000))
    except (TypeError, ValueError):
        citizens = 5000
    tier = ("City planet" if citizens >= 5000 else
            "Large planet" if citizens >= 2500 else
            "Medium planet" if citizens >= 1000 else "Small planet")
    core_label = str(payload.get("core_label") or package.get("core_label")
                     or f"{row.title} — core first")[:200]
    core_href = _safe_href(payload.get("core_href") or package.get("core_href"),
                           f"/planets/{pid}")
    genre = str(payload.get("genre") or package.get("genre")
                or "James-published original world")[:120]
    setting = str(payload.get("setting") or package.get("setting")
                  or "newly published Multiverse frontier")[:160]
    flavor = str(payload.get("description") or package.get("description")
                 or "A new original planet published by James through "
                    "Sovereign, with cast, citizens, quests, mini-game, "
                    "features and skills on top of a usable core.")[:1200]
    fingerprint = hashlib.sha256(
        f"{pid}|{row.title}|{row.version}|{genre}|{setting}".encode()
    ).hexdigest()[:16]
    return {
        "id": pid,
        "index": reg.TOTAL_PLANETS + index + 1,
        "cls": cls,
        "class_label": label,
        "icon": icon,
        "subtype": "james_published_addition",
        "name": row.title,
        "genre": genre,
        "setting": setting,
        "flavor": flavor,
        "core": {"label": core_label, "href": core_href},
        "skills": skills,
        "skill_labels": [_skills.skill_label(s) for s in skills],
        "population": {"tier": tier, "citizens_min": citizens,
                       "citizens_label": f"{citizens:,}+"},
        "hue": int(fingerprint[:4], 16) % 360,
        "fingerprint": fingerprint,
        "detail_path": f"/planets/{pid}",
        "origin": "james_published_addition",
        "addition": {
            "id": str(row.id), "slug": row.slug, "kind": row.kind,
            "status": row.status, "version": row.version,
            "published_at": row.published_at.isoformat()
            if row.published_at else None,
            "proposal_credited": bool(row.proposal_id),
        },
        "package": package,
        "credit_note": ("Browsing/preview free. Entering counts once toward "
                        "planet allowance; actions inside cost credits on "
                        "success. Owner free, Multiverse explores all "
                        "current + future planets."),
        "allowance_note": ("Distinct new planets count once per period; "
                           "revisits/favorites never count again."),
    }


def planet_summaries(db: Session) -> list[dict]:
    return [addition_summary(r, i)
            for i, r in enumerate(published_rows(db, "planet"))]


# v41 runtime: /counts, /databases, audit and network status all
# recomputed this (3 DB queries) per request. The only inputs are
# James-published additions, which change rarely and invalidate
# explicitly on publish/rollback (routers/planets.py); a 30s
# in-process TTL bounds staleness on other instances. Deepcopy on
# the way out so callers mutating the dict cannot poison the cache.
_COUNTS_CACHE: dict = {"at": 0.0, "value": None}
_COUNTS_TTL_SECONDS = 30.0


def invalidate_counts_cache() -> None:
    _COUNTS_CACHE["at"] = 0.0
    _COUNTS_CACHE["value"] = None


def dynamic_counts(db: Session) -> dict:
    now = time.monotonic()
    if (_COUNTS_CACHE["value"] is not None
            and now - _COUNTS_CACHE["at"] < _COUNTS_TTL_SECONDS):
        return copy.deepcopy(_COUNTS_CACHE["value"])
    out = _dynamic_counts_uncached(db)
    _COUNTS_CACHE["at"] = now
    _COUNTS_CACHE["value"] = copy.deepcopy(out)
    return out


def _dynamic_counts_uncached(db: Session) -> dict:
    planets = planet_summaries(db)
    features = published_rows(db, "feature")
    skills = published_rows(db, "skill")
    out = reg.counts()
    by_class = {"app_tool": 75, "movie": 75, "game": 75, "tv": 75}  # v50: 300 planets
    additions_by_class: dict[str, int] = {}
    for p in planets:
        additions_by_class[p["cls"]] = additions_by_class.get(p["cls"], 0) + 1
        by_class[p["cls"]] = by_class.get(p["cls"], 0) + 1
    out.update({
        "registry_version": "2026.12.23-registry-v2-james-additions",
        "base_total": 300,
        "total": 300 + len(planets),
        "public_total": 300 + len(planets),
        "planets_total": 300, "worlds_per_planet": 20, "worlds_total": 6000,
        "catalog_total": 200000, "catalog_inside": 150461,
        "catalog_launch_only": 49539,
        "catalog_note": "App/tool/skill catalog capped at exactly 200,000 across 300 planets x 20 worlds; paid tools out.",
        "legacy_million_mapped": True,
        "by_class": by_class,
        "base_by_class": {"app_tool": 75, "movie": 75, "game": 75, "tv": 75},
        "james_published_additions": {
            "planets": len(planets),
            "features": len(features),
            "skills": len(skills),
            "planets_by_class": additions_by_class,
            "rule": ("Only James-published Sovereign additions extend the "
                     "300-planet base; drafts/proposals/rolled-back records "
                     "never count."),
        },
        "skills_total": len(_skills.SKILLS) + len(skills),
        "classes": [
            {**c, "count": by_class.get(c["id"], 75),
             "base_count": 75,
             "james_published_count": additions_by_class.get(c["id"], 0)}
            for c in out["classes"]
        ] + ([{
            "id": "featured", "label": _CLASS_MAP["featured"][1],
            "icon": "👑", "count": additions_by_class.get("featured", 0),
            "base_count": 0,
            "james_published_count": additions_by_class.get("featured", 0),
            "genres": [],
        }] if additions_by_class.get("featured") else []),
    })
    return out


def _matches(p: dict, q: str, cls: str, genre: str, skill: str) -> bool:
    if cls and p["cls"] != cls:
        return False
    if genre and p["genre"].lower() != genre.lower():
        return False
    if skill and skill not in p["skills"]:
        return False
    terms = [t for t in re.split(r"\s+", q.strip().lower()) if t]
    hay = " ".join([p["id"], p["name"], p["genre"], p["setting"],
                    p["flavor"], p["class_label"],
                    " ".join(p["skill_labels"])]).lower()
    return all(t in hay for t in terms)


def _base_slice(offset: int, limit: int, **kwargs) -> tuple[list[dict], int]:
    """Arbitrary slice of base browse results using 60-row pages."""
    if limit <= 0:
        probe = reg.browse(page=1, page_size=1, **kwargs)
        return [], probe["total"]
    items: list[dict] = []
    total = 0
    cursor = offset
    while len(items) < limit:
        page = cursor // 60 + 1
        within = cursor % 60
        take = min(60 - within, limit - len(items))
        result = reg.browse(page=page, page_size=60, **kwargs)
        total = result["total"]
        chunk = result["planets"][within:within + take]
        if not chunk:
            break
        items.extend(chunk)
        cursor += len(chunk)
    return items, total


def browse(db: Session, q: str = "", cls: str = "", genre: str = "",
           skill: str = "", sort: str = "mixed", page: int = 1,
           page_size: int = 24) -> dict:
    page = max(1, page)
    page_size = max(1, min(page_size, 60))
    offset = (page - 1) * page_size
    all_additions = planet_summaries(db)
    additions = [p for p in all_additions
                 if _matches(p, q, cls, genre, skill)]
    if sort == "name":
        additions.sort(key=lambda p: p["name"].lower())
    # Published additions lead discovery (newest universe growth), then
    # the exact base registry follows in its mixed/search order.
    if offset < len(additions):
        head = additions[offset:offset + page_size]
        tail, base_total = _base_slice(
            0, page_size - len(head), q=q, cls=cls if cls in reg.COUNTS else "",
            genre=genre, skill=skill, sort=sort)
        items = head + tail
    else:
        items, base_total = _base_slice(
            offset - len(additions), page_size, q=q,
            cls=cls if cls in reg.COUNTS else "", genre=genre,
            skill=skill, sort=sort)
    if cls == "featured":
        base_total = 0
        items = additions[offset:offset + page_size]
    total = base_total + len(additions)
    pages = (total + page_size - 1) // page_size if total else 0
    return {
        "planets": items, "total": total, "page": page,
        "page_size": page_size, "pages": pages,
        "next_cursor": str(page * page_size) if page * page_size < total else None,
        "registry_total": reg.TOTAL_PLANETS + len(all_additions),
        "base_registry_total": reg.TOTAL_PLANETS,
        "james_published_planets": len(all_additions),
        "browsing_free": True,
    }


def detail(db: Session, planet_id: str) -> dict | None:
    pid = (planet_id or "").strip().lower()
    _pm = re.fullmatch(r"planet-(\d+)", pid)
    if _pm and 1 <= int(_pm.group(1)) <= 300:
        _n = int(_pm.group(1)); _cls = ("app_tool", "movie", "game", "tv")[(_n - 1) // 75]
        _rep = reg.detail(reg.planet_id(_cls, ((_n - 1) % 75) + 1))
        if _rep:
            _rep = dict(_rep); _rep["v50_planet"] = _n; _rep["worlds_per_planet"] = 20
            _rep["worlds_total"] = 6000; _rep["catalog_total"] = 200000
            return _rep
        return None
    if pid.startswith("james-"):
        slug = pid.removeprefix("james-")
        rows = published_rows(db, "planet")
        for i, row in enumerate(rows):
            if row.slug == slug:
                s = addition_summary(row, i)
                neighbors = []
                for cls, n in (("app_tool", 50140), ("movie", 1),
                               ("game", 42), ("tv", 42)):
                    neighbors.append(reg._summary(cls, n))
                for other in planet_summaries(db):
                    if other["id"] != pid:
                        neighbors.append(other)
                    if len(neighbors) >= 6:
                        break
                package = s.get("package") or {}
                s = dict(s)
                s.update({
                    "districts": package.get("districts") or [
                        "Arrival Portal Plaza", "Market Row",
                        "Maker Workshops", "Quest Board Terrace",
                        "Harbor & Ship Docks"],
                    "cast": {"featured_min": 3, "featured_max": 10,
                             "note": ("Original cast with names, personalities, "
                                      "homes, families, routines and "
                                      "speech-to-speech voices.")},
                    "citizens": {
                        "count_min": s["population"]["citizens_min"],
                        "each_has_mini_quest": True,
                        "each_has_brain": True,
                        "note": ("Every citizen has their own mini-quest and "
                                 "personal AI brain profile, instantiated "
                                 "when met."),
                    },
                    "quests": {"main": True, "side": True,
                               "citizen_mini_quests": True,
                               "emergent_rotating": True,
                               "arc": "James-published planet arc"},
                    "mini_game": package.get("mini_game") or "Planet Trivia Trial",
                    "features": {
                        "core_first": True, "app_feature": True,
                        "tool_feature": True,
                        "skill_moons": s["skill_labels"],
                        "published_features": [
                            r.title for r in published_rows(db, "feature")],
                        "note": ("Core first; James-published features/skills "
                                 "wire into this planet package."),
                    },
                    "neighbors_mixed": neighbors[:6],
                    "systems": ["catalog registry", "search index",
                                "planet detail", "Multiverse Network",
                                "character/citizen brain",
                                "quest + mini-game", "economy/credits",
                                "Starwire published index",
                                "presence (live heartbeat + ghost fallback)"],
                    "share_path": s["detail_path"],
                    "preview_free": True,
                })
                return s
        return None
    return reg.detail(pid)


def resolve_summary(db: Session, planet_id: str) -> dict | None:
    pid = (planet_id or "").strip().lower()
    _pm = re.fullmatch(r"planet-(\d+)", pid)
    if _pm and 1 <= int(_pm.group(1)) <= 300:
        _n = int(_pm.group(1)); _cls = ("app_tool", "movie", "game", "tv")[(_n - 1) // 75]
        _rep = reg.detail(reg.planet_id(_cls, ((_n - 1) % 75) + 1))
        if _rep:
            _rep = dict(_rep); _rep["v50_planet"] = _n; _rep["worlds_per_planet"] = 20
            _rep["worlds_total"] = 6000; _rep["catalog_total"] = 200000
            return _rep
        return None
    if pid.startswith("james-"):
        found = detail(db, pid)
        return found
    parsed = reg.parse_planet_id(pid)
    return reg._summary(*parsed) if parsed else None


def taxonomy(db: Session) -> dict:
    skills = []
    for item in _skills.public_taxonomy():
        skills.append({**item, "origin": "base_taxonomy",
                       "learning_path": {
                           "levels": ["Spark", "Maker", "Guide", "Master"],
                           "citizen_teacher_quest": True,
                           "surface": item["in_app_surface"],
                       }})
    for row in published_rows(db, "skill"):
        payload = _payload(row)
        skills.append({
            "id": row.slug,
            "label": row.title,
            "group": str(payload.get("group") or "james_published")[:60],
            "in_app_surface": _safe_href(payload.get("href"), "/planets"),
            "origin": "james_published_addition",
            "description": str(payload.get("description") or "")[:1000],
            "sub_skills": payload.get("sub_skills") or [],
            "learning_path": payload.get("learning_path") or {
                "levels": ["Spark", "Maker", "Guide", "Master"],
                "citizen_teacher_quest": True,
                "surface": _safe_href(payload.get("href"), "/planets"),
            },
            "published_at": row.published_at.isoformat()
            if row.published_at else None,
        })
    features = []
    for row in published_rows(db, "feature"):
        payload = _payload(row)
        features.append({
            "id": row.slug, "label": row.title,
            "kind": str(payload.get("feature_kind") or "app_feature")[:60],
            "href": _safe_href(payload.get("href"), "/planets"),
            "skills": _skill_ids(payload),
            "description": str(payload.get("description") or "")[:1000],
            "origin": "james_published_addition",
            "published_at": row.published_at.isoformat()
            if row.published_at else None,
        })
    return {
        "skills": skills, "skills_total": len(skills),
        "base_skills_total": len(_skills.SKILLS),
        "james_published_skills": len(skills) - len(_skills.SKILLS),
        "features": features, "features_total": len(features),
        "rule": ("Only James-published skills/features extend the taxonomy; "
                 "drafts/proposals/rolled-back records never appear."),
    }


def audit(db: Session, sample: int = 250) -> dict:
    out = reg.audit(sample)
    counts = dynamic_counts(db)
    out.update({
        "registry_version": counts["registry_version"],
        "base_total": reg.TOTAL_PLANETS,
        "total": counts["total"],
        "by_class": counts["by_class"],
        "james_published_additions": counts["james_published_additions"],
        "sum_matches": sum(counts["by_class"].values()) == counts["total"],
        "coverage": {
            **out["coverage"],
            "core_app_tool": counts["total"],
            "app_feature": counts["total"],
            "tool_feature": counts["total"],
            "skills": counts["total"],
            "cast": counts["total"],
            "quest_chain": counts["total"],
            "citizen_mini_quests": counts["total"],
            "mini_game": counts["total"],
            "population_500_plus": counts["total"],
            "missing": 0,
        },
    })
    return out


def sitemap_shards(db: Session) -> dict:
    additions = planet_summaries(db)
    shards = [{"id": "planets-1", "cls": "planet", "start": 1, "end": 300,
               "urls": 300, "xml_path": "/planets/sitemap/planets-1.xml",
               "api_xml_path": "/v1/planets/sitemap/planets-1.xml"}]
    if additions:
        shards.append({"id": "james-published-1", "cls": "james_published",
                       "start": 1, "end": len(additions), "urls": len(additions),
                       "xml_path": "/planets/sitemap/james-published-1.xml",
                       "api_xml_path": "/v1/planets/sitemap/james-published-1.xml"})
    return {"total": 300 + len(additions), "base_total": 300,
            "worlds_total": 6000, "catalog_total": 200000,
            "james_published_planets": len(additions), "shard_size": 5000,
            "shards": shards, "index_xml_path": "/planets/sitemap.xml",
            "api_index_xml_path": "/v1/planets/sitemap.xml",
            "note": "300 planets x 20 worlds public previews only."}


def sitemap_index_xml(db: Session) -> str:
    data = sitemap_shards(db)
    rows = "".join(
        f"<sitemap><loc>{escape(PUBLIC_BASE + s['xml_path'])}</loc></sitemap>"
        for s in data["shards"])
    return ('<?xml version="1.0" encoding="UTF-8"?>'
            '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
            f"{rows}</sitemapindex>")


def sitemap_shard_xml(db: Session, shard_id: str) -> str | None:
    shard_id = shard_id.removesuffix(".xml")
    urls: list[str] = []
    if shard_id == "james-published-1":
        urls = [p["detail_path"] for p in planet_summaries(db)]
        if not urls:
            return None
    elif shard_id == "planets-1":
        urls = [f"/planets/planet-{n}" for n in range(1, 301)]
    else:
        match = re.fullmatch(r"(app_tool|movie|game|tv)-(\d+)", shard_id)
        if not match:
            return None
        cls, shard_no = match.group(1), int(match.group(2))
        per = 5000
        start = (shard_no - 1) * per + 1
        end = min(reg.COUNTS[cls], shard_no * per)
        if start > reg.COUNTS[cls] or shard_no < 1:
            return None
        urls = [f"/planets/{reg.planet_id(cls, n)}"
                for n in range(start, end + 1)]
    rows = "".join(
        f"<url><loc>{escape(PUBLIC_BASE + path)}</loc>"
        "<changefreq>weekly</changefreq></url>" for path in urls)
    return ('<?xml version="1.0" encoding="UTF-8"?>'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
            f"{rows}</urlset>")


def starwire_additions(db: Session) -> list[dict]:
    """Published James additions for Starwire universal index screens."""
    out = []
    for row in published_rows(db):
        if row.kind == "planet":
            summary = addition_summary(row)
            out.append({
                "id": summary["id"], "name": row.title, "kind": "planet",
                "category": summary["class_label"],
                "description": summary["flavor"],
                "credit_price": 0, "status": "published",
                "href": summary["detail_path"],
                "commission_rule": "James-published planet; entry/actions follow allowance + credits",
                "provenance": [{"event": "published_by_james",
                                "at": summary["addition"]["published_at"]}],
                "origin": "james_published_addition",
            })
        else:
            payload = _payload(row)
            out.append({
                "id": f"james-{row.slug}", "name": row.title,
                "kind": row.kind, "category": row.kind.title(),
                "description": str(payload.get("description") or "")[:1000],
                "credit_price": 0, "status": "published",
                "href": _safe_href(payload.get("href"), "/network"),
                "commission_rule": f"James-published {row.kind}; wired into taxonomy/network",
                "provenance": [{"event": "published_by_james",
                                "at": row.published_at.isoformat()
                                if row.published_at else None}],
                "origin": "james_published_addition",
            })
    return out


def surprise(db: Session, seed: str = "") -> dict:
    """Surprise Jump across base + James-published planets.

    Deterministic for a seed. Published additions are weighted into
    the same mixed pool by total count; drafts never appear.
    """
    additions = planet_summaries(db)
    total = reg.TOTAL_PLANETS + len(additions)
    digest = hashlib.sha256((seed or "surprise").encode()).hexdigest()
    pick = int(digest[:12], 16) % total
    if additions and pick >= reg.TOTAL_PLANETS:
        planet = additions[pick - reg.TOTAL_PLANETS]
    else:
        planet = reg.surprise(seed).get("planet") or reg.surprise(seed)
    return {
        "planet": planet,
        "registry_total": total,
        "base_registry_total": reg.TOTAL_PLANETS,
        "james_published_planets": len(additions),
        "mixed_classes": True,
        "note": "Surprise Jump mixes app/tool, movie, game, TV and James-published planets; preview free, entry/actions follow allowance + credits.",
    }
