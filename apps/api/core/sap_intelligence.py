"""SAP intelligence/AI — Dec 20, 2026. Catalog + connector slots +
business-core integration templates. HONEST: SAP Business AI / Joule /
BTP AI Core are enterprise paid products — no free production tier.
Trial/sandbox paths exist (SAP BTP trial, SAP Business Accelerator Hub
sandbox APIs) but require James's own SAP account signup; nothing
signed up, nothing bought. Adapters activate only if James installs
credentials in Vercel env after a trial/contract he approves."""
from __future__ import annotations
from core.config import env_or_setting as env

CATALOG = [
 {"id":"sap_joule","name":"SAP Joule (AI copilot)","kind":"copilot",
  "what":"Generative AI assistant embedded across SAP S/4HANA, SuccessFactors, Ariba, etc.",
  "pricing":"Enterprise paid — included/licensed with SAP cloud subscriptions; no free production tier",
  "trial":"Demo/trial via SAP account + BTP trial landscape (James signup)",
  "slots":["SAP_JOULE_BASE_URL","SAP_JOULE_CLIENT_ID","SAP_JOULE_CLIENT_SECRET"],
  "status":"catalog_slot_ready"},
 {"id":"sap_btp_ai_core","name":"SAP BTP AI Core + Generative AI Hub","kind":"ai_platform",
  "what":"Run/deploy AI models + GenAI Hub access to foundation models on SAP BTP (AI Launchpad).",
  "pricing":"Paid BTP consumption (AI units); BTP trial account gives limited trial credits, not production",
  "trial":"SAP BTP trial (James signup, time-limited)",
  "slots":["SAP_AI_CORE_BASE_URL","SAP_AI_CORE_CLIENT_ID","SAP_AI_CORE_CLIENT_SECRET","SAP_AI_CORE_RESOURCE_GROUP"],
  "status":"catalog_slot_ready"},
 {"id":"sap_business_ai","name":"SAP Business AI (embedded scenarios)","kind":"embedded_ai",
  "what":"Built-in AI scenarios: document extraction, invoice matching, forecasting, recommendations in SAP apps.",
  "pricing":"Enterprise licensing per SAP contract; no free tier",
  "trial":"SAP Discovery Center missions / trial systems (James signup)",
  "slots":["SAP_S4HANA_BASE_URL","SAP_S4HANA_API_KEY"],
  "status":"catalog_slot_ready"},
 {"id":"sap_accelerator_hub","name":"SAP Business Accelerator Hub (sandbox APIs)","kind":"sandbox_apis",
  "what":"Try SAP APIs (S/4HANA Cloud, SuccessFactors, Ariba...) against sandbox systems with an API key.",
  "pricing":"Free sandbox with SAP account (sandbox data only, not production)",
  "trial":"Free SAP account + sandbox API key (James signup)",
  "slots":["SAP_ACCELERATOR_HUB_API_KEY"],
  "status":"catalog_slot_ready"},
 {"id":"sap_datasphere_hana","name":"SAP Datasphere / HANA Cloud Vector","kind":"data_ai",
  "what":"Business data fabric + vector engine for RAG over enterprise data.",
  "pricing":"Paid BTP services; trial instances limited",
  "trial":"BTP trial (James signup)",
  "slots":["SAP_DATASPHERE_BASE_URL","SAP_HANA_CONNECTION_STRING"],
  "status":"catalog_slot_ready"},
]
ALL_SLOTS = [s for c in CATALOG for s in c["slots"]]

# Business-core integration templates: how SAP would plug into Magic of
# AI departments IF James gets trial/enterprise access. Draft/approval
# bounds: SAP writes (orders, invoices, HR) are consequential -> owner
# approval per action; reads can feed Business/Finance cores.
TEMPLATES = [
 {"id":"sap_invoice_intake","department":"business_finance","direction":"sap_to_magic",
  "flow":"S/4HANA supplier invoice event -> Magic Business Core quote/ledger draft -> owner Approval Button -> post back",
  "consequential_write":True},
 {"id":"sap_order_status","department":"business","direction":"sap_to_magic",
  "flow":"Sales order status read -> customer project timeline + notification draft (no auto-send)",
  "consequential_write":False},
 {"id":"sap_joule_gody_bridge","department":"gody","direction":"bidirectional",
  "flow":"Gody asks Joule/BTP GenAI Hub for enterprise-grounded answer; answer labeled SAP-sourced, owner-only data",
  "consequential_write":False},
 {"id":"sap_hr_learning","department":"learning","direction":"sap_to_magic",
  "flow":"SuccessFactors learning assignments -> Learning Companion plan (read-only)",
  "consequential_write":False},
 {"id":"sap_procurement_watch","department":"finance_watch","direction":"sap_to_magic",
  "flow":"Ariba spend summary read -> Finance-watch report; any purchase action needs owner approval, never auto-spend",
  "consequential_write":True},
 {"id":"sap_document_extract","department":"paperwork","direction":"magic_to_sap",
  "flow":"Magic document -> SAP Document AI extraction (trial) -> structured fields back to Paperwork Core",
  "consequential_write":False},
]

def status():
    configured = [c["id"] for c in CATALOG if all(env(s) for s in c["slots"])]
    return {"catalog":CATALOG,"templates":TEMPLATES,"configured":configured,
      "slots_presence":{s:bool(env(s)) for s in ALL_SLOTS},
      "honest":"SAP Joule/Business AI/BTP AI Core are enterprise paid — no free production tier and nothing was signed up or bought. Free path is only SAP sandbox APIs + BTP trial with James's own SAP account. Slots activate if he installs trial/contract credentials in Vercel env. SAP writes always need owner approval; agents never spend."}

def template(tid):
    for t in TEMPLATES:
        if t["id"] == tid: return {"ok":True,"template":t,
            "approval_required":t["consequential_write"],
            "state":"ready_when_sap_connected" }
    return {"ok":False,"state":"unknown_template"}
