"""Phase 0 deep-integration audit (Dec 23, 2026, ONE Magic of AI).

Classifies directory entries into honest integration tiers and
header-verifies embeddability for the most popular Hugging Face
Spaces: B only where the direct hf.space app URL returns <400 with
no CSP frame-ancestors / X-Frame-Options blocking third-party
framing. Unverified stays E (external). C = open-source port
candidates, D = free-API candidates — candidates only, never
claimed inside until ported/API-wired and verified.

Usage: python3 scripts/deep_integration_audit.py [--top 240] [--write]
Without --write it only prints the funnel. With --write it rewrites
apps/api/data/integration_tiers.json.
"""
from __future__ import annotations

import argparse
import collections
import concurrent.futures
import json
import re
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "apps/api/data/free_ai_directory.json"
OUT = ROOT / "apps/api/data/integration_tiers.json"
EXCLUDE_B = {"MIDJOURNEY", "Sparc3D", "ElevenLabs TTS"}  # brand-confusing


def embed_url(url: str) -> str | None:
    m = re.match(r"https://huggingface\.co/spaces/([^/]+)/([^/?#]+)", url)
    if not m:
        return None
    sub = re.sub(r"[^a-z0-9-]", "-", (m.group(1) + "-" + m.group(2)).lower())
    return f"https://{re.sub(r'-+', '-', sub).strip('-')}.hf.space"


def check(row: dict) -> dict:
    eu = embed_url(row["url"])
    base = {"name": row["name"], "url": row["url"], "embed_url": eu,
            "signal": row["signal"], "category": row["category"]}
    if not eu:
        return {**base, "ok": False, "reason": "no_embed_url"}
    req = urllib.request.Request(
        eu, method="HEAD", headers={"User-Agent": "MagicOfAI-embed-audit/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=12) as resp:
            headers = {k.lower(): v for k, v in resp.headers.items()}
            status = resp.status
    except urllib.error.HTTPError as e:
        headers = {k.lower(): v for k, v in e.headers.items()}
        status = e.code
    except Exception as e:  # dead/sleeping/timeout: stays external
        return {**base, "ok": False, "reason": type(e).__name__}
    csp = headers.get("content-security-policy", "")
    m = re.search(r"frame-ancestors\s+([^;]+)", csp, re.I)
    if m and "*" not in m.group(1):
        return {**base, "ok": False, "reason": "csp_frame_ancestors"}
    if headers.get("x-frame-options", "").strip().lower() in ("deny", "sameorigin"):
        return {**base, "ok": False, "reason": "x_frame_options"}
    return {**base, "ok": status < 400,
            "reason": "headers_allow_framing" if status < 400 else f"http_{status}"}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--top", type=int, default=240)
    ap.add_argument("--write", action="store_true")
    args = ap.parse_args()
    raw = json.loads(DATA.read_text())
    rows = [dict(zip(raw["meta"]["fields"], r)) for r in raw["entries"]]
    hf = sorted((r for r in rows if r["source"] == "huggingface_spaces"),
                key=lambda r: -r["signal"])[: args.top]
    with concurrent.futures.ThreadPoolExecutor(max_workers=16) as ex:
        audit = list(ex.map(check, hf))
    embeds, seen = [], set()
    for x in audit:
        if (x["ok"] and x["name"] not in EXCLUDE_B
                and "Face Recognition" not in x["name"]
                and x["url"] not in seen):
            seen.add(x["url"])
            embeds.append({
                "name": x["name"], "url": x["url"],
                "embed_url": x["embed_url"], "category": x["category"],
                "signal": x["signal"],
                "evidence": ("HEAD <400 on direct hf.space app URL; no CSP "
                             "frame-ancestors/X-Frame-Options blocking "
                             "third-party framing (audit Dec 23, 2026)")})
    tiers = {
        "A_ours_in_app": 409, "A_existing": 401,
        "A_new_own_functions": 5, "C_ports_shipped": 3,
        "B_embedded_verified": len(embeds),
        "C_open_source_port_candidates": sum(
            1 for r in rows if r["source"] in
            ("github_oss", "gitlab_oss", "pypi_tool", "npm_tool")),
        "D_free_api_directory_candidates_unverified": sum(
            1 for r in rows if r["source"] in
            ("directory_verified", "aixploria_verified")
            and re.search(r"\bapi\b", r["name"] + " " + r["keywords"], re.I)),
        "D_provider_lanes": ("see provider fabric: configured vs "
                             "key_pending, not double-counted in tool total"),
        "E_external_only": len(rows) - len(embeds),
        "directory_total": len(rows),
        "grand_total": 409 + len(rows),
        "runs_inside_total": 409 + len(embeds),
    }
    print(json.dumps({"checked_hf_top": len(audit), "tiers": tiers,
                      "blocked": dict(collections.Counter(
                          x["reason"] for x in audit if not x["ok"]))}, indent=1))
    if args.write:
        meta = {
            "built": "2026-12-23", "one_version": True,
            "method": ("Phase 0 audit: HF top by likes HEAD-checked on "
                       "direct hf.space URLs for status + CSP "
                       "frame-ancestors/X-Frame-Options; B only where "
                       "framing allowed. Brand-confusing/biometric "
                       "excluded from B. Unverified HF stays E. C/D are "
                       "candidates only until license/API verified."),
            "checked_hf_top": len(audit),
            "embed_blocked_or_dead": sum(1 for x in audit if not x["ok"]),
            "tiers": tiers,
            "by_category_demand": dict(collections.Counter(
                r["category"] for r in rows).most_common()),
            "by_source": dict(collections.Counter(r["source"] for r in rows)),
        }
        OUT.write_text(json.dumps(
            {"meta": meta, "verified_embeds": embeds}, indent=1))
        print("wrote", OUT)


if __name__ == "__main__":
    main()
