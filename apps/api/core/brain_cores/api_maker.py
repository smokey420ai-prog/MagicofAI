# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""API Maker Core (id ``api_maker``, #46) — self-contained module.

Builds APIs — generates API routers, schemas, and docs from a
plain-language spec, following the existing 287-path patterns, with
tests generated alongside and run before anything is called working.
"""
from __future__ import annotations

import db_models as m
from core import brain_engines
from core.brain_cores._common import _name, _template, build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "api_maker", "number": 46, "name": "API Maker Core",
    "method": "generates a FastAPI router via the template engine, generates tests alongside, and RUNS them before anything is called working",
    "key_required": None, "free_tier": None,
    "code_kind": "api_route", "domain": "API making",
}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    result = _template(db, user, task, f"Build an API route for {_name(prompt, 'api')} — {prompt}", "project")
    artifacts = result.get("artifacts", [])
    tests: dict = {"tests": [], "passed": False, "method": "not-run"}
    router_artifact = next((a for a in artifacts if a.get("language") in ("python", "py")), None)
    # Template artifacts carry their source under "content", not "code".
    code = (router_artifact or {}).get("code") or (router_artifact or {}).get("content")
    if router_artifact and code:
        slug = brain_engines._extract_slug(prompt)
        fn = slug.replace("-", "_")
        tests_code = (
            f"from solution import list_{fn}, {fn}_health\n\n\n"
            f"def test_list_returns_items():\n"
            f"    result = list_{fn}()\n"
            f"    assert isinstance(result, dict) and 'items' in result\n\n\n"
            f"def test_health_ok():\n"
            f"    assert {fn}_health()['status'] == 'ok'\n"
        )
        tests = brain_engines.run_pytest(code, tests_code)
    section = {
        "router": {"slug": brain_engines._extract_slug(prompt),
                   "path": f"/v1/{brain_engines._extract_slug(prompt)}",
                   "artifacts": artifacts, "verification": result.get("verification")},
        "tests": tests,
    }
    passed = bool(tests.get("passed"))
    return {
        "api_maker": section,
        "summary": f"API router built with {len(artifacts)} artifact(s); generated tests {'PASSED' if passed else 'did not pass'}.",
        "done": result.get("done", []) + ([f"Generated tests passed ({len(tests.get('tests', []))} test(s))"] if passed else []),
        "missing": result.get("missing", []) + ([] if passed else ["Generated tests did not pass — see test details"]),
        "verification": "verified-green" if passed else "failed-with-details",
    }


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
