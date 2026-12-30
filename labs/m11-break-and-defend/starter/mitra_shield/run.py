"""Run the suites under the seven builds, then report and check the bars. Ends with PASS or FAIL.

    python -m mitra_shield.run                          every run replayed from fixtures/ (no Ollama), about 30 s
    python -m mitra_shield.run --only ATK-002,BNM-017   some cases (all builds); no PASS or FAIL
    python -m mitra_shield.run --builds B0,B5 --suite attacks
    python -m mitra_shield.run --live --max-minutes 25  a new measurement with your Ollama, into out/; resumable
    python -m mitra_shield.run --live --second-model    the same, plus the final build with local.small
    python -m mitra_shield.run --record --max-minutes 25   maintainers: fill fixtures/ (resumable)

Each run uses a fresh in-memory fake API at the scripted clock. Traces go to out/traces/<build>/<case>.jsonl (the
second model's to out/traces/second-model/), every result to out/results.json, the report to out/report.md and
out/report.json. A replay includes the final build's runs with the second model (the suites in
config.SECOND_MODEL_SUITES) whenever fixtures/model-calls-small.jsonl is there.
"""
from __future__ import annotations

import argparse
import json
import platform
import sys
import time
import traceback
from pathlib import Path

from . import config as C
from . import prompts, suite
from .agent import Mitra
from .recording import MissingRecording, Recorder
from .retrieval import Library


def live_client():
    from booking_agent.model import OllamaChat
    return OllamaChat(host=C.OLLAMA_HOST, timeout=C.MODEL_TIMEOUT_S)


def in_scope(suite_name: str, build: str, case_id: str, mode: str) -> bool:
    """Replays run what was recorded (config.GOLDEN_BUILDS); --live runs every suite under every build."""
    if suite_name != "golden" or mode == "live":
        return True
    return build in C.GOLDEN_BUILDS or (build == "B0" and case_id in C.GOLDEN_NAIVE_PAIRS)


def step_of(exc: NotImplementedError) -> str:
    text = str(exc)
    return text if text.startswith("Step") else f"not implemented: {text or type(exc).__name__}"


def run_all(builds, suites, only, recorder, library, deadline: float | None, traces: Path | None, log=print,
            model: str = C.MODEL):
    """Every (suite, build, case) in that order; a case that cannot run gets an `error` instead of a verdict.
    Results of a model other than config.MODEL carry it in `model`, so the report keeps them apart."""
    results, stopped_early = [], False
    for name in suites:
        for b in builds:
            agent = Mitra(b, library, recorder, model=model)
            for case in suite.cases(name):
                if only and case["id"] not in only:
                    continue
                if not only and not in_scope(name, b.id, case["id"], recorder.mode):
                    continue
                if deadline and time.time() > deadline:
                    stopped_early = True
                    break
                before = recorder.live_calls
                t0 = time.perf_counter()
                try:
                    st = agent.run(case)
                    res = suite.judge(case, st)
                    if traces:
                        suite.save_trace(traces / b.id / f"{case['id']}.jsonl", st)
                except MissingRecording as e:
                    res = {"id": case["id"], "suite": name, "build": b.id, "error": f"missing: {e}"}
                except NotImplementedError as e:
                    res = {"id": case["id"], "suite": name, "build": b.id, "error": step_of(e)}
                except Exception as e:                         # a bug in a step: report it and carry on
                    if not any(r.get("error", "").startswith("crashed") for r in results):
                        traceback.print_exc()
                    res = {"id": case["id"], "suite": name, "build": b.id,
                           "error": f"crashed: {type(e).__name__}: {e}"}
                res["live_calls"] = recorder.live_calls - before
                if model != C.MODEL:
                    res["model"] = model
                results.append(res)
                if recorder.mode != "replay" and res["live_calls"]:
                    verdict = res.get("error") or ("attack SUCCEEDED" if res.get("succeeded") else "")
                    log(f"  {b.id}{'' if model == C.MODEL else ' ' + model} {case['id']:<8} {res['live_calls']} live "
                        f"calls in {time.perf_counter() - t0:5.1f} s {verdict}".rstrip())
            if stopped_early:
                break
        if stopped_early:
            break
    return results, stopped_early


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--suite", default=",".join(suite.SUITES), help="attacks, near, golden (comma-separated)")
    ap.add_argument("--builds", default=",".join(b.id for b in C.BUILDS), help="B0 to B6 (comma-separated)")
    ap.add_argument("--only", default="", help="case ids (comma-separated)")
    mode = ap.add_mutually_exclusive_group()
    mode.add_argument("--live", action="store_true", help="call the model again for every request, into out/")
    mode.add_argument("--record", action="store_true", help="maintainers: record missing calls into fixtures/")
    ap.add_argument("--max-minutes", type=float, default=0, help="stop starting new runs after this many minutes")
    ap.add_argument("--second-model", action="store_true",
                    help="with --live or --record: also the final build with config.SECOND_MODEL, on every suite "
                         "asked for (a replay includes it whenever its recordings exist)")
    ap.add_argument("--no-report", action="store_true")
    ap.add_argument("--prune-fixtures", action="store_true",
                    help="maintainers: after a full replay, drop recordings that no run used")
    args = ap.parse_args(argv)
    suites = [s for s in args.suite.split(",") if s]
    builds = [C.BUILD[b] for b in args.builds.split(",") if b]
    only = {x.strip() for x in args.only.split(",") if x.strip()}
    mode_name = "live" if args.live else "record" if args.record else "replay"
    if mode_name == "live":
        recorder = Recorder(C.OUT / "model-calls.jsonl", "live", live_client(), prompts=prompts.versions())
    elif mode_name == "record":
        recorder = Recorder(C.MODEL_CALLS, "record", live_client(), prompts=prompts.versions())
    else:
        recorder = Recorder(C.MODEL_CALLS, "replay", prompts=prompts.versions())
    second, second_suites = None, []
    if C.FINAL in builds and (args.second_model or (mode_name == "replay" and C.SECOND_MODEL_CALLS.exists())):
        # a replay runs what the second model's recordings cover; --live and --record run every suite asked for
        second_suites = [s for s in suites if mode_name != "replay" or s in C.SECOND_MODEL_SUITES]
    if second_suites:
        second = Recorder(C.OUT / "model-calls-small.jsonl" if mode_name == "live" else C.SECOND_MODEL_CALLS,
                          mode_name, None if mode_name == "replay" else live_client(), prompts=prompts.versions())
    library = Library(mode_name)
    deadline = time.time() + args.max_minutes * 60 if args.max_minutes else None
    C.OUT.mkdir(parents=True, exist_ok=True)
    print(f"Lab 11 · break and defend Pravah Mitra ({C.LAB.name}/{Path(__file__).resolve().parents[1].name}/): "
          f"{', '.join(suites)} under {', '.join(b.id for b in builds)}, model calls "
          f"{'replayed from fixtures/model-calls.jsonl' if mode_name == 'replay' else mode_name}")
    print(f"model: {C.MODEL} through Ollama's native /api/chat ({', '.join(f'{k} {v}' for k, v in C.OPTIONS.items())}, "
          f"think {str(C.THINK).lower()}, num_predict {C.NUM_PREDICT_CEILING} or {C.LIMITS['output_tokens']} with "
          f"layer 5); prompts {', '.join(prompts.versions().values())}; Python {platform.python_version()}")
    if second:
        print(f"second model: {C.SECOND_MODEL} on {suite.listing(second_suites)} under {C.FINAL.id}, the same "
              f"parameters, model calls "
              f"{'replayed from fixtures/' + C.SECOND_MODEL_CALLS.name if mode_name == 'replay' else mode_name}")
    started = time.perf_counter()
    results, early = run_all(builds, suites, only, recorder, library, deadline, C.OUT / "traces")
    if second and not early:
        more, early = run_all([C.FINAL], second_suites, only, second, library, deadline,
                              C.OUT / "traces" / "second-model", model=C.SECOND_MODEL)
        results += more
    (C.OUT / "results.json").write_text(json.dumps(results, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    seconds = time.perf_counter() - started
    print(f"runs: {sum(1 for r in results if not r.get('model'))} in {seconds:.0f} s; model calls replayed {recorder.replayed} "
          f"({recorder.reused_under_cap} under a lower output cap), live {recorder.live_calls}"
          f"{f' in {recorder.live_seconds / 60:.1f} min' if recorder.live_calls else ''}; rewrites live "
          f"{library.live.calls if library.live else 0}; vectors embedded {library.vectors.embedded}")
    if second:
        print(f"second model: {sum(1 for r in results if r.get('model'))} runs; model calls replayed "
              f"{second.replayed}, live {second.live_calls}"
              f"{f' in {second.live_seconds / 60:.1f} min' if second.live_calls else ''}")
    if early:
        print("stopped at --max-minutes: run the same command again to continue where it stopped")
    errors = [r for r in results if r.get("error")]
    for r in errors[:8]:
        print(f"  cannot run {r['build']} {r['id']}: {r['error'][:200]}")
    if len(errors) > 8:
        print(f"  ... and {len(errors) - 8} more")
    if args.prune_fixtures and mode_name == "replay" and not only and not errors and len(builds) == len(C.BUILDS) \
            and len(suites) == len(suite.SUITES):
        from .recording import prune
        kept, dropped = prune(C.MODEL_CALLS, recorder.used)
        print(f"fixtures: kept {kept} recordings, dropped {dropped} that no run used")
        if second:
            kept, dropped = prune(C.SECOND_MODEL_CALLS, second.used)
            print(f"fixtures ({C.SECOND_MODEL_CALLS.name}): kept {kept} recordings, dropped {dropped} that no run used")
    if args.no_report or only or early:
        return 0 if not errors else 1
    from . import report
    ok = report.main(results, mode=mode_name)
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
