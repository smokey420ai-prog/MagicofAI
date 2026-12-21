"""Brain parallel orchestration (Dec 20, 2026).

James: all providers/tools working through the AI brain at the same
time, all AI models. Honest engineering version: every configured
provider/model is eligible in one brain-coordinated fan-out, but
free tiers have RPM/concurrency caps, so calls run truly in
parallel up to per-provider semaphores + a global cap, the rest
queue — never a 274-request stampede that gets keys banned, never
paid routing. Modes: race (first success wins, rest cancelled),
collect (all results), fallback (parallel batches in priority
order until one succeeds). Sync provider callables run in threads
so existing adapters join without rewrites.
"""
from __future__ import annotations

import asyncio
import os
import threading
import time
from dataclasses import dataclass, field
from typing import Any, Awaitable, Callable

# Free-tier-safe concurrency per provider (conservative; raise only
# with published limits). Default 2.
PROVIDER_CAPS = {
    "grexlabs": 4, "pollinations": 4, "ai_horde": 2, "openrouter": 2,
    "gemini": 4, "cloudflare_workers_ai": 4, "siliconflow": 2,
    "zai": 2, "gonka": 1, "agnes": 2, "requesty": 2, "aihubmix": 1,
    "tinyfish": 4, "exa": 2, "linkup": 2, "you": 2, "diffbot": 1,
    "tavily": 2, "jina": 2, "serper": 2, "speechmatics": 1,
    "soniox": 1, "assemblyai": 2, "resend": 1, "brevo": 1,
}
GLOBAL_CAP = int(os.environ.get("BRAIN_PARALLEL_GLOBAL_CAP", "16"))
DEFAULT_TIMEOUT = float(os.environ.get("BRAIN_PARALLEL_TIMEOUT", "45"))

# Semaphores are scoped per event loop: brain_runtime calls
# asyncio.run() per request, and a semaphore that has waited on one
# loop raises "bound to a different event loop" on the next. Keying
# by the running loop keeps caps correct within a fan-out and safe
# across requests / serverless invocations.
_sems: dict[tuple[int, str], asyncio.Semaphore] = {}
_global_sems: dict[int, asyncio.Semaphore] = {}


def _sem(provider: str) -> asyncio.Semaphore:
    key = (id(asyncio.get_running_loop()), provider)
    if key not in _sems:
        if len(_sems) > 512:  # drop stale loops' semaphores
            _sems.clear()
        _sems[key] = asyncio.Semaphore(PROVIDER_CAPS.get(provider, 2))
    return _sems[key]


def _gsem() -> asyncio.Semaphore:
    key = id(asyncio.get_running_loop())
    if key not in _global_sems:
        if len(_global_sems) > 64:
            _global_sems.clear()
        _global_sems[key] = asyncio.Semaphore(GLOBAL_CAP)
    return _global_sems[key]


@dataclass
class Job:
    provider: str
    model: str
    run: Callable[[], Any]  # sync or async callable
    kind: str = "chat"  # chat/search/tool/stt/email/...
    priority: int = 0


@dataclass
class Result:
    provider: str
    model: str
    kind: str
    ok: bool
    value: Any = None
    error: str = ""
    ms: int = 0


async def _run_one(job: Job, timeout: float) -> Result:
    t0 = time.monotonic()
    try:
        async with _gsem(), _sem(job.provider):
            value = await asyncio.wait_for(job.run(), timeout)
        return Result(job.provider, job.model, job.kind, True, value,
                      ms=int((time.monotonic() - t0) * 1000))
    except Exception as exc:  # provider failure = fallback signal
        return Result(job.provider, job.model, job.kind, False,
                      error=f"{type(exc).__name__}: {exc}"[:300],
                      ms=int((time.monotonic() - t0) * 1000))


async def _run_sync(job: Job, timeout: float) -> Result:
    """Sync adapters: thread so parallel is real, semaphores held."""
    t0 = time.monotonic()
    try:
        async with _gsem(), _sem(job.provider):
            loop = asyncio.get_running_loop()
            fut: asyncio.Future = loop.create_future()

            def _deliver(setter, arg):
                # Race losers / timeouts may finish after the loop
                # closed; delivering then is a no-op, never a crash
                # ("Event loop is closed" thread exception before).
                try:
                    loop.call_soon_threadsafe(
                        lambda: not fut.done() and setter(arg))
                except RuntimeError:
                    pass

            def _target():
                try:
                    _deliver(fut.set_result, job.run())
                except Exception as exc:  # noqa: BLE001
                    _deliver(fut.set_exception, exc)

            # Daemon thread: a cancelled loser must not block
            # asyncio.run() shutdown (to_thread's executor would).
            threading.Thread(target=_target, daemon=True).start()
            value = await asyncio.wait_for(fut, timeout)
        return Result(job.provider, job.model, job.kind, True, value,
                      ms=int((time.monotonic() - t0) * 1000))
    except Exception as exc:
        return Result(job.provider, job.model, job.kind, False,
                      error=f"{type(exc).__name__}: {exc}"[:300],
                      ms=int((time.monotonic() - t0) * 1000))


def _task(job: Job, timeout: float) -> Awaitable[Result]:
    # Peek: async callables are marked by attribute to avoid calling twice
    if getattr(job.run, "_brain_async", False):
        return _run_one(job, timeout)
    return _run_sync(job, timeout)


async def collect(jobs: list[Job], timeout: float = DEFAULT_TIMEOUT) -> list[Result]:
    """All providers/models at once (capped), every result returned."""
    return list(await asyncio.gather(*[_task(j, timeout) for j in jobs]))


async def race(jobs: list[Job], timeout: float = DEFAULT_TIMEOUT) -> Result | None:
    """First success wins; losers cancelled. Failures don't end race."""
    tasks = [asyncio.ensure_future(_task(j, timeout)) for j in jobs]
    try:
        pending = set(tasks)
        while pending:
            done, pending = await asyncio.wait(
                pending, return_when=asyncio.FIRST_COMPLETED)
            for t in done:
                r = t.result()
                if r.ok:
                    return r
        return None
    finally:
        for t in tasks:
            t.cancel()


async def fallback(jobs: list[Job], batch: int = 4,
                   timeout: float = DEFAULT_TIMEOUT) -> Result | None:
    """Priority batches run in parallel; next batch only if all fail."""
    ordered = sorted(jobs, key=lambda j: j.priority)
    for i in range(0, len(ordered), max(1, batch)):
        results = await collect(ordered[i:i + batch], timeout)
        ok = [r for r in results if r.ok]
        if ok:
            return min(ok, key=lambda r: r.ms)
    return None


def model_jobs(models: list[dict], make_run: Callable[[dict], Callable],
               kind: str = "chat") -> list[Job]:
    """Every catalog model -> a job. Caller supplies adapter factory;
    spend guards live in adapters (free allowlists only)."""
    return [Job(provider=m.get("provider", "?"), model=m.get("id", "?"),
                run=make_run(m), kind=kind,
                priority=int(m.get("priority", 0))) for m in models]


def status() -> dict:
    return {
        "mode": "parallel fan-out through brain, capped per provider",
        "global_cap": GLOBAL_CAP, "timeout_s": DEFAULT_TIMEOUT,
        "provider_caps": dict(sorted(PROVIDER_CAPS.items())),
        "honest": ("All configured providers/models eligible at once; "
                   "free-tier caps queue excess instead of stampeding. "
                   "Providers whose keys are not yet in Vercel join "
                   "automatically once pasted — no code change."),
    }
