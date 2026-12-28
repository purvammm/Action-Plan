"""Build starter/mitra_v1 from solution/mitra_v1: the eight step functions keep their signatures and docstrings (the
spec) and lose their bodies, which become a hint and `raise NotImplementedError("Step N: ...")`. Everything else,
the measuring harness included, stays identical. Maintainers run it after changing the solution; it replaces
starter/mitra_v1, your work included, so it asks for --force when that folder exists:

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
    ("lexical.py", "compute_idf", "1a",
     "raw = {t: math.log(self.n - df + 0.5) - math.log(df + 0.5) for t, df in self.df.items()}; the floor is "
     "self.epsilon * sum(raw.values()) / len(raw); return the dict with every negative value replaced by the floor"),
    ("lexical.py", "scores", "1b",
     "start from np.zeros(self.n); precompute norm = k1 * (1 - b + b * self.doc_len / self.avgdl) once; for each "
     "query token that is in self.idf, build tf = np.array([counts.get(q, 0) for counts in self.tf]) and add "
     "self.idf[q] * tf * (k1 + 1) / (tf + norm)"),
    ("hybrid.py", "weighted", "2a",
     "two calls of minmax() and one line of arithmetic"),
    ("hybrid.py", "rrf", "2b",
     "a dict of fused scores: for ranking in rankings, for rank, cid in enumerate(ranking, 1): add 1 / (k + rank); "
     "then sorted(fused, key=lambda cid: (-fused[cid], cid))"),
    ("rewrite.py", "added_entities", "3a",
     "entities() already lower-cases and matches; a set difference, sorted"),
    ("rewrite.py", "plan_query", "3b",
     "start with QueryPlan(language=detect_language(question), question=question, dense=[question], "
     "lexical=question); condense first (check added_entities against the history and the question joined), "
     "then translate the text you will search with; record refusals as 'condense: ...' or 'translate: ...'"),
    ("judge.py", "faithfulness_score", "4",
     "None for an empty list; otherwise the share of items whose 'supported' is true"),
    ("stats.py", "paired_bootstrap", "5",
     "d = after - before as a float array; rng = np.random.default_rng(seed); boot = [d[rng.integers(0, n, n)].mean() "
     "for _ in range(n_boot)]; np.percentile(boot, 2.5) and 97.5"),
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
    dst = LAB / "starter" / "mitra_v1"
    if dst.exists() and "--force" not in sys.argv[1:]:
        raise SystemExit(f"{dst.relative_to(LAB)} exists and would be replaced, your work included: run again with "
                         "--force to rebuild it from solution/")
    if dst.exists():
        shutil.rmtree(dst)
    shutil.copytree(LAB / "solution" / "mitra_v1", dst, ignore=shutil.ignore_patterns("__pycache__"))
    for rel, name, step, hint in STEPS:
        stub(dst / rel, name, step, hint)
    init = dst / "__init__.py"
    text = init.read_text(encoding="utf-8")
    marker = "(lab 6, project P2)."
    assert text.count(marker) == 1
    init.write_text(text.replace(marker, "(lab 6, project P2): your version, steps 1 to 5."), encoding="utf-8")
    print(f"wrote starter/mitra_v1 with {len(STEPS)} functions to complete in {len({s[2][0] for s in STEPS})} steps")


if __name__ == "__main__":
    main()
