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
