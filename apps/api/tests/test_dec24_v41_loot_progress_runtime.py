"""v41 server loot/progress validation + runtime pass (Dec 24, 2026).

Loot: claim-once per (user, planet, canonical item_key
"<planet>|loot|<0-5>"), replay returns the original, invented
items / bad rarity 422, unknown planet 404, 200 new claims/day
cap 429 (replays bypass), free for everyone incl. owner James 0cr
with the same claim-once rules, locked account 403 on writes.
Progress: monotonic lexicographic max-merge, never regresses,
chapter cap 13 / checkpoint cap 99, tenant-isolated reads.
Runtime: langgraph lazy (not loaded by importing main), Neon
pool fail-fast config, dynamic_counts 30s TTL cache + explicit
invalidation. Migration 0024 sqlite round-trip included.
Exact 1,000,153 base untouched; pricing unchanged; no deploy.
HONEST LIMIT: server validates claim-once/monotonic/shape/caps;
it cannot prove client-side gameplay completion.
"""
from __future__ import annotations

import datetime as dt
import importlib.util
import os
import pathlib
import subprocess
import sys
import uuid

os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")
sys.path.insert(0, os.path.dirname(os.path.dirname(
    os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine, inspect, text  # noqa: E402

import db_models as m  # noqa: E402
import main  # noqa: E402
from core import registry_additions as additions  # noqa: E402
from core.deps import SessionLocal, init_db  # noqa: E402

init_db()
client = TestClient(main.app)
PW = "test-password-123"
ROOT = pathlib.Path(__file__).resolve().parents[3]
PLANET = "app-tool-123"


def headers(name="Explorer"):
    email = f"v41loot-{uuid.uuid4().hex[:12]}@example.com"
    r = client.post("/auth/register",
                    json={"email": email, "password": PW, "name": name})
    assert r.status_code in (200, 201), r.text
    token = r.json().get("token") or r.json().get("access_token")
    h = {"Authorization": f"Bearer {token}"}
    me = client.get("/auth/me", headers=h)
    assert me.status_code == 200, me.text
    return h, me.json()["user"]["id"]


def claim(h, planet=PLANET, slot=0, **extra):
    return client.post("/v1/loot/claim", headers=h, json={
        "planet_id": planet, "item_key": f"{planet}|loot|{slot}",
        **extra})


def test_claim_once_replay_returns_original_free_no_ledger():
    h, uid = headers("Loot A")
    r = claim(h, rarity="epic", equipped_to="companion")
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["already_claimed"] is False
    assert body["credits_charged"] == 0
    assert body["rarity"] == "epic" and body["equipped_to"] == "companion"
    # Replay with different rarity/equip: original wins, no duplicate.
    r2 = claim(h, rarity="mythic", equipped_to="avatar")
    assert r2.status_code == 200, r2.text
    assert r2.json()["already_claimed"] is True
    assert r2.json()["id"] == body["id"]
    assert r2.json()["rarity"] == "epic"
    assert r2.json()["credits_charged"] == 0
    db = SessionLocal()
    try:
        assert db.query(m.LootClaim).filter(
            m.LootClaim.user_id == uuid.UUID(uid)).count() == 1
        spends = db.query(m.CreditLedgerEntry).filter(
            m.CreditLedgerEntry.user_id == uuid.UUID(uid),
            m.CreditLedgerEntry.amount < 0).count()
        assert spends == 0  # free claim writes no charge
    finally:
        db.close()
    # Other slots / planets are distinct claims; list is own-only.
    assert claim(h, slot=1).json()["already_claimed"] is False
    assert claim(h, planet="movie-7", slot=0).status_code == 200
    got = client.get("/v1/loot", headers=h).json()
    assert got["count"] == 3 and got["credits_charged"] == 0
    filtered = client.get(f"/v1/loot?planet_id={PLANET}",
                          headers=h).json()
    assert filtered["count"] == 2
    h2, _ = headers("Loot B")
    assert client.get("/v1/loot", headers=h2).json()["count"] == 0
    # Fresh client: shared TestClient keeps register cookie.
    assert TestClient(main.app).get("/v1/loot").status_code == 401


def test_claim_validation_shape_rarity_planet():
    h, _ = headers("Loot Validate")
    bad_items = ["invented-sword", f"{PLANET}|loot|6",
                 f"{PLANET}|loot|-1", "movie-7|loot|0",
                 f"{PLANET}|loot|0|extra", f"{PLANET}loot0"]
    for item in bad_items:
        r = client.post("/v1/loot/claim", headers=h, json={
            "planet_id": PLANET, "item_key": item})
        assert r.status_code == 422, (item, r.text)
    r = claim(h, rarity="godlike")
    assert r.status_code == 422, r.text
    for planet in ("app-tool-999999", "movie-250001", "starquest-nexus",
                   "james-never-published-xyz", "../etc"):
        r = claim(h, planet=planet)
        assert r.status_code == 404, (planet, r.text)
    # Boundary canonical ids resolve (exact 1,000,153 ranges).
    assert claim(h, planet="app-tool-250153").status_code == 200
    assert claim(h, planet="tv-250000").status_code == 200
    assert client.get("/v1/loot?planet_id=nope-1",
                      headers=h).status_code == 404


def test_daily_cap_429_new_only_replay_bypasses():
    h, uid = headers("Loot Cap")
    assert claim(h).status_code == 200
    db = SessionLocal()
    try:
        now = dt.datetime.now(dt.timezone.utc)
        db.bulk_save_objects([
            m.LootClaim(user_id=uuid.UUID(uid),
                        planet_id=f"game-{1000 + i}",
                        item_key=f"game-{1000 + i}|loot|0",
                        rarity="common", equipped_to="avatar",
                        created_at=now)
            for i in range(199)])
        db.commit()
    finally:
        db.close()
    r = claim(h, planet="game-9999")
    assert r.status_code == 429, r.text
    assert "cap" in r.json()["detail"]
    # Replay of an existing claim is never blocked by the cap.
    r2 = claim(h)
    assert r2.status_code == 200 and r2.json()["already_claimed"] is True


def test_owner_same_rules_zero_and_locked_403_writes():
    owner, oid = headers("Owner Loot")
    db = SessionLocal()
    try:
        user = db.get(m.User, uuid.UUID(oid))
        user.role = "owner"
        db.commit()
    finally:
        db.close()
    r = claim(owner, planet="game-42", slot=3, rarity="legendary")
    assert r.status_code == 200 and r.json()["credits_charged"] == 0
    r2 = claim(owner, planet="game-42", slot=3)
    assert r2.json()["already_claimed"] is True  # no owner bypass
    assert r2.json()["id"] == r.json()["id"]

    locked, lid = headers("Locked Loot")
    assert claim(locked, planet="game-43").status_code == 200
    db = SessionLocal()
    try:
        user = db.get(m.User, uuid.UUID(lid))
        user.trial_ends_at = (dt.datetime.now(dt.timezone.utc)
                              - dt.timedelta(days=1))
        db.commit()
    finally:
        db.close()
    r = claim(locked, planet="game-44")
    assert r.status_code == 403 and "locked" in r.json()["detail"]
    r = client.post("/v1/story/progress", headers=locked, json={
        "planet_id": "game-43", "chapter": 1, "checkpoint": 1})
    assert r.status_code == 403
    # Reads of own data stay available while locked.
    assert client.get("/v1/loot", headers=locked).status_code == 200
    assert client.get("/v1/story/progress",
                      headers=locked).status_code == 200


def test_story_progress_monotonic_never_regresses_caps():
    h, _ = headers("Story A")

    def post(chapter, checkpoint, planet=PLANET):
        return client.post("/v1/story/progress", headers=h, json={
            "planet_id": planet, "chapter": chapter,
            "checkpoint": checkpoint})

    r = post(3, 2)
    assert r.status_code == 200, r.text
    assert (r.json()["chapter"], r.json()["checkpoint"]) == (3, 2)
    assert r.json()["accepted"] is True
    assert r.json()["credits_charged"] == 0
    # Lower chapter (even with higher checkpoint) never regresses.
    r = post(2, 99)
    assert (r.json()["chapter"], r.json()["checkpoint"]) == (3, 2)
    assert r.json()["regressed_ignored"] is True
    # Same chapter, lower checkpoint ignored; higher accepted.
    assert post(3, 1).json()["checkpoint"] == 2
    r = post(3, 5)
    assert (r.json()["chapter"], r.json()["checkpoint"]) == (3, 5)
    # Advancing a chapter may reset checkpoint to 0.
    r = post(4, 0)
    assert (r.json()["chapter"], r.json()["checkpoint"]) == (4, 0)
    assert r.json()["accepted"] is True
    # Caps: chapter 13 ok, 14 / checkpoint 100 / negatives 422.
    assert post(13, 99).status_code == 200
    assert post(14, 0).status_code == 422
    assert post(13, 100).status_code == 422
    assert post(-1, 0).status_code == 422
    assert post(1, 0, planet="nope-1").status_code == 404
    got = client.get(f"/v1/story/progress?planet_id={PLANET}",
                      headers=h).json()
    assert got["count"] == 1
    assert got["progress"][0]["chapter"] == 13
    assert got["max_chapter"] == 13
    h2, _ = headers("Story B")
    assert client.get("/v1/story/progress",
                      headers=h2).json()["count"] == 0
    assert TestClient(main.app).get(
        "/v1/story/progress").status_code == 401


def test_counts_base_exact_and_ttl_cache_invalidation():
    r = client.get("/v1/planets/counts")
    assert r.status_code == 200, r.text
    assert r.json()["base_total"] == 1000153
    db = SessionLocal()
    slug = f"v41-cache-{uuid.uuid4().hex[:8]}"
    try:
        additions.invalidate_counts_cache()
        before = additions.dynamic_counts(db)["total"]
        row = m.MainMultiverseAddition(
            kind="planet", slug=slug, title="V41 Cache Probe",
            planet_class="featured", payload={}, status="published",
            version=1,
            published_at=dt.datetime.now(dt.timezone.utc))
        db.add(row)
        db.commit()
        # Within TTL the cached value is served (documented bound)…
        assert additions.dynamic_counts(db)["total"] == before
        # …and explicit invalidation (publish/rollback path) refreshes.
        additions.invalidate_counts_cache()
        assert additions.dynamic_counts(db)["total"] == before + 1
        # Mutating a returned dict cannot poison the cache.
        additions.dynamic_counts(db)["total"] = -1
        assert additions.dynamic_counts(db)["total"] == before + 1
        db.delete(row)
        db.commit()
    finally:
        additions.invalidate_counts_cache()
        db.close()


def test_runtime_lazy_langgraph_and_pool_config():
    api_dir = ROOT / "apps" / "api"
    env = {**os.environ, "ENV": "dev", "SEED_DEMO": "false",
           "DATABASE_URL": "sqlite:////tmp/v41-lazy-check.db"}
    code = ("import sys, time; t = time.perf_counter(); import main; "
            "print(f'{time.perf_counter() - t:.2f}'); "
            "assert 'langgraph' not in sys.modules, "
            "'langgraph must lazy-load on first agent run'; "
            "assert 'langchain_core' not in sys.modules")
    r = subprocess.run([sys.executable, "-c", code], cwd=api_dir,
                       env=env, capture_output=True, text=True,
                       timeout=180)
    assert r.returncode == 0, r.stderr[-2000:]
    # Postgres pool branch (engine creation does not connect).
    env2 = {**env,
            "DATABASE_URL": "postgresql+psycopg://u:p@localhost:5432/db"}
    code2 = ("import main; from core import deps; "
             "k = deps._engine_kwargs; "
             "assert k['pool_timeout'] == 10, k; "
             "assert k['pool_pre_ping'] is True; "
             "assert k['pool_size'] == 2 and k['max_overflow'] == 2; "
             "assert k['connect_args']['connect_timeout'] == 10")
    r2 = subprocess.run([sys.executable, "-c", code2], cwd=api_dir,
                        env=env2, capture_output=True, text=True,
                        timeout=180)
    assert r2.returncode == 0, r2.stderr[-2000:]


def test_migration_0024_sqlite_round_trip():
    path = (ROOT / "packages" / "db" / "alembic" / "versions"
            / "0024_v41_loot_progress.py")
    spec = importlib.util.spec_from_file_location("migration_0024", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    assert mod.revision == "0024_v41_loot_progress"
    assert mod.down_revision == "0023_v40_royale_lobby"
    engine = create_engine(
        "sqlite:///" + str(pathlib.Path("/tmp")
                           / ("v41-mig-" + uuid.uuid4().hex[:8] + ".db")))
    with engine.begin() as conn:
        conn.execute(text("CREATE TABLE users (id CHAR(32) PRIMARY KEY)"))
    from alembic.migration import MigrationContext
    from alembic.operations import Operations
    expected = {"loot_claims", "story_progress"}
    with engine.begin() as conn:
        ctx = MigrationContext.configure(conn)
        with Operations.context(ctx):
            mod.upgrade()
    assert expected <= set(inspect(engine).get_table_names())
    uniques = {t: {tuple(u["column_names"]) for u in
                   inspect(engine).get_unique_constraints(t)}
               for t in expected}
    assert ("user_id", "planet_id", "item_key") in uniques["loot_claims"]
    assert ("user_id", "planet_id") in uniques["story_progress"]
    checks = {t: {c["name"] for c in
                  inspect(engine).get_check_constraints(t)}
              for t in expected}
    assert "ck_loot_claims_rarity" in checks["loot_claims"]
    assert "ck_story_progress_chapter" in checks["story_progress"]
    with engine.begin() as conn:
        ctx = MigrationContext.configure(conn)
        with Operations.context(ctx):
            mod.downgrade()
    assert not (expected & set(inspect(engine).get_table_names()))
    with engine.begin() as conn:
        ctx = MigrationContext.configure(conn)
        with Operations.context(ctx):
            mod.upgrade()
    assert expected <= set(inspect(engine).get_table_names())
    engine.dispose()
