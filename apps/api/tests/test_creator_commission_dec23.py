"""Creator commission Dec 23, 2026: 90% creator / 10% Magic of AI.

Math, terms gating (not retroactive), ledger idempotency on
simulated verified webhook, external-revenue due flow, owner exempt,
creator privacy, owner dashboard guard. No real Stripe charge.
"""
from __future__ import annotations

import os
import sys
import tempfile
import uuid
from pathlib import Path

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "commission.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402
from core import creator_commission as cc  # noqa: E402
from core.deps import init_db  # noqa: E402

init_db()
client = TestClient(main.app)
PW = "test-password-123"
OWNER_EMAIL = "smokey420ai@gmail.com"
ROOT = Path(__file__).resolve().parents[3]


def register(email: str) -> dict:
    r = client.post("/auth/register",
                    json={"email": email, "password": PW, "name": "Creator"})
    if r.status_code == 409:
        r = client.post("/auth/login", json={"email": email, "password": PW})
    assert r.status_code in (200, 201), r.text
    tok = r.json().get("access_token") or r.json().get("token")
    if not tok:
        r = client.post("/auth/login", json={"email": email, "password": PW})
        tok = r.json().get("access_token") or r.json().get("token")
    return {"Authorization": f"Bearer {tok}"}


def fresh(email: str | None = None) -> dict:
    return register(email or f"creator-{uuid.uuid4().hex[:10]}@example.com")


def make_monetized(h: dict, name: str = "Galaxy Planner") -> str:
    r = client.post("/creator-commission/creations", headers=h, json={
        "kind": "app", "name": name, "accept_terms": True})
    assert r.status_code == 201, r.text
    cid = r.json()["creation"]["id"]
    r = client.post(f"/creator-commission/creations/{cid}/publish",
                    headers=h, json={"monetize": True, "accept_terms": True})
    assert r.status_code == 200, r.text
    assert r.json()["creation"]["monetization_status"] == "monetized"
    return cid


def test_commission_math_fees_tax_separate_rounding():
    m = cc.commission_math(10000, stripe_fee_cents=320, tax_cents=800)
    assert m["commission_cents"] == 1000  # exactly 10% of gross
    assert m["creator_share_cents"] == 9000
    assert m["creator_net_cents"] == 9000 - 320  # fee separate, tax not deducted
    assert m["tax_cents"] == 800
    # Half-up rounding to the cent.
    assert cc.commission_math(999)["commission_cents"] == 100
    assert cc.commission_math(994)["commission_cents"] == 99
    assert cc.commission_math(5)["commission_cents"] == 1
    owner = cc.commission_math(10000, owner_exempt=True, stripe_fee_cents=320)
    assert owner["commission_cents"] == 0
    assert owner["creator_share_cents"] == 10000


def test_terms_gating_not_retroactive_and_publish_credit():
    h = fresh()
    r = client.post("/creator-commission/creations", headers=h, json={
        "kind": "website", "name": "Existing Site", "accept_terms": False})
    assert r.status_code == 201, r.text
    cid = r.json()["creation"]["id"]
    assert r.json()["creation"]["monetization_status"] == "not_monetized"
    # Monetize without acceptance: blocked, state unchanged.
    r = client.post(f"/creator-commission/creations/{cid}/publish",
                    headers=h, json={"monetize": True, "accept_terms": False})
    assert r.status_code == 403, r.text
    assert "10%" in r.text and "not retroactive" in r.text
    dash = client.get("/creator-commission/dashboard", headers=h).json()
    assert dash["creations"][0]["monetization_status"] == "not_monetized"
    assert dash["terms_accepted"] is False
    # Explicit acceptance at publish/monetize works and charges 1 credit.
    before = client.get("/v1/credits", headers=h).json()["balance"]
    r = client.post(f"/creator-commission/creations/{cid}/publish",
                    headers=h, json={"monetize": True, "accept_terms": True})
    assert r.status_code == 200, r.text
    after = client.get("/v1/credits", headers=h).json()["balance"]
    assert before - after == 1
    # Repeat publish/monetize does not double-charge.
    r = client.post(f"/creator-commission/creations/{cid}/publish",
                    headers=h, json={"monetize": True, "accept_terms": True})
    assert r.status_code == 200
    assert client.get("/v1/credits", headers=h).json()["balance"] == after


def test_platform_sale_ledger_idempotent_and_privacy():
    creator = fresh()
    buyer = fresh()
    cid = make_monetized(creator, "Paid Galaxy App")
    # Buyer checkout (mock in dev/test; no real charge).
    r = client.post(f"/creator-commission/creations/{cid}/checkout",
                    headers=buyer, json={"amount_cents": 10000,
                                         "product_name": "Paid Galaxy App"})
    assert r.status_code == 200, r.text
    assert r.json()["split"]["commission_cents"] == 1000
    assert r.json()["split"]["creator_share_cents"] == 9000
    session_id = r.json()["session_id"]
    # Simulated verified webhook records once; retry does not double.
    url = (f"/creator-commission/creations/{cid}/checkout/"
           f"{session_id}/mock-confirm?amount_cents=10000")
    r = client.post(url, headers=buyer)
    assert r.status_code == 200 and r.json()["created"] is True, r.text
    entry = r.json()["ledger_entry"]
    assert entry["gross_cents"] == 10000
    assert entry["commission_cents"] == 1000
    assert entry["creator_net_cents"] == 9000
    assert entry["status"] == "collected"
    r = client.post(url, headers=buyer)
    assert r.status_code == 200 and r.json()["created"] is False
    dash = client.get("/creator-commission/dashboard", headers=creator).json()
    sales = [e for e in dash["ledger"] if e["source"] == "magic_checkout"]
    assert len(sales) == 1
    assert dash["totals"]["commission_collected_cents"] == 1000
    # Buyer/other creator sees only their own (empty) dashboard.
    other = client.get("/creator-commission/dashboard", headers=buyer).json()
    assert other["creations"] == [] and other["ledger"] == []
    assert "owner" not in other


def test_external_revenue_report_due_and_pay_idempotent():
    h = fresh()
    cid = make_monetized(h, "External Revenue Site")
    r = client.post(f"/creator-commission/creations/{cid}/external-revenue",
                    headers=h, json={"gross_cents": 25000, "period": "2026-12"})
    assert r.status_code == 200, r.text
    assert r.json()["due_cents"] == 2500  # 10% of $250
    assert "cannot be auto-taken" in r.json()["note"]
    ledger_id = r.json()["ledger_entry"]["id"]
    # Same report again: idempotent, no second due.
    r2 = client.post(f"/creator-commission/creations/{cid}/external-revenue",
                     headers=h, json={"gross_cents": 25000, "period": "2026-12"})
    assert r2.json()["created"] is False
    dash = client.get("/creator-commission/dashboard", headers=h).json()
    assert dash["totals"]["commission_due_cents"] == 2500
    # Pay due via commission checkout (mock), webhook marks paid once.
    r = client.post(f"/creator-commission/external-revenue/{ledger_id}/checkout",
                    headers=h, json={})
    assert r.status_code == 200, r.text
    session_id = r.json()["session_id"]
    r = client.post(
        f"/creator-commission/external-revenue/{ledger_id}/mock-confirm"
        f"?session_id={session_id}", headers=h)
    assert r.status_code == 200 and r.json()["changed"] is True
    assert r.json()["ledger_entry"]["status"] == "paid"
    r = client.post(
        f"/creator-commission/external-revenue/{ledger_id}/mock-confirm"
        f"?session_id={session_id}", headers=h)
    assert r.json()["changed"] is False
    dash = client.get("/creator-commission/dashboard", headers=h).json()
    assert dash["totals"]["commission_due_cents"] == 0
    assert dash["totals"]["commission_collected_cents"] == 2500


def test_owner_exempt_and_owner_dashboard_guard():
    creator = fresh()
    make_monetized(creator, "Guard Check App")
    r = client.get("/creator-commission/owner", headers=creator)
    assert r.status_code in (401, 403), r.text
    r = client.get("/creator-commission/owner")
    assert r.status_code in (401, 403), r.text

    owner = fresh(OWNER_EMAIL)
    r = client.post("/creator-commission/creations", headers=owner, json={
        "kind": "app", "name": "Owner App", "accept_terms": False})
    assert r.status_code == 201, r.text
    cid = r.json()["creation"]["id"]
    assert r.json()["creation"]["owner_exempt"] is True
    assert r.json()["creation"]["commission_percent"] == 0
    before = client.get("/v1/credits", headers=owner).json()
    r = client.post(f"/creator-commission/creations/{cid}/publish",
                    headers=owner, json={"monetize": True, "accept_terms": False})
    assert r.status_code == 200, r.text
    assert r.json()["creation"]["monetization_status"] == "owner_exempt"
    after = client.get("/v1/credits", headers=owner).json()
    assert before.get("balance") == after.get("balance")  # owner free
    # Owner external report: exempt, no due created.
    r = client.post(f"/creator-commission/creations/{cid}/external-revenue",
                    headers=owner, json={"gross_cents": 10000, "period": "2026-12"})
    assert r.status_code == 422 and "exempt" in r.text
    # Owner dashboard aggregates creators; terms endpoint is public.
    r = client.get("/creator-commission/owner", headers=owner)
    assert r.status_code == 200, r.text
    assert r.json()["creations_total"] >= 1
    assert "connect" in r.json()
    r = client.get("/creator-commission/terms")
    assert r.status_code == 200
    assert r.json()["terms"]["commission_percent"] == 10
    assert r.json()["terms"]["creator_percent"] == 90


def test_unmonetized_checkout_blocked_and_copy_surfaces():
    h = fresh()
    r = client.post("/creator-commission/creations", headers=h, json={
        "kind": "app", "name": "Draft App", "accept_terms": False})
    cid = r.json()["creation"]["id"]
    r = client.post(f"/creator-commission/creations/{cid}/checkout",
                    headers=h, json={"amount_cents": 500})
    assert r.status_code == 409, r.text
    for rel in ("apps/web/app/legal/creator-commission/page.tsx",
                "apps/web/app/(user)/creator-commission/page.tsx",
                "apps/web/components/CreatorCommissionClient.tsx",
                "apps/web/app/pricing/page.tsx",
                "apps/web/app/faq/page.tsx",
                "apps/web/app/(user)/app-builder/page.tsx"):
        text = (ROOT / rel).read_text()
        assert "10%" in text and "90%" in text, rel
    proxy = (ROOT / "apps/web/app/api/backend/[...path]/route.ts").read_text()
    assert "creator-commission/" in proxy
