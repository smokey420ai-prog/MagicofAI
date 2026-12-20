"""LinkedIn free-AI tools, hardwired (Dec 20, 2026).

Callable in-app integrations, honestly labelled:
- Unsloth / Axolotl: fine-tune recipe generator (real config output;
  training itself needs a cloud GPU — no hardware rule — so recipes
  are exportable, execution is not faked).
- Open WebUI: connection-config export pointing Open WebUI at the
  Magic of AI gateway providers (config only; UI not deployed here).
- MindsDB pattern: owner analytics question -> deterministic SQL-like
  query plan over Magic of AI's own tables + live counts.
- Talkd YAML + Marimo live in core/agent_yaml.py + learning router.
- Giskard/HackingBuddy defensive checks live in core/eval_suite.py.
"""
from __future__ import annotations

import yaml
from sqlalchemy import func
from sqlalchemy.orm import Session

import db_models as m


def finetune_recipe(tool: str, base_model: str, dataset: str,
                    epochs: int = 3, learning_rate: float = 2e-4) -> dict:
    tool = (tool or "unsloth").lower()
    if tool not in ("unsloth", "axolotl"):
        raise ValueError("tool must be 'unsloth' or 'axolotl'")
    base_model = (base_model or "unsloth/Llama-3.2-3B-Instruct").strip()[:200]
    dataset = (dataset or "magic-of-ai-export.jsonl").strip()[:200]
    epochs = max(1, min(int(epochs or 3), 10))
    if tool == "unsloth":
        config = {
            "tool": "unsloth", "base_model": base_model,
            "load_in_4bit": True, "max_seq_length": 2048,
            "lora": {"r": 16, "lora_alpha": 16, "lora_dropout": 0.0,
                     "target_modules": ["q_proj", "k_proj", "v_proj",
                                        "o_proj", "gate_proj", "up_proj",
                                        "down_proj"]},
            "dataset": dataset, "epochs": epochs,
            "learning_rate": learning_rate, "per_device_train_batch_size": 2,
            "gradient_accumulation_steps": 4, "output_dir": "magic-of-ai-lora",
        }
        run = ("pip install unsloth && python train.py  "
               "# needs a cloud GPU (free Colab/Kaggle tier works)")
    else:
        config = {
            "base_model": base_model, "load_in_4bit": True,
            "adapter": "lora", "lora_r": 16, "lora_alpha": 32,
            "datasets": [{"path": dataset, "type": "alpaca"}],
            "num_epochs": epochs, "learning_rate": learning_rate,
            "micro_batch_size": 2, "gradient_accumulation_steps": 4,
            "sequence_len": 2048, "output_dir": "magic-of-ai-lora",
        }
        run = ("pip install axolotl && accelerate launch -m axolotl.cli.train "
               "config.yaml  # needs a cloud GPU (free Colab/Kaggle tier works)")
    return {"tool": tool, "config_yaml": yaml.safe_dump(config, sort_keys=False),
            "run_command": run,
            "honest_note": "Recipe generated in-app; training runs on a "
                           "cloud GPU you choose — Magic of AI does not "
                           "fake training or require local hardware."}


def openwebui_config() -> dict:
    """Open WebUI connection config for Magic of AI's free providers."""
    return {
        "tool": "openwebui",
        "config": {
            "OPENAI_API_BASE_URLS": "https://openrouter.ai/api/v1;"
                                    "https://opencode.ai/zen/v1;"
                                    "https://api.cerebras.ai/v1",
            "note": "Paste your own free-provider keys in Open WebUI; "
                    "Magic of AI never shares its keys.",
        },
        "honest_note": "Config export only — Open WebUI is a self-host "
                       "UI; Magic of AI's own Galaxy UI + Gody remain "
                       "the product surface.",
    }


_ANALYTICS_TABLES = {
    "users": m.User, "subscriptions": getattr(m, "Subscription", None),
    "approvals": m.ApprovalItem, "notifications": m.Notification,
    "agent_tasks": m.AgentTask,
}


def analytics_query(db: Session, question: str) -> dict:
    """MindsDB-pattern owner analytics: question -> query plan + counts
    over Magic of AI's own database (read-only, deterministic)."""
    q = (question or "").lower()
    matched = [name for name in _ANALYTICS_TABLES if name.rstrip("s") in q]
    if not matched:
        matched = ["users", "approvals", "agent_tasks"]
    results = {}
    for name in matched:
        model = _ANALYTICS_TABLES.get(name)
        if model is None:
            continue
        results[name] = db.query(func.count(model.id)).scalar()
    return {"pattern": "mindsdb-style question->query-plan (own DB, read-only)",
            "question": question,
            "query_plan": [f"SELECT COUNT(*) FROM {n}" for n in results],
            "results": results, "money_moved": False}
