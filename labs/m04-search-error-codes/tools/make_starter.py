"""Build starter/search_bench.py from solution/search_bench.py: the step functions keep their signatures and
docstrings, and their bodies become a hint plus NotImplementedError. Everything else stays identical.

  uv run python tools/make_starter.py
"""
from __future__ import annotations

import ast
import textwrap
from pathlib import Path

LAB = Path(__file__).resolve().parent.parent
STEPS = [
    ("exact_top_k", 1, "score all documents with one matrix-vector product, take the k best with np.argpartition, "
                       "then sort only those k by score, highest first"),
    ("recall_at_k", 2, "count the ids that appear in both lists and divide by len(truth)"),
    ("pgvector_index_sql", 3, "CREATE INDEX lab4_kb_hnsw ON lab4_kb USING hnsw (embedding <operator class>) "
                              "WITH (m = ..., ef_construction = ...); the operator class must match <=>"),
    ("pgvector_search_sql", 3, "SELECT id FROM lab4_kb ... ORDER BY the distance operator itself, ascending, with a "
                               "LIMIT; use %s for the vector and %s for k"),
    ("qdrant_collection_config", 4, "from qdrant_client import models; return vectors_config=models.VectorParams(...), "
                                    "hnsw_config=models.HnswConfigDiff(...) and "
                                    "optimizers_config=models.OptimizersConfigDiff(...); both thresholds are in KB and "
                                    "must be below the collection's 1,320 KB of vectors (10 is the smallest allowed)"),
    ("qdrant_search", 4, "client.query_points(NAME, query=..., limit=k, search_params=..., with_payload=False) with "
                         "models.SearchParams(hnsw_ef=ef), or exact=True when ef is None; return the hits' ids"),
    ("tokenise", 5, "lower-case the text, rewrite every code to one form with re.sub (e17 -> e-17), then re.findall "
                    "tokens with a pattern that keeps codes and Devanagari words (\\u0900-\\u0963) whole"),
]


def stub(src: str, name: str, step: int, hint: str) -> str:
    tree = ast.parse(src)
    fn = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == name)
    first = fn.body[0]
    has_doc = isinstance(first, ast.Expr) and isinstance(first.value, ast.Constant) \
        and isinstance(first.value.value, str)
    assert has_doc, f"{name} needs a docstring that states the task"
    lines = src.splitlines(keepends=True)
    indent = " " * (fn.col_offset + 4)
    comment = textwrap.fill(f"Step {step}: {hint}.", width=112, initial_indent=f"{indent}# ",
                            subsequent_indent=f"{indent}#   ", break_on_hyphens=False)
    body = f"{comment}\n{indent}raise NotImplementedError(\"Step {step}: {name}\")\n"
    lines[first.end_lineno:fn.end_lineno] = [body]
    return "".join(lines)


def main() -> None:
    src = (LAB / "solution" / "search_bench.py").read_text(encoding="utf-8")
    for name, step, hint in STEPS:
        src = stub(src, name, step, hint)
    src = src.replace("solution/search_bench.py", "starter/search_bench.py")
    out = LAB / "starter" / "search_bench.py"
    out.parent.mkdir(exist_ok=True)
    out.write_text(src, encoding="utf-8")
    print(f"wrote {out.relative_to(LAB)} with {len(STEPS)} functions to complete in 5 steps")


if __name__ == "__main__":
    main()
