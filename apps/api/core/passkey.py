"""Withdrawal passkey gate (owner direction Dec 19, 2026).

Approving a withdrawal requires the owner's passkey IN ADDITION to the
owner session and the explicit approve click. Only a salted scrypt
hash is stored, in env WITHDRAWAL_PASSKEY_HASH
(format: scrypt$<salt_hex>$<hash_hex>) — installed by the main agent
from the PIN James chose; the PIN itself is never stored, logged, or
returned. Verification is constant-time; every attempt is audit-logged
(without the passkey); 5 failures in 15 minutes locks approval for
15 minutes. Fail-closed: if no hash is configured, approval is
blocked and no money moves.
"""
from __future__ import annotations

import datetime as dt
import hashlib
import hmac

from fastapi import HTTPException
from sqlalchemy.orm import Session

import db_models as m

from .config import settings

MAX_FAILURES = 5
WINDOW = dt.timedelta(minutes=15)


def hash_passkey(passkey: str, salt_hex: str) -> str:
    dk = hashlib.scrypt(passkey.encode(), salt=bytes.fromhex(salt_hex),
                        n=16384, r=8, p=1, dklen=32)
    return f"scrypt${salt_hex}${dk.hex()}"


def _audit(db: Session, owner: m.User, ok: bool, reason: str) -> None:
    db.add(m.AuditLog(user_id=owner.id, action="withdrawal.passkey_attempt",
                      resource_type="withdrawal",
                      details={"ok": ok, "reason": reason},
                      status="success" if ok else "failure"))
    db.commit()


def require_passkey(db: Session, owner: m.User, passkey: str | None) -> None:
    """Raise unless the passkey verifies. Never logs/returns the PIN."""
    stored = (settings.WITHDRAWAL_PASSKEY_HASH or "").strip()
    if not stored:
        _audit(db, owner, False, "passkey_not_configured")
        raise HTTPException(status_code=503, detail=(
            "Withdrawal passkey is not set up yet — approval is blocked "
            "and no money has moved."))
    since = dt.datetime.now(dt.timezone.utc) - WINDOW
    failures = (db.query(m.AuditLog)
                .filter(m.AuditLog.action == "withdrawal.passkey_attempt",
                        m.AuditLog.status == "failure",
                        m.AuditLog.created_at >= since).count())
    if failures >= MAX_FAILURES:
        _audit(db, owner, False, "locked_out")
        raise HTTPException(status_code=429, detail=(
            "Too many wrong passkey attempts — withdrawal approval is "
            "locked for 15 minutes. No money has moved."))
    if not passkey:
        _audit(db, owner, False, "missing")
        raise HTTPException(status_code=403, detail=(
            "Enter your withdrawal passkey to approve. No money has moved."))
    try:
        scheme, salt_hex, expected = stored.split("$", 2)
        assert scheme == "scrypt"
        candidate = hash_passkey(passkey, salt_hex).split("$", 2)[2]
    except Exception:
        _audit(db, owner, False, "hash_malformed")
        raise HTTPException(status_code=503, detail=(
            "Withdrawal passkey is misconfigured — approval is blocked "
            "and no money has moved."))
    if not hmac.compare_digest(candidate, expected):
        _audit(db, owner, False, "wrong_passkey")
        raise HTTPException(status_code=403, detail=(
            "Wrong passkey — withdrawal not approved, no money has moved."))
    _audit(db, owner, True, "verified")
