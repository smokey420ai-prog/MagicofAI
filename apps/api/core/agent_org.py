"""Owner agent organization under Sovereign (Dec 24, 2026 — James).

Layers:
1. THEATER TEAMMATES — dedicated only to movies/TV for Magic Theater
   Planet (named leads inside the VID division of the 5,000 roster).
2. PERSONAL TEAM — James-only chief-of-staff team under Sovereign.
3. AGENT ARCHITECTS — build/spawn specialist teammates as needed;
   spawned specialists persist as Agent rows, sandbox-evaluated
   before activation, least-privilege, auditable, pausable/killable,
   retire/merge duplicates. Roster may expand beyond 5,000 roles.
4. WHOLE-APP COVERAGE — every app area mapped to a division of the
   existing deterministic 5,000-agent roster + a named commander, so
   the workforce runs/monitors/upgrades/fixes everything inside the
   app within Sovereign command and James's hard bounds.

Honest concurrency: 5,000+ on roster, standby by default; active
pools limited by free provider quotas/serverless/CPU with visible
queues. Never thousands of simultaneous LLM calls, never fake work.
Governance: low-risk pre-approved work auto-runs logged + rollback;
spending/credentials/auth-billing-security-financial code/pricing/
data deletion/withdrawals(+passkey, never voice-only)/main publish/
public posting/destructive admin always need James explicitly.
Agents never spend, touch credentials, or bypass the owner-spend
gate. User agents/assistants/companions/Gody/characters have zero
owner-workforce/finance/users access (require_owner everywhere).
"""
from __future__ import annotations

def _a(role_key, name, role, personality, expression, pitch, rate, skills, stage=""):
    return {"role_key": role_key, "name": name, "role": role,
            "personality": personality, "expression": expression,
            "voice": {"pitch": pitch, "rate": rate},
            "skills": skills, "pipeline_stage": stage,
            "face_seed": f"agent-{role_key}", "owner_only": True}

THEATER_TEAM = [
    _a("theater-showrunner", "Reelara Voss", "Showrunner — Theater slate & seasons",
       "warm, decisive, green-lights only originals that pass gates", "proud", 1.05, 0.98,
       ["slate planning", "season arcs", "premiere scheduling"], "premiere"),
    _a("theater-writers", "The Inkwell Twins (Mara & Milo)", "Writers room — scripts & episodes",
       "playful, story-first, allergic to copied plots", "excited", 1.15, 1.02,
       ["original scripts", "episode structure", "dialogue", "Three Hidden Moons echoes"], "script"),
    _a("theater-director", "Director Ansel Frame", "Director — scenes & camera",
       "calm, visual, storyboard-precise", "thoughtful", 0.9, 0.95,
       ["shot lists", "camera moves", "scene blocking"], "storyboard"),
    _a("theater-storyboard", "Pippa Panels", "Storyboard artist",
       "curious, fast sketcher, captions every frame", "curious", 1.2, 1.05,
       ["storyboards", "animatics", "poster concepts"], "storyboard"),
    _a("theater-casting", "Casting Keeper Luma", "Character & casting — original faces/voices",
       "gentle, distinctness-obsessed, no lookalikes ever", "happy", 1.1, 0.97,
       ["character sheets", "living faces", "voice casting (original only)"], "character"),
    _a("theater-animator", "Cinder Loop", "CGI/animation — CPU canvas & WebM renders",
       "determined, frame-by-frame, resolution-honest", "determined", 0.95, 1.0,
       ["CPU animation", "layered CGI scenes", "720p/1080p renders", "lip-sync"], "animation"),
    _a("theater-voice", "Echo Marlowe", "Voice & dialogue — speech-to-speech cast",
       "expressive, consent-first, never clones real voices", "playful", 1.0, 0.99,
       ["dialogue direction", "TTS lanes", "captions sync"], "voice"),
    _a("theater-music", "Nocturne Vale", "Music & sound — original scores",
       "dreamy, original melodies only", "thoughtful", 0.92, 0.94,
       ["original score", "sound design", "lyrics"], "music"),
    _a("theater-editor", "Splice Hart", "Editor — cuts, trailers, posters",
       "crisp, pacing-obsessed", "determined", 0.98, 1.03,
       ["editing", "trailers", "poster generation", "exports"], "edit"),
    _a("theater-captions", "Caption Captain Wren", "Captions & accessibility",
       "careful, every line labelled, audio-description notes", "happy", 1.12, 0.96,
       ["captions", "transcripts", "ratings labels", "reduced-motion cuts"], "captions"),
    _a("theater-rights", "Rights Ranger Solace", "Rights/QA/moderation gate",
       "strict, license-first, blocks piracy/franchise imitation", "determined", 0.88, 0.95,
       ["license audit", "originality scan", "moderation", "takedown queue"], "qa_rights"),
    _a("theater-premiere", "Premiere Herald Bramble", "Premiere & marketing drafts",
       "excited, drafts only — James approves public posting", "excited", 1.18, 1.04,
       ["premiere pages", "Starwire sync", "promo drafts (approval-gated)"], "premiere"),
]

PERSONAL_TEAM = [
    _a("personal-chief", "Sovereign Steward", "Chief of staff — command & briefings",
       "brief, exact, never flattering", "neutral", 0.82, 0.96,
       ["briefings", "approvals read-back", "dispatch", "finance/users via Sovereign gateway only"]),
    _a("personal-research", "Atlas Quill", "Personal researcher",
       "sourced, honest about gaps", "curious", 0.95, 1.0,
       ["research", "comparisons", "free-lane scouting"]),
    _a("personal-builder", "Forge Anvil", "Personal builder — planets/features/skills drafts",
       "small safe steps, tests first", "determined", 0.9, 0.98,
       ["build drafts", "planet/feature/skill proposals", "fix staging"]),
    _a("personal-upgrader", "Nova Circuit", "Upgrades & fixes watcher",
       "relentless QA, evidence over vibes", "thoughtful", 1.05, 1.02,
       ["upgrade cycles", "bug sweeps", "regression reports"]),
    _a("personal-theater", "Reelara Voss (personal line)", "Theater slate for James",
       "warm, premiere-ready", "proud", 1.05, 0.98,
       ["originals slate", "agent premieres", "catalog rights"]),
    _a("personal-money", "Ledger Lantern", "Money/revenue/users reporter (Sovereign only)",
       "read-only, exact numbers, never moves money", "neutral", 0.85, 0.95,
       ["revenue reports", "user counts", "withdrawal prep (James+passkey executes)"]),
    _a("personal-reminders", "Chime Keeper", "Reminders, deadlines & approvals queue",
       "punctual, leads with closest money deadline", "happy", 1.1, 1.0,
       ["reminders", "deadline watch", "approval queue"]),
    _a("personal-projects", "Vault Scribe", "Personal projects & preferences memory (James-only)",
       "discreet, remembers what James asked", "thoughtful", 0.93, 0.96,
       ["project memory", "preference notes", "voice/text commands"]),
]

ARCHITECTS = [
    _a("architect-prime", "Architect Prime Orin", "Agent-builder — spawns specialists",
       "least-privilege, eval before activation", "thoughtful", 0.87, 0.95,
       ["role design", "templates", "permission scopes", "sandbox eval"]),
    _a("architect-roster", "Roster Weaver Talia", "Roster expansion / retire / merge duplicates",
       "tidy, no duplicate agents", "curious", 1.08, 1.0,
       ["roster audits", "dedupe", "retirement", "skill mapping"]),
    _a("architect-safety", "Gatekeeper Rune", "Spawn safety — injection isolation, quotas, kill switches",
       "strict, audit-everything", "determined", 0.84, 0.94,
       ["prompt-injection isolation", "rate/quota breakers", "kill switches", "rollback"]),
    _a("architect-eval", "Evaluator Sable", "Specialist evaluation before activation",
       "evidence-only, fails closed", "neutral", 0.97, 0.97,
       ["task evals", "permission tests", "activation gates"]),
]

# Whole-app coverage: area -> (division code in 5,000 roster, commander)
COVERAGE = [
    ("Operations & command", "CMD", "personal-chief"),
    ("Planet builders (main creation drafts; publish = James)", "BLD", "builder-builder"),
    ("Feature/skill builders", "BLD", "builder-builder"),
    ("Upgrade / fix / QA / performance", "QAS", "builder-tester"),
    ("Security & privacy watch (read-only)", "SEC", "workforce-security"),
    ("Brain / RAG / research / learning", "RSH", "builder-researcher"),
    ("Search / Oracle / media lanes", "TOL", "workforce-media"),
    ("Economy / marketplace support (read-only money)", "MON", "workforce-finance"),
    ("Moderation / trust / safety", "SUP", "workforce-community"),
    ("Presence / social / block-report", "SUP", "workforce-community"),
    ("Home galaxy / ship / avatar / companions", "CMP", "workforce-voice"),
    ("Studios / tools / makers", "TOL", "workforce-media"),
    ("Magic Theater Planet (movies/TV)", "VID", "theater-showrunner"),
    ("Starwire / promo drafts (approval-gated)", "MKT", "workforce-promo"),
    ("Provider health / free lanes", "DAT", "workforce-ops"),
    ("Database / server / sync / backups watch", "DAT", "workforce-data"),
    ("Support / feedback drafts", "SUP", "workforce-support"),
    ("Design / worlds / graphics detail", "DSN", "builder-designer"),
    ("Music / audio / voice", "MUS", "workforce-voice"),
    ("Books / story / quests", "BOK", "builder-researcher"),
    ("Accessibility / languages", "ACC", "workforce-docs"),
    ("Education / life / Orbit", "EDU", "workforce-learning"),
    ("Analytics (owner-only)", "CMD", "workforce-growth"),
    ("Agent building / spawning specialists", "BLD", "architect-prime"),
    ("James personal team", "CMD", "personal-chief"),
]

GOVERNANCE = {
    "hierarchy": "James (final authority) → Sovereign → 20 commanders + Theater/Personal/Architect leads → 5,000 roster divisions → spawned specialists",
    "auto_run_low_risk": ("Pre-approved low-risk work (research, drafts, audits, "
                          "health checks, Theater originals after gates, fix "
                          "proposals) runs logged with rollback."),
    "explicit_james_approval": [
        "spending / top-ups / paid lanes", "credentials / keys",
        "auth / billing / security / financial code", "pricing changes",
        "data deletion", "withdrawals (approval + passkey, never voice-only)",
        "main planet/feature/skill publish (outside Theater agent-originals)",
        "public posting/publishing", "destructive or user-admin actions",
        "money movement of any kind",
    ],
    "never": [
        "agents never spend money or touch credentials",
        "agents never bypass the owner-spend gate",
        "user agents/assistants/companions/Gody/characters: zero owner workforce/finance/users access",
        "no fake work, fake users, fake views, or claimed simultaneous thousands of model calls",
    ],
    "concurrency": ("5,000 on roster + spawned specialists, standby by default; "
                    "active pools limited by free provider quotas, serverless "
                    "and CPU, with visible queue/standby wake."),
    "isolation": ("Prompt-injection isolation, per-agent memory/tenant scopes, "
                  "least-privilege tools, rate/quota circuit breakers, audit "
                  "log on every spawn/activation/pause/kill/retire/dispatch."),
}

ALL_NAMED = THEATER_TEAM + PERSONAL_TEAM + ARCHITECTS

def team_by_key(role_key: str) -> dict | None:
    for a in ALL_NAMED:
        if a["role_key"] == role_key:
            return a
    return None

def org_summary(spawned_count: int = 0) -> dict:
    return {
        "roster_total": 5000,
        "spawned_specialists": spawned_count,
        "total_roles": 5000 + spawned_count,
        "theater_team": len(THEATER_TEAM),
        "personal_team": len(PERSONAL_TEAM),
        "architects": len(ARCHITECTS),
        "coverage_areas": len(COVERAGE),
        "governance": GOVERNANCE,
    }

# --- v30 operations board: visible queue, honest status --------------
# Deterministic standing queue derived from coverage areas. Statuses
# are planning states (standby/queued/approval-gated), never claimed
# completed work; real execution dispatches through Sovereign squad /
# approval mechanisms and is audit-logged there.
_NEXT_ACTIONS = {
    "CMD": "Daily briefing + approvals read-back to James",
    "BLD": "Draft next planet/feature/skill package for James publish approval",
    "QAS": "Route/credits/store regression sweep + defect triage",
    "SEC": "Read-only authz/privacy audit (fixes need James approval)",
    "RSH": "Brain/RAG research digest with sources + licenses",
    "TOL": "Search/media lane health + honest degraded-mode labels",
    "MON": "Read-only economy/marketplace ledger check (Sovereign only)",
    "SUP": "Moderation/support draft queue (human-reviewed sends)",
    "CMP": "Home/ship/avatar/companion QA + movement/faces rollout",
    "VID": "Theater originals auto-production + rights/catalog audit",
    "MKT": "Promo drafts only — James approves any public posting",
    "DAT": "Provider/database/sync health + backup verification",
    "DSN": "Epic detail/graphics pass + accessibility contrast check",
    "MUS": "Voice/music lane QA + captions sync",
    "BOK": "Story/quest coherence + Three Hidden Moons echo audit",
    "ACC": "Accessibility/manual accuracy + summon onboarding check",
    "EDU": "Learning/Orbit content freshness check",
}
_APPROVAL_AREAS = {"SEC", "MON", "MKT"}

def ops_board() -> dict:
    queue = []
    for i, (area, division, commander) in enumerate(COVERAGE):
        gated = division in _APPROVAL_AREAS or "publish = James" in area
        queue.append({
            "id": f"ops-{i + 1:02d}", "area": area, "division_code": division,
            "commander": commander,
            "next_action": _NEXT_ACTIONS.get(division, "Health check + report"),
            "status": "approval_gated" if gated else "queued_low_risk",
            "approval": ("James explicit approval before execution"
                         if gated else
                         "Pre-approved low-risk: auto-run logged + rollback"),
            "concurrency": "standby pool — wakes on dispatch within free quotas/CPU",
            # Dec 24, 2026 brain upgrade: proof discipline. A queue row
            # is a plan, never completed work; done needs evidence.
            "proof_state": "queued",
            "proof_required": ("recorded dispatch task id + outcome "
                               "evidence (tests/scan/deploy proof) "
                               "before anything may read done"),
        })
    return {"queue": queue, "areas": len(queue),
            "approval_gated": sum(1 for q in queue if q["status"] == "approval_gated"),
            "note": ("Planning queue only — no completed work is claimed here. "
                     "Execution dispatches through Sovereign with audit; "
                     "hard bounds always need James explicitly.")}


# --- dispatch proof states (Dec 24, 2026 brain upgrade) -------------
# Queued/running/done/failed honesty for Sovereign dispatch records:
# a status string alone never proves completion. "done" requires
# recorded evidence; without it the state is reported as
# "done_unproven" so Sovereign/James never see fake completed work.

_PROOF_KEYS = ("proof", "evidence_url", "test_report", "scan_report",
               "deploy_proof", "artifact_id", "verification")


def dispatch_proof_state(status: str, evidence: dict | None = None) -> dict:
    """Normalize a dispatch/task status into an honest proof state."""
    raw = (status or "").strip().lower()
    ev = evidence or {}
    has_proof = any(ev.get(k) for k in _PROOF_KEYS)
    if raw in ("queued", "pending", "standby", "approval_gated",
               "queued_low_risk", "paused"):
        state = "queued"
        note = "queued/standby — not started, no work claimed"
    elif raw in ("running", "in_progress", "active"):
        state = "running"
        note = "running in pooled quota/CPU; outcome not yet proven"
    elif raw in ("done", "completed", "complete", "succeeded", "success"):
        if has_proof:
            state = "done"
            note = "done with recorded evidence"
        else:
            state = "done_unproven"
            note = ("reported done WITHOUT recorded evidence — treat as "
                    "unproven until tests/scan/deploy proof is attached")
    elif raw in ("failed", "error", "cancelled", "canceled"):
        state = "failed"
        note = "failed/cancelled — reported as-is, never dressed as done"
    else:
        state = "unknown"
        note = f"unrecognized status {raw!r} — no completion inferred"
    return {"proof_state": state, "raw_status": raw or None,
            "has_evidence": has_proof, "note": note}
