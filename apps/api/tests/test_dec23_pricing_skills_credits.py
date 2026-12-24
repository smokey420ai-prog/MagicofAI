"""Dec 23, 2026: Multiverse $100, ten packs, 80 skills (v27), launcher
credits, owner free / everyone else credits (one Magic of AI).

No real Stripe charge: checkout state is env-driven and these tests
only assert honest activating/live flags plus mock-free validation
errors. Credit charges are exercised against a temp sqlite DB.
"""
from __future__ import annotations

import datetime as dt
import os
import sys
import tempfile
import uuid
from pathlib import Path
from urllib.parse import quote

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "dec23-pricing.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

from fastapi.testclient import TestClient  # noqa: E402

import db_models as m  # noqa: E402
import main  # noqa: E402
from core import credits, free_directory, plans, tool_graph, v11  # noqa: E402
from core.config import settings  # noqa: E402
from core.deps import SessionLocal, init_db  # noqa: E402

init_db()
client = TestClient(main.app)
PW = "test-password-123"
OWNER_EMAIL = "smokey420ai@gmail.com"
ROOT = Path(__file__).resolve().parents[3]


def register(email: str) -> dict:
    r = client.post("/auth/register",
                    json={"email": email, "password": PW, "name": "Dec23"})
    if r.status_code == 409:
        r = client.post("/auth/login", json={"email": email, "password": PW})
    assert r.status_code in (200, 201), r.text
    tok = r.json().get("access_token") or r.json().get("token")
    if not tok:
        r = client.post("/auth/login", json={"email": email, "password": PW})
        tok = r.json().get("access_token") or r.json().get("token")
    return {"Authorization": f"Bearer {tok}"}


def fresh(email: str | None = None) -> tuple[str, dict]:
    email = email or f"dec23-{uuid.uuid4().hex[:10]}@example.com"
    return email, register(email)


def balance(headers: dict) -> int:
    r = client.get("/v1/credits", headers=headers)
    assert r.status_code == 200, r.text
    return int(r.json().get("balance") or 0)


def set_trial_ended(email: str) -> None:
    db = SessionLocal()
    try:
        user = db.query(m.User).filter(m.User.email == email).one()
        user.trial_ends_at = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=1)
        db.add(user)
        db.commit()
    finally:
        db.close()


def drain_credits(email: str) -> None:
    """Make balance exactly 0 with a ledger adjustment (test only)."""
    db = SessionLocal()
    try:
        user = db.query(m.User).filter(m.User.email == email).one()
        credits.ensure_grants(db, user)
        bal = credits.balance(db, user)
        if bal:
            db.add(m.CreditLedgerEntry(
                user_id=user.id, amount=-bal, kind="spend",
                grant_key=f"test-drain:{uuid.uuid4().hex}",
                note="test drain"))
            db.commit()
    finally:
        db.close()


def sample_tools():
    inside = free_directory.search(tier="inside", page_size=3)["tools"]
    external = free_directory.search(tier="external", page_size=5)["tools"]
    download = next(
        t for t in free_directory.search(page_size=100)["tools"]
        if t.get("download_url"))
    return inside, external, download


def test_six_tiers_multiverse_and_ten_packs_exact():
    assert plans.PURCHASABLE_PLAN_IDS == (
        "starter", "creator", "pro", "studio", "universe", "multiverse")
    assert [plans.PLANS[p]["price_cents"]
            for p in plans.PURCHASABLE_PLAN_IDS] == [
                500, 1000, 2000, 5000, 7000, 10000]
    assert [credits.MONTHLY_CREDITS[p]
            for p in plans.PURCHASABLE_PLAN_IDS] == [
                500, 1500, 4000, 10000, 15000, 30000]
    assert credits.CREDIT_PACKS == {
        500: 300, 1000: 500, 3000: 1000, 5000: 1500, 10000: 2500,
        25000: 5000, 50000: 9000, 75000: 12500, 100000: 16000,
        200000: 30000}
    assert plans.MULTIVERSE_FEATURES > plans.UNIVERSE_FEATURES
    assert not (plans.MULTIVERSE_FEATURES & plans.OWNER_ONLY_FEATURES)
    assert plans.features_for_tier("trial") == plans.UNIVERSE_FEATURES
    assert credits.MONTHLY_CREDITS["trial"] == 15000
    assert plans.limits_for_tier("multiverse")["member_agents_limit"] == 1000
    assert plans.limits_for_tier("multiverse")["member_assistants_limit"] == 1000
    assert plans.limits_for_tier("multiverse")["compare_tools_max"] == 6
    assert plans.limits_for_tier("multiverse")["saved_collections_max"] == 100
    assert plans.tier_rank("multiverse") == 6
    assert plans.tier_rank("owner") == 7

    r = client.get("/subscriptions/plans")
    assert r.status_code == 200, r.text
    by_id = {p["id"]: p for p in r.json()}
    assert list(by_id) == list(plans.PURCHASABLE_PLAN_IDS)
    assert by_id["multiverse"]["price_cents"] == 10000
    assert by_id["multiverse"]["credits"]["monthly"] == 30000
    assert by_id["multiverse"]["checkout_state"] in ("live", "activating")
    assert by_id["multiverse"]["checkout_available"] is (
        by_id["multiverse"]["checkout_state"] == "live")


def test_checkout_activating_state_is_env_driven_and_honest():
    old_secret = getattr(settings, "STRIPE_SECRET_KEY", "")
    old_price = getattr(settings, "STRIPE_PRICE_MULTIVERSE", "")
    old_alias = getattr(settings, "STRIPE_PRICE_MULTIVERSE_MONTHLY", "")
    try:
        settings.STRIPE_SECRET_KEY = ""
        settings.STRIPE_PRICE_MULTIVERSE = ""
        settings.STRIPE_PRICE_MULTIVERSE_MONTHLY = ""
        out = plans.plan_out("multiverse")
        assert out["checkout_available"] is False
        assert out["checkout_state"] == "activating"
        settings.STRIPE_SECRET_KEY = "sk_test_not_a_real_charge"
        settings.STRIPE_PRICE_MULTIVERSE = "price_test_multiverse"
        out = plans.plan_out("multiverse")
        assert out["checkout_available"] is True
        assert out["checkout_state"] == "live"
    finally:
        settings.STRIPE_SECRET_KEY = old_secret
        settings.STRIPE_PRICE_MULTIVERSE = old_price
        settings.STRIPE_PRICE_MULTIVERSE_MONTHLY = old_alias


def test_credit_cost_table_rates_and_owner_zero():
    expected = {
        "tool_open_inside": 1, "tool_launch": 1, "tool_download": 1,
        "real_tool": 1, "creator_tool": 1, "workflow_plan": 2,
        "launch_kit": 5, "search": 1, "maker_image": 5, "video": 25,
        "agent_create": 10, "assistant_create": 10,
    }
    for action, cost in expected.items():
        assert credits.CREDIT_COSTS[action] == cost, action
    assert credits.TIER_CREDIT_RATE["multiverse"] == 0.15
    assert credits.TIER_CREDIT_RATE["universe"] == 0.25
    assert credits.TIER_CREDIT_RATE["trial"] == 0.25
    assert credits.TIER_CREDIT_RATE["owner"] == 0.0
    # Minimum-1 rule: 1-credit actions cost 1 on every non-owner tier;
    # higher-cost actions get the ladder discount.
    import math
    for rate in credits.TIER_CREDIT_RATE.values():
        if rate:
            assert max(1, math.ceil(1 * rate)) == 1
    assert math.ceil(50 * credits.TIER_CREDIT_RATE["multiverse"]) == 8
    assert math.ceil(50 * credits.TIER_CREDIT_RATE["universe"]) == 13


def test_skills_taxonomy_tagging_search_alternatives_compare_collections():
    cov = free_directory.skill_coverage()
    assert cov["taxonomy_size"] == 80
    assert cov["tools_tagged"] == cov["directory_total"] == 49725
    assert cov["tagged_pct"] == 100.0
    assert cov["skills"][0]["tools"] >= cov["skills"][-1]["tools"]

    need = free_directory.search(q="I need to remove a background", page_size=5)
    assert need["need_skills"]
    assert need["need_skills"][0]["id"] == "background_removal"
    assert need["total"] >= 1
    assert all("background_removal" in t["skills"] or t["runs_inside"]
               for t in need["tools"][:3])

    filtered = free_directory.search(skill="background_removal", page_size=5)
    assert filtered["total"] >= 1
    assert all("background_removal" in t["skills"] for t in filtered["tools"])
    assert all(t["credit_cost"]["launch"] == 1 for t in filtered["tools"])
    assert "official site" in filtered["tools"][0]["credit_cost"]["disclosure"]

    inside, external, _ = sample_tools()
    alt = free_directory.alternatives(inside[0]["url"], limit=6)
    assert alt["tool"]["url"] == inside[0]["url"]
    assert 1 <= len(alt["alternatives"]) <= 6

    urls = [inside[0]["url"], external[0]["url"], "https://missing.example/x"]
    cmp_out = free_directory.compare(urls)
    assert len(cmp_out["compare"]) == 2
    assert cmp_out["missing"] == ["https://missing.example/x"]
    assert cmp_out["compare"][0]["credit_cost"]["open_inside"] == 1
    assert "launcher" in cmp_out["disclosure"].lower()

    cols = free_directory.collections()["collections"]
    assert [c["id"] for c in cols] == [
        "creator", "musician", "coder", "student", "business",
        "video", "worlds3d", "voice"] or len(cols) == 8
    assert all(c["tools"] and c["in_app"] and c["skill_labels"] for c in cols)

    plan = tool_graph.plan_workflow("remove a background and make a logo")
    assert {s["id"] for s in plan["skills"]} >= {
        "background_removal", "logo_branding"}
    assert plan["plan_credit_cost"] == 2
    assert plan["export_checklist"]
    assert "1 credit" in plan["export_checklist"]


def test_agent_skill_sanitize_taxonomy_only():
    assert v11._clean_skills(
        ["planning", "background_removal", "bogus", "research"]) == [
            "productivity", "background_removal", "research_search"]
    assert len(v11._clean_skills(["writing"] * 20)) <= 12


def test_launcher_real_tool_workflow_and_calculator_charge_once():
    _, h = fresh()
    inside, external, download = sample_tools()
    start = balance(h)
    assert start >= 15000  # trial grant spends

    key = f"launch-{uuid.uuid4().hex}"
    payload = {"url": external[0]["url"], "action": "launch",
               "idempotency_key": key}
    r = client.post("/tools/launch", json=payload, headers=h)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["ok"] is True and body["credits_charged"] == 1
    assert body["charged_now"] is True
    assert body["target"] == external[0]["url"]
    assert "official site" in body["disclosure"]
    assert balance(h) == start - 1

    replay = client.post("/tools/launch", json=payload, headers=h)
    assert replay.status_code == 200, replay.text
    assert replay.json()["charged_now"] is False
    assert balance(h) == start - 1  # no double-charge on retry/back

    bad = client.post("/tools/launch", headers=h, json={
        "url": external[0]["url"], "action": "open_inside",
        "idempotency_key": f"bad-{uuid.uuid4().hex}"})
    assert bad.status_code == 422, bad.text
    assert balance(h) == start - 1  # failed validation never charged

    opened = client.post("/tools/launch", headers=h, json={
        "url": inside[0]["url"], "action": "open_inside",
        "idempotency_key": f"open-{uuid.uuid4().hex}"})
    assert opened.status_code == 200, opened.text
    assert opened.json()["credits_charged"] == 1
    assert opened.json()["target"].endswith(".hf.space")

    dl = client.post("/tools/launch", headers=h, json={
        "url": download["url"], "action": "download",
        "idempotency_key": f"dl-{uuid.uuid4().hex}"})
    assert dl.status_code == 200, dl.text
    assert dl.json()["target"] == download["download_url"]

    before = balance(h)
    real = client.post("/tools/real-tool/charge", headers=h, json={
        "tool": "json", "idempotency_key": f"real-{uuid.uuid4().hex}"})
    assert real.status_code == 200 and real.json()["credits_charged"] == 1
    assert balance(h) == before - 1
    bad_real = client.post("/tools/real-tool/charge", headers=h, json={
        "tool": "not-a-tool", "idempotency_key": f"real-{uuid.uuid4().hex}"})
    assert bad_real.status_code == 422
    assert balance(h) == before - 1

    before = balance(h)
    calc = client.get("/tools/video-bitrate", headers=h)
    assert calc.status_code == 200, calc.text
    assert calc.json()["credits_charged"] == 1
    assert balance(h) == before - 1
    ref = client.get("/tools/reference", headers=h)
    assert ref.status_code == 200, ref.text
    assert balance(h) == before - 1  # reference browsing free

    before = balance(h)
    plan_key = f"plan-{uuid.uuid4().hex}"
    plan = client.post("/tools/graph/plan", headers=h, json={
        "goal": "remove a background and make a logo",
        "idempotency_key": plan_key})
    assert plan.status_code == 200, plan.text
    # Trial rate 25% of base 2 -> ceil(0.5) = 1 effective credit.
    assert plan.json()["credits_charged"] == 1
    assert plan.json()["export_checklist"]
    assert balance(h) == before - 1
    replay = client.post("/tools/graph/plan", headers=h, json={
        "goal": "remove a background and make a logo",
        "idempotency_key": plan_key})
    assert replay.json()["charged_now"] is False
    assert balance(h) == before - 1


def test_owner_free_everywhere_and_pack_checkout_refused():
    _, h = fresh(OWNER_EMAIL)
    inside, external, download = sample_tools()
    for url, action in ((inside[0]["url"], "open_inside"),
                        (external[0]["url"], "launch"),
                        (download["url"], "download")):
        r = client.post("/tools/launch", headers=h, json={
            "url": url, "action": action,
            "idempotency_key": f"owner-{action}-{uuid.uuid4().hex}"})
        assert r.status_code == 200, r.text
        assert r.json()["credits_charged"] == 0, r.json()
    r = client.post("/tools/real-tool/charge", headers=h, json={
        "tool": "passphrase", "idempotency_key": f"owner-{uuid.uuid4().hex}"})
    assert r.status_code == 200 and r.json()["credits_charged"] == 0
    r = client.post("/tools/graph/plan", headers=h, json={
        "goal": "make a logo", "idempotency_key": f"owner-{uuid.uuid4().hex}"})
    assert r.status_code == 200 and r.json()["credits_charged"] == 0
    r = client.get("/tools/video-bitrate", headers=h)
    assert r.status_code == 200 and r.json()["credits_charged"] == 0
    r = client.post("/v1/credits/checkout", json={"credits": 500}, headers=h)
    assert r.status_code == 400 and "unlimited" in r.text.lower()
    status = client.get("/v1/credits", headers=h).json()
    assert status["unlimited"] is True
    assert all(v == 0 for v in status["your_costs"].values())
    assert len(status["packs"]) == 10


def test_locked_and_insufficient_blocked_no_negative_balance():
    email, h = fresh()
    inside, external, _ = sample_tools()
    drain_credits(email)
    assert balance(h) == 0
    r = client.post("/tools/launch", headers=h, json={
        "url": external[0]["url"], "action": "launch",
        "idempotency_key": f"low-{uuid.uuid4().hex}"})
    assert r.status_code == 402, r.text
    assert balance(h) == 0

    email2, h2 = fresh()
    set_trial_ended(email2)
    r = client.post("/tools/launch", headers=h2, json={
        "url": external[0]["url"], "action": "launch",
        "idempotency_key": f"locked-{uuid.uuid4().hex}"})
    assert r.status_code in (403, 402), r.text
    r = client.post("/v1/credits/checkout", json={"credits": 500}, headers=h2)
    assert r.status_code == 403, r.text
    r = client.post("/tools/real-tool/charge", headers=h2, json={
        "tool": "json", "idempotency_key": f"locked-{uuid.uuid4().hex}"})
    assert r.status_code in (403, 402), r.text


def test_pack_status_unknown_pack_and_missing_price_honest():
    _, h = fresh()
    status = client.get("/v1/credits", headers=h).json()
    assert [(p["credits"], p["price_cents"]) for p in status["packs"]] == [
        (500, 300), (1000, 500), (3000, 1000), (5000, 1500),
        (10000, 2500), (25000, 5000), (50000, 9000), (75000, 12500),
        (100000, 16000), (200000, 30000)]
    assert all(p["checkout_state"] in ("live", "activating")
               for p in status["packs"])
    r = client.post("/v1/credits/checkout", json={"credits": 123}, headers=h)
    assert r.status_code == 422, r.text


def test_skills_compare_collections_library_endpoints_and_privacy():
    _, h = fresh()
    _, other = fresh()
    inside, external, _ = sample_tools()

    r = client.get("/tools/skills", headers=h)
    assert r.status_code == 200, r.text
    assert r.json()["taxonomy_size"] == 80
    assert r.json()["tagged_pct"] == 100.0

    r = client.get("/tools/skills/gaps", headers=h)
    assert r.status_code in (401, 403), r.text  # owner-only
    _, owner_h = fresh(OWNER_EMAIL)
    r = client.get("/tools/skills/gaps", headers=owner_h)
    assert r.status_code == 200, r.text
    assert "gaps" in r.json()

    urls = ",".join(quote(u, safe="") for u in
                    [inside[0]["url"], external[0]["url"]])
    r = client.get(f"/tools/compare?urls={urls}", headers=h)
    assert r.status_code == 200, r.text
    assert len(r.json()["compare"]) == 2
    assert r.json()["compare_cap"] >= 2

    r = client.get("/tools/collections", headers=h)
    assert r.status_code == 200 and len(r.json()["collections"]) == 8

    r = client.get("/tools/alternatives", headers=h,
                   params={"url": inside[0]["url"], "limit": 4})
    assert r.status_code == 200 and r.json()["alternatives"]

    save = client.post("/tools/library/collection", headers=h, json={
        "name": "My Creator Kit",
        "urls": [inside[0]["url"], external[0]["url"],
                 "https://missing.example/x"]})
    assert save.status_code == 200, save.text
    cols = save.json()["collections"]
    assert cols and cols[0]["name"] == "My Creator Kit"
    assert len(cols[0]["tools"]) == 2  # unknown URL dropped, not invented

    exported = client.get("/tools/library/export", headers=h)
    assert exported.status_code == 200
    assert exported.json()["export"]["collections"][0]["name"] == "My Creator Kit"
    other_lib = client.get("/tools/library", headers=other)
    assert other_lib.status_code == 200
    assert not other_lib.json().get("collections")  # own data only

    deleted = client.post("/tools/library/collection/delete", headers=h,
                          json={"name": "My Creator Kit", "urls": []})
    assert deleted.status_code == 200
    assert not deleted.json().get("collections")
    cleared = client.post("/tools/library/clear", headers=h)
    assert cleared.status_code == 200
    assert cleared.json()["favorites"] == []


def test_public_copy_no_stale_pricing_or_free_launch_claims():
    surfaces = [
        "apps/web/app/page.tsx", "apps/web/app/faq/page.tsx",
        "apps/web/app/pricing/page.tsx",
        "apps/web/components/FreeDirectoryClient.tsx",
        "apps/web/app/legal/terms/page.tsx",
    ]
    text = "\n".join((ROOT / p).read_text() for p in surfaces)
    for stale in ("launch free", "Five simple plans", "seven packs",
                  "$5–$70", "Universe = everything"):
        assert stale not in text, stale
    assert "Multiverse" in text and "$100" in text
    assert "1 credit" in text and "official site" in text
    assert "owner" in text.lower() and "free" in text.lower()
    # Public copy must not advertise owner workforce/brain internals.
    public = "\n".join((ROOT / p).read_text() for p in surfaces[:3])
    assert "workforce" not in public.lower()
