"""Brain Core coding engines (2-4) + shared verification.

THE VERIFICATION RULE (shared by all ten subsystems): no code is
"working" without a passing verification run. Every engine run records
method, iterations, test results, verification status, artifacts and
honest limits — and ``verification`` is ``"verified-green"`` ONLY when
a real check passed:

- Python: ``py_compile`` (real syntax check, always available).
- TS/TSX: ``tsc --noEmit`` via node when the web project's TypeScript
  is available (real type check), else the TypeScript parser
  (``transpileModule`` — real syntax check), else a structural check
  that can only ever yield ``"unverified"`` — never a fake green.
- Tests: a real test run (pytest when installed, else a builtin runner
  that imports the test module and calls every ``test_*`` function).
  A run that cannot execute its tests reports ``"unverified"`` with the
  reason — never a pass it did not earn.

Engines:
 2 ``template``    — deterministic parameterized generation from
                     verified templates. Zero-key, works offline.
 3 ``multiagent``  — planner → architect → coder → reviewer → tester
                     over the model gateway (LangGraph workforce +
                     critic loop). Model-key-gated: Gemini free tier
                     first via KeyForge availability. With no key it
                     returns ``status: "needs_setup"`` and the Brain
                     Core routes to Engine 1 instead of faking output.
 4 ``tdd_repair``  — generate → run tests → diagnose → patch → re-test
                     until green or the attempt/budget cap (default 5
                     iterations), built on the Self-Repair Engine.
                     ``"verified-green"`` ONLY when tests actually pass.
"""
from __future__ import annotations

import datetime as dt
import os
import re
import shutil
import subprocess
import sys
import tempfile
import textwrap
import traceback
import uuid
from pathlib import Path

from sqlalchemy.orm import Session

import db_models as m

from . import agents, gateway, motherboard, self_repair as sr
from . import upgrade_proposals as up

_THIS_DIR = Path(__file__).resolve().parent
API_DIR = _THIS_DIR.parent
REPO_ROOT = API_DIR.parent.parent
WEB_DIR = REPO_ROOT / "apps" / "web"
TSC_BIN = WEB_DIR / "node_modules" / ".bin" / "tsc"
TS_LIB = WEB_DIR / "node_modules" / "typescript"

MAX_TDD_ITERATIONS = 5

# --------------------------------------------------------------------------
# Verification helpers
# --------------------------------------------------------------------------


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def verify_python_source(code: str, filename: str = "module.py") -> dict:
    """Real syntax check via py_compile. Returns {passed, method, detail}."""
    with tempfile.TemporaryDirectory(prefix="brain-py-") as tmp:
        path = Path(tmp) / filename
        path.write_text(code, encoding="utf-8")
        proc = subprocess.run(
            [sys.executable, "-m", "py_compile", str(path)],
            capture_output=True, text=True, timeout=60,
        )
    if proc.returncode == 0:
        return {"passed": True, "method": "py_compile", "detail": "py_compile passed"}
    err = (proc.stderr or "").strip().splitlines()
    return {"passed": False, "method": "py_compile",
            "detail": "py_compile failed: " + " | ".join(err[-3:])}


def _structural_check(code: str, language: str) -> dict:
    """Last-resort check: balanced delimiters + required tokens. Can only
    ever yield a pass of the *structural* kind — callers must label the
    artifact ``unverified`` when this is the method used."""
    pairs = {"(": ")", "[": "]", "{": "}"}
    stack: list[str] = []
    for ch in code:
        if ch in pairs:
            stack.append(ch)
        elif ch in pairs.values():
            if not stack or pairs[stack[-1]] != ch:
                return {"passed": False, "method": "structural",
                        "detail": f"unbalanced delimiter near '{ch}'"}
            stack.pop()
    if stack:
        return {"passed": False, "method": "structural",
                "detail": f"unclosed delimiter(s): {''.join(stack)}"}
    return {"passed": True, "method": "structural",
            "detail": "balanced delimiters only — not a real type/syntax check"}


def verify_ts_source(code: str, filename: str = "component.tsx") -> dict:
    """TS/TSX check: tsc --noEmit (real type check) when the web
    project's TypeScript exists, else transpileModule (real syntax
    check), else a structural check (never green)."""
    if TSC_BIN.is_file():
        tmpdir = WEB_DIR / f".brain-verify-{uuid.uuid4().hex[:12]}"
        try:
            tmpdir.mkdir(parents=True, exist_ok=True)
            target = tmpdir / filename
            target.write_text(code, encoding="utf-8")
            proc = subprocess.run(
                [str(TSC_BIN), "--noEmit", "--jsx", "react-jsx",
                 "--esModuleInterop", "--skipLibCheck", "--module", "esnext",
                 "--moduleResolution", "bundler", "--target", "es2020",
                 "--strict", "false", str(target)],
                cwd=str(WEB_DIR), capture_output=True, text=True, timeout=120,
            )
            if proc.returncode == 0:
                return {"passed": True, "method": "tsc --noEmit",
                        "detail": "tsc --noEmit passed"}
            out = ((proc.stdout or "") + (proc.stderr or "")).strip().splitlines()
            return {"passed": False, "method": "tsc --noEmit",
                    "detail": "tsc failed: " + " | ".join(out[-3:])}
        except (subprocess.TimeoutExpired, OSError) as exc:
            return {"passed": False, "method": "tsc --noEmit",
                    "detail": f"tsc could not run: {exc}"}
        finally:
            shutil.rmtree(tmpdir, ignore_errors=True)
    if (TS_LIB / "lib" / "typescript.js").is_file():
        script = (
            "const ts=require('typescript');"
            "const src=require('fs').readFileSync(process.argv[1],'utf8');"
            "const out=ts.transpileModule(src,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX},reportDiagnostics:true});"
            "const errs=(out.diagnostics||[]).filter(d=>d.category===ts.DiagnosticCategory.Error);"
            "if(errs.length){console.log(errs.map(e=>ts.flattenDiagnosticMessageText(e.messageText,' ')).join(' | '));process.exit(1);}"
        )
        with tempfile.TemporaryDirectory(prefix="brain-ts-") as tmp:
            src = Path(tmp) / filename
            src.write_text(code, encoding="utf-8")
            proc = subprocess.run(
                ["node", "-e", script, str(src)],
                capture_output=True, text=True, timeout=60,
            )
        if proc.returncode == 0:
            return {"passed": True, "method": "typescript transpileModule (syntax only)",
                    "detail": "TS parser check passed (syntax only, no type check)"}
        return {"passed": False, "method": "typescript transpileModule (syntax only)",
                "detail": "TS parse failed: " + (proc.stdout or proc.stderr or "").strip()[:500]}
    result = _structural_check(code, "typescript")
    result["detail"] += " — node/TypeScript unavailable, so this is not a real check"
    return result


def verify_source(code: str, language: str, filename: str) -> dict:
    """Dispatch by language. Returns {passed, method, detail}."""
    if language in ("python", "py"):
        return verify_python_source(code, filename)
    if language in ("typescript", "tsx", "ts", "javascript", "jsx", "js"):
        return verify_ts_source(code, filename)
    if language == "json":
        import json

        try:
            json.loads(code)
        except ValueError as exc:
            return {"passed": False, "method": "json.parse", "detail": f"invalid JSON: {exc}"}
        return {"passed": True, "method": "json.parse", "detail": "valid JSON"}
    result = _structural_check(code, language)
    return result


# --------------------------------------------------------------------------
# Test running (pytest when installed, else a builtin runner)
# --------------------------------------------------------------------------


def _parse_pytest_verbose(output: str) -> list[dict]:
    """Parse ``pytest -v`` lines like ``test_x.py::test_y PASSED``."""
    tests: list[dict] = []
    for line in output.splitlines():
        match = re.match(r"^(\S+::\S+)\s+(PASSED|FAILED|ERROR|SKIPPED)", line.strip())
        if match:
            name, verdict = match.groups()
            tests.append({"name": name, "passed": verdict == "PASSED",
                          "detail": verdict.lower()})
    return tests


def _run_builtin_tests(code: str, tests_code: str) -> dict:
    """No-pytest fallback: import the solution + test modules in-process
    and call every ``test_*`` function, catching failures. Real execution,
    honestly labelled ``builtin-runner``."""
    with tempfile.TemporaryDirectory(prefix="brain-test-") as tmp:
        sys.path.insert(0, tmp)
        try:
            (Path(tmp) / "solution.py").write_text(code, encoding="utf-8")
            (Path(tmp) / "test_solution.py").write_text(tests_code, encoding="utf-8")
            import importlib

            test_mod = importlib.import_module("test_solution")
            importlib.reload(test_mod)
            results: list[dict] = []
            for name in sorted(dir(test_mod)):
                if not name.startswith("test_"):
                    continue
                fn = getattr(test_mod, name)
                if not callable(fn):
                    continue
                try:
                    fn()
                    results.append({"name": f"test_solution.py::{name}",
                                    "passed": True, "detail": "passed"})
                except Exception:  # noqa: BLE001 - test failures are data
                    results.append({"name": f"test_solution.py::{name}",
                                    "passed": False,
                                    "detail": traceback.format_exc(limit=3).strip().splitlines()[-1]})
            return {"tests": results, "passed": bool(results) and all(t["passed"] for t in results),
                    "method": "builtin-runner", "output_tail": ""}
        except Exception as exc:  # noqa: BLE001 - import/setup failure is a test failure
            return {"tests": [{"name": "test_solution.py::collection", "passed": False,
                               "detail": f"collection failed: {exc}"}],
                    "passed": False, "method": "builtin-runner", "output_tail": str(exc)}
        finally:
            sys.path.remove(tmp)
            for mod in ("solution", "test_solution"):
                sys.modules.pop(mod, None)


def run_pytest(code: str, tests_code: str) -> dict:
    """Run ``tests_code`` against ``code`` (written as solution.py).
    Returns {tests, passed, method, output_tail} — a real execution."""
    with tempfile.TemporaryDirectory(prefix="brain-test-") as tmp:
        (Path(tmp) / "solution.py").write_text(code, encoding="utf-8")
        (Path(tmp) / "test_solution.py").write_text(tests_code, encoding="utf-8")
        proc = subprocess.run(
            [sys.executable, "-m", "pytest", "-v", "test_solution.py"],
            cwd=tmp, capture_output=True, text=True, timeout=120,
        )
        output = (proc.stdout or "") + (proc.stderr or "")
        if "No module named pytest" in output:
            return _run_builtin_tests(code, tests_code)
        tests = _parse_pytest_verbose(output)
        if not tests:
            return {"tests": [{"name": "test_solution.py::collection", "passed": False,
                               "detail": "pytest produced no test results: " + output.strip()[-300:]}],
                    "passed": False, "method": "pytest",
                    "output_tail": "\n".join(output.strip().splitlines()[-15:])}
        return {"tests": tests,
                "passed": all(t["passed"] for t in tests),
                "method": "pytest",
                "output_tail": "\n".join(output.strip().splitlines()[-15:])}


# --------------------------------------------------------------------------
# Registry + key availability
# --------------------------------------------------------------------------

ENGINES: list[dict] = [
    {"id": "template", "number": 2, "name": "Template / Scaffold Synthesis",
     "method": "deterministic parameterized generation from verified templates; zero-key, works offline",
     "key_required": None},
    {"id": "multiagent", "number": 3, "name": "Multi-Agent Coding Pipeline",
     "method": "planner→architect→coder→reviewer→tester over the model gateway (LangGraph workforce + critic loop)",
     "key_required": "GEMINI_API_KEY"},
    {"id": "tdd_repair", "number": 4, "name": "Test-Driven Self-Repair Loop",
     "method": "generate→test→diagnose→patch→re-test until green or 5-iteration cap (Self-Repair Engine + eval gates)",
     "key_required": None},
]

#: Free-tier model key the multi-agent engine needs, and where to get it.
#: (Dec 10, 2026: Groq dropped per owner direction — Gemini is the key now.)
GEMINI_KEY_SETUP = (
    "Set GEMINI_API_KEY (free tier, no card) — get one at "
    "https://aistudio.google.com — or add it in KeyForge "
    "(/v1/keyforge → google_ai → Add credential, then Test). Gemini's free tier "
    "serves gemini-2.5-flash with up to 1M-token context and no card."
)


def keyforge_available(db: Session, provider: str) -> bool:
    """True only when KeyForge records the integration as test_passed or
    enabled — i.e. after a REAL successful call (never merely because a
    secret exists)."""
    row = (db.query(m.Integration)
           .filter(m.Integration.provider == provider).first())
    return bool(row is not None and row.status in ("test_passed", "enabled"))


def gemini_key_present(db: Session) -> bool:
    """Gemini free-tier key present: env var set, or a KeyForge google_ai
    integration that passed a real test. Answered by the motherboard
    (the one provider registry) — no direct adapter use here.
    (Dec 10, 2026: replaced ``groq_key_present`` — Groq dropped per
    owner direction.)"""
    return motherboard.provider_configured(db, "gemini")


def record_verification(db: Session, subject_type: str, subject_id: str,
                        result: str, detail: str | None = None) -> m.BrainVerification:
    """Write the latest REAL verification result for an engine/core.
    Only called after a real check ran."""
    row = m.BrainVerification(subject_type=subject_type, subject_id=subject_id,
                              result=result, detail=detail)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def last_verification(db: Session, subject_type: str, subject_id: str) -> dict | None:
    """Latest real verification for a subject, or None (never verified)."""
    row = (db.query(m.BrainVerification)
           .filter(m.BrainVerification.subject_type == subject_type,
                   m.BrainVerification.subject_id == subject_id)
           .order_by(m.BrainVerification.verified_at.desc()).first())
    if row is None:
        return None
    return {"result": row.result, "at": row.verified_at.isoformat() if row.verified_at else None}


def engine_status(db: Session) -> list[dict]:
    """Roster status for the three engines. ``key_present`` is honest
    (env var or a KeyForge test-pass); ``last_verification`` is null
    until a real run happens."""
    out: list[dict] = []
    for eng in ENGINES:
        if eng["id"] == "multiagent":
            present = gemini_key_present(db)
            status = "available" if present else "needs_setup"
            if not present:
                last = last_verification(db, "engine", "multiagent")
                if last and last["result"] == "failed-with-details":
                    status = "degraded"
        else:
            present, status = True, "available"
        out.append({
            "id": eng["id"], "number": eng["number"], "name": eng["name"],
            "method": eng["method"], "status": status,
            "key_required": eng["key_required"], "key_present": present,
            "last_verification": last_verification(db, "engine", eng["id"]),
        })
    return out


# --------------------------------------------------------------------------
# ENGINE 2 — Template / Scaffold Synthesis
# --------------------------------------------------------------------------

def _slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug or "brain"


def _extract_slug(prompt: str) -> str:
    """Name for the scaffold: 'for X' / 'called X' / 'named X' wins,
    else the first meaningful words of the prompt."""
    low = prompt.lower()
    match = re.search(r"(?:for|called|named|about)\s+([a-z0-9][a-z0-9\-_ ]{1,40})", low)
    if match:
        words = match.group(1).strip().split()
        words = [w for w in words if w not in ("a", "an", "the", "new", "simple")]
        if words:
            return _slugify(" ".join(words[:3]))
    words = [w for w in re.findall(r"[a-z]{3,}", low)
             if w not in ("build", "create", "make", "generate", "write", "please",
                          "route", "page", "component", "model", "studio", "with", "that")]
    return _slugify(" ".join(words[:3])) or "brain"


def _pascal(slug: str) -> str:
    return "".join(w.capitalize() for w in slug.split("-") if w) or "Brain"


def _template_kind(prompt: str) -> str:
    low = prompt.lower()
    if "studio" in low:
        return "studio_job"
    if "model" in low or "table" in low or "database" in low:
        return "db_model"
    if "page" in low:
        return "page"
    if "component" in low:
        return "component"
    return "api_route"


def _template_api_route(slug: str, name: str) -> str:
    return f'''"""<{name}> router — scaffold generated by the Brain Core template
engine (deterministic, zero-key). Wire to real data next; this scaffold
is a verified starting point, not a finished feature."""

from fastapi import APIRouter

router = APIRouter(prefix="/v1/{slug}", tags=["{slug}"])


@router.get("")
def list_{slug.replace("-", "_")}():
    """List {slug} items (scaffold — no data wired yet)."""
    return {{"items": [], "note": "Scaffold — no data wired yet."}}


@router.get("/health")
def {slug.replace("-", "_")}_health():
    """Scaffold health check."""
    return {{"status": "ok", "scaffold": "{slug}"}}
'''


def _template_page(slug: str, name: str) -> str:
    return f'''export default function {name}Page() {{
  return (
    <main>
      <h1>{name}</h1>
      <p>Scaffold page generated by the Brain Core template engine.</p>
    </main>
  );
}}
'''


def _template_component(slug: str, name: str) -> str:
    return f'''type {name}Props = {{
  title?: string;
}};

export default function {name}({{ title = "{name}" }}: {name}Props) {{
  return (
    <section>
      <h2>{{title}}</h2>
      <p>Scaffold component generated by the Brain Core template engine.</p>
    </section>
  );
}}
'''


def _template_db_model(slug: str, name: str) -> str:
    table = slug.replace("-", "_")
    return f'''"""{name} model — scaffold generated by the Brain Core template
engine (deterministic, zero-key). Register it in db_models and add a
migration before using it in production."""

import uuid
from datetime import datetime

from sqlalchemy import DateTime, String, Text
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from db_models.base import Base, utcnow


class {name}(Base):
    """Scaffold model for {slug}."""

    __tablename__ = "{table}"

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    detail: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
'''


def _template_studio_job(slug: str, name: str) -> str:
    fn = slug.replace("-", "_")
    return f'''"""{name} studio job — scaffold generated by the Brain Core template
engine (deterministic, zero-key). A job runner skeleton: fill in the
real generation step, keep the honest stub label until a provider is
connected."""

from __future__ import annotations


def run_{fn}_job(prompt: str) -> dict:
    """Run one {slug} studio job (scaffold — no real generation yet)."""
    return {{
        "studio": "{slug}",
        "prompt": prompt,
        "status": "stub",
        "note": "Scaffold job — no real provider is connected yet.",
    }}
'''


_TEMPLATE_RENDERERS = {
    "api_route": (_template_api_route, "python", "router.py"),
    "page": (_template_page, "typescript", "page.tsx"),
    "component": (_template_component, "typescript", "component.tsx"),
    "db_model": (_template_db_model, "python", "model.py"),
    "studio_job": (_template_studio_job, "python", "studio_job.py"),
}

#: scope=app artifact paths (repo-relative; reach the repo only through
#: Code Factory staging + owner approval). scope=project paths are
#: project-relative and returned as the user's own project files.
_APP_PATHS = {
    "api_route": "apps/api/routers/{slug}.py",
    "page": "apps/web/app/{slug}/page.tsx",
    "component": "apps/web/components/{name}.tsx",
    "db_model": "packages/db/db_models/{slug}.py",
    "studio_job": "apps/api/core/studio_{slug}.py",
}


def template_artifacts(prompt: str, scope: str = "project") -> list[dict]:
    """Render the template for a prompt. Returns artifact dicts
    (path, language, content) — verification happens in the runner."""
    kind = _template_kind(prompt)
    slug = _extract_slug(prompt)
    name = _pascal(slug)
    render, language, _ = _TEMPLATE_RENDERERS[kind]
    content = render(slug, name)
    if scope == "app":
        path = _APP_PATHS[kind].format(slug=slug, name=name)
    else:
        path = f"project/{slug}/{_TEMPLATE_RENDERERS[kind][2]}"
    return [{"path": path, "language": language, "content": content,
             "kind": kind, "slug": slug}]


def run_template_engine(db: Session, user: m.User, task: m.BrainTask,
                        prompt: str, scope: str, run: m.BrainEngineRun) -> dict:
    """ENGINE 2 (id ``template``): deterministic, zero-key. Every output
    is verified by a real syntax check; scope=app paths are validated
    against the Code Factory denylist before anything is staged."""
    artifacts = template_artifacts(prompt, scope)
    tests: list[dict] = []
    all_ok = True
    for art in artifacts:
        if scope == "app":
            violations = up.path_violations(art["path"])
            if violations:
                tests.append({"name": f"denylist:{art['path']}", "passed": False,
                              "detail": "; ".join(violations)})
                art["verification"] = "failed-with-details"
                art["verification_method"] = "denylist"
                all_ok = False
                continue
        check = verify_source(art["content"], art["language"], art["path"].rsplit("/", 1)[-1])
        tests.append({"name": f"{check['method']}:{art['path']}", "passed": check["passed"],
                      "detail": check["detail"]})
        # A structural-only check can never earn a green label.
        if check["passed"] and check["method"] == "structural":
            art["verification"] = "unverified"
        else:
            art["verification"] = "verified-green" if check["passed"] else "failed-with-details"
        art["verification_method"] = check["method"]
        all_ok = all_ok and check["passed"] and check["method"] != "structural"
    verification = "verified-green" if all_ok else (
        "failed-with-details" if any(not t["passed"] for t in tests) else "unverified")
    record_verification(db, "engine", "template", verification,
                        f"template {artifacts[0]['kind']} for '{prompt[:80]}'")
    return {
        "status": "completed" if verification != "failed-with-details" else "failed",
        "verification": verification,
        "tests": tests,
        "cost_cents": 0,
        "artifacts": artifacts,
        "detail": {
            "method": "deterministic parameterized generation from verified templates",
            "template_kind": artifacts[0]["kind"],
            "note": "Zero-key, works offline. Syntax-checked; no model was called.",
        },
    }


# --------------------------------------------------------------------------
# ENGINE 3 — Multi-Agent Coding Pipeline
# --------------------------------------------------------------------------

def _extract_code_blocks(text: str) -> list[dict]:
    """Fenced code blocks from model output: [{language, content}]."""
    blocks: list[dict] = []
    for match in re.finditer(r"```(\w+)?\n(.*?)```", text or "", re.DOTALL):
        lang = (match.group(1) or "").strip().lower()
        content = match.group(2).strip("\n")
        if content.strip():
            blocks.append({"language": lang or "text", "content": content})
    return blocks


def run_multiagent_engine(db: Session, user: m.User, task: m.BrainTask,
                          prompt: str, scope: str, run: m.BrainEngineRun) -> dict:
    """ENGINE 3 (id ``multiagent``): planner → architect → coder →
    reviewer → tester over the model gateway, reusing the LangGraph
    workforce (``core/agents.py``) + critic loop.

    Key-gated: with no Gemini key it returns ``needs_setup`` (never a
    fake) and the Brain Core falls back to Engine 1. If the gateway
    falls back to a labelled stub despite a key, the run fails honestly
    — stub output is never presented as model output.
    """
    if not gemini_key_present(db):
        record_verification(db, "engine", "multiagent", "needs_setup",
                            "no Gemini key configured")
        return {
            "status": "needs_setup",
            "verification": "needs_setup",
            "tests": [],
            "cost_cents": 0,
            "artifacts": [],
            "detail": {
                "missing_key": "GEMINI_API_KEY",
                "key_required": "GEMINI_API_KEY",
                "next_step": GEMINI_KEY_SETUP,
                "keyforge_step": "KeyForge → google_ai → Add credential → Test (a real successful call marks it available)",
                "fallback": "template",
                "note": "No model output was fabricated; the Brain Core routes this task to the template engine instead.",
            },
        }
    roles: list[dict] = []
    cost_cents = 0
    try:
        # Architect step: structure the build (gateway plan call).
        arch = gateway.route_job(db, user, job_type="plan", tier="standard",
                                 prompt=f"Design the module/file structure for this coding task: {prompt}\n\nList files and what each contains. Be concrete.")
        roles.append({"role": "architect", "provider": arch.get("provider"),
                      "model": arch.get("model"), "stub": bool(arch.get("stub")),
                      "cost_cents": arch.get("cost_cents", 0)})
        cost_cents += arch.get("cost_cents", 0) or 0
        if arch.get("stub"):
            raise RuntimeError("gateway fell back to a labelled stub for the architect step — no real model call happened")

        # Workforce: planner → writer (coder) → critic (reviewer) → editor.
        job = agents.run_agent_job(db, user, task=prompt, department="code", max_attempts=3)
        eval_report = job.get("eval_report") or {}
        roles.append({"role": "workforce", "agent_run_id": job.get("id"),
                      "attempts": job.get("attempts"), "best_score": job.get("best_score"),
                      "stub": bool(eval_report.get("stub", True)),
                      "cost_cents": 0})
        if eval_report.get("stub"):
            raise RuntimeError("workforce returned labelled stub output — no real model call happened")
        draft = ((job.get("result") or {}).get("draft") or "")
        blocks = _extract_code_blocks(draft)
        if not blocks:
            # The workforce draft is prose, not code — record it honestly
            # as an unverified text artifact, never as working code.
            record_verification(db, "engine", "multiagent", "unverified",
                                "workforce draft contained no fenced code blocks")
            return {
                "status": "completed", "verification": "unverified", "tests": [],
                "cost_cents": cost_cents, "artifacts": [],
                "detail": {
                    "roles": roles,
                    "workforce_eval": eval_report,
                    "note": "The model answered in prose with no fenced code — nothing is claimed as working code.",
                    "draft_preview": draft[:500],
                },
            }
        # Reviewer + tester steps: critic score is the review; the tester
        # step asks the gateway for tests for the generated code.
        code_block = blocks[0]
        language = code_block["language"]
        code = code_block["content"]
        tester = gateway.route_job(db, user, job_type="code", tier="standard",
                                   prompt=f"Write pytest tests for this code. Return tests in one fenced python block.\n\nCode:\n```{language}\n{code}\n```")
        roles.append({"role": "tester", "provider": tester.get("provider"),
                      "model": tester.get("model"), "stub": bool(tester.get("stub")),
                      "cost_cents": tester.get("cost_cents", 0)})
        cost_cents += tester.get("cost_cents", 0) or 0
        if tester.get("stub"):
            raise RuntimeError("gateway fell back to a labelled stub for the tester step — no real model call happened")
        test_blocks = _extract_code_blocks(tester.get("output") or "")
        tests: list[dict] = []
        check = verify_source(code, language, template_artifacts(prompt, scope)[0]["path"].rsplit("/", 1)[-1])
        tests.append({"name": f"{check['method']}:code", "passed": check["passed"],
                      "detail": check["detail"]})
        test_run = None
        if test_blocks and language in ("python", "py"):
            test_run = run_pytest(code, test_blocks[0]["content"])
            tests.extend(test_run["tests"])
        artifacts = template_artifacts(prompt, scope)
        artifacts[0]["content"] = code
        artifacts[0]["language"] = language
        if check["passed"] and check["method"] == "structural":
            artifacts[0]["verification"] = "unverified"
        else:
            artifacts[0]["verification"] = "verified-green" if check["passed"] else "failed-with-details"
        artifacts[0]["verification_method"] = check["method"]
        if test_run is not None:
            verification = "verified-green" if (check["passed"] and test_run["passed"]) else "failed-with-details"
        else:
            # Syntax-checked by a real model, but no test run exists:
            # honest label is unverified, never green.
            verification = "unverified" if check["passed"] else "failed-with-details"
        record_verification(db, "engine", "multiagent", verification,
                            f"multi-agent pipeline for '{prompt[:80]}'")
        return {
            "status": "completed" if verification != "failed-with-details" else "failed",
            "verification": verification, "tests": tests, "cost_cents": cost_cents,
            "artifacts": artifacts,
            "detail": {
                "roles": roles,
                "workforce_eval": eval_report,
                "test_method": (test_run or {}).get("method"),
                "note": ("Real model generation via the gateway. Green only because "
                         "syntax + tests passed." if verification == "verified-green" else
                         "Model output was produced but did not earn a green verification."),
            },
        }
    except Exception as exc:  # noqa: BLE001 - engine failures are data, not crashes
        record_verification(db, "engine", "multiagent", "failed-with-details", str(exc)[:500])
        return {
            "status": "failed", "verification": "failed-with-details",
            "tests": [], "cost_cents": cost_cents, "artifacts": [],
            "detail": {"roles": roles, "error": str(exc)[:1000],
                       "note": "Multi-agent pipeline failed; nothing was fabricated."},
        }


# --------------------------------------------------------------------------
# ENGINE 4 — Test-Driven Self-Repair Loop
# --------------------------------------------------------------------------

def _extract_fenced(prompt: str, *labels: str) -> list[str]:
    """All fenced blocks whose tag matches one of ``labels`` exactly.
    ``python`` and ``python:test`` are different tags — a test block is
    never mistaken for the code block."""
    wanted = {label.strip().lower() for label in labels}
    out: list[str] = []
    for match in re.finditer(r"```(\w[\w:+-]*)?\n(.*?)```", prompt or "", re.DOTALL):
        tag = (match.group(1) or "").strip().lower()
        if tag in wanted:
            out.append(match.group(2).strip("\n"))
    return out


def _diagnose(code: str, test_output: str) -> dict:
    """Diagnose a failing run from its output. Returns
    {kind, line, name, message} — the evidence the patch step uses."""
    compile_check = verify_python_source(code, "solution.py")
    if not compile_check["passed"]:
        detail = compile_check["detail"]
        line_no = None
        match = re.search(r"line (\d+)", detail)
        if match:
            line_no = int(match.group(1))
        kind = "SyntaxError"
        if "expected ':'" in detail:
            kind = "SyntaxError:missing-colon"
        elif "unexpected indent" in detail or "unindent" in detail:
            kind = "IndentationError"
        elif "never closed" in detail or "unmatched" in detail:
            kind = "SyntaxError:unclosed-delimiter"
        return {"kind": kind, "line": line_no, "name": None, "message": detail}
    match = re.search(r"NameError: name '(\w+)' is not defined", test_output)
    if match:
        return {"kind": "NameError", "line": None, "name": match.group(1),
                "message": f"name '{match.group(1)}' is not defined"}
    if "AssertionError" in test_output:
        tail = test_output.strip().splitlines()
        return {"kind": "AssertionError", "line": None, "name": None,
                "message": " | ".join(tail[-3:])}
    match = re.search(r"(\w+Error): (.+)", test_output)
    if match:
        return {"kind": match.group(1), "line": None, "name": None,
                "message": match.group(2)[:300]}
    return {"kind": "unknown", "line": None, "name": None,
            "message": test_output.strip().splitlines()[-1][:300] if test_output.strip() else "no output"}


def _repair_once(code: str, diagnosis: dict) -> tuple[str | None, str]:
    """One deterministic, safe repair. Returns (new_code, description)
    or (None, reason-no-safe-repair). Only repairs whose fix is
    unambiguous are attempted — anything else is reported, not guessed."""
    kind = diagnosis.get("kind", "")
    lines = code.split("\n")
    if kind == "SyntaxError:missing-colon":
        line_no = diagnosis.get("line")
        if line_no is not None and 1 <= line_no <= len(lines):
            line = lines[line_no - 1]
            stripped = line.strip()
            if re.match(r"^(def |class |if |elif |else|for |while |try|except|finally|with )", stripped) \
                    and not stripped.endswith(":"):
                lines[line_no - 1] = line + ":"
                return "\n".join(lines), f"added missing ':' at line {line_no} ({stripped[:40]})"
        # No line number in the compiler output (py_compile only shows
        # the offending line): scan for compound-statement lines that
        # lack their colon and try each in turn, accepting only one
        # that passes py_compile — the test run then validates it.
        for i, line in enumerate(lines):
            stripped = line.strip()
            if re.match(r"^(def |class |if |elif |else|for |while |try|except|finally|with )", stripped) \
                    and not stripped.endswith(":"):
                candidate = lines[:]
                candidate[i] = line + ":"
                if verify_python_source("\n".join(candidate), "solution.py")["passed"]:
                    return "\n".join(candidate), f"added missing ':' at line {i + 1} ({stripped[:40]})"
        return None, "missing-colon location could not be identified safely"
    if kind == "IndentationError":
        dedented = textwrap.dedent(code)
        if dedented != code:
            check = verify_python_source(dedented, "solution.py")
            if check["passed"]:
                return dedented, "removed uniform over-indentation (dedent)"
        return None, "indentation could not be repaired safely"
    if kind == "SyntaxError:unclosed-delimiter":
        counts = {c: code.count(c) for c in "([{"}
        closers = {c: code.count(c) for c in ")]}"}
        pairs = [("(", ")"), ("[", "]"), ("{", "}")]
        missing = "".join(close for open_, close in pairs
                          if counts[open_] - closers[close] > 0 for _ in range(counts[open_] - closers[close]))
        if missing and len(missing) <= 3:
            candidate = code.rstrip() + missing + "\n"
            if verify_python_source(candidate, "solution.py")["passed"]:
                return candidate, f"appended missing closers '{missing}'"
        return None, "unclosed delimiter could not be repaired safely"
    if kind == "NameError":
        return None, (f"no safe deterministic repair for undefined name "
                      f"'{diagnosis.get('name')}' — defining it would invent behaviour")
    if kind == "AssertionError":
        return None, ("no safe deterministic repair for a failing assertion — "
                      "the intended behaviour is not inferable from the failure")
    return None, f"no safe deterministic repair for {kind}"


def run_tdd_repair_engine(db: Session, user: m.User, task: m.BrainTask,
                          prompt: str, scope: str, run: m.BrainEngineRun) -> dict:
    """ENGINE 4 (id ``tdd_repair``): generate → run tests → diagnose →
    patch → re-test, looping until green or the 5-iteration cap.

    Input convention (in the prompt): one ```python fenced block is the
    code under repair; a ```python:test (or ```test) block is the test
    suite. With no test block, a real import smoke test is used and
    labelled as such. ``"verified-green"`` ONLY when tests actually
    pass; otherwise ``"failed"`` with exactly which tests fail and what
    was tried. Built on the Self-Repair Engine (incidents) + eval gates.
    """
    code_blocks = _extract_fenced(prompt, "python", "py")
    test_blocks = _extract_fenced(prompt, "python:test", "test", "pytest")
    if not code_blocks:
        return {
            "status": "failed", "verification": "failed-with-details",
            "tests": [], "cost_cents": 0, "artifacts": [],
            "detail": {"error": "no ```python fenced code block in the prompt — nothing to repair",
                       "note": "Supply the broken code in a ```python block and the tests in a ```python:test block."},
        }
    code = code_blocks[0]
    if test_blocks:
        tests_code = test_blocks[0]
        test_note = "tests supplied in the prompt"
    else:
        tests_code = "def test_solution_imports():\n    import solution\n"
        test_note = "no tests supplied — real import smoke test used (labelled as such)"
    iterations: list[dict] = []
    incident = None
    verification = "failed-with-details"
    status = "failed"
    all_tests: list[dict] = []
    for i in range(1, MAX_TDD_ITERATIONS + 1):
        result = run_pytest(code, tests_code)
        all_tests = result["tests"]
        entry: dict[str, object] = {"iteration": i, "tests": result["tests"],
                                    "method": result["method"]}
        if result["passed"]:
            entry["diagnosis"] = None
            entry["patch"] = None
            iterations.append(entry)
            verification, status = "verified-green", "completed"
            break
        diagnosis = _diagnose(code, result.get("output_tail", ""))
        entry["diagnosis"] = diagnosis
        if incident is None:
            try:
                incident = sr.file_incident(
                    db, source="test", title=f"TDD repair: failing tests for brain task {task.id}",
                    detail=f"First failing run: {diagnosis.get('kind')} — {diagnosis.get('message', '')[:200]}",
                    severity="low",
                    evidence={"task_id": str(task.id),
                              "failing": [t["name"] for t in all_tests if not t["passed"]]})
            except Exception:  # noqa: BLE001 - incident filing must never break the loop
                incident = None
        new_code, patch_note = _repair_once(code, diagnosis)
        entry["patch"] = patch_note
        iterations.append(entry)
        if new_code is None:
            break  # no safe repair exists — stop, do not guess
        code = new_code
    else:
        pass  # loop exhausted the cap without green
    if verification == "verified-green" and incident is not None:
        incident.status = "resolved"
        incident.resolved_at = _utcnow()
        db.commit()
    artifacts = template_artifacts(prompt, scope)
    artifacts[0]["content"] = code
    artifacts[0]["language"] = "python"
    check = verify_python_source(code, "solution.py")
    artifacts[0]["verification"] = verification if check["passed"] else "failed-with-details"
    artifacts[0]["verification_method"] = "py_compile + " + (iterations[-1].get("method") if iterations else "pytest")
    record_verification(db, "engine", "tdd_repair", verification,
                        f"tdd repair for '{prompt[:80]}' — {len(iterations)} iteration(s)")
    failing = [t for t in all_tests if not t["passed"]]
    return {
        "status": status, "verification": verification, "tests": all_tests,
        "cost_cents": 0, "artifacts": artifacts,
        "detail": {
            "iterations": iterations,
            "test_note": test_note,
            "incident_id": str(incident.id) if incident is not None else None,
            "failing_tests": [t["name"] for t in failing],
            "tried": [e.get("patch") for e in iterations if e.get("patch")],
            "note": ("Tests pass — verified green." if verification == "verified-green" else
                     f"Could not reach green in {len(iterations)} iteration(s). "
                     f"Failing: {[t['name'] for t in failing]}. "
                     "Nothing is claimed as working."),
        },
    }


# --------------------------------------------------------------------------
# Shared runner entry
# --------------------------------------------------------------------------

ENGINE_RUNNERS = {
    "template": run_template_engine,
    "multiagent": run_multiagent_engine,
    "tdd_repair": run_tdd_repair_engine,
}
