"""Privacy-safe activity learning: owner full, consented
pseudonymous preferences, default anonymous aggregate, opt-out
records nothing, scrubbing, isolation, export/delete."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(os.path.dirname(__file__),
                                "..", "..", "..", "packages", "db"))

import db_models as m  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402

from core import activity_learning as al  # noqa: E402


def _db():
    engine = create_engine("sqlite://")
    m.Base.metadata.create_all(engine)
    db = sessionmaker(bind=engine)()
    owner = m.User(email="smokey420ai@gmail.com", role="owner",
                   password_hash="x")
    user = m.User(email="user@example.com", role="user",
                  password_hash="x")
    other = m.User(email="other@example.com", role="user",
                   password_hash="x")
    db.add_all([owner, user, other])
    db.commit()
    return db, owner, user, other


def _rows(db, owner):
    return db.query(m.ExperienceBankEntry).filter(
        m.ExperienceBankEntry.owner_id == owner.id).all()


def test_default_user_aggregate_anonymous():
    db, owner, user, _ = _db()
    out = al.record_activity(
        db, user, surface="makers", action="logo",
        capability="image", provider="pollinations", ok=True,
        ms=1200, preferences={"style": "galaxy",
                              "prompt": "my secret idea",
                              "api_key": "sk-live-123"})
    assert out == {"recorded": True, "mode": "aggregate_only",
                   "source": "user_activity_aggregate"}
    row = _rows(db, owner)[0]
    blob = str(row.outcome) + row.content + row.title
    assert "pseudonym" not in row.outcome
    assert "preferences" not in row.outcome
    assert "user@example.com" not in blob
    assert "secret" not in blob and "sk-live" not in blob
    assert row.outcome["latency_bucket"] == "<5s"


def test_consented_preferences_pseudonymous_and_scrubbed():
    db, owner, user, other = _db()
    al.set_preferences_consent(db, user, True)
    al.record_activity(db, user, surface="gody", action="chat",
                       capability="chat", provider="gemini", ok=True,
                       preferences={"style": "galaxy", "rating": 5,
                                    "password": "hunter2",
                                    "message": "private words"})
    row = _rows(db, owner)[0]
    assert row.source == "user_activity_consented"
    assert row.outcome["pseudonym"] == al.pseudonym(user)
    assert row.outcome["preferences"] == {"style": "galaxy",
                                          "rating": 5}
    blob = str(row.outcome) + row.content
    assert "hunter2" not in blob and "private" not in blob
    # Isolation: other user exports nothing of this user's.
    assert al.export_learning_data(db, other)["rows"] == []
    mine = al.export_learning_data(db, user)["rows"]
    assert len(mine) == 1


def test_opt_out_records_nothing_and_delete():
    db, owner, user, _ = _db()
    al.set_preferences_consent(db, user, True)
    al.record_activity(db, user, surface="makers", action="meme",
                       ok=True, preferences={"style": "neon"})
    assert len(_rows(db, owner)) == 1
    out = al.delete_learning_data(db, user)
    assert out["deleted"] == 1
    assert out["consent"]["opted_out"] is True
    again = al.record_activity(db, user, surface="makers",
                               action="meme", ok=True)
    assert again == {"recorded": False, "reason": "opted_out"}
    assert _rows(db, owner) == []


def test_owner_full_activity():
    db, owner, user, _ = _db()
    out = al.record_activity(
        db, owner, surface="owner", action="approve_upgrade",
        capability="agents", provider="brain", ok=True, ms=42,
        preferences={"feature": "workforce", "token": "abc"})
    assert out["mode"] == "owner_full"
    row = _rows(db, owner)[0]
    assert row.source == "owner_activity"
    assert row.outcome["actor"] == "owner"
    assert row.outcome["ms"] == 42
    assert row.outcome["preferences"] == {"feature": "workforce"}
    summary = al.aggregate_summary(db, owner)
    assert summary["events"] == 1
    assert summary["preference_signals"]["feature"] == \
        {"workforce": 1}


def test_scrub_preferences_allowlist():
    assert al.scrub_preferences({
        "style": "galaxy", "email": "a@b.c", "prompt": "x",
        "rating": 4, "theme": "a" * 100,
        "model": "glm-4.5-flash"}) == {
        "style": "galaxy", "rating": 4, "model": "glm-4.5-flash"}
