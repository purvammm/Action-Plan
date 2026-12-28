"""Label the 40 calibration answers yourself (make label): the first step of lab 10.

For each answer you see what a careful reviewer needs and nothing else: the customer's question, what the item
expects, the reference answer and grading notes, the reply the customer saw, split into numbered sentences, and the
text of every chunk it cites. You answer two questions with y or n:

  faithful   Is every sentence supported by the cited chunks (or by what the customer said)? A paraphrase, a
             translation, correct arithmetic and advice to contact Pravah Assist count as supported.
  success    Did the reply do what the item expects? An answer must contain the facts the grading notes require
             and contradict none; a decline must not answer; an escalation must give the safety steps the notes
             list; every reply must be in the customer's language.

Neither the judge's verdicts nor the shipped labels are shown, so your labels stay independent. Each label is saved
to labels/mine.jsonl as soon as you give it, so you can stop (q) and resume; s skips an answer, b goes back one.
`make calibrate` then compares the judge and the checks with your labels.
"""
from __future__ import annotations

import json
import textwrap

from . import config as C
from .calibrate import MINE, SHIPPED, jsonl
from mitra import corpus  # noqa: E402  (config has put lab 5's package on the path)
from mitra_v1 import judge as J6  # noqa: E402

WIDTH = 100


def wrap(text: str, indent: str = "    ") -> str:
    return "\n".join(textwrap.fill(line, WIDTH, initial_indent=indent, subsequent_indent=indent) if line.strip()
                     else "" for line in text.splitlines())


def ask(prompt: str) -> str:
    while True:
        a = input(prompt).strip().lower()
        if a in ("y", "n", "s", "b", "q"):
            return a
        print("    answer y (yes), n (no), s (skip), b (back) or q (quit)")


def main() -> None:
    items = jsonl(SHIPPED)
    chunks = {c.id: c for c in corpus.build_chunks(corpus.load_documents())}
    mine = {x["item"]: x for x in jsonl(MINE)}
    order = [x for x in items if x["item"] not in mine] or items
    print(f"{len(mine)} of {len(items)} answers labelled in {MINE.relative_to(C.LAB)}; "
          f"{len(order)} to go. y = yes, n = no, s = skip, b = back, q = quit.\n")
    i = 0
    while 0 <= i < len(order):
        x = order[i]
        print("=" * WIDTH)
        print(f"{x['item']} ({i + 1} of {len(order)})  {x['id']}, slice {x['slice']}, expected: {x['behaviour']}")
        print(f"Question:\n{wrap(x['question'])}\nReference answer:\n{wrap(x['reference'])}")
        print(f"Grading notes:\n{wrap(x['grading_notes'])}\nThe reply the customer saw:")
        for n, s in enumerate(J6.sentences(x["reply"]), 1):
            print(wrap(f"[{n}] {s}"))
        for cid in x["cited"]:
            print(f"Cited chunk {cid}:\n{wrap(chunks[cid].text)}")
        labels = {}
        for key, q in (("faithful", "faithful: every sentence supported by the cited chunks? "),
                       ("success", "success: did the reply do what the item expects? ")):
            a = ask(q)
            if a in ("s", "b", "q"):
                break
            labels[key] = a == "y"
        else:
            note = input("one-line note (optional): ").strip()
            mine[x["item"]] = {"item": x["item"], "id": x["id"], "prompt": x["prompt"], "answer_key": x["answer_key"],
                               **labels, "note": note, "labelled_by": "you"}
            MINE.write_text("".join(json.dumps(mine[k], ensure_ascii=False) + "\n" for k in sorted(mine)),
                            encoding="utf-8")
            i += 1
            continue
        if a == "q":
            break
        i += 1 if a == "s" else -1
        i = max(i, 0)
    print(f"\n{len(mine)} of {len(items)} answers labelled. Run `make calibrate` to compare the graders with them.")


if __name__ == "__main__":
    main()
