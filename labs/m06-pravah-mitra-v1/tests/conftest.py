"""Test set-up. MITRA_PKG picks the package under test: solution (the default) or starter.

No test calls a model or needs Ollama. Lab 5's package comes from ../m05-pravah-mitra-v0 (mitra_v1/config.py puts
it on the import path). The tests that run SQL need PostgreSQL with pgvector (DATABASE_URL, or the default in
.env.example) and are skipped without it; verify.sh always has one, because the evaluation needs it too.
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
    import llmkit  # noqa: F401  (installed by uv from ../m02-llmkit/solution)
except ImportError:
    sys.path.insert(0, str(LAB.parent / "m02-llmkit" / "solution" / "src"))

FIXTURES = LAB / "fixtures"


def pytest_report_header(config):
    return f"Pravah Mitra v1 under test: {PKG}/mitra_v1"


def jsonl(path: Path) -> list[dict]:
    if not path.exists():
        return []
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


@pytest.fixture(scope="session")
def questions():
    from mitra_v1 import config  # noqa: F401  (puts lab 5's package on the path)
    from mitra import corpus
    return corpus.load_questions()


@pytest.fixture(scope="session")
def chunks():
    from mitra_v1 import config  # noqa: F401
    from mitra import corpus
    return corpus.build_chunks(corpus.load_documents())


@pytest.fixture()
def pg(monkeypatch):
    """A connection to PostgreSQL with pgvector and lab 5's table under a scratch name; skipped without a server."""
    psycopg = pytest.importorskip("psycopg")
    from mitra_v1 import config, retrieve
    from mitra import store
    try:
        probe = psycopg.connect(config.DATABASE_URL, connect_timeout=3)
    except psycopg.OperationalError:
        pytest.skip(f"no PostgreSQL at {store.masked(config.DATABASE_URL)} (docker compose up -d)")
    probe.close()
    monkeypatch.setattr(store, "TABLE", "mitra_v1_test_chunks")
    monkeypatch.setattr(retrieve, "READABLE_SQL", retrieve.READABLE_SQL.replace(config.TABLE, "mitra_v1_test_chunks"))
    conn = store.connect()
    yield conn
    conn.execute("DROP TABLE IF EXISTS mitra_v1_test_chunks")
    conn.close()
