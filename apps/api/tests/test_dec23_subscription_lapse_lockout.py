"""Subscription lapse lockout + credits exhausted + no refunds
(James, Dec 23, 2026 6:05 PM EST): month ends unpaid -> account locks
until renewal; trial expiry same; credits out mid-month -> actions
blocked until pack/renewal; owner never locked; data preserved.
State machine in core.plans.subscription_access / get_user_tier."""
from __future__ import annotations
import datetime as dt
import os, sys, tempfile, uuid
os.environ.setdefault("DATABASE_URL", "sqlite:///" + os.path.join(tempfile.mkdtemp(), "lapse-test.db"))
os.environ.setdefault("SEED_DEMO", "false"); os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "packages", "db"))
from decimal import Decimal
from fastapi.testclient import TestClient
import main
import db_models as m
from core import plans
from core.deps import SessionLocal, init_db

init_db(); client = TestClient(main.app); PW = "test-password-123"
NOW = dt.datetime.now(dt.timezone.utc)


def make_user(trial_days_ago=30):
    email = f"lapse-{uuid.uuid4().hex[:10]}@example.com"
    r = client.post("/auth/register", json={"email": email, "password": PW, "name": "Lapse"})
    assert r.status_code in (200, 201), r.text
    db = SessionLocal()
    user = db.query(m.User).filter(m.User.email == email).first()
    user.trial_ends_at = NOW - dt.timedelta(days=trial_days_ago)
    db.commit(); db.refresh(user)
    return db, user


def add_sub(db, user, status, paid_days_ago, plan="creator"):
    sub = m.Subscription(user_id=user.id, plan=plan, status=status,
                         created_at=NOW - dt.timedelta(days=paid_days_ago + 5))
    db.add(sub)
    if paid_days_ago is not None:
        db.add(m.Invoice(user_id=user.id,
                         invoice_number=f"INV-{uuid.uuid4().hex[:8].upper()}",
                         description="monthly", amount=Decimal("10.00"),
                         currency="USD", status="paid",
                         issued_at=NOW - dt.timedelta(days=paid_days_ago)))
    db.commit(); db.refresh(sub)
    return sub


def test_trial_ended_locks_until_paid():
    db, user = make_user()
    assert plans.get_user_tier(db, user) == "locked"
    assert plans.lock_reason(db, user) == "trial_ended"
    assert "locked" in plans.lock_message(db, user)
    assert "no-refunds" in plans.lock_message(db, user)


def test_active_within_paid_period_then_locks_at_period_end():
    db, user = make_user()
    add_sub(db, user, "active", paid_days_ago=10)
    assert plans.get_user_tier(db, user) == "creator"
    db2, user2 = make_user()
    add_sub(db2, user2, "active", paid_days_ago=40)  # month ended, no renewal invoice
    assert plans.get_user_tier(db2, user2) == "locked"
    assert plans.lock_reason(db2, user2) == "period_ended_unpaid"


def test_canceled_keeps_access_to_period_end_only():
    db, user = make_user()
    add_sub(db, user, "canceled", paid_days_ago=10)
    assert plans.get_user_tier(db, user) == "creator"
    db2, user2 = make_user()
    add_sub(db2, user2, "canceled", paid_days_ago=40)
    assert plans.get_user_tier(db2, user2) == "locked"


def test_past_due_grace_then_lock_and_renewal_unlocks():
    db, user = make_user()
    sub = add_sub(db, user, "past_due", paid_days_ago=33)  # period 32d + grace 3d
    assert plans.get_user_tier(db, user) == "creator"
    db2, user2 = make_user()
    add_sub(db2, user2, "past_due", paid_days_ago=40)
    assert plans.get_user_tier(db2, user2) == "locked"
    assert plans.lock_reason(db2, user2) == "past_due_grace_ended"
    # Renewal payment (invoice.paid webhook sets active + new invoice) unlocks.
    sub.status = "active"
    db.add(m.Invoice(user_id=user.id, invoice_number=f"INV-{uuid.uuid4().hex[:8].upper()}",
                     description="renewal", amount=Decimal("10.00"),
                     currency="USD", status="paid", issued_at=NOW))
    db.commit()
    assert plans.get_user_tier(db, user) == "creator"
    assert plans.lock_reason(db, user) is None


def test_unpaid_and_incomplete_expired_locked_owner_never():
    for status in ("unpaid", "incomplete_expired"):
        db, user = make_user()
        add_sub(db, user, status, paid_days_ago=5)
        assert plans.get_user_tier(db, user) == "locked", status
    db, user = make_user()
    user.role = "owner"; db.commit()
    assert plans.get_user_tier(db, user) == "owner"
    assert plans.lock_reason(db, user) is None
