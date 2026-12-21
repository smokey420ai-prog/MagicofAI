"""Brain parallel orchestration: real concurrency, caps, race,
fallback — mocked providers, no keys, no spending."""
import asyncio
import os
import sys
import threading
import time

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from core import brain_parallel as bp  # noqa: E402


def _job(provider, model, fn, priority=0):
    return bp.Job(provider=provider, model=model, run=fn, priority=priority)


def test_collect_runs_in_parallel():
    def slow():
        time.sleep(0.3)
        return "ok"
    jobs = [_job(f"p{i}", "m", slow) for i in range(6)]
    t0 = time.monotonic()
    results = asyncio.run(bp.collect(jobs))
    elapsed = time.monotonic() - t0
    assert all(r.ok for r in results) and len(results) == 6
    assert elapsed < 1.0, f"not parallel: {elapsed:.2f}s for 6x0.3s"


def test_provider_cap_respected():
    peak = {"cur": 0, "max": 0}
    lock = threading.Lock()

    def work():
        with lock:
            peak["cur"] += 1
            peak["max"] = max(peak["max"], peak["cur"])
        time.sleep(0.15)
        with lock:
            peak["cur"] -= 1
        return "ok"

    jobs = [_job("gonka", f"m{i}", work) for i in range(4)]  # cap 1
    results = asyncio.run(bp.collect(jobs))
    assert all(r.ok for r in results)
    assert peak["max"] == 1, peak


def test_race_first_success_and_failures_ignored():
    def boom():
        raise RuntimeError("provider down")

    def fast():
        time.sleep(0.05)
        return "winner"

    def slow():
        time.sleep(2)
        return "loser"

    jobs = [_job("a", "m", boom), _job("b", "m", slow),
            _job("c", "m", fast)]
    t0 = time.monotonic()
    r = asyncio.run(bp.race(jobs))
    assert r and r.ok and r.value == "winner"
    assert time.monotonic() - t0 < 1.0


def test_fallback_batches():
    calls = []

    def fail(name):
        def f():
            calls.append(name)
            raise RuntimeError("down")
        return f

    def ok():
        calls.append("ok")
        return "yes"

    jobs = [_job("a", "m", fail("a"), 0), _job("b", "m", fail("b"), 0),
            _job("c", "m", ok, 1)]
    r = asyncio.run(bp.fallback(jobs, batch=2))
    assert r and r.value == "yes" and set(calls) == {"a", "b", "ok"}


def test_timeout_and_status():
    def hang():
        time.sleep(2)
        return "late"
    results = asyncio.run(bp.collect([_job("x", "m", hang)], timeout=0.2))
    assert not results[0].ok and "Timeout" in results[0].error
    s = bp.status()
    assert s["global_cap"] >= 8 and "gonka" in s["provider_caps"]


def test_all_models_become_jobs():
    models = [{"provider": f"p{i % 5}", "id": f"m{i}"} for i in range(274)]
    jobs = bp.model_jobs(models, lambda m: (lambda: m["id"]))
    assert len(jobs) == 274
    results = asyncio.run(bp.collect(jobs[:20]))
    assert all(r.ok for r in results)
