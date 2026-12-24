"""Magic Theater Planet API (Dec 24, 2026 — James direction).

- Legally-free catalog (public domain + CC open movies) with rights,
  attribution and resolution truth per title. Browsing/previews free.
- Magic Originals + Agent Studio pipeline status (James-owned).
- User publish -> automatically listed on Magic Theater Planet +
  Starwire Universal Published Index (unique index), after moderation
  gates. Private drafts / no-media items are never public.
- Watch tickets: creator sets free or a credit ticket; monetized
  watch splits 90% creator / 10% James, shown first, success-only,
  idempotent, owner James free, creator watches own free. No refunds
  on completed watches (fraud/law excepted). One-of-one sale is the
  separate marketplace flow; theater items are not buyable there
  unless the creator explicitly lists the original for sale.
- Report is free (safety). Unpublish by creator; takedown by James.
"""
from __future__ import annotations

import re
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import credits as _credits
from core import plans as _plans
from core import theater as th
from core import theater_production as prod
from core.deps import get_db
from core.ids import as_uuid
from core.security import get_current_user, get_optional_user

router = APIRouter(prefix="/v1/theater", tags=["theater"])

KINDS = {"movie", "tv", "episode", "season", "short"}
RATINGS = {"Family", "PG", "PG-13", "Mild Spooky", "Scary", "Horrifying", "Adult 18+"}


def _user_out(p: m.Product, viewer_id: str | None) -> dict:
    meta = p.meta or {}
    ticket = int(meta.get("ticket_credits") or 0)
    mine = viewer_id is not None and meta.get("owner_id") == viewer_id
    return {
        "id": str(p.id), "title": p.name, "kind": meta.get("theater_kind"),
        "genre": meta.get("genre"), "description": p.description,
        "rating": meta.get("rating"), "runtime_min": meta.get("runtime_min"),
        "season": meta.get("season"), "episode": meta.get("episode"),
        "captions": meta.get("captions") or "Creator-supplied / check player",
        "resolutions": meta.get("resolutions") or ["Creator stream (adaptive)"],
        "is_4k": bool(meta.get("is_4k")),
        "ticket_credits": ticket,
        "download_enabled": bool(meta.get("download_enabled")),
        "creator_id": meta.get("seller_id"), "owner_id": meta.get("owner_id"),
        "status": meta.get("theater_status"),
        "section": meta.get("section") or "user_premieres",
        "playable": meta.get("playable"), "seed": meta.get("seed"),
        "logline": meta.get("logline"), "cast": meta.get("cast"),
        "scenes": meta.get("scenes"), "transcript": meta.get("transcript"),
        "detail_spec": meta.get("detail_spec"),
        "resolution_detail": meta.get("resolution_detail"),
        "gates": meta.get("gates"), "agent_original": bool(meta.get("agent_original")),
        "href": f"/magic-theater-planet#title-{p.id}",
        "starwire_href": "/starwire",
        "provenance": meta.get("provenance", []),
        "commission_rule": ("Free watch" if ticket == 0 else
                            "Monetized watch: 90% creator credits / 10% James"),
        # Paid streams are withheld until the watch ticket succeeds.
        "video_url": meta.get("video_url") if (ticket == 0 or mine) else None,
        "created_at": p.created_at.isoformat() if p.created_at else None,
    }


def _published(db: Session) -> list[m.Product]:
    rows = (db.query(m.Product)
            .filter(m.Product.status == "active")
            .order_by(m.Product.created_at.desc()).limit(1000).all())
    return [p for p in rows
            if (p.meta or {}).get("theater")
            and (p.meta or {}).get("theater_status") == "published"]


@router.get("/catalog")
def catalog(db: Session = Depends(get_db),
            viewer: m.User | None = Depends(get_optional_user),
            q: str = "", section: str = "all",
            four_k_only: bool = Query(default=False, alias="4k")):
    premieres = [_user_out(p, str(viewer.id) if viewer else None)
                 for p in _published(db)]
    if viewer is not None:
        from core.social_safety import hidden_author_ids
        hidden = {str(x) for x in hidden_author_ids(db, viewer.id)}
        premieres = [i for i in premieres if i["creator_id"] not in hidden]
    items = ([dict(x) for x in th.LEGAL_CATALOG]
             + [dict(x) for x in th.ORIGINALS] + premieres)
    if section != "all":
        items = [i for i in items if i.get("section") == section
                 or (section == "tv_seasons" and i.get("kind") in ("tv", "episode", "season"))
                 or (section == "shorts" and (i.get("kind") == "short"
                     or (i.get("runtime_min") or 99) <= 15))]
    if four_k_only:
        items = [i for i in items if i.get("is_4k")]
    if q.strip():
        needle = q.strip().lower()
        items = [i for i in items if needle in
                 f"{i.get('title','')} {i.get('genre','')}".lower()]
    return {
        "planet": th.PLANET, "items": items, "total": len(items),
        "counts": {**th.catalog_counts(len([i for i in premieres if i["section"]=="user_premieres"])),
                   "agent_premieres": len([i for i in premieres if i["section"]=="agent_premieres"])},
        "agent_studio": th.AGENT_STUDIO,
        "free_networks": th.FREE_NETWORKS,
        "free_network_counts": th.free_network_counts(),
        "free_networks_note": ("Free Networks are official launch handoffs "
                               "(free, launch click never charged): their "
                               "catalogs/streams are licensed and ad-supported "
                               "there — never copied, scraped, restreamed, "
                               "ad-stripped or DRM/geo bypassed here. Watch "
                               "inside Theater = legal catalog + Magic "
                               "Originals + user premieres only."),
        "economics": ("Browsing/previews free. Watch session 1 credit "
                      "(legal/originals) or the creator's ticket shown "
                      "first, success-only, owner James free. Monetized "
                      "user watch: 90% creator / 10% James. Agent "
                      "Originals are James-owned. No refunds on "
                      "completed watches (fraud/law excepted)."),
        "rights_note": ("Legal catalog = public domain + Creative "
                        "Commons only, streamed from the Internet "
                        "Archive with license/attribution per title. "
                        "4K only where the source truly offers 2160p. "
                        "No piracy sources, ever."),
    }


class PublishIn(BaseModel):
    title: str = Field(min_length=2, max_length=160)
    kind: str = "movie"
    genre: str = Field(default="Drama", max_length=60)
    description: str = Field(default="", max_length=2000)
    rating: str = "Family"
    runtime_min: int = Field(default=0, ge=0, le=10000)
    season: int | None = Field(default=None, ge=1, le=100)
    episode: int | None = Field(default=None, ge=1, le=1000)
    video_url: str = Field(default="", max_length=1000)
    captions: str = Field(default="", max_length=200)
    resolutions: list[str] = Field(default_factory=list, max_length=6)
    ticket_credits: int = Field(default=0, ge=0, le=10000)
    download_enabled: bool = False
    for_sale: bool = False
    sale_credit_price: int = Field(default=0, ge=0, le=1000000)
    attestation: bool = False
    license_consent: bool = False
    idempotency_key: str = Field(min_length=4, max_length=120)


@router.post("/publish")
def publish(payload: PublishIn, user: m.User = Depends(get_current_user),
            db: Session = Depends(get_db)):
    """Publish a movie/TV/episode made in Magic of AI Multiverse.
    On success it AUTOMATICALLY appears on Magic Theater Planet and
    the Starwire index. Consent: non-exclusive streaming/display
    license while published; creator keeps ownership unless the
    one-of-one original is sold. No playable media = held pending,
    never public, never charged."""
    if payload.kind not in KINDS:
        raise HTTPException(422, "kind must be movie/tv/episode/season/short")
    if payload.rating not in RATINGS:
        raise HTTPException(422, f"rating must be one of {sorted(RATINGS)}")
    if not payload.attestation or not payload.license_consent:
        raise HTTPException(422, "Copyright attestation and Theater "
                            "streaming-license consent are required; "
                            "nothing was published or charged.")
    blocked = th.moderation_scan(payload.title, payload.description)
    if blocked:
        raise HTTPException(422, "Moderation gate: title/description "
                            f"matches blocked franchise/piracy terms "
                            f"{blocked}. Use your own original title; "
                            "nothing was charged.")
    video_url = payload.video_url.strip()
    if video_url and not re.match(r"^https://[^\s]+$", video_url):
        raise HTTPException(422, "video_url must be an https link to "
                            "media you have rights to stream.")
    if _plans.get_user_tier(db, user) == "locked":
        raise HTTPException(403, _plans.lock_message(db, user))
    # Idempotent replay.
    for row in (db.query(m.Product)
                .order_by(m.Product.created_at.desc()).limit(500).all()):
        meta = row.meta or {}
        if (meta.get("theater") and meta.get("publish_key") == payload.idempotency_key
                and meta.get("seller_id") == str(user.id)):
            return {**_user_out(row, str(user.id)), "published": meta.get("theater_status") == "published",
                    "charge": {"credits_charged": 0, "charged_now": False},
                    "note": "Already submitted with this key — no duplicate, no second charge."}
    status = "published" if video_url else "pending_media"
    product = m.Product(
        name=payload.title.strip()[:255], category="Magic Theater",
        description=payload.description.strip() or None,
        price=Decimal("0"), currency="USD",
        status="active" if status == "published" else "pending",
        meta={
            "unique": True, "kind": "media", "theater": True,
            "theater_kind": payload.kind, "theater_status": status,
            "genre": payload.genre, "rating": payload.rating,
            "runtime_min": payload.runtime_min or None,
            "season": payload.season, "episode": payload.episode,
            "video_url": video_url or None,
            "captions": payload.captions or None,
            "resolutions": payload.resolutions[:6],
            "is_4k": any("2160" in r or "4k" in r.lower()
                         for r in payload.resolutions),
            "ticket_credits": int(payload.ticket_credits),
            "download_enabled": bool(payload.download_enabled),
            "theater_for_sale": bool(payload.for_sale and payload.sale_credit_price > 0),
            "credit_price": int(payload.sale_credit_price) if payload.for_sale else 0,
            "seller_id": str(user.id), "owner_id": str(user.id),
            "href": "/magic-theater-planet",
            "publish_key": payload.idempotency_key,
            "provenance": [{"event": "published_to_theater", "by": str(user.id),
                            "status": status}],
        })
    db.add(product)
    db.flush()
    if status != "published":
        db.commit()
        db.refresh(product)
        return {**_user_out(product, str(user.id)), "published": False,
                "charge": {"credits_charged": 0, "charged_now": False},
                "note": ("Held as pending_media: add a playable https "
                         "video link (your rendered/exported film) to "
                         "go live on Magic Theater Planet + Starwire. "
                         "Private/pending items never appear publicly "
                         "and are never charged.")}
    try:
        charge = _credits.spend_idempotent(
            db, user, "publish_creation",
            f"theater-publish:{payload.idempotency_key}",
            note=f"theater-publish:{payload.title.strip()[:80]}")
    except Exception:
        db.rollback()
        raise
    db.commit()
    db.refresh(product)
    return {**_user_out(product, str(user.id)), "published": True,
            "charge": charge,
            "note": ("Live on Magic Theater Planet + Starwire Universal "
                     "Published Index. You keep ownership; Magic of AI "
                     "has a non-exclusive streaming/display license "
                     "while published. Unpublish anytime (completed "
                     "sales/provenance/legal holds excepted).")}


class WatchIn(BaseModel):
    item_id: str
    idempotency_key: str = Field(min_length=4, max_length=120)


@router.post("/watch")
def watch(payload: WatchIn, user: m.User = Depends(get_current_user),
          db: Session = Depends(get_db)):
    """Start a watch session for a user premiere. Ticket shown first
    in catalog; success-only; 90% creator / 10% James; owner and the
    creator watch free; replay never double-charges. Legal/original
    titles use the 1-credit theater-watch receipt instead."""
    try:
        product = db.get(m.Product, as_uuid(payload.item_id))
    except ValueError:
        product = None
    if not product or not (product.meta or {}).get("theater") \
            or (product.meta or {}).get("theater_status") != "published" \
            or product.status != "active":
        raise HTTPException(404, "Theater title not found or not published")
    meta = product.meta or {}
    if _plans.get_user_tier(db, user) == "locked":
        raise HTTPException(403, _plans.lock_message(db, user))
    ticket = int(meta.get("ticket_credits") or 0)
    creator_id = meta.get("owner_id")
    free_watch = ticket == 0 or _plans.is_owner(user) or str(user.id) == creator_id
    if free_watch:
        return {"ok": True, "credits_charged": 0, "ticket_credits": ticket,
                "video_url": meta.get("video_url"),
                "download_enabled": bool(meta.get("download_enabled")),
                "note": "Free watch (free ticket, creator, or owner James)."}
    _credits.ensure_grants(db, user)
    # v40 credit atomicity: per-user charge lock held across the
    # balance/idempotency recheck and this ticket transfer's
    # single commit, so overlapping spends cannot go negative.
    _credits.lock_user_for_charge(db, user)
    if _credits.balance(db, user) < ticket:
        bal = _credits.balance(db, user)
        db.rollback()  # release charge lock; nothing written
        raise HTTPException(402, f"Not enough credits: this ticket is "
                            f"{ticket} credits and your balance is "
                            f"{bal}. Buy a credit "
                            "pack on this planet or wait for renewal. "
                            "No charge made.")
    key = f"theater-watch:{product.id}:{payload.idempotency_key}"[:200]
    existing = (db.query(m.CreditLedgerEntry)
                .filter(m.CreditLedgerEntry.user_id == user.id,
                        m.CreditLedgerEntry.grant_key == key).first())
    if existing is not None:
        out = {"ok": True, "credits_charged": 0, "charged_now": False,
               "ticket_credits": ticket, "video_url": meta.get("video_url"),
               "download_enabled": bool(meta.get("download_enabled")),
               "note": "Ticket already bought with this key — no double charge."}
        db.rollback()  # release charge lock; nothing written
        return out
    commission = (ticket * 10) // 100
    creator_amount = ticket - commission
    db.add(m.CreditLedgerEntry(user_id=user.id, amount=-ticket,
           kind="theater_ticket", grant_key=key,
           note=f"theater watch {product.name}"))
    creator = db.get(m.User, as_uuid(creator_id)) if creator_id else None
    if creator is not None and creator_amount:
        db.add(m.CreditLedgerEntry(
            user_id=creator.id, amount=creator_amount,
            kind="theater_ticket_sale",
            grant_key=f"theater-sale:{product.id}:{payload.idempotency_key}"[:200],
            note=f"90% watch ticket: {product.name}"))
    if commission:
        owner = (db.query(m.User)
                 .filter(m.User.email == _plans.OWNER_EMAIL).first())
        if owner is not None:
            db.add(m.CreditLedgerEntry(
                user_id=owner.id, amount=commission,
                kind="commission_10pct",
                grant_key=f"theater-commission:{product.id}:{payload.idempotency_key}"[:200],
                note=f"10% theater watch: {product.name}"))
    db.commit()
    return {"ok": True, "credits_charged": ticket, "charged_now": True,
            "creator_credits": creator_amount,
            "commission_credits": commission,
            "video_url": meta.get("video_url"),
            "download_enabled": bool(meta.get("download_enabled")),
            "note": ("Ticket complete: 90% to the creator, 10% to James. "
                     "All sales final — no refunds (fraud/law excepted). "
                     "Credits have no cash value; cash payouts need "
                     "Stripe Connect (not yet configured) and are "
                     "recorded as payables until then.")}


@router.post("/items/{item_id}/unpublish")
def unpublish(item_id: str, user: m.User = Depends(get_current_user),
              db: Session = Depends(get_db)):
    try:
        product = db.get(m.Product, as_uuid(item_id))
    except ValueError:
        product = None
    if not product or not (product.meta or {}).get("theater"):
        raise HTTPException(404, "Theater title not found")
    meta = dict(product.meta or {})
    if meta.get("owner_id") != str(user.id) and not _plans.is_owner(user):
        raise HTTPException(403, "Only the current owner (or James) can unpublish this title.")
    meta["theater_status"] = "unpublished"
    meta["provenance"] = list(meta.get("provenance", [])) + [
        {"event": "unpublished", "by": str(user.id)}]
    product.meta = meta
    product.status = "archived"
    db.commit()
    return {"ok": True, "status": "unpublished",
            "note": "Removed from Magic Theater Planet + Starwire. "
                    "Provenance and completed-sale records remain."}


class ReportIn(BaseModel):
    reason: str = Field(min_length=3, max_length=500)


@router.post("/items/{item_id}/report")
def report(item_id: str, payload: ReportIn,
           user: m.User = Depends(get_current_user),
           db: Session = Depends(get_db)):
    """Safety report — always free. Three reports auto-hold the title
    pending James/moderation review (honest pending state)."""
    try:
        product = db.get(m.Product, as_uuid(item_id))
    except ValueError:
        product = None
    if not product or not (product.meta or {}).get("theater"):
        raise HTTPException(404, "Theater title not found")
    meta = dict(product.meta or {})
    reports = list(meta.get("reports", []))
    if str(user.id) not in [r.get("by") for r in reports]:
        reports.append({"by": str(user.id), "reason": payload.reason[:500]})
    meta["reports"] = reports
    held = len(reports) >= 3 and meta.get("theater_status") == "published"
    if held:
        meta["theater_status"] = "held_for_review"
        product.status = "pending"
    product.meta = meta
    db.commit()
    return {"ok": True, "credits_charged": 0, "reports": len(reports),
            "held_for_review": held,
            "note": "Report received free. Takedown/appeal handled by James/moderation."}


@router.get("/agent-studio")
def agent_studio(db: Session = Depends(get_db)):
    premieres = len(_published(db))
    return {"studio": th.AGENT_STUDIO,
            "originals": th.ORIGINALS,
            "counts": th.catalog_counts(premieres),
            "schedule_note": ("Agent studio runs inside the daily "
                              "workforce cycle within free quotas/CPU; "
                              "James (Sovereign) can pause, roll back "
                              "or take down any premiere. No spending.")}


@router.post("/agent-studio/run")
def agent_studio_run(user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    """Sovereign-triggered production step: advance the next original
    through the gates. Owner-only (agent originals are James-owned);
    everyone else gets the honest status, never a fake premiere."""
    if not _plans.is_owner(user):
        raise HTTPException(403, "Agent Studio production is run by "
                            "James through Sovereign. Originals premiere "
                            "automatically after QA/rights gates pass.")
    nxt = next((o for o in th.ORIGINALS if not o["playable"]), None)
    return {"ok": True, "credits_charged": 0,
            "next_in_pipeline": nxt,
            "note": ("Pipeline step queued in the workforce cycle; a "
                     "title premieres only when script/storyboard/"
                     "animation/voice/music/captions/QA/rights gates "
                     "all pass. Nothing is faked as rendered before "
                     "it truly is.")}


class AutoProduceIn(BaseModel):
    seed: int = Field(default=0, ge=0, le=10_000_000)
    title_hint: str = Field(default="", max_length=160)


@router.post("/agent-studio/auto-produce")
def auto_produce(payload: AutoProduceIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Theater agents automatically create AND publish an original
    under James's standing authorization (Dec 24, 2026) — NO per-title
    approval. Triggered by James/Sovereign or the workforce schedule;
    automated gates decide premiere vs held draft. Agent originals are
    James-owned, watch session 1 credit success-only, owner free.
    4K badge only after verified 2160p render (queued; HD now)."""
    if not _plans.is_owner(user):
        raise HTTPException(403, "Auto-production runs by James's Theater "
                            "agents under Sovereign on schedule. Titles "
                            "premiere automatically after gates — watch "
                            "them in Agent Premieres.")
    import time as _time
    seed = payload.seed or int(_time.time()) % 1_000_000
    production = prod.generate(seed, payload.title_hint)
    gates = prod.run_gates(production)
    published = gates["passed"]
    product = m.Product(
        name=production["title"][:255], category="Magic Theater",
        description=production["logline"], price=Decimal("0"),
        currency="USD", status="active" if published else "pending",
        meta={
            "unique": True, "kind": "media", "theater": True,
            "theater_kind": production["kind"],
            "theater_status": "published" if published else "held_draft",
            "section": "agent_premieres", "agent_original": True,
            "genre": production["genre"], "rating": production["rating"],
            "runtime_min": production["runtime_min"],
            "playable": "canvas_animation", "seed": seed,
            "logline": production["logline"], "cast": production["cast"],
            "scenes": production["scenes"],
            "transcript": production["transcript"],
            "detail_spec": production["detail_spec"],
            "resolution_detail": production["resolution"],
            "resolutions": [production["resolution"]["playable_now"],
                            production["resolution"]["master_target"]],
            "is_4k": False, "ticket_credits": 0,
            "download_enabled": False, "theater_for_sale": False,
            "credit_price": 0,
            "seller_id": str(user.id), "owner_id": str(user.id),
            "href": "/magic-theater-planet", "gates": gates,
            "provenance": [{"event": "agent_auto_produced",
                            "by": "theater-teammate-agents",
                            "standing_authorization": "James Dec 24 2026",
                            "gates_passed": published}],
        })
    db.add(product)
    db.commit()
    db.refresh(product)
    try:
        db.add(m.AuditLog(user_id=user.id, action="theater.auto_produce",
                          resource_type="product",
                          resource_id=str(product.id),
                          details={"title": production["title"],
                                   "published": published,
                                   "failed_gates": gates["failed"]},
                          status="success"))
        db.commit()
    except Exception:
        db.rollback()
    return {**_user_out(product, str(user.id)), "published": published,
            "gates": gates, "credits_charged": 0,
            "note": gates["note"] + " Sovereign audit/pause/rollback/"
                    "takedown applies; James can stop the rule anytime."}


class RenderProofIn(BaseModel):
    width: int = Field(ge=16, le=15360)
    height: int = Field(ge=16, le=8640)
    upscaled_from: str = Field(default="", max_length=40)
    full_stream: bool = False


@router.post("/agent-studio/render-proof")
def render_proof(payload: RenderProofIn,
                 user: m.User = Depends(get_current_user)):
    """Owner/Sovereign render verification: measured dimensions in,
    honest badge out. Only a verified 2160p FULL stream earns the
    native 4K badge; frame proofs/upscales are labelled. No charge."""
    if not _plans.is_owner(user):
        raise HTTPException(403, "Render verification runs through "
                            "James/Sovereign for Theater agent originals.")
    return {"ok": True, "credits_charged": 0,
            **prod.verify_render(payload.width, payload.height,
                                 upscaled_from=payload.upscaled_from,
                                 full_stream=payload.full_stream)}
