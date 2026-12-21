# Brain learns from ALL providers (Dec 20, 2026)

Audit finding: brain learning existed (knowledge/skills/experience banks,
distillation, expiry fallback, RAG grounding) but LEARN_SOURCES covered
only 8 providers — none of the 14 newly verified.

Fix:
- LEARN_SOURCES expanded to 40+ wired providers incl. Resend, Exa,
  SiliconFlow, Z.ai, Gonka, Agnes, TinyFish, Diffbot, Linkup, You.com,
  Speechmatics, Requesty, Soniox, AIHubMix. Groq/SambaNova excluded.
- PROVIDER_SKILLS: per-provider distilled topic/skill.
- learn_all_providers(): sweep distilling skill+knowledge per provider,
  consolidation, coverage report. Key-pending = documented brief, honest.
- learning_coverage() audit + eval_distilled_skills() offline eval.
- Owner endpoints: POST /v1/brain/learning/learn-all, GET /coverage,
  POST /eval-skills. Wired into self-evolving cycle.
- Rules: original wording/code only, never proprietary code/weights/
  credentials; provider terms/license recorded in provenance.
- Live after Dec 21 API deploy + James Vercel key paste; learn-all then
  populates banks in prod (owner-triggered/cycle).
