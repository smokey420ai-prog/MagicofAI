"""Public /docs + /openapi.json exposure (staged Dec 23, 2026).

Docs/schema exist only in explicit local dev. In prod/serverless
(and by default) they must not exist, so owner-only surfaces are
not advertised. API routes themselves are unchanged.
"""
import os
import sys
import tempfile

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "docs-test.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402


def test_docs_closed_outside_explicit_local_dev(monkeypatch):
    monkeypatch.setattr(main, "is_explicit_local_dev", lambda: False)
    app = main.create_app()
    assert app.docs_url is None
    assert app.redoc_url is None
    assert app.openapi_url is None
    client = TestClient(app, raise_server_exceptions=False)
    for path in ("/docs", "/redoc", "/openapi.json"):
        assert client.get(path).status_code == 404, path
    # Public routes keep working.
    assert client.get("/health").status_code == 200
    assert client.get("/subscriptions/plans").status_code == 200


def test_docs_available_in_explicit_local_dev(monkeypatch):
    monkeypatch.setattr(main, "is_explicit_local_dev", lambda: True)
    app = main.create_app()
    assert app.docs_url == "/docs"
    assert app.openapi_url == "/openapi.json"
    client = TestClient(app, raise_server_exceptions=False)
    assert client.get("/openapi.json").status_code == 200
