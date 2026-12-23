"""Free-AI sweep — Dec 20, 2026. Every remaining free/trial AI model,
tool, automation and intelligence platform not already cataloged
(234 models/45 providers + 56 free tools already live elsewhere).
HONEST labels: permanent_free / trial_credits / free_tier_limited /
self_host_free / sandbox_free. Paid-only excluded. Trial credits are
fallback-only, never promised permanent. Commercial-use cautions
labeled; verify terms at signup. Adapters: OpenAI-compatible chat for
LLM APIs once James installs key in Vercel (never chat); others
catalog/slot. Groq/SambaNova/NVIDIA/Pexels/Freesound/DeepL excluded
by owner direction. Nothing signed up or bought."""
from __future__ import annotations
import httpx
from core.config import env_or_setting as env

# id, name, category, free_kind, free_terms, slot(or ""), base_url(openai-compat or ""), caution
_ROWS = [
 # LLM / model APIs (OpenAI-compatible adapter wired, key-pending)
 ("deepinfra","DeepInfra","llm_api","paid_no_free","REJECTED Dec 21, 2026: no trial credit, chat 402 positive balance required","DEEPINFRA_API_KEY","https://api.deepinfra.com/v1/openai","slot only, never routed, do not paste/top up"),
 ("novita","Novita AI","llm_api","paid_no_free","REJECTED Dec 20, 2026: $0 balance, no trial credit, chat 403","NOVITA_API_KEY","https://api.novita.ai/v3/openai","slot only, never routed, do not paste/top up"),
 ("hyperbolic","Hyperbolic","llm_api","paid_no_free","REJECTED Dec 21, 2026: new host api.hyperbolic.ai/inference/v1 models+chat 403 Inference is not included in the Free Tier, upgrade required","HYPERBOLIC_API_KEY","https://api.hyperbolic.ai/inference/v1","slot only, never routed, do not paste/top up/upgrade"),
 ("nebius","Nebius AI Studio","llm_api","trial_credits","trial credits for open models","NEBIUS_API_KEY","https://api.studio.nebius.com/v1","trial fallback only"),
 ("together","Together AI","llm_api","trial_credits","signup credits (card may be required)","TOGETHER_API_KEY","https://api.together.xyz/v1","James decides on card gate"),
 ("ai21","AI21 Studio (Jamba)","llm_api","trial_credits","trial credits","AI21_API_KEY","https://api.ai21.com/studio/v1","trial fallback only"),
 ("featherless","Featherless AI","llm_api","trial_credits","trial access to open models","FEATHERLESS_API_KEY","https://api.featherless.ai/v1","trial fallback only"),
 ("stepfun","StepFun (Step models)","llm_api","free_tier_limited","free quota tiers on StepFun platform","STEPFUN_API_KEY","https://api.stepfun.com/v1","verify region/terms"),
 ("minimax","MiniMax","llm_api","trial_credits","trial credits; text/voice/video models","MINIMAX_API_KEY","https://api.minimax.io/v1","trial fallback only"),
 ("moonshot","Moonshot AI (Kimi K2)","llm_api","paid_no_free","NO free tier Dec 20 2026: $1 min recharge; K2 retiring late Dec 2026","MOONSHOT_API_KEY","https://api.moonshot.ai/v1","spend-guarded slot, never routed without James approving spending; free Kimi via grexlabs kimi-k4:free only (AIHubMix coding-kimi-k3-free absent/403 Dec 20)"),
 ("atlascloud","Atlas Cloud","llm_api","trial_credits","signup credits, many models","ATLASCLOUD_API_KEY","https://api.atlascloud.ai/v1","trial fallback only"),
 ("gmicloud","GMI Cloud","llm_api","trial_credits","signup credits","GMI_CLOUD_API_KEY","https://api.gmi-serving.com/v1","trial fallback only"),
 ("parasail","Parasail","llm_api","trial_credits","trial inference credits","PARASAIL_API_KEY","https://api.parasail.io/v1","trial fallback only"),
 ("ionet","io.net IO Intelligence","llm_api","free_tier_limited","free tier models/API","IONET_API_KEY","https://api.intelligence.io.solutions/api/v1","verify limits"),
 ("akashml","AkashML","llm_api","trial_credits","trial credits, decentralized inference","AKASHML_API_KEY","https://api.akashml.com/v1","trial fallback only"),
 ("spheron","Spheron AI","llm_api","trial_credits","trial credits","SPHERON_API_KEY","","trial fallback only"),
 ("mistral","Mistral La Plateforme","llm_api","paid_no_free","REJECTED Dec 20, 2026: Free mode has no API access, chat 402 without prepaid credits","MISTRAL_API_KEY","https://api.mistral.ai/v1","slot only, never routed, do not paste"),
 ("upstage","Upstage Solar","llm_api","trial_credits","trial credits","UPSTAGE_API_KEY","https://api.upstage.ai/v1","trial fallback only"),
 # Automation / agent builders (n8n already wired separately)
 ("n8n_ai_nodes","n8n AI nodes + templates","automation","self_host_free","Community Edition self-host free; AI Agent/LLM nodes + community templates","N8N_BASE_URL","","already wired: /owner/n8n"),
 ("activepieces","Activepieces","automation","self_host_free","open-source self-host free; cloud free tier","ACTIVEPIECES_API_KEY","","self-host needs host James controls"),
 ("langflow","Langflow","automation","self_host_free","open-source agent/flow builder, self-host free","LANGFLOW_API_KEY","","self-host needs host"),
 ("flowise","Flowise","automation","self_host_free","open-source LLM flow builder, self-host free","FLOWISE_API_KEY","","self-host needs host"),
 ("dify","Dify","automation","self_host_free","open-source LLMOps, self-host free; cloud sandbox free","DIFY_API_KEY","","check license for multi-tenant SaaS"),
 ("botpress","Botpress","automation","free_tier_limited","free tier chatbot/agent builder","BOTPRESS_API_KEY","","free tier limits"),
 ("make","Make","automation","free_tier_limited","free plan: 1,000 ops/mo","MAKE_API_KEY","","free plan limits"),
 ("zapier","Zapier","automation","free_tier_limited","free plan: 100 tasks/mo, Zaps + AI features","ZAPIER_WEBHOOK_URL","","free plan limits"),
 ("pipedream","Pipedream","automation","free_tier_limited","free tier workflows + 2,500+ APIs","PIPEDREAM_API_KEY","","free tier limits"),
 ("windmill","Windmill","automation","self_host_free","open-source scripts/flows self-host free","WINDMILL_API_KEY","","self-host needs host"),
 ("ifttt","IFTTT","automation","free_tier_limited","free applets limited","IFTTT_WEBHOOK_KEY","","free limits"),
 # SAP free paths (enterprise paid excluded from production)
 ("sap_sandbox","SAP Business Accelerator Hub sandbox","sap_free","sandbox_free","free sandbox APIs with SAP account (sandbox data only)","SAP_ACCELERATOR_HUB_API_KEY","","not production data"),
 ("sap_btp_trial","SAP BTP trial","sap_free","sandbox_free","time-limited trial incl. AI Core/GenAI Hub trial credits","SAP_AI_CORE_CLIENT_ID","","trial expires; James signup"),
 ("sap_discovery","SAP Discovery Center missions","sap_free","sandbox_free","free guided missions/trial systems","","","learning only"),
 ("sap_joule_demo","SAP Joule demos","sap_free","sandbox_free","demo/trial landscapes only; production is enterprise paid","","","never production-free"),
 # Image / video / audio free tiers (catalog; terms check at signup)
 ("leonardo","Leonardo AI","image","free_tier_limited","daily free tokens","LEONARDO_API_KEY","","check commercial terms"),
 ("ideogram","Ideogram","image","free_tier_limited","free generations/day","IDEOGRAM_API_KEY","","check commercial terms"),
 ("recraft","Recraft","image","free_tier_limited","free credits","RECRAFT_API_KEY","","check commercial terms"),
 ("krea","Krea AI","image","free_tier_limited","free generations","KREA_API_KEY","","check commercial terms"),
 ("runway","Runway","video","trial_credits","trial credits","RUNWAY_API_KEY","","trial only"),
 ("pika","Pika","video","free_tier_limited","free credits","PIKA_API_KEY","","watermark/terms check"),
 ("luma","Luma Dream Machine","video","free_tier_limited","free generations","LUMA_API_KEY","","terms check"),
 ("kling","Kling AI","video","free_tier_limited","daily free credits","KLING_API_KEY","","terms check"),
 ("hailuo","Hailuo (MiniMax video)","video","free_tier_limited","free generations","HAILUO_API_KEY","","terms check"),
 ("suno","Suno","music","free_tier_limited","free songs/day, non-commercial on free","","","free = non-commercial, catalog only"),
 ("udio","Udio","music","free_tier_limited","free credits, terms check","","","catalog only until terms verified"),
 ("playht","PlayHT","voice","free_tier_limited","free characters tier","PLAYHT_API_KEY","","check commercial terms"),
 ("murf","Murf AI","voice","trial_credits","trial voice minutes","MURF_API_KEY","","trial only"),
 ("speechify","Speechify API","voice","free_tier_limited","free tier TTS (commercial path in license audit)","SPEECHIFY_API_KEY","","preferred ElevenLabs-free alternative"),
 ("rime","Rime","voice","trial_credits","trial TTS credits","RIME_API_KEY","","trial only"),
 # Search / data / dev free
 ("brave_search","Brave Search API","search","trial_credits","no free plan: $5/mo credit (~1,000 searches), card required, verified Dec 21 2026","BRAVE_SEARCH_API_KEY","","wired: search fallback; keep prepay $0, never top up"),
 ("exa","Exa","search","free_tier_limited","$10/mo credit resets, verified Dec 20 2026","EXA_API_KEY","","wired: research fallback"),
 ("tinyfish","TinyFish","search","free_tier_limited","free search/fetch, verified Dec 20 2026","TINYFISH_API_KEY","","wired: search+fetch fallback"),
 ("linkup","Linkup","search","free_tier_limited","$20/mo credit, verified Dec 20 2026","LINKUP_API_KEY","","wired: fast depth only"),
 ("you","You.com","search","trial_credits","$100 credit/60d, verified Dec 20 2026","YDC_API_KEY","","wired: finite credit preserved last; YOUCOM_API_KEY alias"),
 ("diffbot","Diffbot","search","free_tier_limited","10k extract calls/mo, verified Dec 20 2026","DIFFBOT_TOKEN","","wired: URL extract; DIFFBOT_API_KEY alias"),
 ("speechmatics","Speechmatics","voice","trial_credits","$100 credit/12mo, verified Dec 20 2026","SPEECHMATICS_API_KEY","","wired: STT fallback"),
 ("soniox","Soniox","voice","trial_credits","METERED, no recurring free tier, verified Dec 20 2026","SONIOX_API_KEY","","fallback only behind SONIOX_METERED_ENABLED opt-in; never auto-routed"),
 ("siliconflow","SiliconFlow","llm_api","free_tier_limited","permanently free small models, verified Dec 20 2026","SILICONFLOW_API_KEY","https://api.siliconflow.com/v1","wired: free-allowlist adapter, Vercel paste pending"),
 ("zai","Z.ai GLM Flash","llm_api","free_tier_limited","free GLM Flash models, verified Dec 20 2026","ZAI_API_KEY","https://api.z.ai/api/paas/v4","wired: free Flash only, paid GLM spend-guarded, paste pending"),
 ("gonka","Gonka Broker","llm_api","free_tier_limited","about 1M free tokens/mo, verified Dec 20 2026","GONKA_BROKER_API_KEY","","wired: free-allowlist adapter, paste pending"),
 ("agnes","Agnes AI","llm_api","trial_credits","$0 trial, verified Dec 20 2026","AGNES_API_KEY","","wired: text fallback only, commercial terms unstated, paste pending"),
 ("requesty","Requesty","llm_api","free_tier_limited","free plan models cost 0, verified Dec 20 2026","REQUESTY_API_KEY","https://router.requesty.ai/v1","wired: free-allowlist adapter, paste pending"),
 ("aihubmix","AIHubMix","llm_api","free_tier_limited","coding-glm-5.3-free verified Dec 20 2026, no top-up","AIHUBMIX_API_KEY","https://aihubmix.com/v1","wired: one proven free model only, paste pending"),
 ("resend","Resend","automation","free_tier_limited","3,000 emails/mo, verified Dec 20 2026","RESEND_API_KEY","","wired: password-reset fallback behind Brevo"),
 ("tavily_free","Tavily","search","free_tier_limited","1,000 free credits/mo (connected)","","","already connected"),
 ("firecrawl","Firecrawl","search","free_tier_limited","free credits (license caution in audit)","FIRECRAWL_API_KEY","","production caution"),
 ("github_models","GitHub Models","dev_ai","retired","RETIRED Jul 30, 2026: playground, catalog, inference API and BYOK unavailable; Dec 20, 2026 catalog/chat tests returned plain-text OK with no models or completion","GITHUB_MODELS_TOKEN","","do not paste token or route traffic; catalog history only"),
 ("huggingface_inference","HF Inference Providers","dev_ai","free_tier_limited","free monthly credits (connected)","","","already connected"),
 ("replicate_trial","Replicate","dev_ai","trial_credits","trial credits for image/video/audio models","REPLICATE_API_TOKEN","","trial only"),
 ("fal_trial","fal.ai","dev_ai","trial_credits","trial credits media models","FAL_API_KEY","","trial only"),
 ("modal_trial","Modal","dev_ai","trial_credits","monthly free compute credits","MODAL_TOKEN_ID","","serverless GPU trial"),
 ("beam_trial","Beam","dev_ai","trial_credits","free compute credits","BEAM_API_KEY","","trial only"),
 # AY Automate (ayautomate.com) — James said ayautomatic.com; that domain
 # did not resolve/verify Dec 20 2026, closest verified site is AY
 # Automate agency free directory (395 models) + free tools. No public
 # API found; catalog/link only, no scraping. NVIDIA/SambaNova entries
 # in their directory stay excluded by owner direction.
 ("ay_free_models_directory","AY Automate Free AI Models Directory (395 models)","directory","permanent_free","free directory of free LLM APIs with limits/catches: ayautomate.com/free-models","","","directory only, no API; verify each provider terms; NVIDIA/SambaNova excluded"),
 ("ay_ai_first_scorecard","AY AI-First Scorecard","automation","permanent_free","free quiz: score how AI-first your company is","","","web tool, no API found"),
 ("ay_claude_md_examples","AY CLAUDE.md / AGENTS.md Examples","dev_ai","permanent_free","search/copy real CLAUDE.md + AGENTS.md from public GitHub","","","respect source repo licenses"),
 ("ay_grok_bot_examples","AY Grok Bot Examples","automation","permanent_free","copyable Grok Bot prompts by job","","","prompts only"),
 ("ay_jev_builds","AY Jev Builds Directory","directory","permanent_free","1,300+ real builds directory","","","directory only"),
 ("ay_skills_agents","AY Skills and Agents Directory","dev_ai","permanent_free","skills/subagents their engineers run, explained","","","directory only"),
 ("ay_skills_github","Ay-Skills (GitHub)","dev_ai","self_host_free","open-source Claude Code skills, free to copy","","","check repo license"),
 ("ay_sheal","sheal (GitHub)","dev_ai","self_host_free","open-source self-healing loop for coding agents","","","check repo license"),
 ("ay_session_porter","session-porter (GitHub)","dev_ai","self_host_free","move coding session Claude Code <-> Codex CLI","","","check repo license"),
 ("ay_framework","AY Framework (GitHub)","automation","self_host_free","open-source agent swarm plan/build/review/test/ship with human gates","","","check repo license"),
 ("ay_sandshell","sandshell (GitHub)","dev_ai","self_host_free","sandbox/guardrails/audit for coding agents","","","check repo license"),
 ("ay_n8n_claude_template","n8n x Claude Code template (GitHub)","automation","self_host_free","seven n8n skills + MCP wired template","","","check repo license; fits our n8n"),
 ("ay_playbook","AI-First Company Playbook + guides","directory","permanent_free","free playbook, FDE roadmap, 52-day Claude Code challenge","","","reading/guides"),
]

def _catalog():
    # configured computed per call, never stale at import time
    return [{"id":r[0],"name":r[1],"category":r[2],"free_kind":r[3],
             "free_terms":r[4],"slot":r[5],"base_url":r[6],"caution":r[7],
             "adapter":"openai_compat_chat" if r[6] else "catalog_slot",
             "configured":bool(r[3] not in ("retired","paid_no_free")
                               and r[5] and env(r[5]))} for r in _ROWS]
CATALOG=_catalog()
SLOTS=sorted({r[5] for r in _ROWS if r[5]})

def _all_entries():
    """Internal registry incl. paid/retired rows (refusal + do-not-paste
    only). Never returned to users — see catalog()."""
    from core import provider_universe as pu
    base=_catalog(); seen={c["id"] for c in base}
    return base+[e for e in pu.entries() if e["id"] not in seen]

def catalog():
    from collections import Counter
    from core import provider_universe as pu
    # Dec 23, 2026 (James: take the pay ones off): paid_no_free and
    # retired rows are removed from the user-facing catalog/count.
    base=[c for c in _catalog() if c["free_kind"] not in ("paid_no_free","retired")]
    seen={c["id"] for c in base}
    universe=[e for e in pu.entries() if e["id"] not in seen]
    CATALOG=base+universe
    return {"entries":CATALOG,"count":len(CATALOG),
      "by_category":dict(Counter(c["category"] for c in CATALOG)),
      "by_free_kind":dict(Counter(c["free_kind"] for c in CATALOG)),
      "configured":[c["id"] for c in CATALOG if c["configured"]],
      "excluded_paid":["SAP Joule/Business AI production (enterprise paid)","n8n Cloud paid plans (trial only)","Groq/SambaNova/NVIDIA/Pexels/Freesound/DeepL (owner direction)"],
      "provider_universe":pu.counts(),"key_queue":pu.key_queue(),
      "honest":"Paid-only tools removed Dec 23 2026 per James (free-only catalog). Free means free tier/trial credits/self-host/sandbox as labeled — trial credits run out and are fallback-only. Dec 21 2026 provider universe: cataloging is NOT integration; paid_api_slot never routed, catalog_only_no_api has no API to call (free equivalent in-app), api_key_pending queued after Monday/HubSpot/Wrike/GoDaddy/Lovable/Krisp. Nothing signed up or bought; keys go in Vercel env by James, never chat. Verify commercial terms at signup."}

def chat(provider_id, model, prompt, max_tokens=512):
    """OpenAI-compatible adapter; honest not_configured without key."""
    e=next((c for c in _all_entries() if c["id"]==provider_id),None)
    if not e:
        from core import provider_universe as pu
        if provider_id in pu.paid_removed_ids():
            return {"ok":False,"state":"paid_removed","detail":"Paid-only / no-free-route tool removed Dec 23 2026 per James (per-name audit); never routed.","free_equivalent":"Free in-app equivalent via makers/Gody/brain over wired free lanes"}
        return {"ok":False,"state":"unknown_provider"}
    if e["free_kind"]=="retired": return {"ok":False,"state":"retired","detail":"Provider retired; do not paste a key or route traffic."}
    if e["free_kind"]=="paid_no_free": return {"ok":False,"state":"paid_no_free","detail":"No free route (verified Dec 20, 2026); slot only, never routed, do not paste/top up."}
    if e["free_kind"] in ("paid_api_slot","catalog_only_no_api","unverified_name","owner_skipped","model_catalog","already_cataloged","open_source_catalog"):
        return {"ok":False,"state":e["free_kind"],"detail":e["caution"],"free_equivalent":e.get("free_equivalent","")}
    if not e["base_url"]: return {"ok":False,"state":"catalog_only","detail":"No chat adapter; catalog/slot only."}
    key=env(e["slot"]) if e["slot"] else ""
    if not key: return {"ok":False,"state":"not_configured","missing_slot":e["slot"],
                        "detail":"James free signup, key in Vercel env (never chat) to activate."}
    try:
        with httpx.Client(timeout=60) as c:
            r=c.post(f"{e['base_url']}/chat/completions",
                     headers={"Authorization":f"Bearer {key}"},
                     json={"model":model,"messages":[{"role":"user","content":prompt[:8000]}],
                           "max_tokens":max_tokens})
        if r.status_code!=200: return {"ok":False,"state":"provider_error","status":r.status_code,"detail":r.text[:300]}
        j=r.json(); return {"ok":True,"provider":provider_id,"model":model,
                            "text":j["choices"][0]["message"]["content"]}
    except Exception as ex: return {"ok":False,"state":"error","detail":str(ex)[:300]}
