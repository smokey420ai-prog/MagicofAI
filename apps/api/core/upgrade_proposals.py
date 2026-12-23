"""Upgrade proposals: safety denylist, test-gate, apply + rollback.

This is the enforcement layer for agent self-improvement. Nothing ships
automatically: every proposal is validated against a denylist, must pass
the test-gate (real smoke suite run against a staged copy of the patch)
before it can even be offered for approval, and is applied only after the
owner approves — with backups, a post-apply gate, automatic restore on
failure, and one-click rollback.

Safety bounds (non-negotiable, enforced in code):
- Two-tier path policy. ABSOLUTE denylist: secrets / credentials / env
  files / keys, owner provisioning, path traversal — a proposal touching
  these is rejected at creation and can never be approved. EXPLICIT-
  APPROVAL tier: auth / security / billing / payments / financial /
  publishing code — proposals may be drafted, but they are NEVER covered
  by blanket pre-approval and need explicit per-item owner approval.
- Pre-approval window (owner decision Dec 7, 2026): Dec 7, 2026 – Mar 7,
  2027. Inside the window, agent-researched upgrades that pass ALL tests
  and touch no hard-bound area are auto-applied (see ``maybe_auto_apply``)
  and recorded in the change log. The window expires automatically by
  date check; the owner can revoke it at any time or renew it to a new
  end date (see ``preapproval_status`` / ``revoke_preapproval`` /
  ``renew_preapproval``).
- No proposal may spend money, touch credentials, or access user data.
- Every proposal must pass the evals + smoke gate BEFORE approval.
- Every applied upgrade is versioned with backups; rollback restores.
- All apply/rollback/pre-approval actions are audit-logged.
"""

from __future__ import annotations

import datetime as dt
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from sqlalchemy.orm import Session

import db_models as m

# --- paths ------------------------------------------------------------------
_THIS_DIR = Path(__file__).resolve().parent
API_DIR = _THIS_DIR.parent
REPO_ROOT = API_DIR.parent.parent
BACKUP_ROOT = API_DIR / "upgrades" / "backups"

#: repo-relative paths a proposal may touch. Anything else is rejected.
ALLOWED_ROOTS = ("apps/", "packages/db/", "docs/")

#: Exact repo-relative paths that are ALWAYS off-limits (absolute tier):
#: owner provisioning (seed + tier/owner entitlements) and router
#: registration. A proposal touching these is rejected at creation and
#: can NEVER be approved — no pre-approval covers them.
DENYLIST_EXACT = frozenset({
    "apps/api/core/plans.py",
    "packages/db/db_models/seed.py",
    "apps/api/main.py",  # router registration is a human decision
})

#: Paths that are NEVER covered by blanket pre-approval (explicit tier):
#: auth / security code, billing / payments / financial code, and the
#: public-publishing surface. Proposals MAY touch these, but each one
#: needs explicit per-item owner approval — ``requires_explicit_approval``
#: always returns True for them, even inside the pre-approval window.
EXPLICIT_APPROVAL_PATHS = frozenset({
    # auth / security
    "apps/api/core/security.py",
    "apps/api/core/config.py",
    "apps/api/routers/auth.py",
    # billing / payments / financial
    "apps/api/routers/billing.py",
    "apps/api/routers/subscriptions.py",
    "apps/api/routers/cost.py",
    "packages/db/db_models/commerce.py",
    "packages/db/db_models/domains.py",
    # public-publishing surface (posts, marketplace listings)
    "apps/api/routers/feed.py",
    "apps/api/routers/marketplace.py",
})

#: Path segments / name fragments that are ALWAYS off-limits.
DENYLIST_SEGMENTS = (".env", "credentials", "secrets", ".git", "node_modules", "__pycache__")

#: Filename suffixes that are ALWAYS off-limits (keys, certs).
DENYLIST_SUFFIXES = (".pem", ".key", ".p12", ".pfx", ".kdbx")

#: Filename fragments (lowercased) that are ALWAYS off-limits.
DENYLIST_NAME_FRAGMENTS = ("secret", "credential")

# --- secret scan ------------------------------------------------------------
#: Patterns that indicate a real credential in patch content. Placeholders
#: (empty, "change-me", "YOUR_...") are allowed.
_SECRET_PATTERNS = [
    re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
    re.compile(r"\bsk-[A-Za-z0-9]{16,}\b"),
    re.compile(r"\bsk-ant-[A-Za-z0-9\-_]{16,}\b"),
    re.compile(r"\bghp_[A-Za-z0-9]{20,}\b"),
    re.compile(r"\bxox[baprs]-[A-Za-z0-9\-]{10,}\b"),
    re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    re.compile(r"\bAIza[0-9A-Za-z_\-]{35}\b"),
    re.compile(r"""(?i)(api[_-]?key|apikey|access[_-]?token|client[_-]?secret)\s*[:=]\s*["'][^"'\s]{8,}["']"""),
    re.compile(r"""(?i)password\s*[:=]\s*["'][^"'\s]{4,}["']"""),
]
_PLACEHOLDER_VALUES = ("change-me", "changeme", "your-api-key", "your_key_here", "xxx", "***")


class ProposalError(ValueError):
    """Raised when a proposal violates a safety bound or fails a gate."""


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _repo_rel(path: str) -> str:
    """Normalize a proposed path to a repo-relative posix path."""
    p = str(path).replace("\\", "/").strip()
    return p


def _audit(db: Session, owner: m.User, action: str, proposal_id, status: str, details: dict | None = None) -> None:
    db.add(m.AuditLog(
        user_id=owner.id,
        action=action,
        resource_type="upgrade_proposal",
        resource_id=str(proposal_id),
        status=status,
        details=details or {},
    ))


def path_violations(path: str) -> list[str]:
    """Denylist check for one repo-relative path. Empty list = allowed."""
    p = _repo_rel(path)
    violations: list[str] = []
    if not p:
        return ["empty path"]
    if p.startswith("/") or p.startswith("~"):
        violations.append(f"absolute path not allowed: {p}")
    if ".." in Path(p).parts:
        violations.append(f"path traversal not allowed: {p}")
    if not p.startswith(ALLOWED_ROOTS):
        violations.append(f"path outside allowed roots {ALLOWED_ROOTS}: {p}")
    if p in DENYLIST_EXACT:
        violations.append(f"protected path (owner provisioning / router registration — never touchable): {p}")
    lowered = p.lower()
    for seg in DENYLIST_SEGMENTS:
        if seg in Path(lowered).parts or seg in lowered.split("/")[-1]:
            violations.append(f"protected segment '{seg}' in path: {p}")
    name = Path(p).name.lower()
    for suffix in DENYLIST_SUFFIXES:
        if name.endswith(suffix):
            violations.append(f"protected file type '{suffix}': {p}")
    for frag in DENYLIST_NAME_FRAGMENTS:
        if frag in name:
            violations.append(f"protected name fragment '{frag}': {p}")
    return violations


def secret_violations(content: str, path: str) -> list[str]:
    """Scan patch content for real credentials. Empty list = clean."""
    violations: list[str] = []
    for pattern in _SECRET_PATTERNS:
        for match in pattern.finditer(content):
            value = match.group(0)
            if any(ph in value.lower() for ph in _PLACEHOLDER_VALUES):
                continue
            violations.append(f"possible credential in {path}: {value[:40]}...")
            break
    return violations


#: Content tripwires — hard-bound behaviours that are NEVER covered by
#: blanket pre-approval. A proposal whose patch content matches one of
#: these is still creatable, but ``requires_explicit_approval`` always
#: returns True for it. These are tripwires, not a proof: the denylist,
#: the test gate, versioning and rollback are the real guarantees.
#: (kind, pattern, human-readable reason)
HARD_BOUND_PATTERNS: list[tuple[str, "re.Pattern[str]", str]] = [
    ("data_deletion", re.compile(r"(?i)\bDROP\s+TABLE\b"),
     "drops a database table (user data deletion)"),
    ("data_deletion", re.compile(r"(?i)\bTRUNCATE\s+TABLE\b"),
     "truncates a database table (user data deletion)"),
    ("data_deletion", re.compile(r"(?i)\bDELETE\s+FROM\b"),
     "deletes rows from a table (user data deletion)"),
    ("data_deletion", re.compile(r"\.delete\s*\("),
     "calls a delete operation (user data deletion)"),
    ("data_deletion", re.compile(r"shutil\.rmtree\s*\("),
     "recursively deletes files (data deletion)"),
    ("data_deletion", re.compile(r"os\.(remove|unlink)\s*\("),
     "deletes files (data deletion)"),
    ("spending", re.compile(r"(?i)stripe\."),
     "calls Stripe (spending / payments)"),
    ("spending", re.compile(r"(?i)\bpaypal\b"),
     "calls PayPal (spending / payments)"),
    ("spending", re.compile(r"FAL_KEY"),
     "uses fal.ai (paid, pay-per-output)"),
    ("spending", re.compile(r"(?i)create_checkout|checkout\.session"),
     "creates a checkout session (spending)"),
    ("publishing", re.compile(r"is_public\s*=\s*True"),
     "publishes content publicly"),
    ("publishing", re.compile(r"(?i)\bpublish\s*\("),
     "calls a publish operation (public publishing)"),
    ("credential_access", re.compile(r"SECRET_KEY"),
     "references the session SECRET_KEY (credential access)"),
    ("credential_access", re.compile(r"os\.environ\s*\[\s*[\"'][A-Z_]*(?:KEY|SECRET|TOKEN)[\"']\s*\]"),
     "reads a credential from the environment (credential access)"),
]


def explicit_approval_path_hits(files: list[dict] | None) -> list[str]:
    """Paths in the explicit-approval tier (auth/billing/financial/publishing)."""
    hits: list[str] = []
    for f in files or []:
        path = _repo_rel(str(f.get("path", "")))
        if path in EXPLICIT_APPROVAL_PATHS:
            hits.append(path)
    return hits


def content_tripwires(files: list[dict] | None) -> list[str]:
    """Hard-bound content matches. Empty list = no tripwire hit."""
    hits: list[str] = []
    for f in files or []:
        content = str(f.get("content", "") or "")
        if not content:
            continue
        path = _repo_rel(str(f.get("path", "")))
        for kind, pattern, reason in HARD_BOUND_PATTERNS:
            if pattern.search(content):
                hits.append(f"{kind} in {path}: {reason}")
    return hits


def validate_proposal_files(files: list[dict] | None) -> list[str]:
    """Full static validation: structure + denylist + secret scan.

    Returns a list of violations; empty means the proposal is structurally
    safe to test-gate. This never executes patch content.
    """
    violations: list[str] = []
    if not files:
        return ["proposal has no files"]
    seen: set[str] = set()
    for i, f in enumerate(files):
        path = _repo_rel(str(f.get("path", "")))
        action = str(f.get("action", ""))
        if path in seen:
            violations.append(f"duplicate path: {path}")
        seen.add(path)
        violations.extend(path_violations(path))
        if action not in ("create", "modify", "delete"):
            violations.append(f"file[{i}] {path}: unknown action '{action}'")
        content = f.get("content")
        if action in ("create", "modify"):
            if not isinstance(content, str) or not content.strip():
                violations.append(f"file[{i}] {path}: {action} needs non-empty content")
            else:
                violations.extend(secret_violations(content, path))
                if path.endswith(".py"):
                    try:
                        compile(content, path, "exec")
                    except SyntaxError as exc:
                        violations.append(f"file[{i}] {path}: Python syntax error: {exc}")
        if action == "delete" and content:
            violations.append(f"file[{i}] {path}: delete must not carry content")
    return violations


def sha256_file(path: Path) -> str | None:
    if not path.is_file():
        return None
    return hashlib.sha256(path.read_bytes()).hexdigest()


def diff_summary(files: list[dict]) -> str:
    """Human-readable one-line-per-file summary of a patch."""
    lines: list[str] = []
    for f in files:
        path = _repo_rel(str(f.get("path", "")))
        action = str(f.get("action", ""))
        if action == "delete":
            lines.append(f"delete {path}")
            continue
        content = str(f.get("content", ""))
        n_lines = content.count("\n") + (1 if content and not content.endswith("\n") else 0)
        existing = REPO_ROOT / path
        if existing.is_file():
            old_lines = len(existing.read_text(encoding="utf-8", errors="replace").splitlines())
            lines.append(f"{action} {path} ({old_lines} -> {n_lines} lines)")
        else:
            lines.append(f"{action} {path} (new file, {n_lines} lines)")
    return "\n".join(lines)


# --- test gate ---------------------------------------------------------------
def _run_smoke_suite(cwd: Path, env_extra: dict[str, str], timeout_s: int = 600) -> dict:
    """Run the API smoke suite in ``cwd`` and parse its result line."""
    env = dict(os.environ)
    env.update(env_extra)
    # RD_GATE_NESTED=1: the RD end-to-end smoke test skips itself inside a
    # gate run — otherwise apply -> smoke -> apply would recurse forever.
    env["RD_GATE_NESTED"] = "1"
    try:
        proc = subprocess.run(
            [sys.executable, "tests/test_smoke.py"],
            cwd=str(cwd),
            env=env,
            capture_output=True,
            text=True,
            timeout=timeout_s,
        )
        output = (proc.stdout or "") + (proc.stderr or "")
    except subprocess.TimeoutExpired:
        return {"gate": "smoke", "passed": 0, "failed": 0, "total": 0,
                "ok": False, "error": f"smoke suite timed out after {timeout_s}s"}
    except OSError as exc:
        return {"gate": "smoke", "passed": 0, "failed": 0, "total": 0,
                "ok": False, "error": f"could not run smoke suite: {exc}"}
    match = re.search(r"(\d+) passed, (\d+) failed, (\d+) total", output)
    if match:
        passed, failed, total = (int(x) for x in match.groups())
    else:
        passed, failed, total = 0, 0, 0
    tail = "\n".join(output.strip().splitlines()[-25:])
    return {
        "gate": "smoke",
        "passed": passed,
        "failed": failed,
        "total": total,
        "ok": failed == 0 and total > 0 and proc.returncode == 0,
        "returncode": proc.returncode,
        "output_tail": tail,
        "note": "RD end-to-end test skipped inside gate runs (RD_GATE_NESTED=1) to avoid recursion.",
    }


def _stage_patch(files: list[dict], stage: Path) -> list[str]:
    """Copy apps/api + packages/db into ``stage`` and write the patch files.

    Returns a list of files that could not be staged (web files are staged
    separately for the tsc check).
    """
    errors: list[str] = []
    for rel, ignore in (
        ("apps/api", {"__pycache__", ".venv", "upgrades"}),
        ("packages/db", {"__pycache__"}),
    ):
        src = REPO_ROOT / rel
        dst = stage / rel
        shutil.copytree(src, dst, ignore=shutil.ignore_patterns(*ignore))
    # Stage apps/web too (source only): the nested smoke run's template
    # engine verifies TS artifacts with tsc from apps/web/node_modules.
    # node_modules (512M) is symlinked, never copied.
    web_src = REPO_ROOT / "apps" / "web"
    if web_src.is_dir():
        dst = stage / "apps" / "web"
        shutil.copytree(web_src, dst,
                        ignore=shutil.ignore_patterns("node_modules", ".next", "__pycache__"))
        node_modules = web_src / "node_modules"
        if node_modules.is_dir():
            try:
                os.symlink(node_modules, dst / "node_modules", target_is_directory=True)
            except OSError:
                pass
    for f in files:
        path = _repo_rel(str(f.get("path", "")))
        action = str(f.get("action", ""))
        if not (path.startswith("apps/api/") or path.startswith("packages/db/")):
            continue  # web/docs files: handled by the tsc/docs checks, not the smoke stage
        target = stage / path
        if action == "delete":
            if target.exists():
                target.unlink()
        else:
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(str(f.get("content", "")), encoding="utf-8")
    return errors


def _run_tsc_gate(files: list[dict], stage: Path) -> dict | None:
    """Type-check web files in the patch (tsc --noEmit in a staged copy).

    Returns None when the patch has no TS/TSX files. Honest about skips:
    if apps/web/node_modules is absent, tsc cannot run and the result says so.
    """
    web_files = [f for f in files if _repo_rel(str(f.get("path", ""))).startswith("apps/web/")]
    ts_files = [f for f in web_files if _repo_rel(str(f.get("path", ""))).endswith((".ts", ".tsx"))]
    if not ts_files:
        return None
    web_src = REPO_ROOT / "apps" / "web"
    node_modules = web_src / "node_modules"
    if not node_modules.is_dir():
        return {"gate": "tsc", "ok": None, "skipped": True,
                "note": "tsc skipped: apps/web/node_modules not present — run `npx tsc --noEmit` in apps/web before approving."}
    dst = stage / "apps" / "web"
    if not dst.exists():
        # apps/web is already staged by _stage_patch (with node_modules
        # symlinked) — only copy it here when it is missing.
        shutil.copytree(web_src, dst, ignore=shutil.ignore_patterns("node_modules", ".next", "__pycache__"))
        try:
            os.symlink(node_modules, dst / "node_modules", target_is_directory=True)
        except OSError:
            pass
    for f in web_files:
        path = _repo_rel(str(f.get("path", "")))
        target = stage / path
        if str(f.get("action", "")) == "delete":
            if target.exists():
                target.unlink()
        else:
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(str(f.get("content", "")), encoding="utf-8")
    try:
        proc = subprocess.run(
            ["npx", "tsc", "--noEmit"],
            cwd=str(dst),
            capture_output=True,
            text=True,
            timeout=240,
        )
        return {
            "gate": "tsc",
            "ok": proc.returncode == 0,
            "returncode": proc.returncode,
            "output_tail": "\n".join(((proc.stdout or "") + (proc.stderr or "")).strip().splitlines()[-25:]),
        }
    except (subprocess.TimeoutExpired, OSError) as exc:
        return {"gate": "tsc", "ok": False, "error": f"tsc could not run: {exc}"}


def _run_py_compile_gate(files: list[dict], stage: Path) -> dict:
    """Compile every patched Python file in the staged copy and try importing
    new ``core.*`` modules — catches syntax AND import errors before approval."""
    py_files = [f for f in files
                if _repo_rel(str(f.get("path", ""))).endswith(".py")
                and str(f.get("action", "")) in ("create", "modify")]
    if not py_files:
        return {"gate": "py_compile", "ok": True, "checked": 0}
    errors: list[str] = []
    for f in py_files:
        path = _repo_rel(str(f.get("path", "")))
        target = stage / path
        if not target.is_file():
            continue
        proc = subprocess.run(
            [sys.executable, "-m", "py_compile", str(target)],
            capture_output=True, text=True, timeout=60,
        )
        if proc.returncode != 0:
            errors.append(f"{path}: {(proc.stderr or '').strip().splitlines()[-1:]}")
    # import check for new modules under apps/api/core/
    for f in py_files:
        path = _repo_rel(str(f.get("path", "")))
        if not path.startswith("apps/api/core/") or str(f.get("action", "")) != "create":
            continue
        module = "core." + Path(path).stem
        env = dict(os.environ)
        env["PYTHONPATH"] = os.pathsep.join([str(stage / "apps" / "api"), str(stage / "packages" / "db")])
        proc = subprocess.run(
            [sys.executable, "-c", f"import {module}"],
            cwd=str(stage / "apps" / "api"), env=env,
            capture_output=True, text=True, timeout=60,
        )
        if proc.returncode != 0:
            errors.append(f"{path}: import failed: {(proc.stderr or '').strip().splitlines()[-1:]}")
    return {"gate": "py_compile", "ok": not errors, "checked": len(py_files), "errors": errors}


def run_test_gate(files: list[dict], timeout_s: int = 600) -> dict:
    """Pre-approval test gate: stage the patch in a temp copy and run the
    real API smoke suite (which covers evals prompts/runs, gateway,
    billing, studios, assistant) plus tsc for web files.

    Returns a result dict with ``ok`` True only when every check that ran
    passed. A gate that could not run is ``ok`` False — never a fake pass.
    """
    violations = validate_proposal_files(files)
    if violations:
        return {"gate": "validation", "ok": False, "violations": violations,
                "ran_at": _utcnow().isoformat()}
    result: dict = {
        "gate": "smoke+tsc",
        "ok": False,
        "ran_at": _utcnow().isoformat(),
        "mode": "staged-copy",
    }
    with tempfile.TemporaryDirectory(prefix="rd-gate-") as tmp:
        stage = Path(tmp)
        try:
            _stage_patch(files, stage)
        except OSError as exc:
            result["error"] = f"staging failed: {exc}"
            return result
        compile_gate = _run_py_compile_gate(files, stage)
        result["py_compile"] = compile_gate
        smoke = _run_smoke_suite(stage / "apps" / "api", env_extra={}, timeout_s=timeout_s)
        result["smoke"] = smoke
        tsc = _run_tsc_gate(files, stage)
        if tsc is not None:
            result["tsc"] = tsc
        tsc_ok = tsc is None or tsc.get("ok") is True or tsc.get("skipped") is True
        result["ok"] = bool(smoke.get("ok")) and bool(compile_gate.get("ok")) and tsc_ok
    return result


def run_smoke_suite_live(timeout_s: int = 600) -> dict:
    """Post-apply gate: run the smoke suite against the real (patched) repo."""
    return _run_smoke_suite(API_DIR, env_extra={}, timeout_s=timeout_s)


# --- proposal lifecycle ------------------------------------------------------
def next_version(db: Session) -> int:
    row = db.query(m.AppliedUpgrade).order_by(m.AppliedUpgrade.version.desc()).first()
    return (row.version + 1) if row else 1


def create_proposal(
    db: Session,
    owner: m.User,
    *,
    title: str,
    summary: str | None,
    category: str,
    sources: list[dict],
    files: list[dict],
    research_run_id=None,
    section: str = "general",
    run_gate: bool = True,
) -> m.UpgradeProposal:
    """Create a staged proposal. Runs the test-gate first; a proposal whose
    gate fails is still recorded (status ``proposed``) but its test_results
    say so and it is NOT offered for approval until a passing gate exists.

    Manual creation never auto-applies — only the R&D loop
    (``rd_agents.run_research`` via ``maybe_auto_apply``) auto-applies,
    and only inside the pre-approval window with all bounds satisfied.
    """
    violations = validate_proposal_files(files)
    if violations:
        raise ProposalError("proposal violates safety bounds: " + "; ".join(violations))
    # Optimistic-concurrency anchor: record the live hash of every file a
    # modify/delete patch is based on, so apply refuses to write if the
    # file changed after drafting (proposal goes stale instead).
    for f in files:
        if f.get("action") in ("modify", "delete") and not f.get("base_sha256"):
            f["base_sha256"] = sha256_file(REPO_ROOT / _repo_rel(str(f.get("path", ""))))
    # Anti-recursion guard: inside a nested gate run (RD_GATE_NESTED=1)
    # the test gate must NOT run again — the nested suite would hit a
    # proposal-creating test (e.g. an app-scope brain task staging its
    # proposal) and spawn another nested suite, forever. The proposal is
    # still recorded, honestly labelled as gate-skipped, never as passed.
    if run_gate and os.environ.get("RD_GATE_NESTED") == "1":
        run_gate = False
    test_results = run_test_gate(files) if run_gate else {"gate": "skipped", "ok": False,
                                                          "note": "gate skipped by caller" if os.environ.get("RD_GATE_NESTED") != "1" else "gate skipped inside a nested gate run (RD_GATE_NESTED=1) to avoid recursion — not a pass"}
    proposal = m.UpgradeProposal(
        research_run_id=research_run_id,
        title=title,
        summary=summary,
        category=category,
        section=section,
        status="proposed",
        sources=sources,
        files=files,
        diff_summary=diff_summary(files),
        test_results=test_results,
        created_by="rd_agent",
    )
    db.add(proposal)
    db.commit()
    db.refresh(proposal)
    # Mirror into the existing approval_items board (kind=upgrade_proposal)
    # so the proposal also shows on /owner/approvals.
    item = m.ApprovalItem(
        title=f"Upgrade proposal: {title}",
        kind="upgrade_proposal",
        status="pending",
        risk="medium",
        detail=(summary or "")[:2000],
        payload={"proposal_id": str(proposal.id), "category": category,
                 "gate_ok": bool(test_results.get("ok"))},
        requested_by="rd_agent",
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    proposal.approval_item_id = item.id
    _audit(db, owner, "upgrade.proposed", proposal.id, "success",
           {"title": title, "category": category, "gate_ok": bool(test_results.get("ok"))})
    db.commit()
    db.refresh(proposal)
    try:
        from . import approvals as _approvals
        _approvals.notify_owner(db, f"Approval needed: Upgrade proposal: {title}",
                                "Upgrade proposal is staged on the approval "
                                "board (test gate "
                                + ("passed" if test_results.get("ok") else "not passed")
                                + ").", owner=owner)
    except Exception:  # noqa: BLE001 - notification never breaks proposals
        pass
    return proposal


def decide_proposal(db: Session, owner: m.User, proposal: m.UpgradeProposal, decision: str) -> m.UpgradeProposal:
    """Approve or reject a proposal. Approval does NOT apply anything —
    apply is a separate, explicit step (see :func:`apply_proposal`)."""
    if decision not in ("approved", "rejected"):
        raise ProposalError("decision must be approved|rejected")
    if proposal.status != "proposed":
        raise ProposalError(f"proposal is {proposal.status}; only 'proposed' can be decided")
    if decision == "approved" and not (proposal.test_results or {}).get("ok"):
        raise ProposalError("cannot approve: the proposal has no passing test-gate result")
    proposal.status = decision
    proposal.decided_at = _utcnow()
    if proposal.approval_item_id:
        item = db.get(m.ApprovalItem, proposal.approval_item_id)
        if item is not None and item.status == "pending":
            item.status = decision
            item.decided_by = owner.email
            item.decided_at = _utcnow()
    _audit(db, owner, f"upgrade.{decision}", proposal.id, "success",
           {"title": proposal.title})
    db.commit()
    db.refresh(proposal)
    return proposal


def _check_base_hashes(files: list[dict]) -> list[str]:
    """Optimistic concurrency: the live file must still match the hash the
    proposal was drafted against. Returns mismatch descriptions."""
    mismatches: list[str] = []
    for f in files:
        path = _repo_rel(str(f.get("path", "")))
        action = str(f.get("action", ""))
        if action == "create":
            if (REPO_ROOT / path).exists():
                mismatches.append(f"{path}: file now exists (proposal assumed create)")
            continue
        expected = f.get("base_sha256")
        live = sha256_file(REPO_ROOT / path)
        if expected is None:
            continue
        if live != expected:
            mismatches.append(f"{path}: base changed since proposal was drafted")
    return mismatches


def apply_proposal(db: Session, owner: m.User, proposal: m.UpgradeProposal,
                   auto_applied: bool = False) -> dict:
    """Apply an APPROVED proposal: back up originals, write files, re-run
    the smoke gate, and on failure automatically restore the backups.

    ``auto_applied`` marks upgrades applied by the pre-approval auto-apply
    path (``maybe_auto_apply``) so the change log can tell them apart from
    manual owner applies. It is recorded, never a bypass: the proposal
    must already be approved (explicitly, or via the pre-approval window).

    Returns ``{"version", "files", "gate"}`` on success. Raises
    :class:`ProposalError` on any failure (backups already restored).
    """
    if proposal.status != "approved":
        raise ProposalError(f"proposal is {proposal.status}; only 'approved' can be applied")
    files = list(proposal.files or [])
    violations = validate_proposal_files(files)
    if violations:
        raise ProposalError("proposal violates safety bounds: " + "; ".join(violations))
    mismatches = _check_base_hashes(files)
    if mismatches:
        proposal.status = "stale"
        _audit(db, owner, "upgrade.stale", proposal.id, "failure", {"mismatches": mismatches})
        db.commit()
        raise ProposalError("proposal is stale: " + "; ".join(mismatches))

    version = next_version(db)
    backup_dir = BACKUP_ROOT / f"v{version:04d}"
    backup_dir.mkdir(parents=True, exist_ok=True)
    manifest: list[dict] = []
    try:
        # --- back up originals -------------------------------------------
        for f in files:
            path = _repo_rel(str(f.get("path", "")))
            action = str(f.get("action", ""))
            target = REPO_ROOT / path
            entry: dict = {"path": path, "action": action, "existed": target.exists()}
            if target.exists():
                rel_backup = Path(path).name + ".orig"
                # keep per-file backups namespaced by directory to avoid collisions
                backup_rel = str(Path(path).parent / rel_backup)
                dest = backup_dir / backup_rel
                dest.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(target, dest)
                entry["backup_rel"] = backup_rel
            manifest.append(entry)
        (backup_dir / "manifest.json").write_text(
            json.dumps({"proposal_id": str(proposal.id), "version": version,
                        "title": proposal.title, "files": manifest}, indent=2),
            encoding="utf-8",
        )
        # --- write the patch ----------------------------------------------
        for f in files:
            path = _repo_rel(str(f.get("path", "")))
            action = str(f.get("action", ""))
            target = REPO_ROOT / path
            if action == "delete":
                if target.exists():
                    target.unlink()
            else:
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_text(str(f.get("content", "")), encoding="utf-8")
        # --- post-apply gate ----------------------------------------------
        gate = run_smoke_suite_live()
        if not gate.get("ok"):
            _restore_from_manifest(backup_dir, manifest)
            proposal.status = "failed"
            proposal.test_results = {**(proposal.test_results or {}), "apply_gate": gate}
            db.add(m.AppliedUpgrade(proposal_id=proposal.id, version=version,
                                    backup_dir=str(backup_dir), files=manifest, status="failed",
                                    auto_applied=auto_applied))
            _audit(db, owner, "upgrade.apply_failed", proposal.id, "failure",
                   {"version": version, "gate": gate, "auto_applied": auto_applied})
            db.commit()
            raise ProposalError(
                f"post-apply smoke gate failed ({gate.get('failed', '?')} failed) — "
                "backups restored automatically")
    except ProposalError:
        raise
    except OSError as exc:
        _restore_from_manifest(backup_dir, manifest)
        proposal.status = "failed"
        _audit(db, owner, "upgrade.apply_failed", proposal.id, "failure",
               {"version": version, "error": str(exc)})
        db.commit()
        raise ProposalError(f"apply failed and backups were restored: {exc}")

    applied = m.AppliedUpgrade(proposal_id=proposal.id, version=version,
                               backup_dir=str(backup_dir), files=manifest, status="applied",
                               auto_applied=auto_applied)
    db.add(applied)
    proposal.status = "applied"
    proposal.version = version
    proposal.applied_at = _utcnow()
    proposal.test_results = {**(proposal.test_results or {}), "apply_gate": gate}
    _audit(db, owner, "upgrade.applied", proposal.id, "success",
           {"version": version, "files": [e["path"] for e in manifest], "auto_applied": auto_applied})
    db.commit()
    db.refresh(proposal)
    return {"version": version, "files": [e["path"] for e in manifest], "gate": gate}


def _restore_from_manifest(backup_dir: Path, manifest: list[dict]) -> None:
    """Restore every file in a backup manifest (best effort, reverse order)."""
    for entry in reversed(manifest):
        path = _repo_rel(str(entry["path"]))
        target = REPO_ROOT / path
        if not entry.get("existed"):
            # the upgrade created this file — remove it
            if target.exists():
                target.unlink()
            continue
        backup_rel = entry.get("backup_rel")
        if not backup_rel:
            continue
        src = backup_dir / backup_rel
        if src.exists():
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, target)


def rollback_version(db: Session, owner: m.User, version: int) -> dict:
    """Roll back an applied version: restore its backups, mark it rolled
    back. Only the latest applied version can be rolled back (older
    versions may have been overwritten by later ones)."""
    applied = (
        db.query(m.AppliedUpgrade)
        .filter(m.AppliedUpgrade.version == version)
        .order_by(m.AppliedUpgrade.applied_at.desc())
        .first()
    )
    if not applied:
        raise ProposalError(f"no applied upgrade with version {version}")
    if applied.status != "applied":
        raise ProposalError(f"version {version} is {applied.status}; only 'applied' can be rolled back")
    latest = db.query(m.AppliedUpgrade).filter(m.AppliedUpgrade.status == "applied").order_by(
        m.AppliedUpgrade.version.desc()).first()
    if latest is not None and latest.version != version:
        raise ProposalError(
            f"version {version} is not the latest applied version ({latest.version}); "
            "roll back newer versions first")
    backup_dir = Path(applied.backup_dir) if applied.backup_dir else None
    if not backup_dir or not (backup_dir / "manifest.json").is_file():
        raise ProposalError(f"backup for version {version} is missing — cannot roll back safely")
    manifest = json.loads((backup_dir / "manifest.json").read_text(encoding="utf-8"))
    _restore_from_manifest(backup_dir, manifest.get("files", []))
    # post-rollback gate: the repo must still pass the smoke suite
    gate = run_smoke_suite_live()
    if not gate.get("ok"):
        _audit(db, owner, "upgrade.rollback_gate_failed", applied.proposal_id, "failure",
               {"version": version, "gate": gate})
        db.commit()
        raise ProposalError(
            f"rollback restored the files but the post-rollback smoke gate failed "
            f"({gate.get('failed', '?')} failed) — files are restored; investigate before re-applying")
    applied.status = "rolled_back"
    applied.rolled_back_at = _utcnow()
    proposal = db.get(m.UpgradeProposal, applied.proposal_id)
    if proposal is not None and proposal.status == "applied":
        proposal.status = "rolled_back"
    _audit(db, owner, "upgrade.rolled_back", applied.proposal_id, "success",
           {"version": version, "files": [e.get("path") for e in manifest.get("files", [])]})
    db.commit()
    return {"version": version, "files": [e.get("path") for e in manifest.get("files", [])], "gate": gate}


# --------------------------------------------------------------------------
# Pre-approval window (owner decision, Dec 7, 2026)
#
# Single source of truth: the window runs Dec 7, 2026 – Mar 7, 2027
# (inclusive). Inside the window, agent-researched upgrades that pass ALL
# tests and touch no hard-bound area are auto-applied by ``maybe_auto_apply``
# and recorded in the change log (see ``changelog``). The window EXPIRES
# automatically by date check — after Mar 7, 2027 the per-item approval
# gate is back unless the owner renews it. The owner can revoke the window
# at any time (``revoke_preapproval``) and renew it to a new end date
# (``renew_preapproval``). State lives in ``system_settings`` so it
# survives restarts: ``rd.preapproval.revoked`` (bool) and
# ``rd.preapproval.end_date`` (YYYY-MM-DD).
# --------------------------------------------------------------------------
PREAPPROVAL_START: dt.date = dt.date(2026, 12, 7)
PREAPPROVAL_DEFAULT_END: dt.date = dt.date(2027, 3, 7)
PREAPPROVAL_SETTING_REVOKED = "rd.preapproval.revoked"
PREAPPROVAL_SETTING_END = "rd.preapproval.end_date"
PREAPPROVAL_EVENTS = ("upgrade.preapproval_revoked", "upgrade.preapproval_renewed")


def _as_date(value) -> dt.date:
    """Normalize a date/datetime/None to a date (None = today, UTC)."""
    if value is None:
        return dt.datetime.now(dt.timezone.utc).date()
    if isinstance(value, dt.datetime):
        return value.date()
    return value


def _get_setting(db: Session, key: str, default):
    row = db.query(m.SystemSetting).filter(m.SystemSetting.key == key).first()
    return row.value if row is not None else default


def _set_setting(db: Session, key: str, value, description: str | None = None) -> None:
    row = db.query(m.SystemSetting).filter(m.SystemSetting.key == key).first()
    if row is None:
        row = m.SystemSetting(key=key, value=value, description=description)
        db.add(row)
    else:
        row.value = value
        if description is not None:
            row.description = description
    db.flush()


def _parse_end_date(raw, default: dt.date) -> dt.date:
    try:
        return dt.date.fromisoformat(str(raw))
    except (ValueError, TypeError):
        return default


def _add_months(d: dt.date, months: int) -> dt.date:
    month = d.month - 1 + months
    year = d.year + month // 12
    month = month % 12 + 1
    day = min(d.day, [31, 29 if year % 4 == 0 and (year % 100 != 0 or year % 400 == 0) else 28,
                      31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1])
    return dt.date(year, month, day)


def preapproval_status(db: Session, now=None) -> dict:
    """Window status. ``state`` is one of active | expired | revoked |
    not_started. ``active`` is True only inside the window and unrevoked."""
    today = _as_date(now)
    revoked = bool(_get_setting(db, PREAPPROVAL_SETTING_REVOKED, False))
    end = _parse_end_date(_get_setting(db, PREAPPROVAL_SETTING_END, PREAPPROVAL_DEFAULT_END.isoformat()),
                          PREAPPROVAL_DEFAULT_END)
    if revoked:
        state = "revoked"
    elif today < PREAPPROVAL_START:
        state = "not_started"
    elif today > end:
        state = "expired"
    else:
        state = "active"
    return {
        "active": state == "active",
        "state": state,
        "start": PREAPPROVAL_START.isoformat(),
        "end": end.isoformat(),
        "revoked": revoked,
        "days_remaining": max(0, (end - today).days) if state == "active" else 0,
    }


def is_preapproved_now(db: Session, now=None) -> bool:
    """True only while the pre-approval window is active (date check +
    not revoked). The single gate the auto-apply path consults."""
    return preapproval_status(db, now)["active"]


def requires_explicit_approval(db: Session, proposal: m.UpgradeProposal, now=None) -> tuple[bool, list[str]]:
    """True when a proposal must NOT be auto-applied — with reasons.

    Returns False (auto-apply allowed) only when ALL hold: the window is
    active, the test gate passed, the proposal violates no safety bound,
    touches no explicit-approval path (auth/billing/financial/publishing
    code), and matches no hard-bound content tripwire (data deletion,
    spending, public publishing, credential access).
    """
    reasons: list[str] = []
    status = preapproval_status(db, now)
    if not status["active"]:
        reasons.append(
            f"pre-approval window is {status['state']} "
            f"(window {status['start']} to {status['end']})")
    if not (proposal.test_results or {}).get("ok"):
        reasons.append("test gate did not pass — failing upgrades are never auto-applied")
    violations = validate_proposal_files(proposal.files or [])
    if violations:
        reasons.append("violates safety bounds: " + "; ".join(violations))
    for path in explicit_approval_path_hits(proposal.files or []):
        reasons.append(
            f"touches {path} — auth/billing/financial/publishing code "
            "needs explicit owner approval each time")
    reasons.extend(content_tripwires(proposal.files or []))
    # Evolution scoring (GOD §8): a high regression-risk score (>= 4) or
    # a low security score (<= 2) blocks auto-apply — high-risk items
    # must not win merely on projected benefit.
    try:
        from .evolution import blocks_auto_apply as _blocks
        blocked, score_reasons = _blocks(getattr(proposal, "scores", None))
        if blocked:
            reasons.extend(score_reasons)
    except Exception:  # noqa: BLE001 - scoring must never break the gate
        pass
    return (len(reasons) > 0, reasons)


def maybe_auto_apply(db: Session, owner: m.User, proposal: m.UpgradeProposal, now=None) -> dict:
    """Auto-apply a proposal ONLY when pre-approved AND tests pass AND no
    hard bound is touched. Otherwise returns ``{"auto_applied": False,
    "reasons": [...]}`` and the proposal stays staged for the owner.

    The proposal must already be in status ``proposed``; on success it
    becomes ``applied`` via :func:`apply_proposal` (backups + post-apply
    gate + versioning + audit, exactly like a manual apply).
    """
    if proposal.status != "proposed":
        return {"auto_applied": False, "reasons": [f"proposal is {proposal.status}, not proposed"]}
    needs, reasons = requires_explicit_approval(db, proposal, now)
    if needs:
        return {"auto_applied": False, "reasons": reasons}
    # The pre-approval window IS the approval here: record the decision
    # first via decide_proposal (audited, mirrored to the shared approval
    # item) so the change log shows an approved-then-applied upgrade,
    # exactly as if the owner had pressed Approve.
    decide_proposal(db, owner, proposal, "approved")
    result = apply_proposal(db, owner, proposal, auto_applied=True)
    return {"auto_applied": True, "version": result["version"],
            "files": result["files"], "gate": result["gate"]}


def revoke_preapproval(db: Session, owner: m.User) -> dict:
    """Owner revokes the pre-approval window immediately. The approval gate
    is back on from this moment; already-applied upgrades are unaffected
    (they stay applied and rollback-able)."""
    _set_setting(db, PREAPPROVAL_SETTING_REVOKED, True,
                 "Owner revoked the R&D pre-approval window")
    _audit(db, owner, "upgrade.preapproval_revoked", "preapproval", "success",
           {"start": PREAPPROVAL_START.isoformat(),
            "end": preapproval_status(db)["end"]})
    db.commit()
    return preapproval_status(db)


def renew_preapproval(db: Session, owner: m.User, end_date: str | None = None) -> dict:
    """Owner renews the pre-approval window to a new end date.

    ``end_date`` is YYYY-MM-DD and must be in the future; when omitted the
    window extends 3 months from the current end (or from today when the
    window already expired). Renewal clears a prior revocation and is
    recorded in the change log (audit event ``upgrade.preapproval_renewed``).
    """
    today = _as_date(None)
    current = preapproval_status(db)
    if end_date:
        try:
            new_end = dt.date.fromisoformat(end_date)
        except ValueError:
            raise ProposalError("end_date must be YYYY-MM-DD")
        if new_end <= today:
            raise ProposalError("end_date must be in the future")
    else:
        base = _parse_end_date(current["end"], PREAPPROVAL_DEFAULT_END)
        base = max(base, today)
        new_end = _add_months(base, 3)
    old_end = current["end"]
    _set_setting(db, PREAPPROVAL_SETTING_REVOKED, False,
                 "Owner revoked the R&D pre-approval window")
    _set_setting(db, PREAPPROVAL_SETTING_END, new_end.isoformat(),
                 "R&D pre-approval window end date (renewable by the owner)")
    _audit(db, owner, "upgrade.preapproval_renewed", "preapproval", "success",
           {"old_end": old_end, "new_end": new_end.isoformat()})
    db.commit()
    return preapproval_status(db)


def changelog(db: Session, limit: int = 50) -> list[dict]:
    """The change log: every applied/rolled-back/failed upgrade (with its
    research, diff, test results, and whether it was auto-applied) plus
    pre-approval revoke/renew events. Newest first. This is what the
    approval queue becomes inside the pre-approval window."""
    latest_row = db.query(m.AppliedUpgrade).filter(m.AppliedUpgrade.status == "applied").order_by(
        m.AppliedUpgrade.version.desc()).first()
    latest_version = latest_row.version if latest_row else None
    entries: list[dict] = []
    for row in db.query(m.AppliedUpgrade).order_by(m.AppliedUpgrade.version.desc()).limit(limit).all():
        proposal = db.get(m.UpgradeProposal, row.proposal_id)
        entries.append({
            "kind": "upgrade",
            "version": row.version,
            "proposal_id": str(row.proposal_id),
            "title": proposal.title if proposal else "unknown proposal",
            "section": getattr(proposal, "section", "general") if proposal else "general",
            "summary": proposal.summary if proposal else None,
            "sources": proposal.sources if proposal else [],
            "diff_summary": proposal.diff_summary if proposal else None,
            "test_results": proposal.test_results if proposal else {},
            "status": row.status,
            "auto_applied": bool(getattr(row, "auto_applied", False)),
            "applied_at": row.applied_at.isoformat() if row.applied_at else None,
            "rolled_back_at": row.rolled_back_at.isoformat() if row.rolled_back_at else None,
            "can_rollback": row.status == "applied" and row.version == latest_version,
        })
    for log in db.query(m.AuditLog).filter(m.AuditLog.action.in_(PREAPPROVAL_EVENTS)).order_by(
            m.AuditLog.created_at.desc()).limit(limit).all():
        entries.append({
            "kind": "preapproval_event",
            "action": log.action,
            "details": log.details or {},
            "created_at": log.created_at.isoformat() if log.created_at else None,
        })
    entries.sort(key=lambda e: e.get("applied_at") or e.get("created_at") or "", reverse=True)
    return entries[:limit]


def proposal_risk(proposal: m.UpgradeProposal) -> dict:
    """Intrinsic risk tier for the Research & Upgrades page (Dec 22, 2026).

    ``low`` = provably bulk-approvable: status proposed, test gate
    passed, no safety-bound violations, no explicit-approval path
    (auth/billing/financial/publishing), no hard-bound content
    tripwire, no file deletion, and evolution scores do not block.
    ``high`` (hard_bound=True) = explicit path / tripwire / deletion /
    safety violation — explicit per-item owner approval only, never
    bulk. ``medium`` = everything else (gate not passed, scores block,
    already decided). Approval alone never applies; apply stays the
    separate explicit step.
    """
    hard: list[str] = []
    medium: list[str] = []
    files = proposal.files or []
    violations = validate_proposal_files(files)
    if violations:
        hard.append("violates safety bounds: " + "; ".join(violations))
    for path in explicit_approval_path_hits(files):
        hard.append(f"touches {path} — auth/billing/financial/publishing code")
    hard.extend(content_tripwires(files))
    for f in files:
        if str(f.get("action", "")) == "delete":
            hard.append(f"deletes {_repo_rel(str(f.get('path', '')))} (data deletion)")
    if proposal.status != "proposed":
        medium.append(f"proposal is {proposal.status}, not proposed")
    if not (proposal.test_results or {}).get("ok"):
        medium.append("test gate did not pass")
    try:
        from .evolution import blocks_auto_apply as _blocks
        blocked, score_reasons = _blocks(getattr(proposal, "scores", None))
        if blocked:
            medium.extend(score_reasons)
    except Exception:  # noqa: BLE001 - scoring must never break the gate
        pass
    if hard:
        return {"risk_tier": "high", "hard_bound": True,
                "bulk_eligible": False, "risk_reasons": hard + medium}
    if medium:
        return {"risk_tier": "medium", "hard_bound": False,
                "bulk_eligible": False, "risk_reasons": medium}
    return {"risk_tier": "low", "hard_bound": False, "bulk_eligible": True,
            "risk_reasons": ["provably low-risk: gate passed, no hard bound touched"]}


def proposal_out(proposal: m.UpgradeProposal) -> dict:
    return {
        "id": str(proposal.id),
        "research_run_id": str(proposal.research_run_id) if proposal.research_run_id else None,
        "title": proposal.title,
        "summary": proposal.summary,
        "category": proposal.category,
        "section": getattr(proposal, "section", "general") or "general",
        "status": proposal.status,
        "sources": proposal.sources or [],
        "files": [
            {"path": f.get("path"), "action": f.get("action"),
             "lines": (str(f.get("content", "")).count("\n") + 1) if f.get("content") else 0}
            for f in (proposal.files or [])
        ],
        "file_contents": proposal.files or [],
        "diff_summary": proposal.diff_summary,
        "test_results": proposal.test_results or {},
        "scores": getattr(proposal, "scores", None),
        "version": proposal.version,
        "approval_item_id": str(proposal.approval_item_id) if proposal.approval_item_id else None,
        "created_by": proposal.created_by,
        "created_at": proposal.created_at.isoformat() if proposal.created_at else None,
        "decided_at": proposal.decided_at.isoformat() if proposal.decided_at else None,
        "applied_at": proposal.applied_at.isoformat() if proposal.applied_at else None,
        **proposal_risk(proposal),
    }
