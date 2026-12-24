"""Owner Personal Assistant + 5,000-agent team (Dec 23, 2026).

**Sovereign Steward — call him Sovereign.** James's owner-only personal
assistant: a realistic cinematic Galaxy character (gold/cosmic signature
effect) who briefs James, reads back consequential commands for explicit
confirmation, dispatches squads from a deterministic 5,000-agent roster,
and refuses to execute hard-bound actions (spending, credentials,
billing, security, deletion, publishing, pricing, money movement) by
voice/command — those stay on their explicit panels, withdrawals behind
approval + owner passkey.

Honest concurrency: 5,000 agents are ON ROSTER (deterministic registry,
standby by default). Active work is pooled within free provider limits;
agents wake on dispatch. Nothing here claims 5,000 simultaneous model
calls. Dispatch creates a real queued ``NexusTask`` record + audit log;
the squad list in the response is the assigned standby agents marked
queued for that task (roster status itself is not persisted per agent).

Every endpoint is ``require_owner`` server-side. Every command, dispatch
and approval decision is audit-logged (``AuditLog``). Approval decisions
go through the existing ``core.approvals.decide_approval`` /
``approve_low_risk_pending`` mechanisms — never a parallel path — and
bulk approval only ever touches provably low-risk items.

Parent wiring: ``app.include_router(owner_assistant.router)`` in main.py
(prefix ``/owner-assistant`` is set here) and add ``owner-assistant`` to
the web backend-proxy allowlist.
"""
from __future__ import annotations

import re
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core.deps import get_db
from core.security import require_owner

router = APIRouter(prefix="/owner-assistant", tags=["owner-assistant"])

ASSISTANT = {
    "name": "Sovereign Steward",
    "call_name": "Sovereign",
    "title": "Owner Personal Assistant — Magic of AI Multiverse",
    "description": (
        "A realistic cinematic adult man in his forties, tall and calm, "
        "dark hair silvered at the temples, short trimmed beard, deep "
        "midnight-and-gold steward's coat over a starfield waistcoat, a "
        "gold astrolabe medallion at his chest and a slender gold staff "
        "topped with a slowly turning armillary sphere. He stands in the "
        "Galaxy command deck, planets orbiting far behind him, and speaks "
        "like a trusted chief of staff: brief, exact, never flattering."
    ),
    "signature_effect": "gold/cosmic",
    "effect_detail": (
        "Gold constellation lines trace from his medallion when he "
        "dispatches a squad; a soft cosmic-gold halo ring brightens while "
        "he speaks and settles to embers on standby."
    ),
    "voice_profile": {"pitch": 0.82, "rate": 0.96, "tone": "deep, calm, chief-of-staff"},
    "distinct_from": "Gody is the public wizard assistant; Sovereign serves James only.",
}

HARVEST_GOAL = 50_000
ROSTER_TOTAL = 5_000

# --------------------------------------------------------------- divisions
# (code, name, count, specialties, skill ids from the 66-skill taxonomy)
DIVISIONS: list[dict] = [
    {"code": "CMD", "name": "Command & Briefing", "count": 100,
     "specialties": ["morning briefing", "priority triage", "approval read-back",
                     "schedule watch", "decision log", "escalation routing"],
     "skills": ["chat_assistant", "agents_automation", "productivity",
                "meeting_intelligence", "summarization"]},
    {"code": "RSH", "name": "Research & Harvest-to-50k", "count": 600,
     "specialties": ["free-tool harvesting", "source verification", "license checking",
                     "dedup & quality gate", "provider research", "trend scanning"],
     "skills": ["research_search", "rag_knowledge", "ocr_extraction",
                "personal_knowledge", "summarization"]},
    {"code": "BLD", "name": "Building & Code", "count": 600,
     "specialties": ["feature building", "bug fixing", "API wiring", "test writing",
                     "refactoring", "migration drafting"],
     "skills": ["code_generation", "code_review_debug", "app_builder",
                "data_tools_dev", "agents_automation"]},
    {"code": "DSN", "name": "Design & Worlds", "count": 400,
     "specialties": ["Galaxy theme design", "world building", "UI polish",
                     "logo & branding", "color systems", "layout review"],
     "skills": ["ui_design", "logo_branding", "color_palette",
                "text_to_image", "image_editing", "presentation"]},
    {"code": "MUS", "name": "Music & Audio", "count": 300,
     "specialties": ["song generation", "beat making", "voice profiles",
                     "audio cleanup", "podcast assembly", "sound effects"],
     "skills": ["music_generation", "text_to_speech", "voice_cloning",
                "audio_editing", "podcast", "transcription"]},
    {"code": "VID", "name": "Video & Cinema", "count": 300,
     "specialties": ["cinematic scenes", "video editing", "animation",
                     "captions", "trailers", "shorts & reels"],
     "skills": ["text_to_video", "video_editing", "animation",
                "captions_subtitles", "model_3d"]},
    {"code": "BOK", "name": "Books & Story", "count": 250,
     "specialties": ["novel drafting", "story arcs", "audiobooks",
                     "editing & continuity", "poetry", "comics scripting"],
     "skills": ["writing", "grammar_editing", "summarization",
                "text_to_speech", "family_safe"]},
    {"code": "CMP", "name": "Companions & Avatars", "count": 300,
     "specialties": ["companion personalities", "avatar forging", "signature effects",
                     "character sheets", "voice matching", "memory care"],
     "skills": ["avatar_character", "companion_care", "chat_assistant",
                "voice_cloning", "text_to_image"]},
    {"code": "TOL", "name": "Tools & Directory Curation", "count": 400,
     "specialties": ["directory curation", "skill tagging", "tier auditing",
                     "launch checking", "collections", "alternatives mapping"],
     "skills": ["research_search", "prompt_engineering", "productivity",
                "converters_calculators", "qr_codes"]},
    {"code": "QAS", "name": "QA & Full Scan", "count": 400,
     "specialties": ["full-app scanning", "regression testing", "link checking",
                     "wiring verification", "eval running", "release gating"],
     "skills": ["code_review_debug", "data_analysis", "agents_automation",
                "security_privacy", "accessibility_tools"]},
    {"code": "SEC", "name": "Security & Privacy", "count": 200,
     "specialties": ["owner-gate auditing", "privacy review", "abuse watching",
                     "permission review", "secret hygiene watch", "policy drafting"],
     "skills": ["security_privacy", "code_review_debug", "research_search",
                "summarization"]},
    {"code": "MON", "name": "Money Ops Support", "count": 150,
     "specialties": ["revenue watch (read-only)", "subscription watch",
                     "cost tracking", "flag triage", "tax paperwork prep",
                     "earnings reconciliation"],
     "skills": ["finance_trading", "data_analysis", "documents_pdf",
                "productivity"]},
    {"code": "MKT", "name": "Marketing Drafts", "count": 250,
     "specialties": ["promo drafting", "social captions", "SEO drafts",
                     "launch copy", "ad concepts (draft only)", "store listing drafts"],
     "skills": ["marketing_seo", "social_media", "writing",
                "email_communication", "logo_branding"]},
    {"code": "SUP", "name": "Support & Community", "count": 250,
     "specialties": ["support reply drafts", "community safety watch",
                     "FAQ upkeep", "onboarding help", "feedback sorting",
                     "moderation signal review"],
     "skills": ["chat_assistant", "email_communication", "summarization",
                "translation", "companion_care"]},
    {"code": "DAT", "name": "Data & Science", "count": 200,
     "specialties": ["analytics", "forecasting", "simulation",
                     "dataset cleaning", "chart building", "experiment design"],
     "skills": ["data_analysis", "machine_learning", "simulation_whatif",
                "ocr_extraction", "rag_knowledge"]},
    {"code": "ACC", "name": "Accessibility & Languages", "count": 200,
     "specialties": ["accessibility auditing", "alt text", "translation",
                     "plain-language rewriting", "caption quality", "locale review"],
     "skills": ["accessibility_tools", "translation", "captions_subtitles",
                "grammar_editing", "transcription"]},
    {"code": "EDU", "name": "Education & Life", "count": 100,
     "specialties": ["tutoring", "study plans", "life planning",
                     "habit coaching", "travel planning", "career help"],
     "skills": ["tutoring_study", "life_planning", "travel_local",
                "health_fitness", "resume_career", "family_safe"]},
]
assert sum(d["count"] for d in DIVISIONS) == ROSTER_TOTAL, "division math must sum to 5,000"
_DIV_BY_CODE = {d["code"]: d for d in DIVISIONS}

# The existing 20 workforce agents (core/builder_team.TEAM, inspected
# Dec 23, 2026) are preserved as the roster's commanders — first 20
# entries, flagged commander, each leading a division.
COMMANDERS: list[tuple[str, str]] = [
    ("builder-builder", "Builder Agent"), ("builder-tester", "Tester / QA Agent"),
    ("builder-researcher", "Researcher Agent"), ("builder-designer", "Designer Agent"),
    ("builder-release", "Release Agent"), ("workforce-learning", "Learning Agent"),
    ("workforce-ops", "Ops / Health Agent"), ("workforce-promo", "Promo Agent"),
    ("workforce-finance", "Finance-watch Agent"), ("workforce-support", "Support Agent"),
    ("workforce-idea", "Nova — Idea Agent"), ("workforce-security", "Security Agent"),
    ("workforce-data", "Data Agent"), ("workforce-seo", "SEO Agent"),
    ("workforce-voice", "Voice Agent"), ("workforce-media", "Media Agent"),
    ("workforce-marketplace", "Marketplace Agent"),
    ("workforce-community", "Community Agent"), ("workforce-docs", "Docs Agent"),
    ("workforce-growth", "Growth Agent"),
]

_FIRST = ["Kael", "Mira", "Dorian", "Sable", "Orin", "Veda", "Caspian", "Lyra",
          "Thane", "Iona", "Rurik", "Selene", "Amara", "Bastian", "Noor", "Felix",
          "Ines", "Haldor", "Priya", "Marcus", "Odette", "Silas", "Tamsin", "Ezra",
          "Alba", "Corin", "Nadia", "Jasper", "Wren", "Dante", "Maren", "Ivo",
          "Sana", "Leander", "Opal", "Rhea", "Tobias", "Anouk", "Cyrus", "Lena"]
_EPI_ADJ = ["Star", "Gold", "Void", "Ember", "Frost", "Storm", "Moon", "Sun",
            "Night", "Dawn", "Iron", "Glass", "Velvet", "Cinder", "Aurora",
            "Onyx", "Pearl", "Thorn", "Wave", "Stone", "Mist", "Flame",
            "Orbit", "Comet", "Nebula"]
_EPI_NOUN = ["warden", "keeper", "weaver", "singer", "smith", "runner",
             "watcher", "binder", "caller", "seeker", "guard", "scribe",
             "mason", "pilot", "herald", "tinker", "farer", "mender",
             "shaper", "listener"]
_WORLDS = ["Aurelion Prime", "the Gilded Nebula", "Vesper Reach", "Orison Deep",
           "the Ember Belt", "Caldera Nine", "the Quiet Expanse", "Solace Harbor",
           "the Prism Shoals", "Umbra Station", "the Verdant Drift", "Kestrel Void"]
_TONES = ["warm and steady", "bright and quick", "deep and calm", "crisp and precise",
          "soft-spoken", "bold and clear", "measured and dry", "cheerful and light"]
_EFFECTS = ["gold/cosmic", "fire", "ice", "lightning", "nature", "shadow",
            "water", "earth", "cosmic", "starlight"]


def _agent_name(global_index: int) -> str:
    """Deterministic original name; unique across the 5,000 roster
    (40 firsts x 25x20 epithets, index-decomposed)."""
    first = _FIRST[global_index % len(_FIRST)]
    epi = global_index // len(_FIRST)  # 0..124 for 5,000
    epithet = _EPI_ADJ[epi % len(_EPI_ADJ)] + _EPI_NOUN[(epi // len(_EPI_ADJ)) % len(_EPI_NOUN)]
    return f"{first} {epithet}"


_ROSTER: list[dict] | None = None


def build_roster() -> list[dict]:
    """The deterministic 5,000-agent roster (cached). Commanders first."""
    global _ROSTER
    if _ROSTER is not None:
        return _ROSTER
    roster: list[dict] = []
    g = 0
    for div in DIVISIONS:
        for n in range(1, div["count"] + 1):
            specialty = div["specialties"][(n - 1) % len(div["specialties"])]
            skills = div["skills"]
            # Deterministic 3-skill subset, rotated per agent.
            picked = [skills[(n + k) % len(skills)] for k in range(min(3, len(skills)))]
            agent = {
                "id": f"{div['code']}-{n:04d}",
                "name": _agent_name(g),
                "division_code": div["code"],
                "division": div["name"],
                "role": specialty,
                "specialty": specialty,
                "skills": picked,
                "world": _WORLDS[g % len(_WORLDS)],
                "signature_effect": _EFFECTS[g % len(_EFFECTS)],
                "voice_profile": {
                    "pitch": round(0.7 + (g % 13) * 0.05, 2),   # 0.70–1.30
                    "rate": round(0.85 + (g % 6) * 0.05, 2),    # 0.85–1.10
                    "tone": _TONES[g % len(_TONES)],
                },
                "trust_level": ("senior" if n % 25 == 1 else
                                "trusted" if n % 5 == 1 else "standard"),
                "status": "standby",
                "commander": False,
            }
            roster.append(agent)
            g += 1
    # First 20 = the existing workforce, preserved as commanders.
    for i, (role_key, name) in enumerate(COMMANDERS):
        lead = DIVISIONS[i % len(DIVISIONS)]
        roster[i].update({
            "name": name,
            "role": f"Commander — leads {lead['name']}",
            "specialty": f"workforce commander ({role_key})",
            "commander": True,
            "commander_role_key": role_key,
            "leads_division_code": lead["code"],
            "leads_division": lead["name"],
            "trust_level": "commander",
            "signature_effect": "gold/cosmic",
        })
    assert len(roster) == ROSTER_TOTAL
    _ROSTER = roster
    return roster


def _division_sums() -> list[dict]:
    return [{"code": d["code"], "name": d["name"], "count": d["count"],
             "specialties": d["specialties"], "skills": d["skills"],
             "status_counts": {"standby": d["count"]}} for d in DIVISIONS]


def _resolve_division(raw: str | None) -> dict | None:
    if not raw:
        return None
    text = raw.strip().lower()
    for d in DIVISIONS:
        if text in (d["code"].lower(), d["name"].lower()):
            return d
    keywords = [
        ("harvest", "RSH"), ("research", "RSH"), ("build", "BLD"), ("code", "BLD"),
        ("design", "DSN"), ("world", "DSN"), ("music", "MUS"), ("audio", "MUS"),
        ("video", "VID"), ("cinema", "VID"), ("book", "BOK"), ("story", "BOK"),
        ("companion", "CMP"), ("avatar", "CMP"), ("tool", "TOL"),
        ("directory", "TOL"), ("qa", "QAS"), ("scan", "QAS"), ("test", "QAS"),
        ("security", "SEC"), ("privacy", "SEC"), ("money", "MON"),
        ("finance", "MON"), ("marketing", "MKT"), ("promo", "MKT"),
        ("support", "SUP"), ("community", "SUP"), ("data", "DAT"),
        ("science", "DAT"), ("accessib", "ACC"), ("language", "ACC"),
        ("education", "EDU"), ("life", "EDU"), ("command", "CMD"),
        ("briefing", "CMD"),
    ]
    for kw, code in keywords:
        if kw in text:
            return _DIV_BY_CODE[code]
    for d in DIVISIONS:
        if text and text in d["name"].lower():
            return d
    return None


def _audit(db: Session, owner: m.User, action: str, *, resource_type: str = "owner_assistant",
           resource_id: str | None = None, details: dict | None = None,
           status: str = "success") -> None:
    try:
        db.add(m.AuditLog(user_id=owner.id, action=action,
                          resource_type=resource_type, resource_id=resource_id,
                          details=details or {}, status=status))
        db.commit()
    except Exception:  # noqa: BLE001 — audit failure must not fake success paths
        db.rollback()


# ------------------------------------------------------------------- roster
@router.get("/divisions")
def divisions(owner: m.User = Depends(require_owner)):
    return {"assistant": ASSISTANT, "total_agents": ROSTER_TOTAL,
            "division_total": sum(d["count"] for d in DIVISIONS),
            "divisions": _division_sums(),
            "concurrency_note": ("5,000 agents on roster, standby by default. "
                                 "Active work is pooled within free provider "
                                 "limits; squads wake on dispatch. This is not "
                                 "5,000 simultaneous model calls.")}


@router.get("/roster")
def roster(q: str = "", division: str = "", status: str = "",
           page: int = Query(1, ge=1), page_size: int = Query(24, ge=1, le=60),
           owner: m.User = Depends(require_owner)):
    rows = build_roster()
    div = _resolve_division(division) if division else None
    if division and div is None:
        raise HTTPException(status_code=422, detail=f"Unknown division: {division}")
    if div:
        rows = [a for a in rows if a["division_code"] == div["code"]]
    if status:
        rows = [a for a in rows if a["status"] == status.strip().lower()]
    if q.strip():
        needle = q.strip().lower()
        rows = [a for a in rows if needle in a["name"].lower()
                or needle in a["id"].lower() or needle in a["role"].lower()
                or needle in a["division"].lower()
                or any(needle in s for s in a["skills"])]
    total = len(rows)
    start = (page - 1) * page_size
    return {"total": total, "roster_total": ROSTER_TOTAL, "page": page,
            "page_size": page_size,
            "pages": max(1, (total + page_size - 1) // page_size),
            "division_sums": _division_sums(),
            "division_total": sum(d["count"] for d in DIVISIONS),
            "agents": rows[start:start + page_size]}


@router.get("/agent/{agent_id}")
def agent_detail(agent_id: str, owner: m.User = Depends(require_owner)):
    for a in build_roster():
        if a["id"].lower() == agent_id.strip().lower():
            return {"agent": a,
                    "talk_note": ("Talk-to-agent uses this agent's voice profile; "
                                  "replies are role-aware and labelled — dispatch "
                                  "real work through a squad task.")}
    raise HTTPException(status_code=404, detail=f"No roster agent {agent_id}")


# ----------------------------------------------------------------- briefing
def _section(fn):
    try:
        return fn()
    except Exception as exc:  # noqa: BLE001 — labelled, never faked
        return {"status": "unavailable", "error": f"{type(exc).__name__}: {exc}"[:300]}


def _approvals_section(db: Session) -> dict:
    from core import approvals as appr
    rows = (db.query(m.ApprovalItem).filter(m.ApprovalItem.status == "pending")
            .order_by(m.ApprovalItem.created_at.asc()).all())
    top = []
    hard = low = 0
    for item in rows:
        tier = appr.risk_tier(db, item)
        hard += 1 if tier["hard_bound"] else 0
        low += 1 if tier["tier"] == "low" else 0
        if len(top) < 10:
            top.append({"id": str(item.id), "title": item.title, "kind": item.kind,
                        "risk": item.risk, "risk_tier": tier["tier"],
                        "hard_bound": tier["hard_bound"],
                        "created_at": item.created_at.isoformat() if item.created_at else None})
    return {"pending_count": len(rows), "hard_bound_count": hard,
            "low_risk_count": low, "top": top,
            "note": "Hard-bound items need James's explicit per-item decision on the panel."}


def _money_section(db: Session, owner: m.User) -> dict:
    from core import finance_agent
    s = finance_agent.finance_summary(db, owner)
    return {"label": "finance_agent.finance_summary (ledger-reconciled, read-only)",
            "gross_settled": s["revenue"]["gross_settled"],
            "pending_revenue": s["revenue"]["pending_revenue"],
            "mrr": s["subscriptions"]["mrr"],
            "net": s["net"]["net"],
            "available_to_withdraw": s["net"]["available_to_withdraw"],
            "provider": s["provider"], "flag_count": s["flag_count"],
            "flags": s["flags"][:5],
            "note": "Read-only snapshot. Sovereign never moves money."}


def _systems_section() -> dict:
    from core import free_directory, tool_skills
    counts = free_directory.counts()
    return {"directory_total": counts.get("directory_total"),
            "in_app_tools": counts.get("in_app_tools"),
            "grand_total": counts.get("grand_total"),
            "embedded_verified": counts.get("embedded_verified"),
            "runs_inside_total": counts.get("runs_inside_total"),
            "by_planet_type": counts.get("by_planet_type"),
            "grand_by_planet_type": counts.get("grand_by_planet_type"),
            "cast_coverage": counts.get("cast_coverage"),
            "owner_all_planets": True,
            "skills_taxonomy_count": len(tool_skills.SKILLS),
            "roster_agents": ROSTER_TOTAL, "divisions": len(DIVISIONS)}


def _harvest_section() -> dict:
    from core import free_directory
    grand = int(free_directory.counts().get("grand_total") or 0)
    counts = free_directory.counts()
    return {"goal": HARVEST_GOAL, "grand_total": grand,
            "remaining": max(0, HARVEST_GOAL - grand),
            "percent": round(100.0 * grand / HARVEST_GOAL, 2) if HARVEST_GOAL else None,
            "by_planet_type": counts.get("by_planet_type"),
            "grand_by_planet_type": counts.get("grand_by_planet_type"),
            "cast_coverage": counts.get("cast_coverage"),
            "owner_all_planets": True,
            "next_harvest_rule": counts.get("next_harvest_rule"),
            "note": "Grand total = directory entries + in-app tools (free_directory.counts). Planets first, then cast; further net-new planets are verified AI apps only."}


def _blockers_section(db: Session) -> dict:
    def keys():
        from core import key_registry
        rep = key_registry.registry_report(db)
        missing = rep["entry_count"] - rep["configured_count"]
        return {"key_pending_count": missing,
                "configured_count": rep["configured_count"],
                "entry_count": rep["entry_count"],
                "label": (f"{missing} provider key slot(s) not configured in this "
                          "environment (presence only — values never shown). "
                          "Verified keys still need James's Vercel paste to go live.")}
    return {"keys": _section(keys),
            "stripe_connect": {
                "status": "unverified_here",
                "label": ("Stripe Connect creator-payout status is not verified "
                          "by Sovereign — check Owner → Payments/Withdrawals. "
                          "Customer payments settle to the business account; "
                          "withdrawals need explicit approval + owner passkey.")}}


def _brain_state_section(db: Session, owner: m.User) -> dict:
    """Dec 24, 2026 brain save: Sovereign briefs from the recorded
    memory-bank entries (core/brain_knowledge.py) and idempotently
    seeds them into the durable knowledge bank under James's account,
    so the save survives deploys. Counts/version/pricing/money gates/
    James steps all come from those entries — one source of truth."""
    from core import brain_knowledge as bk
    state = bk.sovereign_briefing()
    state["memory_bank_seed"] = _section(
        lambda: bk.seed_memory_banks(db, owner))
    state["retrieval_eval"] = {
        k: bk.run_evals()[k] for k in ("passed", "total", "all_passed")}
    return state


def build_briefing(db: Session, owner: m.User) -> dict:
    brain_state = _section(lambda: _brain_state_section(db, owner))
    approvals = _section(lambda: _approvals_section(db))
    money = _section(lambda: _money_section(db, owner))
    systems = _section(_systems_section)
    harvest = _section(_harvest_section)
    blockers = _section(lambda: _blockers_section(db))

    needs_done: list[str] = []
    if isinstance(brain_state, dict) and brain_state.get("james_steps"):
        needs_done.append(
            "Steps only you can do, James: "
            + "; ".join(brain_state["james_steps"]) + ".")
    doesnt_need: list[str] = [
        "The 5,000-agent roster needs nothing — standby agents cost nothing until dispatched.",
        "No refunds to process: policy is no refunds; failed generations are simply not charged.",
    ]
    if isinstance(approvals, dict) and approvals.get("pending_count"):
        needs_done.append(
            f"{approvals['pending_count']} approval(s) waiting "
            f"({approvals.get('hard_bound_count', 0)} hard-bound need your explicit "
            f"per-item decision; {approvals.get('low_risk_count', 0)} provably "
            "low-risk can be batch-approved after your confirmation).")
    else:
        doesnt_need.append("No approvals are waiting on you right now.")
    if isinstance(harvest, dict) and harvest.get("remaining"):
        needs_done.append(
            f"Harvest to 50,000: {harvest['grand_total']:,} counted, "
            f"{harvest['remaining']:,} to go — dispatch the Research & "
            "Harvest squad to keep going (free sources only).")
    keys = (blockers.get("keys") or {}) if isinstance(blockers, dict) else {}
    if isinstance(keys, dict) and keys.get("key_pending_count"):
        needs_done.append(
            f"{keys['key_pending_count']} provider key slot(s) unconfigured here — "
            "your Vercel paste is the step only you can do.")
    if isinstance(money, dict) and money.get("flag_count"):
        needs_done.append(f"Money watch raised {money['flag_count']} flag(s) — "
                          "read-only review in Owner → Finance.")
    recommendations = [
        {"text": "Approve the provably low-risk approval batch (hard bounds stay pending).",
         "risk": "low", "cost": "$0"},
        {"text": "Dispatch a Research & Harvest squad toward 50,000 verified free tools.",
         "risk": "low", "cost": "$0 (free sources, pooled within free limits)"},
        {"text": "Dispatch a QA & Full Scan squad after any deploy; fix list comes back as tasks.",
         "risk": "low", "cost": "$0"},
        {"text": "Leave hard-bound items (money, credentials, billing, security, "
                 "deletion, publishing, pricing) for explicit panel decisions.",
         "risk": "high if rushed", "cost": "varies — never auto-executed"},
    ]
    spoken = ("James, here is your briefing. "
              + (f"{brain_state['live_version']} is live "
                 f"(commit {brain_state['commit']}, migration "
                 f"{brain_state['migration']}, {brain_state['tables']} "
                 f"tables); {brain_state['total_planets']:,} base "
                 f"planets. Building: {brain_state['building']}. "
                 if isinstance(brain_state, dict)
                 and brain_state.get("live_version") else "")
              + (" ".join(needs_done) if needs_done else "Nothing needs you right now. ")
              + (f"Money: gross settled {money['gross_settled']}, pending "
                 f"{money['pending_revenue']}, MRR {money['mrr']}. "
                 if isinstance(money, dict) and money.get("gross_settled") else
                 "Money snapshot unavailable right now — labelled in the cards. "))
    return {"assistant": ASSISTANT, "spoken_summary": spoken,
            "brain_state": brain_state,
            "needs_done": needs_done, "doesnt_need": doesnt_need,
            "approvals_waiting": approvals, "money": money, "systems": systems,
            "harvest": harvest, "blockers": blockers,
            "recommendations": recommendations,
            "concurrency_note": ("5,000 on roster; active work pooled within free "
                                 "limits; standby agents wake on dispatch.")}


@router.get("/briefing")
def briefing(db: Session = Depends(get_db),
             owner: m.User = Depends(require_owner)):
    return build_briefing(db, owner)


# ----------------------------------------------------------------- dispatch
class DispatchIn(BaseModel):
    division: str = Field(..., min_length=1, max_length=120)
    task: str = Field(..., min_length=3, max_length=2000)
    squad_size: int = Field(5, ge=1, le=25)
    confirm: bool = False


def _do_dispatch(db: Session, owner: m.User, div: dict, task: str,
                 squad_size: int) -> dict:
    squad = [a for a in build_roster()
             if a["division_code"] == div["code"] and not a["commander"]][:squad_size]
    if len(squad) < squad_size:  # small divisions: top up with commanders if needed
        extra = [a for a in build_roster()
                 if a["division_code"] == div["code"] and a not in squad]
        squad = (squad + extra)[:squad_size]
    record = m.NexusTask(
        user_id=owner.id, title=task.strip()[:255],
        description=(f"Sovereign dispatch to {div['name']} "
                     f"({div['code']}), squad of {len(squad)}. {task.strip()}")[:4000],
        kind="owner_dispatch", status="queued", risk_class="low",
        evidence={"assistant": "Sovereign Steward", "division_code": div["code"],
                  "division": div["name"],
                  "squad_agent_ids": [a["id"] for a in squad],
                  "squad_names": [a["name"] for a in squad],
                  "concurrency": "pooled within free limits; standby wake on dispatch"})
    db.add(record)
    db.commit()
    db.refresh(record)
    _audit(db, owner, "owner_assistant.dispatch", resource_type="nexus_task",
           resource_id=str(record.id),
           details={"division_code": div["code"], "task": task.strip()[:500],
                    "squad_agent_ids": [a["id"] for a in squad]})
    return {"task_id": str(record.id), "task_status": record.status,
            "division_code": div["code"], "division": div["name"],
            "task": task.strip(),
            "squad": [{**a, "status": "queued",
                       "status_note": "queued for this task (response record; "
                                      "roster standby state is not persisted)"}
                      for a in squad],
            "note": ("Dispatch record queued. Active execution is pooled "
                     "within free provider limits — standby agents wake on "
                     "dispatch; this is not 5,000 simultaneous calls.")}


@router.post("/dispatch")
def dispatch(body: DispatchIn, db: Session = Depends(get_db),
             owner: m.User = Depends(require_owner)):
    div = _resolve_division(body.division)
    if div is None:
        raise HTTPException(status_code=422,
                            detail=f"Unknown division: {body.division}")
    if not body.confirm:
        readback = (f"Dispatch a squad of {body.squad_size} from {div['name']} "
                    f"to: {body.task.strip()} — confirm to queue it.")
        _audit(db, owner, "owner_assistant.dispatch_readback",
               details={"division_code": div["code"], "task": body.task[:500]})
        return {"intent": "dispatch", "action_taken": False,
                "needs_confirmation": True, "readback": readback,
                "reply": readback,
                "pending": {"division": div["code"], "task": body.task,
                            "squad_size": body.squad_size}}
    result = _do_dispatch(db, owner, div, body.task, body.squad_size)
    return {"intent": "dispatch", "action_taken": True,
            "needs_confirmation": False,
            "reply": (f"Queued, James. {len(result['squad'])} agents from "
                      f"{div['name']} are on it — task {result['task_id']}. "
                      "Pooled within free limits."),
            "data": result}


# ------------------------------------------------------------------ command
class CommandIn(BaseModel):
    text: str = Field(..., min_length=1, max_length=2000)
    confirm: bool = False
    agent_id: str | None = None


_HARD_TEXT = re.compile(
    r"\b(spend|spending|credential|api key|password|billing|security|"
    r"delete|deletion|publish|publishing|pricing|price change|payout|"
    r"withdraw|refund|money movement|transfer)\b", re.I)
_UUID_RE = re.compile(
    r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}")


def _reply(intent: str, reply: str, *, action_taken: bool = False,
           needs_confirmation: bool = False, readback: str | None = None,
           data: dict | None = None) -> dict:
    return {"intent": intent, "reply": reply, "action_taken": action_taken,
            "needs_confirmation": needs_confirmation, "readback": readback,
            "data": data or {}, "assistant": ASSISTANT["call_name"]}


def _find_approval(db: Session, text: str) -> m.ApprovalItem | None:
    hit = _UUID_RE.search(text)
    if not hit:
        return None
    try:
        return db.get(m.ApprovalItem, uuid.UUID(hit.group(0)))
    except ValueError:
        return None


def _approval_is_hard(db: Session, item: m.ApprovalItem) -> tuple[bool, list[str]]:
    try:
        from core import approvals as appr
        tier = appr.risk_tier(db, item)
        if tier["hard_bound"]:
            return True, tier["reasons"]
    except Exception:  # noqa: BLE001 — fall through to text check
        pass
    blob = f"{item.kind} {item.title} {item.detail or ''}"
    if _HARD_TEXT.search(blob) or (item.risk or "").lower() in ("high", "critical"):
        return True, ["hard-bound category in approval kind/title/detail or stored risk"]
    return False, []


@router.post("/command")
def command(body: CommandIn, db: Session = Depends(get_db),
            owner: m.User = Depends(require_owner)):
    text = body.text.strip()
    lower = text.lower()
    result = _handle_command(db, owner, text, lower, body)
    _audit(db, owner, "owner_assistant.command",
           details={"text": text[:500], "confirm": body.confirm,
                    "agent_id": body.agent_id, "intent": result["intent"],
                    "action_taken": result["action_taken"],
                    "needs_confirmation": result["needs_confirmation"]},
           status="success" if result["intent"] not in
           ("withdrawal_refused", "hard_bound_refused") else "refused")
    return result


def _handle_command(db: Session, owner: m.User, text: str, lower: str,
                    body: CommandIn) -> dict:
    confirm = body.confirm
    is_question = lower.startswith(("what", "how", "when", "is ", "are ", "show", "list"))

    # 0) Brain memory-bank questions (Dec 24, 2026 save): version /
    # counts / pricing / credits / Theater / Starphone / Royale /
    # labels / billing / brain / James steps answered deterministically
    # from recorded entries — no provider quota, no invented facts.
    # Action verbs (approve/dispatch/withdraw/...) never take this path.
    if (is_question or "?" in text) and not re.search(
            r"\b(approve|reject|dispatch|withdraw|pause|cancel|resume|"
            r"prioritize|reprioritize|approval|approvals|revenue|money|"
            r"earnings|mrr|balance|income|harvest|briefing|roster|"
            r"agent_id)\b", lower):
        from core import brain_knowledge as bk
        found = bk.answer(text, audience="owner")
        if found is not None and not found.get("denied"):
            return _reply("brain_knowledge", found["answer"],
                          data={"entry_ids": found["entry_ids"],
                                "topics": found["topics"],
                                "status": found["status"],
                                "facts": found["facts"],
                                "as_of": found["as_of"],
                                "source": found["source"]})

    # 1) Withdrawal / money movement — NEVER executed here.
    if re.search(r"\b(withdraw|pay ?out|send (the )?money|transfer \$|"
                 r"move (the )?money|wire)\b", lower) and not (
            is_question and "withdraw" not in lower.split("?")[0][:9]):
        if re.search(r"\b(withdraw|pay ?out|send|transfer|move|wire)\b", lower) \
                and not lower.startswith(("what", "how much", "how many")):
            readback = ("I will not move money by voice or command, James. "
                        f"You asked: “{text}”. Withdrawals require your explicit "
                        "approval plus your owner passkey in the Withdrawals panel.")
            return _reply("withdrawal_refused", readback, readback=readback,
                          data={"requires": "explicit approval + owner passkey",
                                "panel": "/owner/withdrawals",
                                "executed": False})

    # 2) Approve the low-risk batch (provably low-risk only).
    if "low-risk" in lower or "low risk" in lower:
        if "approv" in lower:
            from core import approvals as appr
            if not confirm:
                preview = _section(lambda: appr.approve_low_risk_pending(
                    db, owner, dry_run=True))
                n = len(preview.get("approved", [])) if isinstance(preview, dict) else 0
                readback = (f"Approve the provably low-risk batch: {n} item(s) "
                            "would execute through the normal approval path. "
                            "Hard-bound and unknown-risk items stay pending. "
                            "Say “confirm” or tap Confirm.")
                return _reply("approve_low_risk_batch", readback,
                              needs_confirmation=True, readback=readback,
                              data={"eligible_count": n, "preview": preview})
            outcome = appr.approve_low_risk_pending(db, owner)
            return _reply(
                "approve_low_risk_batch",
                f"Done. {len(outcome['approved'])} low-risk item(s) approved and "
                f"executed; {len(outcome['still_pending'])} stay pending "
                "(hard-bound or not provably low-risk).",
                action_taken=True, data={"outcome": outcome})

    # 3) Approve / reject a specific approval.
    decision = None
    if re.search(r"\bapprove\b", lower):
        decision = "approved"
    elif re.search(r"\breject\b", lower):
        decision = "rejected"
    if decision and ("approval" in lower or _UUID_RE.search(text)):
        item = _find_approval(db, text)
        if item is None:
            return _reply("approval_not_found",
                          "I need the approval's exact ID to decide it — ask me "
                          "“what approvals are waiting?” and I will read the IDs. "
                          "Nothing was changed.")
        hard, reasons = _approval_is_hard(db, item)
        if decision == "approved" and hard:
            readback = (f"Hard bound, James — I refuse to execute this by command: "
                        f"“{item.title}” ({item.kind}). Reasons: {'; '.join(reasons)}. "
                        "It needs your explicit per-item decision on the Approvals "
                        "panel (money also needs your passkey). Nothing changed.")
            return _reply("hard_bound_refused", readback, readback=readback,
                          data={"requires_james_explicit": True,
                                "approval_id": str(item.id), "reasons": reasons,
                                "panel": "/owner/approvals", "executed": False})
        if not confirm:
            readback = (f"{'Approve' if decision == 'approved' else 'Reject'} "
                        f"approval “{item.title}” ({item.kind}, risk "
                        f"{item.risk or 'unset'}, id {item.id})? "
                        "Say “confirm” or tap Confirm. Nothing changes until then.")
            return _reply(f"{decision[:-1]}_approval", readback,
                          needs_confirmation=True, readback=readback,
                          data={"approval_id": str(item.id), "title": item.title,
                                "kind": item.kind, "risk": item.risk})
        from core import approvals as appr
        try:
            outcome = appr.decide_approval(db, owner, item, decision,
                                           via="sovereign_command")
        except HTTPException as exc:
            return _reply("approval_refused",
                          f"Not done, James: {exc.detail} Nothing was executed.",
                          data={"approval_id": str(item.id),
                                "status_code": exc.status_code})
        _audit(db, owner, f"owner_assistant.approval_{decision}",
               resource_type="approval_item", resource_id=str(item.id),
               details={"via": "sovereign_command",
                        "execution": outcome["execution"]})
        return _reply(f"{decision[:-1]}_approval",
                      f"{decision.capitalize()}: “{item.title}”. "
                      f"Execution: {outcome['execution'].get('action', 'recorded')}.",
                      action_taken=True,
                      data={"approval_id": str(item.id), "status": outcome["status"],
                            "execution": outcome["execution"]})

    # 4) Pause / cancel / reprioritize a dispatched task.
    task_verb = None
    for verb, status in (("pause", "paused"), ("cancel", "cancelled"),
                         ("reprioritize", "queued"), ("prioritize", "queued"),
                         ("resume", "queued")):
        if re.search(rf"\b{verb}\b", lower) and "task" in lower:
            task_verb = (verb, status)
            break
    if task_verb:
        hit = _UUID_RE.search(text)
        record = None
        if hit:
            try:
                record = db.get(m.NexusTask, uuid.UUID(hit.group(0)))
            except ValueError:
                record = None
        if record is None:
            return _reply("task_not_found",
                          "I need the exact task ID to change it. Nothing changed.")
        verb, status = task_verb
        if not confirm:
            readback = (f"{verb.capitalize()} task “{record.title}” "
                        f"({record.id}, currently {record.status})? "
                        "Say “confirm” or tap Confirm.")
            return _reply(f"task_{verb}", readback, needs_confirmation=True,
                          readback=readback, data={"task_id": str(record.id)})
        record.status = status
        if verb in ("reprioritize", "prioritize"):
            record.position = -1
            record.evidence = {**(record.evidence or {}), "priority": "high",
                               "reprioritized_by": "Sovereign"}
        db.commit()
        _audit(db, owner, f"owner_assistant.task_{verb}",
               resource_type="nexus_task", resource_id=str(record.id),
               details={"new_status": status})
        return _reply(f"task_{verb}",
                      f"Task {verb}d: “{record.title}” is now {status}.",
                      action_taken=True,
                      data={"task_id": str(record.id), "status": status})

    # 5) Dispatch by voice/text: "tell the harvest squad to …",
    #    "dispatch …", "assign the QA team to …".
    dispatch_match = re.search(
        r"\b(?:tell|dispatch|assign|send)\s+(?:the\s+)?(.+?)\s+"
        r"(?:squad|division|team|agents?)\s+(?:to\s+)?(.+)$", lower)
    harvest_keep_going = "harvest" in lower and re.search(
        r"\b(keep going|continue|resume|carry on)\b", lower) is not None
    if dispatch_match or harvest_keep_going:
        if harvest_keep_going and not dispatch_match:
            div = _DIV_BY_CODE["RSH"]
            task = ("Keep harvesting verified free tools toward 50,000 grand "
                    "total — free sources only, dedup and license-check every "
                    "entry, never pad the count.")
        else:
            div = _resolve_division(dispatch_match.group(1))
            task = text[dispatch_match.start(2):].strip(" .") or text
            if div is None:
                return _reply("dispatch_clarify",
                              "Which division, James? Name one — for example "
                              "Research & Harvest, Building & Code, QA & Full "
                              "Scan. Nothing was dispatched.")
        if not confirm:
            readback = (f"Dispatch a squad of 5 from {div['name']} to: {task} "
                        "— say “confirm” or tap Confirm to queue it.")
            return _reply("dispatch", readback, needs_confirmation=True,
                          readback=readback,
                          data={"pending": {"division": div["code"],
                                            "task": task, "squad_size": 5}})
        result = _do_dispatch(db, owner, div, task, 5)
        return _reply("dispatch",
                      f"Queued, James. {len(result['squad'])} agents from "
                      f"{div['name']} are on it — task {result['task_id']}.",
                      action_taken=True, data=result)

    # 6) Approvals list.
    if "approval" in lower and is_question or "approvals waiting" in lower \
            or "waiting for approval" in lower:
        section = _section(lambda: _approvals_section(db))
        if isinstance(section, dict) and section.get("pending_count") is not None:
            lines = [f"{t['title']} ({t['kind']}, {t['risk_tier']}"
                     f"{', hard-bound' if t['hard_bound'] else ''}, id {t['id']})"
                     for t in section["top"]]
            reply = (f"{section['pending_count']} approval(s) waiting; "
                     f"{section['hard_bound_count']} hard-bound, "
                     f"{section['low_risk_count']} provably low-risk. "
                     + ("Top: " + "; ".join(lines) if lines else "Queue is clear."))
            return _reply("approvals_list", reply, data={"approvals": section})
        return _reply("approvals_list",
                      "Approvals are unavailable right now — labelled in the "
                      "briefing cards; I will not guess.",
                      data={"approvals": section})

    # 7) Revenue / money question (read-only).
    if re.search(r"\b(revenue|money|earnings|mrr|pending|balance|income|withdraw)\b", lower) \
            and is_question:
        money = _section(lambda: _money_section(db, owner))
        if isinstance(money, dict) and money.get("gross_settled"):
            return _reply("revenue",
                          f"Gross settled {money['gross_settled']}; pending "
                          f"{money['pending_revenue']}; MRR {money['mrr']}; net "
                          f"{money['net']}; available to withdraw "
                          f"{money['available_to_withdraw']} (read-only — "
                          "withdrawals stay approval + passkey in the panel).",
                          data={"money": money})
        return _reply("revenue",
                      "Money snapshot unavailable right now — labelled, not guessed.",
                      data={"money": money})

    # 8) Harvest status.
    if "harvest" in lower or "50,000" in lower or "50000" in lower:
        harvest = _section(_harvest_section)
        if isinstance(harvest, dict) and harvest.get("grand_total") is not None:
            return _reply("harvest_status",
                          f"Harvest: {harvest['grand_total']:,} of 50,000 counted "
                          f"({harvest['percent']}%), {harvest['remaining']:,} to go. "
                          "Say “tell the harvest squad to keep going” and I will "
                          "read back a dispatch for your confirmation.",
                          data={"harvest": harvest})
        return _reply("harvest_status",
                      "Harvest counts unavailable right now — labelled, not guessed.",
                      data={"harvest": harvest})

    # 9) Briefing / what needs done.
    if re.search(r"briefing|what needs|needs done|doesn'?t need|status|"
                 r"what'?s (up|going on)|report", lower):
        brief = build_briefing(db, owner)
        return _reply("briefing", brief["spoken_summary"], data={"briefing": brief})

    # 10) Talk to a specific roster agent (role-aware, labelled fallback).
    if body.agent_id:
        agent = next((a for a in build_roster()
                      if a["id"].lower() == body.agent_id.strip().lower()), None)
        if agent is not None:
            return _reply(
                "agent_talk",
                f"{agent['name']} here — {agent['role']} in {agent['division']}, "
                f"stationed at {agent['world']}, currently {agent['status']}. "
                f"You said: “{text}”. I can take that as a squad task: ask "
                f"Sovereign to dispatch {agent['division']} and I will be in "
                "the squad queue. (Role-aware reply from the roster record — "
                "no model call was made for this turn.)",
                data={"agent": agent, "reply_source": "roster_role_fallback_labelled"})

    # 11) Ambiguous — clarify, never act.
    return _reply(
        "clarify",
        "I want to get that exactly right, James — I have not acted. Try: "
        "“What needs done?”, “What approvals are waiting?”, “Approve the "
        "low-risk batch”, “Tell the harvest squad to keep going to 50,000”, "
        "or “What's my revenue and what's pending?”")


# ------------------------------------------------- owner-assistant gateway
# James (Dec 23, 2026 5:52 PM EST): withdrawals/finances/all-users/
# revenue ONLY through his AI assistant. Scope tokens are minted here,
# inside the assistant session, after explicit confirmation; finance/
# revenue/users/withdrawal routes require them (core.owner_gateway).
class ScopeIn(BaseModel):
    confirm: bool = False
    scopes: list[str] = Field(default_factory=lambda: ["finance", "revenue", "users", "withdrawals"])


@router.post("/scope")
def mint_scope(payload: ScopeIn, owner: m.User = Depends(require_owner),
               db: Session = Depends(get_db)):
    """Step-up: James confirms in the assistant conversation; Sovereign
    presents finance/users/withdrawal cards for 15 minutes. Voice alone
    never moves money — withdrawals still need approval + passkey."""
    if not payload.confirm:
        raise HTTPException(status_code=422,
                            detail="Explicit confirmation required inside the owner assistant.")
    from core.owner_gateway import SCOPE_TTL_SECONDS, mint_scope_token
    token = mint_scope_token(owner, payload.scopes)
    _audit(db, owner, "owner_assistant.scope_minted",
           details={"scopes": payload.scopes, "ttl_seconds": SCOPE_TTL_SECONDS})
    return {"scope_token": token, "header": "X-Owner-Assistant-Scope",
            "expires_in_seconds": SCOPE_TTL_SECONDS, "scopes": payload.scopes,
            "note": ("Finance/revenue/all-users/withdrawals now reachable "
                     "through Sovereign's cards only. No user assistant, "
                     "robot agent, character or Gody can mint or use this.")}


@router.get("/gateway-policy")
def gateway_policy(owner: m.User = Depends(require_owner)):
    from core.owner_gateway import CAPABILITY_MATRIX
    return {
        "rule": ("Withdrawals, finances, revenue and all-users are "
                 "owner-assistant-only. Main-multiverse planets: James "
                 "(via Sovereign + workforce under approval) only; users "
                 "get invite-only personal 5-planet home galaxies + "
                 "proposal submissions."),
        "capability_matrix": {k: sorted(v) for k, v in CAPABILITY_MATRIX.items()},
        "example_commands": [
            "Sovereign, show me revenue this month",
            "Sovereign, list new users on trial",
            "Sovereign, prepare a withdrawal to my business account",
            "Sovereign, review planet proposals",
            "Sovereign, build a new main-multiverse planet: …",
        ],
    }
