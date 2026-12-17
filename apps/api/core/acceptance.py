"""Acceptance criteria per output type (blueprint §72).

Each :func:`check_output` validator inspects the *evidence* dict a job
reports about its output (file, dimensions, duration, flags) and returns
pass/fail plus a per-check evidence list. These are structural checks on
what the job claims to have produced — they do not prove a real generation
happened (stub outputs are labelled as stubs by the gateway).

Output types: image, video_clip, episode, song/track, voice_line, 3d_asset,
code_change, trade_signal, mining_reward, published_post.
"""

from __future__ import annotations

from typing import Any

OUTPUT_TYPES = (
    "image",
    "video_clip",
    "episode",
    "song",
    "track",
    "voice_line",
    "3d_asset",
    "code_change",
    "trade_signal",
    "mining_reward",
    "published_post",
)


def _check(name: str, passed: bool, detail: str) -> dict:
    return {"name": name, "passed": bool(passed), "detail": detail}


def _has_file(evidence: dict) -> tuple[bool, str]:
    url = evidence.get("file_url") or evidence.get("result_url") or evidence.get("file_path")
    return bool(url), f"file={'present' if url else 'missing'}"


def check_image(evidence: dict) -> list[dict]:
    ok, d = _has_file(evidence)
    checks = [_check("file_present", ok, d)]
    fmt = str(evidence.get("format", "")).lower()
    checks.append(_check("format", fmt in ("png", "jpg", "jpeg", "webp"), f"format={fmt or 'missing'}"))
    w, h = evidence.get("width"), evidence.get("height")
    checks.append(_check("min_dimensions", bool(w and h and w >= 256 and h >= 256), f"dimensions={w}x{h} (min 256x256)"))
    size = evidence.get("file_size_bytes")
    checks.append(_check("non_empty", bool(size and size > 0), f"file_size_bytes={size}"))
    checks.append(_check("provenance", bool(evidence.get("provenance")), "provenance metadata present" if evidence.get("provenance") else "provenance metadata missing"))
    return checks


def check_video_clip(evidence: dict) -> list[dict]:
    ok, d = _has_file(evidence)
    checks = [_check("file_present", ok, d)]
    dur = evidence.get("duration_seconds")
    checks.append(_check("duration", bool(dur and 1 <= dur <= 600), f"duration_seconds={dur} (1–600)"))
    w, h = evidence.get("width"), evidence.get("height")
    checks.append(_check("min_resolution", bool(w and h and w >= 320 and h >= 240), f"resolution={w}x{h} (min 320x240)"))
    checks.append(_check("has_audio", bool(evidence.get("has_audio")), f"has_audio={evidence.get('has_audio')}"))
    return checks


def check_episode(evidence: dict) -> list[dict]:
    ok, d = _has_file(evidence)
    checks = [_check("file_present", ok, d)]
    dur = evidence.get("duration_seconds")
    checks.append(_check("min_duration", bool(dur and dur >= 60), f"duration_seconds={dur} (min 60)"))
    scenes = evidence.get("scenes")
    checks.append(_check("has_scenes", bool(scenes and scenes >= 1), f"scenes={scenes}"))
    checks.append(_check("has_audio", bool(evidence.get("has_audio")), f"has_audio={evidence.get('has_audio')}"))
    return checks


def check_song(evidence: dict) -> list[dict]:
    ok, d = _has_file(evidence)
    checks = [_check("file_present", ok, d)]
    dur = evidence.get("duration_seconds")
    checks.append(_check("duration", bool(dur and 10 <= dur <= 600), f"duration_seconds={dur} (10–600)"))
    sr = evidence.get("sample_rate")
    checks.append(_check("sample_rate", sr in (44100, 48000), f"sample_rate={sr} (44100 or 48000)"))
    ch = evidence.get("channels")
    checks.append(_check("channels", ch in (1, 2), f"channels={ch} (1 or 2)"))
    return checks


def check_voice_line(evidence: dict) -> list[dict]:
    ok, d = _has_file(evidence)
    checks = [_check("file_present", ok, d)]
    dur = evidence.get("duration_seconds")
    checks.append(_check("duration", bool(dur and dur > 0), f"duration_seconds={dur} (> 0)"))
    transcript = str(evidence.get("transcript", "")).strip()
    checks.append(_check("transcript", bool(transcript), f"transcript={'present' if transcript else 'missing'}"))
    checks.append(_check("consent_verified", bool(evidence.get("consent_verified")), "voice consent verified" if evidence.get("consent_verified") else "voice consent NOT verified (§78)"))
    return checks


def check_3d_asset(evidence: dict) -> list[dict]:
    ok, d = _has_file(evidence)
    checks = [_check("file_present", ok, d)]
    fmt = str(evidence.get("format", "")).lower()
    checks.append(_check("format", fmt in ("glb", "gltf", "fbx", "obj"), f"format={fmt or 'missing'}"))
    verts = evidence.get("vertices")
    checks.append(_check("has_geometry", bool(verts and verts > 0), f"vertices={verts}"))
    return checks


def check_code_change(evidence: dict) -> list[dict]:
    diff = str(evidence.get("diff", "")).strip()
    checks = [_check("diff_present", bool(diff), f"diff={'present' if diff else 'missing'}")]
    checks.append(_check("tests_passed", bool(evidence.get("tests_passed")), f"tests_passed={evidence.get('tests_passed')}"))
    checks.append(_check("no_secrets", not evidence.get("secrets_detected"), "secrets detected in diff!" if evidence.get("secrets_detected") else "no secrets in diff"))
    return checks


def check_trade_signal(evidence: dict) -> list[dict]:
    symbol = str(evidence.get("symbol", "")).strip()
    checks = [_check("symbol", bool(symbol), f"symbol={symbol or 'missing'}")]
    conf = evidence.get("confidence")
    checks.append(_check("confidence", bool(conf is not None and 0 <= conf <= 1), f"confidence={conf} (0–1)"))
    checks.append(_check("risk_note", bool(str(evidence.get("risk_note", "")).strip()), "risk note present" if evidence.get("risk_note") else "risk note missing"))
    checks.append(_check("paper_only", bool(evidence.get("paper_only")), "paper-trading only (no live orders)" if evidence.get("paper_only") else "NOT paper-only — live trading is not enabled"))
    return checks


def check_mining_reward(evidence: dict) -> list[dict]:
    worker = str(evidence.get("worker", "")).strip()
    checks = [_check("worker", bool(worker), f"worker={worker or 'missing'}")]
    hr = evidence.get("hashrate")
    checks.append(_check("hashrate", bool(hr and hr > 0), f"hashrate={hr}"))
    shares = evidence.get("shares_accepted")
    checks.append(_check("shares_accepted", bool(shares and shares > 0), f"shares_accepted={shares}"))
    checks.append(_check("pool", bool(evidence.get("pool")), f"pool={evidence.get('pool') or 'missing'}"))
    return checks


def check_published_post(evidence: dict) -> list[dict]:
    body = str(evidence.get("body", "")).strip()
    checks = [_check("body_present", bool(body), f"body={'present' if body else 'missing'}")]
    checks.append(_check("length", 0 < len(body) <= 5000, f"body_length={len(body)} (max 5000)"))
    checks.append(_check("moderation_passed", bool(evidence.get("moderation_passed")), f"moderation_passed={evidence.get('moderation_passed')}"))
    return checks


_CHECKERS: dict[str, Any] = {
    "image": check_image,
    "video_clip": check_video_clip,
    "episode": check_episode,
    "song": check_song,
    "track": check_song,
    "voice_line": check_voice_line,
    "3d_asset": check_3d_asset,
    "code_change": check_code_change,
    "trade_signal": check_trade_signal,
    "mining_reward": check_mining_reward,
    "published_post": check_published_post,
}


def check_output(output_type: str, evidence: dict | None) -> dict:
    """Run the §72 acceptance checks for ``output_type`` against ``evidence``.

    Returns ``{"output_type", "passed", "checks": [...]}``. Raises ValueError
    for an unknown output type.
    """
    checker = _CHECKERS.get(output_type)
    if checker is None:
        raise ValueError(f"unknown output_type '{output_type}'; must be one of {sorted(_CHECKERS)}")
    checks = checker(evidence or {})
    return {
        "output_type": output_type,
        "passed": all(c["passed"] for c in checks),
        "checks": checks,
    }
