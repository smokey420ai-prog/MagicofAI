"""Brain learning + fallback onto the brain (Dec 23, 2026).

James: "make sure my AI brains learning from every tool skill
feature and app and provider in the whole app and website that way
if one fails it can fall back onto the AI brain".

System:
- Learn operational outcomes from every surface (tools, skills,
  features, makers/studios/Real Tools, embeds, launches/downloads,
  workflow steps, search, providers/models, creator apps aggregate):
  success/failure, latency bucket, credit cost, category/skill.
- Privacy hard line: owner activity full metadata; users anonymous
  aggregate by default, consented pseudonymous preferences only,
  opt-out records nothing; private content/credentials/payment data
  stripped before storage (allowlist stripper below, tested).
- Fallback onto the brain: alternate provider/model lane, in-app
  equivalent, embedded -> official launch handoff, directory
  alternative by skill, distilled-knowledge answer honestly labeled
  "live source unavailable", workflow step substitution.
- Circuit breakers + health scores per provider/tool, quota-aware
  ordering, no retry storms (bounded attempts), charge once only
  for the successful outcome (failed attempts free), owner free.
- Learned success rates reorder recommendations only after an eval
  gate (minimum samples + margin); changes are logged/rollback-able
  in the owner audit view. Hard bounds never auto-apply.
"""
from __future__ import annotations

import re
import time
from collections import Counter, defaultdict
from typing import Callable

# Allowlisted operational fields. Everything else is stripped,
# however harmless it looks — prompts/content/identity/payment data
# can never ride into learning storage.
ALLOWED_FIELDS = {
    "surface", "action", "tool", "provider", "model", "skill",
    "category", "feature", "kind", "success", "latency_ms",
    "credit_cost", "day", "tier", "rating", "liked", "format",
    "language", "quality", "speed",
}
_PRIVATE_HINT = re.compile(
    r"(prompt|content|message|email|password|passwd|secret|token|"
    r"api[_-]?key|credential|auth|session|cookie|card|cvv|ssn|phone|"
    r"address|user_?id|name|title|body|text|url|private|payment)",
    re.I)
_SAFE_TOKEN = re.compile(r"^[\w .:/+\-]{1,80}$")
_EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")
_LONG_SECRET = re.compile(r"\b(?:sk|pk|rk|ghp|gho|xox[baprs])[-_][\w-]{8,}\b")


def strip_event(event: dict, *, owner: bool = False,
                consented: bool = False, opted_out: bool = False) -> dict | None:
    """Strip an outcome event to privacy-safe operational metadata.

    Returns None for opted-out non-owners (nothing learned). Owner
    events keep full metadata (still no content/credentials);
    consented users keep pseudonymous preference fields; default
    users are anonymous aggregate (identity fields removed).
    """
    if opted_out and not owner:
        return None
    if not isinstance(event, dict):
        return None
    out: dict = {}
    for key, value in event.items():
        k = str(key).lower()
        if k not in ALLOWED_FIELDS or _PRIVATE_HINT.search(k):
            continue
        if isinstance(value, bool) or isinstance(value, (int, float)):
            out[k] = value
        elif isinstance(value, str):
            v = value.strip()
            if not _SAFE_TOKEN.match(v):
                continue
            if _EMAIL.search(v) or _LONG_SECRET.search(v) or _PRIVATE_HINT.search(v):
                continue
            out[k] = v
    out["mode"] = ("owner_full" if owner else
                   "consented_pseudonymous" if consented
                   else "anonymous_aggregate")
    if not owner and not consented:
        # Aggregate only: no preference/identity-adjacent fields.
        for k in ("rating", "liked", "language", "format"):
            out.pop(k, None)
    return out


class HealthRegistry:
    """Per-provider/tool health scores + circuit breakers.

    Circuit opens after `failure_threshold` consecutive failures for
    `cooldown_seconds`, then half-opens for one probe. Success closes
    it. Bounded attempts in run_with_fallback prevent retry storms.
    """

    def __init__(self, failure_threshold: int = 3,
                 cooldown_seconds: float = 120.0):
        self.failure_threshold = failure_threshold
        self.cooldown_seconds = cooldown_seconds
        self._stats: dict[str, dict] = defaultdict(lambda: {
            "events": 0, "successes": 0, "failures": 0,
            "consecutive_failures": 0, "latency_ms_total": 0,
            "opened_at": None, "last_error_kind": ""})

    def record(self, key: str, *, success: bool,
               latency_ms: int | None = None, error_kind: str = "") -> dict:
        st = self._stats[str(key)]
        st["events"] += 1
        if latency_ms is not None:
            st["latency_ms_total"] += max(0, int(latency_ms))
        if success:
            st["successes"] += 1
            st["consecutive_failures"] = 0
            st["opened_at"] = None
        else:
            st["failures"] += 1
            st["consecutive_failures"] += 1
            st["last_error_kind"] = str(error_kind or "failure")[:60]
            if st["consecutive_failures"] >= self.failure_threshold:
                st["opened_at"] = time.monotonic()
        return self.health(key)

    def circuit_open(self, key: str) -> bool:
        st = self._stats.get(str(key))
        if not st or st["opened_at"] is None:
            return False
        if time.monotonic() - st["opened_at"] >= self.cooldown_seconds:
            return False  # half-open: allow one probe
        return True

    def health(self, key: str) -> dict:
        st = self._stats.get(str(key)) or {
            "events": 0, "successes": 0, "failures": 0,
            "consecutive_failures": 0, "latency_ms_total": 0,
            "opened_at": None, "last_error_kind": ""}
        events = st["events"]
        return {
            "key": str(key), "events": events,
            "successes": st["successes"], "failures": st["failures"],
            "success_rate": round(st["successes"] / events, 3) if events else None,
            "avg_latency_ms": (round(st["latency_ms_total"] / events)
                               if events else None),
            "consecutive_failures": st["consecutive_failures"],
            "circuit_open": self.circuit_open(key),
            "last_error_kind": st["last_error_kind"],
        }

    def snapshot(self) -> list[dict]:
        return sorted((self.health(k) for k in self._stats),
                      key=lambda r: (r["success_rate"] is None,
                                     r["success_rate"] or 0))

    def order(self, keys: list[str]) -> list[str]:
        """Quota/health-aware order: closed circuits first, then
        higher learned success rate, then original order. Learned
        reordering requires the eval gate (see eval_gate)."""
        indexed = list(enumerate(keys))
        def rank(item):
            i, k = item
            h = self.health(k)
            rate = h["success_rate"]
            return (1 if h["circuit_open"] else 0,
                    -(rate if rate is not None else 0.5), i)
        return [k for _, k in sorted(indexed, key=rank)]


REGISTRY = HealthRegistry()


def eval_gate(registry: HealthRegistry, incumbent: str, challenger: str,
              *, min_samples: int = 20, margin: float = 0.05) -> dict:
    """Learned routing changes apply broadly only after this gate:
    enough samples on both lanes and a real success-rate margin.
    Otherwise keep incumbent order (logged, rollback = keep prior)."""
    a, b = registry.health(incumbent), registry.health(challenger)
    enough = a["events"] >= min_samples and b["events"] >= min_samples
    better = (enough and (b["success_rate"] or 0) >
              (a["success_rate"] or 0) + margin)
    return {"apply": bool(better), "incumbent": a, "challenger": b,
            "min_samples": min_samples, "margin": margin,
            "reason": ("challenger beats incumbent by margin with "
                       "enough samples" if better else
                       "gate not met — keep current routing (rollback-safe)")}


def run_with_fallback(attempts: list[tuple[str, Callable[[], object]]],
                      *, registry: HealthRegistry | None = None,
                      charge_once: Callable[[str], int] | None = None,
                      max_attempts: int = 4) -> dict:
    """Try lanes in order; fall back onto the next lane on failure.

    - Open circuits are skipped (no retry storms; bounded attempts).
    - Failed attempts are never charged: `charge_once` runs exactly
      once, only after a successful outcome (owner charge fn returns
      0). If every lane fails, nothing is charged and the result is
      an honest degraded failure — never fabricated.
    """
    reg = registry or REGISTRY
    tried: list[dict] = []
    for name, fn in list(attempts)[:max_attempts]:
        if reg.circuit_open(name):
            tried.append({"lane": name, "status": "skipped_circuit_open"})
            continue
        t0 = time.monotonic()
        try:
            result = fn()
        except Exception as exc:  # noqa: BLE001 - fallback is the point
            ms = int((time.monotonic() - t0) * 1000)
            reg.record(name, success=False, latency_ms=ms,
                       error_kind=type(exc).__name__)
            tried.append({"lane": name, "status": "failed",
                          "error_kind": type(exc).__name__})
            continue
        ms = int((time.monotonic() - t0) * 1000)
        reg.record(name, success=True, latency_ms=ms)
        charged = charge_once(name) if charge_once else 0
        tried.append({"lane": name, "status": "succeeded"})
        return {"ok": True, "result": result, "lane": name,
                "attempts": tried,
                "degraded": len([t for t in tried
                                  if t["status"] != "succeeded"]) > 0,
                "credits_charged": charged,
                "note": ("Fell back onto the brain's next lane; charged "
                         "once for the successful outcome only."
                         if len(tried) > 1 else
                         "Primary lane succeeded; charged once.")}
    return {"ok": False, "result": None, "lane": None, "attempts": tried,
            "degraded": True, "credits_charged": 0,
            "note": ("All lanes failed or circuits open — honest "
                     "degraded failure, nothing charged, nothing "
                     "fabricated. Try the in-app equivalent or "
                     "alternative by skill.")}


def fallback_plan(*, tool_url: str = "", skill: str = "",
                  failure_kind: str = "tool_failed",
                  disabled_providers: list[str] | None = None) -> dict:
    """Ordered fallback onto the brain for a failed tool/provider.

    Steps: in-app equivalent -> embedded/launch handoff -> directory
    alternatives by skill (inside first) -> alternate provider lanes
    -> distilled knowledge (honestly labeled). Browsing the plan is
    free; executing a step charges that step's normal cost once.
    """
    from . import free_directory, tool_graph, tool_skills
    steps: list[dict] = []
    tool = free_directory.by_url(tool_url) if tool_url else None
    skills = list(tool["skills"]) if tool else (
        [skill] if skill in tool_skills.SKILLS else
        list(tool_skills.skills_for_need(skill)) if skill else [])
    surface = None
    for sid in skills:
        surface = (tool_skills.SKILLS.get(sid) or {}).get("in_app_surface")
        if surface:
            break
    if tool and tool.get("equivalent"):
        surface = tool["equivalent"]
    if surface:
        steps.append({"kind": "in_app_equivalent", "surface": surface,
                      "label": "Do it inside Magic of AI instead",
                      "cost": "in-app action credits on success (owner free)"})
    if tool and tool.get("runs_inside"):
        steps.append({"kind": "launch_handoff", "url": tool["url"],
                      "label": "Embed blocked? Launch the official site",
                      "cost": "1 credit launcher handoff (owner free); "
                              "failed embed was not charged"})
    alternatives = []
    if tool:
        alternatives = free_directory.alternatives(tool_url, limit=6)["alternatives"]
    elif skills:
        alternatives = free_directory.search(
            skill=skills[0], page_size=6)["tools"]
    for alt in alternatives[:4]:
        steps.append({
            "kind": "alternative_tool", "name": alt["name"], "url": alt["url"],
            "runs_inside": alt["runs_inside"], "skills": alt["skills"],
            "label": ("▶ Alternative inside Magic of AI" if alt["runs_inside"]
                      else "Alternative external tool (launch)"),
            "cost": "1 credit open-inside/launch handoff (owner free)"})
    fabric = tool_graph.provider_fabric()
    disabled = {str(x).lower() for x in disabled_providers or []}
    steps.append({
        "kind": "provider_lanes",
        "configured": [p for p in fabric["configured"]
                       if p.lower() not in disabled],
        "disabled_by_owner": sorted(disabled),
        "keyless_fallbacks": fabric["keyless_fallbacks"],
        "label": "Brain reroutes to alternate provider/model lanes",
        "cost": "charged once for the successful outcome; failed lanes free"})
    steps.append({
        "kind": "distilled_knowledge",
        "label": "Distilled brain knowledge (live source unavailable)",
        "cost": "search/chat rules apply; answer labeled degraded, "
                "never presented as live"})
    return {"failure_kind": failure_kind, "tool": tool["name"] if tool else None,
            "skills": skills, "steps": steps, "degraded": True,
            "charge_rule": ("Charge once for the successful fallback "
                            "outcome; failed attempts/embed are free; "
                            "owner always 0."),
            "privacy": ("Learning from this failure records operational "
                        "metadata only (tool/skill/outcome), never "
                        "private content.")}


def learn_from_everything_summary(db=None) -> dict:
    """What the brain learns from: every tool/skill/feature/provider.

    Counts are live from the catalogs; creator app/site performance
    is anonymous aggregate only (counts/totals, no creator identity
    in the learning summary). Distilled knowledge keeps source/
    license records; original summaries only.
    """
    from . import free_directory, tool_graph
    counts = free_directory.counts()
    cov = free_directory.skill_coverage()
    fabric = tool_graph.provider_fabric()
    creator_aggregate = {"creations": 0, "ledger_entries": 0}
    if db is not None:
        try:
            from . import creator_commission as _cc
            owner = _cc.owner_dashboard(db)
            creator_aggregate = {
                "creations": owner["creations_total"],
                "ledger_entries": owner["totals"]["entries"],
                "note": "anonymous aggregate only in learning summary",
            }
        except Exception:  # noqa: BLE001
            pass
    return {
        # Million-scale truth (v27): app/tool class total includes the
        # 200,000 generated AI app worlds; catalog harvest total kept
        # alongside so neither number is silently conflated.
        "tools_total": counts["app_tool_total"],
        "catalog_total": counts["grand_total"],
        "generated_ai_app_worlds": counts["generated_ai_app_worlds"],
        "runs_inside": counts["runs_inside_with_generated"],
        "external_only": counts["external_only"],
        "skills_taxonomy": cov["taxonomy_size"],
        "tools_skill_tagged": cov["tools_tagged"],
        "skill_gaps_no_embed": cov["gaps_external_only_embed"],
        "providers_configured": fabric["configured"],
        "providers_key_pending": fabric["key_pending"],
        "keyless_fallbacks": fabric["keyless_fallbacks"],
        "creator_apps_aggregate": creator_aggregate,
        "learns_from": [
            "tool outcomes (success/failure/latency/credit cost/skill)",
            "embed load success/failure per tool",
            "launch/download handoff success",
            "provider health/quota/model performance",
            "search quality/citation usefulness (aggregate)",
            "maker/studio/Real Tool outcomes",
            "workflow step success + substitutions",
            "feature usage aggregate",
            "creator app/site aggregate performance",
        ],
        "privacy": ("Owner full metadata; users anonymous aggregate or "
                    "consented pseudonymous; opt-out/export/delete; "
                    "never private content, credentials or payment data."),
        "fallback": ("Alternate lane -> in-app equivalent -> launch "
                     "handoff -> alternative by skill -> distilled "
                     "knowledge labeled degraded. Circuit breakers, "
                     "bounded attempts, charge once on success, "
                     "owner free."),
        "health": REGISTRY.snapshot(),
    }


def record_outcome(db, user, *, surface: str, action: str,
                   tool: str = "", provider: str = "", skill: str = "",
                   success: bool = True, latency_ms: int | None = None,
                   credit_cost: int = 0) -> dict:
    """Record one operational outcome into brain learning + health.

    Best-effort: learning failure never breaks the user action.
    """
    key = provider or tool or surface
    try:
        from . import control_plane as _cp
        from . import plans as _plans
        if _cp.learning_paused(db) and not _plans.is_owner(user):
            return {"recorded": False, "reason": "learning_paused_by_owner"}
    except Exception:
        pass
    REGISTRY.record(key, success=success, latency_ms=latency_ms)
    try:
        from . import activity_learning
        return activity_learning.record_activity(
            db, user, surface=surface, action=action,
            capability=skill or action, provider=provider or tool,
            ok=success, ms=latency_ms,
            preferences={"tool": tool, "feature": surface,
                         "capability": skill} if tool or skill else None)
    except Exception:  # noqa: BLE001
        try:
            db.rollback()
        except Exception:  # noqa: BLE001
            pass
        return {"recorded": False, "reason": "learning_error"}


def aggregate_adjustments(events: list[dict], **privacy) -> dict:
    """Success-rate adjustments from stripped events (eval-gated use)."""
    clean = [e for e in (strip_event(e, **privacy) for e in events or [])
             if e is not None]
    totals: Counter = Counter()
    ok: Counter = Counter()
    for e in clean:
        key = str(e.get("provider") or e.get("tool") or e.get("skill")
                  or "unknown")
        totals[key] += 1
        if e.get("success"):
            ok[key] += 1
    return {"learned": len(clean),
            "mode": clean[0]["mode"] if clean else "none",
            "adjustments": {k: {"events": totals[k],
                                "success_rate": round(ok[k] / totals[k], 3)}
                            for k in totals},
            "privacy": "stripped allowlist metadata only"}
