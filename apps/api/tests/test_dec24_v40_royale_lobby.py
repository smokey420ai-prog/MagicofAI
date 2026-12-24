"""v40 Magic Royale human lobby + party boards (Dec 24, 2026).

Royale: oldest-open matchmaking (party teammates share a team,
blocked pairs never seated together), ready/host/majority start,
10s countdown with seed-derived AI bots labelled "AI bot" (never
rows, never passed off as humans), 45s lobby auto-countdown,
1-credit drop via the atomic idempotent spend (owner 0, replay
no double-charge, insufficient releases the seat uncharged,
leave-before-drop free), locked 403 except status/leave,
first-claim unique placements, kills cap 23, winner min-duration
guard, stars claim-once, append-only event seq under parallel
ready posts, participants-only reads, server-truth stats.

Party boards: append-only party_events feed, per-member-per-
objective tokens (hash stored) issued on start, board completion
requires token + minimum elapsed + 5s cooldown, monotonic
clamped progress, claim-once main reward; legacy party action
endpoints stay backward compatible and write board events.
Completion is client-attested; token/cooldown are anti-farm
friction, not proof of play.

Migration 0023 sqlite upgrade/downgrade round-trip included.
Exact 1,000,153 base untouched; no deploy/spending/test charges.
"""
from __future__ import annotations

import datetime as dt
import importlib.util
import os
import pathlib
import sys
import threading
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
from core import credits  # noqa: E402
from core.deps import SessionLocal, init_db  # noqa: E402
from db_models.starphone import PartyEvent, PartyObjectiveToken  # noqa: E402

init_db()
client = TestClient(main.app)
PW = "test-password-123"
ROOT = pathlib.Path(__file__).resolve().parents[3]


def headers(name="Explorer"):
    email = f"v40royale-{uuid.uuid4().hex[:12]}@example.com"
    r = client.post("/auth/register",
                    json={"email": email, "password": PW,
                          "name": name})
    assert r.status_code in (200, 201), r.text
    token = r.json().get("access_token") or r.json().get("token")
    h = {"Authorization": f"Bearer {token}"}
    me = client.get("/auth/me", headers=h)
    assert me.status_code == 200, me.text
    return h, me.json()["user"]["id"]


def close_open_matches():
    """Isolate queue tests from earlier lobbies in the shared DB."""
    db = SessionLocal()
    try:
        for match in db.query(m.RoyaleMatch).filter(
                m.RoyaleMatch.status.in_(
                    ("queue", "lobby", "countdown", "live"))).all():
            match.status = "finished"
        db.commit()
    finally:
        db.close()


def queue(h, mode="solo", **extra):
    r = client.post("/v1/royale/queue", headers=h,
                    json={"mode": mode, **extra})
    assert r.status_code == 200, r.text
    return r.json()["match"]


def balance(user_id):
    db = SessionLocal()
    try:
        user = db.get(m.User, uuid.UUID(user_id))
        credits.ensure_grants(db, user)
        return credits.balance(db, user)
    finally:
        db.close()


def set_balance(user_id, target):
    db = SessionLocal()
    try:
        user = db.get(m.User, uuid.UUID(user_id))
        credits.ensure_grants(db, user)
        bal = credits.balance(db, user)
        if bal != target:
            db.add(m.CreditLedgerEntry(
                user_id=user.id, amount=target - bal,
                kind="adjustment",
                grant_key=f"v40-royale-adjust:{uuid.uuid4().hex}",
                note="test balance set"))
            db.commit()
    finally:
        db.close()


def backdate_match(code, created_seconds_ago=None,
                   start_seconds_ago=None):
    db = SessionLocal()
    try:
        match = (db.query(m.RoyaleMatch)
                 .filter(m.RoyaleMatch.code == code).first())
        now = dt.datetime.now(dt.timezone.utc)
        if created_seconds_ago is not None:
            match.created_at = now - dt.timedelta(
                seconds=created_seconds_ago)
        if start_seconds_ago is not None:
            match.start_at = now - dt.timedelta(
                seconds=start_seconds_ago)
        db.commit()
    finally:
        db.close()


def test_queue_fill_party_team_bot_count_labelled_and_polling():
    close_open_matches()
    a, _aid = headers("Royale A")
    b, _bid = headers("Royale B")
    c, _cid = headers("Royale C")
    party = f"PARTY-{uuid.uuid4().hex[:6].upper()}"
    ma = queue(a, "squad", party_code=party)
    assert ma["status"] == "queue" and ma["human_count"] == 1
    assert ma["bot_count"] == 23
    assert all(bot["label"] == "AI bot" and bot["is_bot"]
               for bot in ma["bots"])
    mb = queue(b, "squad", party_code=party)
    assert mb["code"] == ma["code"]  # oldest open match fills
    assert mb["status"] == "lobby" and mb["human_count"] == 2
    # Party teammates share a team.
    assert mb["me"]["team"] == ma["me"]["team"]
    mc = queue(c, "squad")
    assert mc["code"] == ma["code"] and mc["human_count"] == 3
    # Requeue is idempotent, no duplicate seat.
    again = queue(a, "squad", party_code=party)
    assert again["code"] == ma["code"]
    assert again["human_count"] == 3
    # Host starts: countdown, bot fill frozen at 24 - 3 humans.
    r = client.post(f"/v1/royale/matches/{ma['code']}/start",
                    headers=a, json={})
    assert r.status_code == 200, r.text
    match = r.json()["match"]
    assert match["status"] == "countdown"
    assert match["bot_count"] == 21
    assert len(match["roster"]) == 24
    assert sum(1 for row in match["roster"] if row["is_bot"]) == 21
    assert all(row["label"] == "AI bot"
               for row in match["roster"] if row["is_bot"])
    assert match["party_voice"]["party_code"] == ma["code"]
    assert match["party_voice"]["mesh_cap"] == 4
    assert match["party_voice"]["host_credits"] == 2
    # Bots are derived, never rows.
    db = SessionLocal()
    try:
        rows = (db.query(m.RoyaleMatchPlayer)
                .filter(m.RoyaleMatchPlayer.match_id
                        == uuid.UUID(match["id"])).count())
        assert rows == 3
    finally:
        db.close()
    # Polling: events since_seq + unchanged since_version.
    r = client.get(f"/v1/royale/matches/{ma['code']}", headers=b,
                   params={"since_seq": 0})
    assert r.status_code == 200, r.text
    kinds = [e["kind"] for e in r.json()["events"]]
    assert kinds.count("joined") == 3 and "countdown" in kinds
    seqs = [e["seq"] for e in r.json()["events"]]
    assert seqs == sorted(seqs) and len(set(seqs)) == len(seqs)
    version = r.json()["version"]
    last = r.json()["last_seq"]
    r = client.get(f"/v1/royale/matches/{ma['code']}", headers=b,
                   params={"since_version": version,
                           "since_seq": last})
    assert r.json()["unchanged"] is True
    assert r.json()["match"] is None
    assert r.json()["events"] == []


def test_ready_majority_start_and_host_start():
    close_open_matches()
    a, _ = headers("Majority A")
    b, _ = headers("Majority B")
    ma = queue(a, "duo")
    queue(b, "duo")
    # Non-host with nobody ready cannot start.
    r = client.post(f"/v1/royale/matches/{ma['code']}/start",
                    headers=b, json={})
    assert r.status_code == 403, r.text
    client.post(f"/v1/royale/matches/{ma['code']}/ready",
                headers=b, json={})
    # 1/2 ready is not a majority.
    r = client.post(f"/v1/royale/matches/{ma['code']}/start",
                    headers=b, json={})
    assert r.status_code == 403, r.text
    client.post(f"/v1/royale/matches/{ma['code']}/ready",
                headers=a, json={})
    r = client.post(f"/v1/royale/matches/{ma['code']}/start",
                    headers=b, json={})
    assert r.status_code == 200, r.text
    assert r.json()["match"]["status"] == "countdown"
    assert r.json()["match"]["bot_count"] == 22
    # Heartbeat reports countdown state, free.
    r = client.post(f"/v1/royale/matches/{ma['code']}/heartbeat",
                    headers=a, json={})
    assert r.status_code == 200 and r.json()["credits_charged"] == 0
    assert r.json()["ready_count"] == 2


def test_drop_charge_once_replay_leave_uncharged():
    close_open_matches()
    a, aid = headers("Drop A")
    b, bid = headers("Drop B")
    ma = queue(a, "duo")
    queue(b, "duo")
    bal_b = balance(bid)
    r = client.post(f"/v1/royale/matches/{ma['code']}/leave",
                    headers=b, json={})
    assert r.status_code == 200, r.text
    assert r.json()["credits_charged"] == 0
    assert r.json()["charged"] is False
    assert balance(bid) == bal_b  # leave before drop is free
    bal_a = balance(aid)
    client.post(f"/v1/royale/matches/{ma['code']}/start",
                headers=a, json={})
    r = client.post(f"/v1/royale/matches/{ma['code']}/drop",
                    headers=a, json={})
    assert r.status_code == 200, r.text
    assert r.json()["credits_charged"] == 1
    assert r.json()["charged_now"] is True
    assert balance(aid) == bal_a - 1
    r = client.post(f"/v1/royale/matches/{ma['code']}/drop",
                    headers=a, json={})
    assert r.status_code == 200, r.text
    assert r.json()["credits_charged"] == 0
    assert r.json()["charged_now"] is False
    assert balance(aid) == bal_a - 1  # replay never double-charges
    stats = client.get("/v1/royale/stats", headers=a).json()
    assert stats["matches"] == 1 and stats["stars"] == 0


def test_insufficient_drop_releases_seat_uncharged():
    close_open_matches()
    a, aid = headers("Broke A")
    set_balance(aid, 0)
    ma = queue(a, "solo")
    client.post(f"/v1/royale/matches/{ma['code']}/start",
                headers=a, json={})
    r = client.post(f"/v1/royale/matches/{ma['code']}/drop",
                    headers=a, json={})
    assert r.status_code == 402, r.text
    assert "Out of credits" in r.json()["detail"]
    assert balance(aid) == 0
    r = client.get(f"/v1/royale/matches/{ma['code']}", headers=a)
    assert r.status_code == 200, r.text
    assert r.json()["match"]["me"]["status"] == "left"
    assert r.json()["match"]["me"]["charged"] is False
    assert r.json()["match"]["status"] == "abandoned"
    r = client.post(f"/v1/royale/matches/{ma['code']}/drop",
                    headers=a, json={})
    assert r.status_code == 409, r.text
    assert balance(aid) == 0


def test_owner_drop_zero_and_locked_403_except_status_leave():
    close_open_matches()
    owner, oid = headers("Owner Royale")
    db = SessionLocal()
    try:
        user = db.get(m.User, uuid.UUID(oid))
        user.role = "owner"
        db.commit()
    finally:
        db.close()
    ma = queue(owner, "solo")
    client.post(f"/v1/royale/matches/{ma['code']}/start",
                headers=owner, json={})
    r = client.post(f"/v1/royale/matches/{ma['code']}/drop",
                    headers=owner, json={})
    assert r.status_code == 200, r.text
    assert r.json()["credits_charged"] == 0
    db = SessionLocal()
    try:
        assert (db.query(m.CreditLedgerEntry).filter(
            m.CreditLedgerEntry.user_id == uuid.UUID(oid),
            m.CreditLedgerEntry.grant_key
            == f"spend:royale-match:{ma['id']}").count()) == 0
    finally:
        db.close()
    # Locked account: queue/ready/drop 403, status/leave allowed.
    close_open_matches()
    locked, lid = headers("Locked Royale")
    ml = queue(locked, "solo")
    db = SessionLocal()
    try:
        user = db.get(m.User, uuid.UUID(lid))
        user.trial_ends_at = dt.datetime.now(
            dt.timezone.utc) - dt.timedelta(days=1)
        db.commit()
    finally:
        db.close()
    r = client.post(f"/v1/royale/matches/{ml['code']}/ready",
                    headers=locked, json={})
    assert r.status_code == 403 and "locked" in r.json()["detail"]
    r = client.post(f"/v1/royale/matches/{ml['code']}/start",
                    headers=locked, json={})
    assert r.status_code == 403
    r = client.get(f"/v1/royale/matches/{ml['code']}",
                   headers=locked)
    assert r.status_code == 200, r.text
    r = client.post(f"/v1/royale/matches/{ml['code']}/leave",
                    headers=locked, json={})
    assert r.status_code == 200, r.text
    r = client.post("/v1/royale/queue", headers=locked,
                    json={"mode": "solo"})
    assert r.status_code == 403 and "locked" in r.json()["detail"]


def test_placement_unique_kills_cap_winner_guard_reward_claim_once():
    close_open_matches()
    a, _aid = headers("Report A")
    b, _bid = headers("Report B")
    ma = queue(a, "duo")
    queue(b, "duo")
    client.post(f"/v1/royale/matches/{ma['code']}/start",
                headers=a, json={})
    for h in (a, b):
        r = client.post(f"/v1/royale/matches/{ma['code']}/drop",
                        headers=h, json={})
        assert r.status_code == 200, r.text
    # Live for 30s: winner guard blocks placement 1.
    backdate_match(ma["code"], start_seconds_ago=30)
    r = client.post(f"/v1/royale/matches/{ma['code']}/report",
                    headers=a, json={"placement": 1, "kills": 5})
    assert r.status_code == 409, r.text
    # Kills cap: 23 other seats.
    r = client.post(f"/v1/royale/matches/{ma['code']}/report",
                    headers=a, json={"placement": 2, "kills": 24})
    assert r.status_code == 422, r.text
    r = client.post(f"/v1/royale/matches/{ma['code']}/report",
                    headers=a, json={"placement": 25, "kills": 0})
    assert r.status_code == 422, r.text
    # First claim wins placement 2: stars max(2,24)+3*3 = 33.
    r = client.post(f"/v1/royale/matches/{ma['code']}/report",
                    headers=a, json={"placement": 2, "kills": 3})
    assert r.status_code == 200, r.text
    assert r.json()["stars"] == 33
    assert r.json()["already_claimed"] is False
    r = client.post(f"/v1/royale/matches/{ma['code']}/report",
                    headers=b, json={"placement": 2, "kills": 0})
    assert r.status_code == 409, r.text
    r = client.post(f"/v1/royale/matches/{ma['code']}/report",
                    headers=b, json={"placement": 3, "kills": 0})
    assert r.status_code == 200, r.text
    assert r.json()["stars"] == 23
    assert r.json()["match"]["status"] == "finished"
    # Replay cannot re-claim or change the result.
    r = client.post(f"/v1/royale/matches/{ma['code']}/report",
                    headers=a, json={"placement": 1, "kills": 23})
    assert r.status_code == 200, r.text
    assert r.json()["already_claimed"] is True
    assert r.json()["stars"] == 33
    stats = client.get("/v1/royale/stats", headers=a).json()
    assert stats["matches"] == 1 and stats["wins"] == 0
    assert stats["stars"] == 33 and stats["kills"] == 3
    assert stats["best_placement"] == 2
    # Winner after the guard window: 25 + 23*3 = 94 stars.
    close_open_matches()
    w, _wid = headers("Winner W")
    mw = queue(w, "solo")
    client.post(f"/v1/royale/matches/{mw['code']}/start",
                headers=w, json={})
    client.post(f"/v1/royale/matches/{mw['code']}/drop",
                headers=w, json={})
    backdate_match(mw["code"], start_seconds_ago=120)
    r = client.post(f"/v1/royale/matches/{mw['code']}/report",
                    headers=w, json={"placement": 1, "kills": 23})
    assert r.status_code == 200, r.text
    assert r.json()["stars"] == 94
    stats = client.get("/v1/royale/stats", headers=w).json()
    assert stats["wins"] == 1 and stats["stars"] == 94


def test_lobby_auto_countdown_and_blocked_matchmaking():
    close_open_matches()
    a, _aid = headers("Lobby A")
    ma = queue(a, "rumble")
    backdate_match(ma["code"], created_seconds_ago=50)
    r = client.get(f"/v1/royale/matches/{ma['code']}", headers=a)
    assert r.status_code == 200, r.text
    assert r.json()["match"]["status"] == "countdown"
    assert r.json()["match"]["bot_count"] == 23
    assert r.json()["countdown_seconds"] is not None
    # New queuer does not join the stale lobby.
    b, _bid = headers("Lobby B")
    mb = queue(b, "rumble")
    assert mb["code"] != ma["code"]
    # Blocked pairs are never seated together.
    close_open_matches()
    x, xid = headers("Block X")
    y, yid = headers("Block Y")
    mx = queue(x, "solo")
    db = SessionLocal()
    try:
        db.add(m.UserPreference(
            user_id=uuid.UUID(yid),
            preferences={"blocked_user_ids": [xid]}))
        db.commit()
    finally:
        db.close()
    my = queue(y, "solo")
    assert my["code"] != mx["code"]
    # Participants-only read + auth required.
    z, _zid = headers("Outsider Z")
    r = client.get(f"/v1/royale/matches/{mx['code']}", headers=z)
    assert r.status_code == 404
    fresh = TestClient(main.app)  # no session cookie
    r = fresh.post("/v1/royale/queue", json={"mode": "solo"})
    assert r.status_code == 401


def test_event_seq_parallel_ready_posts():
    close_open_matches()
    members = [headers(f"Parallel {i}") for i in range(4)]
    ma = queue(members[0][0], "squad")
    for h, _uid in members[1:]:
        assert queue(h, "squad")["code"] == ma["code"]
    barrier = threading.Barrier(4)
    results = []

    def ready_worker(h):
        c = TestClient(main.app)
        barrier.wait(timeout=10)
        r = c.post(f"/v1/royale/matches/{ma['code']}/ready",
                   headers=h, json={})
        results.append(r.status_code)

    threads = [threading.Thread(target=ready_worker, args=(h,))
               for h, _uid in members]
    for t in threads:
        t.start()
    for t in threads:
        t.join(timeout=30)
    assert results == [200, 200, 200, 200], results
    r = client.get(f"/v1/royale/matches/{ma['code']}",
                   headers=members[0][0], params={"since_seq": 0})
    seqs = [e["seq"] for e in r.json()["events"]]
    assert seqs == list(range(1, len(seqs) + 1)), seqs
    kinds = [e["kind"] for e in r.json()["events"]]
    assert kinds.count("joined") == 4
    assert kinds.count("ready") == 4


# --- party boards ------------------------------------------------------

def make_party(host, guest=None):
    r = client.post("/v1/starphone/party", headers=host, json={
        "planet_id": "magic-royale", "activity_kind": "quest",
        "title": "Board test party"})
    assert r.status_code == 200, r.text
    code = r.json()["party"]["code"]
    if guest is not None:
        r = client.post("/v1/starphone/party/join", headers=guest,
                        json={"code": code})
        assert r.status_code == 200, r.text
    return code


def token_for(tokens, objective_key):
    return next(t["token"] for t in tokens
                if t["objective_key"] == objective_key)


def age_party_tokens(code, issued_seconds_ago=30,
                     completed_seconds_ago=None):
    db = SessionLocal()
    try:
        now = dt.datetime.now(dt.timezone.utc)
        for row in db.query(PartyObjectiveToken).filter(
                PartyObjectiveToken.party_code == code).all():
            row.issued_at = now - dt.timedelta(
                seconds=issued_seconds_ago)
            if completed_seconds_ago is not None \
                    and row.last_completed_at is not None:
                row.last_completed_at = now - dt.timedelta(
                    seconds=completed_seconds_ago)
        db.commit()
    finally:
        db.close()


def test_party_board_token_cooldown_feed_and_claim_once():
    host, _hid = headers("Board Host")
    guest, _gid = headers("Board Guest")
    code = make_party(host, guest)
    r = client.post(f"/v1/starphone/party/{code}/start",
                    headers=host, json={})
    assert r.status_code == 200, r.text
    tokens = r.json()["objective_tokens"]
    assert {t["objective_key"] for t in tokens} == {
        "objective-1", "objective-2", "objective-3", "main"}
    # Only hashes are stored.
    db = SessionLocal()
    try:
        rows = db.query(PartyObjectiveToken).filter(
            PartyObjectiveToken.party_code == code).all()
        assert len(rows) == 8  # 2 members x 4 objectives
        stored = {row.token_hash for row in rows}
        assert all(t["token"] not in stored for t in tokens)
        assert all(len(row.token_hash) == 64 for row in rows)
    finally:
        db.close()
    complete = f"/v1/starphone/party/{code}/board/complete"
    # Wrong / missing token: 403, nothing progresses.
    r = client.post(complete, headers=host, json={
        "objective_key": "objective-1", "token": "wrong"})
    assert r.status_code == 403, r.text
    r = client.post(complete, headers=host, json={
        "objective_key": "objective-1"})
    assert r.status_code == 403, r.text
    # Guest cannot use the host's token.
    r = client.post(complete, headers=guest, json={
        "objective_key": "objective-1",
        "token": token_for(tokens, "objective-1")})
    assert r.status_code == 403, r.text
    # Minimum elapsed: token issued "in the future" cannot complete.
    age_party_tokens(code, issued_seconds_ago=-60)
    r = client.post(complete, headers=host, json={
        "objective_key": "objective-1",
        "token": token_for(tokens, "objective-1")})
    assert r.status_code == 429, r.text
    age_party_tokens(code, issued_seconds_ago=30)
    r = client.post(complete, headers=host, json={
        "objective_key": "objective-1",
        "token": token_for(tokens, "objective-1")})
    assert r.status_code == 200, r.text
    assert r.json()["progress"] == 1
    # Cooldown: next completion inside 5s is 429.
    r = client.post(complete, headers=host, json={
        "objective_key": "objective-2",
        "token": token_for(tokens, "objective-2")})
    assert r.status_code == 429, r.text
    # Replay of the same objective is idempotent, no cooldown hit.
    r = client.post(complete, headers=host, json={
        "objective_key": "objective-1",
        "token": token_for(tokens, "objective-1")})
    assert r.status_code == 200, r.text
    assert r.json()["already_completed"] is True
    assert r.json()["progress"] == 1
    for key in ("objective-2", "objective-3"):
        age_party_tokens(code, issued_seconds_ago=30,
                         completed_seconds_ago=30)
        r = client.post(complete, headers=host, json={
            "objective_key": key,
            "token": token_for(tokens, key)})
        assert r.status_code == 200, r.text
    assert r.json()["progress"] == 3
    # Main completion grants the claim-once reward.
    age_party_tokens(code, issued_seconds_ago=30,
                     completed_seconds_ago=30)
    r = client.post(complete, headers=host, json={
        "objective_key": "main",
        "token": token_for(tokens, "main")})
    assert r.status_code == 200, r.text
    assert r.json()["reward"] is not None
    assert r.json()["already_claimed"] is False
    r = client.post(complete, headers=host, json={
        "objective_key": "main",
        "token": token_for(tokens, "main")})
    assert r.status_code == 200, r.text
    assert r.json()["already_claimed"] is True
    assert r.json()["reward"] is None
    # Board feed: sequenced events, since_seq polling, own tokens.
    r = client.get(f"/v1/starphone/party/{code}/board",
                   headers=guest, params={"since_seq": 0})
    assert r.status_code == 200, r.text
    kinds = [e["kind"] for e in r.json()["events"]]
    assert kinds[0] == "created"
    assert "joined" in kinds and "started" in kinds
    assert kinds.count("objective_completed") == 3
    assert kinds.count("reward_claimed") == 1
    seqs = [e["seq"] for e in r.json()["events"]]
    assert seqs == list(range(1, len(seqs) + 1))
    assert r.json()["progress"] == 3 and r.json()["goal"] == 3
    guest_tokens = r.json()["objective_tokens"]
    assert guest_tokens and all(
        t["token"] != token_for(tokens, t["objective_key"])
        for t in guest_tokens)
    r = client.get(f"/v1/starphone/party/{code}/board",
                   headers=guest,
                   params={"since_seq": seqs[-1]})
    assert r.json()["events"] == []
    # Members only.
    outsider, _oid = headers("Board Outsider")
    r = client.get(f"/v1/starphone/party/{code}/board",
                   headers=outsider)
    assert r.status_code == 403
    r = client.post(complete, headers=outsider, json={
        "objective_key": "objective-1", "token": "x"})
    assert r.status_code == 403


def test_party_legacy_action_compat_and_board_events():
    host, _hid = headers("Legacy Host")
    guest, _gid = headers("Legacy Guest")
    code = make_party(host, guest)
    r = client.post(f"/v1/starphone/party/{code}/start",
                    headers=host, json={})
    assert r.status_code == 200, r.text
    for expected in (1, 2, 3):
        r = client.post(f"/v1/starphone/party/{code}/action",
                        headers=guest, json={"action": "objective"})
        assert r.status_code == 200, r.text
        assert r.json()["party"]["state"]["progress"] == expected
    # Monotonic: progress never moves backwards.
    r = client.post(f"/v1/starphone/party/{code}/action",
                    headers=guest,
                    json={"action": "objective", "progress": 1})
    assert r.json()["party"]["state"]["progress"] == 3
    r = client.post(f"/v1/starphone/party/{code}/action",
                    headers=host, json={"action": "complete"})
    assert r.status_code == 200, r.text
    assert r.json()["reward"] is not None
    r = client.post(f"/v1/starphone/party/{code}/action",
                    headers=host, json={"action": "complete"})
    assert r.json()["already_claimed"] is True
    r = client.get(f"/v1/starphone/party/{code}/board",
                   headers=host, params={"since_seq": 0})
    kinds = [e["kind"] for e in r.json()["events"]]
    assert kinds.count("objective_progress") >= 3
    assert kinds.count("reward_claimed") == 1
    db = SessionLocal()
    try:
        assert db.query(PartyEvent).filter(
            PartyEvent.party_code == code).count() == len(kinds)
    finally:
        db.close()


def test_migration_0023_sqlite_round_trip():
    path = (ROOT / "packages" / "db" / "alembic" / "versions"
            / "0023_v40_royale_lobby.py")
    spec = importlib.util.spec_from_file_location(
        "migration_0023", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    assert mod.revision == "0023_v40_royale_lobby"
    assert mod.down_revision == "0022_v39_reliability_core"
    engine = create_engine(
        f"sqlite:///{pathlib.Path('/tmp') / ('v40-mig-' + uuid.uuid4().hex[:8] + '.db')}")
    with engine.begin() as conn:
        conn.execute(text(
            "CREATE TABLE users (id CHAR(32) PRIMARY KEY)"))
        conn.execute(text(
            "CREATE TABLE party_sessions (id CHAR(32) PRIMARY KEY)"))
    from alembic.migration import MigrationContext
    from alembic.operations import Operations
    expected = {"royale_matches", "royale_match_players",
                "royale_match_events", "royale_reward_claims",
                "party_events", "party_objective_tokens"}
    with engine.begin() as conn:
        ctx = MigrationContext.configure(conn)
        with Operations.context(ctx):
            mod.upgrade()
    assert expected <= set(inspect(engine).get_table_names())
    # Unique constraints exist where the spec requires them.
    uniques = {
        t: {tuple(u["column_names"]) for u in
            inspect(engine).get_unique_constraints(t)}
        for t in expected}
    assert ("code",) in uniques["royale_matches"]
    assert ("match_id", "user_id") in uniques["royale_match_players"]
    assert ("match_id", "seq") in uniques["royale_match_events"]
    assert ("user_id", "match_id") in uniques["royale_reward_claims"]
    assert ("party_code", "seq") in uniques["party_events"]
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


def test_rejoin_after_leave_revives_seat_uncharged():
    close_open_matches()
    a, aid = headers("Rejoin A")
    b, _bid = headers("Rejoin B")
    ma = queue(a, "duo")
    queue(b, "duo")
    bal = balance(aid)
    r = client.post(f"/v1/royale/matches/{ma['code']}/leave",
                    headers=a, json={})
    assert r.status_code == 200, r.text
    rejoined = queue(a, "duo")
    assert rejoined["code"] == ma["code"]
    assert rejoined["human_count"] == 2
    assert rejoined["me"]["status"] == "queued"
    assert rejoined["me"]["charged"] is False
    assert balance(aid) == bal
