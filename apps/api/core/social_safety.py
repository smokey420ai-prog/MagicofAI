"""Social safety enforcement — personal blocks (James, Dec 23, 2026
6:18 PM EST): block = mutual invisibility/silence ONLY. Blocker and
blocked cannot see/hear/talk to each other (avatar/companion/ship/
nameplate/emotes, chat/voice/quick phrases, DMs, invites, party/
trade, search/profile, marketplace listings, news screens). Block
does NOT kick anyone off a server/planet/instance, does NOT ban/
suspend/restrict the blocked account, subscription, credits,
creations or visibility to other users, and sends NO notification.
Host kick/revoke and report/moderation are separate tools.

Blocks are stored in the blocker's ``UserPreference`` JSON
(``blocked_user_ids``, written by the /v1/social/blocks endpoints in
routers/v11_gaps.py). This module is the single enforcement helper:
feed, comments, likes, saves and any future follow/profile checks
must consult it so a block works in both directions (the blocked
member cannot see/interact with the blocker, and the blocker does
not see the blocked member).

NOTE for the users-router owner: follow + profile endpoints in
routers/users.py should call :func:`is_blocked_either` and 404 when
True (same as feed). Blocking already deletes Follow rows both ways.
"""
from __future__ import annotations

import uuid

from sqlalchemy.orm import Session

import db_models as m


def _prefs(db: Session, user_id) -> dict:
    # Callers pass UUID or str (e.g. seller_id from product meta);
    # coerce so UUID columns never receive a bare string.
    if isinstance(user_id, str):
        try:
            user_id = uuid.UUID(user_id)
        except (ValueError, TypeError):
            return {}
    row = (db.query(m.UserPreference)
           .filter(m.UserPreference.user_id == user_id).first())
    if row is None or not isinstance(row.preferences, dict):
        return {}
    return row.preferences


def blocked_ids(db: Session, user_id) -> set[str]:
    """User ids this member has blocked (as strings)."""
    return {str(x) for x in _prefs(db, user_id).get("blocked_user_ids", [])}


def is_blocked_either(db: Session, a_id, b_id) -> bool:
    """True if either member has blocked the other."""
    if a_id is None or b_id is None or str(a_id) == str(b_id):
        return False
    return (str(b_id) in blocked_ids(db, a_id)
            or str(a_id) in blocked_ids(db, b_id))


def hidden_author_ids(db: Session, viewer_id) -> set[uuid.UUID]:
    """Author ids whose content ``viewer`` must not see: members the
    viewer blocked plus members who blocked the viewer. The reverse
    direction scans preference rows (JSON list membership); fine at
    current scale, revisit with a blocks table if it grows."""
    if viewer_id is None:
        return set()
    hidden: set[uuid.UUID] = set()
    for raw in blocked_ids(db, viewer_id):
        try:
            hidden.add(uuid.UUID(raw))
        except (ValueError, TypeError):
            continue
    viewer_str = str(viewer_id)
    for row in db.query(m.UserPreference).all():
        prefs = row.preferences if isinstance(row.preferences, dict) else {}
        if viewer_str in {str(x) for x in prefs.get("blocked_user_ids", [])}:
            hidden.add(row.user_id)
    hidden.discard(viewer_id if isinstance(viewer_id, uuid.UUID)
                   else uuid.UUID(str(viewer_id)))
    return hidden


def remove_follows_both_ways(db: Session, a_id, b_id) -> int:
    """Delete Follow rows in both directions (on block). Caller commits."""
    rows = (db.query(m.Follow)
            .filter(((m.Follow.follower_id == a_id)
                     & (m.Follow.following_id == b_id))
                    | ((m.Follow.follower_id == b_id)
                       & (m.Follow.following_id == a_id)))
            .all())
    for row in rows:
        db.delete(row)
    return len(rows)
