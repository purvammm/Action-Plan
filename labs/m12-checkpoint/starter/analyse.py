"""Your analysis of the festive-weekend incident. Run it from the checkpoint folder:

    uv run python starter/analyse.py

It loads the material with the checkpoint's loaders and prints what each file holds; the questions are in
starter/answers.json (each section says what it wants). Compute the answers here, in Python with `json` and the
standard library (pandas is fine if you add it), and write them into starter/answers.json, by hand or with
`save()` below. `python -m checkpoint.grade` checks them. The data is Simulated: a seeded simulator produced it.

Timer: about 15 minutes for the cost cause, 10 for the injection, 15 for the fixes and their evidence, 5 for the
incident note.
"""
from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from checkpoint import cost, data  # noqa: E402

HERE = Path(__file__).resolve().parent


def save(answers: dict) -> None:
    """Write your answers (keys that start with _ are kept as notes)."""
    (HERE / "answers.json").write_text(json.dumps(answers, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")


def main() -> None:
    hours, traces = data.hours(), data.traces()
    print(f"{len(hours)} hourly rows from {hours[0]['hour']} to {hours[-1]['hour']}")
    print("first row:", json.dumps(hours[0]))
    print(f"{len(traces)} traces; sampling: {dict(Counter(t['sampling'] for t in traces))}")
    t = traces[0]
    print(f"first trace {t['trace_id']} ({t['conversation_id']}, prompt v{data.version(t)}): "
          f"{[s['name'] for s in t['spans']]}")
    print("its first chat span:", json.dumps(data.chat_spans(t)[0]["attributes"]))
    print("retrieved:", data.retrieved(t), "| link domains:", data.link_domains(t))
    for d in data.deploys():
        print("deploy:", d["at"], d["service"], "-", d["change"])
    route = cost.route_of(data.chat_spans(t)[0]["attributes"])
    print(f"prices for {route} (USD per 1M tokens, lab 2's table checked {cost.checked()}): {cost.prices(route)}")
    print("Now open starter/answers.json and answer each section; `python -m checkpoint.data --reported` prints the "
          "reported conversation's captured content.")


if __name__ == "__main__":
    main()
