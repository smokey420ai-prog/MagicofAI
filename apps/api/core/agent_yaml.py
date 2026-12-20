"""Talkd-style agent-definition YAML export/import (Dec 20, 2026).

Workforce agent definitions as portable YAML (name, role_key, speaker,
description, ongoing duty, seed tasks) so James can back up, share, or
re-import the roster. Import is owner-only at the router, validates
every entry, and never executes anything from the file — definitions
only; risk policy still governs every task an agent later runs.
"""
from __future__ import annotations

import yaml
from sqlalchemy.orm import Session

from . import builder_team

SCHEMA = "magic-of-ai/workforce-agents/v1"


def export_yaml(db: Session) -> str:
    agents = builder_team.ensure_team(db)
    specs = {s["role_key"]: s for s in builder_team.TEAM}
    doc = {
        "schema": SCHEMA,
        "agents": [
            {
                "name": a.name,
                "role_key": a.role_key,
                "speaker": specs.get(a.role_key, {}).get("speaker"),
                "description": a.description,
                "ongoing_duty": specs.get(a.role_key, {}).get("ongoing"),
                "profile": builder_team.AGENT_PROFILES.get(a.role_key, {}),
                "seed_tasks": [
                    {"title": t[0], "kind": t[1], "detail": t[2]}
                    for t in builder_team.SEED_TASKS.get(a.role_key, [])
                ],
            }
            for a in agents
        ],
    }
    return yaml.safe_dump(doc, sort_keys=False, allow_unicode=True)


def import_yaml(db: Session, text: str) -> dict:
    """Validate an agent-definition YAML document. Definitions only:
    known role_keys are confirmed, unknown ones are reported (never
    auto-created with execution rights), nothing runs."""
    try:
        doc = yaml.safe_load(text)
    except yaml.YAMLError as exc:
        return {"ok": False, "error": f"invalid YAML: {exc}"[:300]}
    if not isinstance(doc, dict) or not isinstance(doc.get("agents"), list):
        return {"ok": False, "error": "expected a mapping with an 'agents' list"}
    known = set(builder_team.ROLE_KEYS)
    confirmed, unknown, invalid = [], [], []
    for entry in doc["agents"]:
        if not isinstance(entry, dict) or not entry.get("role_key"):
            invalid.append(str(entry)[:120])
        elif entry["role_key"] in known:
            confirmed.append(entry["role_key"])
        else:
            unknown.append(entry["role_key"])
    return {"ok": not invalid, "schema": doc.get("schema"),
            "confirmed": confirmed, "unknown_role_keys": unknown,
            "invalid_entries": invalid,
            "note": "Definitions validated only — nothing executed; "
                    "unknown agents are not created automatically."}
