"""P0 API fixes Dec 20, 2026 (DEC20-EVOLVE-API-FIXES-DELTA):
blueprint owner-only, paid/commercial provider guards, lane
free-model allowlists, builder manual status, BRAIN_KINDS 55/56,
brain needs_setup/unverified never succeeded, .env.example names.
"""
import os
import sys
import tempfile
import uuid

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "evolve-fixes-test.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

import db_models as m  # noqa: E402
from core import (assistant_brain, brain, builder_team, free_models,  # noqa: E402
                  gateway, providers, voice)
from core.deps import SessionLocal, init_db  # noqa: E402
from core.free_lanes import LANES  # noqa: E402
from core.security import require_owner  # noqa: E402

init_db()


def _user(db, role="owner"):
    user = m.User(email=f"evolve-{uuid.uuid4().hex[:8]}@example.com",
                  role=role, name="Evolve Test")
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


# 1) Blueprint brain detail is owner-only on every endpoint.
def test_blueprint_all_endpoints_require_owner():
    from routers.blueprint import router
    assert router.routes
    for route in router.routes:
        calls = [d.call for d in route.dependant.dependencies]
        assert require_owner in calls, (route.path, calls)


# 2) Paid / commercial guards + lane allowlists.
def test_paid_and_commercial_provider_guards(monkeypatch):
    assert providers.get_adapter("custom").paid_only is True
    assert providers.get_adapter("nvidia-nim").paid_only is True
    assert providers.get_adapter("elevenlabs").user_routable is False
    assert providers.get_adapter("cohere").user_routable is False
    for name in ("custom", "nvidia-nim", "elevenlabs", "cohere"):
        assert name not in gateway.FREE_TEXT_PROVIDERS, name
    assert "cohere" not in free_models.REASONING_MODELS
    assert "cohere" not in free_models.CODE_MODELS
    assert "cohere" not in assistant_brain.FAST_PROVIDERS
    assert "cerebras" not in assistant_brain.FAST_PROVIDERS

    configured = {name: providers.get_adapter(name) for name in
                  ("custom", "nvidia-nim", "cohere", "elevenlabs", "gemini")}
    monkeypatch.setattr(providers, "configured_adapters", lambda: configured)
    from core import key_health
    monkeypatch.setattr(key_health, "cooldown_until", lambda *a, **k: None)

    # Regular user: only the genuinely free route is a candidate.
    monkeypatch.setattr(gateway.plans, "get_user_tier", lambda db, user: "starter")
    cands = gateway._build_candidates(None, object(), "chat", "standard", [], "hi")
    assert {c["provider"] for c in cands if c["real"]} == {"gemini"}
    cands = gateway._build_candidates(None, object(), "voice", "standard", [], "hi")
    assert not [c for c in cands if c["real"]]

    # Owner: commercial-guard adapters may route (demo/trial), but
    # paid_only Custom/NVIDIA never join automatic routing.
    monkeypatch.setattr(gateway.plans, "get_user_tier", lambda db, user: "owner")
    cands = gateway._build_candidates(None, object(), "chat", "standard", [], "hi")
    assert {c["provider"] for c in cands if c["real"]} == {"gemini", "cohere"}
    cands = gateway._build_candidates(None, object(), "voice", "standard", [], "hi")
    assert {c["provider"] for c in cands if c["real"]} == {"elevenlabs"}


def test_lane_adapters_free_model_allowlist():
    for name, _d, _b, _env, _a, _lim, _q, models, _url, _c in LANES:
        adapter = providers.get_adapter(name)
        assert adapter.FREE_MODELS == frozenset(mid for mid, _n in models), name
        assert adapter.default_models["text"] in adapter.FREE_MODELS, name
        try:
            adapter.generate_text("hi", model="some-paid-model")
        except providers.ProviderError as exc:
            assert "free-only" in str(exc), name
        else:
            raise AssertionError(f"{name} routed a non-allowlisted model")


def test_voice_elevenlabs_not_user_routed(monkeypatch):
    monkeypatch.setenv("ELEVENLABS_API_KEY", "test-key-not-real")
    monkeypatch.setattr(voice, "_elevenlabs_tts",
                        lambda *a, **k: (_ for _ in ()).throw(
                            AssertionError("ElevenLabs called for a regular user")))
    monkeypatch.setattr(voice.gateway, "route_job",
                        lambda *a, **k: {"provider": "elevenlabs-stub",
                                         "model": "eleven-v3-stub"})
    from core import free_providers
    monkeypatch.setattr(free_providers, "deepgram_tts", lambda text: None)
    monkeypatch.setattr(free_providers, "cartesia_tts", lambda text: None)
    db = SessionLocal()
    try:
        user = _user(db, role="user")
        out = voice.synthesize(db, user, "hello", charge_credits=False)
        assert out["stub"] is True and out["audio_b64"] is None
        assert out["provider"] != "elevenlabs"
    finally:
        db.close()


# 3) Builder team preserves executed=False as manual, not completed.
def test_builder_team_manual_status_preserved(monkeypatch):
    monkeypatch.setattr(builder_team, "_execute_kind",
                        lambda db, user, agent, task: {
                            "executed": False,
                            "note": "step itself stays manual"})
    db = SessionLocal()
    try:
        user = _user(db)
        agent = m.Agent(name="Manual Test", role_key=f"manual-{uuid.uuid4().hex[:8]}",
                        status="running")
        db.add(agent)
        db.commit()
        db.refresh(agent)
        task = m.AgentTask(agent_id=agent.id, title="Publish manually",
                           task_type="publish", status="queued",
                           payload={"detail": "publish"})
        db.add(task)
        db.commit()
        db.refresh(task)
        out = builder_team.run_task(db, user, str(task.id), approved=True)
        assert out["status"] == "manual", out
        assert out["result"]["executed"] is False, out
        assert out["completed_at"] is None, out
    finally:
        db.close()


# 4) BRAIN_KINDS carries cores 55/56.
def test_brain_kinds_include_55_56():
    assert "universal_creation" in m.BRAIN_KINDS
    assert "gpu_cloud_catalog" in m.BRAIN_KINDS
    assert "needs_setup" in m.BRAIN_TASK_STATUSES
    assert "unverified" in m.BRAIN_TASK_STATUSES


# 5) Brain needs_setup/unverified is never succeeded.
def test_brain_task_needs_setup_unverified_not_succeeded(monkeypatch):
    db = SessionLocal()
    try:
        user = _user(db)
        for verification in ("needs_setup", "unverified", "pending"):
            monkeypatch.setattr(
                brain, "_run_core_stage",
                lambda db, user, task, job, core_id, prompt, v=verification: {
                    "core": core_id, "verification": v,
                    "result": {"done": [], "missing": [f"{v} gap"]}})
            task = m.BrainTask(user_id=user.id, prompt="do a thing",
                               kind="speed", scope="project", status="queued",
                               verification="pending", chain=["speed"])
            db.add(task)
            db.commit()
            db.refresh(task)
            out = brain.run_brain_task(db, user, task.id)
            assert out.status != "succeeded", (verification, out.status)
            assert out.status in ("needs_setup", "unverified"), out.status
            assert out.verification == out.status
        # Verified-green still succeeds.
        monkeypatch.setattr(
            brain, "_run_core_stage",
            lambda db, user, task, job, core_id, prompt: {
                "core": core_id, "verification": "verified-green",
                "result": {"done": ["ok"], "missing": []}})
        task = m.BrainTask(user_id=user.id, prompt="do a thing", kind="speed",
                           scope="project", status="queued",
                           verification="pending", chain=["speed"])
        db.add(task)
        db.commit()
        db.refresh(task)
        assert brain.run_brain_task(db, user, task.id).status == "succeeded"
    finally:
        db.close()


# 6) .env.example carries the names, with empty values only.
def test_env_example_names_only():
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                        "..", "..", "..", ".env.example")
    values = {}
    with open(path) as fh:
        for line in fh:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, value = line.split("=", 1)
                values[key] = value
    for name in ("CEREBRAS_API_KEY", "QWEN_API_KEY", "NOVITA_API_KEY",
                 "R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY",
                 "R2_BUCKET", "B2_KEY_ID", "B2_APPLICATION_KEY", "B2_BUCKET"):
        assert name in values, name
        assert values[name] == "", name
