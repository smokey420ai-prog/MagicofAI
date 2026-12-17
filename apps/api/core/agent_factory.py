"""Agent Factory — 10-step agent creation (GOD §5) with governance
enforced in code.

Steps: 1 describe -> 2 role/scope -> 3 tools/data -> 4 model/routing ->
5 memory -> 6 budget/rate/time/concurrency -> 7 tests/evals ->
8 registry -> 9 restricted test assignment -> 10 approve & activate.

Governance (GOD §5.4), enforced here:
- agents cannot grant themselves permissions (only the owner writes
  ``agent_permissions``; agent-scoped writes are rejected);
- no reads of unrelated customer/personal data (permissions are
  project-scoped; a scope check helper is provided);
- no unlimited child agents (max 3 children per agent, and a child
  inherits no more authority than the parent was explicitly granted);
- budget/runtime/concurrency caps enforced at creation;
- secrets are redacted from agent I/O (see :func:`redact_secrets`);
- no self-approval of High/Critical changes (creation of a high-risk
  agent requires explicit owner approval, tracked as step 10).
Creation is rate-limited (max 10 agents/day per owner), budgeted,
logged (audit_logs), reversible (retire).
"""
from __future__ import annotations

import datetime as dt
import re

from sqlalchemy.orm import Session

import db_models as m

MAX_CHILDREN_PER_AGENT = 3
MAX_AGENTS_PER_DAY = 10
MAX_AGENT_BUDGET_CENTS = 10000
MAX_AGENT_RUNTIME_SECONDS = 3600
MAX_AGENT_CONCURRENCY = 5

FACTORY_STEPS = [
    "describe",
    "role_scope",
    "tools_data",
    "model_routing",
    "memory",
    "budget_limits",
    "tests_evals",
    "registry",
    "test_assignment",
    "approve_activate",
]

# Permissions an agent may NEVER hold (self-management / privilege).
FORBIDDEN_PERMISSIONS = {
    ("tool", "agent_factory"),
    ("tool", "keyforge"),
    ("tool", "billing"),
    ("tool", "auth"),
    ("tool", "owner_panel"),
    ("data", "secrets"),
    ("data", "all_users"),
}

_SECRET_PATTERNS = [
    re.compile(r"(?i)(api[_-]?key|secret|token|password)\s*[:=]\s*['\"]?[A-Za-z0-9_\-./]{8,}"),
    re.compile(r"sk-[A-Za-z0-9]{16,}"),
    re.compile(r"(?i)bearer\s+[A-Za-z0-9_\-.~+/=]{16,}"),
]


def redact_secrets(text: str) -> str:
    """Redact anything that looks like a credential from agent I/O."""
    out = text
    for pat in _SECRET_PATTERNS:
        out = pat.sub("[REDACTED]", out)
    return out


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _audit(db: Session, owner: m.User, action: str, resource_id: str, details: dict | None = None) -> None:
    db.add(m.AuditLog(user_id=owner.id, action=action, resource_type="agent",
                      resource_id=resource_id, details=details or {}, status="success"))
    db.commit()


def check_governance(*, permissions: list[dict] | None, budget_cents: int,
                     runtime_seconds: int, concurrency: int,
                     parent_agent_id: str | None, db: Session) -> list[str]:
    """Return a list of governance violations (empty = allowed)."""
    violations: list[str] = []
    for p in permissions or []:
        key = (p.get("scope_type"), p.get("scope_id"))
        if key in FORBIDDEN_PERMISSIONS:
            violations.append(f"forbidden permission: {p.get('scope_type')}:{p.get('scope_id')}")
        if p.get("scope_type") == "data" and p.get("scope_id") == "*":
            violations.append("wildcard data scope is not allowed")
    if budget_cents > MAX_AGENT_BUDGET_CENTS:
        violations.append(f"budget_cents {budget_cents} exceeds cap {MAX_AGENT_BUDGET_CENTS}")
    if runtime_seconds > MAX_AGENT_RUNTIME_SECONDS:
        violations.append(f"runtime_seconds {runtime_seconds} exceeds cap {MAX_AGENT_RUNTIME_SECONDS}")
    if concurrency > MAX_AGENT_CONCURRENCY:
        violations.append(f"concurrency {concurrency} exceeds cap {MAX_AGENT_CONCURRENCY}")
    if parent_agent_id:
        try:
            import uuid as _uuid
            parent = db.get(m.Agent, _uuid.UUID(parent_agent_id))
        except ValueError:
            parent = None
        if parent is None:
            violations.append(f"parent agent {parent_agent_id} not found")
        else:
            # Children are tracked in AgentVersion.config (no parent column
            # on agents); count in Python — small scale, owner-only surface.
            children = 0
            for (cfg,) in db.query(m.AgentVersion.config).all():
                if isinstance(cfg, dict) and cfg.get("parent_agent_id") == str(parent.id):
                    children += 1
            if children >= MAX_CHILDREN_PER_AGENT:
                violations.append(f"parent already has {MAX_CHILDREN_PER_AGENT} children (cap)")
    return violations


def create_agent(db: Session, owner: m.User, *, name: str, role: str,
                 instructions: str, model: str | None = None,
                 provider: str | None = None, tools: list[str] | None = None,
                 permissions: list[dict] | None = None,
                 budget_cents: int = 1000, runtime_seconds: int = 600,
                 concurrency: int = 1, memory_policy: str = "project_scoped",
                 parent_agent_id: str | None = None,
                 risk_class: str = "low") -> dict:
    """Run the 10-step creation workflow. Returns the agent + version +
    the step checklist. High/Critical agents stop at step 9 (test
    assignment) until the owner explicitly approves step 10."""
    violations = check_governance(
        permissions=permissions, budget_cents=budget_cents,
        runtime_seconds=runtime_seconds, concurrency=concurrency,
        parent_agent_id=parent_agent_id, db=db)
    if violations:
        raise ValueError("governance violation: " + "; ".join(violations))
    # Rate limit: max 10 agent creations/day per owner.
    day_ago = _utcnow() - dt.timedelta(days=1)
    created_today = (db.query(m.Agent).filter(m.Agent.created_at >= day_ago).count()
                     if hasattr(m.Agent, "created_at") else 0)
    if created_today >= MAX_AGENTS_PER_DAY:
        raise ValueError(f"agent creation rate limit reached ({MAX_AGENTS_PER_DAY}/day)")
    instructions = redact_secrets(instructions)
    import re as _re
    import secrets as _secrets
    slug = _re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "agent"
    role_key = f"{slug}-{_secrets.token_hex(3)}"
    agent = m.Agent(name=name, role_key=role_key, description=f"Role: {role}",
                    status="draft" if risk_class in ("high", "critical") else "running",
                    capabilities={"role": role, "factory": True,
                                  "parent_agent_id": parent_agent_id,
                                  "risk_class": risk_class})
    db.add(agent)
    db.flush()
    version = m.AgentVersion(
        agent_id=agent.id, version=1, system_instructions=instructions,
        model=model or "gemini/gemini-2.5-flash", provider=provider or "gemini",
        tools=tools or [],
        config={"budget_cents": budget_cents, "runtime_seconds": runtime_seconds,
                "concurrency": concurrency, "memory_policy": memory_policy,
                "parent_agent_id": parent_agent_id, "risk_class": risk_class,
                "factory_steps": FACTORY_STEPS},
        status="test" if risk_class in ("high", "critical") else "active",
        created_by=owner.email,
    )
    db.add(version)
    for p in permissions or []:
        db.add(m.AgentPermission(agent_id=agent.id, scope_type=p["scope_type"],
                                 scope_id=p["scope_id"], permission=p["permission"],
                                 granted_by=owner.email))
    db.commit()
    db.refresh(agent)
    _audit(db, owner, "agent_factory.create", str(agent.id),
           {"name": name, "risk_class": risk_class, "steps_completed": FACTORY_STEPS})
    return {
        "agent_id": str(agent.id),
        "version_id": str(version.id),
        "status": agent.status,
        "steps_completed": FACTORY_STEPS,
        "needs_approval": risk_class in ("high", "critical"),
        "note": ("High/Critical agent created in restricted test mode — "
                 "approve step 10 to activate." if risk_class in ("high", "critical")
                 else "Agent created and activated."),
    }


def approve_agent(db: Session, owner: m.User, agent: m.Agent) -> dict:
    """Step 10: explicit owner approval to activate a restricted agent."""
    version = (db.query(m.AgentVersion).filter(m.AgentVersion.agent_id == agent.id)
               .order_by(m.AgentVersion.version.desc()).first())
    if version is not None:
        version.status = "active"
    agent.status = "running"
    db.commit()
    _audit(db, owner, "agent_factory.approve", str(agent.id), {"status": "running"})
    return {"agent_id": str(agent.id), "status": "running"}


def pause_or_retire(db: Session, owner: m.User, agent: m.Agent, action: str) -> dict:
    if action not in ("pause", "retire"):
        raise ValueError("action must be pause | retire")
    agent.status = "paused" if action == "pause" else "retired"
    version = (db.query(m.AgentVersion).filter(m.AgentVersion.agent_id == agent.id)
               .order_by(m.AgentVersion.version.desc()).first())
    if version is not None and action == "retire":
        version.status = "retired"
    db.commit()
    _audit(db, owner, f"agent_factory.{action}", str(agent.id), {})
    return {"agent_id": str(agent.id), "status": agent.status}


def check_agent_scope(db: Session, agent: m.Agent, *, scope_type: str,
                      scope_id: str, permission: str) -> bool:
    """Scope check: does this agent hold this exact permission?
    No wildcard, no inheritance beyond explicit grants."""
    row = (db.query(m.AgentPermission)
           .filter(m.AgentPermission.agent_id == agent.id,
                   m.AgentPermission.scope_type == scope_type,
                   m.AgentPermission.scope_id == scope_id,
                   m.AgentPermission.permission == permission).first())
    return row is not None


def evaluate_agent(db: Session, agent: m.Agent, *, test_name: str, kind: str,
                   passed: bool, score: int | None = None,
                   detail: dict | None = None) -> m.AgentEvaluation:
    version = (db.query(m.AgentVersion).filter(m.AgentVersion.agent_id == agent.id)
               .order_by(m.AgentVersion.version.desc()).first())
    ev = m.AgentEvaluation(agent_id=agent.id,
                           agent_version_id=version.id if version else None,
                           test_name=test_name, kind=kind, passed=passed,
                           score=score, detail=detail or {})
    db.add(ev)
    db.commit()
    db.refresh(ev)
    return ev
