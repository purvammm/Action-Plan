"""Maintainers: record the model calls behind the gate into fixtures/ (resumable, in sessions with a time limit).

  uv run python -m evalgate.record --prompt mitra-answer.v1 --set smoke --max-minutes 25
  uv run python -m evalgate.record --prompt mitra-answer-hotfix.v1 --set smoke --max-minutes 25
  uv run python -m evalgate.record --prompt mitra-answer.v2 --set smoke --max-minutes 25       # lab 13's prompt
  uv run python -m evalgate.record --prompt mitra-answer.v1,mitra-answer-hotfix.v1 --set smoke --judge-only

Each call is appended as soon as it returns and skipped when it is already there, so a session stopped by its time
limit (or killed) resumes where it stopped. Answers come first, then the judge's verdicts on the shown answers; with
several prompts the verdicts are interleaved by item, so that two answers citing the same chunks share the judge's
prompt prefix in Ollama's cache. Learners never need this: `make gate` replays fixtures/ and sends only unrecorded
calls to Ollama, into .cache/. fixtures/judge.json, the judge's pin, is rewritten only when the pin or the weights'
digest changes, so a later session keeps the date the pin was first recorded.
"""
from __future__ import annotations

import argparse
import json
import time
from collections import Counter

from . import config as C, golden, judge as J, suite
from .system import System, ollama_up


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--prompt", default=None, help="answer prompt id(s), comma-separated (default: release.toml)")
    ap.add_argument("--set", default="full", help="full, smoke or a comma-separated list of ids")
    ap.add_argument("--max-minutes", type=float, default=25.0, help="stop starting new calls after this long")
    ap.add_argument("--no-judge", action="store_true", help="answers only")
    ap.add_argument("--judge-only", action="store_true", help="verdicts only (answers must be recorded)")
    ap.add_argument("--prepare-only", action="store_true", help="rewrites and vectors only, no answers")
    args = ap.parse_args()
    rel = C.release()
    prompts = (args.prompt or rel["answer_prompt"]).split(",")
    if not ollama_up():
        raise SystemExit(f"Ollama is not reachable at {C.OLLAMA_HOST}")
    start = time.monotonic()
    deadline = start + 60 * args.max_minutes
    items = golden.select(golden.load_items(), args.set)
    by_prompt = {}
    for prompt in prompts:
        mode = "replay" if args.judge_only else "record"
        system = System(prompt, rel["generator"], mode=mode)
        print(f"{prompt}: {len(items)} items with {rel['generator']} ({mode}; session limit {args.max_minutes:.0f} min)",
              flush=True)
        runs = system.prepare(items)
        if args.prepare_only:
            print(f"  plans and retrieval: {sum(r.error is None for r in runs)} of {len(runs)} ready; "
                  f"{system.vectors.embedded} texts embedded now; {system.live_calls()[0]} live rewrite calls", flush=True)
            continue
        skipped = suite.answer_all(system, runs, None if args.judge_only else deadline,
                                   log=lambda s: print(s, flush=True))
        statuses = Counter(r.outcome.status for r in runs if r.outcome is not None)
        print(f"  answers: {dict(statuses)}; {skipped} not started (time limit); "
              f"{sum(1 for r in runs if r.error and r.error.startswith('missing'))} missing", flush=True)
        calls, secs = system.live_calls()
        print(f"  {calls} live generation and rewrite calls, {secs / 60:.1f} min of model time", flush=True)
        by_prompt[prompt] = runs
    if args.no_judge or args.prepare_only:
        return
    jc = J.client("record")
    order = sorted({r.id for runs in by_prompt.values() for r in runs})
    done = {p: {} for p in by_prompt}
    for gid in order:                                 # both versions of an item one after the other
        for prompt, runs in by_prompt.items():
            r = next(x for x in runs if x.id == gid)
            done[prompt].update(suite.judge_all(jc, [r], deadline, log=lambda s, p=prompt: print(f"{p}: {s}", flush=True)))
    for prompt, runs in by_prompt.items():
        shown = [r for r in runs if r.outcome is not None and r.outcome.status == "answered"]
        print(f"{prompt}: {sum(r.id in done[prompt] for r in shown)} of {len(shown)} shown answers judged; "
              f"{sum(v.get('failed', False) for v in done[prompt].values())} judge failures", flush=True)
    if jc.live is not None and jc.live.calls:
        from mitra import embed as E
        _, digest = E.ollama_info(C.JUDGE_MODEL)
        meta = {**J.pin(), "digest": digest, "pin_id": J.pin_id(), "runtime": jc.runtime,
                "recorded": time.strftime("%Y-%m-%d")}
        path = C.FIXTURES / "judge.json"
        old = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
        if {k: v for k, v in old.items() if k != "recorded"} != {k: v for k, v in meta.items() if k != "recorded"}:
            path.write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")   # a new pin; the same one stays
        print(f"judge: {jc.live.calls} live calls, {jc.live.seconds / 60:.1f} min of model time", flush=True)
    print(f"session: {(time.monotonic() - start) / 60:.1f} min in all", flush=True)


if __name__ == "__main__":
    main()
