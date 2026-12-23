import sys,os
sys.path.insert(0,os.path.join(os.path.dirname(__file__),"..")); sys.path.insert(0,os.path.join(os.path.dirname(__file__),"..","..","..","packages","db"))
from core import free_ai_sweep as fas
def test_sweep_breadth_and_honest():
    c=fas.catalog(); assert c["count"]>=55
    cats=c["by_category"]
    assert cats["llm_api"]>=15 and cats["automation"]>=10 and cats["sap_free"]>=4
    assert "trial" in c["honest"] and any("SAP" in x for x in c["excluded_paid"])
    ids={e["id"] for e in c["entries"]}
    assert not ({"groq","sambanova","nvidia"} & ids)
def test_adapter_never_fakes(monkeypatch):
    monkeypatch.setattr(fas,"env",lambda k:"")
    assert fas.chat("deepinfra","m","hi")["state"]=="paid_no_free"
    assert fas.chat("suno","m","hi")["state"]=="catalog_only"
    assert fas.chat("nope","m","hi")["state"]=="unknown_provider"
def test_provider_universe_dec21_honest():
    from core import provider_universe as pu
    c=fas.catalog(); ids={e["id"] for e in c["entries"]}
    for pid in ["canva_ai",
                "fireflies_ai","otter_ai","windsurf","cursor","fathom","notion_ai","notebooklm",
                "microsoft_copilot","gamma_app",
                "capcut","krisp","bolt_new","clickup_ai","qwen4_35b_a3b",
                "synthid_detector","mimo_v2_6","receipt_maker","dreambeans"]:
        assert pid in ids, pid
    assert pu.counts()["count"]==329
    q=c["key_queue"]; assert q["prior_queue"]==["Monday.com","HubSpot","Wrike","GoDaddy","Lovable","Krisp"]
    assert "DeepAI" in q["then"] and "Claude (Anthropic)" not in q["then"]
    # never fake integration: paid/catalog/skipped/model all refuse
    for pid,state in [("anthropic_claude","paid_removed"),("meta_ai","catalog_only_no_api"),
                      ("deepl","owner_skipped"),("qwen4_35b_a3b","model_catalog"),
                      ("flito","unverified_name")]:
        r=fas.chat(pid,"m","hi"); assert r["ok"] is False and r["state"]==state and r["free_equivalent"]
    assert "NOT integration" in c["honest"]
def test_provider_universe_wave2_dec21_honest():
    from core import provider_universe as pu
    from core import brain_learning as bl
    counts=pu.counts()
    assert counts["wave2_count"]==114 and counts["count"]==329
    assert counts["wave2_by_status"]=={"unverified_name":49,"api_key_pending":2,
        "model_catalog":35,"already_cataloged":1,"catalog_only_no_api":22,
        "open_source_catalog":4,"owner_skipped":1}
    c=fas.catalog(); ids={e["id"] for e in c["entries"]}
    assert c["count"]==401
    for pid in ["clever_ai_detector","airtop","fal_live","glm_5_3","glm_5_3_flash",
                "spec_kit_github","tally_forms","lyra2_nvidia",
                "gemma4","kimi_k2_5","kimi_k2_6","trellis2","deerflow",
                "agent_tars","whatsapp_sender","createwalink","gemini_personal_intelligence",
                "translategemma","qwen3_tts"]:
        assert pid in ids, pid
    wave2=[e for e in pu.entries() if e["source"]=="james_list_dec21_2026_wave2"]
    assert len(wave2)==114 and len({e["id"] for e in wave2})==114
    assert all(e["configured"] is False and e["free_equivalent"] and e["skill"]
               and e["feature"]==e["free_equivalent"] for e in wave2)
    q=c["key_queue"]
    assert q["then"][-2:]==["Airtop","Tally"]
    assert "HeyGen HyperFrames" not in q["then"] and "Lyra 2 (NVIDIA)" not in q["then"]
    for pid,state in [("heygen_hyperframes","paid_removed"),("lyra2_nvidia","owner_skipped"),
                      ("spec_kit_github","open_source_catalog"),("glm_5_3","model_catalog"),
                      ("clever_ai_detector","unverified_name"),("image_to_3d","catalog_only_no_api"),
                      ("fal_live","already_cataloged"),("airtop","catalog_only"),
                      ("tally_forms","catalog_only")]:
        r=fas.chat(pid,"m","hi"); assert r["ok"] is False and r["state"]==state, (pid,r)
    assert "provider_universe_dec21_wave2" in bl.LEARN_SOURCES
    assert "provider_universe_dec21_wave2" in bl.PROVIDER_SKILLS

def test_provider_universe_wave3_dec22_honest():
    from core import provider_universe as pu
    from core import brain_learning as bl
    counts=pu.counts()
    assert counts["wave3_count"]==28 and counts["count"]==329
    c=fas.catalog(); ids={e["id"] for e in c["entries"]}
    assert c["count"]==401
    for pid in ["glm_image","kirkify_ai","minimax_m2_1","iquest_coder_v1","wedlm",
                "chatterbox_turbo","google_titans_miras","nvidia_nemotron_3",
                "face_shape_detector","ai_vector","wen_2_6","sharp_apple",
                "photo_editor_ai","t5gemma_2","gemini_3_flash",
                "disco_google","dechecker","google_skills","noiz_agent",
                "face_swap_ai_generic","live_avatar_alibaba",
                "interview_qa_ai","ats_resume_checker","deep_swap_ai","vidmage",
                "appark","kamo_1_kinetic","tgdesk",
                "translategemma","gemini_personal_intelligence"]:
        assert pid in ids, pid
    wave3=[e for e in pu.entries() if e["source"]=="james_list_dec22_2026_wave3"]
    assert len(wave3)==28 and len({e["id"] for e in wave3})==28
    assert all(e["configured"] is False and e["free_equivalent"] and e["skill"]
               and e["feature"]==e["free_equivalent"] for e in wave3)
    q=c["key_queue"]
    assert "GPT Image 1.5" not in q["then"] and "gpt_image_1_5" not in ids and "NVIDIA Nemotron 3" not in q["then"]
    for pid,state in [("gpt_image_1_5","paid_removed"),("nvidia_nemotron_3","owner_skipped"),
                      ("chatterbox_turbo","open_source_catalog"),("glm_image","model_catalog"),
                      ("kirkify_ai","unverified_name"),("ats_resume_checker","catalog_only_no_api")]:
        r=fas.chat(pid,"m","hi"); assert r["ok"] is False and r["state"]==state, (pid,r)
    assert "provider_universe_dec22_wave3" in bl.LEARN_SOURCES
    assert "provider_universe_dec22_wave3" in bl.PROVIDER_SKILLS

def test_provider_universe_wave4_dec22_honest():
    from core import provider_universe as pu
    from core import brain_learning as bl
    counts=pu.counts()
    assert counts["wave4_count"]==75 and counts["count"]==329
    c=fas.catalog(); ids={e["id"] for e in c["entries"]}
    assert c["count"]==401
    for pid in ["taxtools_ai","deepseek_v3_2","gemini_3",
                "weathernext_2","ernie_5_0","kimi_k2_thinking","grammar_checker",
                "canva_creative_os","perplexity_patents","grokipedia","ltx_2",
                "chatgpt_atlas","opera_neon","ask_brave","glm_4_6","wan_2_5",
                "google_ai_edge_gallery","ai_background_remover","video_compress"]:
        assert pid in ids, pid
    wave4=[e for e in pu.entries() if e["source"]=="james_list_dec22_2026_wave4"]
    assert len(wave4)==75 and len({e["id"] for e in wave4})==75
    assert all(e["configured"] is False and e["free_equivalent"] and e["skill"] for e in wave4)
    for pid,state in [("amazon_nova","paid_removed"),("gemini_3","model_catalog"),
                      ("taxtools_ai","unverified_name"),("grammar_checker","catalog_only_no_api"),
                      ("depth_anything_3","open_source_catalog")]:
        r=fas.chat(pid,"m","hi"); assert r["ok"] is False and r["state"]==state, (pid,r)
    assert "provider_universe_dec22_wave4" in bl.LEARN_SOURCES
    assert "provider_universe_dec22_wave4" in bl.PROVIDER_SKILLS

def test_provider_universe_wave5_dec23_honest():
    from core import provider_universe as pu
    from core import brain_learning as bl
    counts=pu.counts()
    assert counts["wave5_count"]==56 and counts["count"]==329
    # Dec 23 per-name audit: 23 Wave-5 names removed (paid/gated/dead/
    # license-barred/unidentifiable), 11 unverified verified as free
    # freemium catalog-only; zero unverified Wave-5 names remain.
    assert counts["wave5_by_status"]=={"model_catalog":17,"catalog_only_no_api":33,
        "open_source_catalog":5,"owner_skipped":1}
    c=fas.catalog(); ids={e["id"] for e in c["entries"]}
    assert c["count"]==401
    for pid in ["genkit_google","perch_2_0","refont_ai","ezremove_ai",
                "hermes_4","deepseek_v3_1","canary_1b_v2","pixnova_ai",
                "qwen_image_edit","open_lovable","qwen_image","decopy_ai",
                "glm_4_5_flash_zai","chatgpt_study_mode","wan_2_2","qwen3_coder",
                "kiro_ai","gemini_cli","ai_pdf_reader","cluely","wizgenerator",
                "gemma_3n","genspark_ai_browser","exists_ai","producer_ai",
                # dedupe merges already cataloged/slotted earlier:
                "capcut","clickup_ai","notion_ai","qwen3_tts","kimi_k2_5","n8n_ai_nodes"]:
        assert pid in ids, pid
    wave5=[e for e in pu.entries() if e["source"]=="james_list_dec23_2026_wave5"]
    assert len(wave5)==56 and len({e["id"] for e in wave5})==56
    assert all(e["configured"] is False and e["free_equivalent"] and e["skill"]
               and e["feature"]==e["free_equivalent"] for e in wave5)
    # no new keys queued this wave; paid/skipped never queued
    q=c["key_queue"]; assert q["then"][-2:]==["Airtop","Tally"]
    assert "Canary-1B-v2 (NVIDIA)" not in q["then"]
    for pid,state in [("canary_1b_v2","owner_skipped"),
                      ("genkit_google","open_source_catalog"),("glm_4_5_flash_zai","model_catalog"),
                      ("huhu_ai","paid_removed"),("seedream_4_0","paid_removed"),
                      ("nano_banana_gemini","paid_removed"),("opal_google","paid_removed")]:
        r=fas.chat(pid,"m","hi"); assert r["ok"] is False and r["state"]==state and r["free_equivalent"], (pid,r)
    assert "provider_universe_dec23_wave5" in bl.LEARN_SOURCES
    assert "provider_universe_dec23_wave5" in bl.PROVIDER_SKILLS

def test_real_tools_audit_classification_dec23():
    # Every catalog entry classifies honestly; routed tools are the only
    # invocable ones and catalog-only entries can never be charged/run.
    from core import free_tools as ft
    from core import tool_wiring
    a=tool_wiring.audit()
    assert a["ok"] and a["catalog_total"]==401 and a["routed_tools"]==74
    tools=ft.catalog()
    assert len(tools)==84  # rejected/not-free hidden Dec 23 2026
    assert sum(t["routed"] for t in tools)==74
    for t in tools:
        if not t["routed"]:
            assert t["access"] in ("catalog_only","rejected")
            try:
                ft.invoke(t["id"], {})
                raise AssertionError(t["id"])
            except Exception as e:
                assert "catalog" in str(e).lower() or "never" in str(e).lower() or "rejected" in str(e).lower()

def test_no_paid_only_entries_in_user_catalog_dec23():
    # James Dec 23, 2026: "skip the pay ones and take the pay ones off"
    c=fas.catalog(); ids={e["id"] for e in c["entries"]}
    kinds={e["free_kind"] for e in c["entries"]}
    assert not (kinds & {"paid_api_slot","paid_no_free","retired"})
    for pid in ["anthropic_claude","openai_chatgpt","perplexity","deepseek","grok_xai",
                "deepinfra","novita","hyperbolic","moonshot","mistral","github_models",
                "mistral_large_4","grok_4_1",
                "replika_pro","heygen_hyperframes","amazon_nova","decart_xr",
                "stable_audio_2_5","grok_code_fast_1","claude_for_chrome",
                "midjourney_video_v1","mirage_lsd_decart","neo_norton","ai_companion_grok",
                # Dec 23 per-name audit removals (paid/gated/dead/license/unidentifiable):
                "seedream_4_0","seedream_4_5","seedance_1_0","seedance_1_5_pro",
                "nano_banana_gemini","genie_3_google","genie_4","project_genie",
                "opal_google","orchids_ai","aristotle_x1_verify","fastvlm_apple",
                "thinksound","song_generation_tencent","memories_ai","minimax_m1",
                "ai_agent_minimax","sparc3d","mirage_2","mirage_dynamics_lab",
                "tar_bytedance","blackrock_ai_labs","nerdytips","huhu_ai",
                "yan_ai","things_ai","hatch_ai","glm_4_5_zai"]:
        assert pid not in ids, pid
    from core import free_tools as ft
    shown={t["id"] for t in ft.catalog()}
    assert "chutes" not in shown and all(t["access"]!="rejected" for t in ft.catalog())
    # refusal still honest via internal registry, never routed
    assert fas.chat("anthropic_claude","m","hi")["state"]=="paid_removed"
    assert fas.chat("deepinfra","m","hi")["state"]=="paid_no_free"
