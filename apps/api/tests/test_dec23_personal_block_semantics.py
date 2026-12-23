"""Personal block = mutual invisibility/silence ONLY (James, Dec 23,
2026 6:18 PM EST): pair can't see/hear/talk; blocked user NOT kicked
or banned, fully functional for everyone else; unblock restores."""
from __future__ import annotations
import os, sys, tempfile, uuid
os.environ.setdefault("DATABASE_URL", "sqlite:///" + os.path.join(tempfile.mkdtemp(), "block-test.db"))
os.environ.setdefault("SEED_DEMO", "false"); os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "packages", "db"))
from fastapi.testclient import TestClient
import main
from core.deps import init_db

init_db(); client = TestClient(main.app); PW = "test-password-123"


def make_user():
    email = f"blk-{uuid.uuid4().hex[:10]}@example.com"
    r = client.post("/auth/register", json={"email": email, "password": PW, "name": "Blk"})
    assert r.status_code in (200, 201), r.text
    tok = r.json().get("access_token") or r.json().get("token")
    if not tok:
        tok = client.post("/auth/login", json={"email": email, "password": PW}).json().get("access_token")
    h = {"Authorization": f"Bearer {tok}"}
    me = client.get("/users/me", headers=h)
    assert me.status_code == 200, me.text
    return h, me.json()["id"]


def test_block_mutual_invisibility_no_kick_no_ban_unblock_restores():
    ha, a_id = make_user()
    hb, b_id = make_user()
    hc, c_id = make_user()
    # Before: A sees B profile, B sees A, C sees both.
    assert client.get(f"/users/{b_id}", headers=ha).status_code == 200
    r = client.post("/v1/social/blocks", headers=ha, json={"user_id": b_id})
    assert r.status_code == 201, r.text
    assert "NOT kicked" in r.json()["semantics"]
    # Pair invisible both ways (profile + search + follow).
    assert client.get(f"/users/{b_id}", headers=ha).status_code == 404
    assert client.get(f"/users/{a_id}", headers=hb).status_code == 404
    assert client.post(f"/users/{a_id}/follow", headers=hb).status_code == 404
    search_a = client.get("/users?limit=100", headers=ha).json()
    assert all(u["id"] != b_id for u in search_a)
    # Third user still sees both; blocked account fully functional.
    assert client.get(f"/users/{b_id}", headers=hc).status_code == 200
    assert client.get(f"/users/{a_id}", headers=hc).status_code == 200
    assert client.get("/users/me", headers=hb).status_code == 200
    assert client.get("/v1/credits", headers=hb).status_code == 200
    # Marketplace listing by B hidden to A, visible to C.
    item = client.post("/marketplace/unique/list", headers=hb, json={
        "name": f"BlkShip {uuid.uuid4().hex[:6]}", "kind": "ship",
        "category": "ship", "description": "x", "credit_price": 10,
        "idempotency_key": f"list-{uuid.uuid4().hex}"})
    assert item.status_code == 200, item.text
    idx_a = client.get("/marketplace/unique", headers=ha).json()["items"]
    idx_c = client.get("/marketplace/unique", headers=hc).json()["items"]
    assert all(i["id"] != item.json()["id"] for i in idx_a)
    assert any(i["id"] == item.json()["id"] for i in idx_c)
    # Unblock restores visibility.
    assert client.delete(f"/v1/social/blocks/{b_id}", headers=ha).status_code == 200
    assert client.get(f"/users/{b_id}", headers=ha).status_code == 200
    assert client.get(f"/users/{a_id}", headers=hb).status_code == 200
