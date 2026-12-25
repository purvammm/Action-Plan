"""Build starter/extractor from solution/extractor: the step functions keep their docstrings (the spec) and lose
their bodies, which become `raise NotImplementedError("Step N: ...")`. Run it after changing the solution:

  uv run python tools/make_starter.py
"""
from __future__ import annotations

import ast
import shutil
from pathlib import Path

LAB = Path(__file__).resolve().parent.parent
STEPS = [
    ("prompt.py", "calendar", 1, "write 'Calendar:' and then one line per day for `days` days from the received date, "
     "exactly as the docstring shows ('Mon 06 Jul 2026 = 2026-07-06 (received)'); _day(date) writes the 'Mon 06 Jul 2026' part"),
    ("prompt.py", "messages", 2, "turn each worked example into a user turn (render_email) and an assistant turn (its gold "
     "label as json.dumps(..., ensure_ascii=False) without DERIVED_IN_CODE), then add the email to extract"),
    ("extract.py", "extract_one", 3, "the bounded repair loop: ask, validate, send the errors back as a repair turn, at "
     "most max_repairs times; retry a cut-off answer with twice the max_output_tokens; never repair a refusal"),
    ("extract.py", "fallback_request", 4, "the unknown path: a valid ServiceRequest with nothing guessed that tells a "
     "service adviser to read the email"),
    ("rules.py", "vehicle_decides_model", 5, "set scooter_model from a valid vehicle ID (normalise_vehicle_id, "
     "model_from_vehicle_id); leave an ID that does not parse alone"),
    ("rules.py", "water_ingress_rules", 5, "E-17 sets water_ingress; water ingress raises urgency to at least high and "
     "sets issue_category water_ingress unless it is roadside_assistance"),
    ("rules.py", "needs_human_rule", 5, "set needs_human to True exactly when human_reason is not 'none'"),
]


def stub(path: Path, name: str, step: int, what: str) -> None:
    src = path.read_text(encoding="utf-8")
    node = next(n for n in ast.parse(src).body if isinstance(n, ast.FunctionDef) and n.name == name)
    first = node.body[0]
    has_doc = isinstance(first, ast.Expr) and isinstance(first.value, ast.Constant) and isinstance(first.value.value, str)
    start = first.end_lineno if has_doc else first.lineno - 1
    indent = " " * (node.col_offset + 4)
    lines = src.splitlines(keepends=True)
    lines[start:node.end_lineno] = [f"{indent}# Step {step}: {what}.\n",
                                    f'{indent}raise NotImplementedError("Step {step}: {name}() in {path.name}")\n']
    path.write_text("".join(lines), encoding="utf-8")


def main() -> None:
    dst = LAB / "starter" / "extractor"
    if dst.exists():
        shutil.rmtree(dst)
    shutil.copytree(LAB / "solution" / "extractor", dst, ignore=shutil.ignore_patterns("__pycache__"))
    for rel, name, step, what in STEPS:
        stub(dst / rel, name, step, what)
    init = dst / "__init__.py"
    init.write_text(init.read_text(encoding="utf-8").replace('(lab 3, project P1)."""',
                                                             '(lab 3, project P1): your version, steps 1 to 5."""'),
                    encoding="utf-8")
    print(f"starter/extractor written with {len(STEPS)} stubs in {len({s[2] for s in STEPS})} steps")


if __name__ == "__main__":
    main()
