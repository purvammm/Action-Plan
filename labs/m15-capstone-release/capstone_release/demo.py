"""Run the steps of docs/DEMO.md in the terminal, in order and on time, for the five-minute screen recording.

    ./demo.sh --list          # the steps, their timings and commands; checks the script fits five minutes
    ./demo.sh                 # every step: its commands and their output, then Enter for the next step
    ./demo.sh --auto          # the same, waiting out each step's time instead of Enter
    ./demo.sh 3               # step 3 only (a retake)

A step in DEMO.md is a heading `## 0:40–1:40 · Title`, what you say, and a `console` block whose `$ ` lines are the
commands. They run from this lab's folder with PKG set to the capstone folder, so `make status` and `make check`
describe the release you are showing. A step without commands is narration over another window (the README or the
diagram in the browser).
"""
from __future__ import annotations

import argparse
import os
import re
import subprocess
import sys
import time
from dataclasses import dataclass, field

from .checklist import STEP_RE
from .paths import LAB, capstone


@dataclass
class Step:
    start: int
    end: int
    title: str
    say: str
    commands: list[str] = field(default_factory=list)


def clock(s: int) -> str:
    return f"{s // 60}:{s % 60:02d}"


def parse(md: str) -> list[Step]:
    heads = list(STEP_RE.finditer(md))
    steps = []
    for k, h in enumerate(heads):
        body = md[h.end(): heads[k + 1].start() if k + 1 < len(heads) else len(md)]
        cmds = []
        for block in re.findall(r"```console\n(.*?)```", body, re.S):
            cmds += [ln[2:].strip() for ln in block.splitlines() if ln.startswith("$ ")]
        say = re.sub(r"```.*?```", "", body, flags=re.S).strip()
        a, b, c, d, title = h.groups()
        steps.append(Step(int(a) * 60 + int(b), int(c) * 60 + int(d), title, say, cmds))
    return steps


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--pkg", default=None)
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--auto", action="store_true")
    ap.add_argument("step", nargs="?", type=int)
    a = ap.parse_args(argv)
    cap = capstone(a.pkg)
    path = cap.root / "docs" / "DEMO.md"
    if not path.exists():
        print(f"{path} is missing: write the demo script first (docs/DEMO.md)")
        return 1
    steps = parse(path.read_text(encoding="utf-8"))
    if not steps:
        print("docs/DEMO.md has no timed steps (headings like `## 0:00–0:40 · Title`)")
        return 1
    total = steps[-1].end
    if a.list:
        for n, s in enumerate(steps, 1):
            cmds = "; ".join(s.commands) or "(narration over the browser)"
            print(f"{n}. {clock(s.start)}–{clock(s.end)} {s.title}: {cmds}")
        caught = [s.title for s in steps if "failure caught" in s.title.lower()]
        print(f"{len(steps)} steps, {clock(total)} in all (at most 5:00: {'yes' if total <= 300 else 'NO'}); "
              f"failure caught: {caught[0] if caught else 'NO STEP MARKED'}")
        return 0 if total <= 300 and caught else 1
    env = {**os.environ, "PKG": str(cap.root)}
    chosen = [steps[a.step - 1]] if a.step else steps
    for s in chosen:
        print(f"\n\033[1m{clock(s.start)}–{clock(s.end)}  {s.title}\033[0m", flush=True)
        t0 = time.monotonic()
        for cmd in s.commands:
            print(f"\033[36m$ {cmd}\033[0m", flush=True)
            subprocess.run(["bash", "-c", cmd], cwd=LAB, env=env)
        if a.auto:
            time.sleep(max(0.0, (s.end - s.start) - (time.monotonic() - t0)))
        elif s is not chosen[-1]:
            input("\n[Enter for the next step] ")
    return 0


if __name__ == "__main__":
    sys.exit(main())
