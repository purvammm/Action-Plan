"""Test set-up for the checkpoint. CHECKPOINT_PKG picks the package under test: starter (yours) or solution."""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent
PKG = os.environ.get("CHECKPOINT_PKG", "starter")
if PKG not in ("starter", "solution"):
    raise pytest.UsageError(f"CHECKPOINT_PKG must be starter or solution, not {PKG!r}")
PKG_DIR = ROOT / PKG
for path in (ROOT, ROOT / "tests", PKG_DIR):            # grade.py, fakes.py, then the package under test
    sys.path.insert(0, str(path))
try:
    import llmkit  # noqa: F401  (installed by uv from ../m02-llmkit/solution)
except ImportError:
    sys.path.insert(0, str(ROOT.parent / "m02-llmkit" / "solution" / "src"))


def pytest_report_header(config):
    return f"roadside extractor under test: {PKG}/roadside"


@pytest.fixture(scope="session")
def dev():
    """The five dev emails and the dispatch team's records for them (never the test rows)."""
    import grade
    from roadside.data import emails, split
    ids = split("dev")
    gold = {i: r for i, r in grade.labels().items() if i in ids}
    return {i: {"email": emails()[i], "label": gold[i]["label"]} for i in ids}


@pytest.fixture(scope="session")
def intake_fields(dev):
    return list(next(iter(dev.values()))["label"])


def as_json(record: dict) -> str:
    return json.dumps(record, ensure_ascii=False)
