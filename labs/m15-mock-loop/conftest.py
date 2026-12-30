"""Test set-up for lab 15b. MOCK_PKG picks the coding round's code under test: starter (yours, the default) or
solution. score.py and the rubric live at the top of the lab, so the lab folder goes on the path too."""
from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent
PKG = os.environ.get("MOCK_PKG", "starter")
if PKG not in ("starter", "solution"):
    raise pytest.UsageError(f"MOCK_PKG must be starter or solution, not {PKG!r}")
for path in (ROOT, ROOT / PKG):            # the package under test ends up first
    sys.path.insert(0, str(path))


def pytest_report_header(config):
    return f"coding round under test: {PKG}/citecheck.py"
