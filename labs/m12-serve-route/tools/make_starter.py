"""Build starter/pravah_serve from solution/pravah_serve: the step functions keep their signatures and docstrings
(the specification) and lose their bodies, which become a hint and `raise NotImplementedError("Step N: ...")`.
Everything else (the server, the load test, the recorders, the policies, the report, the replay) stays identical, so
the starter imports and runs, and the tests and the replay stop at the first step they need. Maintainers run it after
changing the solution; it replaces starter/pravah_serve, your work included, so it asks for --force when that folder
exists:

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
    ("metrics.py", "percentiles", "1",
     "return {f'p{q}': float(np.percentile(np.asarray(values, dtype=float), q)) for q in qs}; NaN for every q when "
     "`values` is empty"),
    ("metrics.py", "request_metrics", "2",
     "TTFT is chunks[0] - sent, e2e is done - sent, the gaps are the differences of consecutive chunks, all in ms; "
     "TPOT is (e2e - TTFT) / (n - 1) with n = rec['n_output_tokens'] (or the number of chunks), None when n <= 1; "
     "with no chunks, TTFT and TPOT are None and the gaps empty"),
    ("cascade.py", "intent_confidence", "3",
     "join the tokens; find '\"' + key + '\"', then the next ':', then the next two double quotes: the value's "
     "characters lie between them; add the logprobs of every token whose [start, end) character span overlaps the "
     "value's span and return math.exp of the sum; 0.0 when the value or any overlapping token is missing"),
    ("cascade.py", "choose_threshold", "4",
     "walk `grid` from low to high; with coverage_accuracy(conf, ok, t) return the first t that keeps at least one "
     "ticket at selective accuracy >= target, as {threshold, coverage, selective_accuracy, kept, met: True}; when "
     "none does, {threshold: 1.01, coverage: 0.0, selective_accuracy: None, kept: 0, met: False}"),
    ("cost.py", "call_usd", "5a",
     "cached tokens (tokens_in x cached_share) at p['cached_input']; the rest at p['input'] times write_factor when "
     "tokens_in >= CACHE_MIN, else times 1; output tokens at p['output']; all prices per 1M tokens, so divide by 1e6"),
    ("cost.py", "cacheable", "5b",
     "0 below CACHE_MIN tokens, else the whole prefix"),
]


def stub(path: Path, name: str, step: str, hint: str) -> None:
    src = path.read_text(encoding="utf-8")
    tree = ast.parse(src)
    fn = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == name)
    first = fn.body[0]
    has_doc = isinstance(first, ast.Expr) and isinstance(first.value, ast.Constant) and isinstance(first.value.value, str)
    if has_doc and len(fn.body) == 1:
        raise SystemExit(f"{name} has only a docstring")
    body_start = (fn.body[1] if has_doc else first).lineno
    lines = src.splitlines(keepends=True)
    indent = " " * (fn.col_offset + 4)
    hint_lines = textwrap.wrap(f"Step {step}: {hint}.", width=110 - len(indent) - 2)
    new = "".join(f"{indent}# {h}\n" for h in hint_lines)
    new += (f'{indent}raise NotImplementedError("Step {step}: write {name}() (see the comment above and README, '
            f'step {step[0]})")\n')
    start, end = body_start - 1, fn.end_lineno
    path.write_text("".join(lines[:start]) + new + "".join(lines[end:]), encoding="utf-8")


def main(argv: list[str]) -> int:
    src, dst = LAB / "solution" / "pravah_serve", LAB / "starter" / "pravah_serve"
    if dst.exists():
        if "--force" not in argv:
            print(f"{dst} exists (your work?); run with --force to replace it")
            return 1
        shutil.rmtree(dst)
    shutil.copytree(src, dst, ignore=shutil.ignore_patterns("__pycache__"))
    for file, name, step, hint in STEPS:
        stub(dst / file, name, step, hint)
    print(f"wrote {dst} with {len(STEPS)} functions to write in 5 steps")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
