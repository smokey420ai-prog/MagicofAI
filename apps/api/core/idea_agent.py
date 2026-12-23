"""Nova — Idea Agent (Dec 20, 2026 owner direction).

Owner-only workforce member that researches trends / competitors /
free tech through the existing research chain (Tavily → Jina →
Serper → Exa, each only when its free key is configured, then the
model gateway alone — labelled honestly when no live source ran),
generates ranked app ideas, and queues each idea as an
``ApprovalItem`` (kind ``idea``). Low-risk ideas also get a staged
Code Factory prototype task (queued, nothing applied/deployed).

Approve (via ``core.approvals`` dispatch) queues a build task for the
Builder agent; reject discards the idea. Either decision is recorded
as preference learning in the brain experience bank, and recent
preferences are fed back into the next idea prompt so Nova learns
from the owner's choices.
"""

from __future__ import annotations

import json
import re

from sqlalchemy.orm import Session

import db_models as m

from . import risk_policy, v11

AGENT_NAME = "Nova — Idea Agent"
ROLE_KEY = "workforce-idea"
MAX_IDEAS_PER_RUN = 5
DEFAULT_IDEAS_PER_RUN = 3

# Seed ideas used only when no AI text model is connected, so Nova's
# first run always brings ranked ideas to the approval board. Labelled
# honestly in evidence; replaced by researched model ideas when live.
_SEED_IDEAS = (
    {"title": "Galaxy Daily Quest — one creation challenge a day",
     "pitch": "A daily prompt (movie scene, song, comic panel) with streaks "
              "and a gallery wall; drives daily opens and maker usage.",
     "effort": "low", "impact": "high", "risk": "low",
     "evidence": "Seed idea (no model connected yet); daily-challenge loops "
                 "are proven retention drivers in creator apps."},
    {"title": "Gody Voice Director — direct a scene by talking",
     "pitch": "Talk-to-talk scene directing: describe shots aloud, Gody "
              "builds the storyboard and queues renders.",
     "effort": "medium", "impact": "high", "risk": "low",
     "evidence": "Seed idea (no model connected yet); builds on shipped "
                 "talk-to-talk + TV/movie storyboard makers."},
    {"title": "Companion Duets — two companions co-create with you",
     "pitch": "Pick two companions with different personalities; they "
              "brainstorm, debate, and co-write a story or song with you.",
     "effort": "medium", "impact": "medium", "risk": "low",
     "evidence": "Seed idea (no model connected yet); extends shipped "
                 "3D companions + memory."},
    {"title": "Universe Remix — one-tap remix of any creation",
     "pitch": "Any Universe asset can be remixed into another medium "
              "(story→comic→song) with credit to the original creator.",
     "effort": "medium", "impact": "high", "risk": "medium",
     "evidence": "Seed idea (no model connected yet); uses Universe "
                 "Library + combiner core."},
    {"title": "Realistic Gody Expression Pack — talking-idle variants",
     "pitch": "Licensed realistic Gody portrait variants (idle, thinking, "
              "speaking, celebrating) for chat/talk/home, replacing CSS-only "
              "state cues. Needs owner pick + license check before shipping.",
     "effort": "low", "impact": "high", "risk": "medium",
     "evidence": "Seed idea (Dec 20 upgrade cycle); James directed realistic "
                 "Gody over 3D — expressions deepen that without a 3D model."},
    {"title": "Creator Streaks + Galaxy Badges",
     "pitch": "Creation streaks and collectible badges across makers, "
              "music and companions; weekly recap from Gody.",
     "effort": "medium", "impact": "high", "risk": "low",
     "evidence": "Seed idea (Dec 20 upgrade cycle); retention loop on top "
                 "of shipped makers + Universe Library."},
    {"title": "Universe Collections — themed galleries you can share",
     "pitch": "Group creations into shareable collections with a public "
              "gallery link; drives discovery without new infra.",
     "effort": "medium", "impact": "medium", "risk": "low",
     "evidence": "Seed idea (Dec 20 upgrade cycle); extends Universe "
                 "Library + share buttons already shipped."},
    {"title": "Gody Morning Briefing — your galaxy day at a glance",
     "pitch": "Opt-in daily briefing from realistic Gody: yesterday's "
              "creations, streak, new makers, one suggested creation. "
              "In-app first; email only if James approves sending.",
     "effort": "low", "impact": "high", "risk": "low",
     "evidence": "Seed idea (Dec 20 upgrade cycle 2); reuses notifications "
                 "+ Universe + streak data already shipped."},
    {"title": "Galaxy Radio — stations built from your Music Studio tracks",
     "pitch": "Personal radio stations mixing the user's generated songs "
              "with Jamendo stock by mood; shareable station links drive "
              "music-studio usage. Jamendo commercial gate still applies.",
     "effort": "medium", "impact": "high", "risk": "medium",
     "evidence": "Seed idea (Dec 20 upgrade cycle 2); Music Studio is live, "
                 "stations are curation + playback over existing tracks."},
    {"title": "Creator Storefronts — public seller pages for the Marketplace",
     "pitch": "User seller accounts with public storefront pages, replacing "
              "owner-only listings. Touches payments/payouts/tax, so it "
              "needs explicit owner approval before any build.",
     "effort": "high", "impact": "high", "risk": "high",
     "evidence": "Seed idea (Dec 20 upgrade cycle 2); FAQ + marketplace copy "
                 "already promise seller accounts in a later phase."},
    {"title": "Crypto Paper League — weekly paper-trading seasons",
     "pitch": "Seasonal paper-trading leaderboard with badges; no real "
              "money, pure engagement for the crypto agents.",
     "effort": "low", "impact": "medium", "risk": "low",
     "evidence": "Seed idea (no model connected yet); paper-only, fits "
                 "standing bounds."},
    {"title": "Weather-Reactive Galaxy — skies that match your day",
     "pitch": "Galaxy background + Gody greeting react to live local "
              "weather (OpenWeather already wired): storm nebula, "
              "sunrise gold, snow stars. Opt-in location only.",
     "effort": "low", "impact": "medium", "risk": "low",
     "evidence": "Seed idea (Dec 20 upgrade cycle 3); reuses shipped "
                 "weather provider + galaxy backgrounds."},
    {"title": "Story-to-Audiobook — one tap, full cast",
     "pitch": "Any story becomes a narrated audiobook with distinct "
              "character voices and chapter art, queued in background.",
     "effort": "medium", "impact": "high", "risk": "low",
     "evidence": "Seed idea (Dec 20 upgrade cycle 3); Story + Voice + "
                 "Audiobook studios already shipped separately."},
    {"title": "Companion Memory Timeline — your story together",
     "pitch": "A visual timeline of companion memories, creations and "
              "milestones users can revisit and share as a card.",
     "effort": "medium", "impact": "medium", "risk": "low",
     "evidence": "Seed idea (Dec 20 upgrade cycle 3); companion memory "
                 "already stored, this is presentation + sharing."},

    {"title": "Gody Fact-Check Mode — claims checked live",
     "pitch": "Gody checks factual claims against Wikipedia, Crossref "
              "and Semantic Scholar (Cycle 4 keyless tools) and cites "
              "sources inline before answering.",
     "effort": "low", "impact": "high", "risk": "low",
     "evidence": "Seed idea (Dec 20 upgrade cycle 4); keyless tools "
                 "already wired into research chain."},
    {"title": "Multilingual Companion Chat — translate in place",
     "pitch": "Companions reply in the user's language via MyMemory "
              "fallback + free LLM lanes, with grammar polish.",
     "effort": "medium", "impact": "medium", "risk": "low",
     "evidence": "Seed idea (Dec 20 upgrade cycle 4); MyMemory + "
                 "LanguageTool adapters shipped."},
    {"title": "Launch Kit Pro — full release pack from one creation",
     "pitch": "Extend Creator Launch Kit: QR + palette + promo calendar "
              "+ CC media + caption drafts + share card, saved to Universe.",
     "effort": "medium", "impact": "high", "risk": "low",
     "evidence": "Seed idea (Dec 20 cycle 5); Launch Kit v1 shipped on "
                 "free external tools launched through Magic of AI for a 1-credit launcher handoff (free at their official sites)."},
    {"title": "Companion Memory Journal — visible, editable memories",
     "pitch": "Companions keep a journal page of memory facts the user "
              "can view, pin, edit or delete; chat uses pinned facts first.",
     "effort": "medium", "impact": "high", "risk": "low",
     "evidence": "Seed idea (Dec 20 cycle 5); memory_facts + companion "
                 "memory already persist in sheet JSON."},
    {"title": "Character Pose Sheet Maker — 8-pose turnaround pack",
     "pitch": "Generate an 8-pose sheet (heroic/action/casting/seated...) "
              "in any style/effect/outfit, saved to Universe as one pack.",
     "effort": "medium", "impact": "medium", "risk": "low",
     "evidence": "Seed idea (Dec 20 cycle 5); pose/outfit/effect options "
                 "catalog shipped with prompt builder."},
    {"title": "Background-Remove Studio — cutouts for avatars",
     "pitch": "One-tap background removal for avatar/character art "
              "once remove.bg/Photoroom free keys are added.",
     "effort": "low", "impact": "medium", "risk": "low",
     "evidence": "Seed idea (Dec 20 upgrade cycle 4); adapters wired, "
                 "free keys pending James signup."},
)

_RESEARCH_QUERIES = (
    "trending AI creator apps features 2026",
    "new free AI models tools creators 2026",
    "AI video music story generation app trends competitors",
)


def _exa_configured() -> bool:
    from core.config import settings
    return bool((getattr(settings, "EXA_API_KEY", "") or "").strip())


def _exa_search(query: str, max_results: int = 5) -> list[dict]:
    """Exa search (free tier) — last live link in the chain. Only runs
    when EXA_API_KEY is configured; raises on failure for fallback."""
    import urllib.error
    import urllib.request

    from core.config import settings
    payload = json.dumps({"query": query[:500], "numResults": max_results,
                          "contents": {"text": {"maxCharacters": 600}}}).encode()
    req = urllib.request.Request(
        "https://api.exa.ai/search", data=payload, method="POST",
        headers={"x-api-key": settings.EXA_API_KEY,
                 "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        raise RuntimeError(f"Exa search failed: HTTP {exc.code}") from exc
    except urllib.error.URLError as exc:
        raise RuntimeError(f"Exa search failed: {exc}") from exc
    return [{"title": r.get("title", "") or "",
             "summary": (r.get("text") or "")[:600],
             "url": r.get("url", "") or "", "source": "exa"}
            for r in (data.get("results") or [])[:max_results]]


def research_chain(query: str, max_results: int = 5) -> tuple[list[dict], str, list[str]]:
    """Tavily → Jina → Serper → TinyFish/Exa/Linkup/You.com. Returns (findings,
    source_used, errors). No configured/failing source = ([], 'none',
    errors) — callers label gateway-only ideas honestly."""
    from . import jina_search, rd_agents, serper_search

    errors: list[str] = []
    chain = []
    if rd_agents.tavily_configured():
        chain.append(("tavily", rd_agents.tavily_search))
    if jina_search.jina_configured():
        chain.append(("jina", jina_search.jina_search))
    if serper_search.serper_configured():
        chain.append(("serper", serper_search.serper_search))
    from . import free_providers as _fp
    chain.extend(_fp.verified_search_chain())
    for name, fn in chain:
        try:
            findings = fn(query, max_results=max_results)
            if findings:
                for f in findings:
                    f.setdefault("source", name)
                return findings, name, errors
            errors.append(f"{name}: no results")
        except Exception as exc:  # noqa: BLE001 - fall through the chain
            errors.append(f"{name}: {exc}"[:200])
    return [], "none", errors


def recent_preferences(db: Session, limit: int = 10) -> list[dict]:
    """Owner idea choices recorded in the experience bank (newest first)."""
    rows = (db.query(m.ExperienceBankEntry)
            .filter(m.ExperienceBankEntry.source == "idea_agent")
            .order_by(m.ExperienceBankEntry.learned_at.desc())
            .limit(limit).all())
    return [{"title": r.title, "content": (r.content or "")[:300],
             "outcome": r.outcome or {}} for r in rows]


def record_preference(db: Session, owner: m.User, idea: dict,
                      decision: str) -> dict:
    """Preference learning: approved/rejected idea → experience bank."""
    from . import brain_learning
    title = str(idea.get("title") or "Untitled idea")[:200]
    entry = brain_learning.record_experience(
        db, owner, kind="lesson",
        title=f"Idea {decision}: {title}",
        content=(f"The owner {decision} Nova's idea '{title}' "
                 f"(pitch: {str(idea.get('pitch') or '')[:300]}; "
                 f"effort={idea.get('effort')}, impact={idea.get('impact')}, "
                 f"risk={idea.get('risk')}). Future ideas should "
                 + ("lean toward ideas like this." if decision == "approved"
                    else "avoid ideas like this unless the evidence is much stronger.")),
        source="idea_agent",
        outcome={"decision": decision, "idea_title": title,
                 "effort": idea.get("effort"), "impact": idea.get("impact"),
                 "risk": idea.get("risk")})
    db.commit()
    return {"experience_entry_id": str(entry.id), "decision": decision,
            "idea_title": title}


def _parse_ideas(text: str, count: int) -> list[dict]:
    """Parse the model's JSON idea array; fall back to one honest idea
    wrapping the raw text rather than faking structure."""
    match = re.search(r"\[.*\]", text or "", re.S)
    if match:
        try:
            raw = json.loads(match.group(0))
            ideas = []
            for item in raw if isinstance(raw, list) else []:
                if not isinstance(item, dict) or not item.get("title"):
                    continue
                ideas.append({
                    "title": str(item["title"])[:200],
                    "pitch": str(item.get("pitch") or "")[:1000],
                    "effort": str(item.get("effort") or "medium").lower()[:20],
                    "impact": str(item.get("impact") or "medium").lower()[:20],
                    "risk": str(item.get("risk") or "medium").lower()[:20],
                    "evidence": str(item.get("evidence") or "")[:1000],
                })
            if ideas:
                return ideas[:count]
        except (ValueError, TypeError):
            pass
    return [{"title": "Idea draft (unstructured model output)",
             "pitch": (text or "")[:1000], "effort": "medium",
             "impact": "medium", "risk": "medium",
             "evidence": "Model did not return structured JSON; raw draft kept."}][:count]


_SCORE = {"low": 1, "small": 1, "medium": 2, "high": 3, "large": 3}


def _rank(ideas: list[dict]) -> list[dict]:
    for idea in ideas:
        impact = _SCORE.get(idea["impact"], 2)
        effort = _SCORE.get(idea["effort"], 2)
        risk = _SCORE.get(idea["risk"], 2)
        idea["rank_score"] = round(impact * 2 - effort - risk * 0.5, 2)
    return sorted(ideas, key=lambda i: i["rank_score"], reverse=True)


def generate_ideas(db: Session, owner: m.User, topic: str = "",
                   count: int = DEFAULT_IDEAS_PER_RUN) -> dict:
    """One Nova run: research → ranked ideas → ApprovalItem per idea.

    Low-risk ideas (idea risk=low, no hard-bound signal) also get a
    staged Code Factory prototype task. Nothing is built, published,
    or spent here — building waits for owner approval of the idea.
    """
    from . import approvals, code_factory

    count = max(1, min(int(count or DEFAULT_IDEAS_PER_RUN), MAX_IDEAS_PER_RUN))
    query = (topic or "").strip() or _RESEARCH_QUERIES[0]
    findings, source, errors = research_chain(query)
    sources = [{"title": f.get("title", ""), "url": f.get("url", ""),
                "source": f.get("source", source)} for f in findings]
    prefs = recent_preferences(db)
    pref_text = "\n".join(f"- {p['title']}" for p in prefs) or "- (no past choices yet)"
    evidence_text = "\n".join(
        f"- {f.get('title')}: {str(f.get('summary') or '')[:250]} ({f.get('url')})"
        for f in findings) or "- (no live research source ran; use general knowledge and say so in evidence)"

    prompt = (
        f"You are {AGENT_NAME} for Magic of AI (Galaxy-themed AI creator app + "
        f"website; makers for movies/stories/music/comics/games/characters; "
        f"pricing $5/$10/$20/$50/$70/$100, Universe = all features, Multiverse = all features + most credits/lowest costs/highest caps, 7-day trial, no refunds, "
        f"free/cloud only).\n{risk_policy.POLICY_TEXT}\n"
        f"Research topic: {query}\nEvidence:\n{evidence_text}\n"
        f"Owner's past idea choices (learn from these):\n{pref_text}\n"
        f"Generate exactly {count} ranked new app/feature ideas that fit Magic "
        f"of AI and can be built with free/cloud tools. Reply with ONLY a JSON "
        f"array; each item: {{\"title\", \"pitch\", \"effort\" (low|medium|high), "
        f"\"impact\" (low|medium|high), \"risk\" (low|medium|high), "
        f"\"evidence\" (cite the research above or say general knowledge)}}."
    )
    try:
        text, provider, model = v11.real_text(db, owner, prompt)
        ideas = _rank(_parse_ideas(text, count))
    except Exception:
        # No AI text model connected (e.g. keyless local/test run):
        # Nova still brings first ideas — honest seed ideas, labelled
        # as such, still approval-gated like model-generated ones.
        provider, model = "seed", "nova-seed-ideas (no model connected)"
        ideas = _rank([dict(i) for i in _SEED_IDEAS[:count]])

    queued = []
    for idea in ideas:
        payload = {"action": "build_idea", "idea": idea, "sources": sources,
                   "research_source": source, "topic": query}
        classification = risk_policy.classify_action("idea", payload)
        # Low-risk prototype staging: a queued Code Factory task only.
        if idea["risk"] == "low":
            proto = code_factory.create_pipeline_task(
                db, owner, title=f"Prototype idea: {idea['title']}"[:255],
                description=(f"Staged prototype for Nova idea (pending owner "
                             f"approval of the idea itself). Pitch: {idea['pitch']}"))
            payload["prototype_coding_task_id"] = str(proto.id)
            payload["prototype_note"] = ("Staged Code Factory prototype task "
                                         "(queued, not applied/deployed).")
        item = approvals.create_approval(
            db, owner, title=f"Idea: {idea['title']}"[:255], kind="idea",
            detail=(f"{idea['pitch']}\nEffort {idea['effort']} · impact "
                    f"{idea['impact']} · risk {idea['risk']} · rank "
                    f"{idea['rank_score']}. Evidence: {idea['evidence']} "
                    f"Approve to queue a Builder build task; reject to discard "
                    f"(Nova learns from either choice).")[:2000],
            payload=payload, requested_by=ROLE_KEY,
            risk=idea["risk"] if idea["risk"] in ("low", "medium", "high") else "medium")
        queued.append({"idea": idea, "approval_item_id": str(item.id),
                       "risk_classification": classification,
                       "prototype_coding_task_id": payload.get("prototype_coding_task_id")})

    return {"agent": AGENT_NAME, "topic": query, "research_source": source,
            "research_errors": errors, "sources": sources,
            "provider": provider, "model": model,
            "ideas": queued,
            "note": ("Each idea waits as an ApprovalItem (kind=idea). Approve "
                     "queues a Builder build task; reject discards it and "
                     "records preference learning. Nothing built/published/spent.")}
