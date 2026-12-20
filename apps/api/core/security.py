"""Session-token auth + own email/password credentials.

Owner direction Dec 16, 2026: Google sign-in removed; Magic of AI
accounts are email + password. Passwords are hashed with stdlib
``hashlib.scrypt`` (per-user random salt, memory-hard KDF) and stored
in ``users.password_hash`` as ``scrypt$n$r$p$salt_b64$hash_b64`` —
no new dependency, free only. Tokens are itsdangerous-signed payloads
``{"sub": str(user.id), "role": ..., "email": ...}``; each login also
writes a ``sessions`` row (token hash only) so sign-out can revoke it.

Dev convenience: when no bearer token is present, the ``X-User-Role``
(and optional ``X-User-Id`` / ``X-User-Email``) headers are honored so
the frontend can prototype without a login flow. This header path is
honoured ONLY in explicit local dev (ENV=dev|local|test and no
Vercel/serverless indicators — see core/deps.py); it is off by
default and impossible in prod/serverless. The demo picker is
separately gated server-side by ``DEMO_SIGNIN_ENABLED`` under the
same explicit-local-dev rule (see routers/auth.py).
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import secrets

from fastapi import Depends, HTTPException, Request, status
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from sqlalchemy.orm import Session

import db_models as m

from .config import settings
from .deps import get_db, insecure_default_secret, is_explicit_local_dev
from .ids import as_uuid

_serializer = URLSafeTimedSerializer(settings.SECRET_KEY, salt="aicol-session")


def create_session_token(user: m.User) -> str:
    if insecure_default_secret():
        # Fail closed: never sign a real session with the public
        # placeholder key. The deployment must set SECRET_KEY.
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Server auth is not configured (SECRET_KEY must be set).",
        )
    # A random jti makes every login's token unique: itsdangerous signing is
    # deterministic, so re-logins used to collide on sessions.token_hash.
    return _serializer.dumps(
        {"sub": str(user.id), "role": user.role, "email": user.email, "jti": secrets.token_hex(8)}
    )


def decode_session_token(token: str) -> dict | None:
    if insecure_default_secret():
        # Tokens signed with the placeholder key are forgeable by
        # anyone; accept none of them in prod/serverless.
        return None
    try:
        data = _serializer.loads(token, max_age=settings.SESSION_EXPIRE_MINUTES * 60)
    except (BadSignature, SignatureExpired):
        return None
    return data if isinstance(data, dict) and "sub" in data else None


def _get_user_from_headers(request: Request, db: Session) -> m.User | None:
    """DEV-ONLY mock identity via headers. Explicit local dev only —
    off by default and impossible in prod/serverless (Vercel included)."""
    if not is_explicit_local_dev():
        return None
    role = request.headers.get("X-User-Role")
    if not role or role not in ("owner", "user"):
        return None
    email = request.headers.get("X-User-Email", f"dev-{role}@example.com")
    user_id = request.headers.get("X-User-Id")
    user: m.User | None = None
    if user_id:
        try:
            user = db.get(m.User, as_uuid(user_id))
        except ValueError:
            user = None
    if user is None:
        user = db.query(m.User).filter(m.User.email == email).first()
    if user is None:
        user = m.User(
            email=email,
            username=email.split("@")[0],
            name=f"Dev {role.title()}",
            role=role,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    return user


def get_current_user(request: Request, db: Session = Depends(get_db)) -> m.User:
    # 1) Authorization: Bearer <token>
    auth = request.headers.get("Authorization", "")
    token: str | None = None
    if auth.lower().startswith("bearer "):
        token = auth[7:].strip()
    # 2) session cookie
    if not token:
        token = request.cookies.get(settings.SESSION_COOKIE_NAME)
    if token:
        data = decode_session_token(token)
        if data:
            try:
                user = db.get(m.User, as_uuid(data["sub"]))
            except ValueError:
                user = None
            if user and user.is_active:
                # Sign-out revokes the sessions row; a revoked token is
                # dead even though its signature still verifies. Tokens
                # with no row (legacy/dev) keep working.
                row = (db.query(m.Session)
                       .filter(m.Session.token_hash == hash_token(token)).first())
                if row is not None and row.revoked_at is not None:
                    raise HTTPException(
                        status_code=status.HTTP_401_UNAUTHORIZED,
                        detail="Session signed out")
                return user
    # 3) dev header fallback
    user = _get_user_from_headers(request, db)
    if user and user.is_active:
        return user
    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")


def get_optional_user(request: Request, db: Session = Depends(get_db)) -> m.User | None:
    try:
        return get_current_user(request, db)
    except HTTPException:
        return None


def require_owner(user: m.User = Depends(get_current_user)) -> m.User:
    if user.role != "owner":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Owner only")
    return user


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


# ------------------------------------------------------------- passwords
# stdlib scrypt: n=2^14, r=8, p=1 (~16 MiB, tens of ms) — OWASP-grade
# interactive-login parameters without any third-party dependency.
_SCRYPT_N, _SCRYPT_R, _SCRYPT_P, _SCRYPT_DKLEN = 16384, 8, 1, 64


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(
        password.encode(), salt=salt, n=_SCRYPT_N, r=_SCRYPT_R,
        p=_SCRYPT_P, dklen=_SCRYPT_DKLEN,
    )
    return "scrypt${}${}${}${}${}".format(
        _SCRYPT_N, _SCRYPT_R, _SCRYPT_P,
        base64.b64encode(salt).decode(), base64.b64encode(digest).decode(),
    )


def verify_password(password: str, stored: str | None) -> bool:
    """Constant-time check against a stored scrypt hash. Any malformed
    or missing stored value is simply False (generic login failure)."""
    if not stored:
        return False
    try:
        scheme, n, r, p, salt_b64, hash_b64 = stored.split("$")
        if scheme != "scrypt":
            return False
        expected = base64.b64decode(hash_b64)
        digest = hashlib.scrypt(
            password.encode(), salt=base64.b64decode(salt_b64),
            n=int(n), r=int(r), p=int(p), dklen=len(expected),
        )
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(digest, expected)
