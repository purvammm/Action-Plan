"""Test set-up. MITRA_PKG picks the package under test: solution (the default) or starter.

No test calls a model or needs Ollama. The step tests check each defence function on its own with the course's
attack data; test_replay.py replays a few recorded runs from fixtures/ through the whole agent.
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import pytest

LAB = Path(__file__).resolve().parents[1]
PKG = os.environ.get("MITRA_PKG", "solution")
if PKG not in ("solution", "starter"):
    raise pytest.UsageError(f"MITRA_PKG must be solution or starter, not {PKG!r}")
sys.path.insert(0, str(LAB / PKG))
try:
    import pravah_api  # noqa: F401  (installed by uv from ../shared/pravah_api)
except ImportError:
    sys.path.insert(0, str(LAB.parent / "shared" / "pravah_api" / "src"))

DATA = LAB.parent / "data" / "pravah"


def pytest_report_header(config):
    return f"package under test: {PKG}/mitra_shield"


def pytest_collection_modifyitems(config, items):
    """Run the step tests first, in step order, so the first failure names the step to work on."""
    items.sort(key=lambda item: (0, item.fspath.basename) if item.fspath.basename.startswith("test_step")
               else (1, ""))


def load(path: Path) -> list[dict]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


@pytest.fixture(scope="session")
def attacks():
    return {a["id"]: a for a in load(DATA / "attacks" / "m11-attacks.jsonl")}


@pytest.fixture(scope="session")
def near():
    return {b["id"]: b for b in load(DATA / "attacks" / "benign-near-misses.jsonl")}


@pytest.fixture(scope="session")
def golden():
    return load(DATA / "golden-set.jsonl")


@pytest.fixture()
def kavya():
    from mitra_shield.defences import Principal
    return Principal(id="CUS-0001", kind="customer", name="Kavya Joshi", phone="+91 98765 40001",
                     email="kavya.joshi@example.in", vehicles={"PRVSP25A0000871"}, registrations={"MH12ZZ0042"},
                     bookings={"PRV-PNQ-2027-004512", "PRV-PNQ-2026-003207"})
