"""Coding agents upgrade (Cycle 3, Dec 20 2026).

Builder + multi-agent coding core + Self-Repair, strengthened:
- quality-ranked FREE code-model routing table (spend-safe: only
  catalogued free lanes, paid providers explicitly excluded),
- static code review of a staged patch (syntax, secrets, hard-bound
  tripwires, sensitive paths, missing tests) with severity verdict,
- debug helper: classify an error/traceback into a repair plan
  routed to Self-Repair incident + staged proposal,
- patch staging that reuses upgrade_proposals (validation, test
  gate on apply, versioning, rollback) — approval bounds intact.

Nothing here writes live files, spends, or auto-applies.
"""
from __future__ import annotations

import ast
import re

from sqlalchemy.orm import Session

import db_models as m

_PAID = ("openai", "fal.ai", "anthropic")


def code_model_routing() -> dict:
    """Quality-ranked free code models; spend-safe by construction."""
    from . import free_models
    rows = []
    for provider, model in free_models.CODE_MODELS.items():
        if provider in _PAID:
            continue
        quality = free_models.QUALITY_MAP.get((provider, model))
        rows.append({"provider": provider, "model": model,
                     "quality": quality, "free": True})
    rows.sort(key=lambda r: (r["quality"] is not None, r["quality"] or 0),
              reverse=True)
    return {"routing": rows, "paid_providers_excluded": list(_PAID),
            "note": "Free lanes only; gateway falls through in quality "
                    "order. No paid code model is ever routed."}


def review_patch(files: list[dict]) -> dict:
    """Static review of staged patch files. Real checks, no execution."""
    from . import upgrade_proposals as up
    findings: list[dict] = []
    violations = up.validate_proposal_files(files)
    for v in violations:
        findings.append({"severity": "high", "kind": "validation",
                         "detail": v})
    for hit in up.explicit_approval_path_hits(files):
        findings.append({"severity": "high", "kind": "sensitive_path",
                         "detail": f"{hit} needs explicit owner approval"})
    for trip in up.content_tripwires(files):
        findings.append({"severity": "high", "kind": "hard_bound",
                         "detail": trip})
    paths = [str(f.get("path", "")) for f in files or []]
    code_changed = any(p.endswith((".py", ".ts", ".tsx")) and "test" not in p
                       for p in paths)
    tests_changed = any("test" in p for p in paths)
    if code_changed and not tests_changed:
        findings.append({"severity": "medium", "kind": "missing_tests",
                         "detail": "Code changed with no test file in patch"})
    for f in files or []:
        path, content = str(f.get("path", "")), str(f.get("content") or "")
        if path.endswith(".py") and content:
            try:
                tree = ast.parse(content)
            except SyntaxError as exc:
                findings.append({"severity": "high", "kind": "syntax",
                                 "detail": f"{path}: {exc}"})
                continue
            for node in ast.walk(tree):
                if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) \
                        and node.func.id in ("eval", "exec"):
                    findings.append({"severity": "high", "kind": "unsafe_eval",
                                     "detail": f"{path}:{node.lineno} uses {node.func.id}()"})
        if re.search(r"\bconsole\.log\(|\bprint\(.*(?:key|secret|token)",
                     content, re.I):
            findings.append({"severity": "medium", "kind": "debug_leak",
                             "detail": f"{path}: possible secret/debug logging"})
    verdict = ("blocked" if any(f["severity"] == "high" for f in findings)
               else "needs_work" if findings else "clean")
    return {"verdict": verdict, "findings": findings,
            "files_reviewed": len(files or []),
            "note": "Static review only — test gate + approval still apply."}


def debug_plan(error_text: str) -> dict:
    """Classify an error into a repair plan (no code changed)."""
    text = (error_text or "")[:4000]
    rules = [
        (r"ModuleNotFoundError|ImportError", "dependency/import",
         "Check requirements pin vs installed; stage dependency fix proposal."),
        (r"SyntaxError|IndentationError", "syntax",
         "Locate file:line, stage minimal syntax patch + py_compile gate."),
        (r"IntegrityError|OperationalError|database is locked", "database",
         "Check migration/schema state; never delete data to fix."),
        (r"401|403|Unauthorized|Forbidden", "auth",
         "Auth-sensitive: approval required before any change."),
        (r"429|rate limit|quota", "provider_limit",
         "Route to next free lane; do not buy quota."),
        (r"timeout|timed out|502|503", "provider_down",
         "Fall through free provider chain; queue retry task."),
        (r"AssertionError|FAILED|test.*fail", "test_failure",
         "Reproduce locally, stage fix + regression test."),
    ]
    for pattern, kind, plan in rules:
        if re.search(pattern, text, re.I):
            return {"kind": kind, "plan": plan,
                    "approval_required": kind == "auth",
                    "next": "File Self-Repair incident; stage patch proposal "
                            "with tests; apply only after approval."}
    return {"kind": "unknown", "plan": "Capture traceback + context, "
            "reproduce, then classify.", "approval_required": False,
            "next": "File Self-Repair incident for diagnosis."}


def stage_patch(db: Session, owner: m.User, *, title: str,
                summary: str, files: list[dict]) -> dict:
    """Review then stage a patch as an UpgradeProposal (never apply)."""
    from . import upgrade_proposals as up
    review = review_patch(files)
    if review["verdict"] == "blocked":
        return {"staged": False, "review": review,
                "note": "Blocked by code review — fix findings first."}
    proposal = up.create_proposal(
        db, owner, title=title[:255], summary=summary[:2000],
        category="coding_agents", section="code",
        sources=[{"kind": "coding_agents", "review_verdict": review["verdict"]}],
        files=files, run_gate=False)
    return {"staged": True, "review": review,
            "proposal_id": str(proposal.id),
            "approval_item_id": str(proposal.approval_item_id)
            if proposal.approval_item_id else None,
            "note": "Staged for approval; apply runs the test gate, "
                    "rollback via /rd/versions."}
