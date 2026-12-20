"""Marketplace entitlement + delivery.

A completed order must actually deliver: the buyer gets an
entitlement record (in their UserPreference JSON,
``marketplace_entitlements``), an AuditLog delivery record, and a
notification — exactly once per order, however completion happened
(mock-confirm in dev, or the verified Stripe webhook in the
subscriptions router, which only flips ``order.status``; entitlement
is then granted lazily on the buyer's next orders/library/
notifications read via :func:`grant_entitlement`).

The purchased asset itself is whatever the product carries in
``product.meta`` (``asset_url`` / ``download_url`` / ``asset`` /
``content``); it is only exposed to an entitled buyer through
:func:`asset_for`. Products without asset meta deliver an honest
library entitlement record naming the product — no fake file.
"""
from __future__ import annotations

import datetime as dt
import logging

from sqlalchemy.orm import Session

import db_models as m

logger = logging.getLogger(__name__)


def _prefs_row(db: Session, user_id) -> m.UserPreference:
    row = (db.query(m.UserPreference)
           .filter(m.UserPreference.user_id == user_id).first())
    if row is None:
        row = m.UserPreference(user_id=user_id, preferences={})
        db.add(row)
        db.commit()
        db.refresh(row)
    if not isinstance(row.preferences, dict):
        row.preferences = {}
    return row


def entitlements(db: Session, user_id) -> list[dict]:
    row = (db.query(m.UserPreference)
           .filter(m.UserPreference.user_id == user_id).first())
    if row is None or not isinstance(row.preferences, dict):
        return []
    return list(row.preferences.get("marketplace_entitlements", []))


def has_entitlement(db: Session, user_id, product_id) -> bool:
    return any(str(e.get("product_id")) == str(product_id)
               for e in entitlements(db, user_id))


def completed_order_for(db: Session, user_id, product_id):
    return (db.query(m.Order)
            .filter(m.Order.user_id == user_id,
                    m.Order.product_id == product_id,
                    m.Order.status == "completed")
            .order_by(m.Order.created_at.desc()).first())


def grant_entitlement(db: Session, order: m.Order) -> dict | None:
    """Grant entitlement + delivery record for a completed order.

    Idempotent per order (and per product: a second completed order
    for the same digital product does not duplicate the entitlement).
    Returns the entitlement dict, or None if not completed/owned."""
    if order is None or order.status != "completed" or order.user_id is None:
        return None
    try:
        existing = entitlements(db, order.user_id)
        for e in existing:
            if str(e.get("order_id")) == str(order.id) or (
                    order.product_id is not None
                    and str(e.get("product_id")) == str(order.product_id)):
                return e
        product = (db.get(m.Product, order.product_id)
                   if order.product_id else None)
        entitlement = {
            "order_id": str(order.id),
            "product_id": str(order.product_id) if order.product_id else None,
            "product_name": product.name if product else None,
            "category": product.category if product else None,
            "granted_at": dt.datetime.now(dt.timezone.utc).isoformat(),
            "delivery_status": "delivered",
            "source": "marketplace_order_completed",
        }
        row = _prefs_row(db, order.user_id)
        prefs = dict(row.preferences or {})
        prefs["marketplace_entitlements"] = existing + [entitlement]
        row.preferences = prefs
        db.add(m.AuditLog(
            user_id=order.user_id, action="marketplace.entitlement_granted",
            resource_type="order", resource_id=str(order.id),
            status="success",
            details={"product_id": entitlement["product_id"],
                     "product_name": entitlement["product_name"],
                     "delivery_status": "delivered"}))
        if product is not None:
            product.sales_count = (product.sales_count or 0) + 1
        db.commit()
        from core import notifications
        notifications.notify_once(
            db, order.user_id, type="marketplace",
            title="Purchase delivered",
            body=(f"{entitlement['product_name'] or 'Your purchase'} "
                  f"is now in your marketplace library."),
            dedupe_key=f"marketplace_delivered:{order.id}")
        return entitlement
    except Exception as exc:  # noqa: BLE001 - never break the caller
        db.rollback()
        logger.error("entitlement grant failed error=%s", type(exc).__name__)
        return None


def asset_for(db: Session, user_id, product: m.Product) -> dict | None:
    """Purchased-asset payload for an entitled buyer, else None.

    Lazily grants from a completed order first (webhook path)."""
    if not has_entitlement(db, user_id, product.id):
        order = completed_order_for(db, user_id, product.id)
        if order is None or grant_entitlement(db, order) is None:
            return None
    meta = product.meta if isinstance(product.meta, dict) else {}
    asset = {
        "product_id": str(product.id),
        "product_name": product.name,
        "category": product.category,
        "description": product.description,
        "asset_url": meta.get("asset_url") or meta.get("download_url"),
        "asset": meta.get("asset") or meta.get("content"),
        "delivery_status": "delivered",
    }
    if not asset["asset_url"] and not asset["asset"]:
        asset["note"] = ("Entitlement delivered to your library. This "
                         "product carries no downloadable file; access "
                         "is through your marketplace library.")
    return asset
