"""Build starter/pravah_router from solution/pravah_router: the five step functions keep their signatures and
docstrings (the specification) and lose their bodies, which become a hint and `raise NotImplementedError("Step N:
...")`. Everything else (training loop, decoding, export, Ollama check, report, replay) stays identical, so the
starter imports and runs, and the tests and the replay stop at the first step they need. Maintainers run it after
changing the solution; it replaces starter/pravah_router, your work included, so it asks for --force when that
folder exists:

  uv run python tools/make_starter.py --force
"""
from __future__ import annotations

import ast
import shutil
import sys
import textwrap
from pathlib import Path

LAB = Path(__file__).resolve().parent.parent
STEPS = [
    ("data.py", "routing_target", "1",
     "dumps() the five fields of row['label'] named in C.ROUTING_FIELDS, in that order"),
    ("train.py", "encode", "2",
     "tokenise P.render(tok, P.messages(kind, prompt, row)) and D.target(row, kind) + '<|im_end|>' separately "
     "(add_special_tokens=False); drop the shared prefix from the prompt ids when `skip` is given (ValueError if "
     "they do not start with it); return prompt + target ids, and -100 for each prompt id followed by the target ids"),
    ("evaluate.py", "parse_output", "3",
     "json.JSONDecoder().raw_decode() from the first '{'; if that fails or is not a dict, collect every _PAIR match "
     "with json.loads(value), keeping the first value of a key; return (fields, valid_json)"),
    ("evaluate.py", "per_intent_f1", "4",
     "for each label count tp, fp and fn over zip(gold, pred); precision, recall and F1 are 0.0 when undefined; "
     "support is tp + fn"),
    ("evaluate.py", "paired_bootstrap", "5",
     "rng = np.random.default_rng(seed); n times draw idx = rng.integers(0, len(gold), len(gold)) and store "
     "macro_f1 of b minus macro_f1 of a, both on gold[idx]; return the n differences as an array"),
]


def stub(path: Path, name: str, step: str, hint: str) -> None:
    src = path.read_text(encoding="utf-8")
    tree = ast.parse(src)
    fn = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == name)
    first = fn.body[0]
    has_doc = isinstance(first, ast.Expr) and isinstance(first.value, ast.Constant) and isinstance(first.value.value, str)
    body_start = (fn.body[1] if has_doc and len(fn.body) > 1 else first).lineno
    if has_doc and len(fn.body) == 1:
        raise SystemExit(f"{name} has only a docstring")
    lines = src.splitlines(keepends=True)
    indent = " " * (fn.col_offset + 4)
    hint_lines = textwrap.wrap(f"Step {step}: {hint}.", width=110 - len(indent) - 2)
    new = "".join(f"{indent}# {h}\n" for h in hint_lines)
    new += f'{indent}raise NotImplementedError("Step {step}: write {name}() (see the comment above and README, step {step})")\n'
    start, end = body_start - 1, fn.end_lineno
    path.write_text("".join(lines[:start]) + new + "".join(lines[end:]), encoding="utf-8")


def main(argv: list[str]) -> int:
    src, dst = LAB / "solution" / "pravah_router", LAB / "starter" / "pravah_router"
    if dst.exists():
        if "--force" not in argv:
            print(f"{dst} exists (your work?); run with --force to replace it")
            return 1
        shutil.rmtree(dst)
    shutil.copytree(src, dst, ignore=shutil.ignore_patterns("__pycache__"))
    for file, name, step, hint in STEPS:
        stub(dst / file, name, step, hint)
    print(f"wrote {dst} with {len(STEPS)} steps to complete")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
