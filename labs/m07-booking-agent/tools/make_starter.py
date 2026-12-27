"""Build starter/booking_agent from solution/booking_agent: the six step functions in guards.py keep their
signatures and docstrings (the spec) and lose their bodies, which become a hint and
`raise NotImplementedError("Step N: ...")`. Everything else (the loop, the tool layer, the traces, the recorder and
the scenario runner) stays identical. Maintainers run it after changing the solution; it replaces
starter/booking_agent, your work included, so it asks for --force when that folder exists:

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
    ("guards.py", "ApprovalGate.decide", "1",
     "return 'not_needed' for a tool outside APPROVAL_REQUIRED and 'blocked' when `turn` is in self.declined_turns; "
     "otherwise call self.approve(turn, tool, dict(args)), treat anything but exactly 'approve' as 'deny', and add "
     "the turn to self.declined_turns after a denial"),
    ("guards.py", "IdempotencyKeys.key_for", "2",
     "act = self.action(tool, args); the first time you see `act`, store f'apv-{self.prefix}-{n:03d}' in "
     "self.keys, with n counting the actions of this conversation from 1; return self.keys[act]"),
    ("guards.py", "retry_plan", "3",
     "None from the second attempt on; for 429, error.get('retry_after_s') (1.0 when it is missing) limited to 0 to "
     "config.MAX_RETRY_WAIT_S; 1.0 for 500 and 504; None for every other status"),
    ("guards.py", "LoopDetector.observe", "4",
     "return None when ok. Otherwise build (tool, canonical_args(args)), note whether self.failed already holds it, "
     "add it, and count the failure in self.failures[tool]; a repeat is 'repeated_failing_call', reaching "
     "self.max_failures is 'tool_keeps_failing', anything else None"),
    ("guards.py", "TurnBudget.can_call_tool", "5",
     "compare self.tool_calls with self.max_tool_calls"),
    ("guards.py", "TurnBudget.exhausted", "5",
     "compare self.steps with self.max_steps, then self.tokens with self.max_tokens, then self.now() - "
     "self.started with self.deadline_s, and return the reason of the first budget that is used up"),
]


def find(tree: ast.Module, dotted: str) -> ast.FunctionDef:
    owner, _, name = dotted.rpartition(".")
    nodes = tree.body
    if owner:
        nodes = next(n for n in tree.body if isinstance(n, ast.ClassDef) and n.name == owner).body
    return next(n for n in nodes if isinstance(n, ast.FunctionDef) and n.name == name)


def stub(path: Path, dotted: str, step: str, hint: str) -> None:
    src = path.read_text(encoding="utf-8")
    fn = find(ast.parse(src), dotted)
    first = fn.body[0]
    has_doc = isinstance(first, ast.Expr) and isinstance(first.value, ast.Constant) and isinstance(first.value.value, str)
    assert has_doc, f"{dotted} needs a docstring that states the task"
    indent = " " * (fn.col_offset + 4)
    comment = textwrap.fill(f"Step {step}: {hint}.", width=112, initial_indent=f"{indent}# ",
                            subsequent_indent=f"{indent}#   ", break_on_hyphens=False)
    lines = src.splitlines(keepends=True)
    lines[first.end_lineno:fn.end_lineno] = [
        f"{comment}\n", f'{indent}raise NotImplementedError("Step {step}: {dotted}() in {path.name}")\n']
    path.write_text("".join(lines), encoding="utf-8")


def main() -> None:
    dst = LAB / "starter" / "booking_agent"
    if dst.exists() and "--force" not in sys.argv[1:]:
        raise SystemExit(f"{dst.relative_to(LAB)} exists and would be replaced, your work included: run again with "
                         "--force to rebuild it from solution/")
    if dst.exists():
        shutil.rmtree(dst)
    shutil.copytree(LAB / "solution" / "booking_agent", dst, ignore=shutil.ignore_patterns("__pycache__"))
    for rel, dotted, step, hint in STEPS:
        stub(dst / rel, dotted, step, hint)
    init = dst / "__init__.py"
    text = init.read_text(encoding="utf-8")
    assert text.count('(lab 7, project P3)."""') == 1
    init.write_text(text.replace('(lab 7, project P3)."""', '(lab 7, project P3): your version, steps 1 to 5."""'),
                    encoding="utf-8")
    print(f"wrote starter/booking_agent with {len(STEPS)} functions to complete in {len({s[2] for s in STEPS})} steps")


if __name__ == "__main__":
    main()
