"""Live checks for the AI DEPTH work (vision, wizard brain, clone gating,
self-improvement loop). Run: .venv-api/bin/python tests/test_depth_live.py
Uses a throwaway sqlite DB; no provider keys set, so all "real" paths are
expected to be honest stubs."""
from __future__ import annotations

import base64
import os
import sys
import tempfile

os.environ["DATABASE_URL"] = "sqlite:///" + os.path.join(tempfile.mkdtemp(), "depth.db")
os.environ["SEED_DEMO"] = "false"
os.environ["ENV"] = "dev"

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402

OWNER_EMAIL = "smokey420ai@gmail.com"
client = TestClient(main.app)

# Tables must exist for pytest runs too: pytest calls test functions
# directly (no `with client:` lifespan trigger), so create them at
# import. Idempotent (create_all).
from core.deps import init_db  # noqa: E402

init_db()

# A 1x1 red PNG (real image bytes, valid base64).
PNG_1X1 = base64.b64encode(
    base64.b64decode(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
    )
).decode()


def login(email: str, name: str = "Test User") -> dict[str, str]:
    r = client.post("/auth/login", json={"email": email, "password": "test-password-123"})
    if r.status_code != 200:
        r = client.post("/auth/register", json={
            "email": email, "password": "test-password-123", "name": name})
    assert r.status_code in (200, 201), r.text  # login 200 / register 201
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def activate_plan(headers, plan="creator"):
    r = client.post("/subscriptions/checkout", json={"plan": plan}, headers=headers)
    assert r.status_code == 200, r.text
    sid = r.json()["session_id"]
    r = client.post("/subscriptions/webhook",
                    json={"type": "checkout.session.completed", "data": {"session_id": sid, "plan": plan}})
    assert r.status_code == 200, r.text


def test_vision_stub():
    h = login("vision@example.com")
    activate_plan(h, "creator")
    r = client.get("/vision/status", headers=h)
    assert r.status_code == 200, r.text
    assert r.json()["vision_connected"] is False, r.json()
    r = client.post("/vision/analyze", json={"image_b64": PNG_1X1, "mime_type": "image/png"}, headers=h)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["analyzed"] is False and body["stub"] is True, body
    assert "GEMINI_API_KEY" in body["detail"], body
    assert body["description"] is None and body["objects"] == [], body
    print("vision stub OK:", body["detail"][:80])


def test_vision_bad_input():
    h = login("vision2@example.com")
    activate_plan(h, "creator")
    r = client.post("/vision/analyze", json={"image_b64": "!!!not-base64!!!", "mime_type": "image/png"}, headers=h)
    assert r.status_code == 422, r.text
    r = client.post("/vision/analyze", json={"image_b64": PNG_1X1, "mime_type": "image/bmp"}, headers=h)
    assert r.status_code == 422, r.text


def test_assistant_rag_grounding():
    h = login("brain@example.com")
    activate_plan(h, "creator")
    # Ingest a distinctive fact into the user's own memory.
    r = client.post("/rag/ingest", json={
        "text": "The Skywhale is a giant floating whale airship captained by Mara Voss. "
                "It sails the cloud sea above the Shattered Isles and runs on starlight sails.",
        "source": "project", "title": "Skywhale airship"}, headers=h)
    assert r.status_code == 201, r.text
    r = client.post("/assistant/chat", json={"message": "Tell me about the Skywhale airship", "stream": False}, headers=h)
    assert r.status_code == 200, r.text
    body = r.json()
    brain = body["brain"]
    assert brain["stub"] is True, brain
    assert len(brain["plan_steps"]) >= 4, brain
    assert [s["id"] for s in brain["plan_steps"]] == ["memory", "plan", "answer", "explain"], brain["plan_steps"]
    assert len(brain["citations"]) >= 1, brain
    assert any("Skywhale" in (c.get("snippet") or "") or "Skywhale" in (c.get("title") or "") for c in brain["citations"]), brain
    assert "Skywhale" in body["message"]["content"], body
    assert len(brain["explanation"]) >= 2, brain
    print("assistant RAG grounding OK:", len(brain["citations"]), "citation(s),",
          len(brain["plan_steps"]), "steps")


def test_assistant_workforce_path():
    # Owner-only visibility (Dec 7, 2026): non-owners never receive
    # agent_run_id, so this path is exercised as the owner.
    h = login(OWNER_EMAIL)
    r = client.post("/assistant/chat", json={"message": "Write a short story about a lighthouse keeper who finds a star", "stream": False}, headers=h)
    assert r.status_code == 200, r.text
    brain = r.json()["brain"]
    assert brain["intent"] == "create" and brain["department"] == "story", brain
    assert brain["agent_run_id"], brain
    assert any(s["id"] == "workforce" for s in brain["plan_steps"]), brain
    assert any(s["id"] == "critic" for s in brain["plan_steps"]), brain
    print("assistant workforce OK: agent_run", brain["agent_run_id"][:8])


def test_assistant_sse_stream():
    h = login("brainsse@example.com")
    r = client.post("/assistant/chat", json={"message": "What are the plans?", "stream": True}, headers=h)
    assert r.status_code == 200, r.text
    text = r.text
    assert '"type": "step"' in text or '"type":"step"' in text, text[:500]
    assert "citations" in text and '"type": "delta"' in text, text[:500]
    assert '"type": "brain"' in text and "[DONE]" in text, text[-500:]
    assert "$5" in text and "$10" in text, text
    print("assistant SSE OK: steps + citations + deltas + brain + [DONE]")


def test_assistant_status():
    h = login("brainstatus@example.com")
    r = client.get("/assistant/status", headers=h)
    assert r.status_code == 200, r.text
    assert r.json()["avatar"] == "/logo-wizard.webp", r.json()
    assert r.json()["real_model_connected"] is False, r.json()


def test_clone_gating():
    # Starter (no voice_cloning) -> 403
    hs = login("clonestarter@example.com")
    activate_plan(hs, "starter")
    r = client.post("/voice/clone", json={"name": "Me", "audio_b64": base64.b64encode(b"x" * 20000).decode()}, headers=hs)
    assert r.status_code == 403, r.text
    # Creator, no voice consent -> 403 (consent gate runs before the provider gate)
    hc = login("clonecreator@example.com")
    activate_plan(hc, "creator")
    r = client.post("/voice/clone", json={"name": "Me", "audio_b64": base64.b64encode(b"x" * 20000).decode()}, headers=hc)
    assert r.status_code == 403, r.text
    assert "voice consent" in r.json()["detail"], r.json()
    # Grant voice consent -> reaches the provider gate; no ElevenLabs key -> 503 honest
    r = client.post("/v1/consent", json={"kind": "voice", "subject": "my own voice"}, headers=hc)
    assert r.status_code == 201, r.text
    r = client.post("/voice/clone", json={"name": "Me", "audio_b64": base64.b64encode(b"x" * 20000).decode()}, headers=hc)
    assert r.status_code == 503, r.text
    assert "paid ElevenLabs plan" in r.json()["detail"], r.json()
    # Too-short sample -> 422
    r = client.post("/voice/clone", json={"name": "Me", "audio_b64": base64.b64encode(b"x" * 100).decode()}, headers=hc)
    assert r.status_code == 422, r.text
    # GET /voice/clones with no key -> honest empty stub
    r = client.get("/voice/clones", headers=hc)
    assert r.status_code == 200 and r.json()["stub"] is True and r.json()["voices"] == [], r.json()
    print("clone gating OK: 403 starter / 503 no-key creator / 422 short sample")


def test_self_improvement_loop():
    # Owner-only (Dec 7, 2026): analyze/suggestions/apply require the
    # owner role, so the whole loop runs as the owner.
    h = login(OWNER_EMAIL)
    # Golden prompt whose expected_contains will fail (stub output echoes the prompt).
    r = client.post("/evals/prompts", json={"studio": "image", "name": "Harbor",
                                            "prompt": "Neon harbor at dusk",
                                            "expected_contains": "purple octopus"}, headers=h)
    assert r.status_code == 201, r.text
    prompt_id = r.json()["id"]
    r = client.post("/evals/runs", json={"studio": "image"}, headers=h)
    assert r.status_code == 200, r.text
    run = r.json()
    assert run["failed"] == 1, run
    r = client.post(f"/evals/runs/{run['id']}/analyze", headers=h)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["suggestions_created"] == 1, body
    sug = body["suggestions"][0]
    assert sug["action"] == "revise_prompt" and sug["status"] == "pending", sug
    assert sug["proposed_prompt"] and "purple octopus" in sug["proposed_prompt"], sug
    assert sug["ai_generated"] is False, sug  # no text provider configured
    # Analyze again -> dedupe, no new suggestion
    r = client.post(f"/evals/runs/{run['id']}/analyze", headers=h)
    assert r.json()["suggestions_created"] == 0, r.json()
    # Apply -> prompt changes, version 1, baseline recomputed
    r = client.post(f"/evals/suggestions/{sug['id']}/apply", headers=h)
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "applied" and r.json()["version"] == 1, r.json()
    assert r.json()["previous_prompt"] == "Neon harbor at dusk", r.json()
    r = client.get("/evals/prompts", headers=h)
    updated = [p for p in r.json() if p["id"] == prompt_id][0]
    assert "purple octopus" in updated["prompt"], updated
    assert updated["baseline_output"].startswith("[STUB]"), updated
    # History shows the applied version
    r = client.get(f"/evals/prompts/{prompt_id}/history", headers=h)
    assert r.status_code == 200 and len(r.json()) == 1 and r.json()[0]["version"] == 1, r.json()
    # Re-apply -> 422
    r = client.post(f"/evals/suggestions/{sug['id']}/apply", headers=h)
    assert r.status_code == 422, r.text
    print("self-improvement OK: contains-failure -> revise_prompt -> applied v1")


def test_self_improvement_baseline():
    # Owner-only (Dec 7, 2026): analyze/apply require the owner role.
    h = login(OWNER_EMAIL)
    r = client.post("/evals/prompts", json={"studio": "image", "name": "Reg",
                                            "prompt": "Neon harbor at dusk",
                                            "expected_contains": "Neon harbor"}, headers=h)
    prompt_id = r.json()["id"]
    from core.deps import SessionLocal
    import db_models as m
    from core.ids import as_uuid
    db = SessionLocal()
    try:
        row = db.get(m.GoldenPrompt, as_uuid(prompt_id))
        row.baseline_output = "[STUB] something-else :: changed"
        db.commit()
    finally:
        db.close()
    r = client.post("/evals/runs", json={"studio": "image"}, headers=h)
    run = r.json()
    assert run["regressions"] == 1, run
    r = client.post(f"/evals/runs/{run['id']}/analyze", headers=h)
    sug = r.json()["suggestions"][0]
    assert sug["action"] == "update_baseline", sug
    r = client.post(f"/evals/suggestions/{sug['id']}/apply", headers=h)
    assert r.status_code == 200 and r.json()["status"] == "applied", r.json()
    r = client.get("/evals/prompts", headers=h)
    updated = [p for p in r.json() if p["id"] == prompt_id][0]
    assert updated["baseline_output"] == "[STUB] fal.ai-stub:flux-schnell-stub :: Neon harbor at dusk", updated
    print("self-improvement OK: baseline regression -> update_baseline -> applied")


TESTS = [
    test_vision_stub,
    test_vision_bad_input,
    test_assistant_rag_grounding,
    test_assistant_workforce_path,
    test_assistant_sse_stream,
    test_assistant_status,
    test_clone_gating,
    test_self_improvement_loop,
    test_self_improvement_baseline,
]


def main() -> int:
    passed = failed = 0
    with client:
        for fn in TESTS:
            try:
                fn()
                passed += 1
                print(f"PASS {fn.__name__}")
            except Exception as exc:  # noqa: BLE001
                failed += 1
                print(f"FAIL {fn.__name__}: {exc!r}")
    print(f"\n{passed} passed, {failed} failed, {passed + failed} total")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
