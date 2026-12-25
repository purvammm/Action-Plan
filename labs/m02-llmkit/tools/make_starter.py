"""Build starter/ from solution/ by replacing the bodies of the step functions with NotImplementedError.

  uv run python tools/make_starter.py
"""
from __future__ import annotations

import ast
import shutil
from pathlib import Path

LAB = Path(__file__).resolve().parent.parent
STEPS = [
    ("adapters/ollama.py", "OllamaAdapter.body", 1, "map the canonical request to Ollama's /api/chat body: fold system and developer rules into one system message, put num_predict, temperature, top_p, seed and stop in options, set think and format"),
    ("adapters/ollama.py", "OllamaAdapter.parse", 1, "turn Ollama's response into a Result: text, normalised stop (STOP table), usage from prompt_eval_count and eval_count"),
    ("adapters/anthropic.py", "AnthropicAdapter.usage", 2, "normalise usage: input = input_tokens + cache reads + cache writes; cached_input = cache reads; cache_write = cache writes"),
    ("adapters/anthropic.py", "AnthropicAdapter.parse", 2, "join the text blocks, map stop_reason with the STOP table, use self.usage() and the request-id header"),
    ("retry.py", "backoff_delay", 3, "return the server's retry_after (capped at policy.max_retry_after) if it gave one, else full jitter: rand() * min(max_delay, base_delay * 2 ** (attempt - 1))"),
    ("retry.py", "call_with_retries", 3, "call fn; on a retryable LLMError (and should_retry is not False) sleep backoff_delay and try again, up to policy.max_attempts; return (result, attempts)"),
    ("budget.py", "Budget.check", 4, "roll over at midnight, then raise BudgetExceeded if used + estimated_tokens would pass daily_tokens"),
    ("budget.py", "Budget.add", 4, "roll over at midnight, add the tokens, and save {day, used} to self.path when it is set"),
    ("costlog.py", "PriceTable.cost", 5, "USD for one call: fresh input, cached input, cache writes and output tokens times their prices per 1M tokens; None for an unknown model"),
    ("client.py", "Client.complete", 6, "for each route in order: call_with_retries(self._send_once); re-raise FATAL errors; remember other errors and try the next route; on success set attempts, add a fall-back warning, call self._account and return; raise AllBackendsFailed at the end"),
]


def stub(path: Path, qualname: str, step: int, what: str) -> None:
    src = path.read_text(encoding="utf-8")
    tree = ast.parse(src)
    cls_name, _, fn_name = qualname.rpartition(".")
    target = None
    for node in ast.walk(tree):
        if cls_name and isinstance(node, ast.ClassDef) and node.name == cls_name:
            target = next(n for n in node.body if isinstance(n, ast.FunctionDef) and n.name == fn_name)
        elif not cls_name and isinstance(node, ast.FunctionDef) and node.name == fn_name and node.col_offset == 0:
            target = node
    assert target is not None, qualname
    lines = src.splitlines(keepends=True)
    first = target.body[0]
    keep_doc = isinstance(first, ast.Expr) and isinstance(getattr(first, "value", None), ast.Constant) and isinstance(first.value.value, str)
    start = (first.end_lineno if keep_doc else first.lineno - 1)
    if not keep_doc:
        start = target.body[0].lineno - 1
    indent = " " * (target.col_offset + 4)
    new = f'{indent}# Step {step}: {what}.\n{indent}raise NotImplementedError("Step {step}: {qualname}")\n'
    lines[start:target.end_lineno] = [new]
    path.write_text("".join(lines), encoding="utf-8")


def main() -> None:
    dst = LAB / "starter" / "src" / "llmkit"
    if dst.exists():
        shutil.rmtree(dst)
    shutil.copytree(LAB / "solution" / "src" / "llmkit", dst, ignore=shutil.ignore_patterns("__pycache__"))
    for rel, qual, step, what in STEPS:
        stub(dst / rel, qual, step, what)
    print(f"starter written with {len(STEPS)} stubs")


if __name__ == "__main__":
    main()
