"""Keyless Free AI Everywhere fabric (v35, Dec 24, 2026).

James direction (Dec 24, 2026 12:43-12:46 AM EST): use other AI
besides Google, free AI all over the internet, with NO new keys he
has to put in; keyless AI tools/apps may fully power the app,
features, skills, reliability, look and function.

Rules enforced here (single source of truth for gateway/search/
provider-health copy):
- NEW systems are keyless only: official/public keyless endpoints
  used within their terms, browser CPU/WASM/Canvas, and Magic's own
  deterministic seeded systems. No signup, card, top-up, token
  harvesting, rate-limit bypass, account sharing, or scraping of
  private/demo endpoints. A key-required new AI is rejected from
  the required path and listed in the matrix only.
- Existing already-installed lanes (Cloudflare Workers AI,
  OpenRouter free router, Tavily, Unsplash) may remain, labelled
  existing-key lanes. The prior verified-key paste queue is
  unchanged and is NOT expanded by v35; the app must work without
  it. Cerebras / AIHubMix / Soniox are removed from that queue's
  "free" framing: research Dec 24, 2026 found trial/card/top-up/
  metered terms, so they never auto-route even if a key exists.
- Non-Google first: Gemini is a labelled last fallback among real
  free lanes, never the default/sole brain. Google/Gemma and
  NVIDIA upstream models are filtered out of keyless/router
  alternate picks (James skipped NVIDIA; "other AI besides
  Google"). OpenRouter's free router may still pick an upstream
  model itself — the serving model is labelled, never hidden.
- Trial / finite-credit / ad-funded / research-logging /
  license-barred / unverifiable lanes NEVER auto-route to users.
- Keyless lanes have real limits (shared per-IP quotas, slower,
  smaller models, prompts may be logged/public on some lanes):
  they are labelled fallback/degraded, carry no private data by
  design (prompts are planet/story/tool content, never owner
  finances/users/keys), and failures fall through to the next
  lane or the deterministic CPU fallback with nothing charged.
"""
from __future__ import annotations

import time

# ------------------------------------------------------------------
# Routing policy
# ------------------------------------------------------------------

#: Lanes that must never join automatic user routing, even when a
#: key happens to be configured. Reasons: trial/finite credit,
#: card/top-up required, ad injection, research prompt logging,
#: non-commercial licence, or unverifiable operator/terms.
NEVER_AUTO_ROUTE: frozenset[str] = frozenset({
    # Trial / finite-credit / starter-credit lanes (free_lanes.py)
    "scaleway", "inception", "qwen_dashscope", "fireworks",
    "baseten", "friendli", "vercel_ai_gateway",
    # Card/trial (Cerebras), top-up unlock (AIHubMix), metered (Soniox
    # is voice-side; listed for matrix parity), trial+unstated
    # commercial terms (Agnes), research logging (FreeInference),
    # ad-funded context injection (Kado), research API with
    # commercial terms unconfirmed (SEA-LION), unverifiable young
    # aggregator (GrexLabs — stays explicit opt-in only, off by
    # default), finite free-token lane James skipped (LLM7).
    "cerebras", "aihubmix", "soniox", "agnes", "freeinference",
    "kado", "sea_lion", "grexlabs", "llm7",
    # Skipped by James / paid-only / local-hardware legacy.
    "nvidia-nim", "ollama", "cohere", "huggingface", "openai",
    "fal.ai", "custom",
})

#: Upstream model families filtered from keyless/router alternate
#: picks so "other AI besides Google" is real in our own choices.
BLOCKED_UPSTREAM_MARKERS: tuple[str, ...] = (
    "google/", "gemma", "nvidia/", "nemotron",
)


def upstream_allowed(model: str) -> bool:
    """True when a model id is not a Google/Gemma/NVIDIA upstream."""
    m = (model or "").lower()
    return not any(marker in m for marker in BLOCKED_UPSTREAM_MARKERS)


#: Text-lane priority tiers (lower tries first). Existing installed
#: non-Google lanes and keyless lanes before Gemini; Gemini last
#: among real free lanes; deterministic/stub fallback after that
#: (labelled, never charged as real generation).
LANE_TIER: dict[str, int] = {
    "cloudflare_workers_ai": 0,   # existing installed key, commercial OK
    "openrouter": 1,              # existing installed key, free router
    "kilo": 2,                    # KEYLESS new: anonymous :free models
    "pollinations": 3,            # KEYLESS new: Classic text, 1/45s/IP
    # Prior-queue keyed lanes route only if James already pasted
    # them; v35 adds no new paste asks and works without them.
    "zai": 4, "siliconflow": 4, "requesty": 4, "gonka": 4,
    "ovh": 5,                     # keyless but needs endpoint config; opt-in
    "gemini": 9,                  # labelled fallback only, never default
}
DEFAULT_LANE_TIER = 6  # other catalog free lanes, if ever configured


def lane_tier(provider: str) -> int:
    return LANE_TIER.get(provider, DEFAULT_LANE_TIER)


def auto_routable(provider: str) -> bool:
    return provider not in NEVER_AUTO_ROUTE


# ------------------------------------------------------------------
# Circuit breaker (in-process, per lane): quota/auth/payment errors
# open the circuit so a dead keyless lane stops eating the 45s
# interactive deadline; half-open probe after cooldown. State is
# operational only — no prompts, no key values, owner-visible via
# provider status notes, never user data.
# ------------------------------------------------------------------

_CIRCUIT: dict[str, dict] = {}
FAILURE_THRESHOLD = 3
COOLDOWN_S = 120.0


def circuit_open(provider: str, now: float | None = None) -> bool:
    st = _CIRCUIT.get(provider)
    if not st or st["failures"] < FAILURE_THRESHOLD:
        return False
    return (now or time.monotonic()) < st["opened_at"] + COOLDOWN_S


def record_lane_result(provider: str, ok: bool,
                       now: float | None = None) -> None:
    now = now or time.monotonic()
    if ok:
        _CIRCUIT.pop(provider, None)
        return
    st = _CIRCUIT.setdefault(provider, {"failures": 0, "opened_at": 0.0})
    st["failures"] += 1
    if st["failures"] >= FAILURE_THRESHOLD:
        st["opened_at"] = now


def circuit_snapshot(now: float | None = None) -> dict[str, dict]:
    """Owner-observability snapshot (counts/state only, no content).

    Dec 24, 2026 brain upgrade: state is exposed honestly —
    ``closed`` (healthy), ``open`` (resting until cooldown ends, with
    seconds remaining), ``half_open_eligible`` (cooldown over, next
    real call is the probe; success closes, failure re-opens)."""
    now = now or time.monotonic()
    out: dict[str, dict] = {}
    for k, v in _CIRCUIT.items():
        if v["failures"] < FAILURE_THRESHOLD:
            state, remaining = "closed", 0.0
        elif now < v["opened_at"] + COOLDOWN_S:
            state = "open"
            remaining = round(v["opened_at"] + COOLDOWN_S - now, 1)
        else:
            state, remaining = "half_open_eligible", 0.0
        out[k] = {"failures": v["failures"], "open": state == "open",
                  "state": state, "cooldown_remaining_s": remaining}
    return out


# ------------------------------------------------------------------
# Capability matrix: keyless-new vs existing-key vs rejected.
# ``james_action`` is "none" for every v35 addition — zero new keys.
# ------------------------------------------------------------------

def _row(id_, name, capability, cls, routing, quota, privacy,
         commercial, surfaces, note):
    return {
        "id": id_, "name": name, "capability": capability,
        "class": cls, "routing": routing, "quota": quota,
        "privacy": privacy, "commercial": commercial,
        "surfaces": surfaces, "note": note,
        "james_action": "none" if cls == "keyless_new" else (
            "prior queue only — app works without it"
            if cls == "existing_key" else "none — do not sign up/top up"),
    }


MATRIX: list[dict] = [
    # ---- Keyless NEW (zero keys for James) ----
    _row("kilo", "Kilo Gateway anonymous :free models", "chat/code/reasoning",
         "keyless_new", "fallback_labelled",
         "~100-200 req/hour per IP anonymous (docs varied Dec 2026); send NO key at all",
         "Free models flagged may-train-on-prompts; upstream may log — no private/confidential data",
         "Per-model terms; NVIDIA trial endpoints filtered out of our picks",
         "Gody/Sovereign/agents/citizen+character brains/studios/makers fallback",
         "Enabled by default in code; no env flag or key needed. Labelled keyless fallback behind existing Cloudflare/OpenRouter lanes."),
    _row("pollinations-text", "Pollinations Classic text", "chat",
         "keyless_new", "fallback_labelled",
         "1 request at a time, >=45s apart per IP, max ~100 replies/day; 402+Retry-After past limit — never paid x402",
         "Prompt travels in URL; public cache/feed caution — planet/story/tool content only, never private data",
         "Conditional on each model licence; verify before commercial reliance",
         "Planet/story/citizen/Theater/studio text fallback",
         "Enabled by default in code. Slow by design; circuit breaker + fallthrough, failure uncharged."),
    _row("pollinations-image", "Pollinations Classic image", "image",
         "keyless_new", "fallback_labelled",
         "1 image / 45s per IP, <=768px, small logo",
         "Public cache; same URL = same image for anyone",
         "Conditional on model licence, labelled on result",
         "Nebula Canvas / planet art fallback",
         "Already wired; v35 keeps it labelled keyless-limited, never primary."),
    _row("ai-horde", "AI Horde anonymous (key 0000000000)", "image/text",
         "keyless_new", "fallback_labelled",
         "Volunteer queue, anonymous = lowest priority, may time out at peak",
         "Workers can technically see prompts/results — never personal data",
         "Conditional: paid services must give back >= kudos consumed; per-model licences",
         "Image fallback queue",
         "Labelled slow fallback only; give-back rule means it is never the primary paid-app lane."),
    _row("keyless-search", "Wikipedia + Hacker News (Algolia)", "search/research",
         "keyless_new", "auto",
         "Public APIs, polite rate limits, descriptive User-Agent",
         "Query only; no account",
         "Wikipedia CC BY-SA attribution; HN Algolia public API",
         "Oracle Lantern / Gody research / agents keyless floor",
         "Always-on floor with citations, labelled degraded vs full web search."),
    _row("duckduckgo-ia", "DuckDuckGo Instant Answers", "search",
         "keyless_new", "catalog_only",
         "No published cap",
         "Query only",
         "Archived API rules: commercial use needs DuckDuckGo approval + attribution",
         "Catalog only in v35",
         "Removed from automatic paid-app routing until commercial approval exists; Wikipedia/HN floor serves instead."),
    _row("openverse-stock", "Openverse + Wikimedia + NASA + Internet Archive", "image/video/audio stock",
         "keyless_new", "auto",
         "Anonymous rate limits per lane; 429 lane named, others serve",
         "Query only",
         "Per-item licence + attribution shown; commercial filter on",
         "Theater legal catalog / stock search / studios",
         "Legal-free media only; true 4K badge only on verified 2160p source."),
    _row("browser-cpu", "Browser CPU deterministic AI (Magic original code)",
         "summarize/keywords/mood/readability/embeddings-search/language-guess/moderation-flags",
         "keyless_new", "auto",
         "Unlimited on-device; zero payload beyond app JS; works offline",
         "Nothing leaves the device",
         "Magic's own original code — no third-party licence",
         "Every planet detail (Keyless AI panel), studios, search rerank, support/moderation pre-check",
         "Extractive/deterministic, labelled as such — never dressed up as a frontier LLM."),
    _row("browser-speech", "Browser speech synthesis (+ recognition where supported)",
         "voice TTS/STT", "keyless_new", "auto",
         "Device/browser dependent; text fallback always present",
         "TTS on-device; some browsers send recognition audio to their vendor — labelled, opt-in mic only",
         "Browser platform feature",
         "Gody/citizens/characters/companion/Sovereign speech-to-speech, summon phrases",
         "No key, no upload for on-device voices; captions/transcript always."),
    _row("seeded-worlds", "Deterministic seeded world/story/citizen engines (Magic original)",
         "planets/story/quests/citizens/faces/detail", "keyless_new", "auto",
         "1,000,153 base planets generated from seed + handcrafted flagships; LOD honest",
         "On-device/server CPU generation, no user content sent anywhere",
         "Magic's own original code/content",
         "Every planet/detail/story/quest/citizen/Theater originals/home/ship/avatar",
         "The reliability floor: full AI-feeling worlds even if every external lane is down."),
    # ---- Existing installed key lanes (remain, labelled) ----
    _row("cloudflare", "Cloudflare Workers AI", "chat/image/embeddings/STT/TTS/translation/vision",
         "existing_key", "auto",
         "10,000 free Neurons/day, resets 00:00 UTC; 429 past allowance on Free plan, never bills",
         "Zero-data-retention models where marked; per-model licences",
         "Commercial OK on free allocation; some frontier models need Paid plan — never routed",
         "Primary non-Google brain + FLUX image lane",
         "Already installed. Keep account on Free plan; do not enable prepaid/unified billing."),
    _row("openrouter", "OpenRouter free router", "chat/code/reasoning",
         "existing_key", "auto",
         "Free-model daily request quota (e.g. 50/day, depends on credits bought — never top up to raise it)",
         "Upstream provider terms/privacy vary; serving model labelled",
         "Per upstream model/provider",
         "Second non-Google brain lane",
         "Already installed. Our alternate picks filter Google/NVIDIA upstreams; router's own pick is labelled."),
    _row("tavily", "Tavily search", "search/research", "existing_key", "auto",
         "1,000 free API credits/month, no card; PAYG must stay off",
         "Query sent to Tavily",
         "Per Tavily terms",
         "Oracle Lantern first keyed search lane",
         "Already installed/keyed-verify server-side."),
    _row("unsplash", "Unsplash stock", "image stock", "existing_key", "auto",
         "Key present in Vercel; per-item licence + attribution",
         "Query only", "Unsplash licence, attribution shown",
         "Stock image lane", "Already installed."),
    _row("gemini", "Google Gemini Flash-Lite", "chat", "existing_key",
         "fallback_labelled",
         "Free-tier per-model quotas; free-tier content may be used by Google to improve products (region-dependent)",
         "Prompts leave to Google — last fallback only",
         "Free tier conditional; EEA/CH/UK end-user limits in 2026 terms",
         "Labelled last fallback only — never default, never sole brain, no Google sign-in",
         "James: other AI besides Google. Gemini tries only after non-Google + keyless lanes."),
    _row("prior-queue", "Prior verified keys (Exa/Linkup/TinyFish/Brave/You.com/Diffbot/Z.ai/SiliconFlow/Requesty/Gonka/Speechmatics/Resend + R2/B2)",
         "search/chat/voice/email/storage", "existing_key", "fallback_labelled",
         "Per-provider free quotas; Brave prepay $0, auto-reload off, never top up",
         "Per-provider; Requesty/Gonka/SiliconFlow commercial+privacy caution — no private data",
         "Mixed — see provider-health notes per lane",
         "Activate only if James pastes from the prior queue",
         "v35 does NOT expand this queue and adds no new paste asks; app is fully functional without it."),
    # ---- Rejected / never auto-route (matrix only) ----
    _row("cerebras", "Cerebras", "chat", "rejected_key_required", "never_auto",
         "One-time $5 trial credit after verified payment method, 30-day expiry, dev/eval not production",
         "—", "Trial terms bar production reliance",
         "None", "Removed from free paste framing. Do not add a payment method for this lane."),
    _row("aihubmix", "AIHubMix", "chat", "rejected_key_required", "never_auto",
         "10 trial calls; sustained free quota needs $1+ top-up",
         "—", "Top-up gated", "None",
         "Never top up. Existing verified key does not make it genuinely free at scale."),
    _row("soniox", "Soniox", "voice STT", "rejected_key_required", "never_auto",
         "No free API credits; ~$0.10-0.12/hour metered",
         "—", "Metered paid", "None",
         "Metered guard stays off unless James explicitly approves spending."),
    _row("cohere", "Cohere trial", "chat/embeddings", "rejected_key_required",
         "never_auto", "1,000 trial calls/month",
         "Trial prompts may train unless controls off",
         "Explicitly not for production/commercial use",
         "Owner/demo only (existing guard)", "Never a user lane."),
    _row("huggingface-inference", "Hugging Face Inference Providers", "models",
         "rejected_key_required", "catalog_only",
         "Free accounts get no monthly inference credits",
         "—", "Credits/PRO required",
         "Spaces launch/embed directory planets only, labelled",
         "Never claimed as inside integration."),
    _row("grexlabs", "GrexLabs keyless aggregator", "chat", "rejected_key_required",
         "never_auto", "Claimed keyless :free, anon ~100/day/IP",
         "Young aggregator; prompts may be retained upstream; operator/terms unverifiable",
         "Unverified", "Explicit opt-in only, off by default",
         "Keyless but unverifiable — excluded from required path per James reliability direction."),
    _row("trial-lanes", "Scaleway/Inception/Qwen DashScope/Fireworks/Baseten/Friendli/Vercel AI Gateway credit/Agnes/FreeInference/Kado/SEA-LION/LLM7",
         "chat", "rejected_key_required", "never_auto",
         "Finite trial/starter credit, ad-funded, research-logging, or unstated commercial terms",
         "Research/ad lanes may log or inject sponsored context",
         "Trial/non-commercial/unstated",
         "None — catalog/matrix only",
         "A configured key must never spend or serve users off-licence; gateway excludes them."),
    _row("skipped", "Groq / SambaNova / NVIDIA direct / Pexels / Freesound / DeepL",
         "various", "rejected_key_required", "never_auto",
         "—", "—", "James skipped/dropped these",
         "None", "Do not add or push unless James asks again."),
    _row("music-video-gen", "Hosted AI music / photoreal video generators (Suno/Udio/ElevenLabs Music/Stable Audio hosted etc.)",
         "music/video", "rejected_key_required", "catalog_only",
         "Free plans mostly ban commercial use/downloads; no clean keyless commercial API found Dec 24, 2026",
         "—", "Free-plan commercial bans",
         "Launch-only directory planets labelled; inside = Nebula Songforge CPU WAV (<=60s, no singing claimed) + Starframe animated WebM",
         "Honest limit: no keyless commercial singing/photoreal-video lane exists to wire; never faked."),
    _row("translation-hosted", "Hosted translation APIs (LibreTranslate public/MyMemory/Azure/Google/DeepL)",
         "translation", "rejected_key_required", "catalog_only",
         "Public LibreTranslate needs paid key; MyMemory anon ~5k chars/day with unclear commercial grant; others card/billing or James-skipped",
         "Text leaves device",
         "Unclear/paid/skipped",
         "Inside = browser Translator API where the device offers it + deterministic language guess; else labelled launch handoff",
         "No keyless commercial translation lane clean enough to auto-route user text."),
]

#: Capability coverage: every app surface -> keyless lane(s) +
#: deterministic fallback. Used by QA/delta; keep in sync with
#: providerHealth.ts + manual.ts copy.
CAPABILITY_COVERAGE: dict[str, dict] = {
    "planets_detail_story_quests_citizens": {
        "keyless": ["seeded-worlds", "browser-cpu", "kilo", "pollinations-text"],
        "existing": ["cloudflare", "openrouter"],
        "fallback": "deterministic seeded story/citizen brains, labelled",
    },
    "theater_originals_catalog": {
        "keyless": ["seeded-worlds", "openverse-stock", "browser-cpu"],
        "existing": ["cloudflare"],
        "fallback": "legal-free catalog + CPU canvas originals; 4K only verified 2160p",
    },
    "studios_tools_makers_skills": {
        "keyless": ["browser-cpu", "pollinations-image", "ai-horde", "kilo"],
        "existing": ["cloudflare", "openrouter", "unsplash"],
        "fallback": "CPU Canvas/WebM/WAV tools, honest limits labelled",
    },
    "search_oracle": {
        "keyless": ["keyless-search", "openverse-stock"],
        "existing": ["tavily"],
        "fallback": "Wikipedia/HN cited floor, degraded labelled, no source = no charge",
    },
    "gody_sovereign_agents": {
        "keyless": ["kilo", "pollinations-text", "browser-speech", "browser-cpu"],
        "existing": ["cloudflare", "openrouter"],
        "fallback": "deterministic in-character replies labelled; owner data never sent to keyless lanes",
    },
    "home_ship_avatar_companion": {
        "keyless": ["seeded-worlds", "browser-speech", "browser-cpu"],
        "existing": ["cloudflare", "openrouter"],
        "fallback": "seeded personalities + on-device voice",
    },
    "marketplace_support_moderation": {
        "keyless": ["browser-cpu"],
        "existing": ["cloudflare"],
        "fallback": "deterministic lexicon/rule pre-checks + human report/block, free safety actions",
    },
    "voice_summon_speech": {
        "keyless": ["browser-speech"],
        "existing": [],
        "fallback": "typed/touch/keyboard/controller always work; ElevenLabs license-hold unchanged",
    },
}


def matrix_summary() -> dict:
    out: dict[str, int] = {}
    for row in MATRIX:
        out[row["class"]] = out.get(row["class"], 0) + 1
    out["total"] = len(MATRIX)
    out["new_keys_for_james"] = 0
    return out


# ------------------------------------------------------------------
# Per-surface routing plan (Dec 24, 2026 brain upgrade).
# Capability map per surface + health-aware fallback order, as data
# the gateway/Sovereign/QA can all read. Rules unchanged: existing
# non-Google lanes, then keyless, then prior-queue keyed lanes only
# if already pasted, Gemini LAST and labelled, deterministic CPU
# fallback after that (labelled, uncharged on failure). Trial/card/
# top-up/ad/research/license-barred lanes (NEVER_AUTO_ROUTE) are
# excluded even if a caller lists them as configured.
# ------------------------------------------------------------------

#: surface -> (capability, ordered candidate lanes, deterministic floor)
SURFACE_ROUTING: dict[str, dict] = {
    "gody_chat": {
        "capability": "chat",
        "lanes": ["cloudflare_workers_ai", "openrouter", "kilo",
                  "pollinations", "zai", "siliconflow", "requesty",
                  "gonka", "gemini"],
        "floor": "deterministic in-character reply, labelled",
        "privacy": "public planet/tool content only; owner data never "
                   "sent to keyless lanes",
    },
    "sovereign_owner": {
        "capability": "chat",
        "lanes": ["cloudflare_workers_ai", "openrouter", "kilo",
                  "pollinations", "gemini"],
        "floor": "deterministic briefing from brain memory banks "
                 "(core/brain_knowledge.py), labelled",
        "privacy": "owner finances/users/workforce answered from local "
                   "records only — never sent to keyless/public lanes",
    },
    "citizen_character": {
        "capability": "chat",
        "lanes": ["kilo", "pollinations", "cloudflare_workers_ai",
                  "openrouter", "gemini"],
        "floor": "seeded deterministic citizen brain, labelled",
        "privacy": "planet/story content only; citizens have no owner "
                   "or other-user data access",
    },
    "studios_makers": {
        "capability": "generation",
        "lanes": ["cloudflare_workers_ai", "openrouter", "kilo",
                  "pollinations", "gemini"],
        "floor": "browser/serverless CPU tools (Canvas/WebM/WAV), "
                 "honest limits labelled",
        "privacy": "user creation prompts only with their action; "
                   "charge only on real success",
    },
    "search_oracle": {
        "capability": "search",
        "lanes": ["tavily", "keyless-search"],
        "floor": "Wikipedia/Hacker News cited floor, degraded "
                 "labelled; no source = no charge",
        "privacy": "query only",
    },
    "voice_speech": {
        "capability": "voice",
        "lanes": ["browser-speech"],
        "floor": "typed/touch/keyboard/controller always work; "
                 "captions + transcript always present",
        "privacy": "on-device TTS; recognition vendor-labelled, "
                   "opt-in mic only",
    },
    "image_media": {
        "capability": "image",
        "lanes": ["cloudflare_workers_ai", "pollinations-image",
                  "ai-horde"],
        "floor": "seeded planet art / CPU canvas, labelled",
        "privacy": "public-cache caution on keyless image lanes; no "
                   "private images",
    },
}


def routing_plan(surface: str, configured: set[str] | None = None,
                 now: float | None = None) -> dict:
    """Health-aware fallback order for one surface.

    ``configured=None`` means "assume the lane could be present"
    (plan view); pass the actually-configured set for a live view —
    unconfigured keyed lanes are then listed as ``key_pending``,
    never silently tried or claimed live. Keyless/browser lanes need
    no configuration. Circuit-open lanes rest (skipped, named);
    never-auto-route lanes are excluded outright; Gemini, when
    present, is always last among real lanes and labelled.
    """
    spec = SURFACE_ROUTING.get(surface)
    if spec is None:
        return {"surface": surface, "known": False,
                "surfaces": sorted(SURFACE_ROUTING),
                "note": "unknown surface — no route invented"}
    keyless = {"kilo", "pollinations", "pollinations-image", "ai-horde",
               "keyless-search", "browser-speech", "browser-cpu",
               "seeded-worlds"}
    order, resting, key_pending, excluded = [], [], [], []
    for lane in spec["lanes"]:
        if lane in NEVER_AUTO_ROUTE:
            excluded.append(lane)
            continue
        if circuit_open(lane, now=now):
            resting.append(lane)
            continue
        if (configured is not None and lane not in keyless
                and lane not in configured):
            key_pending.append(lane)
            continue
        order.append({
            "lane": lane, "tier": lane_tier(lane),
            "keyless": lane in keyless,
            "label": ("Gemini — labelled last fallback, never default"
                      if lane == "gemini" else
                      "keyless free lane, shared quota, labelled"
                      if lane in keyless else
                      "existing installed free lane"),
            "circuit": circuit_snapshot(now=now).get(
                lane, {"state": "closed", "failures": 0}),
        })
    # Tier order is the contract; Gemini (tier 9) can never jump ahead.
    order.sort(key=lambda row: row["tier"])
    return {
        "surface": surface, "known": True,
        "capability": spec["capability"], "order": order,
        "resting_circuit_open": resting, "key_pending": key_pending,
        "excluded_never_auto": excluded,
        "deterministic_floor": spec["floor"], "privacy": spec["privacy"],
        "gemini_last_labelled": all(
            row["lane"] != "gemini" or i == len(order) - 1
            for i, row in enumerate(order)),
        "charge_rule": "charge only on real success; fallthrough and "
                       "deterministic floor failures are uncharged",
    }
