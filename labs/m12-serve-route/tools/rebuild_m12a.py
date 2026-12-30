"""Rebuild lab 12a's tuned router with lab 12a's own code, when its artefacts are gone (a fresh laptop, a reset
sandbox). Lab 12b serves the GGUF this produces.

    python tools/rebuild_m12a.py train --max-minutes 25      # repeat until it prints "training complete"
    python tools/rebuild_m12a.py export --llama-cpp ~/llama.cpp
    python tools/rebuild_m12a.py ollama_check --out ~/.cache/pravah-m12b/test-ollama.jsonl

Each subcommand is `python -m pravah_router.<subcommand>` from ../m12-small-model/solution (or your own lab 12a
starter: set PRAVAH_ROUTER), with one setting changed and only when you ask for it: `--micro-batch 2` applies lab
12a's README advice for a run killed for memory (micro-batch 2 with 8 accumulation steps: the same effective batch of
16, the same examples per step and the same loss, about half the activation memory); `--checkpoint-minutes 1` saves
the resumable checkpoint more often, so a run that keeps being killed loses less (the checkpoint stores the optimiser,
the schedule, the data position and the random state, so resuming does not change the result). The build sandbox
used the second one: its 30 GB are shared with other jobs, and the 12 GB training process was killed whenever they
peaked. Everything goes to M12_WORK (default ~/.cache/pravah-m12a), exactly as lab 12a's commands write it.
"""
from __future__ import annotations

import os
import runpy
import sys
from pathlib import Path

LAB = Path(__file__).resolve().parents[1]
ROUTER = Path(os.environ.get("PRAVAH_ROUTER", LAB.parent / "m12-small-model" / "solution")).expanduser()
COMMANDS = ("train", "predict", "evaluate", "export", "ollama_check")


def main(argv: list[str]) -> int:
    if not argv or argv[0] not in COMMANDS:
        print(f"usage: rebuild_m12a.py {{{','.join(COMMANDS)}}} [--micro-batch 2] [--checkpoint-minutes 1] "
              "[lab 12a's options]")
        return 2
    cmd, rest = argv[0], argv[1:]
    micro = minutes = None
    if "--micro-batch" in rest:
        i = rest.index("--micro-batch")
        micro = int(rest[i + 1])
        del rest[i:i + 2]
    if "--checkpoint-minutes" in rest:
        i = rest.index("--checkpoint-minutes")
        minutes = float(rest[i + 1])
        del rest[i:i + 2]
    if not (ROUTER / "pravah_router" / "__init__.py").exists():
        raise SystemExit(f"lab 12a's package is missing at {ROUTER}; keep ../m12-small-model next to this lab")
    sys.path.insert(0, str(ROUTER))
    os.chdir(ROUTER)
    if micro is not None:
        from pravah_router import config as C
        if 16 % micro:
            raise SystemExit("--micro-batch must divide the effective batch of 16")
        C.RECIPES["short"] = {**C.RECIPES["short"], "micro_batch": micro, "accumulation": 16 // micro}
        print(f"lab 12a's recipe with micro-batch {micro} x {16 // micro} accumulation steps (effective batch 16)")
    if minutes is not None:
        from pravah_router import config as C
        C.RECIPES["short"] = {**C.RECIPES["short"], "checkpoint_minutes": minutes}
        print(f"lab 12a's recipe with a resumable checkpoint every {minutes:g} minutes")
    sys.argv = [f"pravah_router.{cmd}", *rest]
    runpy.run_module(f"pravah_router.{cmd}", run_name="__main__", alter_sys=True)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
