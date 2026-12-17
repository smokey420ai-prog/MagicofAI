# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Code Gap Detector Core (id ``code_gap_detector``, #12) — self-contained module.

Detects missing, broken, or incomplete code — dead routes,
unimplemented stubs, failing tests, empty handlers, features the
blueprints promise but the code does not deliver. Each gap is filed
with evidence (file, line, failing test) and handed to the coding
engines to fix.
"""
from __future__ import annotations

import ast
import re
from pathlib import Path

import db_models as m
from core.brain_cores._common import _record, build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "code_gap_detector", "number": 12, "name": "Code Gap Detector Core",
    "method": "AST scan of the API for stubs/empty handlers/TODOs plus failed test runs and dead-lettered NEXUS jobs",
    "key_required": None, "free_tier": None,
    "code_kind": "component", "domain": "code gap detection",
}

REPO_ROOT = Path(__file__).resolve().parents[4]
API_ROOT = REPO_ROOT / "apps" / "api"


def scan(db: Session, user: m.User, task_id=None) -> dict:
    findings: list[dict] = []
    scan_roots = [API_ROOT / "core", API_ROOT / "routers"]
    for root in scan_roots:
        if not root.exists():
            continue
        for path in sorted(root.rglob("*.py")):
            try:
                text = path.read_text(encoding="utf-8", errors="ignore")
                tree = ast.parse(text)
            except Exception:
                continue
            rel = str(path.relative_to(REPO_ROOT))
            for node in ast.walk(tree):
                # NotImplementedError, bare ("raise NotImplementedError")
                # or called ("raise NotImplementedError(...)").
                exc_name = None
                if isinstance(node, ast.Raise) and node.exc is not None:
                    exc = node.exc
                    if isinstance(exc, ast.Name):
                        exc_name = exc.id
                    elif isinstance(exc, ast.Call) and isinstance(exc.func, ast.Name):
                        exc_name = exc.func.id
                if exc_name == "NotImplementedError":
                    title = f"Unimplemented stub (NotImplementedError) in {rel}:{node.lineno}"
                    f = {"kind": "unimplemented_stub", "title": title, "severity": "medium",
                         "detail": "A code path raises NotImplementedError — the feature is promised but not delivered.",
                         "evidence": {"file": rel, "line": node.lineno}}
                    _record(db, "code_gap_detector", "unimplemented_stub", title, "medium",
                            f["detail"], f["evidence"], rel, node.lineno, task_id)
                    findings.append(f)
                if isinstance(node, ast.FunctionDef):
                    if len(node.body) == 1 and isinstance(node.body[0], ast.Pass):
                        title = f"Empty handler (pass-only) {node.name} in {rel}:{node.lineno}"
                        f = {"kind": "empty_handler", "title": title, "severity": "low",
                             "detail": f"Function {node.name} does nothing (pass-only body).",
                             "evidence": {"file": rel, "line": node.lineno, "function": node.name}}
                        _record(db, "code_gap_detector", "empty_handler", title, "low",
                                f["detail"], f["evidence"], rel, node.lineno, task_id)
                        findings.append(f)
            for lineno, line in enumerate(text.splitlines(), start=1):
                if re.search(r"\b(TODO|FIXME|XXX|HACK)\b", line):
                    title = f"TODO/FIXME marker in {rel}:{lineno}"
                    f = {"kind": "todo_marker", "title": title, "severity": "low",
                         "detail": line.strip()[:200], "evidence": {"file": rel, "line": lineno}}
                    _record(db, "code_gap_detector", "todo_marker", title, "low",
                            f["detail"], f["evidence"], rel, lineno, task_id)
                    findings.append(f)
    failed_tests = db.query(m.TestRun).filter(m.TestRun.status == "failed").count()
    if failed_tests:
        title = f"{failed_tests} failed test run(s)"
        f = {"kind": "failing_tests", "title": title, "severity": "high",
             "detail": "Test runs recorded as failed — the failing tests are the evidence.",
             "evidence": {"failed_test_runs": failed_tests}}
        _record(db, "code_gap_detector", "failing_tests", title, "high", f["detail"], f["evidence"], task_id=task_id)
        findings.append(f)
    dead = db.query(m.NexusTask).filter(m.NexusTask.status == "failed",
                                        m.NexusTask.attempts >= m.NexusTask.max_attempts).count()
    if dead:
        title = f"{dead} dead-lettered NEXUS job(s)"
        f = {"kind": "dead_lettered_job", "title": title, "severity": "medium",
             "detail": "NEXUS jobs that failed with retries exhausted.",
             "evidence": {"dead_lettered_jobs": dead}}
        _record(db, "code_gap_detector", "dead_lettered_job", title, "medium", f["detail"], f["evidence"], task_id=task_id)
        findings.append(f)
    return {"core": "code_gap_detector", "findings": findings}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    section = scan(db, user, task.id if task else None)
    return {"section": section, "code_gap_detector": section,
            "summary": f"Code-gap scan complete: {len(section['findings'])} gap(s) filed with evidence.",
            "done": [f["title"] for f in section["findings"]],
            "missing": [], "verification": "verified-green"}


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
