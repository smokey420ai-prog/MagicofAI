"""Galaxy Workbench + Harmony cycle (Dec 23, 2026): workbench local
generations charge 1 credit via the Real Tools pattern (idempotent,
unknown tool 422 never charged). Temp sqlite DB, no Stripe charge."""
from __future__ import annotations

import os
import sys
import tempfile
import uuid

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "dec23-workbench.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402
from core.deps import init_db  # noqa: E402
from routers.tools import REAL_TOOL_IDS  # noqa: E402

init_db()
client = TestClient(main.app)
PW = "test-password-123"


def headers() -> dict:
    email = f"wb-{uuid.uuid4().hex[:10]}@example.com"
    r = client.post("/auth/register",
                    json={"email": email, "password": PW, "name": "WB"})
    assert r.status_code in (200, 201), r.text
    tok = r.json().get("access_token") or r.json().get("token")
    if not tok:
        r = client.post("/auth/login", json={"email": email, "password": PW})
        tok = r.json().get("access_token") or r.json().get("token")
    return {"Authorization": f"Bearer {tok}"}


def balance(h: dict) -> int:
    r = client.get("/v1/credits", headers=h)
    assert r.status_code == 200, r.text
    return int(r.json().get("balance") or 0)


def test_workbench_tool_ids_registered():
    for tool in ("workbench-slides", "workbench-data",
                 "workbench-study", "workbench-access"):
        assert tool in REAL_TOOL_IDS


def test_workbench_charge_and_idempotency():
    h = headers()
    before = balance(h)
    key = f"wb-{uuid.uuid4().hex}"
    r = client.post("/tools/real-tool/charge", headers=h, json={
        "tool": "workbench-data", "idempotency_key": key})
    assert r.status_code == 200, r.text
    assert r.json()["credits_charged"] == 1
    assert balance(h) == before - 1
    r2 = client.post("/tools/real-tool/charge", headers=h, json={
        "tool": "workbench-data", "idempotency_key": key})
    assert r2.status_code == 200, r2.text
    assert balance(h) == before - 1  # no double charge
    bad = client.post("/tools/real-tool/charge", headers=h, json={
        "tool": "workbench-nope",
        "idempotency_key": f"wb-{uuid.uuid4().hex}"})
    assert bad.status_code == 422
    assert balance(h) == before - 1  # rejected run never charged
