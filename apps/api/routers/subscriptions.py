"""Subscriptions — canonical six tiers ($5/$10/$20/$50/$70/$100).

- ``starter`` $5 · ``creator`` $10 · ``pro`` $20 · ``studio`` $50 ·
  ``universe`` $70/mo (EVERYTHING in the app + website)
- trial: 7-day free trial with EVERYTHING (same as Universe $70,
  15,000 credits), then the account locks until a subscription is paid
- ``owner`` (smokey420ai@gmail.com): free forever, everything unlocked,
  no payment method required, never passes through checkout.

REAL payments (Dec 10, 2026, credential-gated):
- Stripe: ``POST /subscriptions/checkout`` creates a REAL Checkout
  Session (mode=subscription, 7-day trial) when STRIPE_SECRET_KEY and
  the plan's Stripe Price ID (STRIPE_PRICE_STARTER / STRIPE_PRICE_CREATOR)
  are set. Mock checkout / unsigned webhook / mock portal exist ONLY
  under the explicit local/test flag STRIPE_MOCK_ENABLED=true in
  explicit local dev — impossible on Vercel/serverless/prod. In prod,
  missing Stripe config is an honest 503 (no mock session, no fake
  activation). ``POST /subscriptions/webhook`` verifies the
  Stripe-Signature with HMAC-SHA256 when STRIPE_WEBHOOK_SECRET is set,
  is idempotent by Stripe event id, and writes real charges to the
  ledger once. Webhook URL to register in Stripe:
  ``{API_BASE_URL}/subscriptions/webhook``.
  ``GET /subscriptions/portal`` creates a real Billing Portal session
  when a real Stripe subscription exists.
- Stripe only (owner direction Dec 16, 2026): the former second
  checkout provider was removed; non-Stripe providers are rejected.
  Payments settle daily into the Stripe business account; the
  business debit card ending 8365 spends from that account. Plan
  change / cancel / reactivate: ``POST /subscriptions/change-plan``,
  ``/cancel``, ``/reactivate`` (real Stripe subscriptions update in
  Stripe; stub/local rows update locally and say so).

NEVER complete a real charge during verification — creating a checkout
session is fine, completing a payment is not. Use Stripe test mode
(skr_test_...) if the owner supplies test credentials.
"""

from __future__ import annotations

import datetime as dt
import json
import secrets
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

import db_models as m

from core import keyforge as kf
from core import plans
from core import stripe_client
from core.brain_payment import stripe_configured
from core.config import settings
from core.deps import get_db, stripe_mock_enabled
from core.security import get_current_user
from schemas.subscriptions import (
    CheckoutIn,
    CheckoutOut,
    EntitlementsOut,
    PlanOut,
    PortalOut,
    SubscriptionMeOut,
    SubscriptionOut,
    WebhookIn,
    WebhookOut,
)

router = APIRouter(prefix="/subscriptions", tags=["subscriptions"])


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _plan_out(plan_id: str) -> PlanOut:
    return PlanOut(**plans.plan_out(plan_id))


def _stripe_not_configured_503(what: str) -> HTTPException:
    """Honest fail-closed response when Stripe config is missing
    outside explicit local/test mock mode. Nothing is charged,
    granted, or faked."""
    return HTTPException(
        status_code=503,
        detail=(
            f"Stripe {what} is not configured on this deployment — "
            "no charge was made and nothing was granted. "
            "(Mock Stripe exists only in explicit local/test mode.)"
        ),
    )


@router.get("/plans", response_model=list[PlanOut])
def list_plans():
    return [_plan_out(p) for p in plans.PURCHASABLE_PLAN_IDS]


@router.post("/checkout", response_model=CheckoutOut)
def checkout(payload: CheckoutIn, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    if plans.is_owner(user):
        raise HTTPException(
            status_code=400,
            detail="Owner account is free forever — no checkout or payment method required.",
        )
    plan = plans.plan_or_404(payload.plan)
    provider = (payload.provider or "stripe").lower()
    if provider != "stripe":
        raise HTTPException(
            status_code=400,
            detail="Stripe is the only payment provider — checkout is Stripe-only.")

    # --- Stripe (real when configured; mock ONLY under the explicit
    # local/test flag, otherwise honest 503 — never a fake session) --
    if not stripe_configured():
        if stripe_mock_enabled():
            return _checkout_stub(payload, plan, user, db)
        raise _stripe_not_configured_503("checkout")
    try:
        session = stripe_client.create_checkout_session(
            plan=plan["id"], user_id=str(user.id), email=user.email,
            success_url=payload.success_url, cancel_url=payload.cancel_url,
            trial_days=plan["trial_days"],
        )
    except stripe_client.StripeNotConfigured as exc:
        # Key present but the plan's Price ID is missing — honest 503
        # setup error, never a fake session.
        raise HTTPException(status_code=503, detail=str(exc))
    except stripe_client.StripeError as exc:
        raise HTTPException(status_code=502, detail=str(exc))
    sub = m.Subscription(
        user_id=user.id,
        plan=plan["id"],
        status="incomplete",  # becomes active when the webhook completes checkout
        trial_ends_at=user.trial_ends_at,
        price_paid=Decimal(plan["price_cents"]) / 100,
        stripe_subscription_id=session["id"],  # checkout session id until the webhook assigns sub_...
        provider="stripe",
        provider_subscription_id=None,
    )
    db.add(sub)
    db.add(m.PaymentEvent(
        user_id=user.id,
        subscription_id=None,
        event_type="checkout.session.created",
        provider="stripe",
        provider_event_id=session["id"],
        amount_cents=plan["price_cents"],
        currency=plan["currency"],
        status="received",
        payload={"plan": plan["id"], "stub": False, "checkout_session_id": session["id"]},
    ))
    db.commit()
    return CheckoutOut(
        session_id=session["id"],
        checkout_url=session["url"],
        payment_method_types=session.get("payment_method_types") or [],
        plan=_plan_out(plan["id"]),
        stub=False,
        note="Real Stripe Checkout Session (7-day trial) — completing it charges the plan price after the trial.",
    )


def _checkout_stub(payload: CheckoutIn, plan: dict, user: m.User, db: Session) -> CheckoutOut:
    """Honest mock stub — used ONLY under STRIPE_MOCK_ENABLED=true in
    explicit local dev (impossible on Vercel/serverless/prod). Never
    fakes a charge or a receipt."""
    session_id = f"cs_mock_{secrets.token_hex(12)}"
    sub = m.Subscription(
        user_id=user.id,
        plan=plan["id"],
        status="incomplete",  # STUB: becomes active when the webhook completes checkout
        trial_ends_at=user.trial_ends_at,
        price_paid=Decimal(plan["price_cents"]) / 100,
        stripe_subscription_id=session_id,  # mock checkout session id until webhook assigns sub_mock_…
        provider="stripe",
        provider_subscription_id=None,
    )
    db.add(sub)
    db.add(m.PaymentEvent(
        user_id=user.id,
        subscription_id=None,
        event_type="checkout.session.created",
        provider="stripe-stub",
        provider_event_id=session_id,
        amount_cents=plan["price_cents"],
        currency=plan["currency"],
        status="received",
        payload={"plan": plan["id"], "stub": True},
    ))
    db.commit()
    return CheckoutOut(
        session_id=session_id,
        checkout_url=f"https://checkout.stripe.com/mock/{session_id}",
        plan=_plan_out(plan["id"]),
        stub=True,
        note="STUB checkout — no real charge. Supply real Stripe keys to take real payments.",
    )


def _record_event_once(db: Session, *, user_id, subscription_id, event_type: str,
                       provider: str, provider_event_id: str | None, amount_cents: int | None,
                       currency: str = "USD", status: str = "received",
                       payload: dict | None = None) -> bool:
    """Insert a PaymentEvent once (idempotent by provider event id).
    Returns False when this event was already recorded."""
    if provider_event_id:
        existing = (db.query(m.PaymentEvent)
                    .filter(m.PaymentEvent.provider_event_id == provider_event_id,
                            m.PaymentEvent.event_type == event_type).first())
        if existing:
            return False
    db.add(m.PaymentEvent(
        user_id=user_id, subscription_id=subscription_id, event_type=event_type,
        provider=provider, provider_event_id=provider_event_id,
        amount_cents=amount_cents, currency=currency, status=status,
        payload=payload or {},
    ))
    return True


def _find_subscription(db: Session, *, session_id: str | None = None,
                       subscription_id: str | None = None) -> m.Subscription | None:
    if subscription_id:
        sub = (db.query(m.Subscription)
               .filter(m.Subscription.provider_subscription_id == subscription_id).first())
        if sub:
            return sub
        sub = (db.query(m.Subscription)
               .filter(m.Subscription.stripe_subscription_id == subscription_id).first())
        if sub:
            return sub
    if session_id:
        return (db.query(m.Subscription)
                .filter(m.Subscription.stripe_subscription_id == session_id)
                .order_by(m.Subscription.created_at.desc()).first())
    return None


@router.post("/webhook", response_model=WebhookOut)
async def webhook(request: Request, db: Session = Depends(get_db)):
    """Stripe webhook. When STRIPE_WEBHOOK_SECRET is configured, the
    Stripe-Signature header is REQUIRED and verified with HMAC-SHA256;
    events are idempotent by Stripe event id and real charges are written
    to the ledger once. Unsigned stub events are accepted ONLY under
    STRIPE_MOCK_ENABLED=true in explicit local dev; anywhere else a
    missing webhook secret is an honest 503 and nothing is activated.

    Webhook URL to register in Stripe: ``{API_BASE_URL}/subscriptions/webhook``.
    """
    raw = await request.body()
    if stripe_client.webhook_secret_configured():
        sig = request.headers.get("Stripe-Signature")
        if not sig or not stripe_client.verify_webhook_signature(raw, sig):
            raise HTTPException(status_code=400, detail="Invalid or missing Stripe-Signature header")
        try:
            event = json.loads(raw.decode())
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid JSON body")
        return _handle_real_stripe_event(db, event)
    if not stripe_mock_enabled():
        raise _stripe_not_configured_503("webhook")
    # --- stub path (explicit local/test mock only) ----------------------
    try:
        payload = WebhookIn.model_validate_json(raw)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid JSON body")
    return _handle_stub_event(db, payload)


def _handle_real_stripe_event(db: Session, event: dict) -> WebhookOut:
    event_id = event.get("id")
    event_type = event.get("type", "")
    obj = (event.get("data") or {}).get("object") or {}
    # Idempotency: a Stripe event id already recorded is a duplicate.
    if event_id and (db.query(m.PaymentEvent)
                    .filter(m.PaymentEvent.provider_event_id == event_id).first()):
        return WebhookOut(stub=False, type=event_type, handled=True,
                          detail="Duplicate event — already processed.")
    handled, detail = False, ""
    if event_type == "checkout.session.completed":
        session_id = obj.get("id")
        _meta = obj.get("metadata") or {}
        if _meta.get("kind") == "credit_pack":
            # Purchased credits: grant ONLY here, on the verified
            # webhook, idempotent per session. No-refund policy.
            from core import credits as _credits
            from core.ids import as_uuid as _as_uuid
            try:
                _uid = _as_uuid(_meta.get("user_id") or obj.get("client_reference_id"))
            except Exception:
                _uid = None
            _n = int(_meta.get("credits") or 0)
            granted = bool(_uid and _n > 0 and session_id
                           and _credits.grant_purchased(db, _uid, _n, session_id))
            _pm = stripe_client.payment_method_type_for_session(obj)
            if granted and isinstance(obj.get("amount_total"), int):
                db.add(m.LedgerEntry(
                    kind="credit_pack", amount_cents=obj["amount_total"],
                    currency="USD",
                    description=f"Credit pack {_n} credits via {_pm or 'stripe'}"
                                " — settles to owner earnings pile",
                    status="settled"))
            _record_event_once(
                db, user_id=_uid, subscription_id=None, event_type=event_type,
                provider="stripe", provider_event_id=event_id,
                amount_cents=obj.get("amount_total") if isinstance(obj.get("amount_total"), int) else None,
                payload={"stub": False, "kind": "credit_pack", "credits": _n,
                         "granted": granted, "session_id": session_id,
                         "payment_method": _pm,
                         "settles_to": "owner_earnings_pile"})
            db.commit()
            if granted:
                from core import notifications as _notify
                _notify.notify(db, _uid, type="billing",
                               title=f"{_n:,} credits added",
                               body="Your purchased credit pack has been "
                                    "granted and is ready to spend.")
            return WebhookOut(stub=False, type=event_type, handled=True,
                              detail=f"Credit pack {'granted' if granted else 'already granted'}: {_n} credits.")
        if _meta.get("kind") == "marketplace":
            from core.ids import as_uuid as _as_uuid2
            order = None
            try:
                order = db.get(m.Order, _as_uuid2(_meta.get("order_id")))
            except Exception:
                order = None
            completed = False
            if order is not None and order.status != "completed":
                order.status = "completed"
                from decimal import Decimal as _Dec
                db.add(m.LedgerEntry(
                    kind="marketplace",
                    amount_cents=int((order.total or _Dec("0")) * 100),
                    currency=order.currency,
                    description=f"Marketplace order {order.id} via "
                                f"{stripe_client.payment_method_type_for_session(obj) or 'stripe'}"
                                " — settles to owner earnings pile",
                    status="settled"))
                completed = True
            _pm_mkt = stripe_client.payment_method_type_for_session(obj)
            _record_event_once(
                db, user_id=order.user_id if order else None, subscription_id=None,
                event_type=event_type, provider="stripe",
                provider_event_id=event_id,
                amount_cents=obj.get("amount_total") if isinstance(obj.get("amount_total"), int) else None,
                payload={"stub": False, "kind": "marketplace",
                         "order_id": _meta.get("order_id"), "completed": completed,
                         "payment_method": _pm_mkt,
                         "settles_to": "owner_earnings_pile"})
            db.commit()
            return WebhookOut(stub=False, type=event_type, handled=True,
                              detail="Marketplace order completed; revenue to owner earnings.")
        if _meta.get("kind") in ("creator_sale", "creator_commission_due"):
            # Creator commission (Dec 23, 2026): 10% to Magic of AI.
            # Ledger/due updates only here, on verified webhook,
            # idempotent per Stripe session (record_sale source_ref).
            from core import creator_commission as _cc
            from core.ids import as_uuid as _as_uuid3
            try:
                _creator_id = _as_uuid3(_meta.get("creator_id"))
            except Exception:
                _creator_id = None
            _creator = db.get(m.User, _creator_id) if _creator_id else None
            _handled_cc = False
            _detail_cc = "Creator commission event recorded; no matching creator."
            if _creator is not None and _meta.get("kind") == "creator_sale":
                _gross = int(_meta.get("gross_cents") or obj.get("amount_subtotal") or 0)
                _tax = int(((obj.get("total_details") or {}).get("amount_tax") or 0))
                try:
                    _entry, _created = _cc.record_sale(
                        db, _creator, str(_meta.get("creation_id") or ""),
                        gross_cents=_gross,
                        source_ref=f"stripe:{session_id}",
                        tax_cents=_tax, status="collected",
                        collection_path=("stripe_connect_application_fee"
                                         if _meta.get("connect_split") == "true"
                                         else "magic_checkout_platform_ledger"))
                    _handled_cc = True
                    _detail_cc = (f"Creator sale recorded: 10% commission "
                                  f"{_entry['commission_cents']} cents to Magic of AI, "
                                  f"creator net payable {_entry['creator_net_cents']} cents"
                                  f"{'' if _created else ' (duplicate webhook, already recorded)'}.")
                    if _created and _entry["commission_cents"] > 0:
                        db.add(m.LedgerEntry(
                            kind="creator_commission",
                            amount_cents=_entry["commission_cents"],
                            currency="USD",
                            description=(f"10% creator commission: {_entry.get('creation_name')} "
                                         f"— settles to owner earnings pile"),
                            status="settled"))
                        db.commit()
                except LookupError:
                    _detail_cc = "Creator sale webhook: creation not found; recorded only."
            elif _creator is not None:
                _entry, _changed = _cc.mark_external_due_paid(
                    db, _creator, str(_meta.get("ledger_id") or ""),
                    source_ref=f"stripe:{session_id}")
                _handled_cc = _entry is not None
                if _entry is not None:
                    _detail_cc = (f"External-revenue commission paid: "
                                  f"{_entry['commission_cents']} cents to Magic of AI"
                                  f"{'' if _changed else ' (already paid)'}.")
                    if _changed and _entry["commission_cents"] > 0:
                        db.add(m.LedgerEntry(
                            kind="creator_commission",
                            amount_cents=_entry["commission_cents"],
                            currency="USD",
                            description=(f"10% external-revenue commission: "
                                         f"{_entry.get('creation_name')} "
                                         f"— settles to owner earnings pile"),
                            status="settled"))
                        db.commit()
            _record_event_once(
                db, user_id=_creator_id, subscription_id=None,
                event_type=event_type, provider="stripe",
                provider_event_id=event_id,
                amount_cents=obj.get("amount_total") if isinstance(obj.get("amount_total"), int) else None,
                payload={"stub": False, "kind": _meta.get("kind"),
                         "session_id": session_id, "handled": _handled_cc,
                         "settles_to": "owner_earnings_pile"})
            db.commit()
            return WebhookOut(stub=False, type=event_type, handled=True,
                              detail=_detail_cc)
        sub = _find_subscription(db, session_id=session_id)
        plan_id = (obj.get("metadata") or {}).get("plan")
        amount_total = obj.get("amount_total")
        if sub:
            if plan_id in plans.PLANS:
                sub.plan = plan_id
            sub.status = "active"
            stripe_sub = obj.get("subscription")
            if stripe_sub:
                sub.stripe_subscription_id = stripe_sub
                sub.provider_subscription_id = stripe_sub
                sub.provider = "stripe"
            db.commit()
            _record_event_once(
                db, user_id=sub.user_id, subscription_id=sub.id,
                event_type=event_type, provider="stripe", provider_event_id=event_id,
                amount_cents=amount_total if isinstance(amount_total, int) else int((sub.price_paid or Decimal(0)) * 100),
                payload={"stub": False, "plan": sub.plan, "session_id": session_id,
                         "payment_method": stripe_client.payment_method_type_for_session(obj),
                         "settles_to": "owner_earnings_pile"},
            )
            if isinstance(amount_total, int) and amount_total > 0:
                db.add(m.Invoice(
                    user_id=sub.user_id,
                    invoice_number=f"INV-{secrets.token_hex(4).upper()}",
                    description=f"{plans.PLANS[sub.plan]['name']} — first payment",
                    amount=Decimal(amount_total) / 100,
                    currency="USD", status="paid",
                ))
                db.add(m.LedgerEntry(
                    kind="subscription", amount_cents=amount_total, currency="USD",
                    description=f"Stripe checkout completed via "
                                f"{stripe_client.payment_method_type_for_session(obj) or 'stripe'}: "
                                f"{plans.PLANS[sub.plan]['name']} — {sub.user_id}"
                                " — settles to owner earnings pile",
                    status="settled",
                ))
            db.commit()
            handled, detail = True, f"Subscription {sub.id} activated."
            from core import credits as _credits2
            from core import notifications as _notify2
            _monthly = _credits2.MONTHLY_CREDITS.get(sub.plan, 0)
            _notify2.notify(
                db, sub.user_id, type="billing",
                title=f"{plans.PLANS[sub.plan]['name']} plan active",
                body=(f"Your subscription is active"
                      + (f" with {_monthly:,} free credits every month."
                         if _monthly else ".")))
        else:
            _record_event_once(
                db, user_id=None, subscription_id=None, event_type=event_type,
                provider="stripe", provider_event_id=event_id, amount_cents=None,
                payload={"stub": False, "unmatched": True},
            )
            db.commit()
            detail = "No matching checkout session; event recorded only."
    elif event_type == "customer.subscription.deleted":
        sub = _find_subscription(db, subscription_id=obj.get("id"))
        if sub:
            sub.status = "canceled"
            db.commit()
            _record_event_once(db, user_id=sub.user_id, subscription_id=sub.id,
                               event_type=event_type, provider="stripe",
                               provider_event_id=event_id, amount_cents=None)
            db.commit()
            handled, detail = True, f"Subscription {sub.id} canceled."
        else:
            # Record unmatched events too, so a retried delivery is
            # recognised as a duplicate instead of re-processed.
            _record_event_once(db, user_id=None, subscription_id=None,
                               event_type=event_type, provider="stripe",
                               provider_event_id=event_id, amount_cents=None,
                               payload={"stub": False, "unmatched": True})
            db.commit()
            detail = "No matching subscription."
    elif event_type == "customer.subscription.updated":
        # Stripe state machine sync (Dec 23, 2026 lapse lockout):
        # active/trialing/past_due/canceled/unpaid/incomplete* mirror
        # into our row; plans.get_user_tier enforces period-end lock.
        sub = _find_subscription(db, subscription_id=obj.get("id"))
        new_status = obj.get("status")
        if sub and new_status in ("active", "trialing", "past_due",
                                  "canceled", "unpaid", "incomplete",
                                  "incomplete_expired", "paused"):
            sub.status = "past_due" if new_status == "paused" else new_status
            db.commit()
            _record_event_once(db, user_id=sub.user_id, subscription_id=sub.id,
                               event_type=event_type, provider="stripe",
                               provider_event_id=event_id, amount_cents=None,
                               payload={"stub": False, "status": sub.status})
            db.commit()
            handled, detail = True, f"Subscription {sub.id} status -> {sub.status}."
        else:
            _record_event_once(db, user_id=None, subscription_id=None,
                               event_type=event_type, provider="stripe",
                               provider_event_id=event_id, amount_cents=None,
                               payload={"stub": False, "unmatched": True})
            db.commit()
            detail = "No matching subscription or unknown status."
    elif event_type == "invoice.payment_failed":
        sub = _find_subscription(db, subscription_id=obj.get("subscription"))
        if sub:
            sub.status = "past_due"
            db.commit()
            _record_event_once(db, user_id=sub.user_id, subscription_id=sub.id,
                               event_type=event_type, provider="stripe",
                               provider_event_id=event_id,
                               amount_cents=obj.get("amount_due"),
                               payload={"stub": False})
            db.commit()
            handled, detail = True, f"Subscription {sub.id} marked past_due."
        else:
            _record_event_once(db, user_id=None, subscription_id=None,
                               event_type=event_type, provider="stripe",
                               provider_event_id=event_id, amount_cents=None,
                               payload={"stub": False, "unmatched": True})
            db.commit()
            detail = "No matching subscription."
    elif event_type == "invoice.paid":
        sub = _find_subscription(db, subscription_id=obj.get("subscription"))
        amount_paid = obj.get("amount_paid")
        if sub and isinstance(amount_paid, int) and amount_paid > 0:
            sub.status = "active"  # renewal paid: unlock immediately
            db.commit()
            _record_event_once(db, user_id=sub.user_id, subscription_id=sub.id,
                               event_type=event_type, provider="stripe",
                               provider_event_id=event_id, amount_cents=amount_paid)
            db.add(m.Invoice(
                user_id=sub.user_id,
                invoice_number=f"INV-{secrets.token_hex(4).upper()}",
                description=f"{plans.PLANS[sub.plan]['name']} — monthly payment",
                amount=Decimal(amount_paid) / 100, currency="USD", status="paid",
            ))
            db.add(m.LedgerEntry(
                kind="subscription", amount_cents=amount_paid, currency="USD",
                description=f"Stripe invoice paid: {plans.PLANS[sub.plan]['name']} — {sub.user_id}",
                status="settled",
            ))
            db.commit()
            handled, detail = True, f"Invoice paid for subscription {sub.id}."
        else:
            _record_event_once(db, user_id=None, subscription_id=None,
                               event_type=event_type, provider="stripe",
                               provider_event_id=event_id, amount_cents=None,
                               payload={"stub": False, "unmatched": True})
            db.commit()
            detail = "No matching subscription or no amount paid."
    else:
        _record_event_once(db, user_id=None, subscription_id=None,
                           event_type=event_type, provider="stripe",
                           provider_event_id=event_id, amount_cents=None,
                           payload={"stub": False, "data": obj})
        db.commit()
        detail = f"Event type '{event_type}' recorded; no action taken."
    return WebhookOut(stub=False, type=event_type, handled=handled, detail=detail)


def _handle_stub_event(db: Session, payload: WebhookIn) -> WebhookOut:
    """Stub webhook handling. Used only under the explicit local/test
    mock flag when no webhook secret is set — never in prod."""
    data = payload.data or {}
    handled = False
    detail = ""

    if payload.type == "checkout.session.completed":
        session_id = data.get("session_id") or data.get("checkout_session_id")
        plan_id = data.get("plan")
        sub = None
        if session_id:
            sub = db.query(m.Subscription).filter(
                m.Subscription.stripe_subscription_id == session_id
            ).order_by(m.Subscription.created_at.desc()).first()
        if sub:
            if plan_id in plans.PLANS:
                sub.plan = plan_id
            sub.status = "active"
            sub.stripe_subscription_id = f"sub_mock_{secrets.token_hex(8)}"
            db.add(m.PaymentEvent(
                user_id=sub.user_id, subscription_id=sub.id,
                event_type=payload.type, provider="stripe-stub",
                provider_event_id=session_id, amount_cents=int((sub.price_paid or Decimal(0)) * 100),
                currency="USD", status="received", payload={"stub": True, "plan": sub.plan},
            ))
            db.add(m.Invoice(
                user_id=sub.user_id,
                invoice_number=f"INV-{secrets.token_hex(4).upper()}",
                description=f"{plans.PLANS[sub.plan]['name']} — first payment (STUB)",
                amount=sub.price_paid or Decimal(0),
                currency="USD", status="paid",
            ))
            db.commit()
            handled = True
            detail = f"Subscription {sub.id} activated (STUB)."
        else:
            detail = "No matching checkout session; event recorded only."
            db.add(m.PaymentEvent(
                user_id=None, event_type=payload.type, provider="stripe-stub",
                provider_event_id=session_id, status="received",
                payload={"stub": True, "unmatched": True},
            ))
            db.commit()
    elif payload.type == "customer.subscription.deleted":
        sub_id = data.get("subscription_id")
        sub = db.get(m.Subscription, _as_uuid_or_none(sub_id)) if sub_id else None
        if sub is None and sub_id:
            sub = db.query(m.Subscription).filter(m.Subscription.stripe_subscription_id == sub_id).first()
        if sub:
            sub.status = "canceled"
            db.commit()
            handled = True
            detail = f"Subscription {sub.id} canceled."
        else:
            detail = "No matching subscription."
    elif payload.type == "invoice.payment_failed":
        sub_id = data.get("subscription_id")
        sub = None
        if sub_id:
            sub = db.query(m.Subscription).filter(m.Subscription.stripe_subscription_id == sub_id).first()
        if sub:
            sub.status = "past_due"
            db.add(m.PaymentEvent(
                user_id=sub.user_id, subscription_id=sub.id,
                event_type=payload.type, provider="stripe-stub",
                provider_event_id=data.get("invoice_id"), status="received",
                payload={"stub": True},
            ))
            db.commit()
            handled = True
            detail = f"Subscription {sub.id} marked past_due."
        else:
            detail = "No matching subscription."
    else:
        db.add(m.PaymentEvent(
            user_id=None, event_type=payload.type, provider="stripe-stub",
            status="received", payload={"stub": True, "data": data},
        ))
        db.commit()
        detail = f"Event type '{payload.type}' recorded; no action taken."

    return WebhookOut(stub=True, type=payload.type, handled=handled, detail=detail)


def _as_uuid_or_none(value: str | None):
    if not value:
        return None
    try:
        from core.ids import as_uuid

        return as_uuid(value)
    except ValueError:
        return None


@router.get("/me", response_model=SubscriptionMeOut)
def get_me(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    ent = plans.entitlements_for(db, user)
    sub = plans.effective_subscription(db, user)  # v40: granting row, not abandoned checkout
    return SubscriptionMeOut(
        plan=ent["plan"],
        tier=ent["tier"],
        status=ent["status"],
        trial_active=ent["trial_active"],
        trial_ends_at=ent["trial_ends_at"],
        subscription_id=sub.id if sub else None,
        entitlements=ent,
    )


def _real_stripe_sub_id(sub: m.Subscription | None) -> str | None:
    sid = (sub.stripe_subscription_id or "") if sub else ""
    return sid if sid.startswith("sub_") and not sid.startswith("sub_mock_") else None


@router.post("/cancel", response_model=SubscriptionOut | None)
def cancel(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Cancel: a real Stripe subscription is set to cancel at period
    end in Stripe (access continues until then, auto_renew=False);
    a stub/local row cancels locally. Never fakes a Stripe cancel."""
    if plans.is_owner(user):
        raise HTTPException(status_code=400, detail="Owner account has no paid subscription to cancel.")
    sub = plans.effective_subscription(db, user)  # v40: granting row, not abandoned checkout
    if sub and sub.status in ("trialing", "active", "past_due", "incomplete"):
        sid = _real_stripe_sub_id(sub)
        if sid and stripe_configured():
            try:
                stripe_client.update_subscription(sid, cancel_at_period_end=True)
            except stripe_client.StripeNotConfigured as exc:
                raise HTTPException(status_code=503, detail=str(exc))
            except stripe_client.StripeError as exc:
                raise HTTPException(status_code=502, detail=str(exc))
            sub.auto_renew = False  # cancels at period end; still active
        elif sid and not stripe_mock_enabled():
            # A real Stripe subscription exists but Stripe is not
            # configured here: canceling only the local row would
            # leave real billing running. Fail closed, honestly.
            raise _stripe_not_configured_503("cancellation")
        else:
            sub.status = "canceled"
            sub.auto_renew = False
        db.commit()
        db.refresh(sub)
        return SubscriptionOut.model_validate(sub)
    return None


@router.post("/reactivate", response_model=SubscriptionOut | None)
def reactivate(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Undo a cancellation: real Stripe subscriptions get
    cancel_at_period_end=False in Stripe; stub/local canceled rows
    return to active. A subscription Stripe already ended cannot be
    reactivated — checkout again (honest 400)."""
    if plans.is_owner(user):
        raise HTTPException(status_code=400, detail="Owner account is free forever — nothing to reactivate.")
    sub = plans.effective_subscription(db, user)  # v40: granting row, not abandoned checkout
    if sub is None:
        raise HTTPException(status_code=400, detail="No subscription to reactivate — pick a plan first.")
    sid = _real_stripe_sub_id(sub)
    if sid and stripe_configured():
        try:
            updated = stripe_client.update_subscription(sid, cancel_at_period_end=False)
        except stripe_client.StripeNotConfigured as exc:
            raise HTTPException(status_code=503, detail=str(exc))
        except stripe_client.StripeError as exc:
            raise HTTPException(status_code=502, detail=str(exc))
        if updated.get("status") in ("canceled", "incomplete_expired"):
            raise HTTPException(
                status_code=400,
                detail="This Stripe subscription already ended — start a new checkout to resubscribe.")
        sub.status = "active"
        sub.auto_renew = True
    elif not stripe_mock_enabled():
        # No real Stripe subscription to reactivate: reactivating a
        # local/mock row outside explicit local/test mock mode would
        # grant a paid plan with no payment. Fail closed.
        raise HTTPException(
            status_code=503,
            detail="No real Stripe subscription to reactivate — "
                   "start a Stripe checkout to subscribe.")
    elif sub.status == "canceled" or not sub.auto_renew:
        sub.status = "active"
        sub.auto_renew = True
    db.commit()
    db.refresh(sub)
    return SubscriptionOut.model_validate(sub)


class ChangePlanIn(CheckoutIn):
    pass


@router.post("/change-plan", response_model=SubscriptionOut)
def change_plan(payload: ChangePlanIn, user: m.User = Depends(get_current_user),
                db: Session = Depends(get_db)):
    """Switch Starter <-> Creator. Real Stripe subscriptions are
    re-priced in Stripe to the existing Price ID (prorated, no new
    prices); stub/local rows switch locally. Entitlements follow the
    new plan immediately. No active subscription -> use checkout."""
    if plans.is_owner(user):
        raise HTTPException(status_code=400, detail="Owner account is free forever — no plan to change.")
    plan = plans.plan_or_404(payload.plan)
    sub = plans.effective_subscription(db, user)  # v40: granting row, not abandoned checkout
    if sub is None or sub.status not in ("active", "trialing", "past_due"):
        raise HTTPException(status_code=400, detail="No active subscription — start checkout to subscribe.")
    if sub.plan == plan["id"]:
        raise HTTPException(status_code=400, detail=f"Already on the {plan['name']} plan.")
    sid = _real_stripe_sub_id(sub)
    if sid and stripe_configured():
        try:
            stripe_client.update_subscription(sid, new_plan=plan["id"])
        except stripe_client.StripeNotConfigured as exc:
            raise HTTPException(status_code=503, detail=str(exc))
        except stripe_client.StripeError as exc:
            raise HTTPException(status_code=502, detail=str(exc))
    elif not stripe_mock_enabled():
        # Changing a local/mock row outside explicit local/test mock
        # mode would grant the new plan with no Stripe payment.
        raise HTTPException(
            status_code=503,
            detail="No real Stripe subscription to change — "
                   "start a Stripe checkout to subscribe.")
    sub.plan = plan["id"]
    sub.price_paid = Decimal(plan["price_cents"]) / 100
    db.commit()
    db.refresh(sub)
    return SubscriptionOut.model_validate(sub)


@router.get("/portal", response_model=PortalOut)
def portal(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    if stripe_configured():
        sub = plans.effective_subscription(db, user)  # v40: granting row, not abandoned checkout
        stripe_sub_id = _real_stripe_sub_id(sub)
        if stripe_sub_id:
            try:
                stripe_sub = stripe_client.get_subscription(stripe_sub_id)
                customer_id = stripe_sub.get("customer")
                if customer_id:
                    session = stripe_client.create_portal_session(
                        customer_id=customer_id,
                        return_url=settings.STRIPE_CANCEL_URL,
                    )
                    return PortalOut(portal_url=session["url"], stub=False,
                                     note="Real Stripe Billing Portal.")
            except stripe_client.StripeNotConfigured as exc:
                raise HTTPException(status_code=503, detail=str(exc))
            except stripe_client.StripeError as exc:
                raise HTTPException(status_code=502, detail=str(exc))
        raise HTTPException(
            status_code=400,
            detail="No real Stripe subscription to manage yet — complete a real checkout first.",
        )
    if not stripe_mock_enabled():
        raise _stripe_not_configured_503("billing portal")
    token = secrets.token_hex(8)
    return PortalOut(portal_url=f"https://billing.stripe.com/mock/{user.id}/{token}")


@router.get("/entitlements", response_model=EntitlementsOut)
def entitlements(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    ent = plans.entitlements_for(db, user)
    return EntitlementsOut(**ent)
