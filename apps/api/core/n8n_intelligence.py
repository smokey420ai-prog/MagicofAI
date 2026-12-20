"""n8n AI intelligence / workflow automation layer — Dec 20, 2026.

Owner-only brain surface. n8n is an external workflow engine Magic of
AI talks to over signed webhooks; it is NOT hosted inside this app
(Vercel serverless cannot run a persistent n8n instance) and nothing
here spends money or creates an account.

Honest free path:
- Self-hosted n8n (Community Edition, fair-code / Sustainable Use
  License) has no n8n license fee, but the owner must run it on a
  host he controls (a free/owned cloud host — cloud-only rule, no
  device needs to stay connected to Magic of AI). Internal business
  use only under that license; offering n8n itself as a hosted
  service to others is not covered.
- n8n Cloud is a time-limited trial, then paid. No paid plan is
  started by this code; pricing/payouts unchanged, no refunds.
- Until the owner sets the env slots below, status is honestly
  ``not_configured`` and triggers refuse instead of pretending.

Env slots (Vercel env / KeyForge presence only, never values, never
chat): N8N_BASE_URL (e.g. https://n8n.example.com), N8N_API_KEY
(n8n REST API key; reserved for REST calls, never sent to webhook
endpoints), N8N_WEBHOOK_SECRET (shared HMAC secret for both
directions), N8N_ALLOW_LOCALHOST (explicit opt-in for a local
self-host during development; off by default).

Security bounds (never pre-approved, webhook cannot self-approve):
spending, publishing, deleting, credentials, and money movement are
refused as direct webhook actions and mapped to "requires owner
approval" in the owner UI. SSRF guard: https public hosts only,
plus http/https localhost only when explicitly allowed.
"""
from __future__ import annotations

import hashlib
import hmac
import ipaddress
import json
import re
import time
from urllib.parse import urlparse

import httpx

from core.config import env_or_setting

ENV_SLOTS = ["N8N_BASE_URL", "N8N_API_KEY", "N8N_WEBHOOK_SECRET",
             "N8N_ALLOW_LOCALHOST"]

# Actions a webhook may never perform directly, whatever it claims.
CONSEQUENTIAL = re.compile(
    r"(spend|pay|purchase|buy|charge|refund|publish|post|send|delete|"
    r"remove|destroy|credential|api[_-]?key|password|secret|token|"
    r"withdraw|transfer|payout|money|deploy|merge|push)", re.I)
# ...but a few safe event names contain those words as nouns; the
# allowlist below is checked first, so e.g. "promo.approval_requested"
# queues for the owner instead of being treated as a publish order.
_SECRET_KEY = re.compile(
    r"(api[_-]?key|secret|password|passwd|token|authorization|cookie|"
    r"credential|private[_-]?key)", re.I)
_WEBHOOK_PATH = re.compile(r"^[A-Za-z0-9][A-Za-z0-9/_-]{0,127}$")
_MAX_PAYLOAD_BYTES = 65536
_TIMESTAMP_TOLERANCE_S = 300


def _allow_localhost() -> bool:
    return env_or_setting("N8N_ALLOW_LOCALHOST").strip().lower() in (
        "1", "true", "yes", "on")


def validate_base_url(url: str, allow_localhost: bool | None = None) -> str:
    """SSRF guard for the configured n8n base URL.

    https + public host by default. http/https to localhost /
    127.0.0.1 / ::1 only with the explicit allow flag (local
    self-host development; useless and blocked in production unless
    the owner deliberately enables it). Private/link-local/reserved
    IP literals and .local/.internal hosts are always blocked.
    Note: hostnames are not DNS-resolved here (same limit as the MCP
    layer), so a public name resolving to a private address is not
    caught — only configure an n8n host the owner controls.
    """
    if allow_localhost is None:
        allow_localhost = _allow_localhost()
    p = urlparse((url or "").strip())
    if not p.hostname or p.scheme not in ("http", "https"):
        raise ValueError("n8n base URL must be an http(s) URL")
    if p.username or p.password:
        raise ValueError("credentials in URL blocked")
    if p.query or p.fragment:
        raise ValueError("n8n base URL must not carry a query/fragment")
    host = p.hostname.lower()
    is_local = host in ("localhost", "127.0.0.1", "::1")
    if is_local:
        if not allow_localhost:
            raise ValueError(
                "localhost n8n blocked; set N8N_ALLOW_LOCALHOST=true "
                "only for a local self-host you control")
        return (url or "").strip().rstrip("/")
    if p.scheme != "https":
        raise ValueError("n8n base URL must be https (http only for "
                         "explicitly allowed localhost)")
    if host.endswith((".local", ".internal")):
        raise ValueError("private host blocked")
    try:
        ip = ipaddress.ip_address(host)
    except ValueError:
        ip = None
    if ip is not None and (ip.is_private or ip.is_loopback
                           or ip.is_link_local or ip.is_reserved
                           or ip.is_multicast or ip.is_unspecified):
        raise ValueError("private IP blocked (SSRF)")
    return (url or "").strip().rstrip("/")


def _configured_base() -> str:
    raw = env_or_setting("N8N_BASE_URL")
    return validate_base_url(raw) if raw else ""


def status() -> dict:
    """Catalog/status from env presence only — values never returned."""
    present = {name: bool(env_or_setting(name)) for name in ENV_SLOTS}
    base = env_or_setting("N8N_BASE_URL")
    base_valid, base_error = False, ""
    host = ""
    if base:
        try:
            host = urlparse(validate_base_url(base)).hostname or ""
            base_valid = True
        except ValueError as e:
            base_error = str(e)
    configured = bool(base_valid and present["N8N_WEBHOOK_SECRET"])
    return {
        "provider": "n8n",
        "configured": configured,
        "state": "configured" if configured else "not_configured",
        "env_slots": ENV_SLOTS,
        "env_present": present,
        # Hostname only (not a secret); the full URL/key/secret never leave.
        "base_host": host,
        "base_url_valid": base_valid,
        "base_url_error": base_error,
        "allow_localhost": _allow_localhost(),
        "api_key_present": present["N8N_API_KEY"],
        "webhook_secret_present": present["N8N_WEBHOOK_SECRET"],
        "templates": [t["id"] for t in TEMPLATES],
        "honest": (
            "n8n is not hosted inside Magic of AI and no account/plan "
            "was created. Free path: owner self-hosts n8n Community "
            "Edition (no n8n license fee, fair-code internal use) on "
            "a cloud host he controls and sets N8N_BASE_URL + "
            "N8N_WEBHOOK_SECRET (optional N8N_API_KEY) in Vercel env. "
            "n8n Cloud is trial-then-paid; nothing is bought here. "
            "Owner-only; pricing/payouts unchanged; no refunds."),
        "policy": (
            "Signed webhooks only. Spending, publishing, deleting, "
            "credentials and money movement are never executed from a "
            "webhook — they queue for explicit owner approval."),
    }


# ------------------------------------------------------------ templates
def _node(node_id, name, ntype, version, pos, params):
    return {"parameters": params, "id": node_id, "name": name,
            "type": ntype, "typeVersion": version, "position": pos}


def _webhook_node(node_id, name, path):
    return _node(node_id, name, "n8n-nodes-base.webhook", 2, [0, 0], {
        "httpMethod": "POST", "path": path, "responseMode": "responseNode",
        "options": {}})


def _respond_node(node_id="respond", name="Respond to Magic of AI"):
    return _node(node_id, name, "n8n-nodes-base.respondToWebhook", 1.1,
                 [640, 0], {"respondWith": "json",
                            "responseBody": "={{ JSON.stringify($json) }}",
                            "options": {}})


def _set_node(node_id, name, assignments, x=320):
    return _node(node_id, name, "n8n-nodes-base.set", 3.4, [x, 0], {
        "assignments": {"assignments": [
            {"id": f"a{i}", "name": k, "value": v, "type": "string"}
            for i, (k, v) in enumerate(assignments)]},
        "options": {}})


def _workflow(name, nodes, connections):
    """Importable n8n workflow JSON (inactive; owner reviews first)."""
    return {"name": name, "nodes": nodes, "connections": connections,
            "settings": {"executionOrder": "v1"}, "active": False,
            "meta": {"template": True, "source": "Magic of AI",
                     "note": "Review nodes/credentials in n8n before "
                             "activating. No secrets are embedded."}}


def _chain(*names):
    return {a: {"main": [[{"node": b, "type": "main", "index": 0}]]}
            for a, b in zip(names, names[1:])}


TEMPLATES: list[dict] = [
    {
        "id": "gody-assistant",
        "name": "Gody Assistant Bridge",
        "category": "assistant",
        "description": "Magic of AI sends a signed event to n8n; the "
                       "workflow shapes it for Gody tools/channels the "
                       "owner wired in n8n and responds. No credentials "
                       "embedded — add them in n8n itself.",
        "webhook_path": "magic-gody",
        "trigger": "webhook",
        "requires_approval": False,
        "event": "gody.message",
        "workflow": _workflow(
            "Magic of AI — Gody Assistant Bridge",
            [_webhook_node("wh", "Magic Webhook", "magic-gody"),
             _set_node("shape", "Shape Gody Event", [
                 ("event", "={{ $json.body.event || 'gody.message' }}"),
                 ("message", "={{ $json.body.payload.message || '' }}"),
                 ("source", "magic-of-ai")]),
             _respond_node()],
            _chain("Magic Webhook", "Shape Gody Event",
                   "Respond to Magic of AI")),
    },
    {
        "id": "promo-approval",
        "name": "Promo Approval Queue",
        "category": "promo",
        "description": "Promo drafts flow to n8n for owner review "
                       "routing only. This template never publishes: "
                       "publishing stays behind Magic of AI approval "
                       "buttons and linked accounts.",
        "webhook_path": "magic-promo-approval",
        "trigger": "webhook",
        "requires_approval": True,
        "event": "promo.approval_requested",
        "workflow": _workflow(
            "Magic of AI — Promo Approval Queue",
            [_webhook_node("wh", "Magic Webhook", "magic-promo-approval"),
             _set_node("queue", "Queue For Owner Approval", [
                 ("event", "promo.approval_requested"),
                 ("status", "awaiting_owner_approval"),
                 ("publish", "never_from_webhook")]),
             _respond_node()],
            _chain("Magic Webhook", "Queue For Owner Approval",
                   "Respond to Magic of AI")),
    },
    {
        "id": "brain-cycles",
        "name": "Brain Cycle Scheduler",
        "category": "brain",
        "description": "Daily schedule in n8n that can notify Magic of "
                       "AI a brain cycle is due. It does not run brain "
                       "code itself; cycles keep their existing owner/"
                       "cron approval bounds. Add any HTTP node + "
                       "credentials in n8n yourself.",
        "webhook_path": "magic-brain-cycle",
        "trigger": "schedule_or_webhook",
        "requires_approval": False,
        "event": "brain.cycle_requested",
        "workflow": _workflow(
            "Magic of AI — Brain Cycle Scheduler",
            [_node("sched", "Daily Schedule",
                   "n8n-nodes-base.scheduleTrigger", 1.2, [0, 0], {
                       "rule": {"interval": [
                           {"field": "days", "daysInterval": 1,
                            "triggerAtHour": 9}]}}),
             _webhook_node("wh", "Magic Webhook", "magic-brain-cycle"),
             _set_node("due", "Mark Cycle Due", [
                 ("event", "brain.cycle_requested"),
                 ("status", "queued_for_owner_or_cron")]),
             _set_node("due-wh", "Mark Cycle Due (Webhook)", [
                 ("event", "brain.cycle_requested"),
                 ("status", "queued_for_owner_or_cron")]),
             _respond_node()],
            {**_chain("Daily Schedule", "Mark Cycle Due"),
             **_chain("Magic Webhook", "Mark Cycle Due (Webhook)",
                      "Respond to Magic of AI")}),
    },
    {
        "id": "notifications",
        "name": "Owner Notifications",
        "category": "notifications",
        "description": "Formats owner notifications (money/security/"
                       "deadline alerts) for channels the owner wired "
                       "in n8n. Template only formats + responds; it "
                       "sends nothing until the owner adds a channel.",
        "webhook_path": "magic-notifications",
        "trigger": "webhook",
        "requires_approval": False,
        "event": "notification.requested",
        "workflow": _workflow(
            "Magic of AI — Owner Notifications",
            [_webhook_node("wh", "Magic Webhook", "magic-notifications"),
             _set_node("fmt", "Format Notification", [
                 ("event", "notification.requested"),
                 ("title", "={{ $json.body.payload.title || '' }}"),
                 ("body", "={{ $json.body.payload.body || '' }}")]),
             _respond_node()],
            _chain("Magic Webhook", "Format Notification",
                   "Respond to Magic of AI")),
    },
    {
        "id": "storage-archive",
        "name": "Storage Archive Plan",
        "category": "storage",
        "description": "Requests an archive plan (what to compress/"
                       "move) from the storage manager flow. Plan "
                       "only — this template deletes and moves "
                       "nothing.",
        "webhook_path": "magic-storage-archive",
        "trigger": "webhook",
        "requires_approval": False,
        "event": "storage.archive_plan",
        "workflow": _workflow(
            "Magic of AI — Storage Archive Plan",
            [_webhook_node("wh", "Magic Webhook", "magic-storage-archive"),
             _set_node("plan", "Archive Plan Only", [
                 ("event", "storage.archive_plan"),
                 ("status", "plan_only_no_delete_no_move")]),
             _respond_node()],
            _chain("Magic Webhook", "Archive Plan Only",
                   "Respond to Magic of AI")),
    },
]


def templates() -> dict:
    return {"templates": TEMPLATES, "count": len(TEMPLATES),
            "note": "Import the workflow JSON into the owner's n8n, "
                    "review every node, add credentials in n8n, then "
                    "activate. Templates ship inactive and secret-free."}


def _template(template_id: str) -> dict | None:
    return next((t for t in TEMPLATES if t["id"] == template_id), None)


# --------------------------------------------------------------- signing
def sign_body(body: bytes, secret: str, timestamp: int | None = None) -> dict:
    ts = int(timestamp if timestamp is not None else time.time())
    mac = hmac.new(secret.encode(), f"{ts}.".encode() + body,
                   hashlib.sha256).hexdigest()
    return {"X-Magic-Timestamp": str(ts),
            "X-Magic-Signature": f"sha256={mac}"}


def verify_signature(body: bytes, signature: str, timestamp: str,
                     secret: str | None = None,
                     now: int | None = None) -> bool:
    """Constant-time HMAC check; stale/missing timestamps fail."""
    secret = env_or_setting("N8N_WEBHOOK_SECRET") if secret is None else secret
    if not secret or not signature or not timestamp:
        return False
    try:
        ts = int(timestamp)
    except (TypeError, ValueError):
        return False
    if abs(int(now if now is not None else time.time()) - ts) > \
            _TIMESTAMP_TOLERANCE_S:
        return False
    expected = sign_body(body, secret, ts)["X-Magic-Signature"]
    given = signature if signature.startswith("sha256=") else \
        f"sha256={signature}"
    return hmac.compare_digest(given, expected)


def _scrub(value):
    """Drop credential-looking keys before anything leaves for n8n."""
    if isinstance(value, dict):
        return {k: _scrub(v) for k, v in value.items()
                if not _SECRET_KEY.search(str(k))}
    if isinstance(value, list):
        return [_scrub(v) for v in value]
    return value


# -------------------------------------------------------------- outbound
def trigger(template_id: str = "", payload: dict | None = None,
            approved: bool = False, webhook_path: str = "",
            event: str = "") -> dict:
    """POST a signed event to a configured n8n webhook path.

    Only template webhook paths (or a validated owner-supplied path
    under the same configured host) are reachable — never an
    arbitrary URL. Approval-gated templates need ``approved=True``
    from the owner UI for this call.
    """
    tpl = _template(template_id) if template_id else None
    if template_id and tpl is None:
        raise ValueError(f"unknown n8n template {template_id}")
    path = (webhook_path or (tpl or {}).get("webhook_path", "")).strip("/")
    if not path or not _WEBHOOK_PATH.match(path) or ".." in path:
        raise ValueError("pick a template or a valid webhook path")
    if tpl and tpl["requires_approval"] and not approved:
        raise PermissionError(
            "this n8n workflow is approval-gated; owner approval "
            "required for this trigger")
    base = _configured_base()
    secret = env_or_setting("N8N_WEBHOOK_SECRET")
    if not base or not secret:
        raise ValueError(
            "n8n not configured: set N8N_BASE_URL + "
            "N8N_WEBHOOK_SECRET in Vercel env (owner self-host or "
            "trial; nothing was sent)")
    envelope = {"event": event or (tpl or {}).get("event", "magic.event"),
                "template": template_id or None,
                "payload": _scrub(payload or {}),
                "source": "magic-of-ai"}
    body = json.dumps(envelope, separators=(",", ":"),
                      default=str).encode()
    if len(body) > _MAX_PAYLOAD_BYTES:
        raise ValueError("n8n payload too large (64KB cap)")
    headers = {"Content-Type": "application/json",
               "X-Magic-Event": envelope["event"],
               **sign_body(body, secret)}
    # N8N_API_KEY is deliberately not sent: webhook endpoints do not
    # need the REST API key, so it never leaves for a webhook call.
    url = f"{base}/webhook/{path}"
    try:
        r = httpx.post(url, content=body, headers=headers, timeout=15,
                       follow_redirects=False)
    except Exception as e:  # noqa: BLE001
        raise ValueError(f"n8n unreachable: {type(e).__name__}") from e
    if r.status_code >= 400:
        raise ValueError(f"n8n webhook HTTP {r.status_code}")
    text = r.text[:20000]
    try:
        result = json.loads(text) if text else {}
    except Exception:  # noqa: BLE001
        result = {"text": text[:2000]}
    return {"ok": True, "template": template_id or None, "path": path,
            "event": envelope["event"], "status_code": r.status_code,
            "result": result}


# --------------------------------------------------------------- inbound
# Safe events n8n may report/request. Mapping = queue/report only;
# this layer executes nothing itself.
_SAFE_EVENTS = {
    "gody.message": "queue_gody_message",
    "assistant.request": "queue_gody_message",
    "promo.draft_ready": "queue_owner_approval",
    "promo.approval_requested": "queue_owner_approval",
    "brain.cycle_requested": "queue_brain_cycle_request",
    "brain.cycle_completed": "record_brain_cycle_report",
    "notification.requested": "queue_owner_notification",
    "storage.archive_plan": "queue_storage_archive_plan",
    "health.ping": "acknowledge",
}


def map_inbound_event(event: str, payload: dict | None = None) -> dict:
    """Map a verified inbound event; consequential = refused direct.

    An ``approved: true`` flag inside the webhook payload never
    counts as owner approval — approval happens in the owner UI.
    """
    name = (event or "").strip().lower()
    payload = _scrub(payload or {})
    action = str(payload.get("action") or "")
    if name in _SAFE_EVENTS and not (
            action and CONSEQUENTIAL.search(action)):
        return {"event": name, "mapped_action": _SAFE_EVENTS[name],
                "status": "accepted_queued", "executed": False,
                "requires_owner_approval": False,
                "note": "Queued/mapped only; nothing executed by the "
                        "webhook itself."}
    if CONSEQUENTIAL.search(name) or CONSEQUENTIAL.search(action):
        return {"event": name or action,
                "mapped_action": "requires_owner_approval",
                "status": "refused_direct_execution",
                "executed": False, "requires_owner_approval": True,
                "note": "Spending/publishing/deleting/credentials/"
                        "money actions are never executed from a "
                        "webhook; owner approval in the app required."}
    return {"event": name, "mapped_action": "ignored_unknown_event",
            "status": "ignored", "executed": False,
            "requires_owner_approval": False,
            "note": "Unknown event; no action taken."}


def handle_inbound(body: bytes, signature: str, timestamp: str) -> dict:
    """Verify HMAC, then map. Raises PermissionError if unverified
    (including when no secret is configured — never open)."""
    if not env_or_setting("N8N_WEBHOOK_SECRET"):
        raise PermissionError(
            "n8n inbound webhook not configured "
            "(N8N_WEBHOOK_SECRET unset); refusing")
    if len(body) > _MAX_PAYLOAD_BYTES:
        raise ValueError("n8n payload too large (64KB cap)")
    if not verify_signature(body, signature, timestamp):
        raise PermissionError("invalid n8n webhook signature")
    try:
        data = json.loads(body or b"{}")
    except Exception as e:  # noqa: BLE001
        raise ValueError("n8n webhook body must be JSON") from e
    if not isinstance(data, dict):
        raise ValueError("n8n webhook body must be a JSON object")
    event = str(data.get("event") or data.get("type") or "")
    payload = data.get("payload") if isinstance(
        data.get("payload"), dict) else data
    return {"ok": True, **map_inbound_event(event, payload)}
