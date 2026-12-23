"""Dec 22, 2026 evolution sweep: all tools wired + tested, workforce
tool scopes, owner audit endpoint, combined-suite auth isolation."""
import os, sys, tempfile, uuid
os.environ.setdefault("DATABASE_URL", "sqlite:///" + os.path.join(tempfile.mkdtemp(), "tw.db"))
os.environ.setdefault("SEED_DEMO", "false"); os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "packages", "db"))
from fastapi.testclient import TestClient
import main
from core.deps import init_db
init_db(); client = TestClient(main.app)
PW = "test-password-123"
def register(email):
    r = client.post("/auth/register", json={"email": email, "password": PW, "name": "W"})
    if r.status_code != 201:
        r = client.post("/auth/login", json={"email": email, "password": PW}); assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}

def test_audit_all_tools_wired():
    from core import tool_wiring
    a = tool_wiring.audit()
    assert a["ok"] and a["catalog_total"] == 428 and a["routed_tools"] == 74
    assert a["keyless_live"] == 65 and a["catalog_only_never_routed"] == 10  # rejected hidden Dec 23 2026
    for s in ("tools","brain","gody","workforce","makers","studios"):
        assert a["surface_coverage"][s] == 74, s
    assert a["surface_coverage"]["companions"] >= 40
    assert a["surface_coverage"]["video"] >= 20

def test_catalog_connected_to_enriched_and_honest():
    from core import free_tools
    for t in free_tools.catalog():
        if t["routed"]:
            assert {"brain","gody","workforce","makers"} <= set(t["connected_to"])
        else:
            assert t["access"] in ("catalog_only","rejected")

def test_workforce_every_agent_tool_scoped():
    from core import builder_team
    assert len(builder_team.TEAM) == 20
    for role, profile in builder_team.AGENT_PROFILES.items():
        assert any("free_tools" in t for t in profile["tools"]), role
        assert any("tool_wiring" in t for t in profile["tools"]), role

def test_owner_audit_endpoint_gated():
    assert client.get("/owner/tool-wiring/audit").status_code in (401,403)
    user = register(f"tw-{uuid.uuid4().hex[:8]}@example.com")
    assert client.get("/owner/tool-wiring/audit", headers=user).status_code == 403
    owner = register("smokey420ai@gmail.com")
    r = client.get("/owner/tool-wiring/audit", headers=owner)
    assert r.status_code == 200 and r.json()["ok"], r.text

def test_brain_runtime_status_coverage():
    owner = register("smokey420ai@gmail.com")
    r = client.get("/v1/runtime/status", headers=owner)
    assert r.status_code == 200, r.text
    cov = r.json()["free_tools"]["surface_coverage"]
    assert cov["makers"] == cov["brain"] == 74
