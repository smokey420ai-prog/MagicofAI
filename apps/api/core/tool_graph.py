"""Unified tool graph + provider fabric + privacy-safe learning signals.

Dec 23, 2026 mega-wire: the 22,659 external directory tools cannot
literally be API-wired into Magic of AI. This module wires them as a
SYSTEM: directory entries <-> categories/skills <-> in-app
equivalents (401 catalog, makers, studios, Real Tools) <-> search
engine <-> brain cores <-> Gody/agents/workforce, with honest labels
per step (external Launch = free/no credits; in-app execution =
credits on real success, owner free). Provider fabric is env-driven:
a verified free key activates automatically when James pastes it into
Vercel; until then it reports key_pending and is never claimed live.
Key VALUES are never read out, logged, or returned — presence only.
"""
from __future__ import annotations
import os, re
from collections import Counter

# category -> in-app surfaces that can do the job inside Magic of AI
CATEGORY_SURFACES = {
    "image": ["/makers", "/media-editor", "/real-tools"],
    "video": ["/makers", "/media-editor", "/studios"],
    "voice_audio": ["/makers", "/studios", "/assistant-maker"],
    "chat_llm": ["/assistant-maker", "/my-agents", "/search"],
    "coding": ["/makers", "/my-agents", "/real-tools"],
    "writing": ["/makers", "/studios", "/real-tools"],
    "3d": ["/makers", "/studios"],
    "data_ml": ["/search", "/real-tools", "/my-agents"],
    "design": ["/makers", "/media-editor", "/real-tools"],
    "learning": ["/search", "/makers", "/assistant-maker"],
    "business": ["/makers", "/my-agents", "/search"],
    "games": ["/makers", "/studios"],
    "utility": ["/real-tools", "/search", "/tools"],
}
CATEGORY_SKILLS = {
    "image": ["image generation", "image editing", "background removal", "upscaling"],
    "video": ["video generation", "video editing", "captions", "animation"],
    "voice_audio": ["text to speech", "transcription", "music", "voice"],
    "chat_llm": ["chat", "assistant", "agents", "research"],
    "coding": ["code generation", "debugging", "code review", "automation"],
    "writing": ["writing", "summarizing", "editing", "translation"],
    "3d": ["3d models", "avatars", "worlds"],
    "data_ml": ["data analysis", "machine learning", "search", "extraction"],
    "design": ["logo", "branding", "layout", "color"],
    "learning": ["study", "tutoring", "quizzes", "explanations"],
    "business": ["marketing", "productivity", "documents", "planning"],
    "games": ["game design", "characters", "world building"],
    "utility": ["converters", "calculators", "productivity", "automation"],
}

# Verified-free keys awaiting James's Vercel paste (Dec 20-21) + storage.
# Presence in env = configured in THIS deployment; absence = key_pending.
PENDING_FREE_KEYS = [
    ("resend", "RESEND_API_KEY", "email sending fallback"),
    ("exa", "EXA_API_KEY", "web search lane"),
    ("siliconflow", "SILICONFLOW_API_KEY", "free model lane"),
    ("zai", "ZAI_API_KEY", "GLM-4.5-Flash free lane"),
    ("gonka", "GONKA_BROKER_API_KEY", "free model broker lane"),
    ("agnes", "AGNES_API_KEY", "free model lane"),
    ("tinyfish", "TINYFISH_API_KEY", "search + page fetch lane"),
    ("diffbot", "DIFFBOT_TOKEN", "page extraction lane"),
    ("linkup", "LINKUP_API_KEY", "web search lane"),
    ("youcom", "YDC_API_KEY", "web search lane (finite credit, last)"),
    ("speechmatics", "SPEECHMATICS_API_KEY", "speech-to-text lane"),
    ("requesty", "REQUESTY_API_KEY", "free model router lane"),
    ("soniox", "SONIOX_API_KEY", "speech-to-text lane"),
    ("aihubmix", "AIHUBMIX_API_KEY", "free model lane"),
    ("cerebras", "CEREBRAS_API_KEY", "fast free inference lane"),
    ("brave_search", "BRAVE_SEARCH_API_KEY", "search lane (prepay $0, never top up)"),
    ("r2", "R2_ACCESS_KEY_ID", "free object storage (R2)"),
    ("b2", "B2_APPLICATION_KEY_ID", "free object storage (B2)"),
]
LIVE_LANE_ENVS = [
    ("gemini", "GEMINI_API_KEY"), ("openrouter", "OPENROUTER_API_KEY"),
    ("cloudflare", "CLOUDFLARE_API_TOKEN"), ("tavily", "TAVILY_API_KEY"),
    ("jina", "JINA_API_KEY"), ("serper", "SERPER_API_KEY"),
]

def _present(env: str) -> bool:
    try:
        from core.config import env_or_setting
        return bool((env_or_setting(env) or "").strip())
    except Exception:
        return bool((os.environ.get(env) or "").strip())

def provider_fabric() -> dict:
    """Truthful provider/key status: configured-in-this-deployment vs
    key_pending (verified free, awaiting James's Vercel paste) vs
    keyless. Presence only — never values, never claimed live."""
    lanes = []
    for name, env in LIVE_LANE_ENVS:
        lanes.append({"provider": name, "env": env,
                      "state": "configured" if _present(env) else "not_configured",
                      "kind": "live_lane"})
    pending = []
    for name, env, unlocks in PENDING_FREE_KEYS:
        state = "configured" if _present(env) else "key_pending_free"
        row = {"provider": name, "env": env, "state": state,
               "kind": "verified_free", "unlocks": unlocks,
               "activates": "automatically on env paste + redeploy, no code change"}
        lanes.append(row)
        if state == "key_pending_free":
            pending.append(name)
    return {"lanes": lanes, "key_pending": pending,
            "configured": [r["provider"] for r in lanes if r["state"] == "configured"],
            "keyless_fallbacks": ["wikipedia", "duckduckgo", "hackernews", "pollinations"],
            "openrouter_default": "openrouter/free",
            "openrouter_fallback": "z-ai/glm-5.3:free",
            "note": ("key_pending providers are NOT live until James pastes "
                     "the verified free key into Vercel Production; no "
                     "spending/top-ups; Brave prepay stays $0.")}

# Same strengthened pattern as the directory integrity suite (Dec 23
# recovery): adult/face-swap/deepfake generation signals. Generic
# "uncensored" LLMs and NSFW *detection* safety tools are not adult
# generation and stay; nsfw image/ai/api generators are excluded.
_ADULT = re.compile(r"porn|hentai|erotic|nudify|undress|sexy|sinful|"
                    r"face[ _-]?swap|faceswap|deep[ _-]?fake|"
                    r"not-for-all-audiences|adult-content|"
                    r"nsfw-(image|ai|api|generator|video)|nfsw", re.I)
_PAID = re.compile(r"paid[ _-]?only|subscription[ _-]?required|credit[ _-]?card[ _-]?required|"
                   r"trial[ _-]?only|paywall", re.I)

def quality_guard(entry: dict) -> list[str]:
    """Adult/paid leakage guard over name+url+keywords+description."""
    hay = " ".join(str(entry.get(k) or "") for k in
                   ("name", "url", "keywords", "description", "category"))
    issues = []
    if _ADULT.search(hay):
        issues.append("adult_or_faceswap_signal")
    if _PAID.search(hay):
        issues.append("paid_only_signal")
    if not str(entry.get("url") or "").startswith("https://"):
        issues.append("non_https_url")
    if entry.get("free_basis") in ("paid", "paid_only", "trial_only"):
        issues.append("paid_free_basis")
    return issues

def graph_summary() -> dict:
    from core import free_directory
    counts = free_directory.counts()
    cats = free_directory.categories()
    return {
        "directory_total": counts["directory_total"],
        "in_app_catalog": 401,
        "grand_total": counts["directory_total"] + 401,
        "categories": [{"id": c["id"], "label": c["label"], "count": c["count"],
                        "skills": CATEGORY_SKILLS.get(c["id"], []),
                        "in_app_surfaces": CATEGORY_SURFACES.get(c["id"], ["/tools"])}
                       for c in cats],
        "by_source": counts["by_source"],
        "by_free_basis": counts["by_free_basis"],
        "wiring": ["directory", "categories/skills", "in-app equivalents",
                   "search engine", "brain cores", "Gody",
                   "user Agent/Assistant Maker", "owner workforce (owner-only)",
                   "research"],
        "honesty": ("External directory tools launch the official site "
                    "free/no credits and do not run inside Magic of AI; "
                    "in-app equivalents execute inside Magic of AI with "
                    "credits on real success, owner free."),
    }

def recommend_tools(goal: str, limit: int = 5) -> dict:
    """Directory recommendations + in-app equivalent routes for a goal."""
    from core import free_directory
    external = free_directory.recommend(goal, limit=limit)
    surfaces: list[str] = []
    for t in external:
        for s in CATEGORY_SURFACES.get(t.get("category", ""), []):
            if s not in surfaces:
                surfaces.append(s)
        eq = t.get("equivalent")
        if eq and eq not in surfaces:
            surfaces.append(eq)
    return {"goal": goal, "external_free": external,
            "in_app_surfaces": surfaces[:6],
            "external_cost": "free, no credits (official site)",
            "in_app_cost": "credits only on real success; owner free; tier-gated"}

def plan_workflow(goal: str) -> dict:
    """Compose a multi-tool workflow mixing in-app + external steps,
    each step labeled. Planning is free; execution charges only real
    in-app successes upstream. External steps are never auto-run."""
    goal = (goal or "").strip()
    if not goal:
        raise ValueError("goal required")
    rec = recommend_tools(goal, limit=4)
    steps = [
        {"step": 1, "kind": "search", "surface": "/search",
         "action": f"Research current options and facts for: {goal}",
         "label": "in-app search engine, cited sources",
         "cost": "1 credit on real results; owner free"},
    ]
    n = 2
    for surface in rec["in_app_surfaces"][:2]:
        steps.append({"step": n, "kind": "in_app", "surface": surface,
                      "action": f"Do the core work inside Magic of AI at {surface}",
                      "label": "in-app equivalent execution",
                      "cost": "credits only on real success; owner free; tier-gated"})
        n += 1
    for t in rec["external_free"][:3]:
        steps.append({"step": n, "kind": "external_free", "surface": t["url"],
                      "action": f"Optional external free tool: {t['name']} "
                                f"({t['category']}) — or its in-app equivalent {t['equivalent']}",
                      "label": "external free tool, opens official site, not run in-app",
                      "cost": "free, no credits"})
        n += 1
    steps.append({"step": n, "kind": "verify", "surface": "/search",
                  "action": "Verify the result against cited sources before publishing/sharing",
                  "label": "quality gate", "cost": "free planning; search rules apply if run"})
    return {"goal": goal, "steps": steps,
            "approval_bounds": ("Low-risk planning/drafts auto; spending, "
                                "credentials, publishing, deletion and "
                                "money movement always need James's approval."),
            "honesty": rec["external_cost"] + "; " + rec["in_app_cost"]}

_PRIVATE_KEYS = {"prompt", "content", "message", "email", "user_id", "name",
                 "password", "token", "key", "secret", "private"}

def learning_signal(events: list[dict], *, owner: bool = False,
                    consented: bool = False, opted_out: bool = False) -> dict:
    """Privacy-safe learning aggregation.

    Owner (James) activity may be learned in full. User activity is
    aggregated ONLY as anonymous counts, or pseudonymous preferences
    with consent; opted-out users contribute nothing; private content
    fields are stripped and never learned. Returns routing/recommendation
    adjustments (provider/tool success rates) with no private content.
    """
    if opted_out and not owner:
        return {"learned": 0, "mode": "opted_out", "adjustments": {},
                "note": "Opted out — nothing learned."}
    clean = []
    for e in events or []:
        if not isinstance(e, dict):
            continue
        row = {k: v for k, v in e.items()
               if k.lower() not in _PRIVATE_KEYS and not k.lower().endswith("_key")}
        clean.append(row)
    by_tool: Counter = Counter()
    ok_tool: Counter = Counter()
    by_provider: Counter = Counter()
    ok_provider: Counter = Counter()
    for row in clean:
        tool = str(row.get("tool") or row.get("category") or "unknown")
        prov = str(row.get("provider") or "unknown")
        by_tool[tool] += 1; by_provider[prov] += 1
        if row.get("success"):
            ok_tool[tool] += 1; ok_provider[prov] += 1
    def rates(total, ok):
        return {k: {"events": total[k], "success_rate": round(ok[k] / total[k], 3)}
                for k in total if total[k]}
    mode = "owner_full" if owner else ("consented_pseudonymous" if consented
                                       else "anonymous_aggregate")
    return {"learned": len(clean), "mode": mode,
            "adjustments": {"tools": rates(by_tool, ok_tool),
                            "providers": rates(by_provider, ok_provider)},
            "privacy": ("Private content fields stripped; users anonymous "
                        "aggregate or consented pseudonymous only; "
                        "opt-out/export/delete honored upstream."),
            "distillation": ("Distilled routing/recommendation knowledge is "
                             "kept with source/license records; original "
                             "code only, never copied proprietary code/weights.")}
