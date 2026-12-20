"""Core Maker (Cycle 3, Dec 20 2026) — create NEW brain cores safely.

Scaffolds a self-contained core module in the established
``core/brain_cores/`` pattern (META + run() + build_code(), own
domain logic, honest labelled output) plus a matching test file,
validates both (AST/compile + proposal safety validation), and
STAGES them as an UpgradeProposal mirrored to the Approval board.
Nothing is written to the live tree, registered, or run until James
approves and the proposal applies through the existing gated path
(test gate + versioning + rollback). Duplicate ids / sensitive
domains are refused or approval-flagged, never silently created.
"""
from __future__ import annotations

import ast
import re

from sqlalchemy.orm import Session

import db_models as m

_SENSITIVE = ("auth", "billing", "payment", "security", "credential",
              "withdrawal", "password", "secret")


def _slug(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "_", (name or "").lower()).strip("_")
    if not slug or not slug[0].isalpha():
        raise ValueError("core name must start with a letter")
    return slug[:48]


def scaffold_core(name: str, domain: str, method: str,
                  number: int | None = None) -> dict:
    """Generate {core_id, files:[{path,action,content}], validation}."""
    from core import brain_cores
    core_id = _slug(name)
    if core_id in brain_cores.MODULES:
        raise ValueError(f"core '{core_id}' already exists")
    if number is None:
        number = max((mod.META.get("number") or 0)
                     for mod in brain_cores.MODULES.values()) + 1
    title = name.strip().title()
    domain = (domain or core_id.replace("_", " ")).strip()[:120]
    method = (method or f"{domain} via the brain gateway, honestly labelled").strip()[:300]
    module_src = ('''# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""%TITLE% Core (id ``%CORE_ID%``, #%NUMBER%) — self-contained module.

Scaffolded by Core Maker (Cycle 3) and staged for owner approval.
Domain: %DOMAIN%. Method: %METHOD%.
Owner-only internals; never spends, publishes, deletes data, or
touches auth/billing/security/credentials.
"""
from __future__ import annotations

import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "%CORE_ID%", "number": %NUMBER%, "name": "%TITLE% Core",
    "method": %METHOD_R%,
    "key_required": None, "free_tier": None,
    "code_kind": "component", "domain": %DOMAIN_R%,
}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    """Honest first version: reports the request and what it would do.

    Real domain logic is added through staged, tested proposals —
    this scaffold never fakes a result it did not produce.
    """
    section = {"core": "%CORE_ID%", "domain": %DOMAIN_R%,
               "prompt": (prompt or "")[:500], "status": "scaffold",
               "note": "New core scaffold — domain logic staged via proposals."}
    return {"section": section, "%CORE_ID%": section,
            "summary": "%TITLE% Core scaffold ready; logic stages via proposals.",
            "done": [], "missing": ["domain logic (staged proposal)"],
            "verification": "unverified"}


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
'''.replace("%TITLE%", title).replace("%CORE_ID%", core_id)
     .replace("%NUMBER%", str(number)).replace("%DOMAIN%", domain)
     .replace("%METHOD%", method).replace("%METHOD_R%", repr(method))
     .replace("%DOMAIN_R%", repr(domain)))
    test_src = ('''"""Tests for the %CORE_ID% core (scaffolded by Core Maker)."""
from core.brain_cores import %CORE_ID% as core_mod


def test_meta_contract():
    assert core_mod.META["id"] == "%CORE_ID%"
    assert core_mod.META["number"] == %NUMBER%
    assert callable(core_mod.run) and callable(core_mod.build_code)
'''.replace("%CORE_ID%", core_id).replace("%NUMBER%", str(number)))
    files = [
        {"path": f"apps/api/core/brain_cores/{core_id}.py",
         "action": "create", "content": module_src},
        {"path": f"apps/api/tests/test_core_{core_id}.py",
         "action": "create", "content": test_src},
    ]
    for f in files:
        ast.parse(f["content"])  # raises on syntax error
    from . import upgrade_proposals as up
    violations = up.validate_proposal_files(files)
    sensitive = any(s in f"{core_id} {domain}".lower() for s in _SENSITIVE)
    return {"core_id": core_id, "number": number, "files": files,
            "violations": violations, "sensitive_domain": sensitive,
            "registration_note": "After approval+apply, register in "
            "core/brain_cores/__init__.py MODULES (separate staged change; "
            "registry file is never auto-edited by Core Maker)."}


def stage_new_core(db: Session, owner: m.User, name: str, domain: str,
                   method: str) -> dict:
    """Scaffold + stage as UpgradeProposal (Approval board mirror)."""
    from . import upgrade_proposals as up
    scaffold = scaffold_core(name, domain, method)
    if scaffold["violations"]:
        raise ValueError("scaffold failed safety validation: "
                         + "; ".join(scaffold["violations"]))
    proposal = up.create_proposal(
        db, owner,
        title=f"New brain core: {name.strip().title()} (#{scaffold['number']})",
        summary=(f"Core Maker scaffold for '{scaffold['core_id']}' "
                 f"({domain}). Module + tests staged; nothing live until "
                 f"approved and applied through the gated path with "
                 f"rollback. {scaffold['registration_note']}"
                 + (" SENSITIVE DOMAIN — explicit approval required."
                    if scaffold["sensitive_domain"] else "")),
        category="brain_core", section="brain",
        sources=[{"kind": "core_maker", "core_id": scaffold["core_id"]}],
        files=scaffold["files"], run_gate=False)
    return {"core_id": scaffold["core_id"], "number": scaffold["number"],
            "proposal_id": str(proposal.id),
            "approval_item_id": str(proposal.approval_item_id)
            if proposal.approval_item_id else None,
            "status": proposal.status,
            "sensitive_domain": scaffold["sensitive_domain"],
            "note": "Staged only — approve on the Approval board, then apply "
                    "runs the test gate; rollback via /rd/versions."}
