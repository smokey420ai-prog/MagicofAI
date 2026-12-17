# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Search + Knowledge Core (id ``search_knowledge``, #29) — self-contained core module.

free research: Tavily free credits + local RAG. The domain implementation lives in ``core/brain_search_knowledge.py`` (this
core's own module); this registry module is its motherboard entry
point, exposing ``META``, ``run()`` and its own code-building
``build_code()`` (code in its own domain, verified by the template
engine's real syntax check).
"""
from __future__ import annotations

import db_models as m
from core import brain_search_knowledge as _impl
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "search_knowledge", "number": 29, "name": "Search + Knowledge Core",
    "method": "free research: Tavily free credits + local RAG",
    "key_required": "tavily", "free_tier": {"provider": "tavily", "limit": "1,000 free credits/month, no card (published Dec 2026 — re-check; limits change)."},
    "code_kind": "component", "domain": "search and knowledge",
}

run = _impl.run


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
