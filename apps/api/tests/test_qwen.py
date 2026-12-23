import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "packages", "db"))
from core import qwen, free_models
from core.key_registry import REGISTRY
from core.providers import LANE_ADAPTERS

def test_qwen_catalog_honest():
    c = qwen.catalog()
    assert c["dashscope"]["slots"] == ["DASHSCOPE_API_KEY", "QWEN_API_KEY"]
    assert "trial" in c["dashscope"]["free_terms"].lower()
    assert c["openrouter"]["free_models_live_checked_2026_12_20"] == []
    assert "paid-only" in c["huggingface"]["note"]

def test_qwen_routing_and_adapter():
    assert "qwen_dashscope" in LANE_ADAPTERS
    assert free_models.REASONING_MODELS["qwen_dashscope"] == "qwen3.8-max"
    assert free_models.CODE_MODELS["qwen_dashscope"] == "qwen3-coder-plus"
    models = {(m["provider"], m["model"]) for m in free_models.FREE_MODELS}
    assert ("qwen_dashscope", "qwen3-coder-plus") in models
    assert ("cloudflare_workers_ai", "@cf/qwen/qwen2.5-coder-32b-instruct") in models

def test_qwen_keyforge_slots():
    assert "QWEN_API_KEY" in REGISTRY["qwen_dashscope"][2]
    assert "DASHSCOPE_API_KEY" in REGISTRY["qwen_dashscope"][2]

def test_cerebras_speed_and_catalog():
    from core import cerebras, brain_speed, assistant_brain
    c = cerebras.catalog()
    assert "free tier" in c["free_terms"].lower()
    assert "verified live" in c["free_terms"].lower()
    assert "cerebras" in brain_speed.SPEED_PROVIDERS
    assert assistant_brain.FAST_MODELS["cerebras"] == "gpt-oss-120b"
    assert "cerebras" in LANE_ADAPTERS
    assert "CEREBRAS_API_KEY" in REGISTRY["cerebras"][2]
