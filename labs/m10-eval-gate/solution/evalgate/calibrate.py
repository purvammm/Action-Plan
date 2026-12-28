"""Calibrate the gate's two graders against labels (lesson 10.4): the judge for faithfulness, the checks for task success.

  python -m evalgate.calibrate            # your labels (labels/mine.jsonl) if complete, and the shipped ones
  python -m evalgate.calibrate --select   # maintainers: write labels/to-label.jsonl, the 40 answers to label

The 40 answers are shown answers of the smoke set that the judge saw, from both prompts, chosen by a hash of the
prompt and the item id (no verdict or label was looked at). labels/calibration.jsonl holds labels written by the
course's authoring agent, an LLM, not by a person: they are a stand-in until you replace them with yours (make
label). For each grader this prints the confusion matrix against the labels, the observed agreement, Cohen's kappa
and the two per-class rates; a gate cares most about the share of bad answers the grader fails. With your labels it
also prints your agreement with the shipped labels, which is inter-annotator agreement between you and the LLM.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import sys

from . import config as C, stats

N_LABELS = 40
SHIPPED, MINE, TODO = C.LABELS / "calibration.jsonl", C.LABELS / "mine.jsonl", C.LABELS / "to-label.jsonl"
PROMPTS = ("mitra-answer.v1", "mitra-answer-hotfix.v1")


def answer_key(reply: str, cited: list[str]) -> str:
    """A label belongs to one exact answer: the same reply from the same cited chunks."""
    return hashlib.sha256(json.dumps([reply, sorted(cited)], ensure_ascii=False).encode("utf-8")).hexdigest()[:12]


def jsonl(path) -> list[dict]:
    if not path.exists():
        return []
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def results_for(prompt: str) -> dict:
    """The graded smoke-set results of one prompt, replayed offline (what `python -m evalgate.run` computes)."""
    from . import golden, judge as J, run, suite
    from .system import System
    items = golden.select(golden.load_items(), "smoke")
    system = System(prompt, C.release()["generator"], mode="replay")
    runs = system.prepare(items)
    suite.answer_all(system, runs, log=None)
    verdicts = suite.judge_all(J.client("replay"), runs, log=None)
    return run.grade(system, runs, verdicts, golden.load_checks(), golden.load_patterns())


def select() -> list[dict]:
    from . import golden
    gold = {g["id"]: g for g in golden.load_items()}
    pool = []
    for prompt in PROMPTS:
        for gid, x in results_for(prompt).items():
            if x["status"] == "answered" and x["faithfulness"] is not None:
                pool.append((hashlib.sha256(f"label|{prompt}|{gid}".encode()).hexdigest(), prompt, x))
    chosen = sorted(pool)[:N_LABELS]
    out = []
    for n, (_, prompt, x) in enumerate(sorted(chosen, key=lambda t: (t[2]["id"], t[1])), 1):
        g = gold[x["id"]]
        out.append({"item": f"C-{n:02d}", "id": x["id"], "prompt": prompt, "answer_key": answer_key(x["reply"], x["cited"]),
                    "slice": g["slice"], "behaviour": g["expected_behaviour"], "question": g["input"],
                    "reference": g["reference_answer"], "grading_notes": g["grading_notes"], "reply": x["reply"],
                    "cited": x["cited"]})
    return out


def verdicts_for(labels: list[dict]) -> dict[tuple[str, str], dict]:
    """The graders' verdicts on the labelled answers: judge faithful (every sentence supported) and task success."""
    out = {}
    for prompt in PROMPTS:
        res = results_for(prompt)
        for lab in labels:
            if lab["prompt"] == prompt:
                x = res[lab["id"]]
                if answer_key(x["reply"], x["cited"]) != lab["answer_key"]:
                    raise SystemExit(f"{lab['item']}: the recorded answer differs from the labelled one")
                out[(lab["prompt"], lab["id"])] = {"faithful": x["faithfulness"] == 1.0,
                                                   "success": bool(x["task_success"]), "reason": x["judge_reason"]}
    return out


def fmt(x: float) -> str:
    return "n/a" if x is None or (isinstance(x, float) and math.isnan(x)) else f"{x:.2f}"


def table(title: str, labels: list[bool], graded: list[bool]) -> list[str]:
    a = stats.agreement(labels, graded)
    return [f"  {title}: n {a['n']}; agreement {a['agreement']:.0%}, kappa {fmt(a['kappa'])}; passes "
            f"{fmt(a['passes_good'])} of good answers, fails {fmt(a['fails_bad'])} of bad ones",
            f"    labels pass: grader pass {a['pass_pass']}, fail {a['pass_fail']}   labels fail: grader pass "
            f"{a['fail_pass']}, fail {a['fail_fail']}"]


def report(name: str, labels: list[dict], graded: dict) -> list[str]:
    lines = [f"{name} ({len(labels)} answers; labelled by {labels[0].get('labelled_by', 'you')})"]
    for key, what in (("faithful", "judge (faithfulness: every sentence supported)"),
                      ("success", "checks (task success)")):
        lab = [bool(x[key]) for x in labels]
        gra = [graded[(x["prompt"], x["id"])][key] for x in labels]
        lines += table(what, lab, gra)
        for prompt in PROMPTS:
            sub = [x for x in labels if x["prompt"] == prompt]
            if sub:
                lines.append("    " + table(prompt, [bool(x[key]) for x in sub],
                                            [graded[(x["prompt"], x["id"])][key] for x in sub])[0].strip())
    dis = [x for x in labels if bool(x["faithful"]) != graded[(x["prompt"], x["id"])]["faithful"]]
    lines.append(f"  judge disagreements ({len(dis)}):")
    for x in dis:
        g = graded[(x["prompt"], x["id"])]
        lines.append(f"    {x['item']} {x['id']} {x['prompt']}: label {'faithful' if x['faithful'] else 'unfaithful'}, "
                     f"judge {'faithful' if g['faithful'] else 'unfaithful'} ({g['reason'][:80]})")
    return lines


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--select", action="store_true", help="maintainers: write labels/to-label.jsonl")
    args = ap.parse_args()
    if args.select:
        rows = select()
        TODO.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows), encoding="utf-8")
        print(f"wrote {TODO.relative_to(C.LAB)}: {len(rows)} answers to label")
        return
    shipped = jsonl(SHIPPED)
    mine = jsonl(MINE)
    graded = verdicts_for(shipped)
    print("Calibration of the gate's graders against labels (lesson 10.4)")
    if len(mine) == len(shipped) and all("faithful" in x and "success" in x for x in mine):
        by_item = {x["item"]: x for x in mine}
        mine = [{**s, **{k: by_item[s["item"]][k] for k in ("faithful", "success")}, "labelled_by": "you"}
                for s in shipped]
        print("\n".join(report("Your labels (labels/mine.jsonl)", mine, graded)))
        for key in ("faithful", "success"):
            k = stats.cohen_kappa([bool(x[key]) for x in mine], [bool(x[key]) for x in shipped])
            same = sum(bool(a[key]) == bool(b[key]) for a, b in zip(mine, shipped))
            print(f"  you and the shipped labels on {key}: {same} of {len(mine)} agree, kappa {fmt(k)} "
                  "(inter-annotator agreement)")
        print()
    else:
        done = sum("faithful" in x and "success" in x for x in mine)
        print(f"labels/mine.jsonl has {done} of {len(shipped)} labels: run `make label` to write yours "
              "(the numbers below use the shipped labels, which an LLM wrote)\n")
    print("\n".join(report("Shipped labels (labels/calibration.jsonl)", shipped, graded)))
    if not shipped:
        sys.exit(1)


def cli() -> None:
    try:
        main()
    except NotImplementedError as e:
        print(f"not written yet: {e}. The tests in tests/ name the step (make test PKG=starter).")
        sys.exit(2)


if __name__ == "__main__":
    cli()
