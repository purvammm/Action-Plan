"""Test set-up. EXTRACTOR_PKG picks the package under test: solution (the default) or starter.

No test calls a model: the repair loop and the unknown path run against a scripted fake client, and the end-to-end
check replays answers recorded from a real local model (fixtures/responses.jsonl).
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import pytest

LAB = Path(__file__).resolve().parents[1]
PKG = os.environ.get("EXTRACTOR_PKG", "solution")
if PKG not in ("solution", "starter"):
    raise pytest.UsageError(f"EXTRACTOR_PKG must be solution or starter, not {PKG!r}")
sys.path.insert(0, str(LAB / PKG))
try:
    import llmkit  # noqa: F401  (installed by uv from ../m02-llmkit/solution)
except ImportError:
    sys.path.insert(0, str(LAB.parent / "m02-llmkit" / "solution" / "src"))

FIXTURES = LAB / "fixtures" / "responses.jsonl"


def pytest_report_header(config):
    return f"extractor under test: {PKG}/extractor"


@pytest.fixture(scope="session")
def E():
    from extractor.data import emails
    return emails()


@pytest.fixture(scope="session")
def L():
    from extractor.data import labels
    return labels()


@pytest.fixture(scope="session")
def recorded():
    return {r["key"]: r for r in map(json.loads, FIXTURES.read_text(encoding="utf-8").splitlines())}


@pytest.fixture(scope="session")
def v3():
    from extractor import prompt
    return prompt.load("v3")
