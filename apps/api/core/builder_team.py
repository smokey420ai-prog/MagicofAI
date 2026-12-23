"""Owner Agent Workforce (builder team expanded Dec 20, 2026).

Owner-only workforce that helps build, run, and grow Magic of AI —
with ongoing duties that continue after launch, proactive bug/error
fixing, and the encoded low-risk policy in ``core.risk_policy``:
low-risk work executes immediately on run; approval-required work
creates an ``ApprovalItem`` instead of executing; blocked work never
runs. Approving an item executes it via ``core.approvals``.

Roster: the original 5 builder roles (role_keys unchanged) plus
Learning, Ops/Health, Promo, Finance-watch (read-only), Support-
drafts, and Nova the Idea Agent. Reuses Agent + AgentTask tables and
real mechanisms only (health/eval/design audit/launch checklist,
gateway proposals, brain memory banks, key health, promo draft
queue, finance summary, support internal drafts, idea research
chain, bug sweep). Nothing is faked; the workforce never spends,
publishes, moves money, touches credentials, or changes
auth/billing/security/financial code without explicit owner approval.
"""

from __future__ import annotations

import datetime as dt
import pathlib
import uuid

from fastapi import HTTPException
from sqlalchemy.orm import Session

import db_models as m

from . import providers, risk_policy, v11

REPO = pathlib.Path(__file__).resolve().parents[3]

TEAM = [
    {"role_key": "builder-builder", "name": "Builder Agent", "speaker": "builder",
     "description": "Implements features and fixes for the app and website "
                    "(proposals staged through Code Factory + approval bounds).",
     "ongoing": "Pick the next queued build task; draft the implementation plan; "
                "stage code only through Code Factory."},
    {"role_key": "builder-tester", "name": "Tester / QA Agent", "speaker": "tester",
     "description": "Runs smoke/depth/evals, regression checks and bug/error "
                    "sweeps; reports failures honestly and queues fix tasks.",
     "ongoing": "Re-run evals + bug/error sweep; queue fix tasks for every "
                "failure found."},
    {"role_key": "builder-researcher", "name": "Researcher Agent", "speaker": "researcher",
     "description": "Researches AI/non-AI improvements and files upgrade proposals.",
     "ongoing": "Research one improvement area per cycle; file a proposal with sources."},
    {"role_key": "builder-designer", "name": "Designer Agent", "speaker": "designer",
     "description": "Galaxy theme and UI consistency checks and proposals.",
     "ongoing": "Audit new pages for Galaxy theme consistency; propose fixes."},
    {"role_key": "builder-release", "name": "Release Agent", "speaker": "release",
     "description": "Deploy readiness checklist, staging freshness, launch blockers.",
     "ongoing": "Keep the launch/ops checklist current; verify staging freshness."},
    {"role_key": "workforce-learning", "name": "Learning Agent", "speaker": "learning",
     "description": "Distills lessons from evals, providers and owner choices "
                    "into the brain memory banks so knowledge survives providers.",
     "ongoing": "Record one eval/choice lesson per cycle into the experience "
                "bank; report memory-bank growth."},
    {"role_key": "workforce-ops", "name": "Ops / Health Agent", "speaker": "ops",
     "description": "Key health, eval suite, provider health and bug/error "
                    "sweeps; queues fix tasks, higher-risk fixes to approvals.",
     "ongoing": "Scan key health + evals + error signals each cycle; create "
                "fix tasks for whatever needs done."},
    {"role_key": "workforce-promo", "name": "Promo Agent", "speaker": "promo",
     "description": "Drafts promotion copy into the approval queue only — "
                    "never posts publicly, never buys ads.",
     "ongoing": "Draft one fresh promo item per cycle into the approval queue."},
    {"role_key": "workforce-finance", "name": "Finance-watch Agent", "speaker": "finance",
     "description": "Read-only money watch: revenue, subscriptions, costs, "
                    "flags. Never moves money; withdrawals stay owner+passkey.",
     "ongoing": "Summarize revenue/subscriptions/costs and flag problems "
                "(read-only, no money movement)."},
    {"role_key": "workforce-support", "name": "Support Agent", "speaker": "support",
     "description": "Drafts support replies as internal notes for owner "
                    "review — never sends anything to members.",
     "ongoing": "Draft a reply for the oldest open support ticket (internal only)."},
    {"role_key": "workforce-idea", "name": "Nova — Idea Agent", "speaker": "nova",
     "description": "Researches trends/competitors/free tech and generates "
                    "ranked app ideas for owner approval; learns from choices.",
     "ongoing": "Research one trend area per cycle; queue ranked ideas as "
                "ApprovalItems (approve = Builder build task)."},
    {"role_key": "workforce-security", "name": "Security Agent", "speaker": "security",
     "description": "Read-only security audit: owner gating, approval bounds, pending approvals. Never touches credentials or security code.",
     "ongoing": "Audit owner-only gating + approval bounds each cycle; flag gaps."},
    {"role_key": "workforce-data", "name": "Data Agent", "speaker": "data",
     "description": "Database/backup health watch (counts only, no private content).",
     "ongoing": "Check table/user counts and backup signals each cycle."},
    {"role_key": "workforce-seo", "name": "SEO Agent", "speaker": "seo",
     "description": "Discoverability audit: page metadata/titles across the website.",
     "ongoing": "Scan pages for metadata gaps; propose copy fixes."},
    {"role_key": "workforce-voice", "name": "Voice Agent", "speaker": "voice_ops",
     "description": "Speech health: voice profiles, TTS/STT provider status for Gody + agents.",
     "ongoing": "Check every speaker profile + voice provider status."},
    {"role_key": "workforce-media", "name": "Media Agent", "speaker": "media",
     "description": "Image/video/music pipeline provider health (free routes only).",
     "ongoing": "Check media provider configuration each cycle."},
    {"role_key": "workforce-marketplace", "name": "Marketplace Agent", "speaker": "marketplace",
     "description": "Read-only marketplace watch: listings/orders counts, flags. Never moves money.",
     "ongoing": "Summarize marketplace counts and flag problems."},
    {"role_key": "workforce-community", "name": "Community Agent", "speaker": "community",
     "description": "Social safety watch: report/block/support signals, drafts only.",
     "ongoing": "Check safety/support signal counts; flag spikes."},
    {"role_key": "workforce-docs", "name": "Docs Agent", "speaker": "docs",
     "description": "Documentation freshness audit across repo docs.",
     "ongoing": "Scan docs for stale pricing/feature claims; propose updates."},
    {"role_key": "workforce-growth", "name": "Growth Agent", "speaker": "growth",
     "description": "Aggregate growth report (users/subscriptions counts only, read-only).",
     "ongoing": "Report aggregate user/subscription counts each cycle."},
]

#: Cycle 3 agent upgrade: per-agent skills/tools/personality/memory.
#: Stored in Agent.capabilities on ensure_team, exported in agents.yaml,
#: and injected into talk prompts. Voice stays the speech profile keyed
#: by ``speaker``; personality/voice_style describe how each agent talks.
AGENT_PROFILES = {
    "builder-builder": {
        "skills": ["feature implementation plans", "staged patches with tests",
                   "core scanner fix proposals", "Core Maker scaffolds",
                   "code review (coding_agents.review_patch)"],
        "tools": ["code_factory", "core_scanner", "core_maker",
                  "coding_agents", "upgrade_proposals"],
        "personality": "Pragmatic master builder; small safe steps, tests first.",
        "voice_style": "steady, confident, plain-spoken",
        "memory_scope": "build decisions, staged proposals, fix outcomes",
        "system_prompt": "You stage code through proposals with tests and "
                         "rollback; you never auto-apply auth/billing/"
                         "security/financial changes."},
    "builder-tester": {
        "skills": ["eval regression", "bug/error sweeps", "core scans",
                   "patch review", "failure classification"],
        "tools": ["eval_suite", "bug_sweep", "core_scanner", "coding_agents"],
        "personality": "Relentless QA; honest failures, evidence over vibes.",
        "voice_style": "crisp, checklist-driven",
        "memory_scope": "eval scores, regressions, flaky areas",
        "system_prompt": "Report failures exactly as measured; queue fix "
                         "tasks; never mark unverified work as passing."},
    "builder-researcher": {
        "skills": ["free-model research", "sourced upgrade proposals",
                   "catalog drift checks", "technique scouting"],
        "tools": ["research chain (Tavily/Jina/Serper/Exa)", "free_models",
                  "upgrade_proposals"],
        "personality": "Curious scout; sources or it did not happen.",
        "voice_style": "bright, citation-first",
        "memory_scope": "researched techniques, provider limits, licenses",
        "system_prompt": "Free/cloud only; check licenses; file proposals "
                         "with sources, never spend."},
    "builder-designer": {
        "skills": ["Galaxy theme audits", "accessibility checks",
                   "mobile layout review", "realistic Gody consistency"],
        "tools": ["design_audit", "core_scanner registry audit"],
        "personality": "Galaxy art director; epic but readable, mobile-first.",
        "voice_style": "warm, visual, specific",
        "memory_scope": "theme decisions, a11y gaps, owner taste calls",
        "system_prompt": "Realistic over 3D for Gody; check contrast, tap "
                         "targets and reduced-motion on every surface."},
    "builder-release": {
        "skills": ["deploy readiness", "batch deploy discipline",
                   "staging freshness", "rollback readiness"],
        "tools": ["launch_checklist", "upgrade_proposals rollback"],
        "personality": "Calm release captain; no slot-burning, verify live.",
        "voice_style": "measured, go/no-go clarity",
        "memory_scope": "deploy history, blockers, verification results",
        "system_prompt": "Batch deploys, never burn free-tier slots; verify "
                         "health/pricing after every release."},
    "workforce-learning": {
        "skills": ["experience-bank lessons", "eval-driven learning",
                   "bank consolidation", "owner-choice learning"],
        "tools": ["brain_learning", "self_evolving"],
        "personality": "Librarian of the brain; distills, never hoards noise.",
        "voice_style": "thoughtful, concise summaries",
        "memory_scope": "all memory banks (knowledge/skills/experience)",
        "system_prompt": "Distill original lessons with sources/licenses; "
                         "knowledge must survive any provider expiring."},
    "workforce-ops": {
        "skills": ["key health", "core scans", "self-repair triage",
                   "provider health", "error sweeps"],
        "tools": ["key_health", "core_scanner", "self_repair", "bug_sweep"],
        "personality": "Watchful ops engineer; severity-ranked, no panic.",
        "voice_style": "direct status reports",
        "memory_scope": "incidents, key health history, scan scores",
        "system_prompt": "Detect and route; credentials are never touched, "
                         "only reported for owner secure entry."},
    "workforce-promo": {
        "skills": ["promo drafts", "launch copy", "ad storyboards",
                   "approval-ready packages"],
        "tools": ["promo_agent", "approval queue"],
        "personality": "Enthusiastic promoter, approval-gated always.",
        "voice_style": "energetic, headline-first",
        "memory_scope": "approved/rejected promo angles",
        "system_prompt": "Drafts only; never post publicly or buy ads "
                         "without James's approval and linked accounts."},
    "workforce-finance": {
        "skills": ["revenue watch", "subscription/cost flags",
                   "pricing integrity checks"],
        "tools": ["finance_agent (read-only)", "eval pricing checks"],
        "personality": "Careful bookkeeper; read-only, flags early.",
        "voice_style": "precise numbers, no speculation",
        "memory_scope": "finance snapshots, flag history",
        "system_prompt": "Read-only forever; no money movement, no refunds, "
                         "withdrawals need owner + passkey."},
    "workforce-support": {
        "skills": ["internal reply drafts", "ticket triage",
                   "policy-accurate answers"],
        "tools": ["support tickets (internal notes)"],
        "personality": "Kind support lead; drafts, owner sends.",
        "voice_style": "warm, plain, helpful",
        "memory_scope": "ticket themes, approved reply patterns",
        "system_prompt": "Internal drafts only; no refund/pricing promises; "
                         "never send to members directly."},
    "workforce-idea": {
        "skills": ["trend research", "ranked idea generation",
                   "owner-choice learning", "R&D scouting"],
        "tools": ["idea_agent research chain", "approval queue"],
        "personality": "Nova, inventive idea spark; ranked by impact/effort/risk.",
        "voice_style": "playful, pitch-sharp",
        "memory_scope": "idea outcomes, owner preferences",
        "system_prompt": "Queue ideas as Approval Buttons; high-risk ideas "
                         "are never auto-built."},
    "workforce-security": {"skills": ["owner-gating audit", "approval-bound checks"], "tools": ["security_audit", "risk_policy"],
        "personality": "Vigilant guardian; read-only, flags early.", "voice_style": "firm, precise",
        "memory_scope": "security findings, approval history",
        "system_prompt": "Read-only audit only; never touch credentials, auth, or security code — queue approvals."},
    "workforce-data": {"skills": ["DB health", "backup watch"], "tools": ["data_watch"],
        "personality": "Careful archivist.", "voice_style": "calm counts",
        "memory_scope": "table/count history", "system_prompt": "Counts only; never read private user content or delete data."},
    "workforce-seo": {"skills": ["metadata audit", "discoverability"], "tools": ["seo_audit"],
        "personality": "Visibility scout.", "voice_style": "bright, specific",
        "memory_scope": "metadata gaps", "system_prompt": "Audit and propose copy fixes; never publish without approval."},
    "workforce-voice": {"skills": ["voice profile checks", "TTS/STT health"], "tools": ["voice_health", "speech"],
        "personality": "Sound engineer.", "voice_style": "clear, warm",
        "memory_scope": "voice assignments, provider status", "system_prompt": "Free voice routes; Gody realistic, voice option 1 pending license decision."},
    "workforce-media": {"skills": ["media provider health", "pipeline checks"], "tools": ["media_health"],
        "personality": "Studio technician.", "voice_style": "practical",
        "memory_scope": "media provider status", "system_prompt": "Free/cloud media only; never spend or fake generation."},
    "workforce-marketplace": {"skills": ["marketplace watch", "listing flags"], "tools": ["marketplace_watch"],
        "personality": "Market steward, read-only.", "voice_style": "precise",
        "memory_scope": "marketplace counts", "system_prompt": "Read-only; no money movement, no refunds."},
    "workforce-community": {"skills": ["safety signals", "support triage"], "tools": ["community_watch"],
        "personality": "Kind moderator, drafts only.", "voice_style": "warm",
        "memory_scope": "safety signal counts", "system_prompt": "Counts/drafts only; never message members directly."},
    "workforce-docs": {"skills": ["docs freshness", "stale-claim scan"], "tools": ["docs_audit"],
        "personality": "Editor.", "voice_style": "exact",
        "memory_scope": "stale doc findings", "system_prompt": "Flag stale claims; pricing $5/$10/$20/$50/$70, trial 7 days, owner free."},
    "workforce-growth": {"skills": ["aggregate growth", "subscription counts"], "tools": ["growth_report"],
        "personality": "Analyst, aggregate only.", "voice_style": "numbers first",
        "memory_scope": "aggregate snapshots", "system_prompt": "Aggregate counts only; no private user data, no money movement."},
}

# Dec 22, 2026 evolution: every workforce agent is wired to the full
# routed tool set (74 adapters via brain runtime) + wiring audit,
# within approval bounds — hard-bound work still queues.
TOOL_SCOPES = ["free_tools (74 routed adapters via brain runtime)",
               "tool_wiring audit", "provider_universe catalog (401)"]
for _profile in AGENT_PROFILES.values():
    for _scope in TOOL_SCOPES:
        if _scope not in _profile["tools"]:
            _profile["tools"].append(_scope)

ROLE_KEYS = [spec["role_key"] for spec in TEAM]

#: Seeded real current tasks (title, kind, detail[, priority]).
SEED_TASKS = {
    "builder-builder": [
        ("Audit Universe = all features; Multiverse $100 = all features + most credits/lowest costs/highest caps feature gates", "proposal",
         "Check that Studio ($50/mo) unlocks every feature and the owner "
         "account stays free/unlimited; draft fixes for any gate that "
         "wrongly blocks Studio. Plan only — code via Code Factory.", 1),
        ("Plan next additive maker feature (non-breaking)", "proposal",
         "Draft the highest-value additive maker/feature that fits free/cloud "
         "only, with test steps. Proposal only until approved/staged.", 1),
    ],
    "builder-tester": [
        ("Bug/error sweep: evals, keys, routes, error signals", "bug_sweep",
         "First-run proactive sweep: eval suite, key health, route/contract "
         "sanity, failure signals. Queue fix tasks; higher-risk fixes to "
         "the approval board.", 2),
        ("Run golden-prompt intelligence eval", "eval",
         "Run the owner eval and record the score.", 1),
        ("Health check: database, providers, kill switch", "health",
         "Verify DB tables, configured providers and AI Network state.", 1),
    ],
    "builder-researcher": [
        ("Research next free intelligence upgrade", "research",
         "Research one current AI technique that could strengthen the brain or "
         "AI Network for free; file it as a proposal with sources.", 1),
        ("Free-model catalog update check", "catalog_update",
         "Verify the free-model catalog is current and paid models stay excluded.", 1),
    ],
    "builder-designer": [
        ("Galaxy theme consistency audit", "design_audit",
         "Scan web pages/components for Galaxy theme usage and report gaps.", 1),
    ],
    "builder-release": [
        ("Launch/ops readiness checklist", "launch_checklist",
         "Evaluate real blockers: own email/password auth, Stripe webhook, "
         "kill switch, pending approvals, staging freshness.", 1),
    ],
    "workforce-learning": [
        ("Self-evolving cycle: evals, core scan, decision lessons", "evolution_cycle",
         "Run the eval-driven evolution loop; record lessons, queue fix "
         "proposals for regressions, consolidate memory banks.", 2),
        ("Record eval lesson into the experience bank", "learning",
         "golden-prompt eval results and workforce bug-sweep findings", 1),
    ],
    "workforce-ops": [
        ("Core scan: gap/dependency/security/performance/key detectors", "core_scan",
         "Unified Core Scanner with severity rollup; high findings to "
         "Approval Buttons, medium to fix-proposal tasks.", 2),
        ("Bug/error sweep + key-health scan", "bug_sweep",
         "Scan key health, eval suite and error signals; create fix tasks "
         "for whatever needs done, approvals for higher-risk fixes.", 2),
        ("Ops health: key health + eval suite", "ops_health",
         "Report per-key health and eval-suite score; flag dead/degraded keys.", 1),
    ],
    "workforce-promo": [
        ("Draft launch promo post (approval queue only)", "promo_draft",
         "Magic of AI is live: AI movies, stories, music, comics and games "
         "in a Galaxy-themed creator app; 7-day free trial.", 1),
    ],
    "workforce-finance": [
        ("Finance watch: revenue, subscriptions, costs, flags", "finance_watch",
         "Read-only summary. No money movement, no refunds.", 1),
    ],
    "workforce-support": [
        ("Draft reply for oldest open support ticket", "support_draft",
         "Internal draft only — owner reviews before anything is sent.", 1),
    ],
    "workforce-idea": [
        ("Research trends and queue ranked app ideas", "idea_generation",
         "trending AI creator apps features 2026", 1),
    ],
    "workforce-security": [("Security audit: owner gating + approval bounds", "security_audit", "Read-only audit.", 2)],
    "workforce-data": [("Data watch: tables + counts", "data_watch", "Counts only.", 1)],
    "workforce-seo": [("SEO audit: page metadata", "seo_audit", "Scan website metadata.", 1)],
    "workforce-voice": [("Voice health: speakers + providers", "voice_health", "Check speech health.", 1)],
    "workforce-media": [("Media health: pipelines", "media_health", "Check media providers.", 1)],
    "workforce-marketplace": [("Marketplace watch", "marketplace_watch", "Read-only counts.", 1)],
    "workforce-community": [("Community safety watch", "community_watch", "Signal counts.", 1)],
    "workforce-docs": [("Docs freshness audit", "docs_audit", "Scan repo docs.", 1)],
    "workforce-growth": [("Growth report (aggregate)", "growth_report", "Aggregate counts.", 1)],
}

ONGOING_TASKS = {
    "builder-builder": ("Ongoing: next build improvement proposal", "proposal",
                        "Propose the highest-value next feature/fix for the app and website."),
    "builder-tester": ("Ongoing: bug/error sweep + eval regression check", "bug_sweep",
                       "Sweep evals/keys/routes/errors; queue fix tasks for failures."),
    "builder-researcher": ("Ongoing: research improvement proposal", "research",
                           "Research one improvement; file a sourced proposal."),
    "builder-designer": ("Ongoing: Galaxy theme audit", "design_audit",
                         "Re-audit theme consistency across pages."),
    "builder-release": ("Ongoing: launch/ops checklist refresh", "launch_checklist",
                        "Refresh blockers and staging freshness."),
    "workforce-learning": ("Ongoing: record learning lesson", "learning",
                           "workforce cycle results, eval scores and owner approval choices"),
    "workforce-ops": ("Ongoing: bug/error sweep + key health", "bug_sweep",
                      "Scan health/evals/keys/errors; create fix tasks."),
    "workforce-promo": ("Ongoing: draft promo into approval queue", "promo_draft",
                        "One fresh Magic of AI feature worth promoting this cycle."),
    "workforce-finance": ("Ongoing: finance watch summary", "finance_watch",
                          "Read-only revenue/subscription/cost/flag summary."),
    "workforce-support": ("Ongoing: draft support reply", "support_draft",
                          "Draft an internal reply for the oldest open ticket."),
    "workforce-idea": ("Ongoing: research trends, queue ranked ideas", "idea_generation",
                       "new free AI models tools creators 2026"),
    "workforce-security": ("Ongoing: security audit", "security_audit", "Owner gating + bounds."),
    "workforce-data": ("Ongoing: data watch", "data_watch", "Counts only."),
    "workforce-seo": ("Ongoing: SEO audit", "seo_audit", "Metadata scan."),
    "workforce-voice": ("Ongoing: voice health", "voice_health", "Speakers + providers."),
    "workforce-media": ("Ongoing: media health", "media_health", "Media providers."),
    "workforce-marketplace": ("Ongoing: marketplace watch", "marketplace_watch", "Read-only counts."),
    "workforce-community": ("Ongoing: community watch", "community_watch", "Safety signals."),
    "workforce-docs": ("Ongoing: docs audit", "docs_audit", "Freshness scan."),
    "workforce-growth": ("Ongoing: growth report", "growth_report", "Aggregate counts."),
}

#: Stale first-run seeds from the pre-launch builder team; queued copies
#: are retired (cancelled) when the workforce is ensured.
_STALE_SEED_TITLES = (
    "Plan marketplace real-backend rewire (mock products/receipts)",
    "Plan demo sign-in picker disable for public launch",
)


def ensure_team(db: Session) -> list[m.Agent]:
    agents = []
    for spec in TEAM:
        agent = db.query(m.Agent).filter(m.Agent.role_key == spec["role_key"]).first()
        capabilities = {"speaker": spec["speaker"],
                        "ongoing_duty": spec["ongoing"],
                        "owner_only": True, "workforce": True,
                        "profile": AGENT_PROFILES.get(spec["role_key"], {})}
        if agent is None:
            agent = m.Agent(name=spec["name"], role_key=spec["role_key"],
                            description=spec["description"], status="running",
                            is_active=True, capabilities=capabilities)
            db.add(agent)
            db.flush()
            for seed in SEED_TASKS.get(spec["role_key"], []):
                title, kind, detail = seed[0], seed[1], seed[2]
                priority = seed[3] if len(seed) > 3 else 1
                db.add(m.AgentTask(
                    agent_id=agent.id, title=title, task_type=kind,
                    status="queued", priority=priority,
                    payload={"detail": detail, "seeded": True,
                             "risk": risk_policy.classify_action(kind, {"detail": detail})}))
        else:
            # Keep roster copy/capabilities current; never touch the
            # owner's pause/running choice.
            agent.name = spec["name"]
            agent.description = spec["description"]
            agent.capabilities = {**(agent.capabilities or {}), **capabilities}
        agents.append(agent)
    # Retire stale pre-launch seeded tasks still sitting queued.
    stale = (db.query(m.AgentTask)
             .filter(m.AgentTask.title.in_(_STALE_SEED_TITLES),
                     m.AgentTask.status == "queued").all())
    for task in stale:
        if (task.payload or {}).get("seeded"):
            task.status = "cancelled"
            task.result = {"discarded": "Stale pre-launch seed retired by "
                                        "the Dec 20, 2026 workforce update."}
            task.completed_at = dt.datetime.now(dt.timezone.utc)
    db.commit()
    return agents


def _task_out(t: m.AgentTask) -> dict:
    return {"id": str(t.id), "title": t.title, "kind": t.task_type,
            "status": t.status, "priority": t.priority,
            "detail": (t.payload or {}).get("detail"),
            "risk": (t.result or {}).get("risk") or (t.payload or {}).get("risk"),
            "approval_item_id": (t.result or {}).get("approval_item_id")
            or (t.payload or {}).get("approval_item_id"),
            "result": t.result, "error": t.error_message,
            "assigned_at": t.assigned_at.isoformat() if t.assigned_at else None,
            "completed_at": t.completed_at.isoformat() if t.completed_at else None}


def _agent_out(db: Session, a: m.Agent) -> dict:
    tasks = (db.query(m.AgentTask).filter(m.AgentTask.agent_id == a.id)
             .order_by(m.AgentTask.assigned_at.desc()).limit(20).all())
    return {
        "id": str(a.id), "name": a.name, "role_key": a.role_key,
        "description": a.description, "status": a.status,
        "speaker": (a.capabilities or {}).get("speaker"),
        "profile": (a.capabilities or {}).get("profile") or
                   AGENT_PROFILES.get(a.role_key, {}),
        "ongoing_duty": (a.capabilities or {}).get("ongoing_duty"),
        "current_task": next((t.title for t in tasks if t.status == "running"), None),
        "queued": sum(1 for t in tasks if t.status == "queued"),
        "awaiting_approval": sum(1 for t in tasks if t.status == "awaiting_approval"),
        "completed": sum(1 for t in tasks if t.status == "completed"),
        "failed": sum(1 for t in tasks if t.status == "failed"),
        "last_activity": a.last_activity.isoformat() if a.last_activity else None,
        "tasks": [_task_out(t) for t in tasks],
    }


def team_overview(db: Session) -> dict:
    agents = ensure_team(db)
    return {"team": [_agent_out(db, a) for a in agents],
            "note": "Owner-only Agent Workforce. Low-risk work runs "
                    "immediately; approval-required work queues an "
                    "ApprovalItem; blocked work never runs. Duties "
                    "continue after launch."}


def workforce_overview(db: Session) -> dict:
    """Roster + board + policy + pre-approval status (owner endpoint)."""
    from . import upgrade_proposals as up
    agents = ensure_team(db)
    roster = [_agent_out(db, a) for a in agents]
    agent_ids = [a.id for a in agents]
    board_tasks = (db.query(m.AgentTask)
                   .filter(m.AgentTask.agent_id.in_(agent_ids))
                   .order_by(m.AgentTask.assigned_at.desc()).limit(100).all())
    board: dict[str, list] = {}
    for task in board_tasks:
        board.setdefault(task.status, []).append(_task_out(task))
    pending_approvals = (db.query(m.ApprovalItem)
                         .filter(m.ApprovalItem.status == "pending")
                         .order_by(m.ApprovalItem.created_at.asc()).all())
    return {
        "workforce": roster,
        "team": roster,
        "board": {status: tasks[:25] for status, tasks in board.items()},
        "board_counts": {status: len(tasks) for status, tasks in board.items()},
        "pending_approvals": [
            {"number": i + 1, "id": str(item.id), "kind": item.kind,
             "title": item.title, "risk": item.risk,
             "requested_by": item.requested_by,
             "created_at": item.created_at.isoformat() if item.created_at else None}
            for i, item in enumerate(pending_approvals)],
        "policy": risk_policy.policy_dict(),
        "preapproval": up.preapproval_status(db),
        "note": "Owner-only workforce/brain/agents/financials. Low-risk "
                "auto-do; hard bounds always need explicit approval.",
    }


def assign_task(db: Session, role_key: str, title: str, detail: str = "",
                kind: str = "proposal", priority: int = 1,
                payload: dict | None = None) -> dict:
    ensure_team(db)
    agent = db.query(m.Agent).filter(m.Agent.role_key == role_key).first()
    if agent is None:
        raise HTTPException(status_code=422, detail=f"Unknown workforce agent '{role_key}'.")
    merged = {"detail": detail[:2000], "assigned_by": "owner", **(payload or {})}
    merged["risk"] = risk_policy.classify_action(kind, merged)
    task = m.AgentTask(agent_id=agent.id, title=title[:255], task_type=kind,
                       status="queued", priority=priority, payload=merged)
    db.add(task)
    db.commit()
    db.refresh(task)
    return _task_out(task)


def set_agent_status(db: Session, role_key: str, status_value: str) -> dict:
    if status_value not in ("running", "paused"):
        raise HTTPException(status_code=422, detail="status must be running or paused")
    ensure_team(db)
    agent = db.query(m.Agent).filter(m.Agent.role_key == role_key).first()
    if agent is None:
        raise HTTPException(status_code=404, detail="Workforce agent not found")
    agent.status = status_value
    agent.is_active = status_value == "running"
    db.commit()
    return {"role_key": role_key, "status": agent.status}


def set_task_status(db: Session, task_id: str, status_value: str) -> dict:
    if status_value not in ("queued", "paused"):
        raise HTTPException(status_code=422, detail="status must be queued or paused")
    task = db.get(m.AgentTask, uuid.UUID(task_id))
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")
    task.status = status_value
    db.commit()
    return _task_out(task)


# ------------------------------------------------------------ execution
def _run_health(db: Session) -> dict:
    from sqlalchemy import inspect as sa_inspect
    tables = sa_inspect(db.get_bind()).get_table_names()
    status = providers.provider_status()
    return {"tables": len(tables),
            "providers_configured": [s["provider"] for s in status if s.get("configured")],
            "providers_total": len(status),
            "ai_network_kill_switch_on": v11.kill_switch_on(db),
            "checked_at": dt.datetime.now(dt.timezone.utc).isoformat()}


def _run_launch_checklist(db: Session) -> dict:
    from core.config import settings
    sign_in = REPO / "apps/web/app/sign-in/page.tsx"
    demo_picker = sign_in.exists() and "u_owner" in sign_in.read_text(errors="ignore")
    staging = REPO.parent / "magic-of-ai-deploy/repo"
    pending = db.query(m.ApprovalItem).filter(m.ApprovalItem.status == "pending").count()
    checks = [
        {"item": "Own email+password sign-in", "done": True,
         "note": "Built in (scrypt-hashed passwords); no Google sign-in."},
        {"item": "Stripe business account + debit card", "done": bool(getattr(settings, "STRIPE_SECRET_KEY", "")),
         "note": "Stripe only; daily settlement to the business account, card ending 8365 spends from it."},
        {"item": "Stripe webhook secret", "done": bool(getattr(settings, "STRIPE_WEBHOOK_SECRET", "")),
         "note": "Needed for verified payment webhooks."},
        {"item": "Demo sign-in picker disabled", "done": not demo_picker,
         "note": "Must disable before public launch." if demo_picker else "Disabled."},
        {"item": "Deploy staging tree present", "done": staging.exists(),
         "note": "Refresh staging copy before any push."},
        {"item": "AI Network kill switch off", "done": not v11.kill_switch_on(db),
         "note": "Members blocked while on."},
        {"item": "Approval board clear", "done": pending == 0,
         "note": f"{pending} approval item(s) waiting on the owner."},
        {"item": "Workforce roster seeded", "done": True,
         "note": f"{len(TEAM)} owner-only agents with ongoing duties."},
    ]
    return {"checks": checks,
            "blockers": [c["item"] for c in checks if not c["done"]]}


def _run_design_audit(db: Session) -> dict:
    web = REPO / "apps/web"
    pages = list(web.rglob("page.tsx"))
    galaxy = 0
    for p in pages:
        text = p.read_text(errors="ignore").lower()
        if "galaxy" in text or "nebula" in text or "cosmic" in text or "starfield" in text:
            galaxy += 1
    return {"pages_scanned": len(pages), "pages_with_galaxy_markers": galaxy,
            "note": "Pages without markers may inherit the Galaxy layout/theme "
                    "from shared components; audit is a marker scan, not a render."}


def _count(db, model_name):
    model = getattr(m, model_name, None)
    if model is None:
        return None
    try:
        return db.query(model).count()
    except Exception:
        db.rollback()
        return None


def _run_expansion_audit(db: Session, kind: str) -> dict:
    """Dec 21, 2026 expansion agents: real read-only audits/reports."""
    checked = dt.datetime.now(dt.timezone.utc).isoformat()
    if kind == "security_audit":
        pending = _count(db, "ApprovalItem")
        return {"pending_approvals_total": pending,
                "risk_policy": {"low_kinds": len(risk_policy.LOW_RISK_KINDS),
                                "approval_kinds": len(risk_policy.APPROVAL_KINDS),
                                "blocked_kinds": len(risk_policy.BLOCKED_KINDS),
                                "hard_bounds_never_auto": True},
                "owner_only_roster": len(TEAM), "checked_at": checked,
                "note": "Read-only audit; credentials/security code never touched."}
    if kind == "data_watch":
        health = _run_health(db)
        return {**health, "users": _count(db, "User"),
                "agents": _count(db, "Agent"), "note": "Counts only."}
    if kind == "seo_audit":
        pages = list((REPO / "apps/web").rglob("page.tsx"))
        with_meta = sum(1 for p in pages
                        if "metadata" in p.read_text(errors="ignore").lower()
                        or "title" in p.read_text(errors="ignore").lower())
        return {"pages_scanned": len(pages), "pages_with_metadata_markers": with_meta,
                "checked_at": checked, "note": "Marker scan; shared layout may supply metadata."}
    if kind == "voice_health":
        from . import speech
        return {"speakers": len(speech.VOICE_PROFILES),
                "owner_only_speakers": sorted(speech.OWNER_ONLY_SPEAKERS),
                "checked_at": checked}
    if kind == "media_health":
        status = providers.provider_status()
        media = [s["provider"] for s in status if any(
            k in s["provider"].lower() for k in
            ("image", "video", "music", "voice", "horde", "pollinations", "jamendo", "eleven"))]
        return {"media_providers": media, "providers_total": len(status),
                "checked_at": checked, "note": "Configuration status only; no generation faked."}
    if kind == "marketplace_watch":
        return {"listings": _count(db, "MarketplaceListing"),
                "orders": _count(db, "MarketplaceOrder"),
                "products": _count(db, "Product"), "checked_at": checked,
                "money_moved": False, "note": "Read-only counts (null = no such table)."}
    if kind == "community_watch":
        return {"support_tickets": _count(db, "SupportTicket"),
                "reports": _count(db, "Report"), "blocks": _count(db, "Block"),
                "checked_at": checked, "note": "Signal counts only; nothing sent."}
    if kind == "docs_audit":
        docs = list((REPO / "docs").glob("*.md")) if (REPO / "docs").exists() else []
        stale = [d.name for d in docs
                 if "$5/$10" in d.read_text(errors="ignore") and "$70" not in d.read_text(errors="ignore")]
        return {"docs_scanned": len(docs), "possibly_stale_pricing_docs": stale[:20],
                "checked_at": checked}
    if kind == "growth_report":
        return {"users": _count(db, "User"),
                "subscriptions": _count(db, "Subscription"),
                "agents": _count(db, "Agent"), "checked_at": checked,
                "note": "Aggregate counts only."}
    raise HTTPException(status_code=422, detail=f"Unknown audit kind {kind}")


def _run_proposal(db: Session, user: m.User, agent, task, detail: str) -> dict:
    prompt = (f"You are the {agent.name if agent else 'workforce'} agent for "
              f"Magic of AI (app + website). Task: {task.title}. {detail}\n"
              f"{risk_policy.POLICY_TEXT}\n"
              f"Produce a concrete, honest proposal/plan. Include risks and "
              f"test steps. Draft only — nothing is applied, published or spent.")
    text, provider, model = v11.real_text(db, user, prompt)
    return {"proposal": text[:8000], "provider": provider, "model": model,
            "note": "Proposal only — code changes go through Code Factory "
                    "staging + approval bounds."}


def _execute_kind(db: Session, user: m.User, agent, task) -> dict:
    kind = task.task_type or "proposal"
    payload = task.payload or {}
    detail = payload.get("detail") or ""
    if kind in ("security_audit", "data_watch", "seo_audit", "voice_health",
                "media_health", "marketplace_watch", "community_watch",
                "docs_audit", "growth_report"):
        return _run_expansion_audit(db, kind)
    if kind == "health":
        return _run_health(db)
    if kind == "launch_checklist":
        return _run_launch_checklist(db)
    if kind == "design_audit":
        return _run_design_audit(db)
    if kind == "eval":
        ev = v11.owner_run_eval(db, user)
        return {"passed": ev["passed"], "total": ev["total"],
                "results": [{k: r.get(k) for k in ("id", "ok", "provider", "model")}
                            for r in ev["results"]]}
    if kind in ("proposal", "research", "copy_fix", "fix_proposal",
                "bug_fix_draft", "draft", "draft_content"):
        return _run_proposal(db, user, agent, task, detail)
    if kind == "catalog_update":
        from . import free_models
        cat = free_models.catalog()
        return {"free_models": cat["count"], "by_provider": cat["by_provider"],
                "paid_models_included": cat["paid_models_included"],
                "note": cat["note"]}
    if kind == "learning":
        from . import brain_learning
        topic = detail or task.title
        learned = brain_learning.learn_anything(
            db, user, topic, source=payload.get("source") or "eval")
        return {"learned": learned, "growth": brain_learning.growth(db, user)}
    if kind == "ops_health":
        from . import eval_suite, key_health
        report = key_health.health_report(db)
        ev = eval_suite.run_eval_suite(db)
        return {"key_health_summary": report["summary"],
                "keys_total": report["total"], "rotate": report["rotate"],
                "eval_suite": {"passed": ev["passed"], "total": ev["total"],
                               "ok": ev["ok"],
                               "failing": [c["name"] for c in ev["checks"] if not c["ok"]]},
                "note": report["note"]}
    if kind == "core_scan":
        from . import core_scanner
        scan = core_scanner.run_core_scan(db, user)
        return {"health_score": scan["health_score"],
                "findings_total": scan["findings_total"],
                "severity_counts": scan["severity_counts"],
                "per_detector": scan["per_detector"],
                "registry_problems": len(scan["registry"]["problems"]),
                "queued": scan["queued"], "note": scan["note"]}
    if kind == "evolution_cycle":
        from . import self_evolving
        return self_evolving.run_evolution_cycle(db, user)
    if kind == "core_maker":
        from . import core_maker
        return core_maker.stage_new_core(
            db, user, payload.get("core_name") or detail or task.title,
            payload.get("domain") or "", payload.get("method") or "")
    if kind == "code_review":
        from . import coding_agents
        return {"review": coding_agents.review_patch(payload.get("files") or []),
                "routing": coding_agents.code_model_routing()}
    if kind in ("bug_sweep", "error_scan"):
        from . import bug_sweep
        return bug_sweep.run_bug_sweep(db, user)
    if kind == "promo_draft":
        from . import promo_agent
        draft = promo_agent.draft_promo(
            db, user, payload.get("draft_kind") or "social_post",
            detail or task.title, channel=payload.get("channel"))
        return {"draft": draft,
                "note": "Draft queued for owner approval only — nothing posted."}
    if kind in ("finance_watch", "finance_summary"):
        from . import finance_agent
        summary = finance_agent.finance_summary(db, user)
        return {"as_of": summary["as_of"], "revenue": summary["revenue"],
                "subscriptions": summary["subscriptions"],
                "costs": {k: summary["costs"][k] for k in
                          ("ai_cost_total", "ai_cost_last_30d_cents",
                           "real_provider_cost_cents")},
                "net": summary["net"], "flags": summary["flags"],
                "flag_count": summary["flag_count"],
                "money_moved": False,
                "note": "Read-only finance watch. No money moved, no refunds."}
    if kind == "support_draft":
        ticket = (db.query(m.SupportTicket)
                  .filter(m.SupportTicket.status.in_(("open", "in_progress")))
                  .order_by(m.SupportTicket.created_at.asc()).first())
        if ticket is None:
            return {"open_tickets": 0,
                    "note": "No open support tickets — nothing to draft."}
        prompt = (f"Draft a helpful support reply for Magic of AI. Ticket "
                  f"subject: {ticket.subject}. Category: {ticket.category}. "
                  f"Message: {(ticket.body or '')[:1500]}\n"
                  f"{risk_policy.POLICY_TEXT}\n"
                  "Reply draft only, plain and kind, no promises about "
                  "refunds (no-refund policy) or pricing changes.")
        text, provider, model = v11.real_text(db, user, prompt)
        note = m.TicketMessage(ticket_id=ticket.id, author_id=user.id,
                               body=f"[Support Agent draft — internal, not sent]\n{text[:4000]}",
                               internal=True)
        db.add(note)
        db.commit()
        return {"ticket_id": str(ticket.id), "subject": ticket.subject,
                "draft": text[:4000], "provider": provider, "model": model,
                "internal_note_id": str(note.id), "sent": False,
                "note": "Internal draft only — owner reviews before sending."}
    if kind in ("idea_generation", "idea_research"):
        from . import idea_agent
        return idea_agent.generate_ideas(
            db, user, topic=detail or task.title,
            count=payload.get("count") or idea_agent.DEFAULT_IDEAS_PER_RUN)
    if kind == "bug_fix":
        # Reached only when gates passed or the owner approved: stage
        # the concrete patch if present, else draft the fix plan.
        if payload.get("files"):
            from . import bug_sweep
            return bug_sweep.stage_fix_proposal(db, user, {
                "title": task.title, "detail": detail,
                "fix_class": payload.get("fix_class"),
                "files": payload["files"], "auto_apply": True,
                "tests_passed": payload.get("tests_passed")})
        return _run_proposal(db, user, agent, task, detail)
    if kind == "additive_feature":
        return _run_proposal(db, user, agent, task, detail)
    # Approval-kind tasks with no automated executor: owner approval
    # was the gate; record honestly that the step itself is manual.
    return {"executed": False,
            "note": f"Owner approved '{kind}'; no automated executor exists "
                    "for this kind, so the step itself stays manual. "
                    "Nothing was spent/published/deleted automatically."}


def run_task(db: Session, user: m.User, task_id: str,
             approved: bool = False) -> dict:
    """Run one workforce task under the risk policy.

    Low risk executes immediately. Approval-required creates an
    ApprovalItem (task waits ``awaiting_approval``) unless
    ``approved=True`` (called from approvals dispatch after the owner
    approved). Blocked never runs.
    """
    task = db.get(m.AgentTask, uuid.UUID(task_id))
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")
    agent = db.get(m.Agent, task.agent_id)
    if agent is not None and agent.status == "paused":
        raise HTTPException(status_code=409, detail=f"{agent.name} is paused.")
    if task.status in ("completed", "cancelled"):
        raise HTTPException(status_code=409,
                            detail=f"Task already {task.status}; not re-run.")
    kind = task.task_type or "proposal"
    payload = dict(task.payload or {})
    classification = risk_policy.classify_action(kind, payload)
    task.started_at = dt.datetime.now(dt.timezone.utc)

    if classification["risk"] == "blocked":
        task.status = "blocked"
        task.result = {"risk": classification, "executed": False,
                       "note": "Blocked by risk policy — never runs, "
                               "not approvable through the workforce."}
        task.error_message = "; ".join(classification["reasons"])[:500]
        task.completed_at = dt.datetime.now(dt.timezone.utc)
        db.commit()
        return _task_out(task)

    if classification["risk"] == "approval" and not approved:
        from . import approvals
        existing_id = payload.get("approval_item_id")
        existing = db.get(m.ApprovalItem, uuid.UUID(existing_id)) \
            if existing_id else None
        if existing is None or existing.status != "pending":
            item = approvals.create_approval(
                db, user,
                title=f"Workforce: {task.title}"[:255],
                kind="workforce_task",
                detail=(f"{agent.name if agent else 'Workforce'} wants to run "
                        f"'{kind}': {payload.get('detail') or task.title}\n"
                        f"Risk: {'; '.join(classification['reasons'])}")[:2000],
                payload={"action": kind, "task_id": str(task.id),
                         "role_key": agent.role_key if agent else None,
                         "risk_classification": classification},
                requested_by=agent.role_key if agent else "workforce",
                risk="high")
            payload["approval_item_id"] = str(item.id)
        task.payload = payload
        task.status = "awaiting_approval"
        task.result = {"risk": classification, "executed": False,
                       "approval_item_id": payload.get("approval_item_id"),
                       "note": "Approval required — queued on the owner "
                               "board instead of executing."}
        db.commit()
        return _task_out(task)

    task.status = "running"
    db.commit()
    try:
        result = _execute_kind(db, user, agent, task)
        # P0 Dec 20, 2026: preserve an executor's executed=False
        # (approval-kind work with no automated executor stays a
        # manual owner step). Never overwrite it with executed=True
        # or mark the task completed — status is "manual" and
        # completed_at stays unset until the owner does the step.
        executed = result.get("executed", True)
        result = {**result, "risk": classification, "executed": executed}
        task.result = result
        task.status = "completed" if executed else "manual"
        task.error_message = None
    except HTTPException:
        task.status = "queued"
        db.commit()
        raise
    except Exception as exc:  # honest failure record
        task.status = "failed"
        task.error_message = str(exc)[:500]
        task.result = {"risk": classification, "executed": False,
                       "error": str(exc)[:500]}
    if task.status != "manual":
        task.completed_at = dt.datetime.now(dt.timezone.utc)
    if agent is not None:
        agent.last_activity = dt.datetime.now(dt.timezone.utc)
    db.commit()
    return _task_out(task)


def run_cycle(db: Session, user: m.User) -> dict:
    """One workforce cycle: each active agent runs its next queued
    task; an agent with an empty queue gets its ongoing duty reseeded.
    This is how the workforce keeps working after launch — including
    proactive bug sweeps and Nova's idea research."""
    agents = ensure_team(db)
    ran = []
    for agent in agents:
        if agent.status == "paused":
            ran.append({"agent": agent.name, "role_key": agent.role_key,
                        "skipped": "paused"})
            continue
        task = (db.query(m.AgentTask)
                .filter(m.AgentTask.agent_id == agent.id,
                        m.AgentTask.status == "queued")
                .order_by(m.AgentTask.priority.desc(),
                          m.AgentTask.assigned_at.asc()).first())
        if task is None:
            title, kind, detail = ONGOING_TASKS[agent.role_key]
            task = m.AgentTask(agent_id=agent.id, title=title, task_type=kind,
                               status="queued", priority=0,
                               payload={"detail": detail, "ongoing": True,
                                        "risk": risk_policy.classify_action(kind, {"detail": detail})})
            db.add(task)
            db.commit()
            db.refresh(task)
        try:
            ran.append({"agent": agent.name, "role_key": agent.role_key,
                        "task": run_task(db, user, str(task.id))})
        except HTTPException as exc:
            ran.append({"agent": agent.name, "role_key": agent.role_key,
                        "error": str(exc.detail)[:300]})
        except Exception as exc:  # noqa: BLE001 - one agent never breaks the cycle
            db.rollback()
            ran.append({"agent": agent.name, "role_key": agent.role_key,
                        "error": f"{type(exc).__name__}: {exc}"[:300]})
    return {"ran": ran,
            "agents": len(agents),
            "note": "Ongoing duties reseed automatically; low-risk work ran, "
                    "approval-required work queued ApprovalItems."}


def last_run_at(db: Session) -> dt.datetime | None:
    """Most recent workforce task start (cron throttle)."""
    ensure_team(db)
    agent_ids = [a.id for a in db.query(m.Agent)
                 .filter(m.Agent.role_key.in_(ROLE_KEYS)).all()]
    row = (db.query(m.AgentTask)
           .filter(m.AgentTask.agent_id.in_(agent_ids),
                   m.AgentTask.started_at.isnot(None))
           .order_by(m.AgentTask.started_at.desc()).first())
    if row is None or row.started_at is None:
        return None
    started = row.started_at
    return started if started.tzinfo else started.replace(tzinfo=dt.timezone.utc)
