"""What verify.sh runs after the tests: the recorded measurement replayed through your evaluation code, your own run
judged by the syllabus rule, or a live re-run of the tuned model in Ollama.

    uv run python -m pravah_router.replay                      # offline: fixtures/, recomputed and compared
    uv run python -m pravah_router.replay --run out/predictions   # your run: PASS only if the rule is met
    uv run python -m pravah_router.replay --live               # the tuned GGUF in Ollama, judged by the rule

The rule (lab 12a's "done when"): the tuned model's macro-F1 over the 12 intents is at least 0.10 above the few-shot
baseline's, on the same 240 test tickets.

The default mode checks that every recorded number (fixtures/results.json) comes out of your code again, from the
recorded replies, and reports the rule for the recorded run. It passes when the replay matches; the build's CPU run
does not meet the rule, and the output says so. `--run` and `--live` pass only when the rule is met.
"""
from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path
from typing import Any

from . import config as C
from . import data as D
from . import evaluate as E
from . import prompts as P

TEST = {"few-shot": "test-fewshot.jsonl", "tuned": "test-tuned.jsonl", "Ollama Q8_0": "test-ollama.jsonl"}
OLLAMA = {"Ollama Q8_0": "test-ollama.jsonl", "Ollama Q4_K_M": "test-ollama-q4_k_m.jsonl"}
VALIDATION = {"few-shot": "validation-fewshot.jsonl", "tuned": "validation-tuned.jsonl",
              "tuned, step 96": "validation-tuned-step-096.jsonl", "guide-tuned": "validation-guide.jsonl",
              "guide + examples": "validation-guide-fewshot-prompt.jsonl"}
EXACT = 1e-9          # deterministic numbers must match to rounding
INTERVAL = 0.02       # bootstrap bounds may differ a little if you resample differently


def check_meta(folder: Path, name: str, split: str) -> list[str]:
    """The recorded run must be complete and made with today's prompts and data."""
    meta_path = folder / name.replace(".jsonl", ".meta.json")
    if not meta_path.exists():
        return []
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    problems = []
    rows = D.load_split(split)
    if not meta.get("complete"):
        problems.append(f"{name}: the recorded run is incomplete")
    if meta.get("data_fingerprint") != D.fingerprint(rows):
        problems.append(f"{name}: recorded on other {split} tickets (fingerprint {meta.get('data_fingerprint')})")
    if "prompt" not in meta:
        return problems + [f"{name}: the metadata names no prompt"]
    sha = P.sha(P.system_text(meta["prompt"]))
    if meta.get("prompt_sha256_16") != sha:
        problems.append(f"{name}: prompts/{meta['prompt']}.md has changed since the recording ({sha} != "
                        f"{meta.get('prompt_sha256_16')})")
    return problems


def flatten(obj: Any, prefix: str = "") -> dict[str, Any]:
    if isinstance(obj, dict):
        out: dict[str, Any] = {}
        for k, v in obj.items():
            out.update(flatten(v, f"{prefix}.{k}" if prefix else str(k)))
        return out
    if isinstance(obj, list):
        return {f"{prefix}[{i}]": v for i, v in enumerate(obj)}
    return {prefix: obj}


def differences(recorded: dict[str, Any], now: dict[str, Any]) -> list[str]:
    a, b = flatten(recorded), flatten(now)
    out = []
    for key in sorted(set(a) | set(b)):
        x, y = a.get(key), b.get(key)
        tol = INTERVAL if ".ci95[" in key or key.endswith("share_ahead") else EXACT
        if isinstance(x, (int, float)) and isinstance(y, (int, float)) and not isinstance(x, bool):
            if not math.isclose(x, y, abs_tol=tol):
                out.append(f"{key}: recorded {x}, now {y}")
        elif x != y:
            out.append(f"{key}: recorded {x!r}, now {y!r}")
    return out


def compute(folder: Path) -> dict[str, Any]:
    test = E.run({k: folder / v for k, v in TEST.items()}, "test")
    val = E.run({k: folder / v for k, v in VALIDATION.items()}, "validation")
    rows = D.load_split("test")
    ref = E.load_predictions(folder / TEST["tuned"], rows)
    agree = {}
    for name, file in OLLAMA.items():
        recs = E.load_predictions(folder / file, rows)
        s = E.score_system(rows, recs)
        pa = [E.normalise(E.parse_output(r["output"])[0]) for r in ref]
        pb = [E.normalise(E.parse_output(r["output"])[0]) for r in recs]
        agree[name] = {"same_prompt_tokens": sum(a["n_prompt_tokens"] == b["n_prompt_tokens"] for a, b in zip(ref, recs)),
                       "same_reply": sum(a["output"].strip() == b["output"].strip() for a, b in zip(ref, recs)),
                       "same_intent": sum(E.predicted_intent(x) == E.predicted_intent(y) for x, y in zip(pa, pb)),
                       "macro_f1": s["macro_f1"], "field_accuracy": s["fields"]["mean"]}
    return {"test": test, "validation": val, "agreement": agree}


def recorded_numbers(result: dict[str, Any]) -> dict[str, Any]:
    return {"test": E.summary_json(result["test"]), "validation": E.summary_json(result["validation"]),
            "agreement": result["agreement"]}


def validation_table(val: dict[str, Any]) -> str:
    lines = [f"validation ({len(val['rows'])} tickets, 12 families unseen in training): how the recipe was chosen"]
    for name, s in val["systems"].items():
        c = val["comparisons"].get(name)
        vs = f"  {c['gain']:+.3f} vs few-shot" if c else ""
        lines.append(f"  {name:<18} macro-F1 {s['macro_f1']:.3f}  field accuracy {s['fields']['mean']:.3f}{vs}")
    return "\n".join(lines)


def rule_line(label: str, c: dict[str, Any]) -> str:
    verdict = "met" if c["passes"] else "not met"
    return (f"  {label:<34} {c['gain']:+.3f} [{c['ci95'][0]:+.3f}, {c['ci95'][1]:+.3f}] -> {verdict}")


def offline(record: bool) -> int:
    folder = C.FIXTURES
    problems = []
    for name in sorted(set(TEST.values()) | set(OLLAMA.values()) | set(VALIDATION.values())):
        if not (folder / name).exists():
            problems.append(f"fixtures/{name} is missing")
    if problems:
        print("\n".join(problems))
        print("FAIL")
        return 1
    for split, names in (("test", TEST.values()), ("validation", VALIDATION.values())):
        for name in names:
            problems += check_meta(folder, name, split)
    result = compute(folder)
    numbers = recorded_numbers(result)
    if record:
        (folder / "results.json").write_text(json.dumps(numbers, indent=1), encoding="utf-8")
        print("wrote fixtures/results.json")
    recorded = json.loads((folder / "results.json").read_text(encoding="utf-8"))
    diffs = differences(recorded, numbers)
    train = json.loads((folder / "train-short.json").read_text(encoding="utf-8"))
    export = json.loads((folder / "export-Q8_0.json").read_text(encoding="utf-8"))
    print(E.report(result["test"]))
    print()
    print(validation_table(result["validation"]))
    a8, a4 = result["agreement"]["Ollama Q8_0"], result["agreement"]["Ollama Q4_K_M"]
    q4 = json.loads((folder / "export-Q4_K_M.json").read_text(encoding="utf-8"))
    print(f"\nOllama check (same prompt as transformers on {a8['same_prompt_tokens']}/240 tickets): "
          f"Q8_0, {export['gguf']['bytes'] / 1e6:.0f} MB, same reply on {a8['same_reply']}/240; "
          f"Q4_K_M, {q4['gguf']['bytes'] / 1e6:.0f} MB, {a4['same_reply']}/240 (macro-F1 {a4['macro_f1']:.3f})")
    best = train["best_by_validation_loss"]
    print(f"training: {train['wall_minutes']} CPU minutes on {train['logical_cpus']} shared cores; stopped early at step "
          f"{train['steps_run']} of {train['planned_steps']}; adapter from step {best['step']} ({best['epoch']:.2f} epochs, "
          f"lowest validation loss)")
    tc = result["test"]["comparisons"]
    print("\nrule: tuned macro-F1 at least +0.10 above few-shot on the same 240 test tickets (95% interval)")
    print(rule_line("recorded CPU run, tuned (transformers)", tc["tuned"]))
    print(rule_line("recorded CPU run, GGUF Q8_0 in Ollama", tc["Ollama Q8_0"]))
    if problems or diffs:
        for p in problems + diffs[:15]:
            print(" -", p)
        if len(diffs) > 15:
            print(f" - ... and {len(diffs) - 15} more differences from fixtures/results.json")
        print("FAIL: the recorded measurement does not replay (see the differences above)")
        return 1
    n = len(flatten(recorded))
    print(f"\nreplay: all {n} recorded numbers reproduced by {C.PACKAGE_DIR}/. The recorded CPU run does not meet the "
          "rule; your own run is judged with --run or --live.")
    print("PASS")
    return 0


def judge(folder: Path, kind: str, label: str) -> int:
    """PASS only when the tuned run in `folder` clears the rule against the few-shot baseline."""
    tuned = folder / "test-tuned.jsonl"
    if not tuned.exists():
        print(f"{tuned} not found: record the tuned model's test predictions first (README, steps 4 to 6)")
        print("FAIL")
        return 1
    base = folder / "test-fewshot.jsonl"
    if not base.exists():
        if kind != "routing":
            print(f"{base} not found: the intake target needs its own few-shot baseline (the notebook records it)")
            print("FAIL")
            return 1
        base = C.FIXTURES / "test-fewshot.jsonl"
        print(f"few-shot baseline: the recorded one ({base.relative_to(C.LAB)}), same model, prompt and tickets")
    result = E.run({"few-shot": base, label: tuned}, "test", kind)
    print(E.report(result, per_intent=False))
    c = result["comparisons"][label]
    print("\nrule: tuned macro-F1 at least +0.10 above few-shot on the same 240 test tickets")
    print(rule_line(label, c))
    print("PASS" if c["passes"] else "FAIL")
    return 0 if c["passes"] else 1


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Replay the recorded measurement, or judge a run by the rule.")
    ap.add_argument("--run", type=Path, default=None, help="a folder with your test-tuned.jsonl (and test-fewshot.jsonl)")
    ap.add_argument("--kind", choices=tuple(C.TARGETS), default="routing", help="intake for the notebook's runs")
    ap.add_argument("--live", action="store_true", help="re-run the tuned model in Ollama on the 240 test tickets")
    ap.add_argument("--model", default=C.OLLAMA_MODEL, help="Ollama model for --live")
    ap.add_argument("--record", action="store_true", help=argparse.SUPPRESS)
    args = ap.parse_args(argv)
    if args.live:
        from . import ollama_check

        live = C.OUT / "live"
        live.mkdir(parents=True, exist_ok=True)
        code = ollama_check.main(["--model", args.model, "--out", str(live / "test-tuned.jsonl")])
        if code:
            print("FAIL: the live run stopped before all 240 tickets; run it again to resume")
            return 1
        return judge(live, "routing", f"{args.model} (live)")
    if args.run:
        return judge(args.run, args.kind, "your tuned run")
    return offline(args.record)


if __name__ == "__main__":
    sys.exit(main())
