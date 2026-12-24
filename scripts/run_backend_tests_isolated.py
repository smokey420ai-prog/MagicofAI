#!/usr/bin/env python3
"""Backend suite isolation runner (v30 Phase F).

The full backend suite in ONE pytest process suffers order-dependent
shared-state failures (shared temp DB / module caches). This runner
executes each test file in its own subprocess with its own temp
DATABASE_URL + working dir, so results are deterministic per file.
It reports an honest pass/fail matrix and exits nonzero on any
failure. It never edits tests or hides failures.

Usage:
  python3 scripts/run_backend_tests_isolated.py [pattern ...]
  python3 scripts/run_backend_tests_isolated.py theater agent_org
Env: PYTEST_BIN overrides the pytest executable (default:
apps/api/.venv or .venv-api if present, else `python3 -m pytest`).
"""
from __future__ import annotations

import os
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
API = ROOT / "apps" / "api"
TESTS = API / "tests"


def pytest_cmd() -> list[str]:
    env_bin = os.environ.get("PYTEST_BIN")
    if env_bin:
        return [env_bin]
    for cand in (ROOT / ".venv-api" / "bin" / "pytest",
                 API / ".venv" / "bin" / "pytest"):
        if cand.exists():
            return [str(cand)]
    return [sys.executable, "-m", "pytest"]


def main(argv: list[str]) -> int:
    patterns = argv[1:]
    files = sorted(TESTS.glob("test_*.py"))
    if patterns:
        files = [f for f in files if any(p in f.name for p in patterns)]
    if not files:
        print("No matching test files.")
        return 2
    results: list[tuple[str, int, str]] = []
    for f in files:
        with tempfile.TemporaryDirectory(prefix="moa-test-") as td:
            env = dict(os.environ)
            env["DATABASE_URL"] = f"sqlite:///{td}/test.db"
            env["PYTHONDONTWRITEBYTECODE"] = "1"
            proc = subprocess.run(
                [*pytest_cmd(), "-q", "-p", "no:cacheprovider", str(f)],
                cwd=str(API), env=env, capture_output=True, text=True,
                timeout=900)
            tail = (proc.stdout.strip().splitlines() or [""])[-1]
            results.append((f.name, proc.returncode, tail))
            print(f"{'PASS' if proc.returncode == 0 else 'FAIL'}  {f.name}  {tail}")
            if proc.returncode != 0:
                print((proc.stdout + proc.stderr)[-3000:])
    passed = sum(1 for _, rc, _ in results if rc == 0)
    print(f"\nIsolated suite: {passed}/{len(results)} files passed "
          f"({len(results) - passed} failed). Each file ran in its own "
          "process + temp DB; single-process order-dependent failures "
          "are a known isolation issue, not hidden by this runner.")
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
