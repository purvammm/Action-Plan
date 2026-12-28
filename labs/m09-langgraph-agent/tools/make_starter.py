"""Build starter/pravah_graph from solution/pravah_graph: the five step functions keep their signatures and
docstrings (the spec) and lose their bodies, which become a hint and `raise NotImplementedError("Step N: ...")`.
Everything else stays identical, so the starter builds exactly the requests the recordings were made with once
the steps are done. Maintainers run it after changing the solution; it replaces starter/pravah_graph, your work
included, so it asks for --force when that folder exists:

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
    ("guards.py", "idempotency_key", "1",
     "raw = json.dumps([thread_id, call['id'], call['name'], call['args']], sort_keys=True, ensure_ascii=False); "
     "return 'apv-' + the first 24 hex digits of hashlib.sha256(raw.encode('utf-8'))"),
    ("booking.py", "approval", "2",
     "call = the first call in the last message whose name is in APPROVAL_REQUIRED; args, error = "
     "checked_args(runtime.context, call); an error means Command(goto='tools'); otherwise answer = "
     "interrupt(card_for(call, args), response_schema=Decision); approve: Command(goto='tools', update={'approved': "
     "{**state.get('approved', {}), call['id']: True}}); deny: a ToolMessage(to_model(name, False, body), "
     "tool_call_id=..., name=...) for every call, with not_run_body() as the docstring says, and "
     "Command(goto='agent', update={'messages': those, 'declined': True})"),
    ("guards.py", "next_step", "3",
     "calls = state['messages'][-1].tool_calls; no calls: 'check'; state.get('steps', 0) >= "
     "config.MAX_BOOKING_STEPS or state.get('tokens', 0) >= config.MAX_TOKENS: 'handover'; repeats_a_failure(state): "
     "'handover'; any call name in config.APPROVAL_REQUIRED and not state.get('declined'): 'approval'; else 'tools'"),
    ("graph.py", "plan_from", "4",
     "agents = list(ROUTES.get(str(decision.get('route')), [BOOKING])); tasks = {a: str(decision.get(field) or "
     "'').strip()} with field 'manual_task' for MANUAL and 'booking_task' for BOOKING; with two agents keep only "
     "those with a task (all of them if none has one); return (agents, {a: tasks[a] for a in agents})"),
    ("manual.py", "ManualIndex.search", "5",
     "ids = self.readable(role, as_of); dense = np.max(np.stack([self.vectors[ids] @ q for q in query_vectors]), "
     "axis=0); lex = self.bm25(role, as_of).scores(lexical.tokenize(plan.lexical)); fused = hybrid.weighted(dense, "
     "lex, V1.ALPHA); rank the chunk ids of ids with hybrid.order(); return Hit(chunk, fused score) for the first k"),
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
    dst = LAB / "starter" / "pravah_graph"
    if dst.exists() and "--force" not in sys.argv[1:]:
        raise SystemExit(f"{dst.relative_to(LAB)} exists and would be replaced, your work included: run again with "
                         "--force to rebuild it from solution/")
    if dst.exists():
        shutil.rmtree(dst)
    shutil.copytree(LAB / "solution" / "pravah_graph", dst, ignore=shutil.ignore_patterns("__pycache__"))
    for rel, dotted, step, hint in STEPS:
        stub(dst / rel, dotted, step, hint)
    init = dst / "__init__.py"
    text = init.read_text(encoding="utf-8")
    assert text.count('(lab 9, project P3)."""') == 1
    init.write_text(text.replace('(lab 9, project P3)."""', '(lab 9, project P3): your version, steps 1 to 5."""'),
                    encoding="utf-8")
    print(f"wrote starter/pravah_graph with {len(STEPS)} functions to complete, one per step")


if __name__ == "__main__":
    main()
