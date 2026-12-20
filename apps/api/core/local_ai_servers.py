"""Local AI servers/providers — CATALOG ONLY (Dec 20, 2026).

Canonical rule: Magic of AI is cloud-only, no hardware, no device
needs to be connected. These local runtimes are listed for owner
reference with connector slots, are NEVER routed, and would require
James's own hardware + explicit policy change if ever used. Cloud
equivalents are routed instead (OpenRouter free, Cloudflare Workers
AI, Gemini, Kilo/Pollinations keyless lanes)."""
from __future__ import annotations
SERVERS=[
 {"id":"ollama","name":"Ollama","kind":"local_llm_server","env_slots":["OLLAMA_BASE_URL"],"default_local":"http://localhost:11434","status":"catalog_only_never_routed","requires":"James hardware running Ollama","cloud_equivalent":"OpenRouter free / Cloudflare Workers AI / Gemini"},
 {"id":"lm_studio","name":"LM Studio","kind":"local_llm_app","env_slots":["LM_STUDIO_BASE_URL","LM_STUDIO_API_KEY"],"default_local":"http://localhost:1234","status":"catalog_only_never_routed","requires":"James hardware running LM Studio","cloud_equivalent":"OpenRouter free / Kilo keyless"},
 {"id":"vllm","name":"vLLM","kind":"local_gpu_server","env_slots":["VLLM_BASE_URL","VLLM_API_KEY"],"default_local":"http://localhost:8000","status":"catalog_only_never_routed","requires":"James GPU hardware","cloud_equivalent":"Cloudflare Workers AI / OpenRouter free"},
 {"id":"llama_cpp","name":"llama.cpp","kind":"local_runtime","env_slots":["LLAMA_CPP_BASE_URL","LLAMA_CPP_API_KEY"],"default_local":"http://localhost:8080","status":"catalog_only_never_routed","requires":"James hardware","cloud_equivalent":"Pollinations / Kilo keyless"},
 {"id":"gpt4all","name":"GPT4All","kind":"local_llm_app","env_slots":["GPT4ALL_BASE_URL","GPT4ALL_API_KEY"],"default_local":"http://localhost:4891","status":"catalog_only_never_routed","requires":"James hardware","cloud_equivalent":"Gemini free / OpenRouter free"},
 {"id":"jan","name":"Jan","kind":"local_llm_app","env_slots":["JAN_BASE_URL","JAN_API_KEY"],"default_local":"http://localhost:1337","status":"catalog_only_never_routed","requires":"James hardware","cloud_equivalent":"OpenRouter free / Gemini"},
 {"id":"localai","name":"LocalAI (localai.io open-source server)","kind":"local_ai_server","env_slots":["LOCALAI_BASE_URL","LOCALAI_API_KEY"],"default_local":"http://localhost:8080","status":"catalog_only_never_routed","requires":"James hardware/container","cloud_equivalent":"Cloudflare Workers AI / Pollinations"},
 {"id":"text_generation_webui","name":"text-generation-webui (oobabooga)","kind":"local_llm_server","env_slots":["TEXTGEN_WEBUI_BASE_URL","TEXTGEN_WEBUI_API_KEY"],"default_local":"http://localhost:5000","status":"catalog_only_never_routed","requires":"James hardware/GPU","cloud_equivalent":"OpenRouter free / Cloudflare Workers AI"},
 {"id":"local_ai_mobile","name":"Local AI (free mobile app, on-device)","kind":"mobile_app","env_slots":[],"default_local":"phone only — no server/API","status":"catalog_only_never_routed","requires":"James phone; models run on-device, no public API to connect Magic of AI","cloud_equivalent":"Gody cloud models (Gemini/OpenRouter free) — same chat, cloud instead of phone"},
]
def catalog():
    return {"servers":SERVERS,"count":len(SERVERS),"routed":False,
      "disambiguation":"LocalAI (localai.io) is a free open-source self-hosted server with OpenAI-compatible API on your hardware. 'Local AI' mobile apps are free on-device phone chat apps with no public API. Both catalog-only here.",
      "policy":"Cloud-only, no hardware: local AI servers are catalog + connector slots only, NEVER routed. Using one would require James's hardware and his explicit policy change. Cloud equivalents are routed instead."}
