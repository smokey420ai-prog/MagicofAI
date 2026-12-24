"""v40 billing fixes (James-approved, Dec 24, 2026).

1) Abandoned checkout: checkout inserts a newest ``incomplete``
   subscription row; tier/access resolution must pick the newest
   row that GRANTS access and ignore incomplete /
   incomplete_expired / unpaid rows when a granting row exists.
   None granting -> pre-v40 lock reasons/messages preserved.
   Incomplete never grants a tier; trial + abandoned stays trial;
   owner unaffected.
2) Credit atomicity: spend/spend_idempotent check+charge under a
   per-user lock (Postgres user-row FOR UPDATE; in-process lock
   on sqlite) with balance + idempotency rechecked inside, so
   overlapping spends end at 0, never negative. Owner 0, locked
   403, insufficient 402 (same message), replay charged_now=
   False, failed uncharged, no-refund semantics unchanged.
No deploy/spending/keys/test charges.
"""
from __future__ import annotations

import datetime as dt
import os
import sys
import threading
import uuid
from decimal import Decimal

os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")
sys.path.insert(0, os.path.dirname(os.path.dirname(
    os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))
from fastapi import HTTPException  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

import db_models as m  # noqa: E402
import main  # noqa: E402
from core import credits, plans  # noqa: E402
from core.deps import SessionLocal, init_db  # noqa: E402

init_db()
client = TestClient(main.app)
PW = "test-password-123"
NOW = dt.datetime.now(dt.timezone.utc)


def make_user(trial_days_from_now=-30, role="user"):
    email = f"v40bill-{uuid.uuid4().hex[:12]}@example.com"
    r = client.post("/auth/register",
                    json={"email": email, "password": PW,
                          "name": "Bill"})
    assert r.status_code in (200, 201), r.text
    token = r.json().get("access_token") or r.json().get("token")
    db = SessionLocal()
    user = db.query(m.User).filter(m.User.email == email).first()
    user.trial_ends_at = NOW + dt.timedelta(days=trial_days_from_now)
    user.role = role
    db.commit()
    db.refresh(user)
    headers = {"Authorization": f"Bearer {token}"}
    return db, user, headers


def add_sub(db, user, status, plan="creator", created_days_ago=5,
            trial_ends_at=None):
    sub = m.Subscription(
        user_id=user.id, plan=plan, status=status,
        trial_ends_at=trial_ends_at,
        created_at=NOW - dt.timedelta(days=created_days_ago))
    db.add(sub)
    db.commit()
    db.refresh(sub)
    return sub


def add_paid_invoice(db, user, days_ago=10):
    db.add(m.Invoice(
        user_id=user.id,
        invoice_number=f"INV-{uuid.uuid4().hex[:10].upper()}",
        description="monthly", amount=Decimal("10.00"),
        currency="USD", status="paid",
        issued_at=NOW - dt.timedelta(days=days_ago)))
    db.commit()


def set_balance(db, user, target):
    credits.ensure_grants(db, user)
    bal = credits.balance(db, user)
    if bal != target:
        db.add(m.CreditLedgerEntry(
            user_id=user.id, amount=target - bal, kind="adjustment",
            grant_key=f"v40-test-adjust:{uuid.uuid4().hex}",
            note="test balance set"))
        db.commit()
    assert credits.balance(db, user) == target


# --- 1) abandoned checkout -------------------------------------------

def test_paying_creator_plus_abandoned_multiverse_checkout_not_locked():
    db, user, headers = make_user()
    add_sub(db, user, "active", plan="creator", created_days_ago=10)
    add_paid_invoice(db, user, days_ago=10)
    add_sub(db, user, "incomplete", plan="multiverse",
            created_days_ago=0)  # abandoned checkout on top
    assert plans.latest_subscription(db, user).plan == "multiverse"
    assert plans.access_subscription(db, user).plan == "creator"
    assert plans.get_user_tier(db, user) == "creator"
    assert plans.lock_reason(db, user) is None
    ent = plans.entitlements_for(db, user)
    assert ent["tier"] == "creator" and ent["locked"] is False
    assert ent["plan"] == "creator" and ent["status"] == "active"
    r = client.get("/subscriptions/me", headers=headers)
    assert r.status_code == 200, r.text
    assert r.json()["tier"] == "creator"
    r = client.get("/billing/subscription", headers=headers)
    assert r.status_code == 200, r.text
    assert r.json()["plan"] == "creator"
    assert r.json()["status"] == "active"
    db.close()


def test_abandoned_variants_ignored_when_granting_row_exists():
    for status in ("incomplete", "incomplete_expired", "unpaid"):
        db, user, _h = make_user()
        add_sub(db, user, "active", plan="pro", created_days_ago=10)
        add_paid_invoice(db, user, days_ago=10)
        add_sub(db, user, status, plan="multiverse",
                created_days_ago=0)
        assert plans.get_user_tier(db, user) == "pro", status
        assert plans.lock_reason(db, user) is None, status
        db.close()


def test_canceled_in_period_and_past_due_grace_survive_abandoned():
    db, user, _h = make_user()
    add_sub(db, user, "canceled", plan="creator",
            created_days_ago=10)
    add_paid_invoice(db, user, days_ago=10)
    add_sub(db, user, "incomplete", plan="universe",
            created_days_ago=0)
    assert plans.get_user_tier(db, user) == "creator"
    db.close()
    db, user, _h = make_user()
    add_sub(db, user, "past_due", plan="studio",
            created_days_ago=40)
    add_paid_invoice(db, user, days_ago=33)  # 32d period + 3d grace
    add_sub(db, user, "incomplete", plan="multiverse",
            created_days_ago=0)
    assert plans.get_user_tier(db, user) == "studio"
    assert plans.lock_reason(db, user) is None
    db.close()


def test_newest_granting_row_wins_over_older_granting():
    db, user, _h = make_user()
    add_sub(db, user, "active", plan="creator", created_days_ago=20)
    add_paid_invoice(db, user, days_ago=5)
    add_sub(db, user, "active", plan="multiverse",
            created_days_ago=1)
    assert plans.get_user_tier(db, user) == "multiverse"
    db.close()


def test_incomplete_alone_never_grants_and_lock_reason_preserved():
    db, user, _h = make_user()  # trial long ended
    add_sub(db, user, "incomplete", plan="multiverse",
            created_days_ago=0)
    assert plans.access_subscription(db, user) is None
    assert plans.get_user_tier(db, user) == "locked"
    # Pre-v40 behavior for a lone incomplete row is preserved.
    assert plans.lock_reason(db, user) == "status_incomplete"
    assert "locked" in plans.lock_message(db, user)
    assert "no-refunds" in plans.lock_message(db, user)
    db.close()


def test_none_granting_preserves_lapse_lock_reasons():
    db, user, _h = make_user()
    add_sub(db, user, "canceled", plan="creator",
            created_days_ago=50)
    add_paid_invoice(db, user, days_ago=40)  # period ended
    assert plans.get_user_tier(db, user) == "locked"
    assert plans.lock_reason(db, user) == "canceled_period_ended"
    db.close()
    db, user, _h = make_user()
    add_sub(db, user, "past_due", plan="creator",
            created_days_ago=50)
    add_paid_invoice(db, user, days_ago=40)  # grace ended
    assert plans.get_user_tier(db, user) == "locked"
    assert plans.lock_reason(db, user) == "past_due_grace_ended"
    db.close()


def test_trial_plus_abandoned_checkout_stays_trial():
    for status in ("incomplete", "incomplete_expired", "unpaid"):
        db, user, _h = make_user(trial_days_from_now=5)
        add_sub(db, user, status, plan="multiverse",
                created_days_ago=0,
                trial_ends_at=user.trial_ends_at)
        assert plans.trial_active(db, user) is True, status
        assert plans.get_user_tier(db, user) == "trial", status
        assert plans.lock_reason(db, user) is None, status
        db.close()


def test_owner_unaffected_by_abandoned_checkout():
    db, user, _h = make_user(role="owner")
    add_sub(db, user, "incomplete", plan="multiverse",
            created_days_ago=0)
    assert plans.get_user_tier(db, user) == "owner"
    assert plans.lock_reason(db, user) is None
    assert credits.spend(db, user, "maker_image") == 0
    receipt = credits.spend_idempotent(db, user, "royale_drop",
                                       "v40-owner-drop")
    assert receipt["credits_charged"] == 0
    assert receipt["charged_now"] is False
    db.close()


def test_change_plan_and_cancel_target_granting_row():
    db, user, headers = make_user()
    granting = add_sub(db, user, "active", plan="creator",
                       created_days_ago=10)
    add_paid_invoice(db, user, days_ago=10)
    abandoned = add_sub(db, user, "incomplete", plan="multiverse",
                        created_days_ago=0)
    # Change-plan must see the active Creator row, not 400 on the
    # abandoned incomplete row (mock Stripe in tests).
    r = client.post("/subscriptions/change-plan", headers=headers,
                    json={"plan": "pro"})
    assert r.status_code == 200, r.text
    assert r.json()["plan"] == "pro"
    db.expire_all()
    assert db.get(m.Subscription, granting.id).plan == "pro"
    assert db.get(m.Subscription, abandoned.id).status == "incomplete"
    db.close()


# --- 2) credit atomicity ---------------------------------------------

def _run_overlapping(user_id, fn):
    """Two threads, separate sessions, released together."""
    barrier = threading.Barrier(2)
    results = []

    def worker():
        db = SessionLocal()
        try:
            user = db.get(m.User, user_id)
            barrier.wait(timeout=10)
            results.append(("ok", fn(db, user)))
        except HTTPException as exc:
            results.append(("http", exc.status_code, exc.detail))
        except Exception as exc:  # noqa: BLE001 - reported below
            results.append(("error", repr(exc)))
        finally:
            db.close()

    threads = [threading.Thread(target=worker) for _ in range(2)]
    for t in threads:
        t.start()
    for t in threads:
        t.join(timeout=30)
    assert not any(t.is_alive() for t in threads), results
    return results


def test_overlapping_spends_balance5_cost5_end_at_zero_never_negative():
    db, user, _h = make_user(trial_days_from_now=5)
    set_balance(db, user, 5)
    # audiobook base 20 x trial rate 0.25 = 5 credits.
    assert credits.cost_for(db, user, "audiobook") == 5
    user_id = user.id
    db.close()
    results = _run_overlapping(
        user_id, lambda s, u: credits.spend(s, u, "audiobook"))
    oks = [r for r in results if r[0] == "ok"]
    fails = [r for r in results if r[0] == "http"]
    assert len(oks) == 1 and oks[0][1] == 5, results
    assert len(fails) == 1 and fails[0][1] == 402, results
    assert "Out of credits for this action: it needs 5" in fails[0][2]
    db = SessionLocal()
    user = db.get(m.User, user_id)
    assert credits.balance(db, user) == 0  # never -5
    spends = (db.query(m.CreditLedgerEntry).filter(
        m.CreditLedgerEntry.user_id == user_id,
        m.CreditLedgerEntry.kind == "spend",
        m.CreditLedgerEntry.note == "audiobook").all())
    assert len(spends) == 1 and spends[0].amount == -5
    db.close()


def test_overlapping_idempotent_same_key_charges_once():
    db, user, _h = make_user(trial_days_from_now=5)
    set_balance(db, user, 10)
    user_id = user.id
    db.close()
    key = f"v40-overlap-{uuid.uuid4().hex[:8]}"
    results = _run_overlapping(
        user_id,
        lambda s, u: credits.spend_idempotent(s, u, "royale_drop",
                                              key))
    oks = [r[1] for r in results if r[0] == "ok"]
    assert len(oks) == 2, results
    assert sorted(r["charged_now"] for r in oks) == [False, True]
    assert all(r["credits_charged"] == 1 for r in oks)
    db = SessionLocal()
    user = db.get(m.User, user_id)
    assert credits.balance(db, user) == 9
    db.close()


def test_overlapping_idempotent_different_keys_one_wins():
    db, user, _h = make_user(trial_days_from_now=5)
    set_balance(db, user, 1)
    user_id = user.id
    db.close()
    counter = iter(range(2))
    counter_lock = threading.Lock()

    def spend_once(s, u):
        with counter_lock:
            n = next(counter)
        return credits.spend_idempotent(
            s, u, "royale_drop", f"v40-race-{user_id}-{n}")

    results = _run_overlapping(user_id, spend_once)
    oks = [r for r in results if r[0] == "ok"]
    fails = [r for r in results if r[0] == "http"]
    assert len(oks) == 1 and len(fails) == 1, results
    assert fails[0][1] == 402
    db = SessionLocal()
    assert credits.balance(db, db.get(m.User, user_id)) == 0
    db.close()


def test_locked_403_insufficient_402_replay_and_failed_uncharged():
    # Locked: 403 lock message, nothing written.
    db, user, _h = make_user()  # trial ended, no subscription
    before = credits.balance(db, user)
    try:
        credits.spend(db, user, "chat")
        raise AssertionError("locked spend should 403")
    except HTTPException as exc:
        assert exc.status_code == 403
        assert "locked" in exc.detail
    db.rollback()
    assert credits.balance(db, user) == before
    db.close()
    # Insufficient: same 402 message shape, balance untouched.
    db, user, _h = make_user(trial_days_from_now=5)
    set_balance(db, user, 0)
    try:
        credits.spend_idempotent(db, user, "royale_drop",
                                 "v40-insufficient")
        raise AssertionError("insufficient spend should 402")
    except HTTPException as exc:
        assert exc.status_code == 402
        assert exc.detail.startswith(
            "Out of credits for this action: it needs 1 "
            "credit(s) and your balance is 0.")
        assert "no-refunds policy" in exc.detail
    db.rollback()
    assert credits.balance(db, user) == 0
    # Replay after a successful charge: charged_now=False, and a
    # replay still succeeds at zero balance (original charge).
    set_balance(db, user, 1)
    first = credits.spend_idempotent(db, user, "royale_drop",
                                     "v40-replay")
    assert first["charged_now"] is True
    assert credits.balance(db, user) == 0
    replay = credits.spend_idempotent(db, user, "royale_drop",
                                      "v40-replay")
    assert replay["charged_now"] is False
    assert replay["credits_charged"] == 1
    assert credits.balance(db, user) == 0
    db.close()


def test_reverse_still_idempotent_and_grants_unchanged():
    db, user, _h = make_user(trial_days_from_now=5)
    set_balance(db, user, 10)
    credits.spend_idempotent(db, user, "starphone_call",
                             "v40-reverse-src")
    assert credits.balance(db, user) == 9
    r1 = credits.reverse_spend_idempotent(db, user, 1,
                                          "v40-reverse")
    r2 = credits.reverse_spend_idempotent(db, user, 1,
                                          "v40-reverse")
    assert r1["reversed_now"] is True and r2["reversed_now"] is False
    assert credits.balance(db, user) == 10
    # Grants: trial grant idempotent, packs/pricing untouched.
    credits.ensure_grants(db, user)
    credits.ensure_grants(db, user)
    assert credits.balance(db, user) == 10
    assert credits.CREDIT_PACKS[500] == 300
    assert credits.MONTHLY_CREDITS["multiverse"] == 30000
    assert credits.CREDIT_COSTS["royale_drop"] == 1
    db.close()


def test_deferred_maker_charge_rechecks_balance_at_flush():
    db, user, _h = make_user(trial_days_from_now=5)
    set_balance(db, user, 5)
    assert credits.defer_charge(db, user, "audiobook") == 5
    # Overlapping spend drains 1 before the creation is saved.
    credits.spend_idempotent(db, user, "royale_drop",
                             "v40-deferred-drain")
    assert credits.balance(db, user) == 4
    db.add(m.AiCreation(user_id=user.id, kind="caption",
                        prompt="v40 deferred test"))
    try:
        db.commit()
        raise AssertionError("flush should 402, not go negative")
    except HTTPException as exc:
        assert exc.status_code == 402
    db.rollback()
    assert credits.balance(db, user) == 4  # never negative
    assert (db.query(m.AiCreation)
            .filter(m.AiCreation.user_id == user.id).count()) == 0
    db.close()
