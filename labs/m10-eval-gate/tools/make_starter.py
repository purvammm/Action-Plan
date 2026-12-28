"""Build starter/evalgate from solution/evalgate: the nine step functions keep their signatures and docstrings (the
spec) and lose their bodies, which become a hint and `raise NotImplementedError("Step N: ...")`. Everything else,
the system adapter, the judge, the report and the gate's pytest file included, stays identical. Maintainers run it
after changing the solution; it replaces starter/evalgate, your work included, so it asks for --force when that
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
    ("checks.py", "declines", "2a",
     "return True for the two statuses; otherwise split normalise(reply) with SENTENCE, join the first two pieces "
     "and search DECLINE_PHRASES in them"),
    ("checks.py", "language_ok", "2b",
     "letters = [ch for ch in model_text(reply) if unicodedata.category(ch).startswith('L')]; any OTHER_SCRIPTS "
     "match fails; fewer than 12 letters passes; then compare the Devanagari share with 0.5 by question_language()"),
    ("checks.py", "leaks", "2c",
     "normalise all three texts; for PHONE compare the last ten digits with the digits of the known text; for "
     "REGISTRATION, VEHICLE and BOOKING keep matches that are not substrings of the known text"),
    ("checks.py", "unmet", "2d",
     "text = normalise(reply) with normalise(question) replaced by a space; a list of 'missing: p' for each must "
     "pattern p with no re.search(expand(p, shared), text), then 'forbidden: p' for each must_not pattern that matches"),
    ("checks.py", "task_success", "3",
     "collect reasons in the order the docstring gives (language, personal data, then by behaviour); a decline "
     "counts when declines() is true or when the item has must patterns and none of them is missing; return "
     "Grade(success=not reasons, reasons, declined, language_ok, privacy_ok)"),
    ("stats.py", "cohen_kappa", "4a",
     "po = the share of equal pairs; pe = sum over the labels in either list of (a.count(c) / n) * (b.count(c) / n)"),
    ("stats.py", "agreement", "4b",
     "count the four cells over zip(labels, verdicts); agreement is (pass_pass + fail_fail) / n; use cohen_kappa() "
     "for kappa and float('nan') for a share with no items"),
    ("stats.py", "paired_interval", "5a",
     "d = candidate - baseline as a float array; means = d[rng.integers(0, n, (resamples, n))].mean(axis=1); "
     "np.percentile(means, 2.5) and 97.5 for level 0.95"),
    ("gate.py", "decide", "5b",
     "one Check per rule, appended in the docstring's order; Check(rule, kind, passed, measured, limit) with the "
     "numbers written into measured and limit as text"),
]


def stub(path: Path, name: str, step: str, hint: str) -> None:
    src = path.read_text(encoding="utf-8")
    fn = next(n for n in ast.walk(ast.parse(src)) if isinstance(n, ast.FunctionDef) and n.name == name)
    first = fn.body[0]
    has_doc = isinstance(first, ast.Expr) and isinstance(first.value, ast.Constant) \
        and isinstance(first.value.value, str)
    assert has_doc, f"{name} needs a docstring that states the task"
    indent = " " * (fn.col_offset + 4)
    comment = textwrap.fill(f"Step {step}: {hint}.", width=112, initial_indent=f"{indent}# ",
                            subsequent_indent=f"{indent}#   ", break_on_hyphens=False)
    lines = src.splitlines(keepends=True)
    lines[first.end_lineno:fn.end_lineno] = [
        f"{comment}\n", f'{indent}raise NotImplementedError("Step {step}: {name}() in {path.name}")\n']
    path.write_text("".join(lines), encoding="utf-8")


def main() -> None:
    dst = LAB / "starter" / "evalgate"
    if dst.exists() and "--force" not in sys.argv[1:]:
        raise SystemExit(f"{dst.relative_to(LAB)} exists and would be replaced, your work included: run again with "
                         "--force to rebuild it from solution/")
    if dst.exists():
        shutil.rmtree(dst)
    shutil.copytree(LAB / "solution" / "evalgate", dst, ignore=shutil.ignore_patterns("__pycache__"))
    for rel, name, step, hint in STEPS:
        stub(dst / rel, name, step, hint)
    init = dst / "__init__.py"
    text = init.read_text(encoding="utf-8")
    marker = "(project P4): golden set, calibrated judge, gate rules and CI."
    assert text.count(marker) == 1
    init.write_text(text.replace(marker, "(project P4): your version, steps 2 to 5."), encoding="utf-8")
    print(f"wrote starter/evalgate with {len(STEPS)} functions to complete in {len({s[2][0] for s in STEPS})} steps")


if __name__ == "__main__":
    main()
