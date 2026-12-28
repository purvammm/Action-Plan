"""Test set-up. CHECKPOINT_PKG picks the package under test: solution (the default) or starter. No test calls a model
or needs a database: they check the index build itself, before anything is embedded or published."""
from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest

LAB = Path(__file__).resolve().parents[1]
PKG = os.environ.get("CHECKPOINT_PKG", "solution")
if PKG not in ("solution", "starter"):
    raise pytest.UsageError(f"CHECKPOINT_PKG must be solution or starter, not {PKG!r}")
sys.path.insert(0, str(LAB))


def pytest_report_header(config):
    return f"Phase 2 checkpoint under test: {PKG}/ingest.py"


@pytest.fixture(scope="session")
def ingest():
    from checkpoint import harness
    return harness.load_ingest(PKG)


@pytest.fixture(scope="session")
def monitor():
    from checkpoint import harness
    return harness.load_module(PKG, "monitor")
