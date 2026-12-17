# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Withdrawal Core (id ``withdrawal``, #32) — self-contained core module.

owner withdraws earnings via the Stripe business account / business debit card — explicit approval per withdrawal, queued until credentials exist. The domain implementation lives in ``core/brain_withdrawal.py`` (this
core's own module); this registry module is its motherboard entry
point, exposing ``META``, ``run()`` and its own code-building
``build_code()`` (code in its own domain, verified by the template
engine's real syntax check).
"""
from __future__ import annotations

import db_models as m
from core import brain_withdrawal as _impl
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "withdrawal", "number": 32, "name": "Withdrawal Core",
    "method": "owner withdraws earnings via the Stripe business account / business debit card — explicit approval per withdrawal, queued until credentials exist; debit-card approvals execute a real Stripe Instant Payout",
    "key_required": "stripe", "free_tier": {"provider": "stripe", "limit": "Payouts via Stripe only (business account + debit card); queued until real payout credentials exist. Debit-card Instant Payouts cost Stripe's 1.5% (US) fee."},
    "code_kind": "component", "domain": "withdrawal",
}

run = _impl.run


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
