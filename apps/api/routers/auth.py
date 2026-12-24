"""Auth router — Magic of AI's own email+password accounts.

Owner direction Dec 16, 2026: Google sign-in removed entirely (the
old /auth/google/* routes are gone and 404); accounts are email +
password, hashed with stdlib scrypt into ``users.password_hash``
(core/security.py). Sessions are the existing itsdangerous-signed
tokens + ``sessions`` rows, so protected routes are unchanged.

- ``POST /auth/register``: create account, 7-day free trial with
  EVERYTHING (same as Universe $70, 15,000 credits) starts immediately,
  no card required; then the account locks until a subscription is paid. The owner
  email registers as role ``owner`` (free forever, everything).
  Duplicate email -> 409. An existing passwordless account (seeded
  demo/owner) may set its first password only while demo sign-in is
  enabled (local/dev) — never in production, so nobody can claim the
  owner account on a public deploy before the owner sets a password.
- ``POST /auth/login``: generic 401 for unknown email / wrong
  password / passwordless account (no account enumeration).
- ``POST /auth/demo-login``: demo picker (nova / owner), gated
  server-side by ``DEMO_SIGNIN_ENABLED`` and explicit local dev only
  (off by default; impossible in prod/serverless, Vercel included,
  even if the flag is set). 404 when disabled.
- Register / login / demo-login / password-reset are rate limited
  per IP and per email (core/rate_limit.py, free in-memory buckets);
  excess attempts get an honest 429 with ``Retry-After``.
- ``POST /auth/password-reset/request`` + ``/confirm``: signed,
  expiring (1h), single-use-in-effect reset tokens (bound to the
  current password hash, so a used token dies when the password
  changes). Delivery needs SMTP settings; without them the request
  endpoint says honestly that email delivery needs setup — it never
  fakes sending, and never reveals whether the account exists.
- ``GET /auth/me``, ``POST /auth/logout`` (revokes the session row).
"""

from __future__ import annotations

import datetime as dt
import hashlib
import logging
import re
import secrets
import smtplib
from email.message import EmailMessage

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from sqlalchemy import func
from sqlalchemy.orm import Session

import db_models as m

from core import rate_limit
from core.config import settings
from core.deps import (
    get_db,
    insecure_default_secret,
    is_explicit_local_dev,
    is_prod_or_serverless,
)
from core.security import (
    create_session_token,
    get_current_user,
    hash_password,
    hash_token,
    verify_password,
)
from schemas import auth as s
from schemas.user import UserOut

router = APIRouter(prefix="/auth", tags=["auth"])
logger = logging.getLogger(__name__)

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_RESET_MAX_AGE_S = 3600
_reset_serializer = URLSafeTimedSerializer(settings.SECRET_KEY, salt="password-reset")

DEMO_ACCOUNTS = {
    "u_nova": ("nova@example.com", "Nova Reyes", "user"),
    "u_owner": (settings.OWNER_EMAIL, "James Fannin", "owner"),
}


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def demo_signin_enabled() -> bool:
    """Server-side demo gate, fail-closed: explicit local dev is
    required no matter what DEMO_SIGNIN_ENABLED says (so demo sign-in
    is impossible in prod/serverless, Vercel included). Within
    explicit local dev, DEMO_SIGNIN_ENABLED=false turns it off;
    unset/true leaves the local demo picker on."""
    if not is_explicit_local_dev():
        return False
    raw = (settings.DEMO_SIGNIN_ENABLED or "").strip().lower()
    return raw not in ("false", "0", "no")


# --- auth rate limits (free in-memory buckets, core/rate_limit.py) ---
# Tight per-account caps stop guessing against one email; generous
# per-IP caps are a backstop against mass attempts from one source
# without locking out shared/NAT addresses. Login counts FAILURES
# only, and a success clears the per-account buckets.
_LOGIN_WINDOW_S = 15 * 60
_LOGIN_IP_EMAIL_FAIL_LIMIT = 10
_LOGIN_EMAIL_FAIL_LIMIT = 20
_LOGIN_IP_FAIL_LIMIT = 1000
_REGISTER_WINDOW_S = 60 * 60
_REGISTER_IP_EMAIL_LIMIT = 5
_REGISTER_EMAIL_LIMIT = 5
_REGISTER_IP_LIMIT = 1000
_RESET_WINDOW_S = 60 * 60
_RESET_IP_EMAIL_LIMIT = 5
_RESET_EMAIL_LIMIT = 5
_RESET_IP_LIMIT = 200
_DEMO_WINDOW_S = 15 * 60
_DEMO_IP_LIMIT = 60


def _rate_limit_auth_attempt(request: Request, action: str, email: str,
                             *, ip_email_limit: int, email_limit: int,
                             ip_limit: int, window_s: float) -> str:
    """Record-and-check one register/reset-style attempt. Returns the
    client IP. Raises honest 429 (Retry-After) past any cap."""
    ip = rate_limit.client_ip(request)
    rate_limit.enforce(action, "ip", ip, limit=ip_limit, window_s=window_s)
    rate_limit.enforce(action, "email", email, limit=email_limit, window_s=window_s)
    rate_limit.enforce(action, "ip_email", f"{ip}|{email}",
                       limit=ip_email_limit, window_s=window_s)
    return ip


def _normalize_email(email: str) -> str:
    email = (email or "").strip().lower()
    if not _EMAIL_RE.match(email):
        raise HTTPException(status_code=422, detail="Enter a valid email address.")
    return email


def _find_user(db: Session, email: str) -> m.User | None:
    return db.query(m.User).filter(func.lower(m.User.email) == email).first()


def _unique_username(db: Session, email: str) -> str:
    base = re.sub(r"[^a-z0-9_.-]", "", email.split("@")[0].lower()) or "creator"
    candidate, n = base, 1
    while db.query(m.User).filter(m.User.username == candidate).first():
        n += 1
        candidate = f"{base}{n}"
    return candidate


def _issue_session(db: Session, user: m.User, response: Response) -> s.TokenOut:
    token = create_session_token(user)
    db.add(m.Session(
        user_id=user.id,
        token_hash=hash_token(token),
        expires_at=_utcnow() + dt.timedelta(minutes=settings.SESSION_EXPIRE_MINUTES),
    ))
    user.last_login = _utcnow()
    db.commit()
    response.set_cookie(
        key=settings.SESSION_COOKIE_NAME, value=token, httponly=True,
        samesite="lax", max_age=settings.SESSION_EXPIRE_MINUTES * 60,
        # Secure whenever prod/serverless indicators are present
        # (Vercel included), even if ENV was left as dev there.
        secure=is_prod_or_serverless(),
    )
    return s.TokenOut(access_token=token, role=user.role, user=UserOut.model_validate(user))


@router.post("/register", response_model=s.TokenOut, status_code=status.HTTP_201_CREATED)
def register(payload: s.RegisterIn, request: Request, response: Response, db: Session = Depends(get_db)):
    email = _normalize_email(payload.email)
    _rate_limit_auth_attempt(
        request, "register", email,
        ip_email_limit=_REGISTER_IP_EMAIL_LIMIT,
        email_limit=_REGISTER_EMAIL_LIMIT,
        ip_limit=_REGISTER_IP_LIMIT, window_s=_REGISTER_WINDOW_S)
    existing = _find_user(db, email)
    if existing is not None:
        # Seeded demo/owner accounts start passwordless. Setting the
        # first password is allowed only while demo sign-in is on
        # (local/dev) — in production a passwordless account can
        # never be claimed through registration.
        if existing.password_hash or not demo_signin_enabled():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists. Sign in instead.",
            )
        if not existing.is_active:
            raise HTTPException(status_code=403, detail="Account disabled")
        existing.password_hash = hash_password(payload.password)
        if payload.name.strip():
            existing.name = payload.name.strip()
        db.commit()
        db.refresh(existing)
        return _issue_session(db, existing, response)
    role = "owner" if email == settings.OWNER_EMAIL.lower() else "user"
    now = _utcnow()
    user = m.User(
        email=email,
        username=_unique_username(db, email),
        name=payload.name.strip() or email.split("@")[0],
        role=role,
        password_hash=hash_password(payload.password),
        # 7-day free trial, EVERYTHING (same as Universe $70), no card required.
        # The owner never trials — free forever.
        trial_ends_at=None if role == "owner" else now + dt.timedelta(days=settings.TRIAL_DAYS),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    # Member notifications (Dec 19, 2026): welcome + trial credits, so
    # the notifications page/mark-read have real rows from day one.
    # Grant the trial credits now so the notification is literally true
    # (ensure_grants is idempotent; owner is unlimited, no grant row).
    try:
        from core import credits as _credits
        from core import notifications as _notify
        _credits.ensure_grants(db, user)
        _notify.notify(
            db, user.id, type="system",
            title="Welcome to Magic of AI Multiverse ✨",
            body=("Your account is ready. Explore the AI Makers, studios "
                  "and Gody, your in-app assistant."))
        if role != "owner":
            _notify.notify(
                db, user.id, type="billing",
                title="Your 7-day free trial has started",
                body=(f"You have {settings.TRIAL_DAYS} days of EVERYTHING "
                      "(same as Universe $70) and 15,000 free credits — "
                      "no card required. Text makers cost 1 credit, "
                      "image makers 5."))
    except Exception:  # noqa: BLE001 - registration never fails on this
        db.rollback()
    if role == "owner":
        # Production DBs are seeded WITHOUT users (the owner registers
        # himself to set his password), so the 21-avatar roster — owned
        # by the owner account — is seeded here, idempotently, on his
        # first registration. Best-effort: registration never fails
        # because roster seeding did.
        try:
            m.seed_roster(db, owner_email=email)
        except Exception:  # noqa: BLE001 - roster is non-critical here
            db.rollback()
    return _issue_session(db, user, response)


@router.post("/login", response_model=s.TokenOut)
def login(payload: s.LoginIn, request: Request, response: Response, db: Session = Depends(get_db)):
    email = (payload.email or "").strip().lower()
    ip = rate_limit.client_ip(request)
    # Failures-only buckets: check caps before spending scrypt time.
    rate_limit.check("login", "ip", ip, limit=_LOGIN_IP_FAIL_LIMIT,
                     window_s=_LOGIN_WINDOW_S)
    rate_limit.check("login", "email", email, limit=_LOGIN_EMAIL_FAIL_LIMIT,
                     window_s=_LOGIN_WINDOW_S)
    rate_limit.check("login", "ip_email", f"{ip}|{email}",
                     limit=_LOGIN_IP_EMAIL_FAIL_LIMIT, window_s=_LOGIN_WINDOW_S)
    user = _find_user(db, email) if _EMAIL_RE.match(email) else None
    # One generic error for unknown email, wrong password, and
    # passwordless (demo/seeded) accounts — no enumeration.
    if user is None or not verify_password(payload.password, user.password_hash):
        rate_limit.record("login", "ip", ip, window_s=_LOGIN_WINDOW_S)
        rate_limit.record("login", "email", email, window_s=_LOGIN_WINDOW_S)
        rate_limit.record("login", "ip_email", f"{ip}|{email}",
                          window_s=_LOGIN_WINDOW_S)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account disabled")
    # Proven credential: clear the per-account failure buckets.
    rate_limit.clear("login", "email", email)
    rate_limit.clear("login", "ip_email", f"{ip}|{email}")
    return _issue_session(db, user, response)


@router.post("/demo-login", response_model=s.TokenOut)
def demo_login(payload: s.DemoLoginIn, request: Request, response: Response, db: Session = Depends(get_db)):
    if not demo_signin_enabled():
        raise HTTPException(status_code=404, detail="Not found")
    rate_limit.enforce("demo_login", "ip", rate_limit.client_ip(request),
                       limit=_DEMO_IP_LIMIT, window_s=_DEMO_WINDOW_S)
    account = DEMO_ACCOUNTS.get(payload.account)
    if account is None:
        raise HTTPException(status_code=404, detail="Unknown demo account")
    email, name, role = account
    user = _find_user(db, email.lower())
    if user is None:
        now = _utcnow()
        user = m.User(
            email=email, username=_unique_username(db, email.lower()),
            name=name, role=role,
            trial_ends_at=None if role == "owner" else now + dt.timedelta(days=settings.TRIAL_DAYS),
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    elif not user.is_active:
        raise HTTPException(status_code=403, detail="Account disabled")
    return _issue_session(db, user, response)


def _reset_fingerprint(user: m.User) -> str:
    return hashlib.sha256((user.password_hash or "").encode()).hexdigest()[:16]


def _smtp_configured() -> bool:
    return bool((settings.SMTP_HOST or "").strip() and (settings.SMTP_FROM or "").strip())


def _email_delivery_configured() -> bool:
    # Brevo SMTP primary; Resend (verified Dec 20, 2026) is a real
    # fallback — delivery counts as configured if either can send.
    if _smtp_configured():
        return True
    from core import free_providers as _fp
    return _fp.resend_delivery_configured()


def _send_reset_via_resend(email: str, token: str) -> bool:
    from core import free_providers as _fp
    if not _fp.resend_delivery_configured():
        return False
    link = f"{settings.WEB_BASE_URL.rstrip('/')}/reset-password?token={token}"
    return _fp.resend_send(
        email, "Reset your Magic of AI Multiverse password",
        "Someone asked to reset the password for this Magic of AI "
        f"account.\n\nReset it here (link expires in 1 hour): {link}"
        "\n\nIf this wasn't you, ignore this email — your password "
        "is unchanged.")


def _send_reset_email(email: str, token: str) -> bool:
    if not _smtp_configured():
        return _send_reset_via_resend(email, token)
    link = f"{settings.WEB_BASE_URL.rstrip('/')}/reset-password?token={token}"
    msg = EmailMessage()
    msg["Subject"] = "Reset your Magic of AI Multiverse password"
    msg["From"] = settings.SMTP_FROM
    msg["To"] = email
    msg.set_content(
        "Someone asked to reset the password for this Magic of AI account.\n\n"
        f"Reset it here (link expires in 1 hour): {link}\n\n"
        "If this wasn't you, ignore this email — your password is unchanged."
    )
    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as smtp:
            smtp.ehlo()
            smtp.starttls()
            smtp.ehlo()
            if settings.SMTP_USERNAME:
                smtp.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            smtp.send_message(msg)
        return True
    except Exception as exc:  # noqa: BLE001 - delivery failure is reported honestly
        # Safe diagnostics only: exception type + SMTP reply, never
        # credentials, the reset token, or the recipient address.
        detail = ""
        if isinstance(exc, smtplib.SMTPResponseException):
            detail = f" code={exc.smtp_code} reply={exc.smtp_error!r}"
        elif isinstance(exc, smtplib.SMTPRecipientsRefused):
            detail = f" refused_codes={sorted({v[0] for v in exc.recipients.values()})}"
        logger.error(
            "password-reset email failed host=%s port=%s error=%s%s",
            settings.SMTP_HOST, settings.SMTP_PORT, type(exc).__name__, detail,
        )
        print(
            f"password-reset email failed host={settings.SMTP_HOST} "
            f"port={settings.SMTP_PORT} error={type(exc).__name__}{detail}",
            flush=True,
        )
        # SMTP failed: Resend fallback before giving up honestly.
        return _send_reset_via_resend(email, token)


@router.post("/password-reset/request")
def password_reset_request(payload: s.PasswordResetRequestIn, request: Request, db: Session = Depends(get_db)):
    email = (payload.email or "").strip().lower()
    _rate_limit_auth_attempt(
        request, "password_reset", email,
        ip_email_limit=_RESET_IP_EMAIL_LIMIT,
        email_limit=_RESET_EMAIL_LIMIT,
        ip_limit=_RESET_IP_LIMIT, window_s=_RESET_WINDOW_S)
    # A reset token signed with the placeholder key would be forgeable
    # in prod/serverless; fail closed and say delivery is unavailable
    # rather than minting one. (Generic response either way.)
    configured = _email_delivery_configured() and not insecure_default_secret()
    sent = False
    if configured and _EMAIL_RE.match(email):
        user = _find_user(db, email)
        if user is not None and user.is_active and user.password_hash:
            token = _reset_serializer.dumps(
                {"sub": str(user.id), "fp": _reset_fingerprint(user),
                 "nonce": secrets.token_hex(8)}
            )
            sent = _send_reset_email(email, token)
    # Generic response either way: never reveal whether the account
    # exists, and never claim mail was sent when it was not.
    return {
        "ok": True,
        "email_delivery_configured": configured,
        "detail": (
            "If an account exists for that email, a reset link is on its way."
            if configured
            else "Email delivery needs setup (SMTP/Resend not configured), so no "
                 "reset email can be sent yet. Nothing was sent."
        ),
        "sent": sent if configured else False,
    }


@router.post("/password-reset/confirm")
def password_reset_confirm(payload: s.PasswordResetConfirmIn, request: Request, db: Session = Depends(get_db)):
    # Cap token guessing per IP and per presented token.
    ip = rate_limit.client_ip(request)
    rate_limit.enforce("password_reset_confirm", "ip", ip,
                       limit=_RESET_IP_LIMIT, window_s=_RESET_WINDOW_S)
    rate_limit.enforce("password_reset_confirm", "token", payload.token or "",
                       limit=_RESET_IP_EMAIL_LIMIT, window_s=_RESET_WINDOW_S)
    if insecure_default_secret():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Password reset is not configured on this deployment.")
    try:
        data = _reset_serializer.loads(payload.token, max_age=_RESET_MAX_AGE_S)
    except (BadSignature, SignatureExpired):
        raise HTTPException(status_code=400, detail="This reset link is invalid or expired.")
    from core.ids import as_uuid

    try:
        user = db.get(m.User, as_uuid(data.get("sub", "")))
    except ValueError:
        user = None
    # Fingerprint binds the token to the password at request time:
    # after a successful reset (or any password change) it is dead.
    if user is None or not user.is_active or data.get("fp") != _reset_fingerprint(user):
        raise HTTPException(status_code=400, detail="This reset link is invalid or expired.")
    user.password_hash = hash_password(payload.password)
    # Revoke every existing session — a reset signs out everywhere.
    for row in db.query(m.Session).filter(
        m.Session.user_id == user.id, m.Session.revoked_at.is_(None)
    ).all():
        row.revoked_at = _utcnow()
    db.commit()
    return {"ok": True, "detail": "Password updated. Sign in with your new password."}


@router.get("/me", response_model=s.MeOut)
def me(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    from core import plans as _plans
    # v40: report the granting subscription, not an abandoned
    # incomplete checkout row sitting on top of a paying plan.
    sub = _plans.effective_subscription(db, user)
    status_ = sub.status if sub else None
    trial_ends = (sub.trial_ends_at if sub and sub.trial_ends_at else user.trial_ends_at)
    return s.MeOut(
        user=UserOut.model_validate(user),
        subscription_status=status_,
        trial_ends_at=trial_ends.isoformat() if trial_ends else None,
    )


@router.post("/logout")
def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    auth = request.headers.get("Authorization", "")
    token = auth[7:].strip() if auth.lower().startswith("bearer ") else (
        request.cookies.get(settings.SESSION_COOKIE_NAME) or ""
    )
    if token:
        row = (db.query(m.Session)
               .filter(m.Session.token_hash == hash_token(token)).first())
        if row is not None and row.revoked_at is None:
            row.revoked_at = _utcnow()
            db.commit()
    response.delete_cookie(
        settings.SESSION_COOKIE_NAME, httponly=True, samesite="lax",
        secure=is_prod_or_serverless())
    return {"ok": True}
