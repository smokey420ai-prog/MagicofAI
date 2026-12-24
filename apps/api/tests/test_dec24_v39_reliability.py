"""v39 Reliability Core backend (Dec 24, 2026).

Append-only sequenced signaling, signal/status validation,
charge finalize-on-connect with grace reversal + 10-minute cap,
group mesh cap 4, indexed friend-code prefix lookup + rate limit,
canonical entry gate (favorite/preview != unlock, surprise/
fast-travel flight-required, teleport idempotency), party
versioned polling + atomic claim-once rewards + clamped vitals.
Exact 1,000,153 base; owner James 0/unlimited; failed actions
not charged. No deploy/spending/keys/test charges.
"""
import datetime as dt
import os
import pathlib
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
from sqlalchemy import func  # noqa: E402

import db_models as m  # noqa: E402
import main  # noqa: E402
from core.deps import SessionLocal, init_db  # noqa: E402

init_db()
client = TestClient(main.app)
PW = "test-password-123"
ROOT = pathlib.Path(__file__).resolve().parents[3]


def headers(name="Explorer"):
    email = f"v39-{uuid.uuid4().hex[:12]}@example.com"
    r = client.post("/auth/register",
                    json={"email": email, "password": PW, "name": name})
    tok = (r.json().get("access_token") or r.json().get("token")) \
        if r.status_code in (200, 201) else None
    if not tok:
        r = client.post("/auth/login",
                        json={"email": email, "password": PW})
        tok = r.json().get("access_token") or r.json().get("token")
    assert tok, r.text
    return {"Authorization": f"Bearer {tok}"}


def status(h):
    r = client.get("/v1/starphone/status", headers=h)
    assert r.status_code == 200, r.text
    return r.json()


def befriend(a, b):
    sa, sb = status(a), status(b)
    r = client.post("/v1/starphone/friends/request", headers=a,
                    json={"target": sb["friend_code"]})
    assert r.status_code == 200, r.text
    link = status(b)["incoming_requests"][0]["link_id"]
    r = client.post(f"/v1/starphone/friends/{link}/respond",
                    headers=b, json={"accept": True})
    assert r.status_code == 200, r.text
    return sa, sb


def balance(user_id):
    db = SessionLocal()
    try:
        return int(db.query(func.coalesce(
            func.sum(m.CreditLedgerEntry.amount), 0)).filter(
            m.CreditLedgerEntry.user_id == uuid.UUID(user_id)
        ).scalar() or 0)
    finally:
        db.close()


def start_call(a, sb, **extra):
    r = client.post("/v1/starphone/calls", headers=a,
                    json={"callee": sb["me"]["id"], **extra})
    assert r.status_code == 200, r.text
    return r.json()["call"]["id"]


def signal(h, call_id, kind, data=None, **extra):
    return client.post(f"/v1/starphone/calls/{call_id}/signal",
                       headers=h,
                       json={"type": kind, "data": data or {"x": kind},
                             **extra})


def test_signaling_append_only_seq_since_and_validation():
    a, b, c = headers("Sig A"), headers("Sig B"), headers("Sig C")
    sa, sb = befriend(a, b)
    call_id = start_call(a, sb)
    # Interleaved posts from both peers: zero loss, strict seq.
    seqs = []
    for h, kind in ((a, "offer"), (b, "answer"), (a, "ice"),
                    (b, "ice"), (a, "ice"), (a, "ice-restart"),
                    (b, "ice")):
        r = signal(h, call_id, kind, {"sdp": kind, "n": len(seqs)})
        assert r.status_code == 200, r.text
        seqs.append(r.json()["seq"])
    assert seqs == [1, 2, 3, 4, 5, 6, 7]
    # since polling: ordered, next_since advances, no repeats.
    r = client.get(f"/v1/starphone/calls/{call_id}/signals",
                   headers=b, params={"since": 2})
    assert r.status_code == 200, r.text
    got = r.json()["signals"]
    assert [s["seq"] for s in got] == [3, 4, 5, 6, 7]
    assert [s["kind"] for s in got] == [
        "ice", "ice", "ice", "ice-restart", "ice"]
    assert r.json()["next_since"] == 7
    r = client.get(f"/v1/starphone/calls/{call_id}/signals",
                   headers=b, params={"since": 7})
    assert r.json()["signals"] == [] and r.json()["next_since"] == 7
    # Earlier candidates were never overwritten.
    r = client.get(f"/v1/starphone/calls/{call_id}/signals",
                   headers=a, params={"since": 0})
    assert [s["data"]["n"] for s in r.json()["signals"]] == list(range(7))
    # Participants only.
    r = client.get(f"/v1/starphone/calls/{call_id}/signals", headers=c)
    assert r.status_code == 404
    r = signal(c, call_id, "ice")
    assert r.status_code == 404
    # Validation: kind allowlist, size cap, recipient must be peer.
    assert signal(a, call_id, "video").status_code == 422
    assert signal(a, call_id, "ice",
                  {"blob": "x" * 21000}).status_code == 413
    sc = status(c)
    assert signal(a, call_id, "ice",
                  to=sc["me"]["id"]).status_code == 422
    assert signal(a, call_id, "ice",
                  to=sa["me"]["id"]).status_code == 422
    # Addressed signal reaches only its recipient (mesh privacy).
    r = signal(a, call_id, "ice", {"for": "b"}, to=sb["me"]["id"])
    assert r.json()["seq"] == 8
    r = client.get(f"/v1/starphone/calls/{call_id}", headers=b)
    assert any(s["seq"] == 8 for s in r.json()["call"]["signals"])
    # Status transitions: connected before accept is invalid.
    r = client.post(f"/v1/starphone/calls/{call_id}/connected",
                    headers=a, json={})
    assert r.status_code == 409
    # Decline is terminal + immutable except idempotent repeat.
    r = client.post(f"/v1/starphone/calls/{call_id}/respond",
                    headers=b, json={"action": "decline"})
    assert r.json()["call"]["status"] == "declined"
    r = client.post(f"/v1/starphone/calls/{call_id}/respond",
                    headers=b, json={"action": "decline"})
    assert r.status_code == 200
    r = client.post(f"/v1/starphone/calls/{call_id}/respond",
                    headers=b, json={"action": "accept"})
    assert r.status_code == 409
    assert signal(a, call_id, "ice").status_code == 409


def test_charge_on_connect_once_grace_reversal_and_expiry():
    a, b = headers("Charge A"), headers("Charge B")
    sa, sb = befriend(a, b)
    bal0 = balance(sa["me"]["id"])
    call_id = start_call(a, sb)
    # Accept charges NOBODY (v39 finalize-on-connect).
    r = client.post(f"/v1/starphone/calls/{call_id}/respond",
                    headers=b, json={"action": "accept"})
    assert r.status_code == 200, r.text
    assert r.json()["credits_charged"] == 0
    assert r.json()["call"]["credits_charged"] == 0
    assert balance(sa["me"]["id"]) == bal0
    # Connected charges caller once, sets 10-minute expiry.
    r = client.post(f"/v1/starphone/calls/{call_id}/connected",
                    headers=b, json={})
    assert r.status_code == 200, r.text
    assert r.json()["credits_charged"] == 1
    assert r.json()["charged_now"] is True
    assert r.json()["expires_at"]
    assert 590 <= r.json()["remaining_seconds"] <= 600
    assert balance(sa["me"]["id"]) == bal0 - 1
    # Replay: idempotent, no double charge, same expiry.
    r2 = client.post(f"/v1/starphone/calls/{call_id}/connected",
                     headers=a, json={})
    assert r2.json()["charged_now"] is False
    assert r2.json()["expires_at"] == r.json()["expires_at"]
    assert balance(sa["me"]["id"]) == bal0 - 1
    # Failure within grace (with reason) reverses exactly once.
    r = client.post(f"/v1/starphone/calls/{call_id}/failed",
                    headers=a, json={"reason": "ice_failed"})
    assert r.status_code == 200, r.text
    assert r.json()["call"]["status"] == "failed"
    assert r.json()["credits_reversed"] == 1
    assert balance(sa["me"]["id"]) == bal0
    r = client.post(f"/v1/starphone/calls/{call_id}/failed",
                    headers=a, json={"reason": "ice_failed"})
    assert r.json()["reversed_now"] is False
    assert balance(sa["me"]["id"]) == bal0

    # Fail before connect: never charged.
    call_id = start_call(a, sb)
    client.post(f"/v1/starphone/calls/{call_id}/respond",
                headers=b, json={"action": "accept"})
    r = client.post(f"/v1/starphone/calls/{call_id}/failed",
                    headers=b, json={"reason": "no_media"})
    assert r.json()["credits_charged"] == 0
    assert balance(sa["me"]["id"]) == bal0

    # End before connect: never charged.
    call_id = start_call(a, sb)
    r = client.post(f"/v1/starphone/calls/{call_id}/end",
                    headers=a, json={})
    assert r.json()["call"]["status"] == "ended"
    assert balance(sa["me"]["id"]) == bal0

    # 10-minute cap: past expires_at, signaling rejected and the
    # call is ended with reason time_cap.
    call_id = start_call(a, sb)
    client.post(f"/v1/starphone/calls/{call_id}/respond",
                headers=b, json={"action": "accept"})
    client.post(f"/v1/starphone/calls/{call_id}/connected",
                headers=a, json={})
    db = SessionLocal()
    try:
        call = db.get(m.StarphoneCall, uuid.UUID(call_id))
        call.expires_at = dt.datetime.now(dt.timezone.utc) \
            - dt.timedelta(seconds=1)
        db.commit()
    finally:
        db.close()
    r = signal(a, call_id, "ice")
    assert r.status_code == 410, r.text
    assert "time_cap" in r.text
    r = client.get(f"/v1/starphone/calls/{call_id}", headers=a)
    assert r.json()["call"]["status"] == "ended"
    assert r.json()["call"]["end_reason"] == "time_cap"
    assert r.json()["call"]["remaining_seconds"] == 0


def test_group_mesh_cap4_join_and_addressed_signals():
    a, b, c, d, e = (headers(f"Mesh {x}") for x in "ABCDE")
    sa, sb = befriend(a, b)
    _sa, sc = befriend(a, c)
    _sa, sd = befriend(a, d)
    _sa, se = befriend(a, e)
    # Host + callee + 2 invited = 4 (cap). Group host pays 2 base
    # (trial tier discount -> 1) only on connect.
    bal0 = balance(sa["me"]["id"])
    call_id = start_call(a, sb, group_call=True,
                         members=[sc["me"]["id"], sd["me"]["id"]])
    r = client.get(f"/v1/starphone/calls/{call_id}", headers=a)
    assert r.json()["call"]["member_count"] == 4
    assert r.json()["call"]["group_max"] == 4
    # Fifth friend cannot join a full mesh.
    r = client.post(f"/v1/starphone/calls/{call_id}/join", headers=e)
    assert r.status_code == 409, r.text
    # Invited member join is idempotent; stranger is refused.
    r = client.post(f"/v1/starphone/calls/{call_id}/join", headers=c)
    assert r.status_code == 200 and r.json()["already_member"] is True
    stranger = headers("Mesh Stranger")
    r = client.post(f"/v1/starphone/calls/{call_id}/join",
                    headers=stranger)
    assert r.status_code == 403
    # Over-cap creation refused.
    r = client.post("/v1/starphone/calls", headers=a, json={
        "callee": sb["me"]["id"], "group_call": True,
        "members": [sc["me"]["id"], sd["me"]["id"], se["me"]["id"]]})
    assert r.status_code == 409, r.text
    # Addressed mesh signal: only the addressed peer sees it.
    r = signal(c, call_id, "offer", {"for": "d"}, to=sd["me"]["id"])
    assert r.status_code == 200, r.text
    seq = r.json()["seq"]
    r = client.get(f"/v1/starphone/calls/{call_id}/signals",
                   headers=d, params={"since": seq - 1})
    assert [s["seq"] for s in r.json()["signals"]] == [seq]
    r = client.get(f"/v1/starphone/calls/{call_id}/signals",
                   headers=b, params={"since": seq - 1})
    assert r.json()["signals"] == []
    # Join flow on a non-full group call.
    call2 = start_call(a, sb, group_call=True)
    r = client.post(f"/v1/starphone/calls/{call2}/join", headers=c)
    assert r.status_code == 200, r.text
    assert r.json()["call"]["member_count"] == 3
    assert balance(sa["me"]["id"]) == bal0  # nothing connected yet


def test_friend_code_indexed_prefix_lookup_and_rate_limit():
    a, b = headers("Code A"), headers("Code B")
    sa, sb = status(a), status(b)
    code = sb["friend_code"]
    # Exact lookup.
    r = client.get("/v1/starphone/friends/search", headers=a,
                   params={"q": code})
    assert r.status_code == 200, r.text
    assert [x["id"] for x in r.json()["results"]] == [sb["me"]["id"]]
    # Prefix lookup (first group) resolves via prefix range.
    r = client.get("/v1/starphone/friends/search", headers=a,
                   params={"q": code[:9]})
    assert sb["me"]["id"] in [x["id"] for x in r.json()["results"]]
    assert r.json()["lookup"] == "friend_code_prefix_range"
    # Stored row exists (indexed table, not a user scan).
    db = SessionLocal()
    try:
        from db_models.starphone import StarphoneFriendCode
        row = db.get(StarphoneFriendCode, uuid.UUID(sb["me"]["id"]))
        assert row is not None and row.code == code
    finally:
        db.close()
    router = (ROOT / "apps/api/routers/starphone.py").read_text()
    assert "for candidate in db.query(m.User)" not in router
    assert "StarphoneFriendCode.code >= low" in router
    assert "chr(0x10FFFF)" in router
    migration = (ROOT / "packages/db/alembic/versions"
                 "/0022_v39_reliability_core.py").read_text()
    assert "0021_starphone_friends_party_flight" in migration
    assert "starphone_friend_codes" in migration
    assert "starphone_signals" in migration
    # Rate limit: a fresh searcher bursting lookups gets 429.
    burst = headers("Code Burst")
    status(burst)
    codes = []
    for _ in range(30):
        r = client.get("/v1/starphone/friends/search", headers=burst,
                       params={"q": code})
        codes.append(r.status_code)
        if r.status_code == 429:
            break
    assert 429 in codes, codes
    assert sa["me"]["id"] != sb["me"]["id"]


def _seed_planet_state(user_id, planet_id, favorite=False):
    db = SessionLocal()
    try:
        db.add(m.UserPlanetState(
            user_id=uuid.UUID(user_id), planet_id=planet_id,
            planet_class=planet_id.split("-")[0], favorite=favorite,
            visit_count=1))
        db.commit()
    finally:
        db.close()


def _seed_landed(user_id, planet_id):
    db = SessionLocal()
    try:
        db.add(m.AppEvent(
            user_id=uuid.UUID(user_id), event_type="planet_explored",
            feature=planet_id[:100],
            meta={"planet_id": planet_id, "period": "2026-12",
                  "tier": "trial"}))
        db.commit()
    finally:
        db.close()


def test_entry_gate_matrix_and_teleport_idempotency():
    a = headers("Gate A")
    sa = status(a)
    uid = sa["me"]["id"]
    # Favorite-only and preview/history-only do NOT unlock.
    _seed_planet_state(uid, "movie-777", favorite=True)
    _seed_planet_state(uid, "game-888", favorite=False)
    for pid in ("movie-777", "game-888"):
        r = client.post("/v1/starphone/map/teleport", headers=a,
                        json={"destination": pid,
                              "idempotency_key": f"gate-{pid}"})
        assert r.status_code == 403, (pid, r.text)
        assert "flight_required" in r.text
    # Map separates previewed from landed/unlocked.
    mp = status(a)["map"]
    assert "movie-777" in mp["previewed"]
    assert "game-888" in mp["previewed"]
    assert "movie-777" not in mp["landed"]
    assert "movie-777" in mp["favorites"]
    # Canonical id matrix: casing/aliases/leading zeros 422,
    # out-of-range (incl. one past each class end) 404.
    for pid, want in (("Movie-1", 422), ("MOVIE-1", 422),
                      ("app_tool-1", 422), ("planet-1", 422),
                      ("movie_1", 422), ("movie-01", 422),
                      ("movie-0", 404), ("movie-250001", 404),
                      ("game-250001", 404), ("tv-250001", 404),
                      ("app-tool-250154", 404),
                      ("james-not-published-xyz", 404)):
        r = client.post("/v1/starphone/map/teleport", headers=a,
                        json={"destination": pid,
                              "idempotency_key": f"bad-{pid}"})
        assert r.status_code == want, (pid, r.status_code, r.text)
    # Class-end ids are canonical (403 gate, not 404): exact base.
    for pid in ("app-tool-250153", "movie-250000", "game-250000",
                "tv-250000"):
        r = client.post("/v1/starphone/map/teleport", headers=a,
                        json={"destination": pid,
                              "idempotency_key": f"end-{pid}"})
        assert r.status_code == 403, (pid, r.text)
    # Flight start also canonical-only.
    r = client.post("/v1/starphone/flight/start", headers=a,
                    json={"planet_id": "Movie-01"})
    assert r.status_code == 422
    # Surprise/fast-travel to a NEW planet: flight-required, free.
    bal0 = balance(uid)
    for path in ("/v1/starphone/map/surprise",
                 "/v1/starphone/map/fast-travel"):
        r = client.post(path, headers=a,
                        json={"destination": "tv-4242",
                              "idempotency_key": f"surp-{path}"})
        assert r.status_code == 200, r.text
        assert r.json()["flight_required"] is True
        assert r.json()["credits_charged"] == 0
        assert r.json()["preview_route"] == "/planets/tv-4242"
    assert balance(uid) == bal0
    # Landed planet teleports; same key replays original receipt
    # with no double charge; a different key charges again.
    _seed_landed(uid, "movie-777")
    key = f"tp-{uuid.uuid4().hex}"
    r = client.post("/v1/starphone/map/teleport", headers=a,
                    json={"destination": "movie-777",
                          "idempotency_key": key})
    assert r.status_code == 200, r.text
    assert r.json()["route"] == "/planets/movie-777"
    assert r.json()["credits_charged"] == 1
    assert balance(uid) == bal0 - 1
    r = client.post("/v1/starphone/map/teleport", headers=a,
                    json={"destination": "movie-777",
                          "idempotency_key": key})
    assert r.json()["charged_now"] is False
    assert r.json()["idempotent_replay"] is True
    assert r.json()["route"] == "/planets/movie-777"
    assert balance(uid) == bal0 - 1
    r = client.post("/v1/starphone/map/teleport", headers=a,
                    json={"destination": "movie-777",
                          "idempotency_key": f"tp2-{uuid.uuid4().hex}"})
    assert r.json()["credits_charged"] == 1
    assert balance(uid) == bal0 - 2
    # Surprise to the landed planet goes through the gate + charge.
    r = client.post("/v1/starphone/map/surprise", headers=a,
                    json={"destination": "movie-777",
                          "idempotency_key": f"surp2-{uuid.uuid4().hex}"})
    assert r.json()["flight_required"] is False
    assert r.json()["credits_charged"] == 1
    # Map now lists it landed, not previewed.
    mp = status(a)["map"]
    assert "movie-777" in mp["landed"]
    assert "movie-777" not in mp["previewed"]


def test_party_version_polling_atomic_reward_and_vitals_clamp():
    a, b = headers("Party A"), headers("Party B")
    sa, sb = befriend(a, b)
    r = client.post("/v1/starphone/party", headers=a, json={
        "planet_id": "movie-1", "activity_kind": "quest",
        "title": "Reliability party"})
    assert r.status_code == 200, r.text
    code = r.json()["party"]["code"]
    v0 = r.json()["party"]["version"]
    assert v0 == 1
    # Polling with current version: unchanged.
    r = client.get(f"/v1/starphone/party/{code}", headers=a,
                   params={"since_version": v0})
    assert r.json() == {"unchanged": True, "version": v0,
                        "party": None}
    # Join bumps version; stale poller gets full state.
    r = client.post("/v1/starphone/party/join", headers=b,
                    json={"code": code})
    v1 = r.json()["party"]["version"]
    assert v1 == v0 + 1
    r = client.get(f"/v1/starphone/party/{code}", headers=a,
                   params={"since_version": v0})
    assert r.json()["unchanged"] is False
    assert r.json()["version"] == v1
    assert len(r.json()["party"]["members"]) == 2
    # Start + vitals clamp (health/mana capped, negatives floored).
    client.post(f"/v1/starphone/party/{code}/start", headers=a, json={})
    r = client.post(f"/v1/starphone/party/{code}/vitals", headers=b,
                    json={"health": 99999, "mana": -50})
    me = [x for x in r.json()["party"]["members"]
          if x["user"]["id"] == sb["me"]["id"]][0]
    assert me["health"] == 100 and me["mana"] == 0
    v2 = r.json()["party"]["version"]
    assert v2 > v1
    # Objective progress monotonic: explicit lower value ignored,
    # over-goal clamped.
    r = client.post(f"/v1/starphone/party/{code}/action", headers=a,
                    json={"action": "objective", "progress": 2})
    assert r.json()["party"]["state"]["progress"] == 2
    r = client.post(f"/v1/starphone/party/{code}/action", headers=b,
                    json={"action": "objective", "progress": 1})
    assert r.json()["party"]["state"]["progress"] == 2
    r = client.post(f"/v1/starphone/party/{code}/action", headers=a,
                    json={"action": "objective", "progress": 99})
    assert r.json()["party"]["state"]["progress"] == 3
    v3 = r.json()["party"]["version"]
    assert v3 > v2
    # Duplicate reward claim: single reward, second already_claimed.
    r = client.post(f"/v1/starphone/party/{code}/action", headers=a,
                    json={"action": "complete"})
    assert r.status_code == 200 and r.json()["reward"]["xp"] > 0
    v4 = r.json()["party"]["version"]
    assert v4 == v3 + 1
    r = client.post(f"/v1/starphone/party/{code}/action", headers=a,
                    json={"action": "complete"})
    assert r.json()["already_claimed"] is True
    assert r.json()["reward"] is None
    db = SessionLocal()
    try:
        from db_models.starphone import PartyRewardClaim
        claims = (db.query(PartyRewardClaim).filter(
            PartyRewardClaim.user_id == uuid.UUID(sa["me"]["id"]))
            .count())
        assert claims == 1
    finally:
        db.close()
    # Friend's individual claim is separate and also claim-once.
    r = client.post(f"/v1/starphone/party/{code}/action", headers=b,
                    json={"action": "complete"})
    assert r.json()["reward"] is not None
    r = client.post(f"/v1/starphone/party/{code}/action", headers=b,
                    json={"action": "complete"})
    assert r.json()["already_claimed"] is True
    # Version polling after all mutations.
    r = client.get(f"/v1/starphone/party/{code}", headers=a)
    final_v = r.json()["version"]
    r = client.get(f"/v1/starphone/party/{code}", headers=a,
                   params={"since_version": final_v})
    assert r.json()["unchanged"] is True


def test_group_join_signal_flow_connected_both_sides_detail_backstop():
    """Frontend mesh flow: host does NOT offer to first callee;
    invitees POST /join -> server join signal -> existing members
    offer to newcomer. /connected from both sides idempotent
    with top-level expires_at; GET detail retains terminal
    status/roster/expires_at."""
    a, b, c = headers("Flow A"), headers("Flow B"), headers("Flow C")
    sa, sb = befriend(a, b)
    _sa, sc = befriend(a, c)
    call_id = start_call(a, sb, group_call=True,
                         members=[sc["me"]["id"]])
    # Callee accepts (free) and joins; host sees the join signal.
    client.post(f"/v1/starphone/calls/{call_id}/respond",
                headers=b, json={"action": "accept"})
    r = client.post(f"/v1/starphone/calls/{call_id}/join", headers=b)
    assert r.status_code == 200, r.text
    assert set(r.json()["participants"]) == {
        sa["me"]["id"], sb["me"]["id"], sc["me"]["id"]}
    assert r.json()["roster"] == r.json()["participants"]
    assert sb["me"]["id"] in r.json()["joined"]
    assert r.json()["expires_at"] is None  # not connected yet
    r = client.get(f"/v1/starphone/calls/{call_id}/signals",
                   headers=a, params={"since": 0})
    joins = [s for s in r.json()["signals"] if s["kind"] == "join"]
    assert len(joins) == 1 and joins[0]["from"] == sb["me"]["id"]
    # Existing member (host) offers to the newcomer, addressed.
    r = signal(a, call_id, "offer", {"sdp": "to-b"}, to=sb["me"]["id"])
    assert r.status_code == 200
    # Both sides POST /connected: one charge, same expiry, and
    # expires_at is top-level AND under call.
    bal0 = balance(sa["me"]["id"])
    r1 = client.post(f"/v1/starphone/calls/{call_id}/connected",
                     headers=a, json={})
    assert r1.json()["expires_at"]
    assert r1.json()["call"]["expires_at"] == r1.json()["expires_at"]
    r2 = client.post(f"/v1/starphone/calls/{call_id}/connected",
                     headers=b, json={})
    assert r2.json()["charged_now"] is False
    assert r2.json()["expires_at"] == r1.json()["expires_at"]
    assert balance(sa["me"]["id"]) == bal0 - r1.json()["credits_charged"]
    # Invitee joins the connected call: roster + expires returned,
    # join signal broadcast, host offers to newcomer.
    r = client.post(f"/v1/starphone/calls/{call_id}/join", headers=c)
    assert r.status_code == 200, r.text
    assert r.json()["expires_at"] == r1.json()["expires_at"]
    assert r.json()["call"]["expires_at"] == r1.json()["expires_at"]
    assert sc["me"]["id"] in r.json()["joined"]
    assert r.json()["remaining_seconds"] > 0
    # Re-join idempotent: no duplicate join signal.
    r = client.post(f"/v1/starphone/calls/{call_id}/join", headers=c)
    assert r.json()["already_joined"] is True
    r = client.get(f"/v1/starphone/calls/{call_id}/signals",
                   headers=a, params={"since": 0})
    joins = [s for s in r.json()["signals"]
             if s["kind"] == "join" and s["from"] == sc["me"]["id"]]
    assert len(joins) == 1
    # New signal kinds accepted.
    for kind in ("ice-restart-request", "ice-restart", "connected"):
        assert signal(c, call_id, kind).status_code == 200, kind
    r = signal(a, call_id, "offer", {"sdp": "to-c"}, to=sc["me"]["id"])
    assert r.status_code == 200
    r = client.get(f"/v1/starphone/calls/{call_id}/signals",
                   headers=c, params={"since": 0})
    assert any(s["kind"] == "offer" and s["to"] == sc["me"]["id"]
               for s in r.json()["signals"])
    # Leave: broadcast leave signal, joined drops, roster retained,
    # call keeps going for the others.
    r = client.post(f"/v1/starphone/calls/{call_id}/leave",
                    headers=c, json={})
    assert r.status_code == 200, r.text
    assert sc["me"]["id"] not in r.json()["joined"]
    assert sc["me"]["id"] in r.json()["roster"]
    assert r.json()["status"] == "connected"
    r = client.get(f"/v1/starphone/calls/{call_id}/signals",
                   headers=a, params={"since": 0})
    assert any(s["kind"] == "leave" and s["from"] == sc["me"]["id"]
               for s in r.json()["signals"])
    # Terminal backstop: GET detail retains status/roster/expiry.
    client.post(f"/v1/starphone/calls/{call_id}/end", headers=a,
                json={})
    r = client.get(f"/v1/starphone/calls/{call_id}", headers=b)
    call = r.json()["call"]
    assert call["status"] == "ended"
    assert set(call["roster"]) == {sa["me"]["id"], sb["me"]["id"],
                                   sc["me"]["id"]}
    assert call["expires_at"] == r1.json()["expires_at"]
    assert call["connected_at"]


def test_scan_auth_validation_schema_and_credits_parity():
    """Full-scan evidence (James 2:08 AM): auth on starphone
    endpoints, validation rejects, migration schema/indexes for
    new tables, credits parity for new actions."""
    # Auth: unauthenticated starphone access denied everywhere
    # (fresh client: the shared one carries a session cookie).
    anon = TestClient(main.app)
    for method, path in (
            ("get", "/v1/starphone/status"),
            ("get", "/v1/starphone/map"),
            ("get", "/v1/starphone/friends/search?q=STAR-AAAA"),
            ("post", "/v1/starphone/calls"),
            ("post", "/v1/starphone/map/teleport"),
            ("post", "/v1/starphone/map/surprise"),
            ("get", f"/v1/starphone/calls/{uuid.uuid4()}/signals"),
            ("post", f"/v1/starphone/calls/{uuid.uuid4()}/connected"),
            ("post", f"/v1/starphone/calls/{uuid.uuid4()}/join"),
            ("get", "/v1/starphone/party/PARTY-XXXXXX")):
        r = getattr(anon, method)(path, json={}) \
            if method == "post" else getattr(anon, method)(path)
        assert r.status_code in (401, 403), (path, r.status_code)
    r = anon.get("/v1/starphone/status",
                 headers={"Authorization": "Bearer not-a-token"})
    assert r.status_code == 401, r.text
    a = headers("Scan A")
    sa = status(a)
    # Validation: malformed payloads rejected, nothing charged.
    bal0 = balance(sa["me"]["id"])
    assert client.post("/v1/starphone/map/teleport", headers=a,
                       json={}).status_code == 422
    assert client.post("/v1/starphone/map/teleport", headers=a,
                       json={"destination": 42}).status_code == 422
    assert client.post("/v1/starphone/flight/start", headers=a,
                       json={"planet_id": "tv-250001"}
                       ).status_code == 404
    assert client.post("/v1/starphone/party", headers=a,
                       json={"planet_id": "Movie-1"}
                       ).status_code == 422
    assert balance(sa["me"]["id"]) == bal0
    # Schema/indexes: new tables exist with unique + index defs in
    # both the models and migration 0022.
    from db_models.starphone import (PartyRewardClaim,
                                     StarphoneFriendCode,
                                     StarphoneSignal,
                                     StarphoneTeleportReceipt)
    def uniques(model):
        return {tuple(sorted(c.columns.keys()))
                for c in model.__table__.constraints
                if c.__class__.__name__ == "UniqueConstraint"}
    assert ("call_id", "seq") in uniques(StarphoneSignal)
    assert ("code",) in uniques(StarphoneFriendCode)
    assert ("objective_key", "party_id", "user_id") in \
        uniques(PartyRewardClaim)
    assert ("idempotency_key", "user_id") in \
        uniques(StarphoneTeleportReceipt)
    sig_indexes = {tuple(i.columns.keys())
                   for i in StarphoneSignal.__table__.indexes}
    assert ("call_id", "seq") in sig_indexes
    for col in ("members", "connected_at", "expires_at",
                "end_reason", "credits_reversed"):
        assert col in m.StarphoneCall.__table__.columns, col
    assert "version" in m.PartySession.__table__.columns
    migration = (ROOT / "packages/db/alembic/versions"
                 "/0022_v39_reliability_core.py").read_text()
    for token in ("starphone_signals", "uq_starphone_signals_call_seq",
                  "ix_starphone_signals_call_seq",
                  "starphone_friend_codes",
                  "uq_starphone_friend_codes_code",
                  "party_reward_claims",
                  "uq_party_reward_claims_member_objective",
                  "starphone_teleport_receipts",
                  "uq_starphone_teleport_receipts_key",
                  "ON CONFLICT DO NOTHING",
                  'down_revision: str | None = '
                  '"0021_starphone_friends_party_flight"'):
        assert token in migration, token
    # Credits parity: every chargeable v39 action has a server
    # cost; owner 0; connect/teleport/surprise share the ledger.
    from core import credits as credits_mod
    for action in ("starphone_call", "starphone_group_call",
                   "planet_teleport", "surprise_jump", "ship_travel",
                   "planet_scan", "party_host"):
        assert credits_mod.CREDIT_COSTS[action] >= 1, action
    assert credits_mod.CREDIT_COSTS["starphone_call"] == 1
    assert credits_mod.CREDIT_COSTS["starphone_group_call"] == 2
    assert hasattr(credits_mod, "reverse_spend_idempotent")


def test_migration_0022_sqlite_roundtrip_and_backfill(tmp_path):
    """Migration 0022 applies + downgrades cleanly and backfills
    friend codes / call members from existing rows."""
    import importlib.util

    import sqlalchemy as sa
    from alembic.migration import MigrationContext
    from alembic.operations import Operations

    spec = importlib.util.spec_from_file_location(
        "mig0022", ROOT / "packages/db/alembic/versions"
        "/0022_v39_reliability_core.py")
    mig = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mig)
    assert mig.down_revision == "0021_starphone_friends_party_flight"
    engine = sa.create_engine(f"sqlite:///{tmp_path}/mig.db")
    user_id, other_id, call_id = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    with engine.begin() as conn:
        conn.execute(sa.text(
            "CREATE TABLE users (id CHAR(32) PRIMARY KEY)"))
        conn.execute(sa.text(
            "CREATE TABLE starphone_calls (id CHAR(32) PRIMARY KEY,"
            " caller_id CHAR(32), callee_id CHAR(32))"))
        conn.execute(sa.text(
            "CREATE TABLE party_sessions (id CHAR(32) PRIMARY KEY)"))
        for uid in (user_id, other_id):
            conn.execute(sa.text("INSERT INTO users VALUES (:i)"),
                         {"i": uid.hex})
        conn.execute(sa.text(
            "INSERT INTO starphone_calls VALUES (:i, :a, :b)"),
            {"i": call_id.hex, "a": user_id.hex, "b": other_id.hex})
        ctx = MigrationContext.configure(conn)
        with Operations.context(ctx):
            mig.upgrade()
        tables = set(sa.inspect(conn).get_table_names())
        assert {"starphone_signals", "starphone_friend_codes",
                "party_reward_claims",
                "starphone_teleport_receipts"} <= tables
        code = conn.execute(sa.text(
            "SELECT code FROM starphone_friend_codes "
            "WHERE user_id = :i"), {"i": user_id.hex}).scalar()
        raw = user_id.hex.upper()[:12]
        assert code == f"STAR-{raw[:4]}-{raw[4:8]}-{raw[8:12]}"
        members = conn.execute(sa.text(
            "SELECT members FROM starphone_calls WHERE id = :i"),
            {"i": call_id.hex}).scalar()
        assert user_id.hex in members and other_id.hex in members
        cols = {c["name"] for c in
                sa.inspect(conn).get_columns("starphone_calls")}
        assert {"members", "connected_at", "expires_at",
                "end_reason", "credits_reversed"} <= cols
        assert "version" in {c["name"] for c in
                             sa.inspect(conn).get_columns(
                                 "party_sessions")}
        with Operations.context(ctx):
            mig.downgrade()
        tables = set(sa.inspect(conn).get_table_names())
        assert "starphone_signals" not in tables
        assert "starphone_friend_codes" not in tables


def test_failed_and_bye_signals_drive_status_and_reversal():
    a, b = headers("SigFail A"), headers("SigFail B")
    sa, sb = befriend(a, b)
    bal0 = balance(sa["me"]["id"])
    call_id = start_call(a, sb)
    client.post(f"/v1/starphone/calls/{call_id}/respond",
                headers=b, json={"action": "accept"})
    client.post(f"/v1/starphone/calls/{call_id}/connected",
                headers=a, json={})
    assert balance(sa["me"]["id"]) == bal0 - 1
    r = signal(b, call_id, "failed", {"reason": "ice_disconnected"})
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "failed"
    assert r.json()["credits_reversed"] == 1
    assert balance(sa["me"]["id"]) == bal0
    # Bye ends a 1:1 call with no charge before connect.
    call_id = start_call(a, sb)
    r = signal(a, call_id, "bye")
    assert r.json()["status"] == "ended"
    assert balance(sa["me"]["id"]) == bal0
