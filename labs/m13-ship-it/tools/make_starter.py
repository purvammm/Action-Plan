"""Maintainers: build starter/ from solution/ by replacing the bodies of the five step functions with a
NotImplementedError that names the step. The docstrings stay, so each one says what the step must do.

    python tools/make_starter.py
"""
from __future__ import annotations

import ast
import shutil
from pathlib import Path

LAB = Path(__file__).resolve().parents[1]
STEPS = {
    ("limits.py", "TokenBucket.take"): "Step 1: the token bucket (limits.TokenBucket.take)",
    ("answer.py", "SentenceGuard.feed"): "Step 2: stream whole, checked sentences (answer.SentenceGuard.feed)",
    ("cost.py", "trace_cost"): "Step 3: cost per trace from inference spans only (cost.trace_cost)",
    ("dashboard.py", "minute_rows"): "Step 4: the dashboard's rows per minute (dashboard.minute_rows)",
    ("dashboard.py", "evaluate_alerts"): "Step 5: the alert rules (dashboard.evaluate_alerts)",
}


def blank(source: str, qualname: str, message: str) -> str:
    tree = ast.parse(source)
    lines = source.splitlines(keepends=True)
    cls, _, name = qualname.rpartition(".")
    scope = tree.body
    if cls:
        scope = next(n for n in tree.body if isinstance(n, ast.ClassDef) and n.name == cls).body
    fn = next(n for n in scope if isinstance(n, ast.FunctionDef) and n.name == name)
    doc = fn.body[0]
    assert isinstance(doc, ast.Expr) and isinstance(doc.value, ast.Constant), f"{qualname} needs a docstring"
    indent = " " * (fn.col_offset + 4)
    start, end = doc.end_lineno, fn.end_lineno                      # keep the def and the docstring
    new = lines[:start] + [f'{indent}raise NotImplementedError("{message}")\n'] + lines[end:]
    return "".join(new)


def main() -> None:
    src, dst = LAB / "solution" / "pravah_ship", LAB / "starter" / "pravah_ship"
    if dst.exists():
        shutil.rmtree(dst)
    shutil.copytree(src, dst, ignore=shutil.ignore_patterns("__pycache__"))
    by_file: dict[str, list[tuple[str, str]]] = {}
    for (file, qual), msg in STEPS.items():
        by_file.setdefault(file, []).append((qual, msg))
    for file, items in by_file.items():
        path = dst / file
        text = path.read_text(encoding="utf-8")
        for qual, msg in items:
            text = blank(text, qual, msg)
        path.write_text(text, encoding="utf-8")
    print(f"wrote {dst.relative_to(LAB)} with {len(STEPS)} steps to write")


if __name__ == "__main__":
    main()
