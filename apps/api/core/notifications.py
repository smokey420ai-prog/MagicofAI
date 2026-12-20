"""Member notifications — real rows in the ``notifications`` table.

Dec 19, 2026 fix: only owner notifications were ever created, so every
member's notifications page was always empty and mark-read had no happy
path. Meaningful member events now create notifications here:
registration (welcome + trial credits), a purchased credit pack being
granted by the verified Stripe webhook, and a subscription activating.

Best-effort by design: a notification failure must never fail the
underlying action (registration, webhook), so errors roll back and are
swallowed after logging the exception type only.
"""
from __future__ import annotations

import datetime as dt
import logging

from sqlalchemy.orm import Session

import db_models as m

logger = logging.getLogger(__name__)


def notify(db: Session, user_id, *, type: str, title: str, body: str) -> bool:
    """Create one unread notification for a member. Returns success."""
    if user_id is None:
        return False
    try:
        db.add(m.Notification(user_id=user_id, type=type,
                              title=title[:255], body=body))
        db.commit()
        return True
    except Exception as exc:  # noqa: BLE001 - never break the caller
        db.rollback()
        logger.error("notification create failed type=%s error=%s",
                     type, type(exc).__name__)
        return False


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


def notify_once(db: Session, user_id, *, type: str, title: str, body: str,
                dedupe_key: str) -> bool:
    """Notify at most once per ``dedupe_key`` for this member
    (dedupe keys live in the member's UserPreference JSON)."""
    if user_id is None:
        return False
    try:
        row = _prefs_row(db, user_id)
        prefs = dict(row.preferences or {})
        seen = list(prefs.get("notification_dedupe", []))
        if dedupe_key in seen:
            return False
        db.add(m.Notification(user_id=user_id, type=type,
                              title=title[:255], body=body))
        seen.append(dedupe_key)
        prefs["notification_dedupe"] = seen[-500:]
        row.preferences = prefs
        db.commit()
        return True
    except Exception as exc:  # noqa: BLE001 - never break the caller
        db.rollback()
        logger.error("notify_once failed type=%s error=%s",
                     type, type(exc).__name__)
        return False


def sync_member_events(db: Session, user: m.User) -> None:
    """Materialize deduped notifications from real event rows.

    Covers follow (users router), payment-failed + trial-ending
    (subscriptions), and marketplace completion (webhook) without
    editing those routers. Best-effort: never raises."""
    try:
        _sync_follows(db, user)
        _sync_payment_failed(db, user)
        _sync_trial_ending(db, user)
        _sync_marketplace(db, user)
    except Exception as exc:  # noqa: BLE001
        db.rollback()
        logger.error("notification sync failed error=%s", type(exc).__name__)


def _sync_follows(db: Session, user: m.User) -> None:
    rows = (db.query(m.Follow)
            .filter(m.Follow.following_id == user.id)
            .order_by(m.Follow.created_at.desc()).limit(50).all())
    for rel in rows:
        follower = db.get(m.User, rel.follower_id)
        name = (follower.name if follower else None) or "Someone"
        notify_once(db, user.id, type="follow", title="New follower",
                    body=f"{name} started following you.",
                    dedupe_key=f"follow:{rel.id}")


def _sync_payment_failed(db: Session, user: m.User) -> None:
    rows = (db.query(m.PaymentEvent)
            .filter(m.PaymentEvent.user_id == user.id,
                    m.PaymentEvent.event_type.in_(
                        ("invoice.payment_failed", "payment_failed")))
            .order_by(m.PaymentEvent.created_at.desc()).limit(20).all())
    for ev in rows:
        notify_once(
            db, user.id, type="billing", title="Payment failed",
            body=("A subscription payment could not be collected. "
                  "Please update your payment method so your plan "
                  "does not lapse."),
            dedupe_key=f"payment_failed:{ev.id}")


def _sync_trial_ending(db: Session, user: m.User) -> None:
    now = dt.datetime.now(dt.timezone.utc)
    subs = (db.query(m.Subscription)
            .filter(m.Subscription.user_id == user.id,
                    m.Subscription.trial_ends_at.isnot(None))
            .order_by(m.Subscription.created_at.desc()).limit(5).all())
    for sub in subs:
        ends = sub.trial_ends_at
        if ends is None:
            continue
        if ends.tzinfo is None:
            ends = ends.replace(tzinfo=dt.timezone.utc)
        if now - dt.timedelta(days=1) <= ends <= now + dt.timedelta(days=3):
            notify_once(
                db, user.id, type="billing",
                title="Your free trial is ending",
                body=(f"Your 7-day free trial ends on "
                      f"{ends.date().isoformat()}. Pick a plan to keep "
                      f"your credits and features."),
                dedupe_key=f"trial_ending:{sub.id}:{ends.date().isoformat()}")


def _sync_marketplace(db: Session, user: m.User) -> None:
    # Completed orders (incl. webhook-completed) grant entitlement +
    # delivery record + notification exactly once.
    from core import marketplace_delivery

    orders = (db.query(m.Order)
              .filter(m.Order.user_id == user.id,
                      m.Order.status == "completed")
              .order_by(m.Order.created_at.desc()).limit(50).all())
    for order in orders:
        marketplace_delivery.grant_entitlement(db, order)
