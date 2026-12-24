"""Dec 20, 2026: 13 verified providers wired (mocked HTTP, no live
calls, no spending). Resend/Exa/SiliconFlow/Z.ai/Gonka/Agnes/
TinyFish/Diffbot/Linkup/You.com/Speechmatics/Requesty/Soniox."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "packages", "db"))

from core import free_models, free_providers as fp, gateway, providers  # noqa: E402
from core.key_registry import REGISTRY, credential_env_vars  # noqa: E402
from core.keyforge import CATALOG, _TESTERS  # noqa: E402
from core import key_health  # noqa: E402

ENV13 = {
    "RESEND_API_KEY", "EXA_API_KEY", "SILICONFLOW_API_KEY", "ZAI_API_KEY",
    "GONKA_BROKER_API_KEY", "AGNES_API_KEY", "TINYFISH_API_KEY",
    "DIFFBOT_TOKEN", "LINKUP_API_KEY", "YDC_API_KEY",
    "SPEECHMATICS_API_KEY", "REQUESTY_API_KEY", "SONIOX_API_KEY",
}


class FakeResp:
    def __init__(self, status=200, payload=None, text=""):
        self.status_code = status
        self._payload = payload or {}
        self.text = text

    def json(self):
        return self._payload


def _env(monkeypatch, values):
    monkeypatch.setattr(fp, "_key", lambda name: values.get(name, ""))


def test_all_13_registered_everywhere():
    covered = set(credential_env_vars())
    assert ENV13 <= covered, ENV13 - covered
    catalog = {c["provider"] for c in CATALOG}
    for prov in ("resend", "exa", "siliconflow", "zai", "gonka", "agnes",
                 "tinyfish", "diffbot", "linkup", "you", "speechmatics",
                 "requesty", "soniox"):
        assert prov in REGISTRY and prov in catalog, prov
        assert prov in _TESTERS, f"no live KeyForge tester: {prov}"
        assert prov in key_health.BRAIN_KEYS, f"no brain key-health: {prov}"
        assert prov not in key_health._PRESENCE_ONLY, prov
    # aliases registered too (zero-orphan rule)
    assert {"YOUCOM_API_KEY", "DIFFBOT_API_KEY",
            "SONIOX_METERED_ENABLED", "SPEECHMATICS_REGION"} <= covered


def test_search_adapters_parse_and_guard(monkeypatch):
    _env(monkeypatch, {"TINYFISH_API_KEY": "k", "LINKUP_API_KEY": "k",
                       "YOUCOM_API_KEY": "k", "DIFFBOT_API_KEY": "k"})
    calls = []

    def fake_get(url, **kw):
        calls.append(("GET", url, kw))
        if "tinyfish" in url:
            return FakeResp(payload={"results": [
                {"title": "T", "url": "https://a", "snippet": "s"}]})
        return FakeResp(payload={"objects": [
            {"title": "D", "pageUrl": "https://b", "text": "body",
             "type": "article"}]})

    def fake_post(url, **kw):
        calls.append(("POST", url, kw))
        if "linkup" in url:
            assert kw["json"]["depth"] == "fast"  # never deep/paid depth
            return FakeResp(payload={"results": [
                {"name": "L", "url": "https://c", "content": "x"}]})
        if "ydc-index" in url:
            return FakeResp(payload={"results": {"web": [
                {"title": "Y", "url": "https://d", "snippets": ["z"]}]}})
        return FakeResp(payload={"results": [
            {"title": "F", "url": "https://e", "markdown": "# hi"}]})

    monkeypatch.setattr(fp.httpx, "get", fake_get)
    monkeypatch.setattr(fp.httpx, "post", fake_post)
    assert fp.tinyfish_search("q")[0]["source"] == "tinyfish"
    assert fp.linkup_search("q")[0]["title"] == "L"
    assert fp.you_search("q")[0]["summary"] == "z"  # YOUCOM alias works
    assert fp.diffbot_extract("https://b")["content"] == "body"  # alias
    assert fp.tinyfish_fetch("https://e")["content"] == "# hi"
    assert fp.fetch_url_chain("https://e")["source"] == "tinyfish"
    # chain order: free first, finite You.com credit last
    _env(monkeypatch, {"TINYFISH_API_KEY": "k", "EXA_API_KEY": "k",
                       "LINKUP_API_KEY": "k", "YDC_API_KEY": "k"})
    assert [n for n, _ in fp.verified_search_chain()] == [
        "tinyfish", "exa", "linkup", "you"]


def test_soniox_metered_guard_never_calls(monkeypatch):
    _env(monkeypatch, {"SONIOX_API_KEY": "k"})  # key alone must not route

    def boom(*a, **kw):
        raise AssertionError("Soniox called without metered opt-in")

    monkeypatch.setattr(fp.httpx, "post", boom)
    out = fp.soniox_transcribe(b"audio")
    assert out["transcribed"] is False and out["metered_guard"] is True


def test_speechmatics_and_soniox_flows(monkeypatch):
    _env(monkeypatch, {"SPEECHMATICS_API_KEY": "k", "SONIOX_API_KEY": "k",
                       "SONIOX_METERED_ENABLED": "true"})
    monkeypatch.setattr(fp.time, "sleep", lambda *_: None)

    def fake_post(url, **kw):
        if url.endswith("/v2/jobs"):
            assert "data_file" in kw["files"]
            return FakeResp(201, {"id": "job1"})
        if url.endswith("/v1/files"):
            return FakeResp(201, {"id": "file1"})
        if url.endswith("/v1/transcriptions"):
            assert kw["json"] == {"model": "stt-async-v4", "file_id": "file1"}
            return FakeResp(201, {"id": "tr1"})
        raise AssertionError(url)

    def fake_get(url, **kw):
        if url.endswith("/v2/jobs/job1"):
            return FakeResp(payload={"job": {"status": "done"}})
        if url.endswith("/transcript") and "speechmatics" in url:
            return FakeResp(text="hello speechmatics")
        if url.endswith("/v1/transcriptions/tr1"):
            return FakeResp(payload={"status": "completed"})
        if url.endswith("/v1/transcriptions/tr1/transcript"):
            return FakeResp(payload={"text": "hello soniox"})
        raise AssertionError(url)

    monkeypatch.setattr(fp.httpx, "post", fake_post)
    monkeypatch.setattr(fp.httpx, "get", fake_get)
    monkeypatch.setattr(fp.httpx, "delete", lambda *a, **kw: FakeResp(204))
    assert fp.speechmatics_transcribe(b"a")["text"] == "hello speechmatics"
    assert fp.soniox_transcribe(b"a")["text"] == "hello soniox"


def test_llm_free_only_allowlist():
    catalog = {(m["provider"], m["model"]) for m in free_models.FREE_MODELS}
    # v35 supersedes: Agnes trial + unstated commercial terms ->
    # never auto-routed (adapter stays free-models-only, checked below).
    assert providers.get_adapter("agnes").paid_only is False
    assert "agnes" not in gateway.FREE_TEXT_PROVIDERS
    for name in ("siliconflow", "zai", "agnes", "gonka", "requesty"):
        adapter = providers.get_adapter(name)
        assert adapter.paid_only is False
        if name != "agnes":
            assert name in gateway.FREE_TEXT_PROVIDERS
        assert adapter.default_models["text"] in adapter.FREE_MODELS
        for model in adapter.FREE_MODELS:
            assert (name, model) in catalog, (name, model)
        try:
            adapter.generate_text("hi", model="some-paid-model")
        except providers.ProviderError as exc:
            assert "free-only" in str(exc)
        else:
            raise AssertionError(f"{name} routed a non-allowlisted model")


def test_resend_fallback_on_smtp_failure(monkeypatch):
    from routers import auth

    monkeypatch.setattr(auth.settings, "SMTP_HOST", "smtp.example.com")
    monkeypatch.setattr(auth.settings, "SMTP_FROM", "a@example.com")

    class BoomSMTP:
        def __init__(self, *a, **kw):
            raise OSError("smtp down")

    monkeypatch.setattr(auth.smtplib, "SMTP", BoomSMTP)
    sent = {}
    monkeypatch.setattr(fp, "resend_delivery_configured", lambda: True)
    monkeypatch.setattr(fp, "resend_send",
                        lambda to, subj, text: sent.update(to=to) or True)
    assert auth._email_delivery_configured() is True
    assert auth._send_reset_email("u@example.com", "tok") is True
    assert sent["to"] == "u@example.com"


def test_voice_status_soniox_guard(monkeypatch):
    from core import voice

    env = {"SONIOX_API_KEY": "k"}
    monkeypatch.setattr(voice, "_env", lambda name: env.get(name, ""))
    status = voice.voice_status()
    assert status["stt_soniox_configured"] is True
    assert status["stt_soniox_metered_enabled"] is False
    assert status["stt_provider"] != "soniox"  # key alone never routes
    env["SPEECHMATICS_API_KEY"] = "k"
    assert voice.voice_status()["stt_provider"] == "speechmatics"


def test_aihubmix_verified_and_slots_never_routed():
    from core.free_lanes import LANES, SLOTS
    from core import kimi_k2
    lane = next(l for l in LANES if l[0] == "aihubmix")
    assert [m for m, _ in lane[7]] == ["coding-glm-5.3-free"]
    assert "VERIFIED Dec 20, 2026" in lane[5]
    catalog = {(m["provider"], m["model"]) for m in free_models.FREE_MODELS}
    assert ("aihubmix", "coding-glm-5.3-free") in catalog
    assert not any(m == "coding-kimi-k3-free" for _, m in catalog)
    assert all(r["provider"] != "aihubmix" for r in kimi_k2.FREE_ROUTES)
    # Mistral/Novita: slots only, never lanes/adapters/models
    slot_names = {s[0] for s in SLOTS}
    assert {"mistral", "novita"} <= slot_names
    assert not ({"mistral", "novita"} & {l[0] for l in LANES})
    assert not ({"mistral", "novita"} & {m["provider"] for m in free_models.FREE_MODELS})
    # KeyForge/registry/health complete for all three
    covered = set(credential_env_vars())
    assert {"AIHUBMIX_API_KEY", "MISTRAL_API_KEY", "NOVITA_API_KEY"} <= covered
    cat = {c["provider"] for c in CATALOG}
    assert {"aihubmix", "mistral", "novita"} <= cat
    assert {"aihubmix", "mistral", "novita"} <= set(REGISTRY)
    assert "aihubmix" in _TESTERS and "aihubmix" in key_health.BRAIN_KEYS
    # GitHub Models retired: catalog history only, never a lane/model
    from core.free_ai_sweep import _ROWS, chat as sweep_chat
    gh = next(s for s in _ROWS if s[0] == "github_models")
    assert sweep_chat("github_models", "x", "hi")["state"] == "retired"
    assert sweep_chat("novita", "x", "hi")["state"] == "paid_no_free"
    assert sweep_chat("mistral", "x", "hi")["state"] == "paid_no_free"
    assert gh[3] == "retired" and "do not paste" in gh[7]
    assert "github_models" not in {l[0] for l in LANES}
