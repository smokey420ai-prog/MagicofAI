"""Creator commission: 10% to Magic of AI on apps/websites made here.

James direction Dec 23, 2026: "every app or website made through my
app and website I get 10% commission off that app and website".

Honest collection model:
- Revenue processed through Magic of AI checkout: 10% commission is
  recorded at transaction time (Stripe Connect application-fee split
  when Connect + the creator's connected account are configured;
  otherwise gross settles to the Magic of AI Stripe account and the
  creator's 90% net is recorded as payable — never fake a transfer).
- Revenue outside Magic of AI payments cannot be auto-taken. Creators
  report it in-app; 10% becomes due and is paid via Magic of AI
  commission checkout. Enforcement is the accepted terms + account
  standing (publish/monetize privileges), stated plainly.
- Owner's own apps/sites are exempt (100% James). Magic of AI's own
  subscriptions/credit packs are platform revenue, not commission.
- Terms are never retroactive: existing creations must accept the
  current terms at their next publish/monetize action.

Storage uses the existing per-user UserPreference JSON (no migration),
the same pattern as the tool library. Owner totals scan creator
records server-side; creators only ever see their own data.
"""
from __future__ import annotations

import copy
import datetime as dt
import uuid

from sqlalchemy.orm import Session
from sqlalchemy.orm.attributes import flag_modified

import db_models as m

from . import plans
from .config import settings

TERMS_VERSION = "2026-12-23"
COMMISSION_BPS = 1000  # 10.00%
PREF_KEY = "creator_commission"

TERMS = {
    "version": TERMS_VERSION,
    "commission_percent": 10,
    "creator_percent": 90,
    "title": "Magic of AI Multiverse Creator Commission Terms",
    "summary": (
        "If you publish or monetize an app or website made through "
        "Magic of AI, Magic of AI (James) receives 10% commission on "
        "revenue that app/website generates (sales, subscriptions, "
        "in-app purchases and paid access). You keep 90% before Stripe "
        "processing fees and taxes; fees and tax are shown separately "
        "and are never hidden inside the 10%."),
    "collection": (
        "Sales through Magic of AI checkout have the 10% commission "
        "recorded/split at transaction time. Revenue you collect "
        "outside Magic of AI payments (your own Stripe/PayPal/ads) "
        "cannot be auto-taken: you must report it in your creator "
        "dashboard and pay the 10% through Magic of AI commission "
        "checkout. Not reporting or not paying can suspend your "
        "publish/monetize privileges."),
    "owner_exempt": "The owner's own apps/websites are exempt (100% owner).",
    "not_retroactive": (
        "These terms apply when you accept them at publish/monetize. "
        "They are not silently imposed on already-published work; "
        "existing creations are asked to accept at the next "
        "publish/monetize action."),
    "refunds_tax": (
        "Magic of AI sales are final (no-refunds policy). Where Stripe "
        "Managed Payments applies, Stripe calculates/collects/remits "
        "sales tax/VAT on platform checkout. You remain responsible "
        "for your content, your external revenue records and your own "
        "taxes beyond platform collection."),
    "payouts": (
        "Creator net amounts are recorded as payable in your ledger. "
        "Actual payout executes only through the configured Stripe "
        "Connect/payout path; until Connect is set up, payout status "
        "stays honestly 'payable/pending setup' — no fake transfers."),
    "legal_note": (
        "Plain-language platform terms, not legal advice. A lawyer "
        "review is recommended before scale."),
}


def _now() -> str:
    return dt.datetime.now(dt.timezone.utc).isoformat()


def commission_math(gross_cents: int, *, owner_exempt: bool = False,
                    stripe_fee_cents: int = 0, tax_cents: int = 0) -> dict:
    """10% of gross (half-up to the cent). Fees/tax separate.

    gross_cents is product revenue excluding tax. Tax collected on
    top at checkout is not deducted from the creator; Stripe fees are
    shown separately and deducted from creator net payable.
    """
    gross = max(0, int(gross_cents))
    fee = max(0, int(stripe_fee_cents or 0))
    tax = max(0, int(tax_cents or 0))
    commission = 0 if owner_exempt else (gross * COMMISSION_BPS + 5000) // 10000
    creator_share = gross - commission
    creator_net = max(0, creator_share - fee)
    return {
        "gross_cents": gross,
        "commission_cents": commission,
        "commission_percent": 0 if owner_exempt else 10,
        "creator_share_cents": creator_share,
        "stripe_fee_cents": fee,
        "tax_cents": tax,
        "creator_net_cents": creator_net,
        "owner_exempt": owner_exempt,
        "formula": ("owner exempt: 100% owner" if owner_exempt else
                    "commission = 10% of gross; creator net = 90% of "
                    "gross minus Stripe fees; tax shown separately"),
    }


def connect_status() -> dict:
    enabled = str(getattr(settings, "STRIPE_CONNECT_ENABLED", "")).lower() in (
        "1", "true", "yes", "on")
    return {
        "stripe_connect_configured": enabled,
        "collection_state": ("connect_split" if enabled else
                             "platform_checkout_ledger"),
        "note": (
            "Stripe Connect split is configured: creator sales use a "
            "destination charge with a 10% application fee when the "
            "creator has a connected account."
            if enabled else
            "Stripe Connect is not configured yet: Magic of AI checkout "
            "collects gross to the platform Stripe account, the 10% "
            "commission is retained/recorded, and the creator 90% net "
            "is recorded payable. Automatic creator payout activates "
            "with Stripe Connect setup — no transfer is faked."),
        "james_steps": [] if enabled else [
            "In Stripe Dashboard, enable Connect (platform profile).",
            "Set STRIPE_CONNECT_ENABLED=true in Vercel Production (API project).",
            "Creators connect/onboard and save their acct_... connected account ID in the creator dashboard.",
            "Redeploy API and verify a test-mode creator sale split before live use.",
        ],
    }


def _row(db: Session, user: m.User):
    row = (db.query(m.UserPreference)
           .filter(m.UserPreference.user_id == user.id).first())
    if row is None:
        row = m.UserPreference(user_id=user.id, preferences={})
        db.add(row)
        db.flush()
    prefs = copy.deepcopy(row.preferences or {})
    data = dict(prefs.get(PREF_KEY) or {})
    data.setdefault("terms", None)
    data.setdefault("creations", [])
    data.setdefault("ledger", [])
    return row, prefs, data


def _save(db: Session, row, prefs: dict, data: dict) -> None:
    prefs[PREF_KEY] = data
    row.preferences = prefs
    # JSON nested mutations (ledger status, creation status) must
    # always flush — deep-copied prefs + explicit flag guarantee it.
    flag_modified(row, "preferences")
    db.add(row)
    db.commit()


def _public_creation(c: dict, user: m.User) -> dict:
    out = dict(c)
    out["creator_id"] = str(user.id)
    out["commission_percent"] = 0 if c.get("owner_exempt") else 10
    out["creator_percent"] = 100 if c.get("owner_exempt") else 90
    return out


def accept_terms(db: Session, user: m.User) -> dict:
    row, prefs, data = _row(db, user)
    if plans.is_owner(user):
        return {"accepted": True, "owner_exempt": True,
                "terms_version": TERMS_VERSION,
                "note": "Owner exempt — 100% owner, no commission terms needed."}
    data["terms"] = {"version": TERMS_VERSION, "accepted_at": _now(),
                     "user_id": str(user.id)}
    _save(db, row, prefs, data)
    return {"accepted": True, "owner_exempt": False,
            "terms_version": TERMS_VERSION,
            "accepted_at": data["terms"]["accepted_at"]}


def terms_accepted(data: dict) -> bool:
    t = data.get("terms") or {}
    return t.get("version") == TERMS_VERSION and bool(t.get("accepted_at"))


def register_creation(db: Session, user: m.User, *, kind: str, name: str,
                      url: str = "", source_id: str = "",
                      accept: bool = False) -> dict:
    if kind not in ("app", "website"):
        raise ValueError("kind must be app or website")
    name = (name or "").strip()[:160]
    if not name:
        raise ValueError("name is required")
    row, prefs, data = _row(db, user)
    owner = plans.is_owner(user)
    if accept and not owner:
        data["terms"] = {"version": TERMS_VERSION, "accepted_at": _now(),
                         "user_id": str(user.id)}
    creation = {
        "id": uuid.uuid4().hex,
        "kind": kind,
        "name": name,
        "url": (url or "").strip()[:500],
        "source_id": (source_id or "").strip()[:200],
        "status": "draft",
        "monetization_status": "owner_exempt" if owner else "not_monetized",
        "owner_exempt": owner,
        "commission_rate_bps": 0 if owner else COMMISSION_BPS,
        "terms_version": TERMS_VERSION if terms_accepted(data) else None,
        "terms_accepted_at": (data.get("terms") or {}).get("accepted_at"),
        "connected_account_id": "",
        "created_at": _now(),
        "published_at": None,
    }
    data["creations"] = ([creation] + list(data.get("creations") or []))[:500]
    _save(db, row, prefs, data)
    return _public_creation(creation, user)


def get_own_creation(db: Session, user: m.User, creation_id: str):
    row, prefs, data = _row(db, user)
    for c in data.get("creations") or []:
        if c.get("id") == creation_id:
            return row, prefs, data, c
    return row, prefs, data, None


def find_creation(db: Session, creation_id: str):
    """Find a creation across creators (for buyer checkout)."""
    rows = db.query(m.UserPreference).all()
    for row in rows:
        data = dict((row.preferences or {}).get(PREF_KEY) or {})
        for c in data.get("creations") or []:
            if c.get("id") == creation_id:
                creator = db.get(m.User, row.user_id)
                if creator is not None:
                    return creator, c
    return None, None


def publish_creation(db: Session, user: m.User, creation_id: str, *,
                     monetize: bool, accept: bool) -> dict:
    row, prefs, data, creation = get_own_creation(db, user, creation_id)
    if creation is None:
        raise LookupError("creation not found")
    owner = plans.is_owner(user)
    if accept and not owner:
        data["terms"] = {"version": TERMS_VERSION, "accepted_at": _now(),
                         "user_id": str(user.id)}
    if monetize and not owner and not terms_accepted(data):
        # Save nothing: gating must leave an honest unaccepted state.
        raise PermissionError(
            "Accept the Creator Commission Terms (10% to Magic of AI, "
            "90% to you before Stripe fees/tax) before monetizing. "
            "Terms are not retroactive and are never silently imposed.")
    already = (creation.get("status") == "published" and
               (not monetize or creation.get("monetization_status") in
                ("monetized", "owner_exempt")))
    if not already:
        from . import credits as _credits
        # Publishing/monetizing is an action inside Magic of AI:
        # 1 credit for non-owners, owner free, locked/insufficient
        # blocked before any state change.
        _credits.spend_idempotent(
            db, user, "publish_creation",
            f"publish:{creation_id}:{'monetize' if monetize else 'publish'}",
            note=f"publish_creation:{creation.get('name','')[:80]}")
        # spend commits; reload JSON row state before mutating.
        row, prefs, data, creation = get_own_creation(db, user, creation_id)
        if accept and not owner:
            data["terms"] = {"version": TERMS_VERSION, "accepted_at": _now(),
                             "user_id": str(user.id)}
    creation["status"] = "published"
    creation["published_at"] = creation.get("published_at") or _now()
    if owner:
        creation["monetization_status"] = "owner_exempt"
        creation["commission_rate_bps"] = 0
        creation["owner_exempt"] = True
    elif monetize:
        creation["monetization_status"] = "monetized"
        creation["commission_rate_bps"] = COMMISSION_BPS
        creation["terms_version"] = TERMS_VERSION
        creation["terms_accepted_at"] = (data.get("terms") or {}).get("accepted_at")
    _save(db, row, prefs, data)
    return _public_creation(creation, user)


def set_connected_account(db: Session, user: m.User, creation_id: str,
                          connected_account_id: str) -> dict:
    acct = (connected_account_id or "").strip()
    if acct and not acct.startswith("acct_"):
        raise ValueError("connected_account_id must be a Stripe acct_... id")
    row, prefs, data, creation = get_own_creation(db, user, creation_id)
    if creation is None:
        raise LookupError("creation not found")
    creation["connected_account_id"] = acct
    _save(db, row, prefs, data)
    return _public_creation(creation, user)


def _ledger_entry(*, creation: dict, creator: m.User, source: str,
                  gross_cents: int, stripe_fee_cents: int, tax_cents: int,
                  status: str, source_ref: str, period: str = "",
                  collection_path: str = "") -> dict:
    math = commission_math(
        gross_cents, owner_exempt=bool(creation.get("owner_exempt")),
        stripe_fee_cents=stripe_fee_cents, tax_cents=tax_cents)
    return {
        "id": uuid.uuid4().hex,
        "creation_id": creation.get("id"),
        "creation_name": creation.get("name"),
        "creation_kind": creation.get("kind"),
        "creator_id": str(creator.id),
        "creator_email": creator.email,
        "source": source,
        "period": period,
        "status": status,
        "source_ref": source_ref,
        "idempotency_key": source_ref,
        "collection_path": collection_path,
        "created_at": _now(),
        "updated_at": _now(),
        **math,
    }


def record_sale(db: Session, creator: m.User, creation_id: str, *,
                gross_cents: int, source_ref: str,
                stripe_fee_cents: int = 0, tax_cents: int = 0,
                status: str = "collected",
                collection_path: str = "magic_checkout") -> tuple[dict, bool]:
    """Record a verified Magic-checkout sale once per source_ref."""
    row, prefs, data, creation = get_own_creation(db, creator, creation_id)
    if creation is None:
        raise LookupError("creation not found")
    for entry in data.get("ledger") or []:
        if entry.get("source_ref") == source_ref and entry.get("source") == "magic_checkout":
            return entry, False
    entry = _ledger_entry(
        creation=creation, creator=creator, source="magic_checkout",
        gross_cents=gross_cents, stripe_fee_cents=stripe_fee_cents,
        tax_cents=tax_cents, status=status, source_ref=source_ref,
        collection_path=collection_path)
    entry["payout_status"] = ("owner_exempt" if creation.get("owner_exempt")
                              else "payable_pending_connect"
                              if not connect_status()["stripe_connect_configured"]
                              else "payable_via_connect")
    data["ledger"] = ([entry] + list(data.get("ledger") or []))[:2000]
    _save(db, row, prefs, data)
    return entry, True


def report_external_revenue(db: Session, user: m.User, creation_id: str, *,
                            gross_cents: int, period: str,
                            source_ref: str = "") -> tuple[dict, bool]:
    if int(gross_cents) <= 0:
        raise ValueError("gross_cents must be positive")
    if not (period or "").strip():
        raise ValueError("period is required (e.g. 2026-12)")
    row, prefs, data, creation = get_own_creation(db, user, creation_id)
    if creation is None:
        raise LookupError("creation not found")
    if creation.get("owner_exempt") or plans.is_owner(user):
        raise ValueError("owner creations are exempt — no commission due")
    if creation.get("monetization_status") != "monetized":
        raise PermissionError(
            "Publish/monetize this creation and accept the Creator "
            "Commission Terms before reporting external revenue.")
    ref = source_ref.strip() or f"external:{creation_id}:{period.strip()}:{gross_cents}"
    for entry in data.get("ledger") or []:
        if entry.get("source_ref") == ref and entry.get("source") == "external_report":
            return entry, False
    entry = _ledger_entry(
        creation=creation, creator=user, source="external_report",
        gross_cents=gross_cents, stripe_fee_cents=0, tax_cents=0,
        status="due", source_ref=ref, period=period.strip()[:40],
        collection_path="creator_report_then_commission_checkout")
    entry["payout_status"] = "not_applicable_creator_already_received_gross"
    entry["note"] = ("External revenue cannot be auto-taken. This 10% "
                     "is due via Magic of AI commission checkout.")
    data["ledger"] = ([entry] + list(data.get("ledger") or []))[:2000]
    _save(db, row, prefs, data)
    return entry, True


def mark_external_due_paid(db: Session, creator: m.User, ledger_id: str,
                           *, source_ref: str) -> tuple[dict | None, bool]:
    row, prefs, data = _row(db, creator)
    for entry in data.get("ledger") or []:
        if entry.get("id") == ledger_id and entry.get("source") == "external_report":
            if entry.get("status") == "paid":
                return entry, False
            entry["status"] = "paid"
            entry["paid_source_ref"] = source_ref
            entry["updated_at"] = _now()
            _save(db, row, prefs, data)
            return entry, True
    return None, False


def _totals(ledger: list[dict]) -> dict:
    def total(statuses, field):
        return sum(int(e.get(field) or 0) for e in ledger
                   if e.get("status") in statuses)
    return {
        "gross_cents": sum(int(e.get("gross_cents") or 0) for e in ledger),
        "commission_cents": sum(int(e.get("commission_cents") or 0) for e in ledger),
        "commission_collected_cents": total(("collected", "paid"), "commission_cents"),
        "commission_pending_cents": total(("pending",), "commission_cents"),
        "commission_due_cents": total(("due",), "commission_cents"),
        "creator_net_cents": sum(int(e.get("creator_net_cents") or 0) for e in ledger),
        "creator_payable_cents": total(("collected", "pending"), "creator_net_cents"),
        "stripe_fee_cents": sum(int(e.get("stripe_fee_cents") or 0) for e in ledger),
        "tax_cents": sum(int(e.get("tax_cents") or 0) for e in ledger),
        "entries": len(ledger),
    }


def dashboard(db: Session, user: m.User) -> dict:
    _, _, data = _row(db, user)
    ledger = list(data.get("ledger") or [])
    out = {
        "terms": TERMS,
        "terms_accepted": terms_accepted(data) or plans.is_owner(user),
        "owner_exempt": plans.is_owner(user),
        "commission_percent": 0 if plans.is_owner(user) else 10,
        "creator_percent": 100 if plans.is_owner(user) else 90,
        "creations": [_public_creation(c, user)
                      for c in data.get("creations") or []],
        "ledger": ledger,
        "totals": _totals(ledger),
        "connect": connect_status(),
        "flow": ("Buyer pays through Magic of AI checkout → 10% "
                 "commission to Magic of AI/James → 90% creator share "
                 "before Stripe fees/tax → creator net recorded "
                 "payable (Connect split/payout when configured). "
                 "External revenue: creator reports → 10% due → pays "
                 "via commission checkout."),
    }
    if plans.is_owner(user):
        out["owner"] = owner_dashboard(db)
    return out


def owner_dashboard(db: Session) -> dict:
    creators = []
    all_ledger: list[dict] = []
    creations_total = 0
    for row in db.query(m.UserPreference).all():
        data = dict((row.preferences or {}).get(PREF_KEY) or {})
        ledger = list(data.get("ledger") or [])
        creations = list(data.get("creations") or [])
        if not ledger and not creations:
            continue
        creator = db.get(m.User, row.user_id)
        creations_total += len(creations)
        all_ledger.extend(ledger)
        creators.append({
            "creator_id": str(row.user_id),
            "creator_email": creator.email if creator else None,
            "creations": len(creations),
            "totals": _totals(ledger),
            "ledger": ledger[:100],
        })
    creators.sort(key=lambda c: -c["totals"]["commission_cents"])
    return {
        "totals": _totals(all_ledger),
        "creations_total": creations_total,
        "creators": creators,
        "connect": connect_status(),
        "note": ("Owner-only. Commission collected lands in the Magic "
                 "of AI earnings pile; James withdrawals still need "
                 "his approval + passkey. Creator payouts execute "
                 "only via configured Connect/payout path."),
    }
