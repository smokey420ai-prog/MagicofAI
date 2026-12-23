# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Payment Core (id ``payment``, #31) — self-contained core module.

subscription checkout ($5/$10/$20/$50/$70/$100; Universe = all features, Multiverse = all features + most credits/lowest costs/highest caps, 7-day trial), billing, receipts, failed-payment retries. The domain implementation lives in ``core/brain_payment.py`` (this
core's own module); this registry module is its motherboard entry
point, exposing ``META``, ``run()`` and its own code-building
``build_code()`` (code in its own domain, verified by the template
engine's real syntax check).
"""
from __future__ import annotations

import db_models as m
from core import brain_payment as _impl
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "payment", "number": 31, "name": "Payment Core",
    "method": "subscription checkout ($5/$10/$20/$50/$70/$100; Universe = all features, Multiverse = all features + most credits/lowest costs/highest caps, 7-day trial), billing, receipts, failed-payment retries",
    "key_required": "stripe", "free_tier": {"provider": "stripe", "limit": "Stripe: pay-per-transaction fees; no free tier for charges. Honest stub until real keys are supplied."},
    "code_kind": "component", "domain": "payment",
}

run = _impl.run


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
