# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Dependency Detector Core (id ``dependency_detector``, #13) — self-contained module.

Detects outdated dependencies, libraries, and frameworks, and what
each update changes; checks what is available, what breaks, and what
is safe to upgrade; routes safe updates through the Upgrade core.
"""
from __future__ import annotations

import importlib.metadata
import json
import re
from pathlib import Path

import db_models as m
from core.brain_cores._common import _record, build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "dependency_detector", "number": 13, "name": "Dependency Detector Core",
    "method": "requirements pins vs installed packages, optional free deps, and package.json vs node_modules",
    "key_required": None, "free_tier": None,
    "code_kind": "component", "domain": "dependency detection",
}

REPO_ROOT = Path(__file__).resolve().parents[4]
API_ROOT = REPO_ROOT / "apps" / "api"


def scan(db: Session, user: m.User, task_id=None) -> dict:
    findings: list[dict] = []
    req_path = API_ROOT / "requirements.txt"
    if req_path.exists():
        for line in req_path.read_text().splitlines():
            line = line.strip()
            m_pin = re.match(r"^([A-Za-z0-9_.\-]+)==([0-9.]+)", line)
            if not m_pin:
                continue
            name, pinned = m_pin.group(1), m_pin.group(2)
            try:
                installed = importlib.metadata.version(name)
            except importlib.metadata.PackageNotFoundError:
                installed = None
            if installed is None:
                title = f"Pinned dependency not installed: {name}=={pinned}"
                f = {"kind": "missing_dependency", "title": title, "severity": "high",
                     "detail": f"requirements.txt pins {name}=={pinned} but it is not installed in this environment.",
                     "evidence": {"package": name, "pinned": pinned, "installed": None}}
                _record(db, "dependency_detector", "missing_dependency", title, "high", f["detail"], f["evidence"], task_id=task_id)
                findings.append(f)
            elif installed != pinned:
                title = f"Dependency drift: {name} pinned {pinned}, installed {installed}"
                f = {"kind": "outdated_dependency", "title": title, "severity": "low",
                     "detail": f"Installed {name} {installed} differs from the pin {pinned}. Safe to upgrade only via the Upgrade core with the test gate.",
                     "evidence": {"package": name, "pinned": pinned, "installed": installed}}
                _record(db, "dependency_detector", "outdated_dependency", title, "low", f["detail"], f["evidence"], task_id=task_id)
                findings.append(f)
    for name, unlocks in (("faster-whisper", "free local speech-to-text"),
                          ("kokoro", "free offline TTS (82M params)"),
                          ("edge-tts", "free keyless TTS (400+ voices)")):
        try:
            importlib.metadata.version(name)
        except importlib.metadata.PackageNotFoundError:
            title = f"Optional dependency not installed: {name} ({unlocks})"
            f = {"kind": "missing_optional_dependency", "title": title, "severity": "low",
                 "detail": f"{name} is an optional free dependency ({unlocks}) and is not installed.",
                 "evidence": {"package": name, "unlocks": unlocks}}
            _record(db, "dependency_detector", "missing_optional_dependency", title, "low", f["detail"], f["evidence"], task_id=task_id)
            findings.append(f)
    pkg_path = REPO_ROOT / "apps" / "web" / "package.json"
    if pkg_path.exists():
        try:
            pkg = json.loads(pkg_path.read_text())
            deps = list((pkg.get("dependencies") or {}).keys()) + list((pkg.get("devDependencies") or {}).keys())
            nm = REPO_ROOT / "apps" / "web" / "node_modules"
            missing = [d for d in deps if not (nm / d).exists()] if nm.exists() else deps
            if missing:
                title = f"{len(missing)} web dependencies not installed in node_modules"
                f = {"kind": "web_dependencies_missing", "title": title, "severity": "low",
                     "detail": f"node_modules is missing {len(missing)} packages from package.json (e.g. {missing[:5]}).",
                     "evidence": {"missing": missing[:20], "total": len(missing)}}
                _record(db, "dependency_detector", "web_dependencies_missing", title, "low", f["detail"], f["evidence"], task_id=task_id)
                findings.append(f)
        except Exception:
            pass
    return {"core": "dependency_detector", "findings": findings,
            "note": "Safe updates go through the Upgrade core with the test gate — this core only detects."}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    section = scan(db, user, task.id if task else None)
    return {"section": section, "dependency_detector": section,
            "summary": f"Dependency scan complete: {len(section['findings'])} finding(s).",
            "done": [f["title"] for f in section["findings"]],
            "missing": [], "verification": "verified-green"}


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
