"""n8n intelligence tests (Dec 20, 2026): presence-only status,
templates, SSRF guard, HMAC both directions, approval bounds."""
import json
import os
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..",
                                "packages", "db"))
import pytest  # noqa: E402

from core import n8n_intelligence as n8n  # noqa: E402

SECRET = "test-webhook-secret-value"
API_KEY = "test-api-key-value"


@pytest.fixture
def env(monkeypatch):
    values = {}
    monkeypatch.setattr(n8n, "env_or_setting",
                        lambda name: values.get(name, ""))
    return values


def configured(env):
    env.update({"N8N_BASE_URL": "https://n8n.example.com",
                "N8N_API_KEY": API_KEY,
                "N8N_WEBHOOK_SECRET": SECRET})
    return env


def test_status_presence_only_never_values(env):
    s = n8n.status()
    assert s["configured"] is False and s["state"] == "not_configured"
    configured(env)
    s = n8n.status()
    assert s["configured"] is True and s["base_host"] == "n8n.example.com"
    blob = json.dumps(s)
    assert SECRET not in blob and API_KEY not in blob
    assert "trial" in s["honest"] and "self-host" in s["honest"]


def test_ssrf_guard(env):
    for bad in ("http://n8n.example.com", "https://127.0.0.1:5678",
                "https://10.0.0.5", "https://192.168.1.9",
                "https://[::1]:5678", "https://host.local",
                "https://host.internal", "https://user:pw@n8n.example.com",
                "ftp://n8n.example.com", "https://n8n.example.com?x=1", ""):
        with pytest.raises(ValueError):
            n8n.validate_base_url(bad)
    assert n8n.validate_base_url("https://n8n.example.com/")
    # Localhost only with the explicit opt-in.
    with pytest.raises(ValueError):
        n8n.validate_base_url("http://localhost:5678")
    assert n8n.validate_base_url("http://localhost:5678",
                                 allow_localhost=True)
    assert n8n.validate_base_url("http://127.0.0.1:5678",
                                 allow_localhost=True)


def test_templates_complete_and_secret_free():
    out = n8n.templates()
    ids = {t["id"] for t in out["templates"]}
    assert ids == {"gody-assistant", "promo-approval", "brain-cycles",
                   "notifications", "storage-archive"}
    for t in out["templates"]:
        wf = t["workflow"]
        assert wf["active"] is False
        names = {n["name"] for n in wf["nodes"]}
        assert names
        for src, conns in wf["connections"].items():
            assert src in names
            for targets in conns["main"]:
                for target in targets:
                    assert target["node"] in names
        blob = json.dumps(wf)
        assert SECRET not in blob and "api_key" not in blob.lower()
    promo = next(t for t in out["templates"] if t["id"] == "promo-approval")
    assert promo["requires_approval"] is True


def test_trigger_not_configured_refuses(env):
    with pytest.raises(ValueError, match="not configured"):
        n8n.trigger("gody-assistant", {"message": "hi"})


def test_trigger_approval_gate(env):
    configured(env)
    with pytest.raises(PermissionError):
        n8n.trigger("promo-approval", {}, approved=False)


def test_trigger_signs_and_scrubs(env, monkeypatch):
    configured(env)
    seen = {}

    class Resp:
        status_code = 200
        text = '{"ok": true}'

    def fake_post(url, content, headers, timeout, follow_redirects):
        seen.update(url=url, content=content, headers=headers)
        return Resp()

    monkeypatch.setattr(n8n.httpx, "post", fake_post)
    out = n8n.trigger("gody-assistant",
                      {"message": "hi", "api_key": "leak-me",
                       "nested": {"password": "leak-me-too"}})
    assert out["ok"] and out["path"] == "magic-gody"
    assert seen["url"] == "https://n8n.example.com/webhook/magic-gody"
    body = seen["content"]
    assert b"leak-me" not in body and API_KEY.encode() not in body
    assert API_KEY not in json.dumps(seen["headers"])
    assert n8n.verify_signature(
        body, seen["headers"]["X-Magic-Signature"],
        seen["headers"]["X-Magic-Timestamp"], secret=SECRET)


def test_trigger_bad_path_and_unknown_template(env):
    configured(env)
    with pytest.raises(ValueError):
        n8n.trigger("nope", {})
    with pytest.raises(ValueError):
        n8n.trigger("", {}, webhook_path="../admin")
    with pytest.raises(ValueError):
        n8n.trigger("", {}, webhook_path="https://evil.example.com/x")


def _signed(data, secret=SECRET, ts=None):
    body = json.dumps(data).encode()
    headers = n8n.sign_body(body, secret, ts)
    return body, headers["X-Magic-Signature"], headers["X-Magic-Timestamp"]


def test_inbound_safe_event_queued_not_executed(env):
    configured(env)
    body, sig, ts = _signed({"event": "promo.approval_requested",
                             "payload": {"draft_id": "1"}})
    out = n8n.handle_inbound(body, sig, ts)
    assert out["status"] == "accepted_queued" and out["executed"] is False
    assert out["mapped_action"] == "queue_owner_approval"


def test_inbound_consequential_refused_even_if_claimed_approved(env):
    configured(env)
    for event in ("promo.publish", "billing.charge", "storage.delete",
                  "credentials.rotate", "money.withdraw"):
        body, sig, ts = _signed({"event": event,
                                 "payload": {"approved": True}})
        out = n8n.handle_inbound(body, sig, ts)
        assert out["status"] == "refused_direct_execution", event
        assert out["requires_owner_approval"] is True
        assert out["executed"] is False
    # A safe event name cannot smuggle a consequential action.
    body, sig, ts = _signed({"event": "notification.requested",
                             "payload": {"action": "publish_post"}})
    assert n8n.handle_inbound(body, sig, ts)["executed"] is False
    assert n8n.handle_inbound(body, sig, ts)[
        "status"] == "refused_direct_execution"


def test_inbound_bad_signature_stale_and_unconfigured(env):
    body, sig, ts = _signed({"event": "health.ping"})
    with pytest.raises(PermissionError):  # no secret configured: never open
        n8n.handle_inbound(body, sig, ts)
    configured(env)
    with pytest.raises(PermissionError):
        n8n.handle_inbound(body, "sha256=" + "0" * 64, ts)
    stale = int(time.time()) - 3600
    body, sig, ts = _signed({"event": "health.ping"}, ts=stale)
    with pytest.raises(PermissionError):
        n8n.handle_inbound(body, sig, ts)
    body, sig, ts = _signed({"event": "unknown.thing"})
    assert n8n.handle_inbound(body, sig, ts)["status"] == "ignored"


def test_key_registry_entry():
    from core.key_registry import REGISTRY
    assert REGISTRY["n8n"][2] == ["N8N_BASE_URL", "N8N_API_KEY",
                                   "N8N_WEBHOOK_SECRET",
                                   "N8N_ALLOW_LOCALHOST"]


def test_router_wired_in_main():
    import main
    paths = set(main.app.openapi()["paths"])
    assert {"/n8n/owner/status", "/n8n/owner/templates",
            "/n8n/owner/trigger", "/n8n/webhook"} <= paths
