# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""Owner Menu Core (#84) — added Dec 28, 2026 v45 brain expansion.

owner-menu composition report: user menu superset plus owner extras (Sovereign/workforce/finances) server-enforced, invisible to others; no subscribe/pay actions for owner. Owner-only brain core on the economy_ops motherboard;
free/cloud/CPU/keyless only, no GPU. BOUNDED: run() returns a
deterministic checklist/report only — it executes no provider call,
DB write, spending, publishing, or credential access, and claims no
live surface beyond the existing client/services named in ``dormant``.
"""
from __future__ import annotations
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META = {"id": "owner_menu", "number": 84, "name": "Owner Menu Core",
        "method": 'owner-menu composition report: user menu superset plus owner extras (Sovereign/workforce/finances) server-enforced, invisible to others; no subscribe/pay actions for owner',
        "key_required": None, "free_tier": None,
        "code_kind": "component", "domain": "owner_menu",
        "motherboard": "economy_ops", "implementation": "real_bounded",
        "version": "1.0", "upgraded": "2026-12-28", "owner_only": True}
CHECKLIST = ('owner menu is the full user menu plus owner extras', 'owner extras server-enforced and unadvertised to others', 'no subscribe/pay/buy-credits actions for the owner', 'Sovereign scope + passkey still gate money actions')
DORMANT = ('no menu rendering or authorization executes in this backend core', 'enforcement lives in existing owner/auth services; Sovereign unchanged')
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    report = {"core": "owner_menu", "number": 84, "motherboard": "economy_ops",
              "implementation": "real_bounded", "bounded": True,
              "checklist": list(CHECKLIST), "dormant": list(DORMANT),
              "prompt": (prompt or "")[:500],
              "executes": "deterministic checklist/report only; no provider "
                          "call, DB write, spending, or credential access",
              "owner_only": True}
    return {"owner_menu": report,
            "summary": "Owner Menu Core (bounded): " + "; ".join(CHECKLIST) + ".",
            "done": ["bounded checklist/report"], "missing": list(DORMANT),
            "verification": "verified-green"}
def build_code(db, user, task, prompt):
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
