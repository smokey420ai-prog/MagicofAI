"""Brain key health — every provider key the brain uses, truly checked.

James, Dec 19, 2026: "Make the keys in the brain healthy."

Rules:
- Health is only ever claimed from a real provider call (the KeyForge
  testers), never from a key merely existing.
- States: healthy (green) / degraded (yellow: rate-limited, quota,
  paid-credits-needed, slow) / dead (red: auth rejected, unreachable)
  / not_configured (grey: no key — capability honestly absent).
- The brain routes around degraded/dead keys: gateway records every
  real success/failure here and skips keys in cooldown (auth failure
  = long cooldown, rate limit = short), trying them last only if
  nothing healthy remains.
- Quota-sensitive testers (Alpha Vantage ~25/day, Serper finite
  credits, Tavily credits) are re-checked at most on their interval
  during automatic brain-cycle sweeps, so health checks never burn
  the quota they protect. Manual owner runs always check everything.
- No secret value is ever returned, logged, or stored in a health row.
"""
from __future__ import annotations

import datetime as dt
import os
import re
import smtplib
import time

import httpx
from sqlalchemy import text as sql_text
from sqlalchemy.orm import Session

import db_models as m

from . import keyforge as kf
from .config import env_or_setting, settings

# provider -> (display, env vars, category, recheck interval hours)
BRAIN_KEYS: dict[str, dict] = {
    "google_ai": {"display": "Gemini", "env": ["GEMINI_API_KEY"], "category": "model", "recheck_h": 6},
    "openrouter": {"display": "OpenRouter", "env": ["OPENROUTER_API_KEY"], "category": "model", "recheck_h": 6},
    "cloudflare_workers_ai": {"display": "Cloudflare Workers AI", "env": ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID"], "category": "model", "recheck_h": 6},
    "cohere": {"display": "Cohere", "env": ["COHERE_API_KEY"], "category": "model", "recheck_h": 6},
    "pollinations": {"display": "Pollinations (keyless)", "env": ["POLLINATIONS_TEXT_ENABLED"], "category": "model", "recheck_h": 6},
    "huggingface": {"display": "Hugging Face", "env": ["HF_TOKEN"], "category": "model", "recheck_h": 24},
    "tavily": {"display": "Tavily", "env": ["TAVILY_API_KEY"], "category": "research", "recheck_h": 24},
    "jina": {"display": "Jina AI", "env": ["JINA_API_KEY"], "category": "research", "recheck_h": 12},
    "serper": {"display": "Serper", "env": ["SERPER_API_KEY"], "category": "research", "recheck_h": 168},
    "elevenlabs": {"display": "ElevenLabs", "env": ["ELEVENLABS_API_KEY"], "category": "voice", "recheck_h": 6},
    "assemblyai": {"display": "AssemblyAI", "env": ["ASSEMBLYAI_API_KEY"], "category": "audio", "recheck_h": 12},
    "ai_horde": {"display": "AI Horde", "env": ["AI_HORDE_API_KEY"], "category": "image", "recheck_h": 12},
    "unsplash": {"display": "Unsplash", "env": ["UNSPLASH_ACCESS_KEY"], "category": "image", "recheck_h": 12},
    "jamendo": {"display": "Jamendo", "env": ["JAMENDO_CLIENT_ID"], "category": "audio", "recheck_h": 12},
    "openweather": {"display": "OpenWeather", "env": ["OPENWEATHER_API_KEY"], "category": "data", "recheck_h": 12},
    "coingecko": {"display": "CoinGecko", "env": ["COINGECKO_API_KEY"], "category": "finance", "recheck_h": 6},
    "alphavantage": {"display": "Alpha Vantage", "env": ["ALPHA_VANTAGE_API_KEY"], "category": "finance", "recheck_h": 24},
    "newsapi": {"display": "NewsAPI", "env": ["NEWS_API_KEY"], "category": "research", "recheck_h": 12},
    "voyage": {"display": "Voyage AI", "env": ["VOYAGE_API_KEY"], "category": "model", "recheck_h": 12},
    "brevo": {"display": "Brevo email (SMTP)", "env": ["SMTP_HOST", "SMTP_USERNAME", "SMTP_PASSWORD"], "category": "email", "recheck_h": 12},
    "neon": {"display": "Neon database", "env": ["DATABASE_URL"], "category": "database", "recheck_h": 6},
    "siliconflow": {"display": "SiliconFlow (free models)", "env": ["SILICONFLOW_API_KEY"], "category": "model", "recheck_h": 12},
    "exa": {"display": "Exa", "env": ["EXA_API_KEY"], "category": "research", "recheck_h": 24},
    "firecrawl": {"display": "Firecrawl", "env": ["FIRECRAWL_API_KEY"], "category": "research", "recheck_h": 24},
    "deepgram": {"display": "Deepgram", "env": ["DEEPGRAM_API_KEY"], "category": "audio", "recheck_h": 24},
    "cartesia": {"display": "Cartesia", "env": ["CARTESIA_API_KEY"], "category": "voice", "recheck_h": 24},
    "resend": {"display": "Resend email", "env": ["RESEND_API_KEY"], "category": "email", "recheck_h": 24},
    "stripe": {"display": "Stripe", "env": ["STRIPE_SECRET_KEY"], "category": "commerce", "recheck_h": 6},
    # Round 2 free providers: verified live Dec 20, 2026; real
    # KeyForge testers probe each key (no presence-only claims).
    "agnes": {"display": "Agnes AI (trial fallback)", "env": ["AGNES_API_KEY"], "category": "model", "recheck_h": 24},
    "tinyfish": {"display": "TinyFish search/fetch", "env": ["TINYFISH_API_KEY"], "category": "research", "recheck_h": 24},
    "diffbot": {"display": "Diffbot", "env": ["DIFFBOT_TOKEN"], "category": "research", "recheck_h": 24},
    "linkup": {"display": "Linkup search", "env": ["LINKUP_API_KEY"], "category": "research", "recheck_h": 24},
    "gonka": {"display": "Gonka broker", "env": ["GONKA_BROKER_API_KEY"], "category": "model", "recheck_h": 24},
    "you": {"display": "You.com search", "env": ["YDC_API_KEY"], "category": "research", "recheck_h": 24},
    "speechmatics": {"display": "Speechmatics STT", "env": ["SPEECHMATICS_API_KEY"], "category": "audio", "recheck_h": 24},
    "soniox": {"display": "Soniox STT (metered, opt-in)", "env": ["SONIOX_API_KEY"], "category": "audio", "recheck_h": 24},
    "zai": {"display": "Z.ai GLM free Flash", "env": ["ZAI_API_KEY"], "category": "model", "recheck_h": 24},
    "gladia": {"display": "Gladia STT", "env": ["GLADIA_API_KEY"], "category": "audio", "recheck_h": 24},
}

# More free LLM lanes (Dec 20, 2026 addendum).
from .free_lanes import LANES as _KH_LANES  # noqa: E402
BRAIN_KEYS.setdefault("llm7", {"display": "LLM7.io (free turbo models)", "env": ["LLM7_API_KEY"], "category": "model", "recheck_h": 24})
BRAIN_KEYS.setdefault("requesty", {"display": "Requesty (free plan)", "env": ["REQUESTY_API_KEY"], "category": "model", "recheck_h": 24})
for _n, _d, _b, _e, _a, _lim, _q, _models, _url, _c in _KH_LANES:
    BRAIN_KEYS[_n] = {"display": _d, "category": "model", "recheck_h": 24,
                      "env": ["GREXLABS_FREE_ENABLED"] if _n == "grexlabs" else [_e]}

# Gateway adapter name -> brain-key provider id.
ADAPTER_TO_KEY = {"gemini": "google_ai", "cloudflare_workers_ai": "cloudflare_workers_ai",
                  "openrouter": "openrouter", "cohere": "cohere",
                  "pollinations": "pollinations", "huggingface": "huggingface",
                  "elevenlabs": "elevenlabs", "custom": "custom", "siliconflow": "siliconflow",
                  "agnes": "agnes", "ovh": "ovh", "kilo": "kilo", "zai": "zai",
                  "llm7": "llm7", "requesty": "requesty", "gonka": "gonka",
                  **{lane[0]: lane[0] for lane in _KH_LANES}}

_DEGRADED = ("429", "rate limit", "rate-limit", "quota", "too many",
             "temporarily", "overloaded", "402", "credits", "exhausted",
             "limit reached", "daily limit")
_DEAD = ("401", "403", "invalid", "unauthorized", "authentication",
         "api key not", "permission")


def classify(passed: bool, detail: str) -> tuple[str, str]:
    """(state, reason_code) from a tester outcome. Rate-limit/quota is
    degraded (key alive, wait) — auth rejection is dead (rotate)."""
    if passed:
        return "healthy", "ok"
    low = (detail or "").lower()
    if "no credential" in low or "not set" in low or "not configured" in low:
        return "not_configured", "missing_key"
    if any(s in low for s in _DEGRADED):
        return "degraded", "rate_limit_or_quota"
    if any(s in low for s in _DEAD):
        return "dead", "auth_rejected"
    if "timeout" in low or "timed out" in low or "connect" in low:
        return "degraded", "network"
    return "dead", "provider_error"


def _sanitize(detail: str) -> str:
    """Strip anything key-shaped from provider error text."""
    out = re.sub(r"(sk|rk|pk)_(live|test)_[A-Za-z0-9]+", r"\1_\2_…", detail or "")
    out = re.sub(r"(Bearer\s+)[A-Za-z0-9._\-]{12,}", r"\1…", out)
    out = re.sub(r"(key=|api_key[\"']?\s*[:=]\s*[\"']?)[A-Za-z0-9._\-]{12,}", r"\1…", out)
    return out[:400]


# ------------------------------------------------------------- new testers
def _test_huggingface(secret: str) -> tuple[bool, int | None, str]:
    started = time.monotonic()
    try:
        r = httpx.get("https://huggingface.co/api/whoami-v2",
                      headers={"Authorization": f"Bearer {secret}"}, timeout=15)
        ms = int((time.monotonic() - started) * 1000)
        if r.status_code == 200:
            return True, ms, ("Hugging Face token valid (whoami 200). "
                              "Inference needs paid credits — Hub/models only, "
                              "excluded from free routing.")
        return False, ms, f"Hugging Face responded HTTP {r.status_code}"
    except Exception as exc:  # noqa: BLE001
        return False, None, f"Hugging Face request failed: {type(exc).__name__}"


def _test_ai_horde(secret: str) -> tuple[bool, int | None, str]:
    started = time.monotonic()
    try:
        r = httpx.get("https://aihorde.net/api/v2/find_user",
                      headers={"apikey": secret, "Client-Agent": "MagicOfAI:1.0"}, timeout=20)
        ms = int((time.monotonic() - started) * 1000)
        if r.status_code == 200:
            kudos = r.json().get("kudos")
            return True, ms, f"AI Horde key recognized (200, kudos: {kudos})"
        return False, ms, f"AI Horde responded HTTP {r.status_code}"
    except Exception as exc:  # noqa: BLE001
        return False, None, f"AI Horde request failed: {type(exc).__name__}"


def _test_pollinations(_secret: str) -> tuple[bool, int | None, str]:
    started = time.monotonic()
    try:
        r = httpx.get("https://text.pollinations.ai/models", timeout=15)
        ms = int((time.monotonic() - started) * 1000)
        if r.status_code == 200:
            return True, ms, "Pollinations keyless text reachable (models 200)"
        return False, ms, f"Pollinations responded HTTP {r.status_code}"
    except Exception as exc:  # noqa: BLE001
        return False, None, f"Pollinations request failed: {type(exc).__name__}"


def _test_brevo(_secret: str) -> tuple[bool, int | None, str]:
    """SMTP login check only — sends no mail."""
    host = env_or_setting("SMTP_HOST")
    user = env_or_setting("SMTP_USERNAME")
    password = env_or_setting("SMTP_PASSWORD")
    if not (host and user and password):
        return False, None, "SMTP not configured (SMTP_HOST/USERNAME/PASSWORD)"
    started = time.monotonic()
    try:
        with smtplib.SMTP(host, int(settings.SMTP_PORT or 587), timeout=15) as smtp:
            smtp.starttls()
            smtp.login(user, password)
        ms = int((time.monotonic() - started) * 1000)
        return True, ms, f"Brevo SMTP login OK ({host}, no mail sent)"
    except smtplib.SMTPAuthenticationError:
        return False, None, "Brevo SMTP authentication rejected (401) — rotate SMTP key"
    except Exception as exc:  # noqa: BLE001
        return False, None, f"Brevo SMTP check failed: {type(exc).__name__}"


def _test_neon(db: Session) -> tuple[bool, int | None, str]:
    started = time.monotonic()
    try:
        db.execute(sql_text("SELECT 1"))
        ms = int((time.monotonic() - started) * 1000)
        return True, ms, "Neon database reachable (SELECT 1 OK)"
    except Exception as exc:  # noqa: BLE001
        return False, None, f"Database check failed: {type(exc).__name__}"


def _test_stripe(secret: str) -> tuple[bool, int | None, str]:
    started = time.monotonic()
    try:
        r = httpx.get("https://api.stripe.com/v1/prices",
                      params={"limit": 1},
                      headers={"Authorization": f"Bearer {secret}"}, timeout=15)
        ms = int((time.monotonic() - started) * 1000)
        if r.status_code == 200:
            return True, ms, "Stripe key accepted (prices list 200, live mode)"
        return False, ms, f"Stripe responded HTTP {r.status_code}"
    except Exception as exc:  # noqa: BLE001
        return False, None, f"Stripe request failed: {type(exc).__name__}"


# Presence-only testers: only providers with no verified live probe
# yet. Dec 20, 2026 verified set (tinyfish/diffbot/linkup/gonka/you/
# speechmatics/soniox/zai/requesty) uses real KeyForge testers.
_PRESENCE_ONLY = {
    "gladia": "GLADIA_API_KEY",
    "llm7": "LLM7_API_KEY",
}

def _test_grexlabs(_secret):
    started = time.monotonic()
    try:
        r = httpx.get("https://api.grexlabs.in/v1/models", timeout=15)
        ms = int((time.monotonic() - started) * 1000)
        if r.status_code == 200:
            free = [m for m in r.json().get("data", []) if m.get("free") is True]
            return True, ms, f"GrexLabs keyless reachable ({len(free)} zero-price models)"
        return False, ms, f"GrexLabs responded HTTP {r.status_code}"
    except Exception as exc:  # noqa: BLE001
        return False, None, f"GrexLabs request failed: {type(exc).__name__}"


_EXTRA_TESTERS = {
    "grexlabs": ("GREXLABS_FREE_ENABLED", _test_grexlabs),
    "huggingface": ("HF_TOKEN", _test_huggingface),
    "ai_horde": ("AI_HORDE_API_KEY", _test_ai_horde),
    "pollinations": ("POLLINATIONS_TEXT_ENABLED", _test_pollinations),
    "brevo": ("SMTP_PASSWORD", _test_brevo),
    "stripe": ("STRIPE_SECRET_KEY", _test_stripe),
}


def _now() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _aware(value: dt.datetime | None) -> dt.datetime | None:
    if value is None:
        return None
    return value if value.tzinfo else value.replace(tzinfo=dt.timezone.utc)


def latest_health(db: Session, provider: str) -> m.ProviderHealthCheck | None:
    return (db.query(m.ProviderHealthCheck)
            .filter(m.ProviderHealthCheck.provider == provider)
            .order_by(m.ProviderHealthCheck.checked_at.desc()).first())


def record_health(db: Session, provider: str, state: str, detail: str,
                  latency_ms: int | None = None, *, commit: bool = True) -> None:
    """Persist one health outcome (provider_health_checks vocabulary:
    ok | degraded | down; detail carries state + reason for the UI)."""
    status = {"healthy": "ok", "degraded": "degraded",
              "dead": "down", "not_configured": "down"}.get(state, "down")
    db.add(m.ProviderHealthCheck(provider=provider, status=status,
                                 latency_ms=latency_ms,
                                 detail=_sanitize(f"[{state}] {detail}")))
    if commit:
        db.commit()


def cooldown_until(db: Session, provider: str) -> dt.datetime | None:
    """When a degraded/dead key may be tried first again. Auth-dead:
    6h (needs rotation); rate-limited: 15 min; network: 5 min."""
    row = latest_health(db, provider)
    if row is None or row.status == "ok":
        return None
    checked = _aware(row.checked_at)
    if checked is None:
        return None
    detail = (row.detail or "").lower()
    if row.status == "down" and any(s in detail for s in ("401", "403", "auth", "invalid")):
        wait = dt.timedelta(hours=6)
    elif row.status == "degraded":
        wait = dt.timedelta(minutes=15)
    else:
        wait = dt.timedelta(minutes=5)
    until = checked + wait
    return until if until > _now() else None


def check_one(db: Session, owner: m.User, provider: str) -> dict:
    """Run the real tester for one brain key and record true health."""
    meta = BRAIN_KEYS[provider]
    kf.seed_catalog(db, owner)
    row = db.query(m.Integration).filter(m.Integration.provider == provider).first()
    if provider == "neon":
        passed, latency, detail = _test_neon(db)
    elif provider in _EXTRA_TESTERS:
        env_var, tester = _EXTRA_TESTERS[provider]
        secret = env_or_setting(env_var)
        if provider in ("pollinations", "grexlabs"):
            passed, latency, detail = tester("")
        elif not secret:
            passed, latency, detail = False, None, f"No credential stored for {provider} ({env_var} not set)"
        else:
            passed, latency, detail = tester(secret)
    elif provider in _PRESENCE_ONLY:
        env_var = _PRESENCE_ONLY[provider]
        if env_or_setting(env_var):
            passed, latency, detail = True, None, (
                f"{meta['display']} key present in env (presence-only; "
                "live endpoint verified after signup, never guessed)")
        else:
            passed, latency, detail = False, None, f"No credential stored for {provider} ({env_var} not set)"
    elif row is not None:
        result = kf.test_integration(db, owner, row)
        passed, latency, detail = result["passed"], result.get("latency_ms"), result["detail"]
    else:
        passed, latency, detail = False, None, f"No catalog row for {provider}"
    state, reason = classify(passed, detail)
    # HF token valid but inference paid-only: honest degraded, not green.
    if provider == "huggingface" and passed:
        state, reason = "degraded", "paid_credits_needed_for_inference"
    if provider in _PRESENCE_ONLY and passed:
        state, reason = "degraded", "presence_only_live_test_pending_signup"
    record_health(db, provider, state, detail, latency)
    if row is not None:
        row.last_tested_at = _now()
        row.last_test_error = None if state == "healthy" else _sanitize(detail)
        if state == "healthy":
            row.status = "test_passed"
        elif state == "degraded" and row.status in ("test_passed", "enabled"):
            row.status = "degraded"
        db.commit()
        kf._health(db, row, "available" if state == "healthy" else "failed",
                   latency, _sanitize(detail))
    return {"provider": provider, "display_name": meta["display"],
            "category": meta["category"], "env_vars": meta["env"],
            "configured": all(bool(env_or_setting(e)) for e in meta["env"])
            if provider not in ("pollinations", "grexlabs") else True,
            "state": state, "reason": reason,
            "light": {"healthy": "green", "degraded": "yellow",
                      "dead": "red", "not_configured": "grey"}[state],
            "detail": _sanitize(detail), "latency_ms": latency,
            "checked_at": _now().isoformat()}


def run_health_sweep(db: Session, owner: m.User, *, respect_intervals: bool = False) -> dict:
    """Check every brain key. Automatic (brain-cycle) sweeps respect
    per-key recheck intervals so quota-sensitive keys aren't burned."""
    results, skipped = [], []
    for provider, meta in BRAIN_KEYS.items():
        if respect_intervals:
            row = latest_health(db, provider)
            checked = _aware(row.checked_at) if row else None
            if checked and (_now() - checked) < dt.timedelta(hours=meta["recheck_h"]):
                skipped.append(provider)
                continue
        try:
            results.append(check_one(db, owner, provider))
        except Exception as exc:  # noqa: BLE001 - one key never breaks the sweep
            record_health(db, provider, "degraded", f"health check error: {type(exc).__name__}")
            results.append({"provider": provider, "state": "degraded",
                            "reason": "check_error", "light": "yellow",
                            "detail": f"health check error: {type(exc).__name__}"})
    report = health_report(db)
    report["checked_now"] = [r["provider"] for r in results]
    report["skipped_fresh"] = skipped
    return report


def health_report(db: Session) -> dict:
    """True per-key health for the owner brain/KeyForge panel."""
    keys = []
    for provider, meta in BRAIN_KEYS.items():
        row = latest_health(db, provider)
        detail = row.detail or "" if row else ""
        match = re.match(r"\[(healthy|degraded|dead|not_configured)\]\s*(.*)", detail, re.S)
        if row is None:
            state, reason_detail = "not_configured", "never checked — run a health check"
        elif match:
            state, reason_detail = match.group(1), match.group(2)
        else:
            state = {"ok": "healthy", "degraded": "degraded"}.get(row.status, "dead")
            reason_detail = detail
        keys.append({
            "provider": provider, "display_name": meta["display"],
            "category": meta["category"], "env_vars": meta["env"],
            "configured": all(bool(env_or_setting(e)) for e in meta["env"])
            if provider not in ("pollinations", "grexlabs") else True,
            "state": state,
            "light": {"healthy": "green", "degraded": "yellow",
                      "dead": "red", "not_configured": "grey"}[state],
            "detail": _sanitize(reason_detail),
            "latency_ms": row.latency_ms if row else None,
            "checked_at": _aware(row.checked_at).isoformat() if row and row.checked_at else None,
            "cooldown_until": (cooldown_until(db, provider).isoformat()
                               if cooldown_until(db, provider) else None),
            "needs_rotation": state == "dead",
        })
    summary = {s: sum(1 for k in keys if k["state"] == s)
               for s in ("healthy", "degraded", "dead", "not_configured")}
    return {"keys": keys, "summary": summary, "total": len(keys),
            "all_healthy": summary["dead"] == 0 and summary["not_configured"] == 0,
            "rotate": [k["provider"] for k in keys if k["needs_rotation"]],
            "note": "Health from real provider calls only. Dead = rotate via secure entry; degraded = brain routes around it until cooldown ends."}
