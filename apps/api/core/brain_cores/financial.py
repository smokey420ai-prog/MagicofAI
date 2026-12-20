# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Financial Core (id ``financial``, #16) — self-contained core module.

revenue, ledger, costs, budgets, payouts, reports (no refunds — all sales final). The domain implementation lives in ``core/brain_financial.py`` (this
core's own module); this registry module is its motherboard entry
point, exposing ``META``, ``run()`` and its own code-building
``build_code()`` (code in its own domain, verified by the template
engine's real syntax check).
"""
from __future__ import annotations

import db_models as m
from core import brain_financial as _impl
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "financial", "number": 16, "name": "Financial Core",
    "method": "revenue, ledger, costs, budgets, payouts, reports (no refunds — all sales final)",
    "key_required": None, "free_tier": None,
    "code_kind": "component", "domain": "financial",
}

run = _impl.run


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
