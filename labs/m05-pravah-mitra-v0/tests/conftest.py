"""Test set-up. MITRA_PKG picks the package under test: solution (the default) or starter.

No test calls a model or needs Ollama. The step 3 tests that run SQL need PostgreSQL with pgvector (DATABASE_URL,
or the default in .env.example) and are skipped without it; verify.sh always has one, because the evaluation
needs it too.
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
    return f"Pravah Mitra under test: {PKG}/mitra"


@pytest.fixture(scope="session")
def docs():
    from mitra import corpus
    return corpus.load_documents()


@pytest.fixture(scope="session")
def by_doc(docs):
    return {d.doc_id: d for d in docs}


@pytest.fixture(scope="session")
def chunks(docs):
    from mitra import corpus
    return corpus.build_chunks(docs)


@pytest.fixture(scope="session")
def questions():
    from mitra import corpus
    return corpus.load_questions()


@pytest.fixture(scope="session")
def recorded():
    """The recorded answers, one dict per line of fixtures/answers.jsonl."""
    lines = (FIXTURES / "answers.jsonl").read_text(encoding="utf-8").splitlines()
    return [json.loads(line) for line in lines if line.strip()]


@pytest.fixture()
def pg(monkeypatch):
    """A connection to PostgreSQL with pgvector, and a scratch table name for this test; skipped without a server."""
    psycopg = pytest.importorskip("psycopg")
    from mitra import config, store
    try:
        probe = psycopg.connect(config.DATABASE_URL, connect_timeout=3)
    except psycopg.OperationalError:
        pytest.skip(f"no PostgreSQL at {store.masked(config.DATABASE_URL)} (docker compose up -d)")
    probe.close()
    monkeypatch.setattr(store, "TABLE", "mitra_test_chunks")
    conn = store.connect()
    yield conn
    conn.execute("DROP TABLE IF EXISTS mitra_test_chunks")
    conn.close()
