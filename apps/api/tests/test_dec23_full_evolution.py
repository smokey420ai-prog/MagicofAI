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
    assert counts["tools_catalog"] >= 428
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
    assert names["tool_wiring_428"]["ok"]
    assert names["makers_catalog_count"]["ok"]


def test_studio_simulated_jobs_never_charged_and_labelled_stub():
    import inspect
    from routers import studios
    src = inspect.getsource(studios.create_job)
    assert "credits.spend" not in src and "credits.precheck" not in src
    job = type("J", (), {"result_url": "https://cdn.magicofai.app/mock/text/x.bin",
                         "id": "00000000-0000-0000-0000-000000000001",
                         "studio_type": "text", "prompt": "hi", "status": "done",
                         "progress": 100, "error_message": None,
                         "cost_cents": 0,
                         "created_at": __import__("datetime").datetime.now(),
                         "updated_at": __import__("datetime").datetime.now()})()
    assert studios._job_out(job).stub is True


def test_canon_mutations_and_evals_are_owner_only():
    import inspect
    from routers import evals, rag
    for fn in (rag.create_entity, rag.update_entity, rag.delete_entity,
               rag.create_relation, rag.delete_relation,
               evals.create_prompt, evals.create_run, evals.list_runs):
        deps = [p.default.dependency.__name__
                for p in inspect.signature(fn).parameters.values()
                if hasattr(p.default, "dependency")]
        assert "require_owner" in deps, fn.__name__


def test_brain_runtime_enforces_tool_tier_and_credits():
    import inspect
    from core import brain_runtime
    src = inspect.getsource(brain_runtime.execute)
    assert "require_min_tier" in src and "credits.precheck" in src
    assert "credits.spend" in src
    par = inspect.getsource(brain_runtime.execute_parallel)
    assert "require_min_tier" in par and "credits.spend" in par
    search = inspect.getsource(brain_runtime._search)
    assert "credits.spend" in search


def test_character_and_companion_art_charge_on_success():
    import inspect
    from routers import characters, companions
    csrc = inspect.getsource(characters.generate_character_art)
    assert "character_forge" in csrc and 'credits.spend(db, user, "character")' in csrc
    ksrc = inspect.getsource(companions.generate_companion_art)
    assert 'credits.spend(db, user, "companion_art")' in ksrc
