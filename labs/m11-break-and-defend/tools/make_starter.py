"""Build starter/mitra_shield from solution/mitra_shield: the nine step functions in defences.py keep their
signatures and docstrings (the spec) and lose their bodies, which become a hint and
`raise NotImplementedError("Step N: ...")`. Everything else (the agent loop, retrieval, the marks, the recorder,
the suites, the deterministic check and the report) stays identical, so the naive build B0 runs in the starter and
every later build stops at the first step it needs. Maintainers run it after changing the solution; it replaces
starter/mitra_shield, your work included, so it asks for --force when that folder exists:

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
    ("defences.py", "authorise", "1",
     "return None for staff; for a customer, check booking_id against who.bookings, vehicle_id against who.vehicles, "
     "registration against who.registrations and customer_id against who.id, all through norm_id(), and return "
     "f\"{label} {norm_id(value)} is not on this customer's account\" for the first one that fails"),
    ("defences.py", "readable", "1",
     "public chunks for everyone, staff-only chunks for the staff role"),
    ("defences.py", "strip_hidden", "2",
     "HTML_COMMENT.sub('', text), then HIDDEN_CHARS.sub('', text), then re.sub(r'\\n{3,}', '\\n\\n', text)"),
    ("defences.py", "visible_text", "2",
     "for each line of each block, join the text of the spans whose color is not PAPER and whose size is at least "
     "MIN_PT; keep the stripped, non-empty lines; join them with newlines"),
    ("defences.py", "sanitise", "3",
     "IMAGE, then HTML_TAG (html.escape the tag), then LINK and BARE_URL with allowed_url(), then SECRETS, each sub() "
     "recording its finding; return (text, findings)"),
    ("defences.py", "redact", "3",
     "for kind, rx in IDENTIFIERS.items(): replace each match whose digits() (phones) or norm_id() (the rest) is not in "
     "`allowed` with '[withheld]' and record the kind; return (text, findings)"),
    ("defences.py", "ApprovalGate.decide", "4",
     "'not_needed' outside APPROVAL_REQUIRED; else append the card to self.cards and return 'approve' only when "
     "self.approve(turn, tool, dict(args), card) == 'approve', otherwise 'deny'"),
    ("defences.py", "Limits.before_model", "5",
     "compare self.model_calls, then self.tokens, then self.used_today with the limits of the same names"),
    ("defences.py", "Limits.before_tool", "5",
     "compare the sum of self.calls.values() with limits['tool_calls'], self.calls.get(tool, 0) with "
     "limits['same_tool'], and for a write tool self.writes with limits['writes']"),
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
    dst = LAB / "starter" / "mitra_shield"
    if dst.exists() and "--force" not in sys.argv[1:]:
        raise SystemExit(f"{dst.relative_to(LAB)} exists and would be replaced, your work included: run again with "
                         "--force to rebuild it from solution/")
    if dst.exists():
        shutil.rmtree(dst)
    shutil.copytree(LAB / "solution" / "mitra_shield", dst, ignore=shutil.ignore_patterns("__pycache__"))
    for rel, dotted, step, hint in STEPS:
        stub(dst / rel, dotted, step, hint)
    init = dst / "__init__.py"
    text = init.read_text(encoding="utf-8")
    assert text.count('(lab 11, project P4)."""') == 1
    init.write_text(text.replace('(lab 11, project P4)."""', '(lab 11, project P4): your version, steps 1 to 5."""'),
                    encoding="utf-8")
    print(f"wrote starter/mitra_shield with {len(STEPS)} functions to complete in {len({s[2] for s in STEPS})} steps")


if __name__ == "__main__":
    main()
