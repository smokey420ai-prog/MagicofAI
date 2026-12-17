# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Speed Core (id ``speed``, #22) — self-contained core module.

fastest free inference via Gemini / Cloudflare Workers AI / OpenRouter
with automatic fallback + response caching. The domain implementation
lives in ``core/brain_speed.py`` (this core's own module); this registry
module is its motherboard entry point, exposing ``META``, ``run()`` and
its own code-building ``build_code()`` (code in its own domain, verified
by the template engine's real syntax check).

(Dec 10, 2026: provider-agnostic — any one of the three live free
providers enables the speed path; SambaNova was removed entirely per
owner direction — do not re-add it.)
"""
from __future__ import annotations

import db_models as m
from core import brain_speed as _impl
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "speed", "number": 22, "name": "Speed Core",
    "method": "fastest free inference via Gemini / Cloudflare Workers AI / OpenRouter with automatic fallback + response caching",
    "key_required": "gemini | cloudflare_workers_ai | openrouter", "free_tier": {"provider": "gemini / cloudflare_workers_ai / openrouter", "limit": "Gemini free tier (Flash), no card; Cloudflare Workers AI 10,000 Neurons/day free; OpenRouter :free 20/min, 50/day (published Dec 2026 — re-check; limits change). Any one of the three enables the speed path; the gateway falls back between them automatically."},
    "code_kind": "component", "domain": "speed",
}

run = _impl.run


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
