"""Application settings via pydantic-settings.

Local dev defaults to a file-based sqlite DB so the API runs with zero
infrastructure. Point DATABASE_URL at Postgres for staging/prod, e.g.::

    DATABASE_URL=postgresql+psycopg2://user:pass@localhost:5432/aicol
"""

from __future__ import annotations

import os

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    APP_NAME: str = "Magic of AI Multiverse API"
    # Fail-closed default: an unset ENV is production, never dev.
    # Local development must opt in explicitly (ENV=dev|local|test in
    # the environment or .env). Demo/header auth and Stripe mocks are
    # additionally impossible on Vercel/serverless regardless of ENV
    # (see core/deps.py is_prod_or_serverless / is_explicit_local_dev).
    ENV: str = "prod"  # dev|local|test|staging|prod
    DEBUG: bool = False

    # --- Database -----------------------------------------------------------
    DATABASE_URL: str = "sqlite:///./aicol.db"
    # --- Redis (sessions/cache; optional at launch) --------------------------
    REDIS_URL: str = "redis://localhost:6379/0"

    # --- Auth ----------------------------------------------------------------
    # Known placeholder for explicit local dev only. In prod/serverless
    # a missing/placeholder SECRET_KEY fails closed: session and
    # password-reset tokens are neither issued nor accepted, because a
    # public default signing key would let anyone forge an owner
    # session. Set a long random SECRET_KEY in the deployment env.
    SECRET_KEY: str = "dev-secret-key-change-me"
    SESSION_COOKIE_NAME: str = "aicol_session"
    SESSION_EXPIRE_MINUTES: int = 60 * 24 * 7
    OWNER_EMAIL: str = "smokey420ai@gmail.com"  # designated owner; free forever, everything unlocked
    # Own email+password auth (owner direction Dec 16, 2026): Google
    # sign-in was removed entirely. Passwords are hashed with stdlib
    # scrypt (core/security.py) into users.password_hash.
    # Demo sign-in gate (server-side only): "true"/"false". Even
    # "true" is honoured ONLY in explicit local dev (ENV=dev|local|test
    # and no Vercel/serverless indicators); unset = on in explicit
    # local dev only, OFF everywhere else (fail-closed).
    DEMO_SIGNIN_ENABLED: str = ""
    # Stripe mock gate (server-side only): mock checkout / unsigned
    # webhook / mock portal require STRIPE_MOCK_ENABLED=true AND
    # explicit local dev; impossible on Vercel/serverless/prod. In
    # prod, missing Stripe config is an honest 503, never a mock.
    STRIPE_MOCK_ENABLED: str = ""
    # Transactional email for password reset. Empty = honest
    # "email delivery needs setup" state; reset mail is never faked.
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = ""
    WEB_BASE_URL: str = "http://localhost:3000"
    # Public app/website link used by share buttons + promo agents
    # (owner direction Dec 19, 2026). Cloud-hosted; no device needed.
    PUBLIC_WEB_URL: str = "https://magic-of-ai-ai-open-world.vercel.app"
    # --- Social posting (owner-linked accounts only, Dec 19, 2026) -----
    # Empty = platform honestly "not linked": promo agents draft + queue
    # and hand the owner a one-tap share link; nothing posts. Tokens are
    # only ever set by the owner via env/KeyForge after linking his own
    # accounts through each platform's OAuth — never passwords, never
    # accounts created for him. Posting still needs his explicit
    # approval per draft (standing hard bound).
    FACEBOOK_PAGE_ID: str = ""
    FACEBOOK_PAGE_ACCESS_TOKEN: str = ""
    X_ACCESS_TOKEN: str = ""
    INSTAGRAM_ACCESS_TOKEN: str = ""
    TIKTOK_ACCESS_TOKEN: str = ""
    YOUTUBE_ACCESS_TOKEN: str = ""
    LINKEDIN_ACCESS_TOKEN: str = ""
    REDDIT_ACCESS_TOKEN: str = ""
    TELEGRAM_BOT_TOKEN: str = ""
    TELEGRAM_CHAT_ID: str = ""
    WHATSAPP_ACCESS_TOKEN: str = ""
    PINTEREST_ACCESS_TOKEN: str = ""
    # Vercel Cron secret: cron endpoint refuses all calls when unset.
    CRON_SECRET: str = ""
    # AI Horde image fallback (free). Empty = documented anonymous key.
    AI_HORDE_API_KEY: str = ""

    # --- CORS ----------------------------------------------------------------
    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"

    # --- Billing (credential-gated; keys intentionally empty) ------------------
    # Canonical tiers: Starter $5/mo, Creator $10/mo, Pro $20/mo,
    # Studio $50/mo (added Dec 19, 2026), Universe $70/mo = everything
    # (added Dec 21, 2026), Owner free forever.
    # Real checkout is wired (routers/subscriptions.py via core/stripe_client.py)
    # and stays an HONEST STUB until real keys exist — no
    # charge is ever faked. Taking real payments needs real Stripe keys +
    # Stripe Price IDs (create the $5/$10 recurring prices in the Stripe
    # Dashboard, then set STRIPE_PRICE_STARTER / STRIPE_PRICE_CREATOR).
    STRIPE_SECRET_KEY: str = ""
    STRIPE_PUBLISHABLE_KEY: str = ""
    STRIPE_WEBHOOK_SECRET: str = ""
    # Stripe Price IDs for the five plans (checkout refuses honestly
    # with a setup error until the plan's price is set). Universe slot
    # added Dec 21, 2026: create the $70/mo recurring price in the live
    # Stripe account (product "Magic of AI Universe", tax code
    # txcd_10103000 like the other subscription products) and set
    # STRIPE_PRICE_UNIVERSE in Vercel Production env — until then
    # Universe checkout is an honest 503, never a fake session.
    STRIPE_PRICE_STARTER: str = ""
    STRIPE_PRICE_CREATOR: str = ""
    STRIPE_PRICE_PRO: str = ""
    STRIPE_PRICE_STUDIO: str = ""
    STRIPE_PRICE_UNIVERSE: str = ""
    # Multiverse $100/mo (Dec 23, 2026): set STRIPE_PRICE_MULTIVERSE
    # (alias STRIPE_PRICE_MULTIVERSE_MONTHLY also read) in Vercel
    # Production once the price exists in the LIVE Stripe account;
    # until then checkout shows honest "activating", never fake.
    STRIPE_PRICE_MULTIVERSE: str = ""
    STRIPE_PRICE_MULTIVERSE_MONTHLY: str = ""
    # Credit pack one-time Prices (ten packs, Dec 23, 2026): 500/$3,
    # 1,000/$5, 3,000/$10, 5,000/$15, 10,000/$25, 25,000/$50,
    # 50,000/$90, 75,000/$125, 100,000/$160, 200,000/$300. New-pack
    # checkout stays "activating" until its env price ID is pasted.
    STRIPE_PRICE_CREDITS_500: str = ""
    STRIPE_PRICE_CREDITS_1000: str = ""
    STRIPE_PRICE_CREDITS_5000: str = ""
    STRIPE_PRICE_CREDITS_25000: str = ""
    STRIPE_PRICE_CREDITS_50000: str = ""
    STRIPE_PRICE_CREDITS_3000: str = ""
    STRIPE_PRICE_CREDITS_10000: str = ""
    STRIPE_PRICE_CREDITS_75000: str = ""
    STRIPE_PRICE_CREDITS_100000: str = ""
    STRIPE_PRICE_CREDITS_200000: str = ""
    # Creator commission (Dec 23, 2026): 10% to Magic of AI on
    # creator apps/websites. Connect split/payout activates only
    # when James enables Stripe Connect and sets this true in
    # Vercel; until then platform checkout + payable ledger is used
    # and labeled honestly (no fake transfers).
    STRIPE_CONNECT_ENABLED: str = ""
    STRIPE_CONNECT_CLIENT_ID: str = ""
    # Withdrawal passkey: salted scrypt hash only (scrypt$salt$hash),
    # installed from the PIN James chose. Never the PIN itself.
    WITHDRAWAL_PASSKEY_HASH: str = ""
    # Where Stripe sends the customer after checkout (configurable for prod).
    STRIPE_SUCCESS_URL: str = "http://localhost:3000/subscription/success?session_id={CHECKOUT_SESSION_ID}"
    STRIPE_CANCEL_URL: str = "http://localhost:3000/subscription?canceled=1"
    # Stripe only (owner direction Dec 16, 2026; reaffirmed Dec 19,
    # 2026 after briefly considering PayPal/Cash App — both dropped):
    # users pay with any card they like (Visa/Mastercard/Amex/Discover
    # etc.) plus Apple Pay / Google Pay / Link wallets where eligible,
    # all through Stripe Checkout inside the app/website. Revenue
    # settles daily into the Stripe business account (earnings pile);
    # the business debit card (ending 8365) spends from that account.
    STARTER_PRICE_CENTS: int = 500
    CREATOR_PRICE_CENTS: int = 1000
    PRO_PRICE_CENTS: int = 2000
    STUDIO_PRICE_CENTS: int = 5000
    UNIVERSE_PRICE_CENTS: int = 7000
    BILLING_CURRENCY: str = "usd"
    TRIAL_DAYS: int = 7  # owner direction Dec 16, 2026: 7-day free trial

    # --- Seed -----------------------------------------------------------------
    SEED_DEMO: bool = False
    # create_all on startup: "true"/"false", unset = on outside prod,
    # OFF in prod / on Vercel (Alembic migrations own the schema there;
    # running create_all on every serverless cold start is wasteful and
    # can race concurrent instances). See core/deps.py should_init_db().
    INIT_DB_ON_STARTUP: str = ""

    # --- Model providers (credential-gated; empty = stub behaviour) --------
    # Each key unlocks real generation through the model gateway
    # (core/providers.py). With every key empty the gateway keeps returning
    # honestly-labelled stub results and no paid API is ever called.
    # No key is ever read from a connected account or credential store —
    # environment variables only.
    OPENAI_API_KEY: str = ""  # OpenAI + any OpenAI-compatible endpoint — PAID ONLY (no free tier, $5 min prepay)
    OPENAI_BASE_URL: str = "https://api.openai.com/v1"
    GEMINI_API_KEY: str = ""  # Google Gemini — PRIMARY FREE provider (free tier: 2.5 Flash / 2.5 Flash-Lite, no card). The user's Google AI key goes here / in KeyForge.
    # NOTE (Dec 10, 2026): GROQ_API_KEY removed — Groq dropped entirely per owner direction. Do not re-add it.
    OPENROUTER_API_KEY: str = ""  # OpenRouter — free :free models, no card: 20 req/min, 50 req/day (1,000/day only after a one-time $10 top-up — NEVER spent by this build)
    COHERE_API_KEY: str = ""  # Cohere trial key (free, rate-limited: ~20 req/min, 1,000 calls/mo trial; no card, never billed by this build)
    NVIDIA_API_KEY: str = ""  # NVIDIA NIM (build.nvidia.com) — free for prototyping/testing only (not production), no card: up to 40 RPM, 10,000 req/day; phone verification required
    # NOTE (Dec 10, 2026): SAMBANOVA_API_KEY removed — SambaNova taken off entirely per owner direction. Do not re-add it.
    FAL_KEY: str = ""  # fal.ai (image/video/3D models, e.g. FLUX) — PAID ONLY (pay-per-output, no free tier)
    ELEVENLABS_API_KEY: str = ""  # ElevenLabs voice (v4 / v4 Turbo TTS); free plan 10k credits/mo, non-commercial, NO cloning — demo only
    ELEVENLABS_VOICE_MODEL: str = "eleven_v4_turbo"  # v4 Turbo = realtime; eleven_v4 = long-form/audiobook
    HF_TOKEN: str = ""  # Hugging Face Inference (router API) — PAID ONLY (no free credits; calls 402 until credits bought)
    CLOUDFLARE_API_TOKEN: str = ""  # Cloudflare Workers AI REST API token (AI -> Workers AI -> REST API -> Create token). Free: 10,000 Neurons/day.
    # LIVE (Dec 10, 2026): third token verifies 200, models list 200 (52 models), real inference reply.
    # The model roster is read live from the API — some catalog models are deprecated (410) or not on the
    # Workers Free plan (403). Do NOT treat Cloudflare as live if the KeyForge tester fails.
    CLOUDFLARE_ACCOUNT_ID: str = ""  # Cloudflare account ID (the Workers AI REST calls are scoped to this account)
    # Cloud Network only (owner direction Dec 19, 2026): no device needs
    # to be connected to the app. All models run in the cloud (Gemini,
    # OpenRouter, Cloudflare, Cohere, Pollinations, ...), data in Neon,
    # hosting on Vercel. Local/device paths are disabled by default and
    # are never required; CLOUD_NETWORK_ONLY=false only re-enables the
    # optional legacy Ollama path for self-hosted dev.
    CLOUD_NETWORK_ONLY: bool = True
    # Open-ended provider slot (Dec 19, 2026): add ANY new cloud provider
    # with an OpenAI-compatible API by setting these three env vars (or
    # via KeyForge) — no code change, no device. The brain then routes
    # to it and learns from it like every other connected model.
    CUSTOM_PROVIDER_NAME: str = "Custom provider"
    CUSTOM_PROVIDER_BASE_URL: str = ""  # e.g. https://api.example.com/v1
    CUSTOM_PROVIDER_API_KEY: str = ""
    CUSTOM_PROVIDER_MODEL: str = ""
    OLLAMA_BASE_URL: str = ""  # optional legacy local path; ignored in cloud-only mode

    # --- R&D agents (free research only) ------------------------------------
    # Tavily free tier: 1,000 search credits/mo, no card. Empty = the R&D
    # agents research from the owner-fed queue + docs/INTELLIGENCE-SOURCES.md
    # only (mode "queue_doc"). Setting a key enables live web research
    # (mode "tavily"). Never a paid API.
    TAVILY_API_KEY: str = ""
    # Jina AI free tier: search (s.jina.ai) + reader (r.jina.ai) draw on
    # free tokens granted at signup, no card. Empty = research falls back
    # to Tavily/local RAG only. Wired Dec 19, 2026 as the second live
    # research source behind Tavily (core/jina_search.py).
    JINA_API_KEY: str = ""
    # Serper Google search (free signup credits ~2,500 queries, finite,
    # no card): third live research source behind Tavily and Jina so the
    # one-time credits are preserved for outages/quota exhaustion
    # (core/serper_search.py). Empty = Tavily/Jina/local RAG only.
    # Wired Dec 19, 2026. Never billed by this build.
    SERPER_API_KEY: str = ""

    # Unsplash stock photos (free tier, Demo mode 50 req/hour): real
    # photography for backgrounds/wallpapers with attribution preserved
    # and download tracking on use (core/unsplash.py). Empty = stock
    # photo search honestly reports not configured. Wired Dec 19, 2026
    # (owner chose Unsplash over Pexels). Never a paid API.
    UNSPLASH_ACCESS_KEY: str = ""

    # Jamendo stock music (free tier): real Creative Commons tracks
    # with attribution + exact CC license preserved; NC licenses are
    # non-commercial only and labelled as such (core/jamendo.py).
    # Empty = stock music search honestly reports not configured.
    # Wired Dec 19, 2026 (owner chose Jamendo over Freesound).
    JAMENDO_CLIENT_ID: str = ""

    # AssemblyAI transcription (free signup credits, finite): real
    # speech-to-text for voice/audio/video makers, async jobs polled
    # within the Vercel 60s cap with honest pending state
    # (core/assemblyai.py). Empty = STT falls back to local
    # faster-whisper / OpenAI Whisper only. Wired Dec 19, 2026
    # (owner chose AssemblyAI over DeepL). Never billed by this build.
    ASSEMBLYAI_API_KEY: str = ""

    # OpenWeather current weather + forecast (free tier: 60 calls/min,
    # 1M/month, no card): real weather for Gody/planners, cached 30 min
    # (core/openweather.py). New keys can take minutes to ~2 hours to
    # activate; a 401 is reported honestly as pending activation.
    # Empty = weather lookup honestly reports not configured.
    # Wired Dec 19, 2026. Never a paid API.
    OPENWEATHER_API_KEY: str = ""

    # CoinGecko market data (free Demo key: ~30 calls/min, 10k/month,
    # no card): read-only crypto prices for Trading/Crypto core, sent
    # as x-cg-demo-api-key, cached 60s (core/coingecko.py). Empty =
    # keyless public API path preserved. Paper trading only, never a
    # live-order path. Wired Dec 19, 2026. Never a paid API.
    COINGECKO_API_KEY: str = ""

    # Alpha Vantage stock data (free tier: ~25 requests/day, no card):
    # read-only stock/ETF quotes alongside CoinGecko crypto, cached
    # 1 hour per symbol to respect the tight quota
    # (core/alphavantage.py). Empty = stock symbols honestly report
    # unknown. Paper trading only, never a live-order path.
    # Wired Dec 19, 2026. Never a paid API.
    ALPHA_VANTAGE_API_KEY: str = ""

    # NewsAPI headlines + article search (developer/free plan:
    # ~100 requests/day, articles delayed ~24h, officially
    # development use only — no paid plan bought): real articles
    # for Gody/research, cached 1 hour (core/newsapi.py).
    # top-headlines can return empty lists on this plan, reported
    # honestly. Empty = news lookup honestly reports not
    # configured. Wired Dec 19, 2026. Never billed by this build.
    NEWS_API_KEY: str = ""

    # Voyage AI embeddings (free tier: finite signup token grant,
    # no card): semantic vectors (voyage-3-lite, 512-dim) for
    # RAG/memory search, model recorded per embedding row so
    # Voyage vectors never mix with the local TF-IDF space
    # (core/voyage.py, core/rag.py). Empty = local hashed TF-IDF
    # embedder only. Wired Dec 19, 2026. Never billed by this
    # build — exhaustion falls back to TF-IDF honestly.
    VOYAGE_API_KEY: str = ""

    # --- More free providers (Dec 19, 2026; no paid services) ------------
    # SiliconFlow free models (Qwen3-8B etc., no card): OpenAI-compatible
    # text route in the gateway (core/providers.py SiliconFlowAdapter).
    SILICONFLOW_API_KEY: str = ""
    # Exa neural search ($10 credit/mo resets, no card) + Firecrawl
    # search/scrape (1,000 credits/mo, no card): research fallbacks
    # (core/free_providers.py, core/rd_agents.py).
    EXA_API_KEY: str = ""
    FIRECRAWL_API_KEY: str = ""
    # Deepgram STT/TTS ($200 signup credit, no card, finite) + Cartesia
    # TTS (20k credits/mo free, no commercial license on free plan):
    # voice fallbacks behind AssemblyAI/ElevenLabs (core/voice.py).
    DEEPGRAM_API_KEY: str = ""
    CARTESIA_API_KEY: str = ""
    CARTESIA_VOICE_ID: str = ""
    # Resend email (3,000/mo free): password-reset fallback behind Brevo.
    RESEND_API_KEY: str = ""
    RESEND_FROM: str = ""
    # --- Brain upgrades Dec 19, 2026: more free models/keys (no paid) ---
    KILO_API_KEY: str = ""          # optional; Kilo free gateway is anonymous
    KILO_FREE_ENABLED: str = ""     # set true in prod to enable keyless lane
    ZAI_API_KEY: str = ""           # Z.ai GLM-4.7-Flash free permanently
    SPEECHIFY_API_KEY: str = ""     # 500K TTS chars/mo free, commercial OK
    RIME_API_KEY: str = ""          # $50/mo renewing TTS/STT credit
    OCR_SPACE_API_KEY: str = ""     # 25K OCR conversions/mo free
    BRIGHTDATA_API_KEY: str = ""    # 5K SERP requests/mo free
    PIXABAY_API_KEY: str = ""       # stock photo/video/music free
    GEOAPIFY_API_KEY: str = ""      # 3K credits/day maps/places free
    SIGHTENGINE_API_USER: str = ""  # 2K moderation ops/mo free
    SIGHTENGINE_API_SECRET: str = ""

    # --- Round 2 free providers (Dec 19, 2026; research-verified free
    # tiers, no paid services, no accounts created by this build).
    # Empty = honestly not configured; existing fallbacks keep working.
    # Keys are set by James in Vercel env after his own free signup —
    # never pasted in chat, never shown in KeyForge (presence only).
    # Agnes AI: agnes-3.0-flash text/image/video, $0 trial tier,
    # OpenAI-compatible. Commercial-use terms NOT stated — caution:
    # wired as text fallback only, labelled everywhere it appears.
    AGNES_API_KEY: str = ""
    # TinyFish search/fetch (free tier; verified live Dec 20, 2026).
    TINYFISH_API_KEY: str = ""
    # Diffbot extract/knowledge (10k calls/mo free; verified Dec 20,
    # 2026). Canonical DIFFBOT_TOKEN; DIFFBOT_API_KEY accepted as alias.
    DIFFBOT_TOKEN: str = ""
    DIFFBOT_API_KEY: str = ""
    # Linkup search ($20/mo credit; verified Dec 20, 2026, fast depth).
    LINKUP_API_KEY: str = ""
    # OVHcloud AI Endpoints: anonymous keyless lane (~2 req/min).
    # OPT-IN only: set OVH_AI_ENDPOINTS_ENABLED=true + OVH_BASE_URL +
    # OVH_MODEL from the OVH console; optional OVH_API_KEY raises limits.
    OVH_AI_ENDPOINTS_ENABLED: str = ""
    OVH_BASE_URL: str = ""
    OVH_MODEL: str = ""
    OVH_API_KEY: str = ""
    # Gonka broker (1M tokens/mo free; verified Dec 20, 2026).
    GONKA_BROKER_API_KEY: str = ""
    # You.com search ($100 credit/60d; verified Dec 20, 2026).
    # Canonical YDC_API_KEY (existing repo name); YOUCOM_API_KEY alias.
    YDC_API_KEY: str = ""
    YOUCOM_API_KEY: str = ""
    # Speechmatics STT ($100 credit/12mo; fresh key verified Dec 20,
    # 2026) + Gladia STT: transcription fallbacks behind
    # AssemblyAI/Deepgram. Region us1|eu1 (job lives in its region).
    SPEECHMATICS_API_KEY: str = ""
    SPEECHMATICS_REGION: str = "us1"
    GLADIA_API_KEY: str = ""
    # Soniox STT (verified Dec 20, 2026): METERED, no recurring free
    # tier found — fallback only and NEVER auto-routed on key presence
    # alone. Routing requires explicit owner opt-in
    # SONIOX_METERED_ENABLED=true (confirmed credit / spending approval).
    SONIOX_API_KEY: str = ""
    SONIOX_METERED_ENABLED: str = ""
    # Dec 20, 2026 all-free-LLM round: LLM7 turbo free-token lane +
    # Requesty free plan (200 free-model req/day). Keys by James signup.
    LLM7_API_KEY: str = ""
    REQUESTY_API_KEY: str = ""
    # MCP servers (Dec 20 2026): owner-connected MCP/AI servers.
    MCP_SERVER_TOKEN: str = ""
    CONTEXT7_API_KEY: str = ""
    GITHUB_MCP_TOKEN: str = ""
    SENTRY_MCP_TOKEN: str = ""
    MCP_SERVERS_JSON: str = ""
    # n8n workflow automation (Dec 20, 2026): owner self-host (free
    # Community Edition) or Cloud trial-then-paid; nothing bought.
    # Presence only in KeyForge; values in Vercel env, never chat.
    # N8N_ALLOW_LOCALHOST=true only for a local self-host (dev).
    N8N_BASE_URL: str = ""
    N8N_API_KEY: str = ""
    N8N_WEBHOOK_SECRET: str = ""
    N8N_ALLOW_LOCALHOST: str = ""
    # SAP intelligence slots (enterprise paid; trial/sandbox only, no signup/spending)
    SAP_JOULE_BASE_URL: str = ""
    SAP_JOULE_CLIENT_ID: str = ""
    SAP_JOULE_CLIENT_SECRET: str = ""
    SAP_AI_CORE_BASE_URL: str = ""
    SAP_AI_CORE_CLIENT_ID: str = ""
    SAP_AI_CORE_CLIENT_SECRET: str = ""
    SAP_AI_CORE_RESOURCE_GROUP: str = ""
    SAP_S4HANA_BASE_URL: str = ""
    SAP_S4HANA_API_KEY: str = ""
    SAP_ACCELERATOR_HUB_API_KEY: str = ""
    SAP_DATASPHERE_BASE_URL: str = ""
    SAP_HANA_CONNECTION_STRING: str = ""
    # Free-AI sweep slots (trial/free tiers; James signup, keys in Vercel)
    ACTIVEPIECES_API_KEY: str = ""
    AI21_API_KEY: str = ""
    AKASHML_API_KEY: str = ""
    ATLASCLOUD_API_KEY: str = ""
    BEAM_API_KEY: str = ""
    BOTPRESS_API_KEY: str = ""
    DEEPINFRA_API_KEY: str = ""
    DIFY_API_KEY: str = ""
    FAL_API_KEY: str = ""
    FEATHERLESS_API_KEY: str = ""
    FLOWISE_API_KEY: str = ""
    GITHUB_MODELS_TOKEN: str = ""
    GMI_CLOUD_API_KEY: str = ""
    HAILUO_API_KEY: str = ""
    HYPERBOLIC_API_KEY: str = ""
    IDEOGRAM_API_KEY: str = ""
    IFTTT_WEBHOOK_KEY: str = ""
    IONET_API_KEY: str = ""
    KLING_API_KEY: str = ""
    KREA_API_KEY: str = ""
    LANGFLOW_API_KEY: str = ""
    LEONARDO_API_KEY: str = ""
    LUMA_API_KEY: str = ""
    MAKE_API_KEY: str = ""
    MINIMAX_API_KEY: str = ""
    MODAL_TOKEN_ID: str = ""
    MOONSHOT_API_KEY: str = ""
    MURF_API_KEY: str = ""
    NEBIUS_API_KEY: str = ""
    NOVITA_API_KEY: str = ""
    PARASAIL_API_KEY: str = ""
    PIKA_API_KEY: str = ""
    PIPEDREAM_API_KEY: str = ""
    PLAYHT_API_KEY: str = ""
    RECRAFT_API_KEY: str = ""
    REPLICATE_API_TOKEN: str = ""
    RUNWAY_API_KEY: str = ""
    SPHERON_API_KEY: str = ""
    STEPFUN_API_KEY: str = ""
    TOGETHER_API_KEY: str = ""
    WINDMILL_API_KEY: str = ""
    ZAPIER_WEBHOOK_URL: str = ""
    # Terabyte-ready storage slots (free tiers; paid 1TB needs approval)
    R2_ACCOUNT_ID: str = ""
    R2_ACCESS_KEY_ID: str = ""
    R2_SECRET_ACCESS_KEY: str = ""
    R2_BUCKET: str = ""
    B2_KEY_ID: str = ""
    B2_APPLICATION_KEY: str = ""
    B2_BUCKET: str = ""
    SUPABASE_URL: str = ""
    SUPABASE_SERVICE_KEY: str = ""
    SUPABASE_BUCKET: str = ""
    # Cloud storage connectors (official OAuth/API slots; TeraBox manual, no creds)
    MEGA_SESSION_TOKEN: str = ""
    PCLOUD_CLIENT_ID: str = ""
    PCLOUD_CLIENT_SECRET: str = ""
    PCLOUD_ACCESS_TOKEN: str = ""
    FILEN_API_KEY: str = ""
    INTERNXT_API_TOKEN: str = ""
    GOOGLE_DRIVE_CLIENT_ID: str = ""
    GOOGLE_DRIVE_CLIENT_SECRET: str = ""
    GOOGLE_DRIVE_REFRESH_TOKEN: str = ""
    GOOGLE_DRIVE_FOLDER_ID: str = ""
    ONEDRIVE_CLIENT_ID: str = ""
    ONEDRIVE_CLIENT_SECRET: str = ""
    ONEDRIVE_REFRESH_TOKEN: str = ""
    DROPBOX_CLIENT_ID: str = ""
    DROPBOX_CLIENT_SECRET: str = ""
    DROPBOX_REFRESH_TOKEN: str = ""
    BOX_CLIENT_ID: str = ""
    BOX_CLIENT_SECRET: str = ""
    BOX_REFRESH_TOKEN: str = ""

    # Dec 20, 2026 more-free-LLM addendum (core/free_lanes.py):
    # permanent/renewable free lanes + finite trial lanes (fallback
    # only). Keys by James signup into Vercel env, never chat.
    VAAYA_API_KEY: str = ""
    SEA_LION_API_KEY: str = ""
    OPENTYPHOON_API_KEY: str = ""
    ORCAROUTER_API_KEY: str = ""
    AIHUBMIX_API_KEY: str = ""
    ROUTEWAY_API_KEY: str = ""
    MIXLAYER_API_KEY: str = ""
    AI_GATEWAY_API_KEY: str = ""
    NLP_CLOUD_API_KEY: str = ""
    PLUGSKY_API_KEY: str = ""
    LLM_KIWI_API_KEY: str = ""
    FREEINFERENCE_API_KEY: str = ""
    KADO_API_KEY: str = ""
    HANZO_API_KEY: str = ""
    INFERBASE_API_KEY: str = ""
    MEGANOVA_API_KEY: str = ""
    LLMTR_API_KEY: str = ""
    BAZAARLINK_API_KEY: str = ""
    TOKEN_HARBOR_API_KEY: str = ""
    SIMPLELLM_API_KEY: str = ""
    INPHERIO_API_KEY: str = ""
    AETHERCOMPUTEE_API_KEY: str = ""
    KIOSAPI_API_KEY: str = ""
    SCALEWAY_API_KEY: str = ""
    INCEPTION_API_KEY: str = ""
    DASHSCOPE_API_KEY: str = ""
    QWEN_API_KEY: str = ""  # alias slot for DashScope/Qwen (Alibaba)
    FIREWORKS_API_KEY: str = ""
    BASETEN_API_KEY: str = ""
    FRIENDLI_API_KEY: str = ""
    GREXLABS_API_KEY: str = ""  # optional; keyless lane
    GREXLABS_FREE_ENABLED: str = ""  # set true in prod (keyless opt-in)
    UPSTAGE_API_KEY: str = ""  # slot only, not routed
    VERTEX_EXPRESS_API_KEY: str = ""  # slot only, not routed
    OLLAMA_CLOUD_API_KEY: str = ""  # slot only, not routed
    MISTRAL_API_KEY: str = ""
    # Dec 20, 2026 LinkedIn guide catalog slots (never routed):
    OPENCODE_API_KEY: str = ""
    CEREBRAS_API_KEY: str = ""
    UNSLOTH_API_KEY: str = ""
    AXOLOTL_API_KEY: str = ""
    OPENWEBUI_API_KEY: str = ""
    MINDSDB_API_KEY: str = ""
    LM_STUDIO_API_KEY: str = ""
    VLLM_API_KEY: str = ""
    LLAMA_CPP_API_KEY: str = ""
    GPT4ALL_API_KEY: str = ""
    # Local AI servers: catalog-only slots, NEVER routed (cloud-only)
    LM_STUDIO_BASE_URL: str = ""
    VLLM_BASE_URL: str = ""
    LLAMA_CPP_BASE_URL: str = ""
    GPT4ALL_BASE_URL: str = ""
    JAN_BASE_URL: str = ""
    JAN_API_KEY: str = ""
    LOCALAI_BASE_URL: str = ""
    LOCALAI_API_KEY: str = ""
    TEXTGEN_WEBUI_BASE_URL: str = ""
    TEXTGEN_WEBUI_API_KEY: str = ""
    FREETOKEN_API_KEY: str = ""
    BITNET_API_KEY: str = ""  # slot only, not routed

    # Cycle 4 free tools (core/free_tools.py): free signups by James,
    # keys into Vercel env never chat. Empty = honest not-configured.
    IMAGGA_API_KEY: str = ""
    IMAGGA_API_SECRET: str = ""
    REMOVEBG_API_KEY: str = ""
    PHOTOROOM_API_KEY: str = ""
    VOICERSS_API_KEY: str = ""
    BRAVE_SEARCH_API_KEY: str = ""
    LLAMAPARSE_API_KEY: str = ""
    SEMANTIC_SCHOLAR_API_KEY: str = ""
    OPEN_METEO_API_KEY: str = ""      # catalog only, non-commercial
    MODELSCOPE_API_KEY: str = ""      # catalog only, non-commercial
    CHUTES_API_KEY: str = ""          # rejected, no free tier
    # Cycle 5 free tools + KeyForge orphan-audit slots (presence only;
    # keys into Vercel env never chat; catalog-only slots never routed).
    NASA_API_KEY: str = ""
    OPENALEX_API_KEY: str = ""
    STOOQ_API_KEY: str = ""
    OPENAQ_API_KEY: str = ""
    USDA_FOODDATA_API_KEY: str = ""
    IP_API_KEY: str = ""
    OSRM_API_KEY: str = ""
    GIPHY_API_KEY: str = ""
    TENOR_API_KEY: str = ""
    PERSPECTIVE_API_KEY: str = ""
    REST_COUNTRIES_API_KEY: str = ""
    LIBRETRANSLATE_API_KEY: str = ""
    FRED_API_KEY: str = ""
    RAWG_API_KEY: str = ""
    ANTHROPIC_API_KEY: str = ""
    CANVA_ACCESS_TOKEN: str = ""
    FIGMA_ACCESS_TOKEN: str = ""
    GITHUB_TOKEN: str = ""
    HEYGEN_API_KEY: str = ""
    NOTION_API_KEY: str = ""
    SLACK_BOT_TOKEN: str = ""
    SUPABASE_ANON_KEY: str = ""
    VERCEL_TOKEN: str = ""

    # --- KeyForge vault (env-managed Fernet; NOT KMS) ----------------------
    # Optional Fernet key for the KeyForge secret vault. Empty = derive
    # from SECRET_KEY (still env-managed, server-side only). Labelled
    # honestly in core/keyforge.py — never presented as KMS.
    KEYFORGE_VAULT_KEY: str = ""

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def is_sqlite(self) -> bool:
        return self.DATABASE_URL.startswith("sqlite")


settings = Settings()


def env_or_setting(name: str) -> str:
    """Process env first, then the pydantic settings (.env file).

    ``Settings`` loads the repo-root ``.env`` into the settings object
    only — it does NOT populate ``os.environ`` — so a key that lives
    only in ``.env`` is invisible to bare ``os.environ`` reads. (Found
    Dec 10, 2026 while wiring the live ElevenLabs key: the adapter,
    which reads ``settings``, was configured, but ``core/voice.py``
    read ``os.environ`` and stayed stubbed.) Callers that need a key
    value should use this instead of reading ``os.environ`` directly.
    Never log or return the value anywhere except to the caller that
    needs it for its own provider call.
    """
    value = (os.environ.get(name) or "").strip()
    if value:
        return value
    # Settings fields are not all strings (ports/flags are int/bool);
    # coerce instead of crashing key-registry/eval sweeps (Dec 20, 2026).
    raw = getattr(settings, name, "")
    return raw.strip() if isinstance(raw, str) else ("" if raw in (None, False) else str(raw))
