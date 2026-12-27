"""Build starter/mitra from solution/mitra: the seven step functions keep their signatures and docstrings (the
spec) and lose their bodies, which become a hint and `raise NotImplementedError("Step N: ...")`. Everything else,
the measuring harness included, stays identical. Maintainers run it after changing the solution; it replaces
starter/mitra, your work included, so it asks for --force when that folder exists:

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
    ("corpus.py", "chunk_document", "1",
     "loop over SECTION.findall(doc.body), which yields (heading, section id, text) for every level-2 section; strip "
     "the text. Count the lines that start with '|': above TABLE_LINES, find the first of them, keep it and the next "
     "line as the header, and cut the rows after them into groups of ROWS_PER_PIECE, the first group after the "
     "lines that come before the table. Number the pieces from 1 only when there is more than one"),
    ("corpus.py", "validity_intervals", "2",
     "build {doc_id: document} and {older doc_id: newer doc_id} from every `supersedes`; a document's successor is "
     "its own `superseded_by` or the one that supersedes it. valid_from is its effective_date, valid_to the "
     "successor's effective_date (None without one); raise ValueError when the successor is not in `docs`"),
    ("store.py", "policy_sql", "3a",
     "three statements: ALTER TABLE ... ENABLE ROW LEVEL SECURITY; CREATE POLICY customer_read ON ... FOR SELECT TO "
     "mitra_customer USING (...); and staff_read for mitra_staff. Use the TABLE constant for the table name"),
    ("store.py", "search_sql", "3b",
     "SELECT id, embedding <=> %(q)s AS distance FROM TABLE WHERE valid_from <= %(as_of)s AND (valid_to ...) ORDER BY "
     "the distance operator itself, then id, LIMIT %(k)s. Nothing about access: row-level security adds it"),
    ("metrics.py", "recall_at_k", "4",
     "turn ranking[:k] into a set (a split section may appear twice), intersect it with `must` and divide by "
     "len(must)"),
    ("answer.py", "verify_citations", "5a",
     "for each citation look up chunks.get(c.get('chunk_id')); it is True only when that text exists and the "
     "flat() quote is non-empty and inside the flat() text"),
    ("answer.py", "decide_status", "5b",
     "test the decline first (answer.strip().lower().startswith(DECLINE.lower())); then 'answered' needs at least "
     "one check and all of them True; anything else is 'unsupported'"),
]


def stub(path: Path, name: str, step: str, hint: str) -> None:
    src = path.read_text(encoding="utf-8")
    fn = next(n for n in ast.parse(src).body if isinstance(n, ast.FunctionDef) and n.name == name)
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
    dst = LAB / "starter" / "mitra"
    if dst.exists() and "--force" not in sys.argv[1:]:
        raise SystemExit(f"{dst.relative_to(LAB)} exists and would be replaced, your work included: run again with "
                         "--force to rebuild it from solution/")
    if dst.exists():
        shutil.rmtree(dst)
    shutil.copytree(LAB / "solution" / "mitra", dst, ignore=shutil.ignore_patterns("__pycache__"))
    for rel, name, step, hint in STEPS:
        stub(dst / rel, name, step, hint)
    init = dst / "__init__.py"
    text = init.read_text(encoding="utf-8")
    assert text.count('(lab 5, project P2)."""') == 1
    init.write_text(text.replace('(lab 5, project P2)."""', '(lab 5, project P2): your version, steps 1 to 5."""'),
                    encoding="utf-8")
    print(f"wrote starter/mitra with {len(STEPS)} functions to complete in {len({s[2][0] for s in STEPS})} steps")


if __name__ == "__main__":
    main()
