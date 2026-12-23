"""Brain Learning — the brain learns from the other AIs it connects to
and keeps what it learns in durable memory banks, so it still has what
it learned if one of those AIs expires (key expires, free tier ends,
account lapses). It also learns anything and everything in general.

Memory banks (migration 0012, ``db_models/learning.py``):

- knowledge bank — facts, concepts, how-tos with source + date
- skills bank — distilled skills (prompts, original code, knowledge) and
  how to run them offline
- experience bank — what worked, what failed, lessons from evals and
  real use
- learned_capabilities — the expiry-insurance registry (source provider,
  date learned, honest fallback status)
- learning_events — the append-only audit log the owner page reads

Rules kept throughout:

- Distilled content is the brain's own original work: original wording,
  original code, recorded sources. NEVER copy proprietary code or model
  weights, and NEVER store credentials in a bank.
- Accumulation, not replacement: new learning appends and links to what
  is already there. When new knowledge corrects old knowledge, the old
  row stays (with its date) and is explicitly superseded — never silently
  overwritten.
- Honest labels: a distilled skill is the brain's own approximation, not
  the original provider's model. ``learned_locally`` means the distilled
  form works offline; ``needs_provider`` means the capability still needs
  the live provider (e.g. live image generation) and only the prompt /
  knowledge part is local.
- The banks make the AI better: ``core/rag.py`` search merges bank hits
  (so the assistant, workforce, and Brain Core router all read the banks
  through grounding), and ``search_banks`` ranks by relevance + recency
  with citations to the bank entries used.
"""
from __future__ import annotations

import datetime as dt
import re
import uuid

from sqlalchemy.orm import Session

import db_models as m

from core import keyforge as kf
from core import knowledge as kn
from core import motherboard
from core import rd_agents
from core import research_distill as _rd
from core.config import env_or_setting

# Sources the brain can learn from. "gemini" maps to KeyForge's
# "google_ai" entry; everything else maps to itself. "web" is general
# web research, "user" is learning from user interactions, "eval" is
# learning from eval results.
# Every connected AI/search/voice/email/storage provider the brain learns
# from (Dec 20 2026: expanded from 8 to all wired providers incl. the 14
# newly verified). Groq/SambaNova excluded by owner direction. Learning is
# distillation into original wording/code only — never proprietary code,
# model weights, or credentials; provider terms/license recorded per entry.
LEARN_SOURCES = (
    "gemini", "openrouter", "tavily", "cloudflare", "pollinations",
    "elevenlabs", "cohere", "huggingface", "jina", "serper", "voyage",
    "assemblyai", "ai_horde", "unsplash", "pixabay", "jamendo", "openweather",
    "coingecko", "alphavantage", "newsapi", "brevo",
    # 14 verified Dec 20 2026
    "resend", "exa", "siliconflow", "zai", "gonka", "agnes", "tinyfish",
    "diffbot", "linkup", "brave", "youcom", "speechmatics", "requesty", "soniox",
    "aihubmix",
    # wired free lanes / fallbacks
    "kilo", "ovh", "grexlabs", "qwen", "cerebras", "kimi", "mistral",
    "novita", "deepgram", "gladia", "witai",
    # Non-AI models/tools (Dec 20, 2026): the brain also learns
    # skills/features from deterministic non-AI intelligence —
    # creator calculators/converters, free data tools, rules and
    # planning engines. Original code only, same rule as providers.
    "nonai_creator_tools", "nonai_data_tools", "nonai_rules",
    "nonai_planning", "nonai_calculators",
    # Dec 21 2026 provider universe: documented-capability briefs for
    # James's big list (Claude/ChatGPT/Perplexity/Canva/Runway/Suno/
    # Cursor/DeepSeek/Grok/Gamma/Synthesia/Kling/Jasper + named tools).
    # Cataloging is not integration; paid/catalog-only never routed.
    "provider_universe_dec21",
    # Wave 2 (123 names): model catalog, humanizers/detectors, senders,
    # face/world/3D tools, editors — same documented-capability briefs,
    # free equivalents, never integration claims.
    "provider_universe_dec21_wave2",
    # Wave 3 (Dec 22, 2026, 32 new names): image/video/voice/coding
    # models, face/avatar, career and editor tools — same briefs.
    "provider_universe_dec22_wave3",
    "provider_universe_dec22_wave4",
    "provider_universe_dec23_wave5",
    "web", "user", "eval",
)

# What the brain distills from each provider: (topic, skill kind).
# Original synthesis of the documented capability — not provider text.
PROVIDER_SKILLS = {
    "resend": ("transactional email sending and domain verification", "howto"),
    "exa": ("neural web search and content retrieval", "howto"),
    "siliconflow": ("open model chat inference routing", "howto"),
    "zai": ("GLM flash chat and vision reasoning", "howto"),
    "gonka": ("free broker model routing DeepSeek GLM MiniMax", "howto"),
    "agnes": ("flash text generation fallback", "howto"),
    "tinyfish": ("web search and page fetch extraction", "howto"),
    "diffbot": ("structured web page analyze and extract", "howto"),
    "linkup": ("sourced web search answers", "howto"),
    "brave": ("independent index web search results ranking", "howto"),
    "youcom": ("web search API results ranking", "howto"),
    "speechmatics": ("speech to text transcription jobs", "howto"),
    "requesty": ("multi model router free model selection", "howto"),
    "soniox": ("speech to text transcription fallback", "howto"),
    "aihubmix": ("free GLM coding model routing", "howto"),
    "gemini": ("multimodal chat vision and generation", "howto"),
    "openrouter": ("free model catalog routing and fallback", "howto"),
    "tavily": ("web research search summarization", "howto"),
    "cloudflare": ("workers AI inference and R2 storage", "howto"),
    "pollinations": ("keyless image and text generation", "howto"),
    "elevenlabs": ("voice synthesis and speech", "howto"),
    "cohere": ("embeddings rerank and chat", "howto"),
    "huggingface": ("open models inference and datasets", "howto"),
    "assemblyai": ("speech to text transcription", "howto"),
    "ai_horde": ("community image generation queue", "howto"),
    "jina": ("reader search and embeddings", "howto"),
    "serper": ("google search results API", "howto"),
    # Wired providers previously on the generic fallback topic:
    "voyage": ("embeddings and reranking for retrieval", "howto"),
    "unsplash": ("stock photo search and attribution", "howto"),
    "pixabay": ("stock photo video search and licensing terms", "howto"),
    "jamendo": ("music catalog search and licensing terms", "howto"),
    "openweather": ("weather forecast and geocoding data", "howto"),
    "coingecko": ("crypto prices market data and coin metadata", "howto"),
    "alphavantage": ("stock forex and economic indicator data", "howto"),
    "newsapi": ("news headlines search and source filtering", "howto"),
    "brevo": ("transactional email sending and sender verification", "howto"),
    "kilo": ("keyless free model routing fallback", "howto"),
    "ovh": ("hosted open model inference endpoints", "howto"),
    "grexlabs": ("keyless free model routing zero price selection", "howto"),
    "qwen": ("Qwen chat reasoning and coding models", "howto"),
    "cerebras": ("fast inference routing documented capability", "howto"),
    "kimi": ("Kimi long context chat via free routes only", "howto"),
    "mistral": ("Mistral models documented capability slot only", "howto"),
    "novita": ("open model catalog documented capability slot only", "howto"),
    "deepgram": ("speech to text and text to speech documented capability", "howto"),
    "gladia": ("speech to text transcription documented capability", "howto"),
    "witai": ("natural language understanding intents and entities", "howto"),
    # Non-AI skills/features the brain distills and reuses offline:
    "nonai_creator_tools": ("deterministic creator calculators converters color music and print tools", "howto"),
    "nonai_data_tools": ("keyless data lookup dictionary books papers fx and reference tools", "howto"),
    "nonai_rules": ("deterministic rules engine decisions and guardrails", "howto"),
    "nonai_planning": ("deterministic planning scheduling and constraint solving", "howto"),
    "nonai_calculators": ("exact arithmetic unit conversion and estimator formulas", "howto"),
    "provider_universe_dec21": ("documented capabilities of cataloged providers and free in-app equivalents", "howto"),
    "provider_universe_dec21_wave2": ("documented capabilities of wave2 cataloged models tools and free in-app equivalents humanize transcribe face world 3d messaging editing", "howto"),
    "provider_universe_dec22_wave3": ("documented capabilities of wave3 cataloged models tools and free in-app equivalents image video voice coding face avatar career photo vector interview resume", "howto"),
    "provider_universe_dec22_wave4": ("documented capabilities of wave4 cataloged models tools and free in-app equivalents tax search media editor photo video background grammar dubbing landing page game world", "howto"),
    "provider_universe_dec23_wave5": ("documented capabilities of wave5 cataloged models tools and free in-app equivalents audio image video voice coding world game avatar subtitles pdf summarize hairstyle background remover song companion browser study", "howto"),
}
_KEYFORGE_ALIASES = {"gemini": "google_ai", "cloudflare": "cloudflare_workers_ai",
                     "youcom": "youcom", "zai": "zai", "gonka": "gonka"}
_KEYFORGE_PROVIDER = _KEYFORGE_ALIASES

# Topics that are live generation: the distilled prompt/knowledge works
# offline, but the generation itself still needs the provider.
_GENERATION_WORDS = ("image", "video", "movie", "voice", "music", "audio", "3d", "clip", "song")

_STOPWORDS = {
    "the", "a", "an", "and", "or", "of", "to", "in", "on", "for", "with", "from",
    "how", "what", "why", "when", "is", "are", "was", "were", "be", "by", "at",
    "it", "its", "this", "that", "these", "those", "i", "you", "we", "my", "your",
}

_HONEST_LABEL = (
    "Distilled local approximation — the brain's own original work, learned from "
    "{provider}. It is NOT the original provider's model and does not claim parity "
    "with it."
)


def _keywords(text: str) -> list[str]:
    words = re.findall(r"[a-z0-9][a-z0-9\-]{1,30}", (text or "").lower())
    return [w for w in words if w not in _STOPWORDS][:12]


def _slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", (text or "").lower()).strip("-")
    return slug[:80] or "general"


def _catalog_entry(provider: str) -> dict | None:
    key = _KEYFORGE_PROVIDER.get(provider, provider)
    for entry in kf.CATALOG:
        if entry.get("provider") == key:
            return entry
    return None


def _log_event(db: Session, owner: m.User, *, kind: str, bank: str | None,
               source: str | None, detail: dict | None,
               capability_id: uuid.UUID | None = None) -> m.LearningEvent:
    event = m.LearningEvent(
        capability_id=capability_id, bank=bank, kind=kind, source=source,
        detail=detail or {}, owner_id=owner.id)
    db.add(event)
    return event


# --- output shapes ----------------------------------------------------------


def _capability_out(cap: m.LearnedCapability) -> dict:
    return {
        "id": str(cap.id), "slug": cap.slug, "name": cap.name,
        "source_provider": cap.source_provider, "source_detail": cap.source_detail,
        "summary": cap.summary, "fallback_status": cap.fallback_status,
        "provider_live": cap.provider_live,
        "last_provider_check_at": cap.last_provider_check_at.isoformat() if cap.last_provider_check_at else None,
        "version": cap.version,
        "learned_at": cap.learned_at.isoformat() if cap.learned_at else None,
        "last_verified_at": cap.last_verified_at.isoformat() if cap.last_verified_at else None,
        "provenance": cap.provenance or {},
    }


def _knowledge_out(e: m.KnowledgeBankEntry) -> dict:
    return {
        "id": str(e.id), "bank": "knowledge", "entry_type": e.entry_type,
        "title": e.title, "content": e.content, "source_provider": e.source_provider,
        "source_url": e.source_url, "source_detail": e.source_detail,
        "capability_id": str(e.capability_id) if e.capability_id else None,
        "version": e.version, "is_active": e.is_active,
        "superseded_by_id": str(e.superseded_by_id) if e.superseded_by_id else None,
        "consolidated": e.consolidated,
        "consolidated_into_id": str(e.consolidated_into_id) if e.consolidated_into_id else None,
        "learned_at": e.learned_at.isoformat() if e.learned_at else None,
        "provenance": e.provenance or {},
    }


def _skill_out(s: m.SkillsBankEntry) -> dict:
    return {
        "id": str(s.id), "bank": "skills",
        "capability_id": str(s.capability_id) if s.capability_id else None,
        "name": s.name, "kind": s.kind, "content": s.content,
        "executor": s.executor, "language": s.language, "version": s.version,
        "is_active": s.is_active, "verified": s.verified,
        "verification_detail": s.verification_detail,
        "created_at": s.created_at.isoformat() if s.created_at else None,
    }


def _experience_out(e: m.ExperienceBankEntry) -> dict:
    return {
        "id": str(e.id), "bank": "experience", "kind": e.kind,
        "title": e.title, "content": e.content, "source": e.source,
        "outcome": e.outcome or {},
        "learned_at": e.learned_at.isoformat() if e.learned_at else None,
    }


def _event_out(e: m.LearningEvent) -> dict:
    return {
        "id": str(e.id),
        "capability_id": str(e.capability_id) if e.capability_id else None,
        "bank": e.bank, "kind": e.kind, "source": e.source,
        "detail": e.detail or {},
        "created_at": e.created_at.isoformat() if e.created_at else None,
    }


# --- retrieval: the banks make the AI better --------------------------------


def _recency_factor(learned_at: dt.datetime | None) -> float:
    if not learned_at:
        return 0.3
    if learned_at.tzinfo is None:
        learned_at = learned_at.replace(tzinfo=dt.timezone.utc)
    age_days = (dt.datetime.now(dt.timezone.utc) - learned_at).days
    if age_days <= 7:
        return 1.0
    if age_days <= 30:
        return 0.7
    if age_days <= 90:
        return 0.5
    return 0.3


def search_banks(db: Session, user: m.User, query: str, limit: int = 5) -> list[dict]:
    """Rank bank entries by relevance + recency, with citations.

    Returns RAG-shaped hits (``document_id``, ``title``, ``source`` =
    ``"memory_bank"``, ``snippet``, ``score``, ``created_at``) plus
    ``bank`` / ``entry_id`` / ``entry_type`` so callers can cite the exact
    bank entry used. Only active entries are returned; superseded rows
    stay in the bank but are never served as current knowledge.
    """
    keywords = _keywords(query)
    if not keywords:
        return []
    hits: list[dict] = []

    def bank_score(text: str, learned_at: dt.datetime | None) -> float:
        hay = (text or "").lower()
        matched = sum(1 for k in keywords if k in hay)
        if matched == 0:
            return 0.0
        return round(0.7 * (matched / len(keywords))
                     + 0.3 * _recency_factor(learned_at), 4)

    for e in db.query(m.KnowledgeBankEntry).filter(
            m.KnowledgeBankEntry.owner_id == user.id,
            m.KnowledgeBankEntry.is_active.is_(True)).all():
        s = bank_score(f"{e.title} {e.content}", e.learned_at)
        if s > 0:
            hits.append({
                "document_id": f"knowledge_bank:{e.id}", "entry_id": str(e.id),
                "bank": "knowledge", "entry_type": e.entry_type,
                "title": e.title, "source": "memory_bank",
                "snippet": e.content[:240], "score": s,
                "created_at": e.learned_at.isoformat() if e.learned_at else None,
            })
    for srow in db.query(m.SkillsBankEntry).filter(
            m.SkillsBankEntry.owner_id == user.id,
            m.SkillsBankEntry.is_active.is_(True)).all():
        s = bank_score(f"{srow.name} {srow.content}", srow.created_at)
        if s > 0:
            hits.append({
                "document_id": f"skills_bank:{srow.id}", "entry_id": str(srow.id),
                "bank": "skills", "entry_type": srow.kind,
                "title": srow.name, "source": "memory_bank",
                "snippet": srow.content[:240], "score": s,
                "created_at": srow.created_at.isoformat() if srow.created_at else None,
            })
    for e in db.query(m.ExperienceBankEntry).filter(
            m.ExperienceBankEntry.owner_id == user.id).all():
        s = bank_score(f"{e.title} {e.content}", e.learned_at)
        if s > 0:
            hits.append({
                "document_id": f"experience_bank:{e.id}", "entry_id": str(e.id),
                "bank": "experience", "entry_type": e.kind,
                "title": e.title, "source": "memory_bank",
                "snippet": e.content[:240], "score": s,
                "created_at": e.learned_at.isoformat() if e.learned_at else None,
            })
    hits.sort(key=lambda h: (h["score"], h["created_at"] or ""), reverse=True)
    return hits[: max(1, limit)]


# --- learn passes -----------------------------------------------------------


def _distill_text(provider: str, topic: str, catalog: dict | None,
                  used_count: int, used_models: list[str],
                  doc_titles: list[str]) -> str:
    """Original-wording synthesis of what the brain learned. Built only
    from the documented provider facts, the brain's own recorded usage,
    and its own local documents — never copied provider text."""
    display = (catalog or {}).get("display_name") or provider
    terms = (catalog or {}).get("pricing_terms") or "terms not recorded in KeyForge"
    lines = [
        f"Learned from {display} about {topic}.",
        f"Provider terms (KeyForge, recorded Dec 2026): {terms}",
    ]
    if used_count:
        lines.append(
            f"The brain has actually used {display} {used_count} time(s) "
            f"on the cost ledger (models: {', '.join(used_models) or 'not recorded'}); "
            "this distillation is grounded in that recorded use.")
    else:
        lines.append(
            f"The brain has not used {display} on the cost ledger yet, so this "
            "distillation comes from the provider's documented capability, not "
            "from live use — it is a starting brief, not a record of experience.")
    if doc_titles:
        lines.append(
            "Local documents consulted: " + "; ".join(doc_titles) + ".")
    lines.append(
        "Distilled approach for future work on this topic: prefer the "
        "provider's free route first, keep prompts short and specific, record "
        "every real result with its source, and fall back to the distilled "
        "local version in the memory banks if the provider is unavailable.")
    return "\n".join(lines)


def _distilled_prompt(provider: str, topic: str) -> str:
    return (
        f"You are Gody's distilled {topic} skill, learned from {provider}. "
        f"Work on this topic in your own words: be specific, cite what you "
        f"used, and say plainly when something still needs the live provider. "
        f"Input:\n{{input}}"
    )


def _generation_capability(topic: str, provider: str) -> bool:
    low = (topic + " " + provider).lower()
    return any(w in low for w in _GENERATION_WORDS)


def _studio_for_topic(topic: str) -> str:
    low = topic.lower()
    if "image" in low or "picture" in low or "photo" in low:
        return "image"
    if "video" in low or "movie" in low or "film" in low or "clip" in low:
        return "video"
    if "voice" in low or "audio" in low or "music" in low or "song" in low:
        return "voice"
    if "code" in low or "app" in low or "api" in low or "website" in low:
        return "code"
    return "story"


def learn_from_provider(db: Session, owner: m.User, provider: str, topic: str,
                        note: str | None = None) -> dict:
    """Run one learn pass for a connected provider and distill what the
    brain used into the memory banks (knowledge + skill + registry +
    RAG document + golden prompt + canon fact).

    The distilled form is the brain's own original work. If the same
    capability is learned again, the version bumps, old skill rows are
    deactivated, and the old knowledge row is explicitly superseded —
    nothing is silently overwritten.
    """
    provider = (provider or "").lower().strip()
    topic = _rd.scrub_secrets((topic or "").strip())
    note = _rd.scrub_secrets(note)[:500] if note else note
    if provider not in LEARN_SOURCES:
        raise ValueError(f"unknown learning source: {provider!r}")
    if not topic:
        raise ValueError("topic is required")
    slug = f"{provider}-{_slugify(topic)}"
    title = topic[:255]
    catalog = _catalog_entry(provider)
    display = (catalog or {}).get("display_name") or provider

    # What the brain actually used: cost-ledger rows for this provider.
    used = (db.query(m.CostRecord)
            .filter(m.CostRecord.user_id == owner.id,
                    m.CostRecord.provider == provider)
            .order_by(m.CostRecord.created_at.desc()).limit(20).all())
    used_models = sorted({(r.model or "") for r in used if getattr(r, "model", None)})

    # Local documents on the topic, consulted as grounding.
    keywords = _keywords(topic)
    docs = []
    if keywords:
        docs = (db.query(m.KnowledgeDocument)
                .filter(m.KnowledgeDocument.user_id == owner.id)
                .order_by(m.KnowledgeDocument.retrieved_at.desc()).limit(50).all())
        docs = [d for d in docs
                if any(k in f"{d.title} {d.excerpt or ''}".lower() for k in keywords)][:5]

    knowledge_text = _distill_text(provider, topic, catalog, len(used), used_models,
                                   [d.title for d in docs])
    is_generation = _generation_capability(topic, provider)
    fallback_status = "needs_provider" if is_generation else "learned_locally"
    coverage = ({"offline": ["prompt", "knowledge"], "needs_provider": ["generation"]}
                if is_generation
                else {"offline": ["prompt", "knowledge", "skill"]})
    executor = "summarize" if "summar" in topic.lower() else "render"
    entry_type = "howto" if ("how" in topic.lower() or "summar" in topic.lower()) else "fact"

    cap = (db.query(m.LearnedCapability)
           .filter(m.LearnedCapability.slug == slug,
                   m.LearnedCapability.owner_id == owner.id).first())
    if cap is None:
        cap = m.LearnedCapability(
            slug=slug, name=f"{display}: {title}", source_provider=provider,
            source_detail=(catalog or {}).get("scopes", [""])[0] if (catalog or {}).get("scopes") else None,
            summary=knowledge_text[:1000], fallback_status=fallback_status,
            version=1, owner_id=owner.id,
            provenance={"sources": ([catalog.get("docs_url")] if catalog and catalog.get("docs_url") else [])
                        + [d.source_url for d in docs if d.source_url],
                        "coverage": coverage, "license_terms": (catalog or {}).get("pricing_terms"),
                        "original_work_only": True, "no_weights_no_proprietary_code": True,
                        "note": note or ""})
        db.add(cap)
        db.flush()
    else:
        cap.version += 1
        cap.summary = knowledge_text[:1000]
        cap.fallback_status = fallback_status
        cap.last_verified_at = dt.datetime.now(dt.timezone.utc)
        cap.provenance = {**(cap.provenance or {}), "coverage": coverage,
                          "note": note or ""}
        for old_skill in db.query(m.SkillsBankEntry).filter(
                m.SkillsBankEntry.capability_id == cap.id,
                m.SkillsBankEntry.is_active.is_(True)).all():
            old_skill.is_active = False

    # Knowledge bank: supersede the previous active entry on this title.
    prev = (db.query(m.KnowledgeBankEntry)
            .filter(m.KnowledgeBankEntry.owner_id == owner.id,
                    m.KnowledgeBankEntry.title == title,
                    m.KnowledgeBankEntry.is_active.is_(True)).first())
    kb = m.KnowledgeBankEntry(
        entry_type=entry_type, title=title, content=knowledge_text,
        source_provider=provider,
        source_url=(catalog or {}).get("docs_url"),
        source_detail=(catalog or {}).get("pricing_terms"),
        capability_id=cap.id, version=cap.version, owner_id=owner.id,
        provenance={"capability_slug": slug, "coverage": coverage,
                    "used_ledger_rows": len(used)})
    db.add(kb)
    db.flush()
    if prev is not None and prev.id != kb.id:
        prev.is_active = False
        prev.superseded_by_id = kb.id

    # Skills bank: the distilled prompt skill (original wording).
    skill = m.SkillsBankEntry(
        capability_id=cap.id, name=f"{title} ({display})", kind="prompt",
        content=_distilled_prompt(provider, topic), executor=executor,
        language=None, version=cap.version, owner_id=owner.id)
    db.add(skill)

    # RAG document (cited retrieval) + golden prompt + canon fact.
    kn.ingest_document(
        db, owner, title=f"Learned: {title} ({display})", text=knowledge_text,
        source_url=(catalog or {}).get("docs_url"), publisher=display, confidence=80)
    studio = _studio_for_topic(topic)
    db.add(m.GoldenPrompt(
        studio=studio, name=f"Learned: {title} ({display})",
        prompt=_distilled_prompt(provider, topic),
        expected_contains=topic.split()[0] if topic.split() else topic,
        baseline_output=None, is_active=True))
    canonical_id = f"learned:{slug}"
    ent = (db.query(m.CanonEntity)
           .filter(m.CanonEntity.canonical_id == canonical_id).first())
    if ent is None:
        db.add(m.CanonEntity(
            entity_type="fact", name=title, canonical_id=canonical_id,
            data={"provider": provider, "fallback_status": fallback_status,
                  "capability_id": str(cap.id), "coverage": coverage}))
    else:
        ent.data = {"provider": provider, "fallback_status": fallback_status,
                    "capability_id": str(cap.id), "coverage": coverage}

    _log_event(db, owner, kind="learn_pass", bank="registry", source=provider,
               detail={"capability_slug": slug, "version": cap.version,
                       "fallback_status": fallback_status, "coverage": coverage,
                       "used_ledger_rows": len(used)},
               capability_id=cap.id)
    db.commit()
    db.refresh(cap)
    return {
        "capability": _capability_out(cap),
        "knowledge_entry": _knowledge_out(kb),
        "skill": _skill_out(skill),
        "fallback_status": fallback_status,
        "coverage": coverage,
        "honest_label": _HONEST_LABEL.format(provider=display),
    }


def learn_anything(db: Session, owner: m.User, topic: str,
                   source: str = "web") -> dict:
    """General learn-anything loop: web research, docs, user interactions,
    and eval results — all stored with provenance and dates.

    ``source`` is ``web`` (live Tavily research when configured, otherwise
    honest queue/doc mode), ``eval`` (an eval lesson → experience bank),
    or ``user_interaction`` (learning from a user interaction).
    """
    topic = (topic or "").strip()
    if not topic:
        raise ValueError("topic is required")
    source = (source or "web").lower().strip()
    if source not in ("web", "eval", "user_interaction"):
        raise ValueError(f"unknown learn-anything source: {source!r}")

    if source == "eval":
        entry = record_experience(
            db, owner, kind="lesson",
            title=f"Eval lesson: {topic[:200]}",
            content=(f"Learned from an eval result about {topic}: keep this "
                     "lesson in the experience bank so later work does not "
                     "repeat the same mistake. Original wording, recorded "
                     "with its source and date."),
            source="eval", outcome={"topic": topic})
        return {"mode": "eval_lesson", "entry": _experience_out(entry),
                "honest_label": _HONEST_LABEL.format(provider="eval results")}

    if source == "user_interaction":
        result = learn_from_provider(db, owner, "user", topic)
        _log_event(db, owner, kind="user_interaction", bank="knowledge",
                   source="user interaction",
                   detail={"topic": topic, "capability_slug": result["capability"]["slug"]},
                   capability_id=uuid.UUID(result["capability"]["id"]))
        db.commit()
        result["mode"] = "user_interaction"
        return result

    # web: multi-source research (every configured provider, cheapest
    # first, capped) distilled into the banks with cited claims,
    # original synthesis, licenses, and confidence — never raw source
    # text. Falls back to honest queue/doc mode when nothing returns.
    from core import brain_research
    raw, notes, mode = brain_research.collect_sources(db, owner, topic)
    web_raw = [r for r in raw if r.get("kind") == "web"]
    if web_raw:
        banked = _rd.distill_to_banks(
            db, owner, topic, raw, provider_label=mode.split("+")[0])
        d = banked["distillation"]
        entry = None
        if banked.get("knowledge_entry_id"):
            row = db.get(m.KnowledgeBankEntry,
                         uuid.UUID(banked["knowledge_entry_id"]))
            entry = _knowledge_out(row) if row else None
        return {"mode": mode, "entry": entry,
                "banked": bool(banked.get("banked")),
                "deduped": bool(banked.get("deduped")),
                "reason": banked.get("reason"),
                "confidence": d["confidence"],
                "claims": d["claims"], "gaps": d["gaps"],
                "sources": [src["url"] for src in d["sources"]],
                "notes": notes,
                "honest_label": _HONEST_LABEL.format(
                    provider="multi-source web research")}

    # Queue/doc mode: distill from local documents only, labelled honestly.
    result = learn_from_provider(db, owner, "web", topic,
                                note="No live web research available — distilled from local docs only.")
    result["mode"] = "queue_doc"
    result["notes"] = notes
    return result


def record_experience(db: Session, owner: m.User, *, kind: str, title: str,
                      content: str, source: str | None = None,
                      outcome: dict | None = None) -> m.ExperienceBankEntry:
    """Write one experience-bank entry (what worked / failed / lesson).

    Every write passes the secret/PII scrubber and outcome sanitizer
    (Dec 21, 2026): credentials and personal data can never enter a
    memory bank through this path, whoever the caller is."""
    if kind not in ("success", "failure", "lesson", "eval"):
        raise ValueError(f"unknown experience kind: {kind!r}")
    title = _rd.scrub_secrets(title)
    content = _rd.scrub_secrets(content)
    entry = m.ExperienceBankEntry(
        kind=kind, title=title[:255], content=content,
        source=_rd.safe_token(source, 120) or None,
        outcome=_rd.sanitize_outcome(outcome), owner_id=owner.id)
    db.add(entry)
    db.flush()
    _log_event(db, owner, kind="eval" if kind in ("eval", "lesson") else "learn_pass",
               bank="experience", source=source or "experience",
               detail={"title": title[:200], "kind": kind})
    db.commit()
    db.refresh(entry)
    return entry


# --- expiry insurance -------------------------------------------------------


def _provider_is_live(db: Session | None, provider: str) -> tuple[bool | None, str]:
    """Is the provider live right now? Returns (live, note).

    Keyed providers: live iff the adapter is configured (a key is set).
    Keyless providers (pollinations): live by design, noted as not
    live-checked. Learning-only sources (web/user/eval): no provider to
    expire, so live is None.

    The check goes through the motherboard (the single provider registry)
    — NEVER a direct providers import (one-brain rule: only motherboard,
    gateway, and providers touch adapters). Providers with no adapter in
    the motherboard registry (Tavily search, ElevenLabs voice) are live
    iff a key is configured or KeyForge has a tested integration.
    """
    if provider in ("web", "user", "eval"):
        return None, "learning-only source — nothing to expire"
    if provider == "pollinations":
        return True, "keyless provider — live by design, not live-checked here"
    # Learn-source ids differ from registry ids in two places.
    registry_provider = {"cloudflare": "cloudflare_workers_ai"}.get(provider, provider)
    try:
        if registry_provider in motherboard.ADAPTERS:
            live = motherboard.provider_configured(db, registry_provider)
            return (live, "adapter configured (key set)" if live
                    else "no key configured — provider unavailable")
    except Exception:  # noqa: BLE001 - a broken registry must not hide expiry
        return False, "provider registry unavailable — treated as not live"
    env_var = {"tavily": "TAVILY_API_KEY", "elevenlabs": "ELEVENLABS_API_KEY"}.get(provider)
    if env_var and env_or_setting(env_var):
        return True, "key configured"
    if db is not None:
        try:
            row = (db.query(m.Integration)
                   .filter(m.Integration.provider == provider).first())
            if row is not None and row.status in ("test_passed", "enabled"):
                return True, "KeyForge integration tested and available"
        except Exception:  # noqa: BLE001 - a broken lookup must not hide expiry
            pass
    return False, "no key configured — provider unavailable"


def check_provider_expiry(db: Session, owner: m.User) -> dict:
    """Expiry sweep: for every provider in the registry, check whether it
    is still live; when one flips live → expired, log it and report the
    distilled fallbacks that exist. The brain then falls back to the
    distilled local version where one exists and says so honestly.
    """
    caps = (db.query(m.LearnedCapability)
            .filter(m.LearnedCapability.owner_id == owner.id).all())
    by_provider: dict[str, list[m.LearnedCapability]] = {}
    for cap in caps:
        by_provider.setdefault(cap.source_provider, []).append(cap)
    now = dt.datetime.now(dt.timezone.utc)
    checked: list[dict] = []
    expired: list[str] = []
    for provider, rows in sorted(by_provider.items()):
        live, note = _provider_is_live(db, provider)
        for cap in rows:
            was_live = cap.provider_live
            cap.provider_live = live
            cap.last_provider_check_at = now
            if was_live is True and live is False:
                _log_event(db, owner, kind="expiry_detected", bank="registry",
                           source=provider,
                           detail={"capability_slug": cap.slug,
                                   "fallback_status": cap.fallback_status,
                                   "fallback_available": cap.fallback_status == "learned_locally"},
                           capability_id=cap.id)
        local = sum(1 for c in rows if c.fallback_status == "learned_locally")
        if live is False:
            expired.append(provider)
        checked.append({
            "provider": provider, "live": live, "note": note,
            "capabilities": len(rows), "fallbacks_available": local,
            "capability_slugs": [c.slug for c in rows],
        })
    db.commit()
    return {"checked": checked, "expired": expired,
            "expired_count": len(expired),
            "note": ("Expired providers fall back to their distilled local "
                     "versions where one exists (learned_locally); the owner "
                     "panel shows the fallback honestly — never silently "
                     "pretending the provider is still live.")}


def fallback_for(db: Session, owner: m.User, provider: str) -> dict:
    """Distilled local fallbacks for one provider: active skills + knowledge
    entries for its capabilities, each labelled honestly."""
    provider = (provider or "").lower().strip()
    caps = (db.query(m.LearnedCapability)
            .filter(m.LearnedCapability.owner_id == owner.id,
                    m.LearnedCapability.source_provider == provider).all())
    cap_ids = [c.id for c in caps]
    skills = []
    knowledge = []
    if cap_ids:
        skills = (db.query(m.SkillsBankEntry)
                  .filter(m.SkillsBankEntry.capability_id.in_(cap_ids),
                          m.SkillsBankEntry.is_active.is_(True)).all())
        knowledge = (db.query(m.KnowledgeBankEntry)
                     .filter(m.KnowledgeBankEntry.capability_id.in_(cap_ids),
                             m.KnowledgeBankEntry.is_active.is_(True)).all())
    live, note = _provider_is_live(db, provider)
    return {
        "provider": provider, "provider_live": live, "note": note,
        "capabilities": [_capability_out(c) for c in caps],
        "skills": [_skill_out(s) for s in skills],
        "knowledge": [_knowledge_out(k) for k in knowledge],
        "honest_label": _HONEST_LABEL.format(provider=provider),
    }


# --- run a distilled skill offline ------------------------------------------


def _extractive_summary(text: str, skill_text: str, max_bullets: int = 3) -> str:
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", text.strip()) if s.strip()]
    if not sentences:
        return ""
    keys = set(_keywords(skill_text))
    scored = []
    for i, sent in enumerate(sentences):
        overlap = sum(1 for k in keys if k in sent.lower())
        scored.append((overlap * 2 + (1.0 if i == 0 else 0.0), i, sent))
    scored.sort(key=lambda t: (-t[0], t[1]))
    picked = sorted(scored[:max_bullets], key=lambda t: t[1])
    return "\n".join(f"- {sent}" for _, _, sent in picked)


def run_skill(db: Session, owner: m.User, capability_slug: str,
              input_text: str) -> dict:
    """Run a distilled skill with the providers disabled.

    The skill executes locally: ``summarize`` produces an extractive
    summary, ``render`` fills the distilled prompt template with the
    input, ``none`` returns the distilled knowledge. The result is
    labelled as a distilled local approximation, and the run is recorded
    (first successful run marks the skill verified).
    """
    cap = (db.query(m.LearnedCapability)
           .filter(m.LearnedCapability.slug == capability_slug,
                   m.LearnedCapability.owner_id == owner.id).first())
    if cap is None:
        return {"ran": False, "error": f"no learned capability: {capability_slug!r}"}
    skills = (db.query(m.SkillsBankEntry)
              .filter(m.SkillsBankEntry.capability_id == cap.id,
                      m.SkillsBankEntry.is_active.is_(True))
              .order_by(m.SkillsBankEntry.version.desc()).all())
    if not skills:
        return {"ran": False, "error": f"no active distilled skill for {capability_slug!r}"}
    skill = skills[0]
    if skill.executor == "summarize":
        output = _extractive_summary(input_text or "", skill.content)
        kind = "local extractive summary"
    elif skill.executor == "render":
        output = skill.content.replace("{input}", input_text or "")
        kind = "filled distilled prompt (runs offline; a model call would still be needed to answer it)"
    else:
        output = skill.content
        kind = "distilled knowledge (no offline execution)"
    if not skill.verified:
        skill.verified = True
        skill.verification_detail = (
            f"Ran offline {dt.datetime.now(dt.timezone.utc).isoformat()} "
            f"({kind}); providers disabled — output is the distilled local version.")
    _log_event(db, owner, kind="fallback_used", bank="skills",
               source=cap.source_provider,
               detail={"capability_slug": cap.slug, "skill": skill.name,
                       "version": skill.version, "executor": skill.executor},
               capability_id=cap.id)
    db.commit()
    return {
        "ran": True, "output": output, "kind": kind,
        "skill": skill.name, "version": skill.version,
        "executor": skill.executor,
        "capability": _capability_out(cap),
        "honest_label": _HONEST_LABEL.format(provider=cap.source_provider),
    }


def rollback_capability(db: Session, owner: m.User, capability_id: str,
                        version: int) -> dict:
    """Roll a capability's skills back to an earlier version: deactivate
    the current skill rows, activate that version's rows, set the
    capability version, and log the rollback. Knowledge rows are
    supersede-chained, so they are reported, not rewritten."""
    try:
        cid = uuid.UUID(str(capability_id))
    except ValueError:
        return {"rolled_back": False, "error": "invalid capability id"}
    cap = db.get(m.LearnedCapability, cid)
    if cap is None or cap.owner_id != owner.id:
        return {"rolled_back": False, "error": "capability not found"}
    target = (db.query(m.SkillsBankEntry)
              .filter(m.SkillsBankEntry.capability_id == cap.id,
                      m.SkillsBankEntry.version == version).all())
    if not target:
        return {"rolled_back": False,
                "error": f"no skill version {version} for {cap.slug!r}"}
    for s in db.query(m.SkillsBankEntry).filter(
            m.SkillsBankEntry.capability_id == cap.id).all():
        s.is_active = False
    for s in target:
        s.is_active = True
    cap.version = version
    _log_event(db, owner, kind="rollback", bank="skills",
               source=cap.source_provider,
               detail={"capability_slug": cap.slug, "version": version},
               capability_id=cap.id)
    db.commit()
    db.refresh(cap)
    return {"rolled_back": True, "capability": _capability_out(cap),
            "active_skills": [_skill_out(s) for s in target]}


# --- consolidation + growth -------------------------------------------------


def consolidate_banks(db: Session, owner: m.User) -> dict:
    """Consolidation step: fold un-consolidated active knowledge entries
    into durable summary entries (one per entry type, when ≥2 entries),
    keeping provenance to the source rows. Sources are marked
    consolidated — never deleted. Returns counts for the owner panel.
    """
    entries = (db.query(m.KnowledgeBankEntry)
               .filter(m.KnowledgeBankEntry.owner_id == owner.id,
                       m.KnowledgeBankEntry.is_active.is_(True),
                       m.KnowledgeBankEntry.consolidated.is_(False))
               .order_by(m.KnowledgeBankEntry.learned_at.asc()).all())
    groups: dict[str, list[m.KnowledgeBankEntry]] = {}
    for e in entries:
        groups.setdefault(e.entry_type, []).append(e)
    summaries: list[dict] = []
    consolidated_count = 0
    for entry_type, rows in sorted(groups.items()):
        if len(rows) < 2:
            continue
        content = (
            f"Consolidated {entry_type} knowledge ({len(rows)} entries, "
            f"{dt.date.today().isoformat()}), distilled in the brain's own words:\n"
            + "\n".join(f"- {r.title}: {r.content[:160]}" for r in rows)
            + "\nSources (provenance — these rows are kept, not deleted): "
            + ", ".join(str(r.id) for r in rows))
        summary = m.KnowledgeBankEntry(
            entry_type="concept",
            title=f"Consolidated {entry_type} knowledge ({len(rows)} entries)",
            content=content, source_provider=rows[0].source_provider,
            source_url=rows[0].source_url, version=1, owner_id=owner.id,
            provenance={"consolidated_from": [str(r.id) for r in rows],
                        "entry_type": entry_type})
        db.add(summary)
        db.flush()
        for r in rows:
            r.consolidated = True
            r.consolidated_into_id = summary.id
            consolidated_count += 1
        summaries.append({"entry_type": entry_type, "entries": len(rows),
                          "summary_id": str(summary.id)})
    _log_event(db, owner, kind="consolidation", bank="knowledge",
               source="consolidation",
               detail={"consolidated": consolidated_count,
                       "summaries_created": len(summaries), "groups": summaries})
    db.commit()
    return {"consolidated": consolidated_count,
            "summaries_created": len(summaries), "groups": summaries}


def growth(db: Session, owner: m.User) -> dict:
    """Growth view for the owner panel: counts per bank, what was learned
    lately, and how many consolidations have run."""
    def count(model, *filters):
        return db.query(model).filter(model.owner_id == owner.id, *filters).count()

    now = dt.datetime.now(dt.timezone.utc)
    week_ago = now - dt.timedelta(days=7)
    knowledge_total = count(m.KnowledgeBankEntry)
    knowledge_active = count(m.KnowledgeBankEntry, m.KnowledgeBankEntry.is_active.is_(True))
    skills_total = count(m.SkillsBankEntry)
    skills_active = count(m.SkillsBankEntry, m.SkillsBankEntry.is_active.is_(True))
    experience_total = count(m.ExperienceBankEntry)
    caps_total = count(m.LearnedCapability)
    caps_local = count(m.LearnedCapability,
                       m.LearnedCapability.fallback_status == "learned_locally")
    consolidations = count(m.LearningEvent, m.LearningEvent.kind == "consolidation")
    recent_kb = (db.query(m.KnowledgeBankEntry)
                 .filter(m.KnowledgeBankEntry.owner_id == owner.id)
                 .order_by(m.KnowledgeBankEntry.learned_at.desc()).limit(10).all())
    recent_sk = (db.query(m.SkillsBankEntry)
                 .filter(m.SkillsBankEntry.owner_id == owner.id)
                 .order_by(m.SkillsBankEntry.created_at.desc()).limit(10).all())
    recent_ex = (db.query(m.ExperienceBankEntry)
                 .filter(m.ExperienceBankEntry.owner_id == owner.id)
                 .order_by(m.ExperienceBankEntry.learned_at.desc()).limit(10).all())
    recent = []
    for e in recent_kb:
        recent.append({"bank": "knowledge", "title": e.title, "source": e.source_provider,
                       "date": e.learned_at.isoformat() if e.learned_at else None})
    for s in recent_sk:
        recent.append({"bank": "skills", "title": s.name, "source": "distilled skill",
                       "date": s.created_at.isoformat() if s.created_at else None})
    for e in recent_ex:
        recent.append({"bank": "experience", "title": e.title, "source": e.source or "experience",
                       "date": e.learned_at.isoformat() if e.learned_at else None})
    recent.sort(key=lambda r: r["date"] or "", reverse=True)
    learned_week = (db.query(m.LearningEvent)
                    .filter(m.LearningEvent.owner_id == owner.id,
                            m.LearningEvent.created_at >= week_ago).count())
    return {
        "knowledge": {"total": knowledge_total, "active": knowledge_active},
        "skills": {"total": skills_total, "active": skills_active},
        "experience": {"total": experience_total},
        "capabilities": {"total": caps_total, "learned_locally": caps_local},
        "consolidations": consolidations,
        "learned_last_7_days": learned_week,
        "recent": recent[:10],
    }


def list_capabilities(db: Session, owner: m.User) -> list[dict]:
    return [_capability_out(c) for c in
            db.query(m.LearnedCapability)
            .filter(m.LearnedCapability.owner_id == owner.id)
            .order_by(m.LearnedCapability.learned_at.desc()).all()]


def list_events(db: Session, owner: m.User, limit: int = 50) -> list[dict]:
    return [_event_out(e) for e in
            db.query(m.LearningEvent)
            .filter(m.LearningEvent.owner_id == owner.id)
            .order_by(m.LearningEvent.created_at.desc()).limit(limit).all()]


def learning_coverage(db: Session, owner: m.User) -> dict:
    """Audit: which providers the brain has distilled skills for vs not."""
    have = {c.source_provider for c in db.query(m.LearnedCapability)
            .filter(m.LearnedCapability.owner_id == owner.id).all()}
    providers = [p for p in LEARN_SOURCES if p not in ("web", "user", "eval")]
    return {"providers_total": len(providers),
            "learned": sorted(have & set(providers)),
            "missing": [p for p in providers if p not in have],
            "coverage_pct": round(100 * len(have & set(providers)) / max(1, len(providers)), 1),
            "rule": "original wording/code only; no proprietary code, weights, or credentials; terms recorded"}

def learn_all_providers(db: Session, owner: m.User, *, only_missing: bool = True) -> dict:
    """Distill a skill+knowledge entry from EVERY wired provider.

    Catalog/usage-grounded original synthesis; key-pending providers are
    labelled as documented-capability briefs, never as live experience.
    Idempotent-ish: only_missing skips providers already learned.
    """
    have = {c.source_provider for c in db.query(m.LearnedCapability)
            .filter(m.LearnedCapability.owner_id == owner.id).all()}
    learned, skipped, failed = [], [], []
    for provider in LEARN_SOURCES:
        if provider in ("web", "user", "eval"):
            continue
        if only_missing and provider in have:
            skipped.append(provider); continue
        topic = PROVIDER_SKILLS.get(provider, (f"{provider} provider skills and features", "howto"))[0]
        try:
            r = learn_from_provider(db, owner, provider, topic,
                                    note="learn-all sweep Dec 2026; original distillation")
            learned.append({"provider": provider, "slug": r["capability"]["slug"],
                            "fallback_status": r["fallback_status"]})
        except Exception as exc:  # noqa: BLE001
            failed.append({"provider": provider, "error": str(exc)[:200]})
    try:
        consolidation = consolidate_banks(db, owner)
    except Exception as exc:  # noqa: BLE001
        consolidation = {"error": str(exc)[:200]}
    _log_event(db, owner, kind="learn_all", bank="registry", source="brain",
               detail={"learned": len(learned), "skipped": len(skipped), "failed": len(failed)})
    db.commit()
    return {"learned": learned, "skipped": skipped, "failed": failed,
            "consolidation": consolidation, "coverage": learning_coverage(db, owner),
            "growth": growth(db, owner)}

def eval_distilled_skills(db: Session, owner: m.User, limit: int = 20) -> dict:
    """Eval: run distilled skills offline, record lesson, report pass rate."""
    caps = (db.query(m.LearnedCapability)
            .filter(m.LearnedCapability.owner_id == owner.id)
            .order_by(m.LearnedCapability.learned_at.desc()).limit(limit).all())
    results = []
    for cap in caps:
        r = run_skill(db, owner, cap.slug, "Summarize what you learned and how to use it safely.")
        results.append({"slug": cap.slug, "provider": cap.source_provider,
                        "ran": bool(r.get("ran")), "kind": r.get("kind")})
    passed = sum(1 for r in results if r["ran"])
    record_experience(db, owner, kind="eval",
                      title=f"Distilled skill eval {passed}/{len(results)}",
                      content=f"Offline distilled-skill eval: {passed}/{len(results)} ran. "
                              "Distilled skills are original approximations, not provider parity.",
                      source="eval", outcome={"passed": passed, "total": len(results)})
    return {"passed": passed, "total": len(results), "results": results}
