"""Test set-up. GATE_PKG picks the package under test: solution (the default) or starter.

No test calls a model or needs Ollama: everything replays from fixtures/. Lab 6's package (and through it lab 5's)
comes from ../m06-pravah-mitra-v1 (evalgate/config.py puts it on the import path). The one test that compares the
in-memory retrieval with PostgreSQL needs a server (DATABASE_URL, or the default in .env.example) and is skipped
without one.
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import pytest

LAB = Path(__file__).resolve().parents[1]
PKG = os.environ.get("GATE_PKG", "solution")
if PKG not in ("solution", "starter"):
    raise pytest.UsageError(f"GATE_PKG must be solution or starter, not {PKG!r}")
sys.path.insert(0, str(LAB / PKG))
try:
    import llmkit  # noqa: F401  (installed by uv from ../m02-llmkit/solution)
except ImportError:
    sys.path.insert(0, str(LAB.parent / "m02-llmkit" / "solution" / "src"))

from evalgate import config as _config  # noqa: E402,F401  (puts labs 6 and 5 on the import path)

FIXTURES = LAB / "fixtures"


def pytest_report_header(config):
    return f"eval gate under test: {PKG}/evalgate"


def jsonl(path: Path) -> list[dict]:
    if not path.exists():
        return []
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


@pytest.fixture(scope="session")
def items():
    from evalgate import golden
    return golden.load_items()


@pytest.fixture(scope="session")
def checks():
    from evalgate import golden
    return golden.load_checks()


@pytest.fixture()
def pg(monkeypatch):
    """A connection to PostgreSQL with pgvector and lab 5's table under a scratch name; skipped without a server."""
    psycopg = pytest.importorskip("psycopg")
    pytest.importorskip("pgvector")
    from evalgate import config
    from mitra_v1 import retrieve
    from mitra import store
    try:
        probe = psycopg.connect(config.V1.DATABASE_URL, connect_timeout=3)
    except psycopg.OperationalError:
        pytest.skip(f"no PostgreSQL at {store.masked(config.V1.DATABASE_URL)} (docker compose up -d in lab 5 or 6)")
    probe.close()
    monkeypatch.setattr(store, "TABLE", "mitra_gate_test_chunks")
    monkeypatch.setattr(retrieve, "READABLE_SQL",
                        retrieve.READABLE_SQL.replace(config.V1.TABLE, "mitra_gate_test_chunks"))
    conn = store.connect()
    yield conn
    conn.execute("DROP TABLE IF EXISTS mitra_gate_test_chunks")
    conn.close()
