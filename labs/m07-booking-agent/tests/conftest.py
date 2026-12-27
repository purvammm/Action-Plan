"""Test set-up. BOOKING_PKG picks the package under test: solution (the default) or starter.

No test calls a model or needs Ollama: the loop tests drive the agent with `ScriptedModel` (tests/fakes.py), which
returns the replies a test writes, and the replay test uses the recorded calls in fixtures/.
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import pytest

LAB = Path(__file__).resolve().parents[1]
PKG = os.environ.get("BOOKING_PKG", "solution")
if PKG not in ("solution", "starter"):
    raise pytest.UsageError(f"BOOKING_PKG must be solution or starter, not {PKG!r}")
sys.path.insert(0, str(LAB / PKG))
sys.path.insert(0, str(Path(__file__).resolve().parent))
try:
    import pravah_api  # noqa: F401  (installed by uv from ../shared/pravah_api)
except ImportError:
    sys.path.insert(0, str(LAB.parent / "shared" / "pravah_api" / "src"))

FIXTURES = LAB / "fixtures" / "model-calls.jsonl"


def pytest_report_header(config):
    return f"booking agent under test: {PKG}/booking_agent"


def pytest_collection_modifyitems(config, items):
    """Run the step tests first, in step order, so the first failure names the step to work on."""
    items.sort(key=lambda item: (0, item.fspath.basename) if item.fspath.basename.startswith("test_step")
               else (1, ""))


@pytest.fixture(scope="session")
def scenarios():
    from booking_agent import config
    from pravah_api.scenarios import load_jsonl
    return {s["id"]: s for s in load_jsonl(config.SCENARIOS)}


@pytest.fixture(scope="session")
def recorded():
    """The recorded model calls, one dict per line of fixtures/model-calls.jsonl."""
    return [json.loads(line) for line in FIXTURES.read_text(encoding="utf-8").splitlines() if line.strip()]


@pytest.fixture()
def store():
    from pravah_api import Store
    return Store.memory()
