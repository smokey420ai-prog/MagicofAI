"""Fifty Ships + build-own-lower + owner free (Dec 23, 2026).
Prebuilt classes 25/50/100/175/250 credits (tier rate applies),
build-own unlock 10 < cheapest prebuilt 25, idempotent, unknown
kind 422 never charged. Temp sqlite, no Stripe charge."""
from __future__ import annotations
import os, sys, tempfile, uuid
os.environ.setdefault("DATABASE_URL", "sqlite:///" + os.path.join(tempfile.mkdtemp(), "dec23-ships.db"))
os.environ.setdefault("SEED_DEMO", "false"); os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "packages", "db"))
from fastapi.testclient import TestClient
import main
from core.deps import init_db
from core.credits import CREDIT_COSTS
init_db(); client = TestClient(main.app); PW = "test-password-123"

def headers():
    email = f"ship-{uuid.uuid4().hex[:10]}@example.com"
    r = client.post("/auth/register", json={"email": email, "password": PW, "name": "Ship"})
    assert r.status_code in (200, 201), r.text
    tok = r.json().get("access_token") or r.json().get("token")
    if not tok:
        tok = client.post("/auth/login", json={"email": email, "password": PW}).json().get("access_token")
    return {"Authorization": f"Bearer {tok}"}

def balance(h):
    r = client.get("/v1/credits", headers=h); assert r.status_code == 200, r.text
    return int(r.json().get("balance") or 0)

def test_ship_prices_build_own_lower():
    assert CREDIT_COSTS["ship_scout"] == 25
    assert CREDIT_COSTS["ship_mythic"] == 250
    assert CREDIT_COSTS["ship_build_own"] == 10
    assert CREDIT_COSTS["ship_build_own"] < min(
        CREDIT_COSTS[k] for k in ("ship_scout", "ship_cruiser", "ship_royal", "ship_legend", "ship_mythic"))

def test_ship_purchase_idempotent_and_unknown_never_charged():
    h = headers(); before = balance(h)
    key = f"ship-buy:fleet-1-{uuid.uuid4().hex[:6]}"
    r = client.post("/tools/ship/charge", headers=h,
                    json={"kind": "ship_scout", "ship_id": "fleet-1", "idempotency_key": key})
    assert r.status_code == 200, r.text
    charged = r.json()["credits_charged"]; assert 0 < charged <= 25
    assert balance(h) == before - charged
    r2 = client.post("/tools/ship/charge", headers=h,
                     json={"kind": "ship_scout", "ship_id": "fleet-1", "idempotency_key": key})
    assert r2.status_code == 200 and balance(h) == before - charged  # no double charge
    bad = client.post("/tools/ship/charge", headers=h,
                      json={"kind": "ship_nope", "ship_id": "x", "idempotency_key": f"k-{uuid.uuid4().hex}"})
    assert bad.status_code == 422 and balance(h) == before - charged
    b = client.post("/tools/ship/charge", headers=h,
                    json={"kind": "ship_build_own", "ship_id": "custom-shipyard",
                          "idempotency_key": f"build-{uuid.uuid4().hex}"})
    assert b.status_code == 200 and 0 < b.json()["credits_charged"] <= 10

def test_three_stars_profit_verification_rules():
    from core.three_stars import verify_profit
    ledger = [
        {"id": "1", "status": "collected", "gross_cents": 2000,
         "commission_cents": 200, "stripe_fee_cents": 88,
         "creator_net_cents": 1712, "buyer_id": "buyer-9"},
        {"id": "2", "status": "collected", "gross_cents": 5000,
         "commission_cents": 500, "stripe_fee_cents": 175,
         "creator_net_cents": 4325, "buyer_id": "creator-1"},  # self
        {"id": "3", "status": "refunded", "gross_cents": 9000,
         "commission_cents": 900, "stripe_fee_cents": 0,
         "creator_net_cents": 8100, "buyer_id": "buyer-2"},
        {"id": "4", "status": "due", "gross_cents": 9000,
         "commission_cents": 900, "stripe_fee_cents": 0,
         "creator_net_cents": 8100, "buyer_id": "buyer-3"},  # external
    ]
    r = verify_profit(ledger, creator_id="creator-1", costs_cents=700)
    assert r["counted_sales"] == 1
    assert r["profit_cents"] == 1712 - 700
    assert r["verified"] is True and r["milestone"] == "first_profit"
    assert len(r["excluded"]) == 3
    r2 = verify_profit(ledger, creator_id="creator-1", costs_cents=99999)
    assert r2["verified"] is False and r2["milestone"] == "none"
