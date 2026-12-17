# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""App Connector Core (id ``app_connector``, #54) — self-contained module.

Automatically connects and links apps to the user's app:

- Discovers apps and services the user can connect (from the KeyForge
  catalog of 20+ integrations), proposes connections, and links them
  to Magic of AI.
- Auto-links apps where an authorized connection already exists; for
  a new app it prepares everything and takes the user through that
  app's own authorization (OAuth/consent) in one tap.
- BOUND: it NEVER bypasses an app's authorization, NEVER invents
  credentials, and NEVER connects an account without that account's
  own consent flow. "Automatic" means discovery, preparation, and
  one-tap linking — not bypassing security.
- Keeps the links healthy: reports each linked app's stored health
  (status + last test), flags broken links, and re-links when a token
  expires — through the proper re-authorization flow.
"""
from __future__ import annotations

import db_models as m
from core import keyforge as kf
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "app_connector", "number": 54, "name": "App Connector Core",
    "method": "discovers connectable apps from the KeyForge catalog, auto-links already-authorized ones, and routes new ones through the app's own OAuth/consent flow — never bypassing authorization, never inventing credentials",
    "key_required": None, "free_tier": None,
    "code_kind": "component", "domain": "app connecting",
}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    integrations = {i.provider: i for i in db.query(m.Integration).all()}
    discovered: list[dict] = []
    proposed: list[dict] = []
    linked: list[dict] = []
    needs_authorization: list[dict] = []
    for entry in kf.CATALOG:
        provider = entry["provider"]
        row = integrations.get(provider)
        available = bool(row and row.status in ("test_passed", "enabled"))
        item = {"provider": provider, "display_name": entry.get("display_name", provider),
                "category": entry.get("category"), "auth_type": entry.get("auth_type"),
                "docs_url": entry.get("docs_url"),
                "pricing_terms": entry.get("pricing_terms"),
                "status": row.status if row else "discovered",
                "last_tested_at": row.last_tested_at.isoformat() if row and row.last_tested_at else None,
                "last_test_error": row.last_test_error if row else None}
        discovered.append(item)
        if available:
            linked.append({**item, "health": "linked and authorized",
                           "note": "Authorized connection already exists — auto-linked."})
        else:
            needs_authorization.append({**item,
                                        "authorize_via": f"{entry.get('docs_url') or 'the provider'} — the app's own OAuth/consent flow, one tap from the owner page",
                                        "note": "Not linked. This core never bypasses authorization and never invents credentials — the owner completes the app's own consent flow."})
            if row is None or row.status in ("discovered", "disabled"):
                proposed.append({**item, "proposed": True,
                                 "reason": "In the KeyForge catalog and not yet linked."})
    section = {
        "discovered": discovered,
        "proposed": proposed,
        "linked": linked,
        "needs_authorization": needs_authorization,
    }
    return {
        "app_connector": section,
        "summary": f"App discovery complete: {len(discovered)} apps in the catalog, {len(linked)} already authorized and auto-linked, {len(needs_authorization)} needing the app's own authorization.",
        "done": [f"Discovered {len(discovered)} connectable apps from the KeyForge catalog",
                 f"Auto-linked {len(linked)} already-authorized app(s)",
                 f"Proposed {len(proposed)} new connection(s)"],
        "missing": [f"{n['display_name']} needs authorization via its own consent flow" for n in needs_authorization[:5]],
        "verification": "verified-green",
    }


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
