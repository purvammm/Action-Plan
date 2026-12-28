"""Before CI installs anything: does this run need a model, and does the stored baseline cover the set?

  python -m evalgate.plan --set smoke

Counts the answer, rewrite and verdict calls that are not recorded in fixtures/ or .cache/ (the candidate is replayed
with no model reachable, so nothing is called), and checks that the baseline holds every item of the set. In GitHub
Actions it writes missing_calls and baseline_ok to $GITHUB_OUTPUT, so the workflow installs Ollama only when a call
is really missing and skips a nightly run whose baseline is still incomplete instead of failing it every night.
"""
from __future__ import annotations

import argparse
import json
import os

from . import config as C, golden, judge as J, suite
from .system import System


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--set", default=None)
    ap.add_argument("--prompt", default=None)
    args = ap.parse_args()
    rel, rules = C.release(), C.rules()
    which = args.set or rules["sets"]["pull_request"]
    prompt = args.prompt or rel["answer_prompt"]
    chosen = golden.select(golden.load_items(), which)
    system = System(prompt, rel["generator"], mode="replay")
    runs = system.prepare(chosen)
    suite.answer_all(system, runs, log=None)
    verdicts = suite.judge_all(J.client("replay"), runs, log=None)
    missing_runs = [r.id for r in runs if r.error]
    missing_verdicts = [i for i, v in verdicts.items() if v.get("missing")]
    baseline = json.loads((C.LAB / rules["baseline"]["file"]).read_text(encoding="utf-8"))
    uncovered = sorted({r.id for r in runs} - set(baseline["items"]))
    missing = len(missing_runs) + len(missing_verdicts)
    print(f"{prompt} on the {which} set ({len(runs)} items): {len(missing_runs)} items with unrecorded answers or "
          f"rewrites, {len(missing_verdicts)} with unrecorded verdicts; the baseline covers "
          f"{len(runs) - len(uncovered)} of {len(runs)} items")
    if uncovered:
        print(f"  store the baseline for this set first (make baseline SET={which}): {len(uncovered)} items missing")
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as fh:
            fh.write(f"missing_calls={missing}\nbaseline_ok={'false' if uncovered else 'true'}\n")


if __name__ == "__main__":
    main()
