"""Targeted backend-security tests (fail-closed prod, legacy billing
410, Stripe mock gate, public user schema, owner-only gateway/
CloudMine, auth rate limiting).

Runnable standalone or under pytest::

    cd apps/api && .venv/bin/python -m pytest tests/test_backend_security.py -q

Uses a throwaway sqlite DB when run standalone; when the smoke suite
already imported the app, reuses it with unique emails per test.
No real Stripe/provider calls: mock mode is the explicit local/test
flag only, and every prod/serverless simulation must fail closed.
"""

from __future__ import annotations

import os
import sys
import tempfile
import uuid

os.environ.setdefault(
    "DATABASE_URL", f"sqlite:///{tempfile.mkdtemp(prefix='aicol-sec-')}/test.db")
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402
from core import rate_limit  # noqa: E402
from core.config import Settings, settings  # noqa: E402
from core.deps import (  # noqa: E402
    effective_env,
    init_db,
    is_explicit_local_dev,
    is_prod_or_serverless,
    stripe_mock_enabled,
)
from routers.auth import demo_signin_enabled  # noqa: E402

init_db()
client = TestClient(main.app)
PASSWORD = "test-password-123"
OWNER_EMAIL = settings.OWNER_EMAIL


def _email(tag: str) -> str:
    return f"sec-{tag}-{uuid.uuid4().hex[:10]}@example.com"


def _register(email: str, name: str = "Sec User") -> dict:
    r = client.post("/auth/register",
                    json={"email": email, "password": PASSWORD, "name": name})
    assert r.status_code == 201, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}, r.json()["user"]


def _owner_headers() -> dict:
    r = client.post("/auth/login",
                    json={"email": OWNER_EMAIL, "password": PASSWORD})
    if r.status_code != 200:
        r = client.post("/auth/register", json={
            "email": OWNER_EMAIL, "password": PASSWORD, "name": "James Fannin"})
    if r.status_code not in (200, 201):
        # Owner already exists with another password (shared smoke DB):
        # explicit-local-dev demo picker still proves the owner gate.
        r = client.post("/auth/demo-login", json={"account": "u_owner"})
    assert r.status_code in (200, 201), r.text
    assert r.json()["role"] == "owner", r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


class _env:
    """Temporarily set/remove os.environ keys and settings attrs."""

    def __init__(self, env: dict | None = None, attrs: dict | None = None):
        self.env = env or {}
        self.attrs = attrs or {}
        self._saved_env: dict = {}
        self._saved_attrs: dict = {}

    def __enter__(self):
        for key, value in self.env.items():
            self._saved_env[key] = os.environ.get(key)
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value
        for key, value in self.attrs.items():
            self._saved_attrs[key] = getattr(settings, key)
            setattr(settings, key, value)
        return self

    def __exit__(self, *exc):
        for key, value in self._saved_env.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value
        for key, value in self._saved_attrs.items():
            setattr(settings, key, value)
        return False


# --------------------------------------------------------------- item 1
def test_fail_closed_defaults_and_prod_indicators():
    # Unset ENV defaults to prod (never dev), DEBUG off by default.
    with _env(env={"ENV": None, "APP_ENV": None}):
        fresh = Settings(_env_file=None)
        assert fresh.ENV == "prod" and fresh.DEBUG is False
    # Explicit local dev is the only non-prod state.
    assert is_explicit_local_dev() is True
    assert is_prod_or_serverless() is False
    # Vercel indicators win even when ENV=dev: demo/header auth off,
    # demo flag cannot re-enable, health reports prod.
    with _env(env={"VERCEL": "1", "VERCEL_ENV": "production"},
              attrs={"DEMO_SIGNIN_ENABLED": "true"}):
        assert is_prod_or_serverless() is True
        assert is_explicit_local_dev() is False
        assert effective_env() == "prod"
        assert demo_signin_enabled() is False
        assert client.post("/auth/demo-login",
                           json={"account": "u_owner"}).status_code == 404
        r = client.get("/users/me", headers={
            "X-User-Role": "owner", "X-User-Email": OWNER_EMAIL})
        assert r.status_code == 401, r.text
        assert client.get("/health").json()["env"] == "prod"
        with client.websocket_connect(
                f"/ws/assistant?role=owner&email={OWNER_EMAIL}") as ws:
            assert ws.receive_json()["type"] == "error"
    # Staging is prod-like too.
    with _env(env={"ENV": "staging"}):
        assert is_prod_or_serverless() is True
        assert demo_signin_enabled() is False


def test_secure_cookie_and_placeholder_secret_fail_closed():
    # Placeholder SECRET_KEY in prod/serverless: no session issued.
    with _env(env={"VERCEL": "1"}):
        r = client.post("/auth/register", json={
            "email": _email("secret"), "password": PASSWORD})
        assert r.status_code == 503, r.text
    # With a real SECRET_KEY configured, prod cookie is Secure.
    with _env(env={"VERCEL": "1"},
              attrs={"SECRET_KEY": "test-only-long-random-secret-value"}):
        r = client.post("/auth/register", json={
            "email": _email("cookie"), "password": PASSWORD})
        assert r.status_code == 201, r.text
        cookie = r.headers.get("set-cookie", "")
        assert "Secure" in cookie and "HttpOnly" in cookie, cookie


def test_dev_header_auth_only_in_explicit_local_dev():
    r = client.get("/users/me", headers={
        "X-User-Role": "user", "X-User-Email": _email("hdr")})
    assert r.status_code == 200, r.text  # explicit ENV=dev test env


# --------------------------------------------------------------- item 2
def test_legacy_billing_mutations_410_gets_kept():
    h, _user = _register(_email("billing"))
    assert client.get("/billing/plans").status_code == 200
    assert client.get("/billing/subscription", headers=h).json() is None
    r = client.post("/billing/subscribe", json={"plan": "creator"}, headers=h)
    assert r.status_code == 410, r.text
    assert "/subscriptions/checkout" in r.json()["detail"]
    r = client.post("/billing/cancel", headers=h)
    assert r.status_code == 410, r.text
    assert "/subscriptions/cancel" in r.json()["detail"]
    assert "/subscriptions/portal" in r.json()["detail"]
    # The disabled mutation created no subscription row.
    assert client.get("/billing/subscription", headers=h).json() is None


# --------------------------------------------------------------- item 3
def test_stripe_mock_only_explicit_local_flag():
    h, _user = _register(_email("mock"))
    no_stripe = {"STRIPE_SECRET_KEY": "", "STRIPE_WEBHOOK_SECRET": ""}
    # Explicit local/test flag on: mock checkout/portal/webhook work.
    with _env(attrs=no_stripe):
        assert stripe_mock_enabled() is True
        r = client.post("/subscriptions/checkout",
                        json={"plan": "starter"}, headers=h)
        assert r.status_code == 200 and r.json()["stub"] is True, r.text
        assert r.json()["session_id"].startswith("cs_mock_")
        session_id = r.json()["session_id"]
        assert client.get("/subscriptions/portal", headers=h).status_code == 200
        r = client.post("/subscriptions/webhook", json={
            "type": "checkout.session.completed",
            "data": {"session_id": session_id, "plan": "starter"}})
        assert r.status_code == 200 and r.json()["stub"] is True, r.text
    # Flag off: missing config is an honest 503 everywhere.
    with _env(env={"STRIPE_MOCK_ENABLED": None},
              attrs={**no_stripe, "STRIPE_MOCK_ENABLED": ""}):
        assert stripe_mock_enabled() is False
        assert client.post("/subscriptions/checkout",
                           json={"plan": "starter"}, headers=h).status_code == 503
        assert client.get("/subscriptions/portal", headers=h).status_code == 503
        assert client.post("/subscriptions/webhook", json={
            "type": "checkout.session.completed",
            "data": {"session_id": "cs_mock_x", "plan": "starter"}}).status_code == 503
    # Flag on but on Vercel: mock is impossible, still 503.
    with _env(env={"VERCEL": "1", "STRIPE_MOCK_ENABLED": "true"},
              attrs={**no_stripe,
                     "SECRET_KEY": "test-only-long-random-secret-value"}):
        assert stripe_mock_enabled() is False
        assert client.post("/subscriptions/checkout",
                           json={"plan": "starter"}, headers=h).status_code == 503
        assert client.get("/subscriptions/portal", headers=h).status_code == 503
        assert client.post("/subscriptions/webhook", json={
            "type": "checkout.session.completed",
            "data": {"session_id": "cs_mock_x", "plan": "starter"}}).status_code == 503


# --------------------------------------------------------------- item 4
def test_public_user_schema_hides_email_role_trial():
    unique_name = f"Zebra{uuid.uuid4().hex[:8]}"
    ha, user_a = _register(_email("puba"), name=unique_name)
    hb, user_b = _register(_email("pubb"))
    r = client.post(f"/users/{user_a['id']}/follow", headers=hb)
    assert r.status_code == 201, r.text
    hidden = {"email", "role", "trial_ends_at", "is_active"}
    # Public profile (unauthenticated) is public-safe.
    r = client.get(f"/users/{user_a['id']}")
    assert r.status_code == 200, r.text
    assert not (hidden & set(r.json())), r.json()
    assert r.json()["followers_count"] == 1
    # Followers/following lists are public-safe.
    for path in (f"/users/{user_a['id']}/followers",
                 f"/users/{user_b['id']}/following"):
        r = client.get(path)
        assert r.status_code == 200 and len(r.json()) == 1, r.text
        assert not (hidden & set(r.json()[0])), r.json()
    # Search by name works and stays public-safe.
    r = client.get("/users", params={"q": unique_name}, headers=hb)
    assert [u["id"] for u in r.json()] == [user_a["id"]], r.text
    assert not (hidden & set(r.json()[0])), r.json()
    # Email search is owner-only: regular user finds nothing by email,
    # owner finds the account (response still public-safe).
    r = client.get("/users", params={"q": user_a["email"]}, headers=hb)
    assert user_a["id"] not in [u["id"] for u in r.json()], r.text
    r = client.get("/users", params={"q": user_a["email"]},
                   headers=_owner_headers())
    assert user_a["id"] in [u["id"] for u in r.json()], r.text
    assert all(not (hidden & set(u)) for u in r.json()), r.json()
    # The account holder still sees their own full record.
    r = client.get("/users/me", headers=ha)
    assert r.json()["email"] == user_a["email"] and "role" in r.json()


# --------------------------------------------------------------- item 5
def test_gateway_and_cloudmine_owner_only():
    h, _user = _register(_email("gw"))
    owner = _owner_headers()
    for method, path in [
            ("get", "/gateway/providers/status"),
            ("get", "/gateway/providers"),
            ("get", "/gateway/routes"),
            ("post", "/gateway/providers/custom/health"),
            ("get", "/v1/cloudmine/telemetry"),
            ("get", "/v1/cloudmine/pools"),
            ("get", "/v1/cloudmine/rewards")]:
        r = getattr(client, method)(path, headers=h)
        assert r.status_code == 403, (method, path, r.status_code, r.text)
        r = getattr(client, method)(path, headers=owner)
        assert r.status_code == 200, (method, path, r.status_code, r.text)
    # Regular-user CloudMine status/ledger: minimal safe summary.
    r = client.get("/v1/cloudmine/status", headers=h)
    assert r.status_code == 200, r.text
    assert "miners_registered" not in r.json()
    assert "pool_connections" not in r.json()
    assert "telemetry_samples" not in r.json()
    assert r.json()["real_mining"] is False
    r = client.get("/v1/cloudmine/ledger", headers=h)
    assert r.json()["confirmed_rewards_btc"] is None
    assert r.json()["unconfirmed_rewards_btc"] is None
    r = client.get("/v1/cloudmine/status", headers=owner)
    assert "miners_registered" in r.json()


# --------------------------------------------------------------- item 6
def test_auth_rate_limiting_429():
    rate_limit.reset_all()
    try:
        email = _email("ratelimit")
        _register(email)
        # Login: 10 failures allowed, then honest 429 + Retry-After.
        for _ in range(10):
            r = client.post("/auth/login", json={
                "email": email, "password": "wrong-password-123"})
            assert r.status_code == 401, r.text
        r = client.post("/auth/login", json={
            "email": email, "password": "wrong-password-123"})
        assert r.status_code == 429, r.text
        assert int(r.headers["Retry-After"]) >= 1
        # Even the correct password is limited until the window passes.
        r = client.post("/auth/login",
                        json={"email": email, "password": PASSWORD})
        assert r.status_code == 429, r.text
        rate_limit.reset_all()
        r = client.post("/auth/login",
                        json={"email": email, "password": PASSWORD})
        assert r.status_code == 200, r.text
        # Register: repeated attempts for one email cap at 5/hour.
        dup = _email("dupreg")
        codes = [client.post("/auth/register", json={
            "email": dup, "password": PASSWORD}).status_code
            for _ in range(6)]
        assert codes[0] == 201 and codes[1:5] == [409] * 4, codes
        assert codes[5] == 429, codes
        # Password reset requests cap at 5/hour per email.
        codes = [client.post("/auth/password-reset/request",
                             json={"email": email}).status_code
                 for _ in range(6)]
        assert codes[:5] == [200] * 5 and codes[5] == 429, codes
    finally:
        rate_limit.reset_all()


if __name__ == "__main__":
    for _name, _fn in sorted(globals().items()):
        if _name.startswith("test_") and callable(_fn):
            _fn()
            print(f"PASS {_name}")
    print("all backend-security tests passed")
