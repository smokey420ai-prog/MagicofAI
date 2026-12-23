"""Unique published-item marketplace (James, Dec 23, 2026 6:11 PM):
one-of-one, credits straight to publisher; non-app seller 100%,
app/website 90/10 to James; sold unavailable; self-buy blocked;
resell same original only by owner."""
from __future__ import annotations
import os, sys, tempfile, uuid
os.environ.setdefault("DATABASE_URL", "sqlite:///" + os.path.join(tempfile.mkdtemp(), "unique-test.db"))
os.environ.setdefault("SEED_DEMO", "false"); os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "packages", "db"))
from fastapi.testclient import TestClient
import main
from core.deps import init_db

init_db(); client = TestClient(main.app); PW = "test-password-123"


def headers():
    email = f"uniq-{uuid.uuid4().hex[:10]}@example.com"
    r = client.post("/auth/register", json={"email": email, "password": PW, "name": "U"})
    assert r.status_code in (200, 201), r.text
    tok = r.json().get("access_token") or r.json().get("token")
    if not tok:
        tok = client.post("/auth/login", json={"email": email, "password": PW}).json().get("access_token")
    return {"Authorization": f"Bearer {tok}"}


def balance(h):
    r = client.get("/v1/credits", headers=h); assert r.status_code == 200, r.text
    return int(r.json().get("balance") or 0)


def list_item(h, kind, price):
    r = client.post("/marketplace/unique/list", headers=h, json={
        "name": f"Unique {kind} {uuid.uuid4().hex[:6]}", "kind": kind,
        "category": kind, "description": "one of one", "credit_price": price,
        "idempotency_key": f"list-{uuid.uuid4().hex}"})
    assert r.status_code == 200, r.text
    return r.json()


def test_non_app_unique_sale_seller_gets_100_percent_credits():
    seller, buyer = headers(), headers()
    item = list_item(seller, "ship", 100)
    s0, b0 = balance(seller), balance(buyer)
    self_buy = client.post(f"/marketplace/unique/{item['id']}/buy", headers=seller,
                           json={"idempotency_key": f"k-{uuid.uuid4().hex}"})
    assert self_buy.status_code == 422
    r = client.post(f"/marketplace/unique/{item['id']}/buy", headers=buyer,
                    json={"idempotency_key": f"buy-{uuid.uuid4().hex}"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["status"] == "sold" and body["seller_credits"] == 100
    assert body["commission_credits"] == 0
    assert balance(buyer) == b0 - 100
    assert balance(seller) == s0 + 100  # credits straight to publisher
    again = client.post(f"/marketplace/unique/{item['id']}/buy", headers=headers(),
                        json={"idempotency_key": f"k-{uuid.uuid4().hex}"})
    assert again.status_code == 409  # sold: no copies exist
    # Seller cannot relist what they no longer own; buyer can resell original.
    assert client.post(f"/marketplace/unique/{item['id']}/relist", headers=seller,
                       json={"credit_price": 120}).status_code == 403
    relist = client.post(f"/marketplace/unique/{item['id']}/relist", headers=buyer,
                         json={"credit_price": 120})
    assert relist.status_code == 200 and relist.json()["status"] == "active"
    assert len(relist.json()["provenance"]) >= 3


def test_app_unique_sale_90_10_commission():
    seller, buyer = headers(), headers()
    item = list_item(seller, "app", 100)
    s0, b0 = balance(seller), balance(buyer)
    r = client.post(f"/marketplace/unique/{item['id']}/buy", headers=buyer,
                    json={"idempotency_key": f"buy-{uuid.uuid4().hex}"})
    assert r.status_code == 200, r.text
    assert r.json()["seller_credits"] == 90
    assert r.json()["commission_credits"] == 10  # James/Magic of AI 10%
    assert balance(buyer) == b0 - 100
    assert balance(seller) == s0 + 90


def test_insufficient_credits_blocked_uncharged_and_index():
    seller, buyer = headers(), headers()
    item = list_item(seller, "creation", 999999)
    b0 = balance(buyer)
    r = client.post(f"/marketplace/unique/{item['id']}/buy", headers=buyer,
                    json={"idempotency_key": f"buy-{uuid.uuid4().hex}"})
    assert r.status_code == 402 and balance(buyer) == b0
    idx = client.get("/marketplace/unique?status=active")
    assert idx.status_code == 200
    assert any(i["id"] == item["id"] for i in idx.json()["items"])
