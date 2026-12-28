"""Run the golden set through the system under test: plans and retrieval first, then answers, then verdicts.

Live calls are ordered to suit Ollama's prompt cache, which reuses the longest prefix a request shares with the one
before it in the same slot: answers are generated in the order of their retrieved chunks (so consecutive requests
share the system prompt and their first chunks), and verdicts follow the same order. A deadline stops a session from
starting new calls; everything already done is recorded, so the next session resumes where this one stopped.
"""
from __future__ import annotations

import time

from . import judge as J
from .system import MissingRecording, Run, System
from mitra_v1.recording import StaleRecording  # noqa: E402


def ordered(runs: list[Run]) -> list[Run]:
    """Runs whose retrieval succeeded, sorted by their retrieved chunk ids (ties by item id)."""
    return sorted((r for r in runs if r.error is None), key=lambda r: ([c.id for c in r.hits], r.id))


def answer_all(system: System, runs: list[Run], deadline: float | None = None, log=print) -> int:
    """Answer every prepared run; returns how many were skipped because the deadline passed."""
    skipped = 0
    for r in ordered(runs):
        if deadline is not None and time.monotonic() > deadline and not _recorded(system, r):
            skipped += 1
            r.error = "not answered: the session's time limit was reached"
            continue
        start, before = time.perf_counter(), system.live_calls()[0]
        try:
            r.outcome = system.answer(r.item, r.hits)
        except (MissingRecording, StaleRecording) as e:
            r.error = f"missing: {e}"
            continue
        made = system.live_calls()[0] - before
        if made and log:
            log(f"  answered {r.id} ({r.item['slice']}): {r.outcome.status}, {made} live call(s), "
                f"{time.perf_counter() - start:.0f} s")
    return skipped


def _recorded(system: System, r: Run) -> bool:
    """True when the first answer call of this run is already recorded (so replaying it costs nothing)."""
    key = f"{system.prompt.id}|{system.generator}|{r.id}|customer|1"
    return key in system.answers.data or (system.answers.fallback is not None and key in system.answers.fallback.data)


def judge_all(client, runs: list[Run], deadline: float | None = None, log=print) -> dict[str, dict]:
    """Item-level faithfulness for every answered run (see judge.py); runs past the deadline get no entry."""
    out = {}
    for r in ordered(runs):
        if r.outcome is None:
            continue
        if r.outcome.status == "answered" and deadline is not None and time.monotonic() > deadline \
                and not _judged(client, r):
            continue
        before = getattr(client.live, "calls", 0) if client.live is not None else 0
        try:
            out[r.id] = J.faithfulness(client, r)
        except (MissingRecording, StaleRecording) as e:
            out[r.id] = {"score": None, "shown": None, "claims": [], "failed": False, "missing": str(e),
                         "calls": 0, "seconds": 0.0, "reason": "verdict not recorded"}
            continue
        made = (getattr(client.live, "calls", 0) if client.live is not None else 0) - before
        if made and log:
            log(f"  judged {r.id}: faithfulness {out[r.id]['score']}, {made} live call(s), {out[r.id]['seconds']:.0f} s")
    return out


def _judged(client, r: Run) -> bool:
    from mitra_v1 import judge as J6
    cited = J6.cited_chunks(r if hasattr(r, "answer_hits") else _Shim(r), J.VERSION)
    key = f"{client.prompt_id}|{client.model}|{r.id}#{J6.answer_key(r.outcome.answer, cited)}|customer|1"
    s = client.store
    return key in s.data or (s.fallback is not None and key in s.fallback.data)


class _Shim:
    def __init__(self, r: Run):
        self.outcome, self.answer_hits = r.outcome, r.hits
