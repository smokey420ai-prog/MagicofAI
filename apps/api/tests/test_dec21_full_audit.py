"""Dec 21, 2026 full app/website audit regression tests.

Spec audited: pricing $5/$10/$20/$50/$70 (Universe = everything),
7-day trial = Universe with 15,000 credits then the account locks
until a subscription is paid, seven credit packs, owner free
unlimited, dragon loading + realistic Gody surfaces, owner
separation, themes, and app/website nav parity.

    cd apps/api && .venv/bin/python -m pytest tests/test_dec21_full_audit.py -q
"""
from __future__ import annotations

import datetime as dt
import os
import re
import sys
import tempfile
import uuid
from pathlib import Path

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "audit-test.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

from fastapi.testclient import TestClient  # noqa: E402

import db_models as m  # noqa: E402
import main  # noqa: E402
from core import credits, mcp_servers, plans  # noqa: E402
from core.config import settings  # noqa: E402
from core.deps import SessionLocal, init_db  # noqa: E402

init_db()
client = TestClient(main.app)
PW = "test-password-123"  # shared with test_universe_tier (same test DB)
REPO = Path(__file__).resolve().parents[3]
WEB = REPO / "apps" / "web"


def register(email: str) -> dict:
    r = client.post("/auth/register",
                    json={"email": email, "password": PW, "name": "Audit"})
    if r.status_code == 409:  # owner already registered by another test file
        r = client.post("/auth/login", json={"email": email, "password": PW})
    assert r.status_code in (200, 201), r.text
    tok = r.json().get("access_token") or r.json().get("token")
    if not tok:
        r = client.post("/auth/login", json={"email": email, "password": PW})
        tok = r.json()["access_token"]
    return {"Authorization": f"Bearer {tok}"}


def fresh_locked() -> tuple[str, dict]:
    email = f"audit-{uuid.uuid4().hex[:10]}@example.com"
    h = register(email)
    # Trial grants 15,000 (Universe amount) before it ends.
    r = client.get("/v1/credits", headers=h)
    assert r.json()["balance"] == 15000, r.json()
    db = SessionLocal()
    try:
        user = db.query(m.User).filter(m.User.email == email).first()
        user.trial_ends_at = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=1)
        db.commit()
    finally:
        db.close()
    return email, h


def test_pricing_trial_and_seven_packs():
    assert [plans.PLANS[p]["price_cents"] for p in plans.PURCHASABLE_PLAN_IDS] == \
        [500, 1000, 2000, 5000, 7000, 10000]  # + Multiverse $100 (Dec 23)
    assert plans.TRIAL_DAYS == 7
    assert credits.MONTHLY_CREDITS["trial"] == credits.MONTHLY_CREDITS["universe"] == 15000
    assert plans.features_for_tier("trial") == plans.UNIVERSE_FEATURES
    assert plans.LIMITS["trial"] == plans.LIMITS["universe"]
    assert credits.CREDIT_PACKS == {500: 300, 1000: 500, 3000: 1000, 5000: 1500,
                                     10000: 2500, 25000: 5000, 50000: 9000,
                                     75000: 12500, 100000: 16000, 200000: 30000}
    assert len(credits.CREDIT_PACKS) == 10
    for amount in credits.CREDIT_PACKS:  # every pack has a Stripe price slot
        assert hasattr(settings, f"STRIPE_PRICE_CREDITS_{amount}"), amount
    env_example = (REPO / ".env.example").read_text()
    for amount in credits.CREDIT_PACKS:
        assert f"STRIPE_PRICE_CREDITS_{amount}=" in env_example, amount
    assert "STRIPE_PRICE_UNIVERSE=" in env_example


def test_trial_then_lock_blocks_spend_and_pack_checkout():
    _email, h = fresh_locked()
    ent = client.get("/subscriptions/entitlements", headers=h).json()
    assert ent["tier"] == "locked" and ent["locked"] is True, ent
    assert not any(v for k, v in ent["features"].items()
                   if k not in ("account_settings", "support")), ent["features"]
    # Leftover trial credits are kept but cannot be spent while locked.
    st = client.get("/v1/credits", headers=h).json()
    assert st["tier"] == "locked" and st["balance"] == 15000, st
    assert len(st["packs"]) == 10
    db = SessionLocal()
    try:
        user = db.query(m.User).filter(m.User.email == _email).first()
        try:
            credits.precheck(db, user, "maker_text")
            raise AssertionError("locked precheck must refuse")
        except Exception as exc:  # HTTPException 403
            assert getattr(exc, "status_code", None) == 403, exc
            assert "locked" in str(exc.detail).lower()
    finally:
        db.close()
    # Buying a pack while locked is refused (subscribe first, no-refund trap).
    r = client.post("/v1/credits/checkout", json={"credits": 1000}, headers=h)
    assert r.status_code == 403 and "locked" in r.text.lower(), r.text
    # Generation endpoints refuse too.
    r = client.post("/v1/makers/logo/generate", json={"prompt": "x"}, headers=h)
    assert r.status_code == 403, r.text


def test_owner_free_unlimited_and_never_checks_out():
    h = register("smokey420ai@gmail.com")
    ent = client.get("/subscriptions/entitlements", headers=h).json()
    assert ent["tier"] == "owner", ent
    assert ent["credits"]["unlimited"] is True
    assert all(v is None for v in ent["limits"].values()), ent["limits"]
    assert client.post("/subscriptions/checkout", json={"plan": "universe"},
                       headers=h).status_code == 400
    assert client.post("/v1/credits/checkout", json={"credits": 500},
                       headers=h).status_code == 400
    db = SessionLocal()
    try:
        user = db.query(m.User).filter(
            m.User.email == "smokey420ai@gmail.com").first()
        assert credits.cost_for(db, user, "tv_movie") == 0
        assert plans.has_feature(db, user, "some_future_flag") is True
    finally:
        db.close()


def test_mcp_owner_separation():
    public = mcp_servers.catalog(is_owner=False)
    for srv in public["servers"]:
        assert "env" not in srv and "url" not in srv and "auth" not in srv, srv
    owner = mcp_servers.catalog(is_owner=True)
    assert all("env" in srv for srv in owner["servers"])
    # Blueprint ledger + brain status are owner-only tools.
    for tool in ("magic_blueprint_ledger", "magic_brain_status"):
        out = mcp_servers.own_rpc(
            {"method": "tools/call", "params": {"name": tool, "arguments": {}}},
            is_owner=False)
        assert out["error"]["code"] == -32001, (tool, out)
    listed = mcp_servers.own_rpc({"method": "tools/list"}, is_owner=False)
    names = {t["name"] for t in listed["result"]["tools"]}
    assert "magic_blueprint_ledger" not in names
    assert "magic_brain_status" not in names
    assert "magic_pricing" in names


def test_nav_parity_sidebar_bottomnav():
    def hrefs(path: Path) -> set[str]:
        text = path.read_text()
        return set(re.findall(r'href: "(/[^"]*)"', text)) | \
            set(re.findall(r'href="(/[^"]*)"', text))
    sidebar = hrefs(WEB / "components" / "Sidebar.tsx")
    bottom = hrefs(WEB / "components" / "BottomNav.tsx")
    # v24: mobile sheet carries the full Multiverse section, so
    # sidebar/bottom parity is exact again.
    assert sidebar == bottom, (sorted(sidebar - bottom), sorted(bottom - sidebar))
    assert {"/planets", "/network", "/starwire", "/my-galaxy",
            "/credits", "/makers", "/marketplace"} <= bottom
    # Owner items in the mobile sheet are ownerOnly-gated.
    bottom_text = (WEB / "components" / "BottomNav.tsx").read_text()
    assert bottom_text.count("ownerOnly: true") >= 34
    # Blueprint is owner-only in both navs and redirects non-owners.
    assert bottom_text.count('"/blueprint"') == 1
    assert "ownerOnly: true" in bottom_text.split('"/blueprint"')[1][:80]
    blueprint_page = (WEB / "app" / "(user)" / "blueprint" / "page.tsx").read_text()
    assert 'redirect("/home")' in blueprint_page
    # Owner layout uses the same BottomNav as the user app.
    owner_layout = (WEB / "app" / "(owner)" / "layout.tsx").read_text()
    assert "<BottomNav isOwner />" in owner_layout


def test_dragon_and_realistic_gody_surfaces():
    loading = (WEB / "components" / "LoadingScreen.tsx").read_text()
    assert "/brand/wizard-dragon-loading.webp" in loading
    assert (WEB / "public" / "brand" / "wizard-dragon-loading.webp").stat().st_size > 10000
    splash = (WEB / "components" / "InitialSplash.tsx").read_text()
    assert "LoadingScreen" in splash
    gody = (WEB / "components" / "GodyRealistic.tsx").read_text()
    assert "gody-realistic-hero.webp" in gody
    for img in ("gody-realistic-hero.webp", "gody-realistic-portrait.webp",
                "gody-realistic-talking.webp"):
        assert (WEB / "public" / "brand" / img).stat().st_size > 10000, img
    # No surface imports the deprecated 3D Gody wrapper.
    for path in list((WEB / "app").rglob("*.tsx")) + list((WEB / "components").glob("*.tsx")):
        if path.name == "Assistant3D.tsx":
            continue
        assert "components/Assistant3D" not in path.read_text(), path


def test_themes_and_locked_ui_wiring():
    # Galaxy presets + phone theme packs exist server-side; picker in settings.
    from core import v11 as v11_core
    from core import wallpapers as wp
    assert len(wp.PRESETS) >= 8
    assert len(v11_core.THEME_PACKS) >= 8
    settings_page = (WEB / "app" / "(user)" / "settings" / "page.tsx").read_text()
    assert "BackgroundPicker" in settings_page
    # Locked UI: gate mounted in user layout, tier type knows "locked".
    assert "LockedGate" in (WEB / "app" / "(user)" / "layout.tsx").read_text()
    tiers = (WEB / "lib" / "tiers.ts").read_text()
    assert '"locked"' in tiers and 'tier === "locked"' in tiers
    # No stale trial copy on user-facing surfaces.
    for rel in ("components/EmailAuthForm.tsx", "components/SubscriptionManager.tsx",
                "components/ProBadge.tsx", "app/page.tsx"):
        text = (WEB / rel).read_text()
        assert "full Creator access" not in text, rel
