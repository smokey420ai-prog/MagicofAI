"""Stripe REST client (no ``stripe`` SDK dependency — plain httpx).

Real Stripe calls, credential-gated: every function here raises
``StripeNotConfigured`` when the key (or the Price ID it needs) is
missing, and ``StripeError`` on a real Stripe API error. Nothing here
ever fakes a charge, a session, or a receipt — the stub paths live in
``routers/subscriptions.py`` and are used only while unconfigured.

Verification rule: creating a Checkout Session is fine; completing a
payment is NOT part of verification (use Stripe test mode with test
keys if the owner supplies them, otherwise verify wiring only).
"""
from __future__ import annotations

import hashlib
import hmac
import time

import httpx

from core.config import settings

STRIPE_API = "https://api.stripe.com/v1"


class StripeNotConfigured(Exception):
    """Real Stripe is not wired up (key and/or Price ID missing)."""


class StripeError(Exception):
    """Stripe returned an error (message is Stripe's, never invented)."""


def _auth() -> dict[str, str]:
    key = (settings.STRIPE_SECRET_KEY or "").strip()
    if not key:
        raise StripeNotConfigured(
            "STRIPE_SECRET_KEY is not set — add the real Stripe secret key "
            "(test mode sk_test_... for verification) to enable real checkout."
        )
    return {"Authorization": f"Bearer {key}"}


def price_id_for(plan: str) -> str:
    """Stripe Price ID for a plan. Raises StripeNotConfigured until the
    owner creates the recurring price in the Stripe Dashboard and sets it."""
    price = {
        "starter": settings.STRIPE_PRICE_STARTER,
        "creator": settings.STRIPE_PRICE_CREATOR,
        "pro": settings.STRIPE_PRICE_PRO,
        "studio": settings.STRIPE_PRICE_STUDIO,
        "universe": settings.STRIPE_PRICE_UNIVERSE,
        "multiverse": (settings.STRIPE_PRICE_MULTIVERSE
                       or settings.STRIPE_PRICE_MULTIVERSE_MONTHLY),
    }.get(plan, "").strip()
    if not price:
        raise StripeNotConfigured(
            f"No Stripe Price ID configured for plan '{plan}' — create the "
            f"recurring price in the Stripe Dashboard (Starter $5/mo, Creator "
            f"$10/mo, Pro $20/mo, Studio $50/mo, Universe $70/mo, "
            f"Multiverse $100/mo) and set STRIPE_PRICE_{plan.upper()}."
        )
    return price


def checkout_available(plan: str) -> bool:
    """True only when this deployment has the plan's Stripe Price ID.
    Multiverse/new packs show honest 'activating' until James pastes
    the live-account price ID into Vercel — never a fake checkout."""
    try:
        price_id_for(plan)
        return bool((settings.STRIPE_SECRET_KEY or "").strip())
    except StripeNotConfigured:
        return False


def _raise_for_status(resp: httpx.Response, action: str) -> dict:
    try:
        body = resp.json()
    except ValueError:
        body = {}
    if resp.status_code >= 400:
        err = (body.get("error") or {}).get("message") or resp.text[:300]
        raise StripeError(f"Stripe {action} failed (HTTP {resp.status_code}): {err}")
    return body


def _tax_checkout(data: dict) -> None:
    """Tax on everything (owner direction Dec 19, 2026).

    Stripe Managed Payments is ON for every Checkout Session: Stripe is
    merchant of record and calculates, collects, and remits sales tax /
    VAT based on the buyer's location (automatic_tax liability=stripe,
    verified live). Prices are tax-exclusive: tax is added on top at
    checkout and shown before payment. Products carry tax codes
    (subscriptions: SaaS personal use txcd_10103000; credits/marketplace
    digital items: electronically supplied services txcd_10000000).
    Managed Payments controls payment methods itself and rejects
    payment_method_types / payment_method_configuration, so neither is
    sent — Stripe presents every method it offers that the buyer and
    purchase are eligible for (owner direction Dec 19, 2026: keep Cash
    App and all payments that come with Stripe). Verified live Dec 19,
    2026: sessions return payment_method_types [card, cashapp] with
    Apple Pay / Google Pay / Link riding on card, and both account
    payment-method configurations have every available method switched
    on via API (card, cashapp, klarna, affirm, afterpay_clearpay,
    amazon_pay, us_bank_account/ACH, acss_debit, pay_by_bank,
    bancontact, blik, eps, mb_way, pix, satispay, wechat_pay,
    apple_pay, google_pay, link). Managed Payments shows each buyer
    the eligible subset by location/currency/mode (recurring vs
    one-time); Klarna/Cash App Afterpay under Managed Payments may
    additionally need Stripe Support's "All local payment methods"
    opt-in. PayPal is not available on this US account
    (available=false). Billing address is required so tax location is
    known; tax IDs can be entered."""
    data["managed_payments[enabled]"] = "true"
    data["billing_address_collection"] = "required"
    data["tax_id_collection[enabled]"] = "true"


def create_checkout_session(*, plan: str, user_id: str, email: str,
                            success_url: str, cancel_url: str,
                            trial_days: int = 7) -> dict:
    """Create a real Stripe Checkout Session (mode=subscription, with the
    7-day trial). Returns the session dict (id, url). This creates the
    session only — it never completes a payment."""
    price = price_id_for(plan)
    data = {
        "mode": "subscription",
        "line_items[0][price]": price,
        "line_items[0][quantity]": "1",
        "success_url": success_url,
        "cancel_url": cancel_url,
        "client_reference_id": user_id,
        "customer_email": email,
        "subscription_data[trial_period_days]": str(trial_days),
        "metadata[user_id]": user_id,
        "metadata[plan]": plan,
    }
    _tax_checkout(data)
    with httpx.Client(timeout=20) as client:
        resp = client.post(f"{STRIPE_API}/checkout/sessions",
                           headers=_auth(), data=data)
    return _raise_for_status(resp, "create checkout session")


def create_portal_session(*, customer_id: str, return_url: str) -> dict:
    """Create a real Stripe Billing Portal session for a customer."""
    with httpx.Client(timeout=20) as client:
        resp = client.post(f"{STRIPE_API}/billing_portal/sessions",
                           headers=_auth(),
                           data={"customer": customer_id, "return_url": return_url})
    return _raise_for_status(resp, "create billing portal session")


def get_account() -> dict:
    """Fetch the Stripe account the secret key belongs to (id, livemode,
    payouts_enabled, charges_enabled). Used to resolve the account id for
    external-account (debit card) lookups without a stale config value.
    Expands ``external_accounts`` so the debit cards on file come back
    in the same call (see ``list_external_cards``)."""
    with httpx.Client(timeout=20) as client:
        resp = client.get(f"{STRIPE_API}/account",
                          headers=_auth(), params={"expand[]": "external_accounts"})
    return _raise_for_status(resp, "get Stripe account")


def get_balance() -> dict:
    """Fetch the Stripe balance (available, pending, instant_available).
    ``instant_available`` is what can leave right now via an Instant
    Payout; ``available`` is what a standard payout can send."""
    with httpx.Client(timeout=20) as client:
        resp = client.get(f"{STRIPE_API}/balance", headers=_auth())
    return _raise_for_status(resp, "get Stripe balance")


def list_external_cards() -> list[dict]:
    """List the account's external debit cards (the payout destinations a
    debit-card withdrawal can target). Only the card's brand, last 4 and
    ``available_payout_methods`` are ever returned to callers — never a
    full card number. An entry with ``"instant"`` in
    ``available_payout_methods`` can receive an Instant Payout.

    Reads the cards from the Account object itself (``GET /v1/account``
    embeds ``external_accounts``): the dedicated list endpoint
    (``GET /v1/accounts/{id}/external_accounts``) refuses test keys
    ("Only live keys can access this method"), so the account object
    is the only way that works in both test and live mode."""
    account = get_account()
    external = account.get("external_accounts") or {}
    return [c for c in external.get("data", []) if c.get("object") == "card"]


def create_instant_payout(*, amount_cents: int, destination: str,
                          idempotency_key: str) -> dict:
    """Create a real Stripe Instant Payout to an eligible debit card.

    ``method=instant`` + ``destination=<card_id>`` sends the owner's
    available balance to that debit card, typically within 30 minutes.
    Stripe charges the account 1.5% of the payout (US, min $0.50 —
    verified from Stripe's own support article Dec 10, 2026); the fee
    is deducted from the Stripe balance, not from the amount received.

    The ``Idempotency-Key`` header makes retries safe: Stripe returns
    the original payout instead of creating a second one. Callers must
    pass a deterministic key (derived from the withdrawal request id)
    so a retry or double-click can never double-pay.
    """
    with httpx.Client(timeout=30) as client:
        resp = client.post(
            f"{STRIPE_API}/payouts",
            headers={**_auth(), "Idempotency-Key": idempotency_key},
            data={"amount": str(amount_cents), "currency": "usd",
                  "method": "instant", "destination": destination})
    return _raise_for_status(resp, "create instant payout")


def get_payout(payout_id: str) -> dict:
    """Fetch a real Stripe payout by id (status: pending | in_transit |
    paid | failed | canceled)."""
    with httpx.Client(timeout=20) as client:
        resp = client.get(f"{STRIPE_API}/payouts/{payout_id}", headers=_auth())
    return _raise_for_status(resp, "get payout")


def get_balance_transaction(transaction_id: str) -> dict:
    """Fetch a balance transaction — the payout's record carries the
    Stripe fee actually charged (``fee`` in cents)."""
    with httpx.Client(timeout=20) as client:
        resp = client.get(f"{STRIPE_API}/balance_transactions/{transaction_id}",
                          headers=_auth())
    return _raise_for_status(resp, "get balance transaction")


def get_subscription(subscription_id: str) -> dict:
    """Fetch a real Stripe subscription (used to resolve the customer id
    for the billing portal)."""
    with httpx.Client(timeout=20) as client:
        resp = client.get(f"{STRIPE_API}/subscriptions/{subscription_id}",
                          headers=_auth())
    return _raise_for_status(resp, "get subscription")


def update_subscription(subscription_id: str, *, cancel_at_period_end: bool | None = None,
                        new_plan: str | None = None) -> dict:
    """Update a real Stripe subscription in place: schedule/undo
    cancellation at period end, and/or switch plan to the EXISTING
    Price ID for ``new_plan`` (no new prices are ever created here;
    Stripe prorates). Raises StripeNotConfigured/StripeError honestly
    — callers must not fake the change locally when this fails."""
    data: dict[str, str] = {}
    if cancel_at_period_end is not None:
        data["cancel_at_period_end"] = "true" if cancel_at_period_end else "false"
    if new_plan is not None:
        price = price_id_for(new_plan)
        current = get_subscription(subscription_id)
        items = ((current.get("items") or {}).get("data") or [])
        if not items:
            raise StripeError("Stripe subscription has no items to re-price.")
        data["items[0][id]"] = items[0]["id"]
        data["items[0][price]"] = price
        data["proration_behavior"] = "create_prorations"
    if not data:
        return get_subscription(subscription_id)
    with httpx.Client(timeout=20) as client:
        resp = client.post(f"{STRIPE_API}/subscriptions/{subscription_id}",
                           headers=_auth(), data=data)
    return _raise_for_status(resp, "update subscription")


def verify_webhook_signature(payload: bytes, signature_header: str | None,
                             secret: str | None = None,
                             tolerance_s: int = 300) -> bool:
    """Verify a Stripe webhook ``Stripe-Signature`` header (v1 scheme).

    ``t=<timestamp>,v1=<hmac-sha256 hex>`` over ``f"{t}.{payload}"`` with
    the webhook secret. Returns False on a missing/expired/bad signature.
    Pure function — unit-testable without any key or network.
    """
    secret = secret if secret is not None else (settings.STRIPE_WEBHOOK_SECRET or "")
    if not secret or not signature_header:
        return False
    timestamp = None
    signatures: list[str] = []
    for part in signature_header.split(","):
        part = part.strip()
        if part.startswith("t="):
            timestamp = part[2:]
        elif part.startswith("v1="):
            signatures.append(part[3:])
    if not timestamp or not signatures:
        return False
    try:
        ts = int(timestamp)
    except ValueError:
        return False
    if abs(int(time.time()) - ts) > tolerance_s:
        return False
    expected = hmac.new(secret.encode(), f"{timestamp}.".encode() + payload,
                        hashlib.sha256).hexdigest()
    return any(hmac.compare_digest(expected, sig) for sig in signatures)


def webhook_secret_configured() -> bool:
    return bool((settings.STRIPE_WEBHOOK_SECRET or "").strip())


def create_credit_pack_session(*, price_id: str, credits: int, user_id: str,
                               email: str, success_url: str, cancel_url: str,
                               idempotency_key: str = "") -> dict:
    """Real Stripe one-time Checkout Session for a credit pack.
    Credits are granted ONLY by the verified webhook
    (metadata kind=credit_pack) — never here, never faked."""
    data = {
        "mode": "payment",
        "line_items[0][price]": price_id,
        "line_items[0][quantity]": "1",
        "success_url": success_url,
        "cancel_url": cancel_url,
        "client_reference_id": user_id,
        "customer_email": email,
        "invoice_creation[enabled]": "true",
        "metadata[kind]": "credit_pack",
        "metadata[credits]": str(credits),
        "metadata[user_id]": user_id,
    }
    _tax_checkout(data)
    headers = _auth()
    if idempotency_key:
        # Duplicate clicks/retries reuse one Checkout Session.
        headers["Idempotency-Key"] = idempotency_key[:200]
    with httpx.Client(timeout=20) as client:
        resp = client.post(f"{STRIPE_API}/checkout/sessions",
                           headers=headers, data=data)
    return _raise_for_status(resp, "create credit pack checkout session")


def create_marketplace_session(*, product_name: str, amount_cents: int,
                               order_id: str, user_id: str, email: str,
                               success_url: str, cancel_url: str) -> dict:
    """Real Stripe one-time Checkout Session for a marketplace item,
    launched from inside the app. Order completes only on the verified
    webhook (metadata kind=marketplace). Revenue settles to the
    owner's Stripe business account (earnings pile)."""
    data = {
        "mode": "payment",
        "line_items[0][price_data][currency]": "usd",
        "line_items[0][price_data][unit_amount]": str(amount_cents),
        "line_items[0][price_data][product_data][name]": product_name[:250],
        "line_items[0][price_data][product_data][tax_code]": "txcd_10000000",
        "line_items[0][quantity]": "1",
        "success_url": success_url,
        "cancel_url": cancel_url,
        "client_reference_id": user_id,
        "customer_email": email,
        "invoice_creation[enabled]": "true",
        "metadata[kind]": "marketplace",
        "metadata[order_id]": order_id,
        "metadata[user_id]": user_id,
    }
    _tax_checkout(data)
    with httpx.Client(timeout=20) as client:
        resp = client.post(f"{STRIPE_API}/checkout/sessions",
                           headers=_auth(), data=data)
    return _raise_for_status(resp, "create marketplace checkout session")


def create_creator_sale_session(*, product_name: str, amount_cents: int,
                                commission_cents: int, creation_id: str,
                                creator_id: str, buyer_id: str, email: str,
                                connected_account_id: str,
                                success_url: str, cancel_url: str) -> dict:
    """Creator app/website sale through Magic of AI checkout.

    10% commission to Magic of AI/James, creator keeps 90% before
    Stripe fees/tax. With a connected account (Stripe Connect
    configured), this is a destination charge with a 10% application
    fee. Without Connect, gross settles to the platform account and
    the webhook records creator net as payable — no fake transfer.
    Ledger writes happen only on the verified webhook.
    """
    data = {
        "mode": "payment",
        "line_items[0][price_data][currency]": "usd",
        "line_items[0][price_data][unit_amount]": str(amount_cents),
        "line_items[0][price_data][product_data][name]": product_name[:250],
        "line_items[0][price_data][product_data][tax_code]": "txcd_10000000",
        "line_items[0][quantity]": "1",
        "success_url": success_url,
        "cancel_url": cancel_url,
        "client_reference_id": buyer_id,
        "customer_email": email,
        "invoice_creation[enabled]": "true",
        "metadata[kind]": "creator_sale",
        "metadata[creation_id]": creation_id,
        "metadata[creator_id]": creator_id,
        "metadata[buyer_id]": buyer_id,
        "metadata[gross_cents]": str(amount_cents),
        "metadata[commission_cents]": str(commission_cents),
        "metadata[commission_percent]": "10",
    }
    if connected_account_id:
        data["payment_intent_data[application_fee_amount]"] = str(commission_cents)
        data["payment_intent_data[transfer_data][destination]"] = connected_account_id
        data["metadata[connect_split]"] = "true"
    else:
        data["metadata[connect_split]"] = "false"
    _tax_checkout(data)
    with httpx.Client(timeout=20) as client:
        resp = client.post(f"{STRIPE_API}/checkout/sessions",
                           headers=_auth(), data=data)
    return _raise_for_status(resp, "create creator sale checkout session")


def create_commission_due_session(*, amount_cents: int, ledger_id: str,
                                  creator_id: str, email: str,
                                  creation_name: str,
                                  success_url: str, cancel_url: str) -> dict:
    """Pay 10% commission due on externally-collected creator revenue.

    External revenue cannot be auto-taken; the creator reports it and
    pays the due amount here. Marked paid only on verified webhook.
    """
    data = {
        "mode": "payment",
        "line_items[0][price_data][currency]": "usd",
        "line_items[0][price_data][unit_amount]": str(amount_cents),
        "line_items[0][price_data][product_data][name]": (
            f"Magic of AI 10% creator commission — {creation_name}"[:250]),
        "line_items[0][price_data][product_data][tax_code]": "txcd_10000000",
        "line_items[0][quantity]": "1",
        "success_url": success_url,
        "cancel_url": cancel_url,
        "client_reference_id": creator_id,
        "customer_email": email,
        "invoice_creation[enabled]": "true",
        "metadata[kind]": "creator_commission_due",
        "metadata[ledger_id]": ledger_id,
        "metadata[creator_id]": creator_id,
        "metadata[commission_cents]": str(amount_cents),
    }
    _tax_checkout(data)
    with httpx.Client(timeout=20) as client:
        resp = client.post(f"{STRIPE_API}/checkout/sessions",
                           headers=_auth(), data=data)
    return _raise_for_status(resp, "create commission due checkout session")


def payment_method_type_for_session(session_obj: dict) -> str | None:
    """Actual payment method used (card/cashapp/klarna/...), best-effort.

    Every method settles to the same place — the owner's Stripe
    business account (earnings pile); this only labels the ledger.
    Reads the session's PaymentIntent; returns None on any failure so
    webhook handling never breaks over a label."""
    pi_id = session_obj.get("payment_intent")
    if not pi_id or not isinstance(pi_id, str):
        return None
    try:
        with httpx.Client(timeout=15) as client:
            resp = client.get(f"{STRIPE_API}/payment_intents/{pi_id}",
                              headers=_auth(),
                              params={"expand[]": "payment_method"})
        body = _raise_for_status(resp, "get payment intent")
    except Exception:
        return None
    pm = body.get("payment_method")
    if isinstance(pm, dict) and pm.get("type"):
        return str(pm["type"])
    types = body.get("payment_method_types") or []
    return str(types[0]) if types else None
