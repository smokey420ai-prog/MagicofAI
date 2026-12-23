"""Dec 23, 2026 full rebuild/upgrade/evolution cycle.

System integrity audit: dynamic counts, tool wiring everywhere,
pricing and owner-separation invariants. No spending, no secrets.
"""
import os
import sys
import tempfile

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "dec23-evolution.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

from core import eval_suite, owner_evolution  # noqa: E402


def test_integrity_audit_counts_and_wiring():
    audit = owner_evolution.integrity_audit()
    assert audit["ok"], audit["checks"]
    counts = audit["counts"]
    assert counts["tools_catalog"] >= 387
    assert counts["tools_routed"] >= 74
    assert counts["makers"] >= 154
    assert counts["brain_cores"] >= 65
    assert counts["workforce_agents"] >= 20
    # Presence/counts only: no secret-shaped values in the report.
    blob = repr(audit).lower()
    for marker in ("sk-", "api_key", "secret_key", "password"):
        assert marker not in blob


def test_eval_suite_includes_integrity_gate():
    result = eval_suite.run_eval_suite()
    names = {c["name"]: c for c in result["checks"]}
    assert "system_integrity_audit" in names
    assert names["system_integrity_audit"]["ok"], names["system_integrity_audit"]
    assert names["tool_wiring_387"]["ok"]
    assert names["makers_catalog_count"]["ok"]
