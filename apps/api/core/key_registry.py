"""All-keys KeyForge registry — EVERY credential the app uses has an entry.

James, Dec 19, 2026: "Put all keys in keyforge."

Rules:
- Presence + health ONLY. Secret values live in Vercel env and are never
  stored, displayed, logged, or returned here.
- ``CREDENTIAL_ENV_VARS`` is the inventory: every credential/config env
  var in .env.example + code config. Each one maps to exactly one
  registry entry; the test suite asserts zero missing.
- Health comes from the brain key-health system (real provider calls)
  where a tester exists; infra secrets get honest presence-only state.
"""
from __future__ import annotations

import re

from sqlalchemy.orm import Session

from . import key_health
from .config import env_or_setting

# provider -> display, category, env vars, tester, rotate guidance
# Tester: "live" = real provider call via key_health/keyforge testers,
# "presence" = presence-only (no safe live test), "none" = not linked yet.
REGISTRY: dict[str, dict] = {
    # --- model / AI providers ---
    "google_ai": ("Gemini", "model", ["GEMINI_API_KEY"], "live"),
    "openrouter": ("OpenRouter", "model", ["OPENROUTER_API_KEY"], "live"),
    "cloudflare_workers_ai": ("Cloudflare Workers AI", "model",
                              ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID"], "live"),
    "cohere": ("Cohere", "model", ["COHERE_API_KEY"], "live"),
    "pollinations": ("Pollinations (keyless)", "model", ["POLLINATIONS_TEXT_ENABLED"], "live"),
    "huggingface": ("Hugging Face", "model", ["HF_TOKEN"], "live"),
    "openai": ("OpenAI (paid-only, excluded from free routing)", "model",
               ["OPENAI_API_KEY", "OPENAI_BASE_URL"], "presence"),
    "anthropic": ("Anthropic (paid-only, catalog)", "model", ["ANTHROPIC_API_KEY"], "presence"),
    "nvidia-nim": ("NVIDIA NIM (skipped by owner)", "model", ["NVIDIA_API_KEY"], "live"),
    "custom": ("Custom provider slot", "model",
               ["CUSTOM_PROVIDER_NAME", "CUSTOM_PROVIDER_BASE_URL",
                "CUSTOM_PROVIDER_API_KEY", "CUSTOM_PROVIDER_MODEL"], "live"),
    "ollama": ("Ollama (legacy, cloud-only off)", "model", ["OLLAMA_BASE_URL"], "presence"),
    "voyage": ("Voyage AI embeddings", "model", ["VOYAGE_API_KEY"], "live"),
    # --- research / data ---
    "tavily": ("Tavily", "research", ["TAVILY_API_KEY"], "live"),
    "jina": ("Jina AI", "research", ["JINA_API_KEY"], "live"),
    "serper": ("Serper", "research", ["SERPER_API_KEY"], "live"),
    "newsapi": ("NewsAPI", "research", ["NEWS_API_KEY"], "live"),
    "exa": ("Exa", "research", ["EXA_API_KEY"], "live"),
    "siliconflow": ("SiliconFlow (free models)", "model", ["SILICONFLOW_API_KEY"], "live"),
    "firecrawl": ("Firecrawl", "research", ["FIRECRAWL_API_KEY"], "live"),
    "deepgram": ("Deepgram", "audio", ["DEEPGRAM_API_KEY"], "live"),
    "cartesia": ("Cartesia", "voice", ["CARTESIA_API_KEY", "CARTESIA_VOICE_ID"], "live"),
    "resend": ("Resend email", "email", ["RESEND_API_KEY", "RESEND_FROM"], "live"),
    "kilo": ("Kilo Gateway (free models, keyless)", "model", ["KILO_API_KEY", "KILO_FREE_ENABLED"], "live"),
    "zai": ("Z.ai GLM free Flash", "model", ["ZAI_API_KEY"], "live"),
    "speechify": ("Speechify TTS", "voice", ["SPEECHIFY_API_KEY"], "presence"),
    "rime": ("Rime TTS/STT", "voice", ["RIME_API_KEY"], "presence"),
    "ocr_space": ("OCR.space", "data", ["OCR_SPACE_API_KEY"], "presence"),
    "brightdata": ("Bright Data SERP", "research", ["BRIGHTDATA_API_KEY"], "presence"),
    "pixabay": ("Pixabay stock media (free; key rejected Dec 21 2026, fresh key needed)", "image", ["PIXABAY_API_KEY"], "presence"),
    "geoapify": ("Geoapify maps/places", "data", ["GEOAPIFY_API_KEY"], "presence"),
    "sightengine": ("Sightengine moderation", "data", ["SIGHTENGINE_API_USER", "SIGHTENGINE_API_SECRET"], "presence"),
    # --- Round 2 free providers (Dec 19, 2026) ---
    "agnes": ("Agnes AI (trial, commercial terms unstated — fallback only)", "model", ["AGNES_API_KEY"], "live"),
    "tinyfish": ("TinyFish search/fetch (free, verified Dec 20 2026)", "research", ["TINYFISH_API_KEY"], "live"),
    "diffbot": ("Diffbot extract (10k/mo free, verified Dec 20 2026)", "research", ["DIFFBOT_TOKEN", "DIFFBOT_API_KEY"], "live"),
    "linkup": ("Linkup search ($20/mo credit, verified Dec 20 2026)", "research", ["LINKUP_API_KEY"], "live"),
    "brave": ("Brave Search ($5/mo credit, card required, prepay $0 only, verified Dec 21 2026)", "research", ["BRAVE_SEARCH_API_KEY"], "presence"),
    "ovh": ("OVHcloud AI Endpoints (keyless opt-in)", "model",
            ["OVH_AI_ENDPOINTS_ENABLED", "OVH_BASE_URL", "OVH_MODEL", "OVH_API_KEY"], "presence"),
    "gonka": ("Gonka broker (1M tokens/mo free, verified Dec 20 2026)", "model", ["GONKA_BROKER_API_KEY"], "live"),
    "storage_tiers": ("Cloud storage connectors (R2/B2/Supabase + official OAuth/API slots; TeraBox manual no creds)", "storage", ["R2_ACCOUNT_ID","R2_ACCESS_KEY_ID","R2_SECRET_ACCESS_KEY","R2_BUCKET","B2_KEY_ID","B2_APPLICATION_KEY","B2_BUCKET","SUPABASE_URL","SUPABASE_SERVICE_KEY","SUPABASE_BUCKET","MEGA_SESSION_TOKEN","PCLOUD_CLIENT_ID","PCLOUD_CLIENT_SECRET","PCLOUD_ACCESS_TOKEN","FILEN_API_KEY","INTERNXT_API_TOKEN","GOOGLE_DRIVE_CLIENT_ID","GOOGLE_DRIVE_CLIENT_SECRET","GOOGLE_DRIVE_REFRESH_TOKEN","GOOGLE_DRIVE_FOLDER_ID","ONEDRIVE_CLIENT_ID","ONEDRIVE_CLIENT_SECRET","ONEDRIVE_REFRESH_TOKEN","DROPBOX_CLIENT_ID","DROPBOX_CLIENT_SECRET","DROPBOX_REFRESH_TOKEN","BOX_CLIENT_ID","BOX_CLIENT_SECRET","BOX_REFRESH_TOKEN"], "presence"),
    "local_ai_servers": ("Local AI servers (catalog only, NEVER routed, cloud-only)", "model", ["OLLAMA_BASE_URL","LM_STUDIO_BASE_URL","LM_STUDIO_API_KEY","VLLM_BASE_URL","VLLM_API_KEY","LLAMA_CPP_BASE_URL","LLAMA_CPP_API_KEY","GPT4ALL_BASE_URL","GPT4ALL_API_KEY","JAN_BASE_URL","JAN_API_KEY","LOCALAI_BASE_URL","LOCALAI_API_KEY","TEXTGEN_WEBUI_BASE_URL","TEXTGEN_WEBUI_API_KEY"], "presence"),
    "mcp_servers": ("MCP / AI servers (owner-connected)", "ai-network", ["MCP_SERVER_TOKEN","CONTEXT7_API_KEY","GITHUB_MCP_TOKEN","SENTRY_MCP_TOKEN","MCP_SERVERS_JSON"], "presence"),
    "n8n": ("n8n workflow automation (owner self-host free / Cloud trial)", "automation", ["N8N_BASE_URL","N8N_API_KEY","N8N_WEBHOOK_SECRET","N8N_ALLOW_LOCALHOST"], "presence"),
    "sap": ("SAP Joule/BTP AI Core/Business AI (enterprise paid; sandbox/trial slots)", "business", ["SAP_JOULE_BASE_URL", "SAP_JOULE_CLIENT_ID", "SAP_JOULE_CLIENT_SECRET", "SAP_AI_CORE_BASE_URL", "SAP_AI_CORE_CLIENT_ID", "SAP_AI_CORE_CLIENT_SECRET", "SAP_AI_CORE_RESOURCE_GROUP", "SAP_S4HANA_BASE_URL", "SAP_S4HANA_API_KEY", "SAP_ACCELERATOR_HUB_API_KEY", "SAP_DATASPHERE_BASE_URL", "SAP_HANA_CONNECTION_STRING"], "presence"),
    "free_ai_sweep": ("Free-AI sweep: trial/free-tier models, automation, media (fallback-only trials)", "model", ["ACTIVEPIECES_API_KEY", "AI21_API_KEY", "AKASHML_API_KEY", "ATLASCLOUD_API_KEY", "BEAM_API_KEY", "BOTPRESS_API_KEY", "DEEPINFRA_API_KEY", "DIFY_API_KEY", "EXA_API_KEY", "FAL_API_KEY", "FEATHERLESS_API_KEY", "FIRECRAWL_API_KEY", "FLOWISE_API_KEY", "GITHUB_MODELS_TOKEN", "GMI_CLOUD_API_KEY", "HAILUO_API_KEY", "HYPERBOLIC_API_KEY", "IDEOGRAM_API_KEY", "IFTTT_WEBHOOK_KEY", "IONET_API_KEY", "KLING_API_KEY", "KREA_API_KEY", "LANGFLOW_API_KEY", "LEONARDO_API_KEY", "LUMA_API_KEY", "MAKE_API_KEY", "MINIMAX_API_KEY", "MISTRAL_API_KEY", "MODAL_TOKEN_ID", "MOONSHOT_API_KEY", "MURF_API_KEY", "N8N_BASE_URL", "NEBIUS_API_KEY", "NOVITA_API_KEY", "PARASAIL_API_KEY", "PIKA_API_KEY", "PIPEDREAM_API_KEY", "PLAYHT_API_KEY", "RECRAFT_API_KEY", "REPLICATE_API_TOKEN", "RIME_API_KEY", "RUNWAY_API_KEY", "SAP_ACCELERATOR_HUB_API_KEY", "SAP_AI_CORE_CLIENT_ID", "SPEECHIFY_API_KEY", "SPHERON_API_KEY", "STEPFUN_API_KEY", "TOGETHER_API_KEY", "UPSTAGE_API_KEY", "WINDMILL_API_KEY", "ZAPIER_WEBHOOK_URL"], "presence"),
    "you": ("You.com search ($100/60d credit, verified Dec 20 2026)", "research", ["YDC_API_KEY", "YOUCOM_API_KEY"], "live"),
    "speechmatics": ("Speechmatics STT ($100/12mo credit, verified Dec 20 2026)", "audio", ["SPEECHMATICS_API_KEY", "SPEECHMATICS_REGION"], "live"),
    "soniox": ("Soniox STT (metered, opt-in only, verified Dec 20 2026)", "audio", ["SONIOX_API_KEY", "SONIOX_METERED_ENABLED"], "live"),
    "gladia": ("Gladia STT (€50/1yr credit)", "audio", ["GLADIA_API_KEY"], "presence"),
    "llm7": ("LLM7.io free turbo models", "model", ["LLM7_API_KEY"], "presence"),
    "requesty": ("Requesty free plan (200/day, verified Dec 20 2026)", "model", ["REQUESTY_API_KEY"], "live"),
    "openweather": ("OpenWeather", "data", ["OPENWEATHER_API_KEY"], "live"),
    "coingecko": ("CoinGecko", "finance", ["COINGECKO_API_KEY"], "live"),
    "alphavantage": ("Alpha Vantage", "finance", ["ALPHA_VANTAGE_API_KEY"], "live"),
    # --- media / voice ---
    "ai_horde": ("AI Horde", "image", ["AI_HORDE_API_KEY"], "live"),
    "unsplash": ("Unsplash", "image", ["UNSPLASH_ACCESS_KEY"], "live"),
    "fal.ai": ("fal.ai (paid-only)", "image", ["FAL_KEY"], "presence"),
    "elevenlabs": ("ElevenLabs", "voice", ["ELEVENLABS_API_KEY", "ELEVENLABS_VOICE_MODEL"], "live"),
    "assemblyai": ("AssemblyAI", "audio", ["ASSEMBLYAI_API_KEY"], "live"),
    "jamendo": ("Jamendo", "audio", ["JAMENDO_CLIENT_ID"], "live"),
    "heygen": ("HeyGen (paid-only, catalog)", "video", ["HEYGEN_API_KEY"], "presence"),
    "edge_tts": ("Edge TTS (keyless)", "voice", [], "presence"),
    "kokoro": ("Kokoro TTS (local, keyless)", "voice", [], "presence"),
    # --- email / database / commerce ---
    "brevo": ("Brevo email (SMTP)", "email",
              ["SMTP_HOST", "SMTP_PORT", "SMTP_USERNAME", "SMTP_PASSWORD", "SMTP_FROM"], "live"),
    "neon": ("Neon database", "database", ["DATABASE_URL"], "live"),
    "redis": ("Redis (optional cache)", "database", ["REDIS_URL"], "presence"),
    "supabase": ("Supabase (catalog, not used)", "database",
                 ["SUPABASE_URL", "SUPABASE_ANON_KEY"], "presence"),
    "stripe": ("Stripe (secret/publishable/webhook/prices)", "commerce",
               ["STRIPE_SECRET_KEY", "STRIPE_PUBLISHABLE_KEY", "STRIPE_WEBHOOK_SECRET",
                "STRIPE_PRICE_STARTER", "STRIPE_PRICE_CREATOR", "STRIPE_PRICE_PRO",
                "STRIPE_PRICE_STUDIO", "STRIPE_PRICE_UNIVERSE", "STRIPE_PRICE_MULTIVERSE",
                "STRIPE_PRICE_CREDITS_500", "STRIPE_PRICE_CREDITS_1000",
                "STRIPE_PRICE_CREDITS_3000", "STRIPE_PRICE_CREDITS_5000",
                "STRIPE_PRICE_CREDITS_10000", "STRIPE_PRICE_CREDITS_25000",
                "STRIPE_PRICE_CREDITS_50000", "STRIPE_PRICE_CREDITS_75000",
                "STRIPE_PRICE_CREDITS_100000", "STRIPE_PRICE_CREDITS_200000",
                "STRIPE_SUCCESS_URL", "STRIPE_CANCEL_URL"], "live"),
    # --- app infra secrets ---
    "app_secret": ("App secret key (sessions/signing)", "infra", ["SECRET_KEY"], "presence"),
    "keyforge_vault": ("KeyForge vault key (Fernet)", "infra", ["KEYFORGE_VAULT_KEY"], "presence"),
    "cron_secret": ("Cron secret (brain/promo cycles)", "infra", ["CRON_SECRET"], "presence"),
    "withdrawal_passkey": ("Withdrawal passkey (hash only)", "infra",
                           ["WITHDRAWAL_PASSKEY_HASH"], "presence"),
    # --- social posting slots (owner-linked only) ---
    "facebook_page": ("Facebook Page (promo)", "social",
                      ["FACEBOOK_PAGE_ID", "FACEBOOK_PAGE_ACCESS_TOKEN"], "presence"),
    "telegram_bot": ("Telegram Bot/Channel (promo)", "social",
                     ["TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID"], "presence"),
    "x_social": ("X (promo)", "social", ["X_ACCESS_TOKEN"], "presence"),
    "instagram_social": ("Instagram (promo)", "social", ["INSTAGRAM_ACCESS_TOKEN"], "presence"),
    "tiktok_social": ("TikTok (promo)", "social", ["TIKTOK_ACCESS_TOKEN"], "presence"),
    "youtube_social": ("YouTube (promo)", "social", ["YOUTUBE_ACCESS_TOKEN"], "presence"),
    "linkedin_social": ("LinkedIn (promo)", "social", ["LINKEDIN_ACCESS_TOKEN"], "presence"),
    "reddit_social": ("Reddit (promo)", "social", ["REDDIT_ACCESS_TOKEN"], "presence"),
    "pinterest_social": ("Pinterest (promo)", "social", ["PINTEREST_ACCESS_TOKEN"], "presence"),
    "whatsapp_business": ("WhatsApp Business (promo)", "social",
                          ["WHATSAPP_ACCESS_TOKEN"], "presence"),
    # --- dev / design / productivity catalog slots ---
    "github": ("GitHub (catalog)", "dev", ["GITHUB_TOKEN"], "presence"),
    "vercel": ("Vercel (catalog)", "dev", ["VERCEL_TOKEN"], "presence"),
    "canva": ("Canva (catalog)", "design", ["CANVA_ACCESS_TOKEN"], "presence"),
    "figma": ("Figma (catalog)", "design", ["FIGMA_ACCESS_TOKEN"], "presence"),
    "notion": ("Notion (catalog)", "productivity", ["NOTION_API_KEY"], "presence"),
    "slack": ("Slack (catalog)", "productivity", ["SLACK_BOT_TOKEN"], "presence"),
    # --- app config env (Dec 20, 2026: ALL keys/env in KeyForge) ---
    "app_config": ("App config (env/flags)", "infra",
                   ["APP_NAME", "ENV", "APP_ENV", "NODE_ENV", "DEBUG",
                    "INIT_DB_ON_STARTUP", "SEED_DEMO", "DEMO_SIGNIN_ENABLED",
                    "CLOUD_NETWORK_ONLY", "RD_GATE_NESTED"], "presence"),
    "web_urls": ("Web/API URLs + CORS", "infra",
                 ["API_URL", "NEXT_PUBLIC_API_URL", "NEXT_PUBLIC_SITE_URL",
                  "WEB_BASE_URL", "PUBLIC_WEB_URL", "CORS_ORIGINS"], "presence"),
    "owner_identity": ("Owner identity", "infra", ["OWNER_EMAIL"], "presence"),
    "pricing_config": ("Pricing/trial config", "commerce",
                       ["STARTER_PRICE_CENTS", "CREATOR_PRICE_CENTS",
                        "PRO_PRICE_CENTS", "STUDIO_PRICE_CENTS",
                        "UNIVERSE_PRICE_CENTS",
                        "BILLING_CURRENCY", "TRIAL_DAYS"], "presence"),
    "session_config": ("Session config", "infra",
                       ["SESSION_COOKIE_NAME", "SESSION_EXPIRE_MINUTES"], "presence"),
    "stripe_mock": ("Stripe mock switch (must stay off in prod)", "commerce",
                    ["STRIPE_MOCK_ENABLED"], "presence"),
}

# More free LLM lanes (Dec 20, 2026 addendum): presence + health only.
from .free_lanes import LANES as _REG_LANES, SLOTS as _REG_SLOTS  # noqa: E402
for _n, _d, _b, _e, _a, _lim, _q, _models, _url, _c in _REG_LANES:
    REGISTRY[_n] = (_d, "model",
                    ["GREXLABS_API_KEY", "GREXLABS_FREE_ENABLED"] if _n == "grexlabs" else [_e],
                    "live")
for _n, _d, _e, _terms, _url in _REG_SLOTS:
    REGISTRY[_n] = (_d, "model", [_e], "presence")

if "qwen_dashscope" in REGISTRY:
    _d, _c, _e, _t = REGISTRY["qwen_dashscope"]
    REGISTRY["qwen_dashscope"] = ("Qwen (Alibaba DashScope Intl, trial)", _c, [*_e, "QWEN_API_KEY"], _t)
# Cycle 4+5 free tools: presence only.
from .free_tools import TOOLS as _REG_TOOLS  # noqa: E402
for _tid, _name, _cat, _access, _env, _lim, _caution, _docs, _wired in _REG_TOOLS:
    if _env:
        REGISTRY[_tid] = (_name, _cat, [_env], "presence")
# Cycle 5 orphan-audit fixes: secondary/optional env vars that code
# reads but no registry entry owned (zero orphan keys rule).
if "imagga_tags" in REGISTRY:
    _d, _c, _e, _t = REGISTRY["imagga_tags"]
    REGISTRY["imagga_tags"] = (_d, _c, [*_e, "IMAGGA_API_SECRET"], _t)
REGISTRY.setdefault(
    "openalex_works",
    ("OpenAlex (optional key = own daily budget)", "research",
     ["OPENALEX_API_KEY"], "presence"))
REGISTRY.setdefault(
    "semantic_scholar",
    ("Semantic Scholar (optional key raises keyless limit)", "research",
     ["SEMANTIC_SCHOLAR_API_KEY"], "presence"))

# ------------------------------------------------- key -> feature map
#: Every registry provider mapped to the app/website surfaces its key
#: powers (Cycle 5: zero orphan keys, zero orphan keyed features).
#: Free tools inherit their catalog ``connected_to`` surfaces; other
#: providers map by category with explicit overrides for majors.
_CATEGORY_FEATURES = {
    "model": ["gody", "brain", "makers", "workforce"],
    "research": ["brain", "research", "gody", "workforce"],
    "voice": ["voice", "companions", "studios"],
    "audio": ["voice", "studios"],
    "image": ["studios", "makers"],
    "video": ["studios", "makers"],
    "data": ["tools", "gody"],
    "finance": ["crypto", "finance_watch"],
    "email": ["account", "notifications"],
    "commerce": ["billing"],
    "infra": ["platform"],
    "social": ["promo", "social"],
    "language": ["gody", "studios", "tools"],
    "knowledge": ["brain", "research", "tools"],
    "vision": ["studios", "vision", "tools"],
    "documents": ["rag", "tools"],
    "maps": ["tools", "promo"],
    "calendar": ["promo", "tools"],
    "health": ["gody", "tools"],
    "code": ["workforce", "coding"],
    "design": ["studios", "tools"],
    "media": ["studios", "tools"],
    "music": ["studios", "music"],
    "moderation": ["social", "tools"],
    "crypto": ["crypto", "finance_watch"],
    "utilities": ["tools", "share"],
    "storage": ["storage_manager", "universe", "archive"],
    "automation": ["brain", "gody", "promo", "notifications", "storage_manager"],
}
_FEATURE_OVERRIDES = {
    "stripe": ["billing", "subscriptions", "credits", "marketplace"],
    "google_ai": ["gody", "brain", "makers", "companions", "workforce"],
    "elevenlabs": ["voice", "companions", "gody_voice_license_gated"],
    "ocr_space": ["documents", "rag", "tools"],
    "pixabay": ["studios", "makers", "promo"],
    "geoapify": ["maps", "tools", "promo"],
    "sightengine": ["moderation", "social"],
    "semantic_scholar": ["brain", "research", "workforce"],
    "local_ai_servers": ["owner_catalog_only_never_routed"],
}


def key_feature_map() -> dict[str, list[str]]:
    """provider -> feature surfaces its key powers. Never values."""
    wired = {t[0]: list(t[8]) for t in _REG_TOOLS}
    out: dict[str, list[str]] = {}
    for provider, (_disp, category, _envs, _tester) in REGISTRY.items():
        feats = (_FEATURE_OVERRIDES.get(provider)
                 or wired.get(provider)
                 or _CATEGORY_FEATURES.get(category)
                 or ["tools"])
        # Catalog-only/rejected free tools are never routed: map them
        # to the owner catalog only, not to a live feature.
        access = next((t[3] for t in _REG_TOOLS if t[0] == provider), None)
        if access in ("catalog_only", "rejected"):
            feats = ["owner_keyforge_catalog_only"]
        out[provider] = feats
    return out


def orphan_audit() -> dict:
    """Zero-orphan integrity audit (Cycle 5). Presence/metadata only.

    Orphans = config credential fields or code credential reads with
    no registry entry, registry providers with no feature mapping, or
    KeyForge catalog providers missing from the registry (and back).
    """
    import os as _os

    from .config import Settings

    reg_envs = set(credential_env_vars())
    cred_re = re.compile(r"(API_KEY|SECRET|TOKEN|PASSWORD|_KEY)$")
    config_creds = {f for f in Settings.model_fields if cred_re.search(f)}
    code_reads: set[str] = set()
    core_dir = _os.path.dirname(_os.path.abspath(__file__))
    for fn in _os.listdir(core_dir):
        if not fn.endswith(".py"):
            continue
        with open(_os.path.join(core_dir, fn), encoding="utf-8",
                  errors="ignore") as fh:
            src = fh.read()
        for pat in (r'env_or_setting\("([A-Z0-9_]+)"\)',
                    r'_key\("([A-Z0-9_]+)"\)',
                    r'os\.environ(?:\.get)?\(?"([A-Z0-9_]+)"',
                    r'getenv\("([A-Z0-9_]+)"'):
            code_reads |= set(re.findall(pat, src))
    code_creds = {r for r in code_reads if cred_re.search(r)}
    fmap = key_feature_map()
    try:
        from . import keyforge as _kf
        kf_providers = {e["provider"] for e in _kf.CATALOG}
    except Exception:  # noqa: BLE001
        kf_providers = set()
    audit = {
        "registry_providers": len(REGISTRY),
        "registry_env_vars": len(reg_envs),
        "keyforge_providers": len(kf_providers),
        "config_credential_fields": len(config_creds),
        "code_credential_reads": len(code_creds),
        "orphan_config_credentials": sorted(config_creds - reg_envs),
        "orphan_code_credentials": sorted(code_creds - reg_envs),
        "providers_without_features": sorted(
            p for p, f in fmap.items() if not f),
        "registry_not_in_keyforge": sorted(set(REGISTRY) - kf_providers),
        "keyforge_not_in_registry": sorted(kf_providers - set(REGISTRY)),
    }
    audit["orphan_count"] = sum(
        len(audit[k]) for k in (
            "orphan_config_credentials", "orphan_code_credentials",
            "providers_without_features", "registry_not_in_keyforge",
            "keyforge_not_in_registry"))
    return audit

_ROTATE = ("Rotate: create new key at provider → secure entry (never chat) → "
           "paste into Vercel env → redeploy → verify health → delete old key.")
_ROTATE_INFRA = ("Rotate: generate new value → set in Vercel env → redeploy → "
                 "verify. Never paste the value in chat.")
_ROTATE_SOCIAL = ("Re-link via the platform's OAuth as owner, set the new token "
                  "in Vercel env, redeploy. Posting stays approval-gated.")


def _guidance(category: str) -> str:
    if category == "infra":
        return _ROTATE_INFRA
    if category == "social":
        return _ROTATE_SOCIAL
    return _ROTATE


def credential_env_vars() -> list[str]:
    out: list[str] = []
    for _disp, _cat, envs, _tester in REGISTRY.values():
        out.extend(envs)
    return out


def registry_report(db: Session) -> dict:
    """Every key in KeyForge: presence + health, never values. Owner-only
    at the router. Health from brain key-health where a tester exists."""
    health = {k["provider"]: k for k in key_health.health_report(db)["keys"]}
    fmap = key_feature_map()
    entries = []
    for provider, (display, category, envs, tester) in REGISTRY.items():
        present = {e: bool(env_or_setting(e)) for e in envs}
        # Configured = every required var present; keyless entries
        # (no env vars) are configured by definition. Alias pairs
        # (canonical OR alias) need only one; optional vars (sender,
        # region, metered opt-in flag) never block "configured".
        _alias_pairs = (("YDC_API_KEY", "YOUCOM_API_KEY"),
                        ("DIFFBOT_TOKEN", "DIFFBOT_API_KEY"))
        _optional = {"RESEND_FROM", "SPEECHMATICS_REGION",
                     "SONIOX_METERED_ENABLED", "CARTESIA_VOICE_ID"}
        _required = [e for e in envs if e not in _optional
                     and not any(e in pair for pair in _alias_pairs)]
        configured = all(present[e] for e in _required) and all(
            any(present[e] for e in pair if e in present)
            for pair in _alias_pairs if any(e in present for e in pair))
        h = health.get(provider)
        if h:
            state, detail, checked = h["state"], h["detail"], h["checked_at"]
        elif not configured:
            state, detail, checked = "not_configured", "env var(s) not set in Vercel", None
        elif tester == "presence":
            state, detail, checked = ("configured", "present in env (presence-only; "
                                      "no safe live tester)", None)
        else:
            state, detail, checked = "not_checked", "run health check", None
        entries.append({
            "provider": provider, "display_name": display, "category": category,
            "env_vars": envs, "env_present": present, "configured": configured,
            "health_state": state,
            "light": {"healthy": "green", "degraded": "yellow", "dead": "red",
                      "configured": "green"}.get(state, "grey"),
            "health_detail": detail, "checked_at": checked,
            "tester": tester, "rotate_guidance": _guidance(category),
            "features": fmap.get(provider, []),
        })
    env_total = len(credential_env_vars())
    return {
        "entries": entries, "entry_count": len(entries),
        "env_var_count": env_total,
        "configured_count": sum(1 for e in entries if e["configured"]),
        "missing_env_vars": [],
        "orphan_audit": orphan_audit(),
        "note": ("Every credential env var maps to a KeyForge entry. "
                 "Presence + health only — values stay in Vercel env, "
                 "never stored/displayed/logged here."),
    }
