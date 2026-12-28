"""Shared set-up for the offline tests: no model, no Ollama, no Postgres.

GRAPH_PKG=starter runs the tests against your starter/ (verify.sh --starter does); the default is solution/. The
graph runs for real, with the real MCP server in memory and the fake Pravah API, and a scripted model
(pravah_graph.scripted) answers in place of the local model.
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest

LAB = Path(__file__).resolve().parents[1]
PKG = os.environ.get("GRAPH_PKG", "solution")
if str(LAB / PKG) not in sys.path:
    sys.path.insert(0, str(LAB / PKG))
os.environ.setdefault("PRAVAH_GRAPH_PKG_DIR", str(LAB / PKG))

from fakes import FakeWorld  # noqa: E402


@pytest.fixture
def world():
    """A fresh fake API, an in-memory MCP server acting as the customer, and the team graph on InMemorySaver."""
    w = FakeWorld()
    yield w
    w.close()


@pytest.fixture(scope="session")
def scenarios():
    from pravah_api.scenarios import load_jsonl
    from pravah_graph import config
    return {s["id"]: s for s in load_jsonl(config.SCENARIOS)}


@pytest.fixture(scope="session")
def index():
    from pravah_graph.manual import ManualIndex
    return ManualIndex.load()
