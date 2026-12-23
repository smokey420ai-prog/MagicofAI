"""Test-session isolation (Dec 20, 2026 audit).

Several test modules import ``core.*`` at module level, which loads
``core.config.settings`` once. If that happens before a DB-backed
test module (test_wiring, test_smoke, ...) sets DATABASE_URL, the
whole session silently runs against the dev database and those
tests fail depending on file order. Setting safe defaults here —
conftest is imported before any test module — makes the full
suite order-independent. Individual modules' own setdefault calls
still apply when a file is run in a fresh process with explicit
env already present.
"""
import os
import tempfile

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "api-test.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")


import pytest  # noqa: E402


@pytest.fixture(autouse=True)
def _reset_auth_rate_limits():
    """Auth buckets are process-global; without a reset, combined
    suites 429 on register/login for the shared owner email."""
    try:
        from core import rate_limit
        rate_limit.reset_all()
    except Exception:
        pass
    yield
