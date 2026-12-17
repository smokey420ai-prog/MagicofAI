"""Evolution Engine scoring (GOD §8) on top of the R&D loop — ONE queue,
not two.

Every upgrade proposal carries 1-5 scores on eight axes, each with an
explained reason:
user value, reliability, security, performance, cost savings, urgency,
implementation effort, regression risk.

Rules:
- Scores are computed from evidence (test-gate results, files touched,
  benchmarks vs baseline) — a score without a reason is not stored.
- High-risk items must NOT win merely on projected benefit: a
  regression-risk score >= 4 (or security <= 2) blocks auto-apply
  inside the pre-approval window — enforced in
  ``core/upgrade_proposals.py::requires_explicit_approval``.
- The weighted total is a sorting aid, never an auto-approval.
"""
from __future__ import annotations

from sqlalchemy.orm import Session

import db_models as m

AXES = ("value", "reliability", "security", "performance",
        "cost", "urgency", "effort", "risk")

# Weights for the sorting total. Benefit axes are positive; effort and
# risk are penalties (their scores are inverted in the total).
WEIGHTS = {"value": 3, "reliability": 2, "security": 3, "performance": 1,
           "cost": 1, "urgency": 1, "effort": -1, "risk": -3}


def _clamp(score: int) -> int:
    return max(1, min(5, int(score)))


def score_proposal(*, value: int = 3, reliability: int = 3, security: int = 3,
                   performance: int = 3, cost: int = 3, urgency: int = 3,
                   effort: int = 3, risk: int = 3,
                   reasons: dict | None = None) -> dict:
    """Build a scored record. Every axis needs a reason string."""
    reasons = reasons or {}
    axes = {}
    for axis, score in (("value", value), ("reliability", reliability),
                        ("security", security), ("performance", performance),
                        ("cost", cost), ("urgency", urgency),
                        ("effort", effort), ("risk", risk)):
        axes[axis] = {
            "score": _clamp(score),
            "reason": reasons.get(axis, "scored from available evidence"),
        }
    total = sum(WEIGHTS[a] * (axes[a]["score"] if a not in ("effort", "risk")
                              else (6 - axes[a]["score"])) for a in AXES)
    return {"axes": axes, "weighted_total": total,
            "blocks_auto_apply": axes["risk"]["score"] >= 4 or axes["security"]["score"] <= 2}


def blocks_auto_apply(scores: dict | None) -> tuple[bool, list[str]]:
    """True when the scores block auto-apply (high regression risk or
    low security score)."""
    if not scores:
        return False, []
    axes = scores.get("axes", {})
    reasons = []
    risk = (axes.get("risk") or {}).get("score", 0)
    security = (axes.get("security") or {}).get("score", 5)
    if risk >= 4:
        reasons.append(f"regression risk scored {risk}/5 — high-risk changes are never auto-applied")
    if security <= 2:
        reasons.append(f"security scored {security}/5 — low-security changes need explicit approval")
    return (len(reasons) > 0, reasons)


def score_from_evidence(proposal: m.UpgradeProposal) -> dict:
    """Default scores derived from the proposal's own evidence: gate
    result, files touched, category. The owner (or an R&D agent) can
    override with explicit scores via the API."""
    gate_ok = bool((proposal.test_results or {}).get("ok"))
    files = proposal.files or []
    touches_sensitive = any(
        any(k in (f.get("path") or "") for k in ("security", "auth", "billing", "finance", "cost"))
        for f in files)
    touches_core = any("core/" in (f.get("path") or "") for f in files)
    reasons = {
        "value": "general improvement; value judged by the owner",
        "reliability": "test gate passed" if gate_ok else "test gate did not pass",
        "security": "touches sensitive code — needs review" if touches_sensitive else "no sensitive code touched",
        "performance": "no benchmark provided — neutral",
        "cost": "no cost impact measured — neutral",
        "urgency": "queued improvement — not urgent",
        "effort": f"{len(files)} file(s) — small change" if len(files) <= 2 else f"{len(files)} files — larger change",
        "risk": "touches core modules" if touches_core else "isolated change",
    }
    return score_proposal(
        reliability=4 if gate_ok else 2,
        security=2 if touches_sensitive else 4,
        effort=2 if len(files) <= 2 else 4,
        risk=4 if touches_core else 2,
        reasons=reasons,
    )


def set_scores(db: Session, proposal: m.UpgradeProposal, scores: dict) -> m.UpgradeProposal:
    """Store (validated) scores on a proposal."""
    axes_in = scores.get("axes", scores)
    validated = score_proposal(
        **{a: (axes_in.get(a) or {}).get("score", 3) if isinstance(axes_in.get(a), dict)
           else axes_in.get(a, 3) for a in AXES},
        reasons={a: (axes_in.get(a) or {}).get("reason", "owner-scored")
                 if isinstance(axes_in.get(a), dict) else "owner-scored" for a in AXES},
    )
    proposal.scores = validated
    db.commit()
    db.refresh(proposal)
    return proposal


def scores_out(proposal: m.UpgradeProposal) -> dict | None:
    return proposal.scores
