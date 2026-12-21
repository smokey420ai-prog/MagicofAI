"""Likeness / voice consent enforcement (V4 §10.2, §41.3).

A ``consent_records`` row is revocable: ``granted=True`` with
``revoked_at=None`` is the only active state. Generation flows check
for an active record FIRST and refuse when it is missing or revoked —
there is no override, no fallback, and no "implied" consent.

- kind="likeness": casting a character (or a person's likeness) into
  a story / TV production, i.e. linking a character to a story.
- kind="voice": cloning a voice, or TTS with a cloned voice.

The latest record for (user, kind, scope) wins: granting after a
revocation re-activates consent; revoking after a grant blocks it.
"""

from __future__ import annotations

import datetime as dt

from fastapi import HTTPException
from sqlalchemy.orm import Session

import db_models as m

KINDS = ("likeness", "voice", "brain_learning")
DEFAULT_SCOPE = "personal_use"


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def latest_record(db: Session, user: m.User, kind: str,
                  scope: str = DEFAULT_SCOPE) -> m.ConsentRecord | None:
    """The most recent consent record for (user, kind, scope), if any."""
    return (
        db.query(m.ConsentRecord)
        .filter(m.ConsentRecord.user_id == user.id,
                m.ConsentRecord.kind == kind,
                m.ConsentRecord.scope == scope)
        .order_by(m.ConsentRecord.created_at.desc())
        .first()
    )


def has_active_consent(db: Session, user: m.User, kind: str,
                       scope: str = DEFAULT_SCOPE) -> bool:
    """True only when the latest record grants and is not revoked."""
    record = latest_record(db, user, kind, scope)
    if record is None:
        return False
    return bool(record.granted) and record.revoked_at is None


def require_active_consent(db: Session, user: m.User, kind: str,
                           scope: str = DEFAULT_SCOPE) -> None:
    """403 unless the user has active, unrevoked consent for ``kind``.

    The message tells the user exactly how to fix it (grant consent at
    ``POST /v1/consent``) instead of failing silently.
    """
    if has_active_consent(db, user, kind, scope):
        return
    record = latest_record(db, user, kind, scope)
    if record is not None and record.revoked_at is not None:
        detail = (
            f"{kind} consent was revoked"
            + (f" on {record.revoked_at.date().isoformat()}" if record.revoked_at else "")
            + ". Grant consent again at POST /v1/consent to use this feature."
        )
    else:
        detail = (
            f"No active {kind} consent on file. Grant consent first at "
            "POST /v1/consent (kind=\"" + kind + "\") — likeness/voice use "
            "is blocked until consent is granted, and it stays revocable."
        )
    raise HTTPException(status_code=403, detail=detail)


def grant_consent(db: Session, user: m.User, kind: str,
                  scope: str = DEFAULT_SCOPE,
                  subject: str | None = None) -> m.ConsentRecord:
    """Record a fresh consent grant (a new row; history is preserved)."""
    if kind not in KINDS:
        raise ValueError(f"kind must be one of {KINDS}")
    record = m.ConsentRecord(
        user_id=user.id, kind=kind, scope=scope,
        subject=subject, actor=user.email or str(user.id),
        granted=True, revoked_at=None,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def revoke_consent(db: Session, user: m.User,
                   record_id: str) -> m.ConsentRecord | None:
    """Revoke one of the user's own consent records. Returns None when
    the record does not exist or belongs to someone else."""
    from core.ids import as_uuid

    try:
        rid = as_uuid(record_id)
    except ValueError:
        return None
    record = db.query(m.ConsentRecord).filter(
        m.ConsentRecord.id == rid, m.ConsentRecord.user_id == user.id).first()
    if record is None:
        return None
    record.granted = False
    record.revoked_at = _utcnow()
    db.commit()
    db.refresh(record)
    return record


def consent_out(record: m.ConsentRecord) -> dict:
    return {
        "id": str(record.id),
        "kind": record.kind,
        "subject": record.subject,
        "scope": record.scope,
        "granted": record.granted,
        "actor": record.actor,
        "revoked_at": record.revoked_at.isoformat() if record.revoked_at else None,
        "created_at": record.created_at.isoformat() if record.created_at else None,
    }
