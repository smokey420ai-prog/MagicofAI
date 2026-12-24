"""v26 200,153 completeness wave (Dec 23, 2026, James: "Keep
building till get get to 200,153 planets").

Truth: base already exactly 200,153 (50,153 app/tool + 50,000
movie + 50,000 game + 50,000 TV) + James-published dynamic. This
wave deepens completeness across all of them, never inflates:
- mini-game engines 12 -> 15 playable (copy already claimed 15)
- mini-game play credit-gated (minigame_play 1/day/planet,
  idempotent same-day replays, owner 0) — free-practice leak closed
- skill learning paths for every skill moon (was capped 6 of 8)
- dual-hash 12-char uniqueness fingerprints (32-bit expected ~5
  birthday collisions at 200,153 scale)
- citizen name pools 14,400 -> 86,400 combinations
- app/tool app-feature parity (6 each), tool features 10 -> 14
"""
from __future__ import annotations

import datetime as dt
import os
import re
import sys
import tempfile
import uuid
from pathlib import Path

import pytest

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "dec23-v26.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

import db_models as m  # noqa: E402
from core import credits  # noqa: E402
from core.deps import SessionLocal, init_db  # noqa: E402

init_db()
REPO = Path(__file__).resolve().parents[3]
WEB = REPO / "apps" / "web"

ENGINES = ["trivia", "hidden", "sorting", "rhythm", "pattern", "target",
           "number", "story", "builder", "care", "maze", "race",
           "constellation", "echo", "garden"]


def make_user(db, *, role="user"):
    user = m.User(
        email=f"v26-{uuid.uuid4().hex[:12]}@example.com",
        role=role,
        trial_ends_at=dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=7),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@pytest.fixture()
def db():
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()


def test_exact_200153_count_copy_and_no_inflation():
    # Superseded Dec 23, 2026 11:29 PM EST by James's explicit
    # +800,000 expansion: exact base is now 1,000,153 (v27).
    version = (WEB / "lib" / "version.ts").read_text()
    assert "exactly 1,000,153 base planets" in version
    assert "250,153 app/tool + 250,000 movie + 250,000 game + 250,000 TV" in version
    # SW version in version.ts must match sw.js exactly (any release).
    import re as _re
    m = _re.search(r'SW_VERSION = "([^"]+)"', version)
    assert m, "SW_VERSION missing"
    sw = (WEB / "public" / "sw.js").read_text()
    assert m.group(1) in sw


def test_fifteen_playable_engines_declared_and_rendered():
    pkg = (WEB / "lib" / "planetPackage.ts").read_text()
    panel = (WEB / "components" / "PlanetPackagePanel.tsx").read_text()
    for engine in ENGINES:
        assert f'{{ id: "{engine}"' in pkg, engine
        assert f'engine === "{engine}"' in panel, engine
    assert "One of 15 playable engines" in panel


def test_minigame_play_credit_gated_no_free_practice():
    panel = (WEB / "components" / "PlanetPackagePanel.tsx").read_text()
    assert "Free practice" not in panel
    assert "free practice" not in panel
    assert 'kind: "minigame_play"' in panel
    assert "minigame_play:${planet}:${engine}:${day}" in panel
    assert "Play mini-game · 1 credit (owner free)" in panel
    assert credits.CREDIT_COSTS["minigame_play"] == 1
    assert "minigame_play" in credits.CREDIT_ACTION_SURFACES
    tools = (REPO / "apps" / "api" / "routers" / "tools.py").read_text()
    assert '"minigame_play"' in tools  # allowlisted charge kind


def test_minigame_charge_once_per_day_key_owner_free(db):
    user = make_user(db)
    credits.ensure_grants(db, user)
    before = credits.balance(db, user)
    key = "minigame_play:Velvet Harbor #1:constellation:20000"
    first = credits.spend_idempotent(db, user, "minigame_play", key)
    assert first["charged_now"] is True
    assert first["credits_charged"] == 1  # min 1 at any tier rate
    replay = credits.spend_idempotent(db, user, "minigame_play", key)
    assert replay["charged_now"] is False  # same-day replay included
    assert before - credits.balance(db, user) == 1  # never double-charged
    owner = make_user(db, role="owner")
    out = credits.spend_idempotent(db, owner, "minigame_play", key)
    assert out["credits_charged"] == 0 and out["owner_free"] is True


def test_skill_paths_cover_every_skill_moon():
    deep = (WEB / "lib" / "deepDetail.ts").read_text()
    assert "skills.slice(0, 6)" not in deep
    assert "return skills.map((skill)" in deep


def test_dual_hash_fingerprint():
    deep = (WEB / "lib" / "deepDetail.ts").read_text()
    assert "planetHash(`v26|" in deep
    assert 'return `${a}-${b}`;' in deep


def test_citizen_name_pools_expanded():
    pkg = (WEB / "lib" / "planetPackage.ts").read_text()
    for const, minimum in [("CITIZEN_FIRST", 60), ("CITIZEN_LAST", 40),
                           ("CITIZEN_HOUSES", 36)]:
        block = re.search(rf"const {const} = \[(.*?)\];", pkg, re.S).group(1)
        assert block.count('"') // 2 >= minimum, const
    assert "86,400 name combinations" in pkg


def test_app_tool_feature_parity_and_tool_pool():
    pkg = (WEB / "lib" / "planetPackage.ts").read_text()
    for name in ["Agent Crew Bay", "Launch & Publish Dock",
                 "Oracle Search Portal", "Credit Store & Upgrades",
                 "Voice Note Studio", "Wallpaper & Poster Press",
                 "Journey Route Planner", "Home Galaxy Annex"]:
        assert name in pkg, name
    # every new feature href is a real route directory
    for href in ["/ship-ai", "/starwire", "/search-planet", "/pricing",
                 "/voice", "/wallpapers", "/network", "/my-galaxy"]:
        assert (WEB / "app" / "(user)" / href.strip("/")).exists() or \
            (WEB / "app" / href.strip("/")).exists(), href
