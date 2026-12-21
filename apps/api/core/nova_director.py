"""Nova Director (approved low-risk, Dec 21 2026 evolution cycle).

Builds the Nova seed approval: GOD AI Project Timeline + Continuity
Guardian + Episode Runtime Director. Pure deterministic helpers (no
provider spend, no content storage): timeline from task states,
continuity alerts from official facts vs proposed text, runtime
meter from dialogue/scene estimates vs target.
"""
from __future__ import annotations

import re

STATES = ("queued", "running", "blocked", "awaiting_approval", "done", "failed")


def project_timeline(tasks: list[dict]) -> dict:
    rows, counts = [], {s: 0 for s in STATES}
    for t in tasks[:200]:
        state = str(t.get("status") or "queued").lower()
        if state not in counts:
            state = "queued"
        counts[state] += 1
        rows.append({"title": str(t.get("title") or "Untitled")[:200],
                     "status": state,
                     "gate": bool(t.get("approval_gate") or state == "awaiting_approval"),
                     "owner": str(t.get("owner") or "")[:80]})
    total = len(rows)
    return {"tasks": rows, "counts": counts, "total": total,
            "progress_pct": round(100 * counts["done"] / total, 1) if total else 0.0,
            "blocked": counts["blocked"] + counts["failed"],
            "awaiting_approval": counts["awaiting_approval"]}


def continuity_guardian(facts: list[dict], text: str) -> dict:
    """Flag proposed text contradicting official facts (subject=value)."""
    alerts, hay = [], (text or "").lower()
    for f in facts[:200]:
        subject = str(f.get("subject") or "").strip()
        value = str(f.get("value") or "").strip()
        if not subject or not value:
            continue
        # "Subject is X" / "Subject: X" claims in the proposed text
        for claim in re.findall(
                re.escape(subject.lower()) + r"\s*(?:is|:|=)\s*([a-z0-9 '\-]{1,60})", hay):
            claim = claim.strip(" .-")
            if claim and value.lower() not in claim and claim not in value.lower():
                alerts.append({"subject": subject, "official": value,
                               "proposed": claim[:80],
                               "severity": "warning",
                               "message": f"{subject} is officially '{value}', text says '{claim[:80]}'"})
    return {"alerts": alerts, "checked_facts": len(facts),
            "ok": not alerts}


def runtime_director(scenes: list[dict], target_minutes: float = 15.0) -> dict:
    """Estimate episode runtime: dialogue ~150wpm, action beats, pauses."""
    total_sec, rows = 0.0, []
    for s in scenes[:200]:
        words = len(str(s.get("dialogue") or "").split())
        sec = words / 150 * 60 + float(s.get("action_seconds") or 0) \
            + float(s.get("pause_seconds") or 0)
        total_sec += sec
        rows.append({"scene": str(s.get("title") or "Scene")[:120],
                     "dialogue_words": words, "seconds": round(sec, 1)})
    target = max(1.0, float(target_minutes)) * 60
    return {"scenes": rows, "estimated_seconds": round(total_sec, 1),
            "estimated_minutes": round(total_sec / 60, 2),
            "target_minutes": target_minutes,
            "delta_seconds": round(total_sec - target, 1),
            "on_target": abs(total_sec - target) <= target * 0.1,
            "advice": ("On target." if abs(total_sec - target) <= target * 0.1
                       else "Trim dialogue/beats." if total_sec > target
                       else "Add scenes/beats or slow pacing.")}
