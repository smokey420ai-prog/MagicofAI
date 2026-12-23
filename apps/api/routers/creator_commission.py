"""Creator commission router (Dec 23, 2026): 10% to Magic of AI.

Every non-owner app/website made through Magic of AI and published/
monetized here is registered under Creator Commission Terms: James/
Magic of AI receives 10% of revenue, creator keeps 90% before Stripe
fees/tax. Platform checkout records/splits at transaction time;
external revenue is reported by the creator and the 10% is paid via
commission checkout (it cannot be auto-taken). Owner exempt.
Browsing dashboard/terms and checkout itself cost no credits;
publish/monetize costs 1 credit for non-owners, owner free.
"""
from __future__ import annotations

import secrets

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import creator_commission as cc
from core import plans
from core.config import settings
from core.deps import get_db, stripe_mock_enabled
from core.security import get_current_user, require_owner

router = APIRouter(prefix="/creator-commission", tags=["creator-commission"])


class RegisterIn(BaseModel):
    kind: str = Field(pattern="^(app|website)$")
    name: str = Field(min_length=1, max_length=160)
    url: str = ""
    source_id: str = ""
    accept_terms: bool = False


class PublishIn(BaseModel):
    monetize: bool = True
    accept_terms: bool = False


class ConnectIn(BaseModel):
    connected_account_id: str = ""


class CheckoutIn(BaseModel):
    amount_cents: int = Field(gt=0, le=10_000_000)
    product_name: str = ""


class ExternalReportIn(BaseModel):
    gross_cents: int = Field(gt=0, le=100_000_000)
    period: str = Field(min_length=1, max_length=40)
    source_ref: str = ""


@router.get("/terms")
def terms():
    """Public plain-language creator commission terms (browsing free)."""
    return {"terms": cc.TERMS, "connect": cc.connect_status(),
            "terms_url": "/legal/creator-commission"}


@router.post("/accept-terms")
def accept_terms(user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    return cc.accept_terms(db, user)


@router.get("/dashboard")
def dashboard(user: m.User = Depends(get_current_user),
              db: Session = Depends(get_db)):
    """Creator sees only own creations/ledger; owner also gets totals."""
    return cc.dashboard(db, user)


@router.get("/owner")
def owner(user: m.User = Depends(require_owner),
          db: Session = Depends(get_db)):
    """Owner-only commission totals/per-creator breakdown."""
    return cc.owner_dashboard(db)


@router.post("/creations", status_code=201)
def register(body: RegisterIn, user: m.User = Depends(get_current_user),
             db: Session = Depends(get_db)):
    if plans.get_user_tier(db, user) == "locked" and not plans.is_owner(user):
        raise HTTPException(status_code=403, detail=(
            "Account locked — subscribe ($5-$100/mo) to publish/monetize creations."))
    try:
        creation = cc.register_creation(
            db, user, kind=body.kind, name=body.name, url=body.url,
            source_id=body.source_id, accept=body.accept_terms)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    return {"creation": creation, "terms": cc.TERMS,
            "note": ("Registered as draft. Publishing/monetizing costs "
                     "1 credit for non-owners (owner free) and requires "
                     "accepting the 10% Creator Commission Terms. "
                     "Existing work is never retroactively bound.")}


@router.post("/creations/{creation_id}/publish")
def publish(creation_id: str, body: PublishIn,
            user: m.User = Depends(get_current_user),
            db: Session = Depends(get_db)):
    try:
        creation = cc.publish_creation(
            db, user, creation_id, monetize=body.monetize,
            accept=body.accept_terms)
    except LookupError:
        raise HTTPException(status_code=404, detail="creation not found")
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))
    return {"creation": creation, "terms": cc.TERMS,
            "connect": cc.connect_status()}


@router.post("/creations/{creation_id}/connect-account")
def connect_account(creation_id: str, body: ConnectIn,
                    user: m.User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    try:
        creation = cc.set_connected_account(
            db, user, creation_id, body.connected_account_id)
    except LookupError:
        raise HTTPException(status_code=404, detail="creation not found")
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    return {"creation": creation, "connect": cc.connect_status()}


@router.post("/creations/{creation_id}/checkout")
def creator_sale_checkout(creation_id: str, body: CheckoutIn,
                          user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    """Buyer checkout for a monetized creator app/website.

    The sale is recorded only on the verified Stripe webhook
    (metadata kind=creator_sale), idempotent per session. With
    Connect configured + creator acct_, Stripe splits a 10%
    application fee to Magic of AI; otherwise gross settles to the
    platform account and creator net is recorded payable.
    """
    creator, creation = cc.find_creation(db, creation_id)
    if creator is None or creation is None:
        raise HTTPException(status_code=404, detail="creation not found")
    if creation.get("status") != "published" or creation.get(
            "monetization_status") not in ("monetized", "owner_exempt"):
        raise HTTPException(status_code=409, detail=(
            "This creation is not published/monetized yet. The creator "
            "must publish, monetize and accept the 10% Creator "
            "Commission Terms first."))
    math = cc.commission_math(
        body.amount_cents, owner_exempt=bool(creation.get("owner_exempt")))
    product_name = (body.product_name or creation.get("name") or
                    "Creator app/website")[:250]
    from core import stripe_client
    from core.brain_payment import stripe_configured
    if stripe_configured():
        connect = cc.connect_status()
        connected = (creation.get("connected_account_id") or "").strip()
        use_connect = bool(connect["stripe_connect_configured"] and connected
                           and not creation.get("owner_exempt"))
        try:
            session = stripe_client.create_creator_sale_session(
                product_name=product_name, amount_cents=body.amount_cents,
                commission_cents=math["commission_cents"],
                creation_id=creation_id, creator_id=str(creator.id),
                buyer_id=str(user.id), email=user.email,
                connected_account_id=connected if use_connect else "",
                success_url=settings.STRIPE_SUCCESS_URL.replace(
                    "/subscription/success", "/creator-commission?bought=1"),
                cancel_url=settings.STRIPE_CANCEL_URL.replace(
                    "/subscription?canceled=1", "/creator-commission?canceled=1"))
        except (stripe_client.StripeError,
                stripe_client.StripeNotConfigured) as exc:
            raise HTTPException(status_code=502, detail=str(exc))
        return {"session_id": session["id"], "checkout_url": session["url"],
                "split": math, "connect_split": use_connect,
                "note": ("Real Stripe Checkout. Commission ledger is "
                         "written only on the verified webhook. "
                         + ("10% application fee splits to Magic of AI; "
                            "creator net goes to their connected account."
                            if use_connect else
                            "Gross settles to Magic of AI; 10% commission "
                            "retained and creator 90% net recorded payable "
                            "until Stripe Connect payout is configured."))}
    if not stripe_mock_enabled():
        raise HTTPException(status_code=503, detail=(
            "Payments are not configured; creator checkout is unavailable. "
            "No charge and no commission were recorded."))
    session_id = f"cs_mock_creator_{secrets.token_hex(10)}"
    return {"session_id": session_id,
            "checkout_url": f"https://checkout.stripe.com/mock/{session_id}",
            "split": math, "connect_split": False, "mock": True,
            "note": "Dev/test mock session only — no real charge. Use mock-confirm to simulate the verified webhook."}


@router.post("/creations/{creation_id}/checkout/{session_id}/mock-confirm")
def mock_confirm_sale(creation_id: str, session_id: str,
                      amount_cents: int,
                      user: m.User = Depends(get_current_user),
                      db: Session = Depends(get_db)):
    """Dev/test only: simulate verified webhook for a creator sale."""
    if not stripe_mock_enabled():
        raise HTTPException(status_code=403, detail=(
            "Mock confirmation is disabled outside explicit dev/test."))
    if not session_id.startswith("cs_mock_creator_"):
        raise HTTPException(status_code=422, detail="not a mock creator session")
    creator, creation = cc.find_creation(db, creation_id)
    if creator is None:
        raise HTTPException(status_code=404, detail="creation not found")
    entry, created = cc.record_sale(
        db, creator, creation_id, gross_cents=amount_cents,
        source_ref=f"stripe:{session_id}", status="collected",
        collection_path="magic_checkout_mock_webhook")
    return {"ledger_entry": entry, "created": created,
            "note": "Simulated verified webhook (dev/test only); retry is idempotent."}


@router.post("/creations/{creation_id}/external-revenue")
def external_revenue(creation_id: str, body: ExternalReportIn,
                     user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    """Creator reports revenue collected outside Magic of AI.

    It cannot be auto-taken; this creates the 10% due ledger entry.
    Pay it via /external-revenue/{ledger_id}/checkout.
    """
    try:
        entry, created = cc.report_external_revenue(
            db, user, creation_id, gross_cents=body.gross_cents,
            period=body.period, source_ref=body.source_ref)
    except LookupError:
        raise HTTPException(status_code=404, detail="creation not found")
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    return {"ledger_entry": entry, "created": created,
            "due_cents": entry["commission_cents"],
            "note": ("External revenue cannot be auto-taken. Pay the "
                     "10% due through Magic of AI commission checkout; "
                     "unpaid/unreported commission can suspend "
                     "publish/monetize privileges under the terms.")}


@router.post("/external-revenue/{ledger_id}/checkout")
def external_due_checkout(ledger_id: str,
                          user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    _, _, data = cc._row(db, user)
    entry = next((e for e in data.get("ledger") or []
                  if e.get("id") == ledger_id
                  and e.get("source") == "external_report"), None)
    if entry is None:
        raise HTTPException(status_code=404, detail="commission due entry not found")
    if entry.get("status") == "paid":
        return {"already_paid": True, "ledger_entry": entry}
    amount = int(entry.get("commission_cents") or 0)
    if amount <= 0:
        raise HTTPException(status_code=422, detail="no commission due")
    from core import stripe_client
    from core.brain_payment import stripe_configured
    if stripe_configured():
        try:
            session = stripe_client.create_commission_due_session(
                amount_cents=amount, ledger_id=ledger_id,
                creator_id=str(user.id), email=user.email,
                creation_name=str(entry.get("creation_name") or "creation"),
                success_url=settings.STRIPE_SUCCESS_URL.replace(
                    "/subscription/success", "/creator-commission?commission_paid=1"),
                cancel_url=settings.STRIPE_CANCEL_URL.replace(
                    "/subscription?canceled=1", "/creator-commission?canceled=1"))
        except (stripe_client.StripeError,
                stripe_client.StripeNotConfigured) as exc:
            raise HTTPException(status_code=502, detail=str(exc))
        return {"session_id": session["id"], "checkout_url": session["url"],
                "due_cents": amount,
                "note": "Real Stripe Checkout; due is marked paid only on the verified webhook."}
    if not stripe_mock_enabled():
        raise HTTPException(status_code=503, detail=(
            "Payments are not configured; commission checkout is unavailable. "
            "The due amount remains recorded."))
    session_id = f"cs_mock_commission_{secrets.token_hex(10)}"
    return {"session_id": session_id,
            "checkout_url": f"https://checkout.stripe.com/mock/{session_id}",
            "due_cents": amount, "mock": True,
            "note": "Dev/test mock session only — no real charge."}


@router.post("/external-revenue/{ledger_id}/mock-confirm")
def mock_confirm_due(ledger_id: str, session_id: str,
                     user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    if not stripe_mock_enabled():
        raise HTTPException(status_code=403, detail=(
            "Mock confirmation is disabled outside explicit dev/test."))
    if not session_id.startswith("cs_mock_commission_"):
        raise HTTPException(status_code=422, detail="not a mock commission session")
    entry, changed = cc.mark_external_due_paid(
        db, user, ledger_id, source_ref=f"stripe:{session_id}")
    if entry is None:
        raise HTTPException(status_code=404, detail="commission due entry not found")
    return {"ledger_entry": entry, "changed": changed}
