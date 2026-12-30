"""What verify.sh runs after the tests: the recorded measurement replayed through your code, or a live re-run.

    uv run python -m pravah_serve.replay            # offline: every number in fixtures/results.json recomputed
    uv run python -m pravah_serve.replay --live     # llama-server and Ollama: a sample re-run and compared

Offline, nothing calls a model. The recordings in fixtures/ go through the same code as the report (report.collect):
the serving metrics from every streamed request, the triage scores of every policy from every recorded reply, the
golden-set grades from lab 10's checks and recorded judge verdicts, the costs from the dated price table. Every
number must match fixtures/results.json, and the recordings must match today's prompts, schema and model file. It
ends with PASS or FAIL.

--live starts llama-server with the tuned GGUF and re-runs the router on the first 40 test tickets (the replies
should match the recording: greedy decoding of the same file), runs a short load test at 1, 4 and 16 users (16, 32
and 64 requests, printed beside the recorded numbers; speed depends on your machine, so it is reported, not
judged), then asks the low tier's stand-in in Ollama (local.tiny, through llmkit) to route 5 tickets under the JSON
Schema. Hosted tiers run with each recorder's own --live (README, "Run the hosted tiers").
"""
from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path
from typing import Any

from . import config as C
from . import prompts as PR

EXACT = 1e-9          # deterministic numbers must match to rounding
INTERVAL = 0.02       # bootstrap bounds may move a little with another numpy

REQUIRED = ["bench/c01.jsonl", "bench/c04.jsonl", "bench/c16.jsonl", "triage/test-tuned.jsonl",
            "triage/validation-tuned.jsonl", "triage/test-balanced.jsonl", "triage/validation-balanced.jsonl",
            "triage/test-low.jsonl", "golden/answers.jsonl", "golden/judge.jsonl", "rebuild/test-ollama.jsonl",
            "rebuild/train-summary.json", "rebuild/export-Q8_0.json", "lab13/soak.json", "results.json"]


def flatten(obj: Any, prefix: str = "") -> dict[str, Any]:
    if isinstance(obj, dict):
        out: dict[str, Any] = {}
        for k, v in obj.items():
            out.update(flatten(v, f"{prefix}.{k}" if prefix else str(k)))
        return out
    if isinstance(obj, (list, tuple)):
        out = {}
        for i, v in enumerate(obj):
            out.update(flatten(v, f"{prefix}[{i}]"))
        return out
    return {prefix: obj}


def differences(recorded: dict[str, Any], now: dict[str, Any]) -> list[str]:
    a, b = flatten(json.loads(json.dumps(recorded, default=str))), flatten(json.loads(json.dumps(now, default=str)))
    out = []
    for key in sorted(set(a) | set(b)):
        x, y = a.get(key), b.get(key)
        tol = INTERVAL if key.endswith((".lo", ".hi")) else EXACT
        if isinstance(x, (int, float)) and isinstance(y, (int, float)) and not isinstance(x, bool):
            if not (math.isclose(x, y, rel_tol=1e-9, abs_tol=tol) or (math.isnan(x) and math.isnan(y))):
                out.append(f"{key}: recorded {x}, now {y}")
        elif x != y:
            out.append(f"{key}: recorded {x!r}, now {y!r}")
    return out


def check_recordings(writing: bool = False) -> list[str]:
    """The recordings must be complete and made with today's prompts, schema and model file."""
    problems = [f"fixtures/{name} is missing" for name in REQUIRED
                if not (C.FIXTURES / name).exists() and not (writing and name == "results.json")]
    if problems:
        return problems
    tuned_sha = PR.sha16(PR.system_text(PR.TUNED))
    hosted_sha = PR.sha16(PR.system_text(PR.HOSTED))
    export = json.loads((C.FIXTURES / "rebuild" / "export-Q8_0.json").read_text(encoding="utf-8"))
    gguf_sha = export["gguf"]["sha256"]
    for meta_path in sorted((C.FIXTURES / "triage").glob("*.meta.json")) + sorted((C.FIXTURES / "bench").glob("*.meta.json")):
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        name = f"{meta_path.parent.name}/{meta_path.name}"
        want = tuned_sha if meta["prompt"] == PR.TUNED else hosted_sha
        if meta.get("prompt_sha256_16") != want:
            problems.append(f"{name}: prompts/{meta['prompt']} has changed since the recording "
                            f"({want} != {meta.get('prompt_sha256_16')})")
        if meta.get("schema") and meta.get("schema_sha256_16") != PR.schema_sha():
            problems.append(f"{name}: the routing schema has changed since the recording")
        if isinstance(meta.get("gguf"), dict) and meta["gguf"].get("sha256") != gguf_sha:
            problems.append(f"{name}: recorded with another GGUF than fixtures/rebuild/export-Q8_0.json names")
        if "complete" in meta and not meta["complete"]:
            problems.append(f"{name}: the recording is incomplete")
    return problems


def offline(write: bool = False) -> int:
    from . import report as R

    problems = check_recordings(write)
    if any("missing" in p for p in problems):
        print("\n".join(problems))
        print("FAIL")
        return 1
    try:
        res = R.collect()
    except NotImplementedError as e:
        print(f"{e}\nThe replay needs every step: work through README steps 1 to 5 (the tests check each one).")
        print("FAIL")
        return 1
    res = json.loads(json.dumps(res, default=str))
    if write:
        from .common import write_json
        write_json(C.FIXTURES / "results.json", res)
        print("wrote fixtures/results.json")
    recorded = json.loads((C.FIXTURES / "results.json").read_text(encoding="utf-8"))
    diffs = differences(recorded, res)
    print(R.text(res))
    print()
    rp = res["router_policy"]
    problems += [f"routing/router-policy.yaml: {p}" for p in rp["problems"]]
    soak = res.get("lab13_soak")
    if soak and not soak["recommended_unchanged"]:
        problems.append("routing/router-policy.yaml changed after lab 13's soak was recorded: run "
                        "tools/lab13_soak.py again")
    C.OUT.mkdir(parents=True, exist_ok=True)
    (C.OUT / "report.md").write_text(R.markdown(res), encoding="utf-8")
    if problems or diffs:
        for p in problems + diffs[:15]:
            print(" -", p)
        if len(diffs) > 15:
            print(f" - ... and {len(diffs) - 15} more differences from fixtures/results.json")
        print("FAIL: the recorded measurement does not replay (see above)")
        return 1
    n = len(flatten(recorded))
    print(f"replay: all {n:,} recorded values reproduced by {C.PACKAGE_DIR}/ from fixtures/ (report: "
          f"{(C.OUT / 'report.md').relative_to(C.LAB) if C.OUT.is_relative_to(C.LAB) else C.OUT / 'report.md'}); "
          f"routing/router-policy.yaml passes lab 13's checks")
    print("PASS")
    return 0


def live(sample: int = 40) -> int:
    """llama-server with the tuned GGUF, then the low tier's stand-in in Ollama. Ends with PASS or FAIL."""
    import httpx

    from . import bench as B
    from . import triage as T
    from .common import read_jsonl, write_json
    from .server import Server

    _, D, _, E = C.router()
    if not Path(C.GGUF).exists():
        print(f"{C.GGUF} not found: lab 12a's export writes it (README, step 6), or set M12B_GGUF")
        print("FAIL")
        return 1
    problems: list[str] = []
    rows = D.load_split("test")[:sample]
    recorded = {r["id"]: r for r in read_jsonl(C.FIXTURES / "triage" / "test-tuned.jsonl")}
    out = C.OUT / "live"
    print(f"llama-server: the tuned router on the first {len(rows)} test tickets, one slot", flush=True)
    with Server(C.GGUF, slots=1, log_name="live-triage") as s, httpx.Client(timeout=1800) as http:
        got = [{"id": r["id"], **T.ask(http, s.base, s.headers, r)} for r in rows]
    write_json(out / "triage-sample.json", got)
    same_reply = sum(g["output"].strip() == recorded[g["id"]]["output"].strip() for g in got)
    pi = lambda o: E.predicted_intent(E.normalise(E.parse_output(o)[0]))           # noqa: E731
    same_intent = sum(pi(g["output"]) == pi(recorded[g["id"]]["output"]) for g in got)
    print(f"  same reply as the recording on {same_reply}/{len(got)}, same intent on {same_intent}/{len(got)}")
    if same_intent < 0.9 * len(got):
        problems.append(f"the tuned router gave another intent than its recording on {len(got) - same_intent} of "
                        f"{len(got)} tickets: is M12B_GGUF the rebuilt model the fixtures name?")
    print("llama-server: a short load test (16, 32 and 64 requests at 1, 4 and 16 users)", flush=True)
    recorded_bench = json.loads((C.FIXTURES / "results.json").read_text(encoding="utf-8"))["bench"]
    for users, n in ((1, 16), (4, 32), (16, 64)):
        meta = B.bench_level(users, n, out / "bench")
        s_, r_ = meta["summary"], recorded_bench[f"c{users:02d}"]["summary"]
        print(f"    recorded: TTFT p50 {r_['ttft_ms']['p50']:,.0f} ms, {r_['output_tokens_per_s']:.1f} output tokens/s, "
              f"latency p95 {r_['e2e_ms']['p95'] / 1000:.2f} s", flush=True)
        if s_["errors"]:
            problems.append(f"{users} users: {s_['errors']} failed requests")
    print("Ollama: the low tier's stand-in routes 5 tickets under the JSON Schema (llmkit)", flush=True)
    from . import hosted as H
    tag = C.tier("low")["stand_in"]
    try:
        cl = H.client(tag)
        valid = 0
        for r in D.load_split("test")[:5]:
            res = cl.complete(H.request(r["text"], tag))
            fields, ok = E.parse_output(res.text)
            valid += bool(ok and E.predicted_intent(E.normalise(fields)) in D.intent_ids())
            print(f"  {r['id']}: {res.text.strip()[:90]}", flush=True)
        if valid < 5:
            problems.append(f"Ollama ({tag}): {5 - valid} of 5 replies were not a valid routing record")
    except Exception as e:                       # noqa: BLE001 - report any failure of the local service plainly
        problems.append(f"Ollama ({tag}) failed: {type(e).__name__}: {e} (is Ollama running, and the model pulled?)")
    for p in problems:
        print(" -", p)
    print("PASS" if not problems else "FAIL")
    return 0 if not problems else 1


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Replay the recorded measurement, or re-run a sample live.")
    ap.add_argument("--live", action="store_true", help="llama-server and Ollama (see the module docstring)")
    ap.add_argument("--write", action="store_true", help="maintainers: store the recomputed numbers first")
    args = ap.parse_args(argv)
    return live() if args.live else offline(args.write)


if __name__ == "__main__":
    sys.exit(main())
