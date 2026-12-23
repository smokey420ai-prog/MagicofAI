"""KeyForge — integration catalog, Secure Vault, connection tester
(V4 §§19, 37; GOD §12).

Honesty rules (the whole point of KeyForge):
- A row is "available" ONLY after a real successful provider call.
  ``needs_setup`` means the capability is absent, not that a button
  will invent it. KeyForge NEVER fabricates a third-party key and never
  bypasses a paid plan, approval gate, quota, or identity check.
- The vault is ENV-MANAGED Fernet encryption (``KEYFORGE_VAULT_KEY``,
  falling back to a key derived from ``SECRET_KEY``). It is labeled
  honestly as env-managed encryption — NOT KMS. Raw secrets are never
  stored, logged, or returned by any API; only metadata + a ciphertext
  reference live in the DB.
- Internal app-owned keys: secret shown ONCE at creation, stored only
  as a sha256 hash.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import os
import secrets
import time

import httpx
from cryptography.fernet import Fernet, InvalidToken
from sqlalchemy.orm import Session

import db_models as m

from .config import settings
from .security import hash_token

# ---------------------------------------------------------------------- vault
_VAULT_KEY_ENV = "KEYFORGE_VAULT_KEY"


def _vault_fernet() -> Fernet:
    """Env-managed Fernet key. ``KEYFORGE_VAULT_KEY`` (a Fernet key) wins;
    otherwise derive one from SECRET_KEY via PBKDF2-HMAC-SHA256 — still
    env-managed, still server-side only. Rotate by setting the env var
    (old ciphertexts become unreadable — re-store them)."""
    raw = os.environ.get(_VAULT_KEY_ENV) or getattr(settings, "KEYFORGE_VAULT_KEY", "") or ""
    if raw:
        try:
            return Fernet(raw.encode() if isinstance(raw, str) else raw)
        except Exception:
            pass  # fall through to the derived key
    derived = hashlib.pbkdf2_hmac(
        "sha256", settings.SECRET_KEY.encode(), b"keyforge-vault-v1", 200_000, dklen=32
    )
    return Fernet(base64.urlsafe_b64encode(derived))


def vault_key_source() -> str:
    if os.environ.get(_VAULT_KEY_ENV) or getattr(settings, "KEYFORGE_VAULT_KEY", ""):
        return "env_var"
    return "derived_from_secret_key"


def encrypt_secret(plaintext: str) -> str:
    return _vault_fernet().encrypt(plaintext.encode()).decode()


def decrypt_secret(ciphertext: str | None) -> str | None:
    if not ciphertext:
        return None
    try:
        return _vault_fernet().decrypt(ciphertext.encode()).decode()
    except (InvalidToken, ValueError):
        return None


# -------------------------------------------------------------------- catalog
# Seeded provider directory (V4 §37.6 families). ``status`` is the
# CATALOG state (what is known), not a live connection claim.
# pricing_terms is quoted as published Dec 2026 — re-check before use.
CATALOG: list[dict] = [
    # --- real free integrations first (seeded as testable) ---
    # NOTE (Dec 10, 2026): Groq was dropped entirely per owner direction
    # ("Don't use Groq no more") — no Groq entry here, so KeyForge never
    # offers it. Gemini (free) is the primary free provider now.
    {"provider": "custom", "display_name": "Custom provider (any OpenAI-compatible cloud API)", "category": "model",
     "auth_type": "api_key", "docs_url": "https://platform.openai.com/docs/api-reference",
     "scopes": ["chat"],
     "pricing_terms": "Open-ended slot: add any new cloud provider by setting CUSTOM_PROVIDER_BASE_URL + CUSTOM_PROVIDER_API_KEY + CUSTOM_PROVIDER_MODEL. No code change, no device. Provider pricing/terms are that provider's own.",
     "region": "global", "status": "discovered"},
    {"provider": "tavily", "display_name": "Tavily", "category": "research",
     "auth_type": "api_key", "docs_url": "https://tavily.com/docs",
     "scopes": ["search", "extract"],
     "pricing_terms": "Free: 1,000 credits/mo, no card.",
     "region": "global", "status": "discovered"},
    {"provider": "jina", "display_name": "Jina AI", "category": "research",
     "auth_type": "api_key", "docs_url": "https://jina.ai/reader",
     "scopes": ["search", "reader"],
     "pricing_terms": "Free: token grant at signup (10M tokens), no card; search/reader draw tokens.",
     "region": "global", "status": "discovered"},
    {"provider": "serper", "display_name": "Serper", "category": "research",
     "auth_type": "api_key", "docs_url": "https://serper.dev",
     "scopes": ["search"],
     "pricing_terms": "Free: ~2,500 signup queries, finite (no monthly renewal), no card. Third research source behind Tavily/Jina to preserve credits.",
     "region": "global", "status": "discovered"},
    {"provider": "unsplash", "display_name": "Unsplash", "category": "image",
     "auth_type": "api_key", "docs_url": "https://unsplash.com/documentation",
     "scopes": ["search_photos", "download_tracking"],
     "pricing_terms": "Free: Demo mode 50 requests/hour (production approval raises it), no card. Attribution + download tracking required.",
     "region": "global", "status": "discovered"},
    {"provider": "jamendo", "display_name": "Jamendo", "category": "audio",
     "auth_type": "api_key", "docs_url": "https://developer.jamendo.com/v3.0/docs",
     "scopes": ["search_tracks"],
     "pricing_terms": "Free: Client ID, no card, rate-limited. Tracks are Creative Commons; most are NC (non-commercial only) — attribution + exact license preserved, commercial filter available.",
     "region": "global", "status": "discovered"},
    {"provider": "assemblyai", "display_name": "AssemblyAI", "category": "audio",
     "auth_type": "api_key", "docs_url": "https://www.assemblyai.com/docs",
     "scopes": ["transcribe"],
     "pricing_terms": "Free: signup credits (finite), no card; transcription draws credits per audio hour. Async jobs polled with honest pending state; exhaustion fails honestly, never billed by this build.",
     "region": "global", "status": "discovered"},
    {"provider": "openweather", "display_name": "OpenWeather", "category": "data",
     "auth_type": "api_key", "docs_url": "https://openweathermap.org/api",
     "scopes": ["current_weather", "forecast"],
     "pricing_terms": "Free: 60 calls/minute, 1,000,000 calls/month, no card. Results cached 30 min. New keys can take minutes to ~2 hours to activate (401 until then, reported honestly).",
     "region": "global", "status": "discovered"},
    {"provider": "newsapi", "display_name": "NewsAPI", "category": "research",
     "auth_type": "api_key", "docs_url": "https://newsapi.org/docs",
     "scopes": ["headlines", "search_articles"],
     "pricing_terms": "Free developer plan: ~100 requests/day, no card, articles delayed ~24h, officially development use only (paid plan required for production/commercial — not bought). Results cached 1 hour; top-headlines can return empty lists on this plan, reported honestly.",
     "region": "global", "status": "discovered"},
    {"provider": "voyage", "display_name": "Voyage AI", "category": "model",
     "auth_type": "api_key", "docs_url": "https://docs.voyageai.com",
     "scopes": ["embedding"],
     "pricing_terms": "Free: finite signup token grant (published Dec 2026: 200M tokens for voyage-3-lite), no card; 3 requests/min without a payment method (verified Dec 19, 2026), repeat embeds cached in-process. Semantic embeddings for RAG/memory; model recorded per row, local TF-IDF fallback on rate limit/exhaustion/failure — never billed by this build.",
     "region": "global", "status": "discovered"},
    # --- model APIs (paid-only unless noted) ---
    {"provider": "openai", "display_name": "OpenAI", "category": "model",
     "auth_type": "api_key", "docs_url": "https://platform.openai.com/docs",
     "scopes": ["chat", "image", "audio"],
     "pricing_terms": "Paid-only: no free tier in practice ($5 minimum prepay).",
     "region": "global", "status": "discovered"},
    {"provider": "anthropic", "display_name": "Anthropic", "category": "model",
     "auth_type": "api_key", "docs_url": "https://docs.anthropic.com",
     "scopes": ["chat"],
     "pricing_terms": "Paid-only.",
     "region": "global", "status": "discovered"},
    {"provider": "google_ai", "display_name": "Google AI (Gemini)", "category": "model",
     "auth_type": "api_key", "docs_url": "https://ai.google.dev/gemini-api/docs",
     "scopes": ["chat", "embedding", "vision"],
     "pricing_terms": "PRIMARY FREE PROVIDER (Dec 10, 2026): free tier per model (Flash/Lite, no card); Pro models not free.",
     "region": "global", "status": "discovered"},
    {"provider": "huggingface", "display_name": "Hugging Face", "category": "model",
     "auth_type": "api_key", "docs_url": "https://huggingface.co/docs/inference-providers",
     "scopes": ["inference", "hub"],
     "pricing_terms": "No free inference credits on a Free account (ended autumn 2026). Hub API free.",
     "region": "global", "status": "discovered"},
    # --- image / video / voice ---
    {"provider": "fal.ai", "display_name": "fal.ai", "category": "image",
     "auth_type": "api_key", "docs_url": "https://fal.ai/docs",
     "scopes": ["image", "video", "3d"],
     "pricing_terms": "Paid-only: pay-per-output, no ongoing free tier.",
     "region": "global", "status": "discovered"},
    {"provider": "elevenlabs", "display_name": "ElevenLabs", "category": "voice",
     "auth_type": "api_key", "docs_url": "https://elevenlabs.io/docs",
     "scopes": ["tts", "voice_clone"],
     "pricing_terms": "Free plan non-commercial only; cloning needs a paid plan.",
     "region": "global", "status": "discovered"},
    {"provider": "heygen", "display_name": "HeyGen", "category": "video",
     "auth_type": "api_key", "docs_url": "https://docs.heygen.com",
     "scopes": ["avatar_video"],
     "pricing_terms": "Paid-only.",
     "region": "global", "status": "discovered"},
    # --- design / productivity / commerce / dev ---
    {"provider": "canva", "display_name": "Canva", "category": "design",
     "auth_type": "oauth", "docs_url": "https://www.canva.dev/docs/connect/",
     "scopes": ["design"], "pricing_terms": "OAuth app; plan limits apply.",
     "region": "global", "status": "discovered"},
    {"provider": "figma", "display_name": "Figma", "category": "design",
     "auth_type": "oauth", "docs_url": "https://www.figma.com/developers/api",
     "scopes": ["design"], "pricing_terms": "OAuth app; plan limits apply.",
     "region": "global", "status": "discovered"},
    {"provider": "notion", "display_name": "Notion", "category": "productivity",
     "auth_type": "oauth", "docs_url": "https://developers.notion.com",
     "scopes": ["pages", "databases"], "pricing_terms": "OAuth integration; plan limits apply.",
     "region": "global", "status": "discovered"},
    {"provider": "slack", "display_name": "Slack", "category": "productivity",
     "auth_type": "oauth", "docs_url": "https://api.slack.com",
     "scopes": ["chat", "channels"], "pricing_terms": "OAuth app; plan limits apply.",
     "region": "global", "status": "discovered"},
    {"provider": "github", "display_name": "GitHub", "category": "dev",
     "auth_type": "oauth", "docs_url": "https://docs.github.com/en/rest",
     "scopes": ["repo"], "pricing_terms": "OAuth app / PAT; free for public repos.",
     "region": "global", "status": "discovered"},
    {"provider": "vercel", "display_name": "Vercel", "category": "dev",
     "auth_type": "oauth", "docs_url": "https://vercel.com/docs/rest-api",
     "scopes": ["deployments"], "pricing_terms": "OAuth integration; plan limits apply.",
     "region": "global", "status": "discovered"},
    {"provider": "stripe", "display_name": "Stripe", "category": "commerce",
     "auth_type": "api_key", "docs_url": "https://docs.stripe.com/api",
     "scopes": ["payments"], "pricing_terms": "Paid service (fees per transaction). Owner account + keys required.",
     "region": "global", "status": "discovered"},
    {"provider": "brevo", "display_name": "Brevo email (SMTP)", "category": "email",
     "auth_type": "api_key", "docs_url": "https://developers.brevo.com/docs/smtp-integration",
     "scopes": ["send_email"],
     "pricing_terms": "Free plan SMTP for password-reset mail; sender verified. Health check logs in only, sends no mail.",
     "region": "global", "status": "discovered"},
    {"provider": "neon", "display_name": "Neon database", "category": "database",
     "auth_type": "api_key", "docs_url": "https://neon.tech/docs",
     "scopes": ["database"],
     "pricing_terms": "Free plan Postgres (production database). Health check runs SELECT 1.",
     "region": "global", "status": "discovered"},
    {"provider": "coingecko", "display_name": "CoinGecko", "category": "finance",
     "auth_type": "api_key", "docs_url": "https://docs.coingecko.com/reference/introduction",
     "scopes": ["market_data"],
     "pricing_terms": "Free Demo key (~30 calls/min, 10k/month, no card) for read-only market data; keyless public API still works without one. Paper trading only.",
     "region": "global", "status": "discovered"},
    {"provider": "alphavantage", "display_name": "Alpha Vantage", "category": "finance",
     "auth_type": "api_key", "docs_url": "https://www.alphavantage.co/documentation/",
     "scopes": ["market_data"],
     "pricing_terms": "Free key (~25 requests/day, no card) for read-only stock/ETF quotes; quotes cached 1 hour to respect the quota. Paper trading only.",
     "region": "global", "status": "discovered"},
    {"provider": "exa", "display_name": "Exa", "category": "research",
     "auth_type": "api_key", "docs_url": "https://docs.exa.ai",
     "scopes": ["search"],
     "pricing_terms": "Free: $10 credit/mo resets monthly, no card (~2,500 lite searches). Wired Dec 19, 2026 as research fallback (EXA_API_KEY).",
     "region": "global", "status": "discovered"},
    {"provider": "brave", "display_name": "Brave Search API", "category": "research",
     "auth_type": "api_key", "docs_url": "https://brave.com/search/api/",
     "scopes": ["search"],
     "pricing_terms": "No standalone free plan: Search $5/1,000 requests prepaid, $5/month credit included (~1,000 searches, resets), card required to activate. Keep prepaid amount at $0 to use only monthly credit; never top up. Verified Dec 21, 2026 (one search 200/3 results); wired as search fallback (BRAVE_SEARCH_API_KEY). Presence-only health so checks never burn credit.",
     "region": "global", "status": "discovered"},
    {"provider": "supabase", "display_name": "Supabase", "category": "dev",
     "auth_type": "api_key", "docs_url": "https://supabase.com/docs",
     "scopes": ["database", "auth", "storage"],
     "pricing_terms": "Free tier exists; candidate only — not the current architecture.",
     "region": "global", "status": "discovered"},
    # --- more free providers (Dec 19, 2026; no paid services) ---
    {"provider": "siliconflow", "display_name": "SiliconFlow (free models)", "category": "model",
     "auth_type": "api_key", "docs_url": "https://docs.siliconflow.com",
     "scopes": ["chat"],
     "pricing_terms": "International platform: $1 starter credit only (free models are China-platform only, real-name verified) — set spend limit $0/low, do not plan free capacity. Set SILICONFLOW_API_KEY.",
     "region": "global", "status": "discovered"},
    {"provider": "firecrawl", "display_name": "Firecrawl", "category": "research",
     "auth_type": "api_key", "docs_url": "https://docs.firecrawl.dev",
     "scopes": ["search", "scrape"],
     "pricing_terms": "Free: 1,000 credits/mo, no card (~500 searches/1,000 pages). Research fallback; set FIRECRAWL_API_KEY.",
     "region": "global", "status": "discovered"},
    {"provider": "deepgram", "display_name": "Deepgram", "category": "audio",
     "auth_type": "api_key", "docs_url": "https://developers.deepgram.com",
     "scopes": ["transcribe", "tts"],
     "pricing_terms": "Free: $200 signup credit, no card, no expiry (finite). STT/TTS fallback behind AssemblyAI/ElevenLabs; set DEEPGRAM_API_KEY.",
     "region": "global", "status": "discovered"},
    {"provider": "cartesia", "display_name": "Cartesia", "category": "voice",
     "auth_type": "api_key", "docs_url": "https://docs.cartesia.ai",
     "scopes": ["tts", "transcribe"],
     "pricing_terms": "Free plan: 20,000 credits/mo TTS/STT, no card; NO commercial-use license on free plan (Pro adds it) — fallback voice only. Set CARTESIA_API_KEY.",
     "region": "global", "status": "discovered"},
    {"provider": "resend", "display_name": "Resend email", "category": "email",
     "auth_type": "api_key", "docs_url": "https://resend.com/docs",
     "scopes": ["send_email"],
     "pricing_terms": "Free: 3,000 emails/mo, 100/day. Password-reset fallback behind Brevo; set RESEND_API_KEY (+RESEND_FROM after domain verify).",
     "region": "global", "status": "discovered"},
    {"provider": "kilo", "display_name": "Kilo Gateway (free models)", "category": "model",
     "auth_type": "api_key", "docs_url": "https://kilo.ai/gateway", "scopes": ["chat"],
     "pricing_terms": "Free :free models anonymous ~100-200 req/hr/IP, no signup/card; verified live Dec 19, 2026. Fallback only (prompts may train upstream). Set KILO_FREE_ENABLED=true; optional KILO_API_KEY.",
     "region": "global", "status": "discovered"},
    {"provider": "zai", "display_name": "Z.ai GLM (free Flash)", "category": "model",
     "auth_type": "api_key", "docs_url": "https://docs.z.ai/guides/overview/pricing", "scopes": ["chat"],
     "pricing_terms": "GLM-4.7-Flash + GLM-4.5-Flash $0 permanently, no card. Set ZAI_API_KEY after free signup at z.ai.",
     "region": "global", "status": "discovered"},
    {"provider": "speechify", "display_name": "Speechify TTS", "category": "voice",
     "auth_type": "api_key", "docs_url": "https://docs.speechify.ai", "scopes": ["tts"],
     "pricing_terms": "Free 500K TTS chars/mo, commercial use allowed, no card. Set SPEECHIFY_API_KEY.",
     "region": "global", "status": "discovered"},
    {"provider": "rime", "display_name": "Rime TTS/STT", "category": "voice",
     "auth_type": "api_key", "docs_url": "https://rime.ai", "scopes": ["tts", "transcribe"],
     "pricing_terms": "Free $50 usage credit every month renewing, no card. Set RIME_API_KEY.",
     "region": "global", "status": "discovered"},
    {"provider": "ocr_space", "display_name": "OCR.space", "category": "data",
     "auth_type": "api_key", "docs_url": "https://ocr.space", "scopes": ["ocr"],
     "pricing_terms": "Free 25,000 OCR conversions/mo, commercial OK, email only. Set OCR_SPACE_API_KEY.",
     "region": "global", "status": "discovered"},
    {"provider": "brightdata", "display_name": "Bright Data SERP", "category": "research",
     "auth_type": "api_key", "docs_url": "https://brightdata.com", "scopes": ["search"],
     "pricing_terms": "Free 5,000 SERP requests/mo renewing, no card. Set BRIGHTDATA_API_KEY.",
     "region": "global", "status": "discovered"},
    {"provider": "pixabay", "display_name": "Pixabay stock media", "category": "image",
     "auth_type": "api_key", "docs_url": "https://pixabay.com/api/docs/", "scopes": ["stock_media"],
     "pricing_terms": "Free stock photo/video/music API, commercial OK, cache 24h. Set PIXABAY_API_KEY. Dec 21, 2026 secure-entry key rejected 400 invalid/missing; do not paste until a fresh key verifies.",
     "region": "global", "status": "discovered"},
    {"provider": "geoapify", "display_name": "Geoapify maps/places", "category": "data",
     "auth_type": "api_key", "docs_url": "https://geoapify.com", "scopes": ["geocoding", "places"],
     "pricing_terms": "Free 3,000 credits/day, commercial with attribution. Set GEOAPIFY_API_KEY.",
     "region": "global", "status": "discovered"},
    {"provider": "sightengine", "display_name": "Sightengine moderation", "category": "data",
     "auth_type": "api_key", "docs_url": "https://sightengine.com", "scopes": ["moderation"],
     "pricing_terms": "Free 2,000 moderation ops/mo. Set SIGHTENGINE_API_USER + SIGHTENGINE_API_SECRET.",
     "region": "global", "status": "discovered"},
    # --- Round 2 free providers (Dec 19, 2026 research; slots ready,
    # James signs up free + pastes keys into Vercel env, never chat) ---
    {"provider": "agnes", "display_name": "Agnes AI (trial fallback)", "category": "model",
     "auth_type": "api_key", "docs_url": "https://apihub.agnes-ai.com", "scopes": ["chat"],
     "pricing_terms": "agnes-3.0-flash text/image/video on $0 trial tier, OpenAI-compatible. CAUTION: commercial-use terms not stated — wired as text fallback only. Set AGNES_API_KEY.",
     "region": "global", "status": "discovered"},
    {"provider": "tinyfish", "display_name": "TinyFish search/fetch", "category": "research",
     "auth_type": "api_key", "docs_url": "https://tinyfish.ai", "scopes": ["search", "fetch"],
     "pricing_terms": "Free search/fetch tier; verified live Dec 20, 2026. Research fallback; set TINYFISH_API_KEY.",
     "region": "global", "status": "discovered"},
    {"provider": "diffbot", "display_name": "Diffbot", "category": "research",
     "auth_type": "api_key", "docs_url": "https://docs.diffbot.com", "scopes": ["extract"],
     "pricing_terms": "Free 10,000 calls/mo; verified live Dec 20, 2026. URL extract; set DIFFBOT_TOKEN (DIFFBOT_API_KEY alias).",
     "region": "global", "status": "discovered"},
    {"provider": "linkup", "display_name": "Linkup search", "category": "research",
     "auth_type": "api_key", "docs_url": "https://docs.linkup.so", "scopes": ["search"],
     "pricing_terms": "$20/mo credit; verified live Dec 20, 2026 (fast depth only). Set LINKUP_API_KEY.",
     "region": "global", "status": "discovered"},
    {"provider": "ovh", "display_name": "OVHcloud AI Endpoints (keyless opt-in)", "category": "model",
     "auth_type": "none", "docs_url": "https://www.ovhcloud.com/en/public-cloud/ai-endpoints/", "scopes": ["chat"],
     "pricing_terms": "Anonymous keyless lane ~2 req/min. OPT-IN: set OVH_AI_ENDPOINTS_ENABLED=true + OVH_BASE_URL + OVH_MODEL from the OVH console; optional OVH_API_KEY.",
     "region": "global", "status": "discovered"},
    {"provider": "gonka", "display_name": "Gonka broker", "category": "model",
     "auth_type": "api_key", "docs_url": "https://gonka.ai", "scopes": ["chat"],
     "pricing_terms": "1M tokens/mo free; verified live Dec 20, 2026. Free models only. Set GONKA_BROKER_API_KEY.",
     "region": "global", "status": "discovered"},
    {"provider": "mcp_servers", "display_name": "MCP / AI servers", "category": "ai-network",
     "auth_type": "api_key", "docs_url": "https://modelcontextprotocol.io", "scopes": ["mcp"],
     "pricing_terms": "Free/open MCP servers; owner-connected, approval-gated consequential tools. Set MCP_SERVER_TOKEN etc in Vercel env.",
     "region": "global", "status": "discovered"},
    {"provider": "n8n", "display_name": "n8n workflow automation", "category": "automation",
     "auth_type": "api_key", "docs_url": "https://docs.n8n.io", "scopes": ["workflows", "webhooks"],
     "pricing_terms": "Free path: owner self-hosts n8n Community Edition (no n8n license fee, fair-code internal use) on a cloud host he controls; n8n Cloud is trial-then-paid and nothing is bought here. Set N8N_BASE_URL + N8N_WEBHOOK_SECRET (optional N8N_API_KEY) in Vercel env, never chat. Owner-only signed webhooks; consequential actions approval-gated.",
     "region": "global", "status": "discovered"},
    {"provider": "sap", "display_name": "SAP Joule / BTP AI Core / Business AI", "category": "business",
     "auth_type": "oauth_or_api_key", "docs_url": "https://api.sap.com", "scopes": ["business_ai","joule","btp"],
     "pricing_terms": "Enterprise paid, no free production tier; free path is SAP Business Accelerator Hub sandbox APIs + BTP trial with James own SAP account. Nothing signed up/bought. Credentials in Vercel env, never chat; SAP writes owner-approval gated.",
     "region": "global", "status": "discovered"},
    {"provider": "free_ai_sweep", "display_name": "Free-AI sweep (models/tools/automation)", "category": "model",
     "auth_type": "api_key", "docs_url": "https://docs.n8n.io", "scopes": ["free_tier","trial"],
     "pricing_terms": "Free tiers/trial credits/self-host/sandbox only, labeled per entry; trial credits are fallback-only and run out. SAP production + n8n Cloud paid excluded. Keys in Vercel env by James, never chat; verify commercial terms at signup.",
     "region": "global", "status": "discovered"},
    {"provider": "storage_tiers", "display_name": "Cloud storage connectors", "category": "storage",
     "auth_type": "oauth_or_api_key", "docs_url": "https://docs.pcloud.com", "scopes": ["storage","archive"],
     "pricing_terms": "Free tiers only: R2/B2 10GB, Supabase 1GB, Drive 15GB, MEGA 20GB, pCloud 2-10GB, Filen/Icedrive/Box 10GB, OneDrive 5GB, Dropbox 2GB, Internxt 1GB. TeraBox 1TB advertised consumer but manual-only (no official public API, no cookies). Keys/OAuth in Vercel env, never chat.",
     "region": "global", "status": "discovered"},
    {"provider": "local_ai_servers", "display_name": "Local AI servers (catalog only)", "category": "model",
     "auth_type": "local_slot", "docs_url": "https://ollama.com", "scopes": ["catalog_only"],
     "pricing_terms": "Ollama/LM Studio/vLLM/llama.cpp/GPT4All/Jan/LocalAI/text-generation-webui: catalog + slots only, NEVER routed (cloud-only, no hardware). Cloud equivalents routed instead.",
     "region": "local", "status": "discovered"},
    {"provider": "you", "display_name": "You.com search", "category": "research",
     "auth_type": "api_key", "docs_url": "https://documentation.you.com", "scopes": ["search"],
     "pricing_terms": "$100 credit/60 days; verified live Dec 20, 2026. Set YDC_API_KEY (YOUCOM_API_KEY alias).",
     "region": "global", "status": "discovered"},
    {"provider": "speechmatics", "display_name": "Speechmatics STT", "category": "audio",
     "auth_type": "api_key", "docs_url": "https://docs.speechmatics.com", "scopes": ["transcribe"],
     "pricing_terms": "$100 credit/12 months; fresh key verified Dec 20, 2026. STT fallback; set SPEECHMATICS_API_KEY.",
     "region": "global", "status": "discovered"},
    {"provider": "soniox", "display_name": "Soniox STT (metered, opt-in)", "category": "audio",
     "auth_type": "api_key", "docs_url": "https://docs.soniox.com", "scopes": ["transcribe"],
     "pricing_terms": "METERED (~$0.10/audio-hour), no recurring free tier; verified Dec 20, 2026. Fallback only, never auto-routed: set SONIOX_API_KEY + SONIOX_METERED_ENABLED=true only with confirmed credit/spending approval.",
     "region": "global", "status": "discovered"},
    {"provider": "gladia", "display_name": "Gladia STT", "category": "audio",
     "auth_type": "api_key", "docs_url": "https://docs.gladia.io", "scopes": ["transcribe"],
     "pricing_terms": "€50 credit/1 year. STT fallback slot; set GLADIA_API_KEY.",
     "region": "global", "status": "discovered"},
    {"provider": "llm7", "display_name": "LLM7.io (free turbo models)", "category": "model",
     "auth_type": "api_key", "docs_url": "https://token.llm7.io", "scopes": ["chat"],
     "pricing_terms": "Free token, turbo models only (gemma4:31b, gpt-oss:20b, mistral-Nemo), 60 RPM/250 req/hr, no card. Set LLM7_API_KEY.",
     "region": "global", "status": "discovered"},
    {"provider": "requesty", "display_name": "Requesty (free plan)", "category": "model",
     "auth_type": "api_key", "docs_url": "https://requesty.ai", "scopes": ["chat"],
     "pricing_terms": "Free plan 200 free-model requests/day, 20 RPM, no card. Only zero-priced models routed. Set REQUESTY_API_KEY.",
     "region": "global", "status": "discovered"},
    # --- social posting (owner-linked only, Dec 19, 2026) ---
    # Promo agent team posts ONLY to accounts James links himself via
    # each platform's OAuth (token in env/KeyForge), ONLY after his
    # explicit approval per draft. Unlinked = ready-to-post drafts.
    {"provider": "facebook_page", "display_name": "Facebook Page (promo posting)", "category": "social",
     "auth_type": "oauth", "docs_url": "https://developers.facebook.com/docs/pages-api",
     "scopes": ["pages_manage_posts"], "pricing_terms": "Free. Set FACEBOOK_PAGE_ID + FACEBOOK_PAGE_ACCESS_TOKEN after linking your Page via Meta OAuth.",
     "region": "global", "status": "discovered"},
    {"provider": "telegram_bot", "display_name": "Telegram Bot/Channel (promo posting)", "category": "social",
     "auth_type": "api_key", "docs_url": "https://core.telegram.org/bots/api",
     "scopes": ["send_message"], "pricing_terms": "Free. Set TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID for your own bot/channel.",
     "region": "global", "status": "discovered"},
    {"provider": "x_social", "display_name": "X (promo posting)", "category": "social",
     "auth_type": "oauth", "docs_url": "https://developer.x.com/en/docs",
     "scopes": ["tweet.write"], "pricing_terms": "Link via X OAuth; set X_ACCESS_TOKEN. Until linked, drafts are ready-to-post via share link.",
     "region": "global", "status": "discovered"},
    {"provider": "instagram_social", "display_name": "Instagram (promo posting)", "category": "social",
     "auth_type": "oauth", "docs_url": "https://developers.facebook.com/docs/instagram-api",
     "scopes": ["instagram_content_publish"], "pricing_terms": "Link via Meta OAuth; set INSTAGRAM_ACCESS_TOKEN. No web share link exists.",
     "region": "global", "status": "discovered"},
    {"provider": "tiktok_social", "display_name": "TikTok (promo posting)", "category": "social",
     "auth_type": "oauth", "docs_url": "https://developers.tiktok.com/doc/content-posting-api-get-started",
     "scopes": ["video.publish"], "pricing_terms": "Link via TikTok OAuth; set TIKTOK_ACCESS_TOKEN. No web share link exists.",
     "region": "global", "status": "discovered"},
    {"provider": "youtube_social", "display_name": "YouTube (promo posting)", "category": "social",
     "auth_type": "oauth", "docs_url": "https://developers.google.com/youtube/v3",
     "scopes": ["youtube.upload"], "pricing_terms": "Link via Google OAuth; set YOUTUBE_ACCESS_TOKEN.",
     "region": "global", "status": "discovered"},
    {"provider": "linkedin_social", "display_name": "LinkedIn (promo posting)", "category": "social",
     "auth_type": "oauth", "docs_url": "https://learn.microsoft.com/en-us/linkedin/",
     "scopes": ["w_member_social"], "pricing_terms": "Link via LinkedIn OAuth; set LINKEDIN_ACCESS_TOKEN. Share link works unlinked.",
     "region": "global", "status": "discovered"},
    {"provider": "reddit_social", "display_name": "Reddit (promo posting)", "category": "social",
     "auth_type": "oauth", "docs_url": "https://www.reddit.com/dev/api",
     "scopes": ["submit"], "pricing_terms": "Link via Reddit OAuth; set REDDIT_ACCESS_TOKEN. Share link works unlinked.",
     "region": "global", "status": "discovered"},
    {"provider": "pinterest_social", "display_name": "Pinterest (promo posting)", "category": "social",
     "auth_type": "oauth", "docs_url": "https://developers.pinterest.com/docs/api/v5/",
     "scopes": ["pins:write"], "pricing_terms": "Link via Pinterest OAuth; set PINTEREST_ACCESS_TOKEN. Share link works unlinked.",
     "region": "global", "status": "discovered"},
    {"provider": "whatsapp_business", "display_name": "WhatsApp Business (promo posting)", "category": "social",
     "auth_type": "oauth", "docs_url": "https://developers.facebook.com/docs/whatsapp",
     "scopes": ["whatsapp_business_messaging"], "pricing_terms": "Share link works now; automated posting needs WhatsApp Business API (WHATSAPP_ACCESS_TOKEN).",
     "region": "global", "status": "discovered"},
    # --- best free AI intelligence (researched Dec 8, 2026; re-checked
    # Dec 10, 2026; see docs/INTELLIGENCE-SOURCES.md §17 + §18). Pricing
    # terms are quoted as published Dec 2026 — free tiers change often, so
    # the Brain Core reads live status from KeyForge/provider checks at
    # runtime and NEVER treats these published limits as permanent. ---
    {"provider": "openrouter", "display_name": "OpenRouter", "category": "model",
     "auth_type": "api_key", "docs_url": "https://openrouter.ai/docs",
     "scopes": ["chat"],
     "pricing_terms": "Free models (:free): 20 req/min, 50 req/day free. 1,000/day only after a one-time $10 top-up — NOT spent by this build. Roster read live from the API; verified 11 :free models Dec 10, 2026.",
     "region": "global", "status": "discovered"},
    {"provider": "nvidia-nim", "display_name": "NVIDIA NIM", "category": "model",
     "auth_type": "api_key", "docs_url": "https://build.nvidia.com",
     "scopes": ["chat"],
     "pricing_terms": "Free for prototyping/testing ONLY (not production), no card: up to 40 RPM, 10,000 req/day; phone verification required. Model list verified live (33 models) Dec 10, 2026.",
     "region": "global", "status": "discovered"},
    {"provider": "ollama", "display_name": "Ollama (local)", "category": "model",
     "auth_type": "none", "docs_url": "https://ollama.com/docs",
     "scopes": ["chat"],
     "pricing_terms": "OPTIONAL LEGACY ONLY — disabled in Cloud Network mode (Dec 19, 2026). No device needs to be connected; all models run in the cloud.",
     "region": "global", "status": "discovered"},
    {"provider": "cloudflare_workers_ai", "display_name": "Cloudflare Workers AI", "category": "model",
     "auth_type": "api_key", "docs_url": "https://developers.cloudflare.com/workers-ai/",
     "scopes": ["chat", "image"],
     "pricing_terms": "Free: 10,000 Neurons/day (published Dec 2026). LIVE Dec 10, 2026 — token verifies 200, 52 models listed, real inference reply (@cf/qwen/qwen2.5-coder-32b-instruct). Model roster is read live from the API; some catalog models are deprecated (410) or not on the Workers Free plan (403).",
     "region": "global", "status": "discovered"},
    {"provider": "pollinations", "display_name": "Pollinations.ai", "category": "model",
     "auth_type": "none", "docs_url": "https://pollinations.ai",
     "scopes": ["image", "text"],
     "pricing_terms": "Free image + text generation, no key, no account. Text wired into gateway Dec 19, 2026 as keyless fallback (POLLINATIONS_TEXT_ENABLED=true); live-verified. Anonymous rate limits.",
     "region": "global", "status": "discovered"},
    {"provider": "cohere", "display_name": "Cohere", "category": "model",
     "auth_type": "api_key", "docs_url": "https://docs.cohere.com",
     "scopes": ["chat"],
     "pricing_terms": "Free trial key: rate-limited (~20 req/min, 1,000 calls/mo), no card; never billed by this build. Wired into gateway Dec 19, 2026 (command-a-03-2025, OpenAI-compatible endpoint); live-verified.",
     "region": "global", "status": "discovered"},
    {"provider": "ai_horde", "display_name": "AI Horde", "category": "image",
     "auth_type": "none", "docs_url": "https://aihorde.net",
     "scopes": ["image"],
     "pricing_terms": "Free anonymous image generation (SD models); slow, queue-based.",
     "region": "global", "status": "discovered"},
    {"provider": "edge_tts", "display_name": "Edge TTS (Microsoft)", "category": "voice",
     "auth_type": "none", "docs_url": "https://github.com/rany2/edge-tts",
     "scopes": ["tts"],
     "pricing_terms": "Free, no key, 400+ neural voices (published Dec 2026). Non-commercial use per Microsoft's service terms.",
     "region": "global", "status": "discovered"},
    {"provider": "kokoro", "display_name": "Kokoro TTS", "category": "voice",
     "auth_type": "none", "docs_url": "https://github.com/hexgrad/Kokoro-82M",
     "scopes": ["tts"],
     "pricing_terms": "Open-source TTS, 82M params, CPU, offline, commercial-safe (Apache 2.0). Local install required.",
     "region": "global", "status": "discovered"},
    # --- app infra secrets (Dec 19, 2026: all keys in KeyForge) ---
    # Presence + health only; values stay in Vercel env, never shown.
    {"provider": "app_secret", "display_name": "App secret key (SECRET_KEY)", "category": "infra",
     "auth_type": "api_key", "docs_url": "https://vercel.com/docs/environment-variables",
     "scopes": ["sessions", "signing"], "pricing_terms": "App-owned secret in Vercel env. Presence only in KeyForge.",
     "region": "global", "status": "discovered"},
    {"provider": "keyforge_vault", "display_name": "KeyForge vault key (KEYFORGE_VAULT_KEY)", "category": "infra",
     "auth_type": "api_key", "docs_url": "https://vercel.com/docs/environment-variables",
     "scopes": ["vault_encryption"], "pricing_terms": "Env-managed Fernet key (not KMS). Presence only; rotating makes old vault ciphertexts unreadable.",
     "region": "global", "status": "discovered"},
    {"provider": "cron_secret", "display_name": "Cron secret (CRON_SECRET)", "category": "infra",
     "auth_type": "api_key", "docs_url": "https://vercel.com/docs/cron-jobs",
     "scopes": ["cron_auth"], "pricing_terms": "Guards brain/promo cron endpoints. Presence only in KeyForge.",
     "region": "global", "status": "discovered"},
    {"provider": "withdrawal_passkey", "display_name": "Withdrawal passkey hash", "category": "infra",
     "auth_type": "api_key", "docs_url": "https://vercel.com/docs/environment-variables",
     "scopes": ["withdrawal_approval"], "pricing_terms": "Salted scrypt HASH only (WITHDRAWAL_PASSKEY_HASH) — the passkey itself is never stored or shown.",
     "region": "global", "status": "discovered"},
    {"provider": "app_config", "display_name": "App config (env/flags)", "category": "infra",
     "auth_type": "none", "docs_url": "https://vercel.com/docs/environment-variables",
     "scopes": ["app_config"], "pricing_terms": "Presence only in KeyForge; values stay in Vercel env.",
     "region": "global", "status": "discovered"},
    {"provider": "web_urls", "display_name": "Web/API URLs + CORS", "category": "infra",
     "auth_type": "none", "docs_url": "https://vercel.com/docs/environment-variables",
     "scopes": ["web_urls"], "pricing_terms": "Presence only in KeyForge.",
     "region": "global", "status": "discovered"},
    {"provider": "owner_identity", "display_name": "Owner identity", "category": "infra",
     "auth_type": "none", "docs_url": "https://vercel.com/docs/environment-variables",
     "scopes": ["owner"], "pricing_terms": "Presence only — the value is never returned by KeyForge.",
     "region": "global", "status": "discovered"},
    {"provider": "pricing_config", "display_name": "Pricing/trial config", "category": "commerce",
     "auth_type": "none", "docs_url": "https://vercel.com/docs/environment-variables",
     "scopes": ["pricing"], "pricing_terms": "Presence only in KeyForge.",
     "region": "global", "status": "discovered"},
    {"provider": "session_config", "display_name": "Session config", "category": "infra",
     "auth_type": "none", "docs_url": "https://vercel.com/docs/environment-variables",
     "scopes": ["sessions"], "pricing_terms": "Presence only in KeyForge.",
     "region": "global", "status": "discovered"},
    {"provider": "stripe_mock", "display_name": "Stripe mock switch", "category": "commerce",
     "auth_type": "none", "docs_url": "https://vercel.com/docs/environment-variables",
     "scopes": ["billing_safety"], "pricing_terms": "Must stay off/unset in production. Presence only.",
     "region": "global", "status": "discovered"},
    {"provider": "redis", "display_name": "Redis (optional cache)", "category": "database",
     "auth_type": "api_key", "docs_url": "https://redis.io/docs/",
     "scopes": ["cache"], "pricing_terms": "Optional; app runs without it. REDIS_URL presence only in KeyForge.",
     "region": "global", "status": "discovered"},
]

# More free LLM lanes (Dec 20, 2026 addendum): presence + health only.
from .free_lanes import LANES as _KF_LANES, SLOTS as _KF_SLOTS  # noqa: E402
for _n, _d, _b, _e, _a, _lim, _q, _models, _url, _c in _KF_LANES:
    CATALOG.append({"provider": _n, "display_name": _d, "category": "model",
                    "auth_type": "none" if _n == "grexlabs" else "api_key",
                    "docs_url": _url, "scopes": ["chat"],
                    "pricing_terms": _lim + (f" {_c}" if _c else "") +
                    (" Set GREXLABS_FREE_ENABLED=true; optional GREXLABS_API_KEY."
                     if _n == "grexlabs" else f" Set {_e} after free signup."),
                    "region": "global", "status": "discovered"})
for _n, _d, _e, _terms, _url in _KF_SLOTS:
    CATALOG.append({"provider": _n, "display_name": _d, "category": "model",
                    "auth_type": "api_key", "docs_url": _url, "scopes": ["chat"],
                    "pricing_terms": _terms + f" Slot only; set {_e} only if terms change.",
                    "region": "global", "status": "discovered"})

# Cycle 4 free tools (core/free_tools.py): presence only, never values.
from .free_tools import TOOLS as _KF_TOOLS  # noqa: E402
for _tid, _name, _cat, _access, _env, _lim, _caution, _docs, _wired in _KF_TOOLS:
    if not _env:
        continue
    CATALOG.append({"provider": _tid, "display_name": _name,
                    "category": _cat, "auth_type": "api_key",
                    "docs_url": _docs, "scopes": [_cat],
                    "pricing_terms": _lim + (f" {_caution}" if _caution else "")
                    + f" Set {_env} after free signup (Vercel env, never chat).",
                    "region": "global", "status": "discovered"})

MODEL_CATALOG_SEED: list[dict] = [
    {"provider": "openrouter", "model": "openrouter/free", "capability": "chat", "tier": "free",
     "status": "verified", "cost_notes": "Free auto router, DEFAULT since Dec 23, 2026 (owner-approved switch after z-ai/glm-5.3:free 429ed in health check; router answered 200 cost 0). Served model varies by upstream availability.", "context_window": None},
    {"provider": "openrouter", "model": "z-ai/glm-5.3:free", "capability": "chat", "tier": "free",
     "status": "verified", "cost_notes": "Free :free model, 20 RPM / 50 req/day; roster read live, generation verified Dec 19, 2026 (replaces dead muse-ember slug). Fallback since Dec 23, 2026 after a 429 in the health check.", "context_window": 1048576},
    {"provider": "openrouter", "model": "google/gemma-4-31b-it:free", "capability": "chat", "tier": "free",
     "status": "verified", "cost_notes": "Free :free model, 20 RPM / 50 req/day; roster read live, verified Dec 10, 2026.", "context_window": 262144},
    {"provider": "nvidia-nim", "model": "nvidia/nemotron-3.5-lightning-30b-a3b", "capability": "chat", "tier": "free",
     "status": "verified", "cost_notes": "Free for prototyping/testing only (not production); up to 40 RPM, 10,000 req/day; verified on the public model list Dec 10, 2026.", "context_window": None},
    {"provider": "google_ai", "model": "gemini-2.5-flash", "capability": "chat", "tier": "free",
     "status": "verified", "cost_notes": "AI Studio free tier, no card; primary free provider (Dec 10, 2026). Needs a key.", "context_window": 1048576},
    {"provider": "google_ai", "model": "gemini-2.5-flash-lite", "capability": "chat", "tier": "free",
     "status": "catalogued", "cost_notes": "AI Studio free tier; needs a key.", "context_window": 1048576},
    {"provider": "cohere", "model": "command-a-03-2025", "capability": "chat", "tier": "free",
     "status": "verified", "cost_notes": "Free trial key, rate-limited (~20 RPM / 1,000 calls/mo); live-verified Dec 19, 2026.", "context_window": 256000},
    {"provider": "openai", "model": "gpt-4o", "capability": "chat", "tier": "paid",
     "status": "catalogued", "cost_notes": "Paid-only; no free tier.", "context_window": 128000},
    {"provider": "fal.ai", "model": "fal-ai/flux/schnell", "capability": "image", "tier": "paid",
     "status": "catalogued", "cost_notes": "Pay-per-output $0.003/MP.", "context_window": None},
    {"provider": "elevenlabs", "model": "eleven_v4_turbo", "capability": "voice", "tier": "paid",
     "status": "catalogued", "cost_notes": "Free plan non-commercial only.", "context_window": None},
]


def seed_catalog(db: Session, owner: m.User) -> int:
    """Seed the provider directory + model catalog (idempotent)."""
    created = 0
    for entry in CATALOG:
        row = db.query(m.Integration).filter(m.Integration.provider == entry["provider"]).first()
        if row is None:
            db.add(m.Integration(owner_id=owner.id, **entry))
            created += 1
    for entry in MODEL_CATALOG_SEED:
        row = db.query(m.ModelCatalog).filter(
            m.ModelCatalog.provider == entry["provider"],
            m.ModelCatalog.model == entry["model"]).first()
        if row is None:
            db.add(m.ModelCatalog(**entry))
            created += 1
    db.commit()
    return created


def _audit(db: Session, owner: m.User, action: str, resource_type: str,
           resource_id: str, details: dict | None = None, status: str = "success") -> None:
    db.add(m.AuditLog(user_id=owner.id, action=action, resource_type=resource_type,
                      resource_id=resource_id, details=details or {}, status=status))
    db.commit()


def _health(db: Session, integration: m.Integration, state: str,
            latency_ms: int | None, detail: str) -> m.IntegrationHealth:
    row = m.IntegrationHealth(integration_id=integration.id, provider=integration.provider,
                              state=state, latency_ms=latency_ms, detail=detail[:500])
    db.add(row)
    db.commit()
    return row


# --------------------------------------------------------------------- tester
def _test_tavily(secret: str) -> tuple[bool, int | None, str]:
    started = time.monotonic()
    try:
        r = httpx.post("https://api.tavily.com/search",
                       json={"api_key": secret, "query": "test", "max_results": 1},
                       timeout=15)
        ms = int((time.monotonic() - started) * 1000)
        if r.status_code == 200:
            return True, ms, "Tavily responded 200 (search succeeded)"
        return False, ms, f"Tavily responded HTTP {r.status_code}: {r.text[:200]}"
    except Exception as exc:  # noqa: BLE001
        return False, None, f"Tavily request failed: {exc}"


def _test_jina(secret: str) -> tuple[bool, int | None, str]:
    """Real call: Jina search. Success = authenticated + reachable."""
    started = time.monotonic()
    try:
        r = httpx.get("https://s.jina.ai/test",
                      headers={"Authorization": f"Bearer {secret}",
                               "Accept": "application/json"},
                      timeout=20)
        ms = int((time.monotonic() - started) * 1000)
        if r.status_code == 200:
            return True, ms, f"Jina responded 200 ({len(r.json().get('data', []))} search results)"
        return False, ms, f"Jina responded HTTP {r.status_code}: {r.text[:200]}"
    except Exception as exc:  # noqa: BLE001
        return False, None, f"Jina request failed: {exc}"


def _test_serper(secret: str) -> tuple[bool, int | None, str]:
    """Real call: Serper Google search (1 free query). Success =
    authenticated + reachable. The key is never echoed back."""
    started = time.monotonic()
    try:
        r = httpx.post("https://google.serper.dev/search",
                       json={"q": "test", "num": 1},
                       headers={"X-API-KEY": secret,
                                "Content-Type": "application/json"},
                       timeout=20)
        ms = int((time.monotonic() - started) * 1000)
        if r.status_code == 200:
            return True, ms, f"Serper responded 200 ({len(r.json().get('organic', []))} organic results)"
        return False, ms, f"Serper responded HTTP {r.status_code}: {r.text[:200]}"
    except Exception as exc:  # noqa: BLE001
        return False, None, f"Serper request failed: {exc}"


def _test_coingecko(secret: str) -> tuple[bool, int | None, str]:
    """Real call: simple/price for bitcoin. Uses the free Demo key
    (x-cg-demo-api-key header) when one is configured; keyless public
    ping otherwise. The key is never echoed back."""
    started = time.monotonic()
    try:
        if secret:
            r = httpx.get("https://api.coingecko.com/api/v3/simple/price",
                          params={"ids": "bitcoin", "vs_currencies": "usd"},
                          headers={"x-cg-demo-api-key": secret}, timeout=15)
            ms = int((time.monotonic() - started) * 1000)
            if r.status_code == 200 and (r.json().get("bitcoin") or {}).get("usd") is not None:
                return True, ms, "CoinGecko responded 200 with Demo key (bitcoin price returned)"
            return False, ms, f"CoinGecko responded HTTP {r.status_code} with Demo key"
        r = httpx.get("https://api.coingecko.com/api/v3/ping", timeout=15)
        ms = int((time.monotonic() - started) * 1000)
        if r.status_code == 200:
            return True, ms, "CoinGecko ping 200 (public API reachable, no key)"
        return False, ms, f"CoinGecko responded HTTP {r.status_code}"
    except Exception as exc:  # noqa: BLE001
        return False, None, f"CoinGecko request failed: {exc}"


def _test_alphavantage(secret: str) -> tuple[bool, int | None, str]:
    """Real call: GLOBAL_QUOTE for IBM (1 free-tier request). Success =
    a real quote came back. Rate-limit Note/Information responses are
    reported honestly. The key is never echoed back."""
    started = time.monotonic()
    try:
        r = httpx.get("https://www.alphavantage.co/query",
                      params={"function": "GLOBAL_QUOTE", "symbol": "IBM",
                              "apikey": secret},
                      timeout=20)
        ms = int((time.monotonic() - started) * 1000)
        if r.status_code != 200:
            return False, ms, f"Alpha Vantage responded HTTP {r.status_code}"
        data = r.json()
        if data.get("Note") or data.get("Information"):
            return False, ms, "Alpha Vantage free-tier rate limit reached (~25 requests/day)"
        quote = data.get("Global Quote") or {}
        if quote.get("05. price"):
            return True, ms, "Alpha Vantage responded 200 (IBM quote returned)"
        return False, ms, "Alpha Vantage returned no quote for IBM"
    except Exception as exc:  # noqa: BLE001
        return False, None, f"Alpha Vantage request failed: {type(exc).__name__}"


def _test_openrouter(secret: str) -> tuple[bool, int | None, str]:
    """Real call: list models. Success = authenticated + reachable."""
    started = time.monotonic()
    try:
        r = httpx.get("https://openrouter.ai/api/v1/models",
                      headers={"Authorization": f"Bearer {secret}"}, timeout=15)
        ms = int((time.monotonic() - started) * 1000)
        if r.status_code == 200:
            free = [m for m in r.json().get("data", []) if m.get("id", "").endswith(":free")]
            return True, ms, f"OpenRouter responded 200 ({len(free)} :free models listed)"
        return False, ms, f"OpenRouter responded HTTP {r.status_code}: {r.text[:200]}"
    except Exception as exc:  # noqa: BLE001
        return False, None, f"OpenRouter request failed: {exc}"


def _test_nvidia_nim(secret: str) -> tuple[bool, int | None, str]:
    """Real call: list models. Success = authenticated + reachable."""
    started = time.monotonic()
    try:
        r = httpx.get("https://integrate.api.nvidia.com/v1/models",
                      headers={"Authorization": f"Bearer {secret}"}, timeout=15)
        ms = int((time.monotonic() - started) * 1000)
        if r.status_code == 200:
            return True, ms, f"NVIDIA NIM responded 200 ({len(r.json().get('data', []))} models listed)"
        return False, ms, f"NVIDIA NIM responded HTTP {r.status_code}: {r.text[:200]}"
    except Exception as exc:  # noqa: BLE001
        return False, None, f"NVIDIA NIM request failed: {exc}"


def _test_google_ai(secret: str) -> tuple[bool, int | None, str]:
    """Real call: list Gemini models. Success = authenticated + reachable.

    Added Dec 10, 2026 — Gemini is the primary free provider now (Groq
    dropped per owner direction), so KeyForge needs a real tester for the
    user's Google AI key live-test after the build lands.
    """
    started = time.monotonic()
    try:
        r = httpx.get("https://generativelanguage.googleapis.com/v1beta/models",
                      params={"key": secret}, timeout=15)
        ms = int((time.monotonic() - started) * 1000)
        if r.status_code == 200:
            return True, ms, f"Gemini responded 200 ({len(r.json().get('models', []))} models listed)"
        return False, ms, f"Gemini responded HTTP {r.status_code}: {r.text[:200]}"
    except Exception as exc:  # noqa: BLE001
        return False, None, f"Gemini request failed: {exc}"


def _test_elevenlabs(secret: str) -> tuple[bool, int | None, str]:
    """Real call: GET /v1/user (account info). Success = authenticated +
    reachable. Added Dec 10, 2026 — the user's ElevenLabs key is live, so
    KeyForge needs a real tester for the owner page to show it as
    available instead of needs_setup. Free plan: 10k credits/mo,
    non-commercial, NO cloning — the tester only proves the key works,
    not that cloning is unlocked (cloning needs a paid ElevenLabs plan).
    """
    started = time.monotonic()
    try:
        r = httpx.get("https://api.elevenlabs.io/v1/user",
                      headers={"xi-api-key": secret}, timeout=15)
        ms = int((time.monotonic() - started) * 1000)
        if r.status_code == 200:
            sub = (r.json().get("subscription") or {}).get("tier", "unknown")
            return True, ms, f"ElevenLabs responded 200 (subscription tier: {sub})"
        return False, ms, f"ElevenLabs responded HTTP {r.status_code}: {r.text[:200]}"
    except Exception as exc:  # noqa: BLE001
        return False, None, f"ElevenLabs request failed: {exc}"



def _test_cloudflare(secret: str) -> tuple[bool, int | None, str]:
    """Real call, two steps: (1) GET /client/v4/user/tokens/verify — the
    token is valid; (2) GET /client/v4/accounts/{id}/ai/models/search —
    the token can actually use Workers AI on the configured account.
    BOTH must pass. Added Dec 10, 2026 — the first token the user supplied
    was REJECTED by Cloudflare (401 on step 1); the fresh token (cfut_
    prefix) passes step 1 (200) but FAILS step 2 (403 on models search,
    401 on inference, token sees 0 accounts) — it is a valid token that
    was not created with Workers AI permission, or the Account ID belongs
    to a different account. A valid token alone does NOT make Cloudflare
    live; only a Workers AI-scoped token from the same account does. The
    tester validates the TOKEN plus Workers AI access; it needs
    CLOUDFLARE_ACCOUNT_ID from settings for step 2.
    """
    started = time.monotonic()
    try:
        # 30s (not 15s): under a loaded VM the egress proxy can be slow
        # and a 15s timeout turned a fake-token check into a flaky
        # failure in the full suite (Dec 10, 2026 — the tester still
        # returns passed=False on timeout, so a slow network never
        # flips a bad token to "available").
        r = httpx.get("https://api.cloudflare.com/client/v4/user/tokens/verify",
                      headers={"Authorization": f"Bearer {secret}"}, timeout=30)
        ms = int((time.monotonic() - started) * 1000)
        if r.status_code != 200 or (r.json().get("success") is not True):
            return False, ms, f"Cloudflare token invalid: HTTP {r.status_code}: {r.text[:200]}"
        from core.config import settings as _settings
        account_id = (_settings.CLOUDFLARE_ACCOUNT_ID or "").strip()
        if not account_id:
            return False, ms, ("Cloudflare token is valid, but no CLOUDFLARE_ACCOUNT_ID is "
                               "configured — Workers AI access cannot be checked")
        r2 = httpx.get(f"https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/models/search",
                       headers={"Authorization": f"Bearer {secret}"}, timeout=30)
        ms2 = int((time.monotonic() - started) * 1000)
        if r2.status_code != 200 or (r2.json().get("success") is not True):
            return False, ms2, (f"Cloudflare token is valid but cannot use Workers AI on this "
                                f"account: models search HTTP {r2.status_code} — token needs Workers AI "
                                f"permission from the same account, or the Account ID is wrong: "
                                f"{r2.text[:200]}")
        models = (r2.json().get("result") or [])
        return True, ms2, f"Cloudflare Workers AI live ({len(models)} models listed)"
    except Exception as exc:  # noqa: BLE001
        return False, None, f"Cloudflare request failed: {exc}"



def _test_unsplash(secret: str) -> tuple[bool, int | None, str]:
    """Real call: search one photo. Success = authenticated + reachable.
    Note: counts against the Demo-mode 50 requests/hour budget."""
    started = time.monotonic()
    try:
        r = httpx.get("https://api.unsplash.com/search/photos",
                      params={"query": "galaxy", "per_page": 1},
                      headers={"Authorization": f"Client-ID {secret}",
                               "Accept-Version": "v1"},
                      timeout=15)
        ms = int((time.monotonic() - started) * 1000)
        if r.status_code == 200:
            total = r.json().get("total", 0)
            return True, ms, f"Unsplash responded 200 ({total} galaxy photos found)"
        return False, ms, f"Unsplash responded HTTP {r.status_code}: {r.text[:200]}"
    except Exception as exc:  # noqa: BLE001
        return False, None, f"Unsplash request failed: {exc}"


def _test_jamendo(secret: str) -> tuple[bool, int | None, str]:
    """Real call: search one track. Success = authenticated + reachable.
    The client id rides in the query string; it is never echoed back."""
    started = time.monotonic()
    try:
        r = httpx.get("https://api.jamendo.com/v3.0/tracks/",
                      params={"client_id": secret, "format": "json",
                              "limit": 1, "search": "galaxy"},
                      timeout=15)
        ms = int((time.monotonic() - started) * 1000)
        if r.status_code == 200 and (r.json().get("headers") or {}).get("status") == "success":
            count = (r.json().get("headers") or {}).get("results_count", 0)
            return True, ms, f"Jamendo responded 200 ({count} track(s) returned)"
        return False, ms, f"Jamendo responded HTTP {r.status_code}"
    except Exception as exc:  # noqa: BLE001
        return False, None, f"Jamendo request failed: {exc}"


def _test_assemblyai(secret: str) -> tuple[bool, int | None, str]:
    """Real call: list transcripts. Success = authenticated + reachable.
    Listing spends no transcription credits."""
    started = time.monotonic()
    try:
        r = httpx.get("https://api.assemblyai.com/v2/transcript",
                      params={"limit": 1},
                      headers={"authorization": secret}, timeout=15)
        ms = int((time.monotonic() - started) * 1000)
        if r.status_code == 200:
            count = len(r.json().get("transcripts", []) or [])
            return True, ms, f"AssemblyAI responded 200 ({count} transcript(s) listed)"
        return False, ms, f"AssemblyAI responded HTTP {r.status_code}: {r.text[:200]}"
    except Exception as exc:  # noqa: BLE001
        return False, None, f"AssemblyAI request failed: {exc}"


def _test_openweather(secret: str) -> tuple[bool, int | None, str]:
    """Real call: current weather for London. Success = key active.
    A 401 on a new key usually means activation is still pending
    (minutes to ~2 hours); the key rides in the query string and is
    never echoed back."""
    started = time.monotonic()
    try:
        r = httpx.get("https://api.openweathermap.org/data/2.5/weather",
                      params={"q": "London", "units": "imperial",
                              "appid": secret},
                      timeout=15)
        ms = int((time.monotonic() - started) * 1000)
        if r.status_code == 200:
            data = r.json()
            desc = ((data.get("weather") or [{}])[0] or {}).get("description", "")
            temp = (data.get("main") or {}).get("temp")
            return True, ms, f"OpenWeather responded 200 (London: {temp}F, {desc})"
        if r.status_code == 401:
            return False, ms, ("OpenWeather responded HTTP 401 — key not "
                               "active yet (new keys can take minutes to "
                               "~2 hours) or invalid")
        return False, ms, f"OpenWeather responded HTTP {r.status_code}"
    except Exception as exc:  # noqa: BLE001
        return False, None, f"OpenWeather request failed: {exc}"


def _test_newsapi(secret: str) -> tuple[bool, int | None, str]:
    """Real call: one-article everything search. Success = key
    accepted and articles returned (top-headlines can be empty on
    the developer plan, so it is not used as the proof). The key
    rides in the X-Api-Key header and is never echoed back."""
    started = time.monotonic()
    try:
        r = httpx.get("https://newsapi.org/v2/everything",
                      params={"q": "technology", "language": "en",
                              "sortBy": "publishedAt", "pageSize": 1},
                      headers={"X-Api-Key": secret}, timeout=15)
        ms = int((time.monotonic() - started) * 1000)
        if r.status_code == 200 and r.json().get("status") == "ok":
            count = len(r.json().get("articles", []) or [])
            return True, ms, f"NewsAPI responded 200 ({count} article(s) returned)"
        return False, ms, f"NewsAPI responded HTTP {r.status_code}"
    except Exception as exc:  # noqa: BLE001
        return False, None, f"NewsAPI request failed: {exc}"


def _test_voyage(secret: str) -> tuple[bool, int | None, str]:
    """Real call: embed one short text with voyage-3-lite. Success =
    key accepted and a 512-dim vector returned. The key rides in
    the Authorization header and is never echoed back."""
    started = time.monotonic()
    try:
        r = httpx.post("https://api.voyageai.com/v1/embeddings",
                       json={"input": ["magic of ai"], "model": "voyage-3-lite",
                             "input_type": "document"},
                       headers={"Authorization": f"Bearer {secret}"}, timeout=20)
        ms = int((time.monotonic() - started) * 1000)
        if r.status_code == 200:
            data = r.json().get("data") or []
            dim = len((data[0].get("embedding") or [])) if data else 0
            if dim:
                return True, ms, f"Voyage AI responded 200 (voyage-3-lite, {dim}-dim embedding)"
            return False, ms, "Voyage AI responded 200 but returned no embedding"
        return False, ms, f"Voyage AI responded HTTP {r.status_code}"
    except Exception as exc:  # noqa: BLE001
        return False, None, f"Voyage AI request failed: {exc}"


def _test_cohere(secret: str) -> tuple[bool, int | None, str]:
    """Real call: list models. Success = authenticated + reachable."""
    started = time.monotonic()
    try:
        r = httpx.get("https://api.cohere.com/v1/models",
                      headers={"Authorization": f"Bearer {secret}"}, timeout=15)
        ms = int((time.monotonic() - started) * 1000)
        if r.status_code == 200:
            return True, ms, f"Cohere responded 200 ({len(r.json().get('models', []))} models listed)"
        return False, ms, f"Cohere responded HTTP {r.status_code}: {r.text[:200]}"
    except Exception as exc:  # noqa: BLE001
        return False, None, f"Cohere request failed: {exc}"


def _test_custom(secret: str) -> tuple[bool, int | None, str]:
    base = (settings.CUSTOM_PROVIDER_BASE_URL or "").rstrip("/")
    if not base:
        return False, None, "CUSTOM_PROVIDER_BASE_URL is not set — set it (and CUSTOM_PROVIDER_MODEL) to add this provider."
    started = time.monotonic()
    try:
        r = httpx.get(f"{base}/models", headers={"Authorization": f"Bearer {secret}"}, timeout=15)
        ms = int((time.monotonic() - started) * 1000)
        if r.status_code == 200:
            return True, ms, "Custom provider GET /models responded 200."
        return False, ms, f"Custom provider responded HTTP {r.status_code}: {r.text[:200]}"
    except Exception as exc:  # noqa: BLE001
        return False, None, f"Custom provider request failed: {exc}"


def _simple_test(name, method, url, headers, json_body=None, params=None):
    started = time.monotonic()
    try:
        r = httpx.request(method, url, headers=headers, json=json_body,
                          params=params, timeout=20, follow_redirects=False)
        ms = int((time.monotonic() - started) * 1000)
        if r.status_code == 200:
            return True, ms, f"{name} responded 200 (authenticated)"
        return False, ms, f"{name} responded HTTP {r.status_code}: {r.text[:200]}"
    except Exception as exc:  # noqa: BLE001
        return False, None, f"{name} request failed: {exc}"


def _test_siliconflow(secret):
    return _simple_test("SiliconFlow", "GET", "https://api.siliconflow.com/v1/models",
                        {"Authorization": f"Bearer {secret}"})


def _test_exa(secret):
    return _simple_test("Exa", "POST", "https://api.exa.ai/search",
                        {"x-api-key": secret, "Content-Type": "application/json"},
                        {"query": "test", "numResults": 1, "type": "lite"})


def _test_firecrawl(secret):
    return _simple_test("Firecrawl", "GET", "https://api.firecrawl.dev/v2/team/credit-usage",
                        {"Authorization": f"Bearer {secret}"})


def _test_deepgram(secret):
    return _simple_test("Deepgram", "GET", "https://api.deepgram.com/v1/projects",
                        {"Authorization": f"Token {secret}"})


def _test_cartesia(secret):
    return _simple_test("Cartesia", "GET", "https://api.cartesia.ai/voices",
                        {"X-API-Key": secret, "Cartesia-Version": "2024-11-13"})


def _test_agnes(secret):
    return _simple_test("Agnes AI", "GET", "https://apihub.agnes-ai.com/v1/models",
                        {"Authorization": f"Bearer {secret}"})


def _test_resend(secret):
    return _simple_test("Resend", "GET", "https://api.resend.com/domains",
                        {"Authorization": f"Bearer {secret}"})


# Dec 20, 2026 verified providers: cheap authenticated probes only
# (list/models/search-1); Soniox/Speechmatics probes spend no STT credit.
def _test_zai(secret):
    return _simple_test("Z.ai", "GET", "https://api.z.ai/api/paas/v4/models",
                        {"Authorization": f"Bearer {secret}"})


def _test_gonka(secret):
    return _simple_test("Gonka", "GET", "https://proxy.gonkabroker.com/v1/models",
                        {"Authorization": f"Bearer {secret}"})


def _test_requesty(secret):
    return _simple_test("Requesty", "GET", "https://router.requesty.ai/v1/models",
                        {"Authorization": f"Bearer {secret}"})


def _test_tinyfish(secret):
    return _simple_test("TinyFish", "GET", "https://api.search.tinyfish.ai",
                        {"X-API-Key": secret}, params={"query": "test"})


def _test_diffbot(secret):
    return _simple_test("Diffbot", "GET", "https://api.diffbot.com/v3/analyze",
                        {"Accept": "application/json"},
                        params={"token": secret, "url": "https://example.com"})


def _test_linkup(secret):
    return _simple_test("Linkup", "POST", "https://api.linkup.so/v1/search",
                        {"Authorization": f"Bearer {secret}",
                         "Content-Type": "application/json"},
                        {"q": "test", "depth": "fast",
                         "outputType": "searchResults", "maxResults": 1})


def _test_you(secret):
    return _simple_test("You.com", "POST", "https://ydc-index.io/v1/search",
                        {"X-API-Key": secret, "Content-Type": "application/json"},
                        {"query": "test", "count": 1})


def _test_speechmatics(secret):
    region = (getattr(settings, "SPEECHMATICS_REGION", "") or "us1").lower()
    if region not in ("us1", "eu1"):
        region = "us1"
    return _simple_test("Speechmatics", "GET",
                        f"https://{region}.asr.api.speechmatics.com/v2/jobs",
                        {"Authorization": f"Bearer {secret}"},
                        params={"limit": 1})


def _test_soniox(secret):
    return _simple_test("Soniox", "GET", "https://api.soniox.com/v1/transcriptions",
                        {"Authorization": f"Bearer {secret}"},
                        params={"limit": 1})


# provider -> (env var that may hold the key, tester)
# NOTE (Dec 10, 2026): no "groq" entry — Groq dropped per owner direction.
_TESTERS = {
    "google_ai": ("GEMINI_API_KEY", _test_google_ai),
    "tavily": ("TAVILY_API_KEY", _test_tavily),
    "jina": ("JINA_API_KEY", _test_jina),
    "serper": ("SERPER_API_KEY", _test_serper),
    "elevenlabs": ("ELEVENLABS_API_KEY", _test_elevenlabs),
    "cloudflare_workers_ai": ("CLOUDFLARE_API_TOKEN", _test_cloudflare),
    "coingecko": ("COINGECKO_API_KEY", _test_coingecko),
    "alphavantage": ("ALPHA_VANTAGE_API_KEY", _test_alphavantage),
    "openrouter": ("OPENROUTER_API_KEY", _test_openrouter),
    "nvidia-nim": ("NVIDIA_API_KEY", _test_nvidia_nim),
    "cohere": ("COHERE_API_KEY", _test_cohere),
    "unsplash": ("UNSPLASH_ACCESS_KEY", _test_unsplash),
    "jamendo": ("JAMENDO_CLIENT_ID", _test_jamendo),
    "assemblyai": ("ASSEMBLYAI_API_KEY", _test_assemblyai),
    "openweather": ("OPENWEATHER_API_KEY", _test_openweather),
    "newsapi": ("NEWS_API_KEY", _test_newsapi),
    "voyage": ("VOYAGE_API_KEY", _test_voyage),
    "custom": ("CUSTOM_PROVIDER_API_KEY", _test_custom),
    "siliconflow": ("SILICONFLOW_API_KEY", _test_siliconflow),
    "exa": ("EXA_API_KEY", _test_exa),
    "firecrawl": ("FIRECRAWL_API_KEY", _test_firecrawl),
    "deepgram": ("DEEPGRAM_API_KEY", _test_deepgram),
    "cartesia": ("CARTESIA_API_KEY", _test_cartesia),
    "resend": ("RESEND_API_KEY", _test_resend),
    "agnes": ("AGNES_API_KEY", _test_agnes),
    "zai": ("ZAI_API_KEY", _test_zai),
    "gonka": ("GONKA_BROKER_API_KEY", _test_gonka),
    "requesty": ("REQUESTY_API_KEY", _test_requesty),
    "tinyfish": ("TINYFISH_API_KEY", _test_tinyfish),
    "diffbot": ("DIFFBOT_TOKEN", _test_diffbot),
    "linkup": ("LINKUP_API_KEY", _test_linkup),
    "you": ("YDC_API_KEY", _test_you),
    "speechmatics": ("SPEECHMATICS_API_KEY", _test_speechmatics),
    "soniox": ("SONIOX_API_KEY", _test_soniox),
}


def _make_lane_tester(display, base_url):
    def _tester(secret):
        return _simple_test(display, "GET", f"{base_url}/models",
                            {"Authorization": f"Bearer {secret}"})
    return _tester


for _n, _d, _b, _e, _a, _lim, _q, _models, _url, _c in _KF_LANES:
    if _n != "grexlabs":  # keyless: health via adapter probe / key_health
        _TESTERS[_n] = (_e, _make_lane_tester(_d, _b))


def test_integration(db: Session, owner: m.User, integration: m.Integration) -> dict:
    """Run an authenticated test call. Sets ``test_passed`` ONLY on a real
    success; a failed test leaves the integration disabled and records
    the provider's response. No secret is ever written to the health row
    or the audit log."""
    secret_ref = (db.query(m.SecretReference)
                  .filter(m.SecretReference.integration_id == integration.id)
                  .order_by(m.SecretReference.created_at.desc()).first())
    secret = decrypt_secret(secret_ref.ciphertext) if secret_ref else None
    env_var, tester = _TESTERS.get(integration.provider, (None, None))
    _ENV_ALIASES = {"you": "YOUCOM_API_KEY", "diffbot": "DIFFBOT_API_KEY"}
    if secret is None and env_var:
        secret = os.environ.get(env_var) or getattr(settings, env_var, "") or None
    if secret is None and integration.provider in _ENV_ALIASES:
        _alias = _ENV_ALIASES[integration.provider]
        secret = os.environ.get(_alias) or getattr(settings, _alias, "") or None
    if tester is None:
        detail = (f"No live tester for {integration.provider} yet — test is "
                  "not implemented, so the integration stays needs_setup. "
                  "Configure via the provider's official setup flow.")
        _health(db, integration, "needs_setup", None, detail)
        _audit(db, owner, "keyforge.test.unsupported", "integration",
               str(integration.id), {"provider": integration.provider})
        return {"provider": integration.provider, "passed": False,
                "state": "needs_setup", "detail": detail}
    if secret is None:
        detail = (f"No credential stored for {integration.provider} — "
                  "test cannot run. Add a credential through the setup flow; "
                  "KeyForge never invents one.")
        _health(db, integration, "needs_setup", None, detail)
        integration.status = "awaiting_owner_authorization"
        db.commit()
        return {"provider": integration.provider, "passed": False,
                "state": "needs_setup", "detail": detail}
    passed, latency_ms, detail = tester(secret)
    state = "available" if passed else "failed"
    _health(db, integration, state, latency_ms, detail)
    if passed:
        integration.status = "test_passed"
        integration.last_tested_at = _now()
        integration.last_test_error = None
        if secret_ref is not None:
            secret_ref.last_used_at = _now()
    else:
        integration.status = "connector_configured" if integration.status in ("test_passed", "enabled") else integration.status
        integration.last_test_error = detail[:500]
    db.commit()
    _audit(db, owner, "keyforge.test", "integration", str(integration.id),
           {"provider": integration.provider, "passed": passed}, status="success" if passed else "failure")
    return {"provider": integration.provider, "passed": passed, "state": state,
            "latency_ms": latency_ms, "detail": detail}


def _now():
    import datetime as dt
    return dt.datetime.now(dt.timezone.utc)


# ------------------------------------------------------------ internal keys
def create_internal_key(db: Session, owner: m.User, *, name: str, environment: str,
                        role: str, scopes: list[str] | None = None,
                        quota: int | None = None, expires_at=None) -> tuple[m.ApiKeyMetadata, str]:
    """Create an internal app-owned key. Returns (metadata, secret) — the
    secret is shown ONCE to the caller and never stored."""
    raw = f"moai_{environment[:4]}_{secrets.token_urlsafe(24)}"
    prefix = raw[:16]
    meta = m.ApiKeyMetadata(
        key_prefix=prefix, key_hash=hash_token(raw), name=name,
        environment=environment, role=role, scopes=scopes or [],
        quota=quota, expires_at=expires_at, created_by=owner.email,
    )
    db.add(meta)
    db.commit()
    db.refresh(meta)
    _audit(db, owner, "keyforge.key.create", "api_key", str(meta.id),
           {"name": name, "environment": environment, "role": role, "prefix": prefix})
    return meta, raw


def verify_internal_key(db: Session, raw: str) -> m.ApiKeyMetadata | None:
    """Look up an internal key by its secret (constant-time compare)."""
    prefix = raw[:16]
    row = db.query(m.ApiKeyMetadata).filter(m.ApiKeyMetadata.key_prefix == prefix).first()
    if row is None or row.status != "active":
        return None
    if not hmac.compare_digest(row.key_hash, hash_token(raw)):
        return None
    if row.expires_at is not None and row.expires_at < _now():
        return None
    row.usage_count += 1
    db.commit()
    return row


def integration_out(row: m.Integration, health_state: str | None = None) -> dict:
    return {
        "id": str(row.id),
        "provider": row.provider,
        "display_name": row.display_name,
        "category": row.category,
        "auth_type": row.auth_type,
        "docs_url": row.docs_url,
        "scopes": row.scopes,
        "pricing_terms": row.pricing_terms,
        "region": row.region,
        "status": row.status,
        "capability_state": health_state or _capability_from_status(row.status),
        "enabled_features": row.enabled_features,
        "cost_limits": row.cost_limits,
        "last_tested_at": row.last_tested_at.isoformat() if row.last_tested_at else None,
        "last_test_error": row.last_test_error,
    }


def _capability_from_status(status: str) -> str:
    return {
        "discovered": "needs_setup",
        "requirements_known": "needs_setup",
        "awaiting_owner_authorization": "needs_setup",
        "credential_created": "connected_not_tested",
        "securely_stored": "connected_not_tested",
        "connector_configured": "connected_not_tested",
        "test_passed": "available",
        "enabled": "available",
        "degraded": "failed",
        "expired": "unavailable",
        "revoked": "unavailable",
    }.get(status, "needs_setup")
