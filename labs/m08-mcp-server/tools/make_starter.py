"""Build starter/pravah_mcp from solution/pravah_mcp: the five step functions keep their signatures and docstrings
(the spec) and lose their bodies, which become a hint and `raise NotImplementedError("Step N: ...")`. Everything
else stays identical, including every tool definition, so the starter serves exactly the pinned definitions and
only the behaviour tests fail. Maintainers run it after changing the solution; it replaces starter/pravah_mcp,
your work included, so it asks for --force when that folder exists:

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
    ("server.py", "tool_error", "1",
     "body = e.to_dict()['error']; keep the keys of ERROR_FIELDS, in that order, whose value is not None, and "
     "return ToolError(json.dumps(that_dict, ensure_ascii=False))"),
    ("manual.py", "top_k", "2",
     "scores = vectors @ query; keep the indices whose chunk passes the access and date filters; sort them by "
     "(-float(scores[i]), chunks[i].id) and return [(i, float(scores[i])) for the first k]"),
    ("auth.py", "PravahTokenVerifier.verify", "3",
     "decoded = jwt.decode_complete(...) as the docstring says; None unless decoded['header'].get('typ') is in "
     "ACCESS_TOKEN_TYPES; claims = decoded['payload']; api_credential(claims['sub']); catch jwt.InvalidTokenError "
     "and KeyError and return None; otherwise build and return the AccessToken"),
    ("pins.py", "check_pins", "4",
     "for each tool, name = definition(tool)['name']; the verdict is 'new' when lock has no such name, 'changed' "
     "when lock[name] != fingerprint(tool), else 'ok' (and the name is allowed); then every name in lock without a "
     "verdict is 'removed'"),
    ("host.py", "model_tools", "5",
     "allowed, verdicts = check_pins(lock, tools); for each tool in order whose name is in both allowed and allow, "
     "copy.deepcopy its definition(tool)['inputSchema'], drop each HOST_FILLED name from 'properties' and from "
     "'required', and append {'name', 'description', 'parameters'}; return (defs, verdicts)"),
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
    dst = LAB / "starter" / "pravah_mcp"
    if dst.exists() and "--force" not in sys.argv[1:]:
        raise SystemExit(f"{dst.relative_to(LAB)} exists and would be replaced, your work included: run again with "
                         "--force to rebuild it from solution/")
    if dst.exists():
        shutil.rmtree(dst)
    shutil.copytree(LAB / "solution" / "pravah_mcp", dst, ignore=shutil.ignore_patterns("__pycache__"))
    for rel, dotted, step, hint in STEPS:
        stub(dst / rel, dotted, step, hint)
    init = dst / "__init__.py"
    text = init.read_text(encoding="utf-8")
    assert text.count('(lab 8, project P3)."""') == 1
    init.write_text(text.replace('(lab 8, project P3)."""', '(lab 8, project P3): your version, steps 1 to 5."""'),
                    encoding="utf-8")
    print(f"wrote starter/pravah_mcp with {len(STEPS)} functions to complete, one per step")


if __name__ == "__main__":
    main()
