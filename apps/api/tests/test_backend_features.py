"""Targeted tests: backend feature fixes (social blocks, marketplace
delivery, promo publish state, paper trading, no-refunds credit charging,
TV/movie template labeling, companions, notifications, scheduled
posts, moderation appeals).

    cd apps/api && .venv/bin/python tests/test_backend_features.py

Throwaway sqlite DB, no seed, no network (provider seams monkeypatched
where needed). Exit 0 = all pass. Also pytest-compatible.
"""
from __future__ import annotations

import datetime as dt
import os
import sys
import tempfile
import uuid
from decimal import Decimal

os.environ["DATABASE_URL"] = "sqlite:///" + os.path.join(
    tempfile.mkdtemp(prefix="aicol-feat-"), "test.db")
os.environ["SEED_DEMO"] = "false"
os.environ["ENV"] = "dev"
# Hermetic payments: never use real Stripe keys from a local .env;
# marketplace mock checkout needs the explicit mock flag + local dev.
os.environ["STRIPE_SECRET_KEY"] = ""
os.environ["STRIPE_MOCK_ENABLED"] = "true"

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402
import db_models as m  # noqa: E402
from core.deps import SessionLocal, init_db  # noqa: E402

init_db()
client = TestClient(main.app)
PW = "test-password-123"
OWNER_EMAIL = "smokey420ai@gmail.com"


def register(email: str, name: str = "Test User") -> tuple[dict, str]:
    r = client.post("/auth/register",
                    json={"email": email, "password": PW, "name": name})
    if r.status_code != 201:
        r = client.post("/auth/login", json={"email": email, "password": PW})
        assert r.status_code == 200, r.text
    h = {"Authorization": f"Bearer {r.json()['access_token']}"}
    me = client.get("/users/me", headers=h)
    assert me.status_code == 200, me.text
    return h, me.json()["id"]


def uniq(tag: str) -> str:
    return f"{tag}-{uuid.uuid4().hex[:8]}@example.com"


def db_user(user_id: str) -> m.User:
    db = SessionLocal()
    try:
        return db.get(m.User, uuid.UUID(user_id))
    finally:
        db.close()


# ---------------------------------------------------------------- social
def test_social_blocks_private_comment_delete_notifications():
    ha, a_id = register(uniq("alice"), "Alice")
    hb, b_id = register(uniq("bob"), "Bob")

    r = client.post("/posts", json={"body": "hello from alice"}, headers=ha)
    assert r.status_code == 201, r.text
    post_id = r.json()["id"]

    # Bob likes + comments -> Alice notified.
    assert client.post(f"/posts/{post_id}/like", headers=hb).status_code == 200
    r = client.post(f"/posts/{post_id}/comments",
                    json={"text": "nice"}, headers=hb)
    assert r.status_code == 201, r.text
    comment_id = r.json()["id"]
    notes = client.get("/v1/notifications", headers=ha).json()["notifications"]
    types = {n["type"] for n in notes}
    assert "like" in types and "comment" in types, notes

    # Follow -> notification materializes on list (deduped).
    assert client.post(f"/users/{a_id}/follow", headers=hb).status_code == 201
    notes = client.get("/v1/notifications", headers=ha).json()["notifications"]
    assert sum(1 for n in notes if n["type"] == "follow") == 1, notes
    notes = client.get("/v1/notifications", headers=ha).json()["notifications"]
    assert sum(1 for n in notes if n["type"] == "follow") == 1, notes

    # Private post: owner reads own, others 404.
    r = client.post("/posts", json={"body": "secret", "is_public": False},
                    headers=ha)
    private_id = r.json()["id"]
    assert client.get(f"/posts/{private_id}", headers=ha).status_code == 200
    assert client.get(f"/posts/{private_id}", headers=hb).status_code == 404

    # Comment delete: author can, third party cannot.
    hc, _ = register(uniq("carol"), "Carol")
    assert client.delete(
        f"/posts/{post_id}/comments/{comment_id}", headers=hc
    ).status_code == 403
    assert client.delete(
        f"/posts/{post_id}/comments/{comment_id}", headers=hb
    ).status_code == 204
    assert client.get(f"/posts/{post_id}/comments",
                      headers=ha).json() == []

    # Alice blocks Bob: follows severed, Bob sees 404 everywhere,
    # Alice's feed hides Bob, Bob's feed hides Alice.
    r = client.post("/v1/social/blocks", json={"user_id": b_id}, headers=ha)
    assert r.status_code == 201 and r.json()["follows_removed"] >= 1, r.text
    assert client.get(f"/posts/{post_id}", headers=hb).status_code == 404
    assert client.post(f"/posts/{post_id}/like", headers=hb).status_code == 404
    assert client.post(f"/posts/{post_id}/comments",
                       json={"text": "x"}, headers=hb).status_code == 404
    assert client.get(f"/posts/{post_id}/comments",
                      headers=hb).status_code == 404
    feed_b = client.get("/posts", headers=hb).json()["items"]
    assert all(p["author_id"] != a_id for p in feed_b), feed_b
    r = client.post("/posts", json={"body": "bob post"}, headers=hb)
    feed_a = client.get("/posts", headers=ha).json()["items"]
    assert all(p["author_id"] != b_id for p in feed_a), feed_a


def test_scheduled_posts_and_appeals():
    h, uid = register(uniq("sched"), "Sched")
    future = (dt.datetime.now(dt.timezone.utc)
              + dt.timedelta(days=1)).isoformat()
    r = client.post("/scheduled-posts",
                    json={"body": "tomorrow", "scheduled_for": future},
                    headers=h)
    assert r.status_code == 201 and r.json()["status"] == "scheduled", r.text
    sid = r.json()["id"]
    items = client.get("/scheduled-posts", headers=h).json()["scheduled_posts"]
    assert any(i["id"] == sid for i in items), items
    # Publish now.
    r = client.post(f"/scheduled-posts/{sid}/publish", headers=h)
    assert r.status_code == 200 and r.json()["body"] == "tomorrow", r.text
    # Past-due schedule publishes immediately.
    past = (dt.datetime.now(dt.timezone.utc)
            - dt.timedelta(minutes=5)).isoformat()
    r = client.post("/scheduled-posts",
                    json={"body": "due now", "scheduled_for": past}, headers=h)
    assert r.json()["status"] == "published", r.text
    feed = client.get("/posts", headers=h).json()["items"]
    assert any(p["body"] == "due now" for p in feed), feed
    # Cancel.
    r = client.post("/scheduled-posts",
                    json={"body": "never", "scheduled_for": future}, headers=h)
    sid2 = r.json()["id"]
    assert client.delete(f"/scheduled-posts/{sid2}",
                         headers=h).status_code == 200
    assert client.delete(f"/scheduled-posts/{sid2}",
                         headers=h).status_code == 404
    # Cron tick is secret-gated (fail-closed when unset/unauthorized).
    assert client.get("/v1/cron/scheduled-posts").status_code == 401

    # Moderation appeal: reporter can appeal once; stranger cannot.
    r = client.post("/v1/social/report",
                    json={"target_type": "post", "target_id": "x",
                          "reason": "spam"}, headers=h)
    assert r.status_code == 201, r.text
    report_id = r.json()["id"]
    r = client.post(f"/v1/social/reports/{report_id}/appeal",
                    json={"reason": "please re-check"}, headers=h)
    assert r.status_code == 201 and r.json()["status"] == "appeal_open", r.text
    assert client.post(f"/v1/social/reports/{report_id}/appeal",
                       json={"reason": "again"}, headers=h).status_code == 409
    h2, _ = register(uniq("stranger"), "Stranger")
    assert client.post(f"/v1/social/reports/{report_id}/appeal",
                       json={"reason": "me too"}, headers=h2).status_code == 403
    mine = client.get("/v1/social/reports/mine", headers=h).json()
    assert mine["total"] >= 2, mine


# ------------------------------------------------------------ marketplace
def _make_product(name: str, meta=None) -> str:
    db = SessionLocal()
    try:
        p = m.Product(name=name, category="Templates",
                      description="desc", price=Decimal("10.00"),
                      currency="USD", status="active", meta=meta)
        db.add(p)
        db.commit()
        db.refresh(p)
        return str(p.id)
    finally:
        db.close()


def test_marketplace_delivery_duplicate_pagination_mock_gate():
    h, uid = register(uniq("buyer"), "Buyer")
    pid = _make_product("Pack " + uuid.uuid4().hex[:6],
                        meta={"asset_url": "https://example.com/pack.zip"})
    # Not purchased yet: asset forbidden.
    assert client.get(f"/marketplace/products/{pid}/asset",
                      headers=h).status_code == 403
    r = client.post("/marketplace/checkout", json={"product_id": pid},
                    headers=h)
    assert r.status_code == 200, r.text
    session_id = r.json()["session_id"]
    assert session_id.startswith("cs_mock_"), r.text
    r = client.post(f"/marketplace/checkout/{session_id}/mock-confirm",
                    headers=h)
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "completed"
    assert r.json()["entitled"] is True
    assert r.json()["delivery_status"] == "delivered"
    # Buyer can access the purchased asset + library.
    r = client.get(f"/marketplace/products/{pid}/asset", headers=h)
    assert r.status_code == 200
    assert r.json()["asset_url"] == "https://example.com/pack.zip"
    orders = client.get("/marketplace/orders", headers=h).json()
    r = client.get(f"/marketplace/orders/{orders[0]['id']}/asset", headers=h)
    assert r.status_code == 200 and r.json()["asset_url"], r.text
    lib = client.get("/marketplace/library", headers=h).json()
    assert any(i["product_id"] == pid for i in lib["items"]), lib
    # Duplicate digital purchase prevented.
    r = client.post("/marketplace/checkout", json={"product_id": pid},
                    headers=h)
    assert r.status_code == 409, r.text
    # Marketplace notification.
    notes = client.get("/v1/notifications", headers=h).json()["notifications"]
    assert any(n["type"] == "marketplace" for n in notes), notes
    # Pagination params accepted.
    assert client.get("/products?limit=1&offset=0").status_code == 200
    orders = client.get("/marketplace/orders?limit=1&offset=0",
                        headers=h).json()
    assert len(orders) == 1, orders
    # Mock-confirm fail-closed outside dev/test.
    from core.config import settings
    old = settings.ENV
    try:
        settings.ENV = "prod"
        from routers.marketplace import _mock_allowed
        assert _mock_allowed() is False
        r = client.post(f"/marketplace/checkout/{session_id}/mock-confirm",
                        headers=h)
        # Fail-closed: 403 from the mock gate (401 if prod-mode auth
        # rejects the dev token first) — never a completed order.
        assert r.status_code in (401, 403), r.text
    finally:
        settings.ENV = old


# ------------------------------------------------------------------ promo
def test_promo_ready_to_post_not_published():
    h, _ = register(OWNER_EMAIL, "Owner")
    r = client.post("/promo/drafts",
                    json={"kind": "social_post", "topic": "galaxy launch",
                          "channel": "x"}, headers=h)
    assert r.status_code == 201, r.text
    draft_id = r.json()["id"]
    assert r.json()["published"] is False
    # Unapproved publish blocked.
    assert client.post(f"/promo/drafts/{draft_id}/publish",
                       headers=h).status_code == 409
    assert client.post(f"/promo/queue/{draft_id}/approve",
                       headers=h).status_code == 200
    r = client.post(f"/promo/drafts/{draft_id}/publish", headers=h)
    assert r.status_code == 200, r.text
    body = r.json()
    # Share-link channel: ready_to_post, NOT posted/published.
    assert body["posted_externally"] is False, body
    assert body["publish_state"] == "ready_to_post", body
    assert body["published"] is False, body
    assert body["queue_status"] == "ready_to_post", body
    # Idempotent second publish: still ready, no new publication claim.
    r2 = client.post(f"/promo/drafts/{draft_id}/publish", headers=h)
    assert r2.json()["publish_state"] == "ready_to_post", r2.text
    assert "publication_id" not in r2.json(), r2.text


# ---------------------------------------------------------- trading/crypto
def test_paper_trading_kill_switch_server_price_holdings():
    h, uid = register(uniq("trader"), "Trader")
    db = SessionLocal()
    try:
        db.add(m.MarketDataSnapshot(symbol="BTC", source="test",
                                    price_usd=Decimal("100.00"),
                                    data_type="delayed"))
        db.add(m.MarketDataSnapshot(symbol="PEPE", source="test",
                                    price_usd=Decimal("0.00123"),
                                    data_type="delayed"))
        db.commit()
    finally:
        db.close()
    # Kill switch defaults ON: order refused, and stays on.
    r = client.post("/v1/trading/paper/orders",
                    json={"symbol": "BTC", "side": "buy", "quantity": "1"},
                    headers=h)
    assert r.status_code == 422 and "kill switch" in r.json()["detail"], r.text
    assert client.get("/v1/trading/risk-policy",
                      headers=h).json()["kill_switch"] is True
    # Explicitly turn off, buy at SERVER price (client price ignored).
    client.post("/v1/trading/kill-switch", json={"on": False}, headers=h)
    r = client.post("/v1/trading/paper/orders",
                    json={"symbol": "BTC", "side": "buy", "quantity": "2",
                          "price_cents": 1}, headers=h)
    assert r.status_code == 201, r.text
    assert Decimal(r.json()["price_usd"]) == Decimal("100"), r.json()
    assert r.json()["notional_cents"] == 20000, r.json()
    # Sell more than held refused; sell held amount ok.
    r = client.post("/v1/trading/paper/orders",
                    json={"symbol": "BTC", "side": "sell", "quantity": "3"},
                    headers=h)
    assert r.status_code == 422 and "holdings" in r.json()["detail"], r.text
    r = client.post("/v1/trading/paper/orders",
                    json={"symbol": "BTC", "side": "sell", "quantity": "2"},
                    headers=h)
    assert r.status_code == 201, r.text
    # Sub-cent price: exact Decimal notional (10000 * $0.00123 = $12.30).
    r = client.post("/v1/trading/paper/orders",
                    json={"symbol": "PEPE", "side": "buy",
                          "quantity": "10000"}, headers=h)
    assert r.status_code == 201, r.text
    assert r.json()["notional_cents"] == 1230, r.json()
    assert Decimal(r.json()["price_usd"]) == Decimal("0.00123"), r.json()


def test_crypto_kill_switch_not_auto_off_and_alert_delete():
    h, uid = register(uniq("crypto"), "Crypto")
    from core import crypto_agents as ca
    orig_market = ca.market
    ca.market = lambda: [{"symbol": "BTC", "name": "Bitcoin",
                          "price_usd": 100.0, "change_24h_pct": 1.0,
                          "change_7d_pct": 2.0, "market_cap_usd": 1,
                          "volume_24h_usd": 1, "sparkline": [100.0] * 10}]
    try:
        # Kill switch default ON: paper trade refused, switch stays ON.
        r = client.post("/v1/crypto-agents/paper-trade",
                        json={"symbol": "BTC", "side": "buy",
                              "usd_amount": 100}, headers=h)
        assert r.status_code == 422 and "Kill switch" in r.json()["detail"], r.text
        port = client.get("/v1/crypto-agents/portfolio", headers=h).json()
        assert port["kill_switch"] is True, port
        # Explicit off -> trade works; sell beyond holdings refused.
        client.post("/v1/trading/kill-switch", json={"on": False}, headers=h)
        r = client.post("/v1/crypto-agents/paper-trade",
                        json={"symbol": "BTC", "side": "buy",
                              "usd_amount": 100}, headers=h)
        assert r.status_code == 201, r.text
        r = client.post("/v1/crypto-agents/paper-trade",
                        json={"symbol": "BTC", "side": "sell",
                              "usd_amount": 100000}, headers=h)
        assert r.status_code == 422, r.text
        # Alerts add + delete by id.
        r = client.post("/v1/crypto-agents/alerts",
                        json={"symbol": "BTC", "direction": "above",
                              "target_usd": 200}, headers=h)
        assert r.status_code == 201, r.text
        alert_id = r.json()["alerts"][-1]["id"]
        r = client.delete(f"/v1/crypto-agents/alerts/{alert_id}", headers=h)
        assert r.status_code == 200, r.text
        assert all(a.get("id") != alert_id for a in r.json()["alerts"])
        assert client.delete("/v1/crypto-agents/alerts/nope",
                             headers=h).status_code == 404
    finally:
        ca.market = orig_market


# ---------------------------------------------------------------- credits
def _balance(uid: str) -> int:
    from core import credits
    db = SessionLocal()
    try:
        return credits.balance(db, db_user(uid))
    finally:
        db.close()


def test_no_refunds_charge_only_on_success():
    """No-refunds policy: failures/caps/stubs are never charged in the
    first place; a completed charge is final; no refund path exists."""
    h, uid = register(uniq("credits"), "Credits")
    from core import credits, makers
    assert not hasattr(credits, "refund")
    assert not hasattr(credits, "refund_pending")
    assert not hasattr(credits, "refund_since")
    db = SessionLocal()
    try:
        user = db.get(m.User, uuid.UUID(uid))
        credits.ensure_grants(db, user)
        start = credits.balance(db, user)
        assert start > 0
        # Cap rejection charges nothing: fill today's text pool.
        cap = makers.generation_cap(db, user, "text")
        assert cap is not None
        for i in range(cap):
            db.add(m.AiCreation(user_id=user.id, kind="caption",
                                title=f"t{i}", prompt="x"))
        db.commit()
        try:
            makers.require_budget(db, user, "text")
            raise AssertionError("cap should reject")
        except Exception as exc:
            assert getattr(exc, "status_code", None) == 429, exc
        assert credits.balance(db, user) == start
        # Clear cap fillers; budget pre-check alone charges nothing.
        db.query(m.AiCreation).filter(
            m.AiCreation.user_id == user.id).delete()
        db.commit()
        makers.require_budget(db, user, "text")
        assert credits.balance(db, user) == start
        # Charge is written only when the creation row saves (success).
        db.add(m.AiCreation(user_id=user.id, kind="caption",
                            title="ok", prompt="x"))
        db.commit()
        assert credits.balance(db, user) == start - 1
        kinds = [r.kind for r in db.query(m.CreditLedgerEntry)
                 .filter(m.CreditLedgerEntry.user_id == user.id).all()]
        assert "refund" not in kinds, kinds
    finally:
        db.close()


def test_crypto_run_failure_never_charged():
    h, uid = register(uniq("runfail"), "RunFail")
    from core import credits, crypto_agents as ca
    credits.ensure_grants(SessionLocal(), db_user(uid))
    start = _balance(uid)
    orig = ca.run_agents
    ca.run_agents = lambda db, user: (_ for _ in ()).throw(RuntimeError("boom"))
    try:
        r = client.post("/v1/crypto-agents/run", headers=h)
        assert r.status_code == 502, r.text
    finally:
        ca.run_agents = orig
    assert _balance(uid) == start


# ------------------------------------------------------- tv/movie+companions
def test_tv_movie_template_fallback_labeled():
    h, uid = register(uniq("tv"), "TV")
    # No model keys in test env -> gateway stub -> template fallback,
    # labeled in status/response, and no credit charged.
    from core import credits
    credits.ensure_grants(SessionLocal(), db_user(uid))
    start = _balance(uid)
    r = client.post("/v1/tv-movie/generate",
                    json={"kind": "movie", "idea": "a wizard sails the galaxy"},
                    headers=h)
    assert r.status_code == 201, r.text
    body = r.json()
    if body["template_fallback"]:
        assert body["status"] == "template_fallback_package", body
        assert body["generation_source"] == "template_fallback", body
        assert body["package"]["template_fallback"] is True, body
        assert _balance(uid) == start
        exp = client.get(f"/v1/tv-movie/projects/{body['id']}/export",
                         headers=h).json()
        assert exp["template_fallback"] is True, exp
    else:
        assert body["generation_source"] == "ai_model", body


def test_companion_update_delete_voice_preset():
    h, uid = register(uniq("comp"), "Comp")
    r = client.post("/v1/companions",
                    json={"name": "Nova", "voice": "bright-hero"}, headers=h)
    assert r.status_code == 201, r.text
    cid = r.json()["id"]
    r = client.patch(f"/v1/companions/{cid}",
                     json={"name": "Nova Prime", "voice": "deep-commander",
                           "personality": "bold"}, headers=h)
    assert r.status_code == 200, r.text
    assert r.json()["name"] == "Nova Prime"
    assert r.json()["voice"] == "deep-commander"
    assert client.patch(f"/v1/companions/{cid}",
                        json={"voice": "nope"}, headers=h).status_code == 422
    # Talk maps the companion voice preset through.
    r = client.post("/voice/talk",
                    json={"text": "hello", "companion_id": cid,
                          "speak": False}, headers=h)
    assert r.status_code == 200, r.text
    assert r.json()["voice_preset"] == "deep-commander", r.json()
    # Delete own; then 404.
    assert client.delete(f"/v1/companions/{cid}",
                         headers=h).status_code == 204
    assert client.get(f"/v1/companions/{cid}", headers=h).status_code == 404


# ------------------------------------------------------------ notifications
def test_notification_sync_payment_failed_trial_pagination():
    h, uid = register(uniq("notify"), "Notify")
    db = SessionLocal()
    try:
        db.add(m.PaymentEvent(user_id=uuid.UUID(uid),
                              event_type="invoice.payment_failed",
                              provider="stripe", amount_cents=500))
        db.add(m.Subscription(
            user_id=uuid.UUID(uid), plan="trial", status="trialing",
            trial_ends_at=dt.datetime.now(dt.timezone.utc)
            + dt.timedelta(days=2)))
        db.commit()
    finally:
        db.close()
    body = client.get("/v1/notifications?limit=2&offset=0", headers=h).json()
    assert body["total"] >= 4 and len(body["notifications"]) == 2, body
    all_notes = client.get("/v1/notifications?limit=100",
                           headers=h).json()["notifications"]
    titles = [n["title"] for n in all_notes]
    assert "Payment failed" in titles, titles
    assert "Your free trial is ending" in titles, titles
    # Deduped on re-list.
    again = client.get("/v1/notifications?limit=100",
                       headers=h).json()["notifications"]
    assert [n["title"] for n in again].count("Payment failed") == 1


if __name__ == "__main__":
    tests = [(k, v) for k, v in sorted(globals().items())
             if k.startswith("test_") and callable(v)]
    failed = 0
    for name, fn in tests:
        try:
            fn()
            print(f"PASS {name}")
        except Exception as exc:  # noqa: BLE001
            failed += 1
            import traceback
            traceback.print_exc()
            print(f"FAIL {name}: {exc}")
    print(f"{len(tests) - failed}/{len(tests)} passed")
    sys.exit(1 if failed else 0)
