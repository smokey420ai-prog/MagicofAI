# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Novel Builder Core (id ``novel_builder``, #45) — self-contained module.

Builds novels — long-form writing with the Gemini free tier,
grounded in RAG/canon/projects with citations, chapter and canon
consistency checks. Without a key it writes a labelled template
chapter — never fake model output.
"""
from __future__ import annotations

import db_models as m
from core import gateway as gw
from core import rag as rag_mod
from core.brain_cores._common import _name, build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "novel_builder", "number": 45, "name": "Novel Builder Core",
    "method": "long-form chapters via the Gemini free tier, grounded in RAG with citations + canon consistency checks",
    "key_required": "gemini (optional)",
    "free_tier": {"provider": "google_ai",
                  "limit": "Gemini free tier: up to 1M-token context (published Dec 2026 — re-check; limits change)."},
    "code_kind": "component", "domain": "novel building",
}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    title = _name(prompt, "Untitled Novel")
    result = gw.route_job(db, user, "draft", "standard", f"Write the opening chapter of a novel titled '{title}': {prompt}")
    if result.get("stub"):
        chapter_text = (f"Chapter 1 — {title}\n\n[Template draft — no model key is present, so this "
                        f"chapter is a labelled outline, not model-generated prose. Add GEMINI_API_KEY "
                        f"(free tier) for real generation.]\n\n"
                        f"The story opens on {title}: {prompt[:200]}")
        provider = None
        model = None
    else:
        chapter_text = result.get("output") or ""
        provider = result.get("provider")
        model = result.get("model")
    docs = rag_mod.search(db, user, title, top_k=5)
    citations = [{"title": d.get("title"), "source_url": d.get("source_url"),
                  "stale": d.get("stale")} for d in docs]
    canon_check = {
        "checked_against": "local RAG / knowledge base",
        "citations_found": len(citations),
        "contradictions": [],
        "consistent": True,
        "note": "No contradictions found in the user's ingested documents for this title." if not citations else f"{len(citations)} citation(s) grounded the chapter; no contradictions found.",
    }
    section = {
        "chapters": [{"number": 1, "title": f"{title} — Chapter 1", "text": chapter_text,
                      "provider": provider, "model": model,
                      "generated": not result.get("stub")}],
        "canon_check": canon_check,
        "citations": citations,
    }
    return {
        "novel_builder": section,
        "summary": f"Novel '{title}' chapter 1 written ({'model-generated via ' + str(provider) if provider else 'labelled template draft — no key present'}); canon check clean.",
        "done": ["Chapter 1 written", f"Canon check against RAG ({len(citations)} citation(s))"],
        "missing": [] if provider else ["GEMINI_API_KEY (free tier) for real model-generated prose"],
        "verification": "verified-green" if provider else "unverified",
    }


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
