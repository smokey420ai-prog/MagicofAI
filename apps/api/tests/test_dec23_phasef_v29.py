"""Phase F fix sweep v29 (Dec 23, 2026): local-generation surfaces
that previously ran free — Inkstar Canvas local fix/summarize, CPU
Studio image edit / WebM render, Starcut Editor photo/snapshot/clip
export — now charge 1 credit via the Real Tools server receipt
(idempotent, unknown tool 422 never charged, owner 0). Temp sqlite
DB, no Stripe charge."""
from __future__ import annotations

import os
import sys
import tempfile
import uuid

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "dec23-phasef.db"))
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

NEW_TOOLS = ("workbench-grammar", "workbench-summarize",
             "cpu-image-edit", "cpu-video-render",
             "starcut-photo", "starcut-snapshot", "starcut-clip",
             "orbit-explain", "orbit-family",
             "avatar-collect", "avatar-talk")


def headers() -> dict:
    email = f"pf-{uuid.uuid4().hex[:10]}@example.com"
    r = client.post("/auth/register",
                    json={"email": email, "password": PW, "name": "PF"})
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


def test_phasef_tool_ids_registered():
    for tool in NEW_TOOLS:
        assert tool in REAL_TOOL_IDS


def test_phasef_each_new_tool_charges_one_credit():
    h = headers()
    before = balance(h)
    assert before >= len(NEW_TOOLS)
    for i, tool in enumerate(NEW_TOOLS):
        r = client.post("/tools/real-tool/charge", headers=h, json={
            "tool": tool, "idempotency_key": f"pf-{uuid.uuid4().hex}"})
        assert r.status_code == 200, (tool, r.text)
        assert r.json()["credits_charged"] == 1
        assert balance(h) == before - (i + 1)


def test_phasef_idempotent_replay_no_double_charge():
    h = headers()
    before = balance(h)
    key = f"pf-{uuid.uuid4().hex}"
    for _ in range(2):
        r = client.post("/tools/real-tool/charge", headers=h, json={
            "tool": "cpu-video-render", "idempotency_key": key})
        assert r.status_code == 200, r.text
    assert balance(h) == before - 1


def test_phasef_unknown_tool_rejected_uncharged():
    h = headers()
    before = balance(h)
    r = client.post("/tools/real-tool/charge", headers=h, json={
        "tool": "cpu-nope", "idempotency_key": f"pf-{uuid.uuid4().hex}"})
    assert r.status_code == 422
    assert balance(h) == before


def test_phasef_generated_worlds_constant_never_drifts():
    """free_directory mirrors the registry generated-app count to
    avoid an import cycle; brain summary must report million-scale
    app/tool truth, not the pre-v27 catalog total."""
    from core import brain_fallback, free_directory, planet_registry
    assert (free_directory.GENERATED_AI_APP_WORLDS
            == planet_registry.GENERATED_APP_COUNT == 200000)
    counts = free_directory.counts()
    assert counts["grand_total"] == 50153  # harvest/catalog semantics
    assert counts["app_tool_total"] == 250153
    assert counts["runs_inside_total"] == 614
    assert counts["runs_inside_with_generated"] == 200614
    summary = brain_fallback.learn_from_everything_summary()
    assert summary["tools_total"] == 250153
    assert summary["catalog_total"] == 50153
    assert summary["runs_inside"] == 200614
    assert summary["skills_taxonomy"] == 80


def test_phasef_unauthenticated_rejected():
    # Fresh client: the module-level client's cookie jar carries the
    # registered users' session, which would mask the unauth case.
    fresh = TestClient(main.app)
    r = fresh.post("/tools/real-tool/charge", json={
        "tool": "starcut-photo", "idempotency_key": f"pf-{uuid.uuid4().hex}"})
    assert r.status_code in (401, 403)
