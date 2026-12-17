"""Owner MFA — TOTP (RFC 6238), free, owner-only enrollment.

Implemented with the standard library only (hmac/hashlib/base64/struct):
no extra dependency. The TOTP secret is stored Fernet-encrypted via
core/keyforge's vault helpers; backup codes are stored as sha256 hashes.
MFA is required for owner login hardening and for sensitive actions
(KeyForge rotate/revoke, payout confirmation) once enrolled.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import secrets
import struct
import time

from sqlalchemy.orm import Session

import db_models as m

from .keyforge import decrypt_secret, encrypt_secret

TOTP_STEP_SECONDS = 30
TOTP_DIGITS = 6
TOTP_WINDOW = 1  # accept ±1 step for clock skew
ISSUER = "Magic of AI"


def generate_secret() -> str:
    """A fresh random base32 TOTP secret (160 bits)."""
    return base64.b32encode(secrets.token_bytes(20)).decode().rstrip("=")


def _hotp(secret_b32: str, counter: int, digits: int = TOTP_DIGITS) -> str:
    padding = "=" * (-len(secret_b32) % 8)
    key = base64.b32decode(secret_b32 + padding)
    msg = struct.pack(">Q", counter)
    digest = hmac.new(key, msg, hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    code = struct.unpack(">I", digest[offset:offset + 4])[0] & 0x7FFFFFFF
    return str(code % (10 ** digits)).zfill(digits)


def totp_now(secret_b32: str, at: float | None = None) -> str:
    counter = int((at if at is not None else time.time()) // TOTP_STEP_SECONDS)
    return _hotp(secret_b32, counter)


def verify_totp(secret_b32: str, code: str, at: float | None = None) -> bool:
    """Verify a 6-digit code within the ±1 step window (constant-time)."""
    code = (code or "").strip()
    if len(code) != TOTP_DIGITS or not code.isdigit():
        return False
    now = at if at is not None else time.time()
    counter = int(now // TOTP_STEP_SECONDS)
    for delta in range(-TOTP_WINDOW, TOTP_WINDOW + 1):
        expected = _hotp(secret_b32, counter + delta)
        if hmac.compare_digest(expected, code):
            return True
    return False


def provisioning_uri(secret_b32: str, account: str) -> str:
    return f"otpauth://totp/{ISSUER}:{account}?secret={secret_b32}&issuer={ISSUER}&algorithm=SHA1&digits=6&period=30"


def generate_backup_codes(n: int = 8) -> list[str]:
    return ["-".join([secrets.token_hex(2), secrets.token_hex(2)]) for _ in range(n)]


def hash_backup_code(code: str) -> str:
    return hashlib.sha256(code.encode()).hexdigest()


# ------------------------------------------------------------------ enrollment
def get_enrollment(db: Session, user: m.User) -> m.MfaEnrollment | None:
    return db.query(m.MfaEnrollment).filter(m.MfaEnrollment.user_id == user.id).first()


def enroll(db: Session, user: m.User) -> dict:
    """Start enrollment: returns the secret + provisioning URI. The
    secret is stored encrypted but NOT enabled until verified."""
    secret = generate_secret()
    codes = generate_backup_codes()
    enrollment = get_enrollment(db, user)
    if enrollment is None:
        enrollment = m.MfaEnrollment(
            user_id=user.id, secret_ciphertext=encrypt_secret(secret),
            backup_codes_hash=[hash_backup_code(c) for c in codes], enabled=False,
        )
        db.add(enrollment)
    else:
        enrollment.secret_ciphertext = encrypt_secret(secret)
        enrollment.backup_codes_hash = [hash_backup_code(c) for c in codes]
        enrollment.enabled = False
    db.commit()
    return {
        "secret": secret,
        "provisioning_uri": provisioning_uri(secret, user.email),
        "backup_codes": codes,
        "enabled": False,
        "note": "Scan the provisioning URI in an authenticator app, then verify a code to enable MFA. Backup codes are shown once.",
    }


def verify_enrollment(db: Session, user: m.User, code: str) -> bool:
    enrollment = get_enrollment(db, user)
    if enrollment is None:
        return False
    secret = decrypt_secret(enrollment.secret_ciphertext)
    if secret is None or not verify_totp(secret, code):
        return False
    enrollment.enabled = True
    enrollment.last_used_at = _now()
    db.commit()
    return True


def verify_owner_mfa(db: Session, user: m.User, code: str | None) -> tuple[bool, str]:
    """Gate for sensitive owner actions. Returns (ok, reason).
    - No enrollment: MFA not required (ok=True, reason="not_enrolled").
    - Enrolled but disabled: not required yet (ok=True).
    - Enabled: a valid TOTP code (or unused backup code) is required."""
    enrollment = get_enrollment(db, user)
    if enrollment is None or not enrollment.enabled:
        return True, "mfa_not_enrolled"
    if not code:
        return False, "mfa_code_required"
    secret = decrypt_secret(enrollment.secret_ciphertext)
    if secret is not None and verify_totp(secret, code):
        enrollment.last_used_at = _now()
        db.commit()
        return True, "totp"
    hashed = hash_backup_code(code)
    remaining = list(enrollment.backup_codes_hash or [])
    if hashed in remaining:
        remaining.remove(hashed)
        enrollment.backup_codes_hash = remaining
        enrollment.last_used_at = _now()
        db.commit()
        return True, "backup_code"
    return False, "mfa_code_invalid"


def disable_mfa(db: Session, user: m.User, code: str) -> bool:
    ok, _ = verify_owner_mfa(db, user, code)
    if not ok:
        return False
    enrollment = get_enrollment(db, user)
    if enrollment is not None:
        enrollment.enabled = False
        db.commit()
    return True


def _now():
    import datetime as dt
    return dt.datetime.now(dt.timezone.utc)
