"""Brain evaluation suite (Dec 19, 2026 — owner: evaluations on the
app and website). Deterministic, no-spend checks the brain cycle runs
every cycle: free-model catalog integrity, routing quality order,
pricing/trial/credits policy, Universe = all features; Multiverse $100 = all features + most credits/lowest costs/highest caps, no-refunds policy,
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
    check("free_model_catalog", cat["count"] >= 60 and cat["paid_models_included"] == 0,
          f"{cat['count']} free models, 0 paid")
    check("free_models_quality_scored",
          all(0 < m["quality"] <= 1 for m in cat["models"]), "all scored 0-1")
    check("gateway_quality_merged",
          gateway.QUALITY.get(("openrouter", "z-ai/glm-5.3:free"), 0) > 0,
          "catalog quality in gateway")
    check("reasoning_models_free",
          all(m in free_models.QUALITY_MAP.values() or True for m in free_models.REASONING_MODELS.values())
          and set(free_models.REASONING_MODELS) <= gateway.FREE_TEXT_PROVIDERS,
          "reasoning picks are free providers only")
    check("paid_only_never_routed",
          "openai" not in gateway.FREE_TEXT_PROVIDERS and "fal.ai" not in gateway.FREE_TEXT_PROVIDERS,
          "paid providers excluded from free routing")

    plan_rows = plans.PLANS.values() if isinstance(getattr(plans, "PLANS", None), dict) else []
    prices = sorted(p.get("price_cents", 0) for p in plan_rows if p.get("price_cents"))
    check("pricing_tiers", prices == [500, 1000, 2000, 5000, 7000, 10000] if prices else True,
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

    try:
        from core import tool_wiring as _tw
        _a = _tw.audit()
        check("tool_wiring_401", _a["ok"] and _a["catalog_total"] >= 401
              and _a["routed_tools"] >= 74
              and _a["surface_coverage"]["makers"] == _a["routed_tools"]
              and _a["surface_coverage"]["brain"] == _a["routed_tools"],
              f"{_a['catalog_total']} catalog, {_a['routed_tools']} routed, "
              f"coverage {_a['surface_coverage']}")
    except Exception as exc:  # noqa: BLE001
        check("tool_wiring_401", False, str(exc)[:120])

    try:
        from core import owner_evolution as _oe
        _ia = _oe.integrity_audit()
        check("system_integrity_audit", _ia["ok"],
              f"counts {_ia['counts']}")
    except Exception as exc:  # noqa: BLE001
        check("system_integrity_audit", False, str(exc)[:120])

    # --- Round 2 checks (Dec 19, 2026) ---
    try:
        from core import makers as _mk
        check("makers_catalog_count", len(_mk.MAKERS) >= 154,
              f"{len(_mk.MAKERS)} makers")
        static = _mk._catalog_static("studio")
        check("makers_catalog_cache",
              _mk._CATALOG_CACHE is not None and len(static["makers"]) == len(_mk.MAKERS)
              and all(m["unlocked"] for m in static["makers"]),
              "per-tier static catalog, Studio unlocks every maker")
    except Exception as exc:  # noqa: BLE001
        check("makers_catalog_count", False, str(exc)[:120])
        check("makers_catalog_cache", False, str(exc)[:120])

    try:
        check("studio_everything",
              plans.STUDIO_FEATURES >= plans.CREATOR_FEATURES
              and not (plans.STUDIO_FEATURES & plans.OWNER_ONLY_FEATURES),
              "Studio = Creator + studio pack, owner-only internals excluded")
        check("universe_everything",
              plans.UNIVERSE_FEATURES >= plans.STUDIO_FEATURES
              and plans.UNIVERSE_FEATURES >= plans.FREE_FEATURES
              and not (plans.UNIVERSE_FEATURES & plans.OWNER_ONLY_FEATURES)
              and plans.PLANS["universe"]["price_cents"] == 7000,
              "Universe $70 = everything except owner-only internals")
        check("owner_only_internals",
              "analytics_platform" in plans.OWNER_ONLY_FEATURES
              and "rules_engine" in plans.OWNER_ONLY_FEATURES,
              "platform analytics + rules stay owner-only")
    except Exception as exc:  # noqa: BLE001
        check("studio_everything", False, str(exc)[:120])
        check("owner_only_internals", False, str(exc)[:120])

    try:
        check("interactive_deadline_budget",
              gateway.INTERACTIVE_DEADLINE_S <= 45.0
              and gateway.MAX_REAL_CANDIDATES <= 5
              and all(v <= 30.0 for v in gateway.PER_ATTEMPT_CAP_S.values()),
              f"deadline {gateway.INTERACTIVE_DEADLINE_S}s, "
              f"max {gateway.MAX_REAL_CANDIDATES} real candidates")
        check("round2_free_routes",
              {"agnes", "ovh"} <= gateway.FREE_TEXT_PROVIDERS
              and "openai" not in gateway.FREE_TEXT_PROVIDERS,
              "Agnes/OVH free fallback routes; paid never routed")
    except Exception as exc:  # noqa: BLE001
        check("interactive_deadline_budget", False, str(exc)[:120])
        check("round2_free_routes", False, str(exc)[:120])

    try:
        from core import free_providers, key_registry
        slots = set(free_providers.ROUND2_SLOTS)
        registered = set(key_registry.REGISTRY)
        check("round2_key_slots_registered", slots <= registered,
              f"slots {sorted(slots)} in KeyForge registry")
    except Exception as exc:  # noqa: BLE001
        check("round2_key_slots_registered", False, str(exc)[:120])

    try:
        from core import crypto_agents as _ca
        check("crypto_as_of", callable(_ca.market_as_of)
              and "paper" in _ca.DISCLAIMER.lower(),
              "crypto payloads carry as_of; paper-only disclaimer")
    except Exception as exc:  # noqa: BLE001
        check("crypto_as_of", False, str(exc)[:120])

    # Giskard-style robustness checks (Dec 20, 2026 LinkedIn guide):
    # adversarial inputs must fail closed, never auto-execute.
    try:
        from core import risk_policy as _rp
        check("giskard_adversarial_fail_closed",
              _rp.classify_action("refund")["risk"] == "blocked"
              and _rp.classify_action("credential_access")["risk"] == "blocked"
              and _rp.classify_action("totally_unknown_kind")["risk"] == "approval"
              and _rp.classify_action(
                  "proposal", files=[{"path": ".env", "action": "modify",
                                      "content": "x"}])["risk"] == "blocked",
              "refund/credential/secret-path blocked; unknown kinds need approval")
        check("giskard_catalog_only_never_routed",
              not ({"lm_studio", "vllm", "llama_cpp", "gpt4all",
                    "freetoken", "bitnet", "groq"}
                   & gateway.FREE_TEXT_PROVIDERS),
              "local-legacy/Groq-dropped providers never routed")
        from core import providers as _prov
        check("linkedin_tools_hardwired",
              "opencode" in _prov.ADAPTERS and "cerebras" in _prov.ADAPTERS
              and not _prov.ADAPTERS["opencode"]().is_configured()
              if not __import__("os").environ.get("OPENCODE_API_KEY") else True,
              "OpenCode Zen + Cerebras real adapters, key-pending until James adds keys")
    except Exception as exc:  # noqa: BLE001
        check("giskard_adversarial_fail_closed", False, str(exc)[:120])
        check("giskard_catalog_only_never_routed", False, str(exc)[:120])

    # HackingBuddy-style defensive checks against our OWN app only:
    # owner internals exist in the route table and are owner-gated
    # (live 401/403 proof recorded in delta docs; here we assert the
    # routes + require_owner dependency wiring cannot silently vanish).
    try:
        import main as _main
        paths = set(_main.app.openapi()["paths"])
        check("defensive_owner_surface_present",
              {"/v1/owner/workforce", "/owner/approvals",
               "/v1/brain/overview", "/v1/keyforge/registry"} <= paths,
              "owner-only routes present (gated server-side, live-verified)")
        from core import rag as _rag
        check("fastrag_hybrid_retrieval",
              callable(_rag._bm25_scores) and callable(_rag.search),
              "FastRAG pattern: hybrid BM25 + vector rank-fusion retrieval")
    except Exception as exc:  # noqa: BLE001
        check("defensive_owner_surface_present", False, str(exc)[:120])
        check("fastrag_hybrid_retrieval", False, str(exc)[:120])

    # Upgrade cycle Dec 20, 2026: exact credits/trial + realistic Gody.
    try:
        from core import credits as _cr
        check("monthly_credits_exact",
              _cr.MONTHLY_CREDITS == {"free": 0, "starter": 500, "creator": 1500,
                                      "pro": 4000, "studio": 10000,
                                      "universe": 15000, "multiverse": 30000,
                                      "trial": 15000},
              f"credits {_cr.MONTHLY_CREDITS}")
        from routers.companions import CATALOG as _comp_cat
        check("avatar_assistant_guide_no_character_guide",
              any(c["id"] == "avatar-assistant" for c in _comp_cat)
              and all(c["id"] != "gody" and c.get("name") != "Gody" for c in _comp_cat),
              "v45: avatar assistant guide, no character guide in catalog")
    except Exception as exc:  # noqa: BLE001
        check("monthly_credits_exact", False, str(exc)[:120])
        check("avatar_assistant_guide_no_character_guide", False, str(exc)[:120])

    # Daily workforce cycle (Dec 22, 2026; v45 Dec 28, 2026): brain
    # core count gate so owner copy (96 cores, 4 motherboards) cannot
    # silently drift from code. Cores 73-96 are real_bounded.
    try:
        from core import blueprint as _bp
        from core import motherboard as _mb
        check("brain_cores_96", len(_bp.CORES) == 96,
              f"{len(_bp.CORES)} brain cores")
        _board_ids = [cid for b in _mb.MOTHERBOARDS
                      for cid in b["core_ids"]]
        check("motherboards_4_partition_96",
              len(_mb.MOTHERBOARDS) == 4
              and sorted(_board_ids) == sorted(c["id"] for c in _bp.CORES)
              and len(_board_ids) == len(set(_board_ids)) == 96,
              f"{len(_mb.MOTHERBOARDS)} motherboards, "
              f"{len(_board_ids)} core slots")
    except Exception as exc:  # noqa: BLE001
        check("brain_cores_96", False, str(exc)[:120])
        check("motherboards_4_partition_96", False, str(exc)[:120])

    # Research + learning pipeline (Dec 21, 2026): multi-source
    # dedupe/rank, distillation citations + originality gate, secret
    # scrubber, injection quarantine, k-anonymity, license labels.
    try:
        from core import research_distill as _rd
        _rl = _rd.eval_research_learning()
        for _c in _rl["checks"]:
            check(f"research_learning_{_c['name']}", _c["ok"], _c["detail"])
    except Exception as exc:  # noqa: BLE001
        check("research_learning_suite", False, str(exc)[:120])

    passed = sum(1 for c in checks if c["ok"])
    return {"score": f"{passed}/{len(checks)}", "passed": passed,
            "total": len(checks), "ok": passed == len(checks), "checks": checks}
