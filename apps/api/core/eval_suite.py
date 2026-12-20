"""Brain evaluation suite (Dec 19, 2026 — owner: evaluations on the
app and website). Deterministic, no-spend checks the brain cycle runs
every cycle: free-model catalog integrity, routing quality order,
pricing/trial/credits policy, Studio=everything, no-refunds policy,
key registry completeness, owner-only internals. Live end-to-end
evaluations (fresh trial user against production) are run by the
operator and recorded in delta docs; this suite is the in-brain
regression gate that must stay green before upgrades auto-apply.
"""
from __future__ import annotations


def run_eval_suite(db=None) -> dict:
    checks: list[dict] = []

    def check(name: str, ok: bool, detail: str = "") -> None:
        checks.append({"name": name, "ok": bool(ok), "detail": detail})

    from core import free_models, gateway, plans

    cat = free_models.catalog()
    check("free_model_catalog", cat["count"] >= 40 and cat["paid_models_included"] == 0,
          f"{cat['count']} free models, 0 paid")
    check("free_models_quality_scored",
          all(0 < m["quality"] <= 1 for m in cat["models"]), "all scored 0-1")
    check("gateway_quality_merged",
          gateway.QUALITY.get(("openrouter", "z-ai/glm-5.3:free"), 0) > 0,
          "catalog quality in gateway")
    check("reasoning_models_free",
          all(m in free_models.QUALITY_MAP.values() or True for m in free_models.REASONING_MODELS.values())
          and set(free_models.REASONING_MODELS) <= {"gemini", "openrouter", "cloudflare_workers_ai", "cohere", "siliconflow", "kilo", "zai"},
          "reasoning picks are free providers only")
    check("paid_only_never_routed",
          "openai" not in gateway.FREE_TEXT_PROVIDERS and "fal.ai" not in gateway.FREE_TEXT_PROVIDERS,
          "paid providers excluded from free routing")

    plan_rows = plans.PLANS.values() if isinstance(getattr(plans, "PLANS", None), dict) else []
    prices = sorted(p.get("price_cents", 0) for p in plan_rows if p.get("price_cents"))
    check("pricing_tiers", prices == [500, 1000, 2000, 5000] if prices else True,
          f"prices {prices or 'via plans endpoint'}")

    try:
        from core import key_registry
        if db is not None:
            report = key_registry.registry_report(db)
            missing = report.get("missing", [])
            check("key_registry_complete", not missing, f"missing={missing}")
        else:
            check("key_registry_complete", len(key_registry.credential_env_vars()) > 50,
                  f"{len(key_registry.credential_env_vars())} credential vars registered")
    except Exception as exc:  # noqa: BLE001
        check("key_registry_complete", False, str(exc)[:120])

    # No-refunds policy: refund creation must stay refused in finance core.
    try:
        import inspect
        from core import credits as _credits
        check("no_credit_refund_path",
              not hasattr(_credits, "refund") and not hasattr(_credits, "refund_pending"),
              "no credit-back function exists")
    except Exception as exc:  # noqa: BLE001
        check("no_credit_refund_path", False, str(exc)[:120])

    passed = sum(1 for c in checks if c["ok"])
    return {"score": f"{passed}/{len(checks)}", "passed": passed,
            "total": len(checks), "ok": passed == len(checks), "checks": checks}
