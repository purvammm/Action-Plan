"""Test set-up. M12_PKG picks the package under test: solution (the default) or starter.

No test loads a model, needs a GPU or calls Ollama. The step tests check the five functions you write (tests named
test_step1 to test_step5 run first, in order); test_prompts.py and test_fixtures.py check the prompt files and the
recorded run that verify replays.
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import pytest

LAB = Path(__file__).resolve().parents[1]
PKG = os.environ.get("M12_PKG", "solution")
if PKG not in ("solution", "starter"):
    raise pytest.UsageError(f"M12_PKG must be solution or starter, not {PKG!r}")
sys.path.insert(0, str(LAB / PKG))
FIXTURES = LAB / "fixtures"


def pytest_report_header(config):
    return f"package under test: {PKG}/pravah_router"


def pytest_collection_modifyitems(config, items):
    """Run the step tests first, in step order, so the first failure names the step to work on."""
    items.sort(key=lambda item: (0, item.fspath.basename) if item.fspath.basename.startswith("test_step")
               else (1, item.fspath.basename))


def load(path: Path) -> list[dict]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


class FakeTokeniser:
    """Stands in for the Qwen3.5 tokeniser: the same chat layout, one token per character."""

    def apply_chat_template(self, messages, tokenize=False, add_generation_prompt=True, enable_thinking=False):
        text = "".join(f"<|im_start|>{m['role']}\n{m['content']}<|im_end|>\n" for m in messages)
        return text + ("<|im_start|>assistant\n<think>\n\n</think>\n\n" if add_generation_prompt else "")

    def __call__(self, text, add_special_tokens=False):
        return {"input_ids": [ord(c) for c in text]}


@pytest.fixture
def tok():
    return FakeTokeniser()
