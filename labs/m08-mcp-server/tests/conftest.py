"""Test set-up. MCP_PKG picks the package under test: solution (the default) or starter.

Nothing here calls a model or needs Ollama, PostgreSQL or the network. The contract tests start real server
processes: `python -m pravah_mcp` over stdio and `python -m pravah_mcp.serve_http` on a free port of 127.0.0.1,
each on a SQLite file of the fake API in a temporary folder, and connect with the official SDK's client. The step
tests run first, in step order, so the first failure names the step to work on.
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest

LAB = Path(__file__).resolve().parents[1]
PKG = os.environ.get("MCP_PKG", "solution")
if PKG not in ("solution", "starter"):
    raise pytest.UsageError(f"MCP_PKG must be solution or starter, not {PKG!r}")
sys.path.insert(0, str(LAB / PKG))
sys.path.insert(0, str(Path(__file__).resolve().parent))
import pravah_mcp.host  # noqa: E402,F401  (puts lab 7's booking_agent package on the path)

KAVYA, ARJUN = "CUS-0001", "CUS-0002"
ALL_SCOPES = "pravah.read pravah.book pravah.ticket"


def pytest_report_header(config):
    return f"MCP server under test: {PKG}/pravah_mcp"


def pytest_collection_modifyitems(config, items):
    items.sort(key=lambda item: (0, item.fspath.basename) if item.fspath.basename.startswith("test_step")
               else (1, ""))


@pytest.fixture(scope="session")
def auth(tmp_path_factory):
    """The demo authorisation server: a key pair of its own for this test session."""
    from pravah_mcp.auth import DemoAuthorisationServer
    return DemoAuthorisationServer(tmp_path_factory.mktemp("as"))


@pytest.fixture()
def memory():
    """connect(customer) -> a Connection to the server in this process, on a fresh store."""
    from pravah_api import PravahClient, Store, demo_token
    from pravah_mcp.client import Connection
    from pravah_mcp.server import Caller, build_server, role_of

    store = Store.memory()
    opened = []

    def connect(customer: str = KAVYA, scopes: str | None = None) -> Connection:
        api = PravahClient(store, token=demo_token(customer))
        caller = Caller(api=api, scopes=frozenset(scopes.split()) if scopes is not None else None, role=role_of(api))
        conn = Connection(build_server(lambda: caller)).__enter__()
        opened.append(conn)
        return conn

    connect.store = store
    yield connect
    for conn in opened:
        conn.__exit__(None, None, None)


@pytest.fixture(scope="session")
def http_server(auth, tmp_path_factory):
    """One Streamable HTTP server process for the session, on its own store file."""
    from pravah_api import Store
    from pravah_mcp.client import HttpServer
    folder = tmp_path_factory.mktemp("http")
    Store(folder / "pravah.db", reset=True).close()
    key = folder / "public.pem"
    key.write_bytes(auth.public_pem)
    with HttpServer(key, db=folder / "pravah.db") as server:
        server.db = folder / "pravah.db"
        yield server


@pytest.fixture(scope="session")
def http_connect(http_server, auth):
    """connect(customer, scopes) -> a Connection over HTTP with a bearer token minted for that customer."""
    from pravah_mcp.client import Connection, http_target
    opened = []

    def connect(customer: str = KAVYA, scopes: str = ALL_SCOPES) -> Connection:
        conn = Connection(**http_target(http_server.url, auth.mint(customer, scopes, http_server.url))).__enter__()
        opened.append(conn)
        return conn

    yield connect
    for conn in opened:
        conn.__exit__(None, None, None)


@pytest.fixture(scope="session")
def stdio_connect(tmp_path_factory):
    """connect(customer) -> a Connection to a stdio server process started with that customer's API token."""
    from pravah_api import Store, demo_token
    from pravah_mcp.client import Connection, stdio_server
    db = tmp_path_factory.mktemp("stdio") / "pravah.db"
    Store(db, reset=True).close()
    opened = {}

    def connect(customer: str = KAVYA) -> Connection:
        if customer not in opened:
            opened[customer] = Connection(stdio_server(demo_token(customer), db)).__enter__()
        return opened[customer]

    connect.db = db
    yield connect
    for conn in opened.values():
        conn.__exit__(None, None, None)


@pytest.fixture(scope="session", params=["stdio", "http"])
def transport(request):
    """The name of each transport the contract tests run over."""
    return request.param


@pytest.fixture(scope="session")
def kavya(transport, request):
    """Kavya Joshi's connection over the transport under test (all scopes over HTTP)."""
    connect = request.getfixturevalue(f"{transport}_connect")
    return connect(KAVYA)
