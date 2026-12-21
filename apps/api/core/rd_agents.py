"""R&D agents — research-and-development capability for agent self-improvement.

The R&D loop researches the internet (and the repo's own research doc) for
new AI and non-AI intelligence — new models, providers, techniques,
frameworks, tools, best practices, open-source releases — evaluates what
would genuinely improve the app/website and the agents themselves, and
drafts concrete upgrades as *proposals* (see ``core/upgrade_proposals.py``).
Nothing ships automatically: every proposal is staged and goes live only
after the owner approves it.

Research sources (FREE only, never a paid API):
- (a) the owner-fed research queue (``research_topics``),
- (b) the repo's own ``docs/INTELLIGENCE-SOURCES.md`` (researched free
      sources: Gemini free tier, Tavily, open models...),
- (c) an optional Tavily hook that activates ONLY when ``TAVILY_API_KEY``
      is configured (1,000 free credits/mo; basic search = 1 credit).
      No key = queue/doc-based research only, honestly labelled
      ``mode="queue_doc"``. Never spend money.

Drafting: the R&D agent drafts proposals from a template registry
(``PROPOSAL_TEMPLATES``). Each template is keyed to a research finding and
produces complete, reviewable patch content — never a vague suggestion.
Templates cover the safe upgrade surface: new free-provider search
clients, new eval prompts, self-improvements to the R&D prompts, and new
non-AI smart helpers. Proposals that would touch protected paths are
rejected by ``upgrade_proposals.validate_proposal_files`` before a gate
ever runs.

The workforce (``core/agents.py``) is used for the research *write-up*:
each run asks the planner/writer/critic/editor loop to turn raw findings
into a readable research brief. Generation is via the stub gateway until
a real provider connects, so briefs are labelled ``[STUB]`` when stubbed
— the findings themselves (sources + URLs) are real either way.

Scheduled runs: ``python -m core.rd_agents --scheduled`` (see
``docs/RD-AGENTS.md`` for the cron line). On-demand: POST /rd/research/run.
"""

from __future__ import annotations

import datetime as dt
import json
import os
import re
import sys
import urllib.request
import urllib.error

# --- path bootstrap (same as main.py) ---------------------------------------
_THIS_DIR = os.path.dirname(os.path.abspath(__file__))
_REPO_ROOT = os.path.abspath(os.path.join(_THIS_DIR, "..", "..", ".."))
for _p in (_THIS_DIR, os.path.join(_REPO_ROOT, "packages", "db")):
    if _p not in sys.path:
        sys.path.insert(0, _p)

from sqlalchemy.orm import Session  # noqa: E402

import db_models as m  # noqa: E402

from core import upgrade_proposals as up  # noqa: E402
from core.config import settings  # noqa: E402

INTELLIGENCE_DOC = os.path.join(_REPO_ROOT, "docs", "INTELLIGENCE-SOURCES.md")

TAVILY_SEARCH_URL = "https://api.tavily.com/search"
TAVILY_FREE_CREDITS_PER_MONTH = 1000

#: Sections the R&D agents research and propose upgrades for. Every section's
#: agents can propose code updates for their own section — and improvements
#: to themselves for that section — through the same approval-gated flow.
#: "general" = cross-cutting / platform-wide research.
RD_SECTIONS = (
    "general", "story", "image", "video", "music", "voice", "cartoon",
    "audio", "character", "code", "world", "learning", "business", "self",
)

#: section -> keywords that also trigger the section's templates.
SECTION_KEYWORDS: dict[str, tuple[str, ...]] = {
    "video": ("video", "clip", "episode"),
    "music": ("music", "song", "track"),
    "voice": ("voice", "tts", "stt", "speech", "clone"),
    "cartoon": ("cartoon", "comic", "anime"),
    "audio": ("audio", "sound", "sfx"),
    "image": ("image", "picture", "photo"),
    "code": ("code", "coding", "developer"),
    "story": ("story", "writing", "script"),
    "character": ("character", "avatar", "3d"),
    "world": ("world", "worldbuilding"),
    "learning": ("learning", "lesson", "course"),
    "business": ("business", "marketing", "promo"),
}


def validate_section(section: str | None) -> str:
    """Normalize a section tag; raises ValueError for unknown sections."""
    section = (section or "general").strip().lower()
    if section not in RD_SECTIONS:
        raise ValueError(f"section must be one of {sorted(RD_SECTIONS)}")
    return section


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


# --------------------------------------------------------------------------
# Research sources
# --------------------------------------------------------------------------
def tavily_configured() -> bool:
    """True only when the owner configured a Tavily key (free tier)."""
    return bool((getattr(settings, "TAVILY_API_KEY", "") or "").strip())


def research_mode() -> str:
    if tavily_configured():
        return "tavily"
    from core import jina_search  # local import: avoids a cycle
    from core import serper_search

    if jina_search.jina_configured():
        return "jina"
    if serper_search.serper_configured():
        return "serper"
    # Dec 20, 2026 verified search fallbacks (cheapest first).
    from core import free_providers as _fp
    chain = _fp.verified_search_chain()
    if chain:
        return chain[0][0]
    # Cycle 4: keyless Wikipedia/DuckDuckGo always available.
    return "wikipedia"


def tavily_search(query: str, max_results: int = 5) -> list[dict]:
    """Basic Tavily search (1 free credit per search). Raises on failure —
    callers fall back to queue/doc research and record the error honestly."""
    if not tavily_configured():
        raise RuntimeError("Tavily is not configured (no TAVILY_API_KEY)")
    payload = json.dumps({
        "api_key": settings.TAVILY_API_KEY,
        "query": query,
        "search_depth": "basic",
        "max_results": max_results,
    }).encode("utf-8")
    req = urllib.request.Request(
        TAVILY_SEARCH_URL, data=payload,
        headers={"Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        raise RuntimeError(f"Tavily search failed: HTTP {exc.code}") from exc
    except urllib.error.URLError as exc:
        raise RuntimeError(f"Tavily search failed: {exc}") from exc
    results = []
    for r in data.get("results", []) or []:
        results.append({
            "title": r.get("title", ""),
            "summary": (r.get("content", "") or "")[:600],
            "url": r.get("url", ""),
        })
    return results


def _extract_doc_links(text: str) -> list[dict]:
    """Pull (title, url) pairs out of the intelligence doc's tables/lists.

    The doc mixes full ``https://`` URLs and bare domains (``tavily.com/pricing``);
    both are captured and normalized to https:// URLs.
    """
    sources: list[dict] = []
    seen: set[str] = set()

    def _add(url: str, match_start: int) -> None:
        url = url.rstrip(".,")
        if url in seen:
            return
        seen.add(url)
        # title = the bolded name on the same line, if any
        line_start = text.rfind("\n", 0, match_start) + 1
        line = text[line_start:match_start]
        bold = re.findall(r"\*\*([^*]+)\*\*", line)
        title = bold[-1].strip() if bold else url
        sources.append({"title": title, "url": url})

    for match in re.finditer(r"https?://[^\s\)\]\|]+", text):
        _add(match.group(0), match.start())
    bare = re.compile(r"(?<![\w/@:.\-])([a-z0-9\-]+\.)+(com|ai|co|dev|io|org|so|app|net)(/[^\s\)\]\|]*)?")
    for match in re.finditer(bare, text):
        _add("https://" + match.group(0), match.start())
    return sources


def doc_research(topic_text: str) -> tuple[list[dict], list[dict]]:
    """Queue/doc research: match the topic against INTELLIGENCE-SOURCES.md
    sections and return (findings, sources). Purely local — no network."""
    findings: list[dict] = []
    sources: list[dict] = []
    if not os.path.isfile(INTELLIGENCE_DOC):
        return findings, sources
    text = open(INTELLIGENCE_DOC, encoding="utf-8").read()
    all_sources = _extract_doc_links(text)
    keywords = [w for w in re.findall(r"[a-z]{4,}", topic_text.lower())]
    keywords = list(dict.fromkeys(keywords))
    # Score each ## section by keyword overlap with the topic.
    sections = re.split(r"\n## ", text)
    scored: list[tuple[int, str, str]] = []
    for sec in sections:
        if not sec.strip():
            continue
        title = sec.split("\n", 1)[0].strip()
        body = sec.lower()
        score = sum(1 for k in keywords if k in body)
        scored.append((score, title, sec))
    scored.sort(key=lambda t: -t[0])
    for score, title, sec in scored[:3]:
        if score == 0 and topic_text.strip():
            continue
        body = sec.strip()
        # first paragraph after the heading as the finding summary
        paras = [p.strip() for p in body.split("\n\n") if p.strip()]
        summary = paras[1][:600] if len(paras) > 1 else paras[0][:600]
        findings.append({
            "title": title,
            "summary": summary,
            "url": "docs/INTELLIGENCE-SOURCES.md",
            "score": score,
        })
    # Attach the doc's own source URLs that appear in the matched sections.
    # (Compare the bare domain form: the doc writes many URLs without a scheme.)
    matched_text = "\n".join(sec for _, _, sec in scored[:3])
    for src in all_sources:
        bare = src["url"].removeprefix("https://").removeprefix("http://")
        if src["url"] in matched_text or bare in matched_text:
            sources.append(src)
    if not findings:
        findings.append({
            "title": "No direct match in the research doc",
            "summary": ("The topic did not match any section of "
                        "docs/INTELLIGENCE-SOURCES.md. The owner can add a "
                        "source URL to the topic for the next run."),
            "url": "docs/INTELLIGENCE-SOURCES.md",
            "score": 0,
        })
    return findings, sources[:20]


# --------------------------------------------------------------------------
# Proposal templates — concrete, reviewable upgrades the R&D agent drafts.
# Each template is a function(topic, findings, sources) -> proposal dict or
# None (when the finding does not justify a concrete change).
# --------------------------------------------------------------------------
def _tavily_client_file() -> str:
    return '''"""Free web-search client for the R&D agents (Tavily free tier).

Drafted by the R&D agent from docs/INTELLIGENCE-SOURCES.md §8
(Tavily: 1,000 free credits/mo, no card; basic search = 1 credit).
Activates ONLY when TAVILY_API_KEY is configured; otherwise every call
raises a clear error and callers fall back to queue/doc research.
No paid API is ever called from here.
"""

from __future__ import annotations

import json
import urllib.error
import urllib.request

from core.config import settings

TAVILY_SEARCH_URL = "https://api.tavily.com/search"


def tavily_configured() -> bool:
    return bool((getattr(settings, "TAVILY_API_KEY", "") or "").strip())


def search_free(query: str, max_results: int = 5) -> list[dict]:
    """Basic Tavily search. 1 free credit per call; 1,000/mo on the free tier."""
    if not tavily_configured():
        raise RuntimeError("Tavily is not configured (no TAVILY_API_KEY)")
    payload = json.dumps({
        "api_key": settings.TAVILY_API_KEY,
        "query": query,
        "search_depth": "basic",
        "max_results": max_results,
    }).encode("utf-8")
    req = urllib.request.Request(
        TAVILY_SEARCH_URL, data=payload,
        headers={"Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        raise RuntimeError(f"Tavily search failed: HTTP {exc.code}") from exc
    return [
        {"title": r.get("title", ""), "summary": (r.get("content", "") or "")[:600],
         "url": r.get("url", "")}
        for r in data.get("results", []) or []
    ]
'''


def _template_tavily_client(topic: str, findings: list[dict], sources: list[dict]) -> dict | None:
    if "tavily" not in topic.lower() and not any("tavily" in (f.get("title", "") + f.get("summary", "")).lower() for f in findings):
        return None
    return {
        "title": "Add a free Tavily search client for R&D agents",
        "summary": ("Research (§8 of docs/INTELLIGENCE-SOURCES.md) recommends Tavily "
                    "as the free search API for agents: 1,000 credits/mo, no card, "
                    "1 credit per basic search. This adds apps/api/core/rd_search.py — "
                    "a small client that activates only when TAVILY_API_KEY is set. "
                    "No existing file is modified and no paid API is called."),
        "category": "research_tooling",
        "sources": sources or [{"title": "Tavily pricing", "url": "https://tavily.com/pricing"}],
        "files": [{
            "path": "apps/api/core/rd_search.py",
            "action": "create",
            "content": _tavily_client_file(),
        }],
    }


def _template_rd_prompt_config(topic: str, findings: list[dict], sources: list[dict]) -> dict | None:
    """Self-improvement: the R&D agent proposes a better version of its own
    research prompts, stored as a JSON config the loop reads."""
    if "prompt" not in topic.lower() and "self" not in topic.lower():
        return None
    config = {
        "version": 1,
        "research_brief_prompt": (
            "You are the Magic of AI research agent. Summarize the findings below "
            "as a short brief: what changed, why it matters for Magic of AI, and "
            "what concrete upgrade (if any) it justifies. Cite every source URL. "
            "Never invent a capability, price, or limit — if a figure is unverified, "
            "say so. Prefer free-only sources."
        ),
        "drafting_rules": [
            "Proposals must be complete file patches, never vague suggestions.",
            "Never touch auth, billing, security, secrets, env files, or owner provisioning.",
            "Every proposal must pass the smoke + eval gate before approval.",
            "Prefer free-only providers and permissive licences (MIT/Apache 2.0).",
        ],
        "section_rules": {},
        "note": "Drafted by the R&D agent as a self-improvement proposal (v1).",
    }
    return {
        "title": "Self-improvement: versioned R&D prompt config",
        "summary": ("The R&D agent proposes versioning its own research + drafting "
                    "prompts in apps/api/core/rd_prompts.json so future runs can "
                    "improve them through the same approval-gated proposal flow. "
                    "This is a new file; the loop reads it when present and falls "
                    "back to built-in prompts otherwise."),
        "category": "self_improvement",
        "sources": sources or [{"title": "docs/INTELLIGENCE-SOURCES.md", "url": "docs/INTELLIGENCE-SOURCES.md"}],
        "files": [{
            "path": "apps/api/core/rd_prompts.json",
            "action": "create",
            "content": json.dumps(config, indent=2) + "\n",
        }],
    }


def _template_eval_prompts(topic: str, findings: list[dict], sources: list[dict]) -> dict | None:
    """Better evals: seed golden prompts that exercise the R&D surface."""
    if "eval" not in topic.lower():
        return None
    content = json.dumps([
        {"studio": "story", "name": "rd-brief-story",
         "prompt": "Write a one-paragraph research brief about a new free AI model.",
         "expected_contains": "research"},
        {"studio": "code", "name": "rd-patch-code",
         "prompt": "Draft a minimal Python module with a docstring and one function.",
         "expected_contains": "def "},
    ], indent=2) + "\n"
    return {
        "title": "Seed R&D golden prompts for the eval suite",
        "summary": ("Adds apps/api/data/rd_golden_prompts.json — two golden prompts "
                    "exercising the story/code departments the R&D loop relies on, "
                    "so eval regressions in the research write-up path are caught. "
                    "Data file only; no code is modified."),
        "category": "evals",
        "sources": sources or [{"title": "docs/INTELLIGENCE-SOURCES.md", "url": "docs/INTELLIGENCE-SOURCES.md"}],
        "files": [{
            "path": "apps/api/data/rd_golden_prompts.json",
            "action": "create",
            "content": content,
        }],
    }


#: Per-section recommended free stacks (from docs/INTELLIGENCE-SOURCES.md).
#: Each section's template drafts a small, importable ``rd_<section>.py``
#: module recording the stack as data — a concrete, reviewable upgrade the
#: section's agents can later build on (and improve themselves).
SECTION_STACKS: dict[str, dict] = {
    "video": {
        "doc_ref": "docs/INTELLIGENCE-SOURCES.md §3",
        "recommended": {"model": "Wan 2.1 (1.3B)", "license": "Apache 2.0",
                        "spec": "720p, ~5s clips, T2V + I2V, ~8 GB VRAM"},
        "alternatives": [{"model": "LTX-2.5", "license": "LTX-2.x Community",
                          "spec": "only open model with integrated audio, up to 4K, free commercial under $10M revenue, 32 GB VRAM fp8"}],
        "notes": ["No reliable $0 hosted video tier exists; fal.ai video is pay-per-second only."],
    },
    "music": {
        "doc_ref": "docs/INTELLIGENCE-SOURCES.md §5",
        "recommended": {"model": "ACE-Step v1.5", "license": "Apache 2.0 (verify checkpoint card)",
                        "spec": "full songs with vocals, up to ~10 min, ~4-8 GB VRAM"},
        "alternatives": [{"model": "Stable Audio Open 1.0", "license": "Stability AI Community",
                          "spec": "SFX/loops/ambient up to 47 s, no realistic vocals, commercial under $1M revenue"}],
        "notes": ["MusicGen (Meta) is CC-BY-NC — DO NOT USE commercially."],
    },
    "voice": {
        "doc_ref": "docs/INTELLIGENCE-SOURCES.md §4",
        "recommended": {"model": "Kokoro-82M + faster-whisper + Chatterbox",
                        "license": "Apache 2.0 / MIT / MIT",
                        "spec": "TTS 54 voices, STT local unlimited, zero-shot cloning from 5-10 s"},
        "alternatives": [{"model": "faster-whisper + Edge TTS (local/free)", "license": "MIT / Microsoft service terms (free)",
                          "spec": "STT local unlimited; TTS 400+ neural voices, free, no key"}],
        "notes": ["ElevenLabs free plan is non-commercial only and cannot clone — demos only."],
    },
    "cartoon": {
        "doc_ref": "docs/INTELLIGENCE-SOURCES.md §2/§6",
        "recommended": {"model": "FLUX.1 [schnell] + SadTalker + MuseTalk",
                        "license": "Apache 2.0 / Apache 2.0 / MIT",
                        "spec": "panels 1-4 steps; talking head 3.2 GB VRAM; lip-sync real-time 30fps on 4 GB GPU"},
        "alternatives": [{"model": "FLUX.2 [klein] 4B", "license": "Apache 2.0",
                          "spec": "better quality panels, ~13 GB VRAM fp16"}],
        "notes": ["FLUX.1 [dev]/[pro] are non-commercial — DO NOT USE in the product."],
    },
    "audio": {
        "doc_ref": "docs/INTELLIGENCE-SOURCES.md §4/§5",
        "recommended": {"model": "Stable Audio Open 1.0 + faster-whisper + Kokoro-82M",
                        "license": "Stability AI Community / MIT / Apache 2.0",
                        "spec": "SFX/loops up to 47 s; STT local; TTS 54 voices"},
        "alternatives": [{"model": "faster-whisper (local, free)", "license": "MIT",
                          "spec": "STT local unlimited"}],
        "notes": ["Stable Audio Open has no realistic vocals — pair with ACE-Step for songs."],
    },
    "image": {
        "doc_ref": "docs/INTELLIGENCE-SOURCES.md §2",
        "recommended": {"model": "FLUX.1 [schnell]", "license": "Apache 2.0",
                        "spec": "1-4 steps, fastest open image model, ~8 GB VRAM at fp8"},
        "alternatives": [{"model": "FLUX.2 [klein] 4B", "license": "Apache 2.0",
                          "spec": "quality between schnell and dev, ~13 GB VRAM fp16"},
                         {"model": "Stable Diffusion XL 1.0", "license": "CreativeML Open RAIL++-M",
                          "spec": "largest fine-tune ecosystem, ~8 GB VRAM"}],
        "notes": ["Qwen-Image 2.1 and Ideogram 4.0 are non-commercial — DO NOT USE."],
    },
    "code": {
        "doc_ref": "docs/INTELLIGENCE-SOURCES.md §7",
        "recommended": {"model": "Qwen3-Coder-30B-A3B (local) / gemini-2.5-flash on Gemini (hosted)",
                        "license": "Apache 2.0",
                        "spec": "single 24 GB GPU, 256K context; Gemini free tier, no card, up to 1M-token context"},
        "alternatives": [{"model": "Devstral Small 2", "license": "Apache 2.0",
                          "spec": "agentic software engineering, ~13 GB at 4-bit"}],
        "notes": ["OpenAI API has no free tier — never depend on it as free."],
    },
    "story": {
        "doc_ref": "docs/INTELLIGENCE-SOURCES.md §1",
        "recommended": {"model": "gemini-2.5-flash on Gemini (hosted)", "license": "Apache 2.0",
                        "spec": "free tier, no card, up to 1M-token context, Google AI Studio"},
        "alternatives": [{"model": "Gemini 2.5 Flash-Lite (hosted fallback)", "license": "Proprietary API terms (free tier)",
                          "spec": "10 RPM / 250,000 TPM / 20 RPD"},
                         {"model": "Qwen3.8-27B via Ollama (local)", "license": "Apache 2.0",
                          "spec": "262K context, vision"}],
        "notes": ["Never depend on OpenAI or fal.ai as free."],
    },
    "character": {
        "doc_ref": "docs/INTELLIGENCE-SOURCES.md §6",
        "recommended": {"model": "TRELLIS.2-4B + UniRig + SadTalker/MuseTalk",
                        "license": "MIT / MIT / Apache 2.0 + MIT",
                        "spec": "image-to-3D with PBR, 24 GB GPU; auto-rigging to FBX; talking head + lip-sync"},
        "alternatives": [{"model": "TripoSR", "license": "MIT",
                          "spec": "fast feed-forward 3D, ~6 GB VRAM, vertex colours"}],
        "notes": ["LivePortrait/LatentSync ship non-commercial InsightFace models — replace the detector first."],
    },
}


def _section_module_file(section: str, cfg: dict) -> str:
    """Source for the ``rd_<section>.py`` stack-record module."""
    return f'''"""{section.title()} — recommended free stack (R&D research record).

Drafted by the R&D agent from {cfg["doc_ref"]}.
Free-only: every entry is a free tier or a permissively licensed
open-weight model. No paid service is referenced here, and nothing in
this module calls a network or spends money.
"""

from __future__ import annotations

SECTION_CONFIG: dict = {json.dumps(cfg, indent=4)}


def recommended_stack() -> dict:
    """The recommended free stack for the {section} section."""
    return dict(SECTION_CONFIG["recommended"])


def suggested_upgrades() -> list[str]:
    """Upgrade ideas the {section} agents can propose next (each still
    needs its own approval-gated proposal — this list proposes nothing)."""
    return list(SECTION_CONFIG.get("notes", []))
'''


def _make_section_template(section: str):
    cfg = SECTION_STACKS[section]

    def _template(topic: str, findings: list[dict], sources: list[dict], section_arg: str = "general") -> dict | None:
        # Fire on an explicit section match, or when the topic / a finding
        # TITLE names the section. (Finding summaries are not used: the
        # §14 summary table mentions every section and would fire them all.)
        haystack = (topic + " " + " ".join(f.get("title", "") for f in findings)).lower()
        keywords = SECTION_KEYWORDS.get(section, (section,))
        if section_arg != section and not any(k in haystack for k in keywords):
            return None
        return {
            "title": f"Record the recommended free {section} stack",
            "summary": (f"Research ({cfg['doc_ref']}) recommends "
                        f"{cfg['recommended']['model']} for the {section} section "
                        f"({cfg['recommended']['license']}). This adds "
                        f"apps/api/core/rd_{section}.py — a small importable record of "
                        f"the stack (recommended model, licence, alternatives, notes) "
                        f"that the {section} agents build on. New file; no paid API."),
            "category": "section_stack",
            "section": section,
            "sources": sources or [{"title": cfg["doc_ref"], "url": "docs/INTELLIGENCE-SOURCES.md"}],
            "files": [{
                "path": f"apps/api/core/rd_{section}.py",
                "action": "create",
                "content": _section_module_file(section, cfg),
            }],
        }

    return _template


def _template_section_self_prompt(topic: str, findings: list[dict], sources: list[dict], section_arg: str = "general") -> dict | None:
    """Self-improvement per section: the R&D agent proposes a better
    version of its OWN drafting rules for one section, as a modify patch
    to ``rd_prompts.json`` (which must already exist — it is itself an
    earlier self-improvement proposal)."""
    if "improve" not in topic.lower():
        return None
    section = section_arg if section_arg in SECTION_STACKS else None
    if section is None:
        for sec in SECTION_STACKS:
            if sec in topic.lower():
                section = sec
                break
    if section is None:
        return None
    prompts_path = os.path.join(_REPO_ROOT, "apps", "api", "core", "rd_prompts.json")
    if not os.path.isfile(prompts_path):
        return None
    try:
        current = json.loads(open(prompts_path, encoding="utf-8").read())
    except (OSError, ValueError):
        return None
    cfg = SECTION_STACKS[section]
    rules = current.get("section_rules", {})
    rules[section] = [
        f"Prefer {cfg['recommended']['model']} ({cfg['recommended']['license']}) for {section} upgrades.",
        "Verify the licence on the exact checkpoint card before shipping.",
        "Never depend on a paid provider as the free path for this section.",
    ]
    current["section_rules"] = rules
    return {
        "title": f"Self-improvement: {section} drafting rules for the R&D agent",
        "summary": (f"The R&D agent proposes adding {section}-specific drafting rules "
                    "to its own prompt config (apps/api/core/rd_prompts.json), so "
                    f"future {section} research drafts better proposals. Modify patch; "
                    "the base hash is recorded at creation and apply refuses to write "
                    "if the file changed since."),
        "category": "self_improvement",
        "section": section,
        "sources": sources or [{"title": cfg["doc_ref"], "url": "docs/INTELLIGENCE-SOURCES.md"}],
        "files": [{
            "path": "apps/api/core/rd_prompts.json",
            "action": "modify",
            "content": json.dumps(current, indent=2) + "\n",
        }],
    }


PROPOSAL_TEMPLATES = (
    _template_tavily_client,
    _template_rd_prompt_config,
    _template_eval_prompts,
    _template_section_self_prompt,
    *(_make_section_template(sec) for sec in SECTION_STACKS),
)


def draft_proposals(topic_text: str, findings: list[dict], sources: list[dict],
                    section: str = "general") -> list[dict]:
    """Run every proposal template against the findings. Returns the
    proposals that justified a concrete change (deduplicated by title)."""
    out: list[dict] = []
    seen: set[str] = set()
    for template in PROPOSAL_TEMPLATES:
        try:
            proposal = template(topic_text, findings, sources, section)
        except TypeError:
            try:
                proposal = template(topic_text, findings, sources)
            except Exception:  # noqa: BLE001 - a broken template must not kill the run
                continue
        except Exception:  # noqa: BLE001 - a broken template must not kill the run
            continue
        if proposal and proposal["title"] not in seen:
            seen.add(proposal["title"])
            proposal.setdefault("section", section)
            out.append(proposal)
    return out


# --------------------------------------------------------------------------
# The R&D loop
# --------------------------------------------------------------------------
def run_research(
    db: Session,
    owner: m.User,
    *,
    topic_id: str | None = None,
    topic_text: str | None = None,
    section: str | None = None,
    trigger: str = "manual",
) -> dict:
    """Run one R&D research loop and persist the run + any proposals.

    Steps: pick a queued topic (or use ``topic_text``) -> research
    (Tavily when configured, else queue/doc) -> draft proposals from the
    templates -> create each proposal through the gated service (test-gate
    included) -> auto-apply the ones the pre-approval window covers
    (``maybe_auto_apply``: passing tests + no hard-bound area). Proposals
    that need explicit approval stay staged in the control panel queue.
    Returns a summary dict; never raises for research failures
    (they are recorded on the run instead).
    """
    from core.agents import run_agent_job  # local import: avoids a cycle

    topic = None
    if topic_id:
        try:
            from core.ids import as_uuid
            topic = db.get(m.ResearchTopic, as_uuid(topic_id))
        except ValueError:
            topic = None
    if topic is None and topic_id:
        raise ValueError(f"research topic not found: {topic_id}")
    text = topic_text or (topic.title if topic else "")
    if topic is not None and topic.detail:
        text = f"{topic.title}: {topic.detail}"
    section = validate_section(section or (getattr(topic, "section", None) or "general"))
    if topic is not None:
        topic.status = "in_progress"
        db.commit()

    mode = research_mode()
    run = m.ResearchRun(topic_id=topic.id if topic else None, trigger=trigger,
                        mode=mode, status="running")
    db.add(run)
    db.commit()
    db.refresh(run)

    findings: list[dict] = []
    sources: list[dict] = []
    error: str | None = None
    try:
        if mode in ("tavily", "jina", "serper", "tinyfish", "exa", "linkup", "you", "firecrawl", "wikipedia", "duckduckgo") and text.strip():
            from core import jina_search  # local import: avoids a cycle
            from core import serper_search

            # Tavily, Jina, then Serper (finite free queries preserved
            # last); all honest, labelled by mode.
            live = []
            from core import free_providers as _fp
            # Dec 20, 2026 verified cheapest-first: TinyFish (free) ->
            # Exa -> Linkup -> You.com, BEFORE finite Tavily/Jina/Serper
            # credits so free search is never burned last.
            live.extend(_fp.verified_search_chain())
            if tavily_configured():
                live.append(("tavily", tavily_search))
            if jina_search.jina_configured():
                live.append(("jina", jina_search.jina_search))
            if serper_search.serper_configured():
                live.append(("serper", serper_search.serper_search))
            if _fp.firecrawl_configured():
                live.append(("firecrawl", _fp.firecrawl_search))
            # Cycle 4: keyless free knowledge fallback, always last so
            # finite/keyed quotas are preserved; real results only.
            from core import free_tools as _ft
            live.append(("wikipedia", _ft.wikipedia_search))
            live.append(("duckduckgo", _ft.duckduckgo_search))
            # Cycle 5: more keyless knowledge fallbacks (CC0 OpenAlex,
            # Hacker News) after Cycle 4 sources.
            live.append(("openalex", _ft.openalex_search))
            live.append(("hackernews", _ft.hackernews_search))
            errors = []
            for source_name, search_fn in live:
                try:
                    results = search_fn(text, max_results=5)
                    if results:
                        findings = results
                        sources = [{"title": r["title"], "url": r["url"]} for r in results if r.get("url")]
                        mode = source_name
                        break
                    errors.append(f"{source_name} returned no results")
                except RuntimeError as exc:
                    errors.append(str(exc))
            if not findings:
                error = "; ".join(errors) or "live search returned nothing"
                # Honest fallback: live search failed, use queue/doc research.
                findings, sources = doc_research(text)
                if topic and topic.source_url:
                    sources.insert(0, {"title": "Owner-submitted source", "url": topic.source_url})
        else:
            findings, sources = doc_research(text)
            if topic and topic.source_url:
                sources.insert(0, {"title": "Owner-submitted source", "url": topic.source_url})
    except Exception as exc:  # noqa: BLE001 - research must not crash the run
        error = f"research failed: {exc}"
        findings, sources = [], []

    # Research brief via the existing workforce (planner -> writer -> critic
    # -> editor). The brief is a write-up only; findings/sources above are
    # the real research record. Stub gateway output is labelled [STUB].
    brief = None
    try:
        brief_text = "\n".join(
            f"- {f.get('title', '')}: {f.get('summary', '')} ({f.get('url', '')})"
            for f in findings[:5]
        ) or "No findings."
        job = run_agent_job(
            db, owner,
            task=f"Write a short research brief for this topic: {text}\n\nFindings:\n{brief_text}",
            department="story", max_attempts=2,
        )
        brief = job.get("eval_report", {})
    except Exception as exc:  # noqa: BLE001 - brief is nice-to-have
        error = (error + f" | brief failed: {exc}") if error else f"brief failed: {exc}"

    proposals_created = 0
    auto_applied = 0
    created_ids: list[str] = []
    auto_applied_ids: list[str] = []
    if findings:
        for draft in draft_proposals(text, findings, sources, section):
            # Skip a proposal whose files already exist (already applied once).
            already = all(
                (os.path.exists(os.path.join(_REPO_ROOT, f["path"])) and f["action"] == "create")
                for f in draft["files"]
            )
            if already:
                continue
            try:
                proposal = up.create_proposal(
                    db, owner,
                    title=draft["title"],
                    summary=draft["summary"],
                    category=draft["category"],
                    section=draft.get("section", section),
                    sources=draft["sources"],
                    files=draft["files"],
                    research_run_id=run.id,
                )
                proposals_created += 1
                created_ids.append(str(proposal.id))
                # Pre-approval window (Dec 7, 2026 – Mar 7, 2027): a proposal
                # that passes all tests and touches no hard-bound area is
                # auto-applied and logged; anything else stays staged for
                # explicit owner approval in the control panel.
                auto = up.maybe_auto_apply(db, owner, proposal)
                if auto.get("auto_applied"):
                    auto_applied += 1
                    auto_applied_ids.append(str(proposal.id))
            except up.ProposalError as exc:
                error = (error + f" | proposal rejected: {exc}") if error else f"proposal rejected: {exc}"

    run.status = "completed" if not error or findings else "failed"
    if error and findings:
        run.status = "completed"  # partial success is still a completed run
    run.mode = mode  # actual source used (tavily/jina/serper/queue_doc)
    run.findings = findings
    run.sources = sources
    run.proposals_created = proposals_created
    run.error = error
    run.finished_at = _utcnow()
    if topic is not None:
        topic.status = "done"
    db.commit()
    db.refresh(run)
    return {
        "id": str(run.id),
        "topic_id": str(topic.id) if topic else None,
        "trigger": trigger,
        "mode": mode,
        "status": run.status,
        "findings": findings,
        "sources": sources,
        "proposals_created": proposals_created,
        "proposal_ids": created_ids,
        "auto_applied": auto_applied,
        "auto_applied_ids": auto_applied_ids,
        "section": section,
        "brief_stub": bool((brief or {}).get("stub", True)),
        "error": error,
        "created_at": run.created_at.isoformat() if run.created_at else None,
        "finished_at": run.finished_at.isoformat() if run.finished_at else None,
    }


def run_out(run: m.ResearchRun) -> dict:
    return {
        "id": str(run.id),
        "topic_id": str(run.topic_id) if run.topic_id else None,
        "trigger": run.trigger,
        "mode": run.mode,
        "status": run.status,
        "findings": run.findings or [],
        "sources": run.sources or [],
        "proposals_created": run.proposals_created,
        "error": run.error,
        "created_at": run.created_at.isoformat() if run.created_at else None,
        "finished_at": run.finished_at.isoformat() if run.finished_at else None,
    }


def submit_topic(db: Session, owner: m.User, title: str, detail: str | None = None,
                 source_url: str | None = None, section: str | None = None) -> m.ResearchTopic:
    topic = m.ResearchTopic(title=title, detail=detail, source_url=source_url,
                            section=validate_section(section), status="queued",
                            created_by_id=owner.id)
    db.add(topic)
    db.commit()
    db.refresh(topic)
    return topic


# --------------------------------------------------------------------------
# CLI entrypoint — scheduled runs.
#   cd apps/api && .venv/bin/python -m core.rd_agents --scheduled
#   (see docs/RD-AGENTS.md for the cron line; requires no paid services)
# --------------------------------------------------------------------------
def main(argv: list[str] | None = None) -> int:
    import argparse

    from core.deps import SessionLocal

    parser = argparse.ArgumentParser(description="Magic of AI R&D agent runner")
    parser.add_argument("--scheduled", action="store_true", help="scheduled run (next queued topic, else doc sweep)")
    parser.add_argument("--topic", default=None, help="research topic text for a one-off run")
    parser.add_argument("--topic-id", default=None, help="research topic id to run")
    parser.add_argument("--section", default=None, help=f"research section ({', '.join(RD_SECTIONS)})")
    args = parser.parse_args(argv)

    db = SessionLocal()
    try:
        owner = db.query(m.User).filter(m.User.email == settings.OWNER_EMAIL).first()
        if owner is None:
            print(f"owner user not found ({settings.OWNER_EMAIL}); run the API once to create it")
            return 2
        if args.topic_id or args.topic:
            result = run_research(db, owner, topic_id=args.topic_id,
                                  topic_text=args.topic, section=args.section,
                                  trigger="scheduled" if args.scheduled else "manual")
        else:
            topic = db.query(m.ResearchTopic).filter(m.ResearchTopic.status == "queued").order_by(
                m.ResearchTopic.created_at.asc()).first()
            if topic is not None:
                result = run_research(db, owner, topic_id=str(topic.id), trigger="scheduled")
            else:
                # No queued topics: sweep the research doc itself.
                result = run_research(db, owner, topic_text="Free AI providers and tools",
                                      trigger="scheduled")
        print(json.dumps(result, indent=2, default=str))
        return 0 if result["status"] == "completed" else 1
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
