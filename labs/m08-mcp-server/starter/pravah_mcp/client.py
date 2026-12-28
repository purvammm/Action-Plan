"""One MCP client connection for synchronous code (lab 7's agent loop, the tests and the scripts).

The SDK's `Client` is asynchronous and must be opened and closed in the same task. `Connection` runs it on an
event loop in a background thread (anyio's blocking portal) and offers plain methods, so a synchronous loop such as
lab 7's can call `list_tools()` and `call_tool()` like functions. One connection per server and per user, as a
host keeps it (lesson 8.3).

Targets:
- `stdio_server(token)`: start `python -m pravah_mcp` with the user's API token in its environment;
- `HttpServer(...)`: start `python -m pravah_mcp.serve_http` on a free port and connect with `http_target(url, token)`;
- an `MCPServer` object: in memory, for tests.
"""
from __future__ import annotations

import os
import socket
import subprocess
import sys
import tempfile
import time
from contextlib import ExitStack
from functools import partial
from pathlib import Path
from typing import Any

from anyio.from_thread import start_blocking_portal

from mcp import Client, StdioServerParameters
from mcp.client.oauth import BearerAuth

from . import config

PASS_THROUGH = ("PRAVAH_DATA", "MITRA_V0_DIR", "OLLAMA_HOST", "PRAVAH_API_DATA")   # settings a server inherits


class Connection:
    """`with Connection(target) as mcp:` then `mcp.list_tools()`, `mcp.call_tool(name, args)` and so on."""

    def __init__(self, target: Any, **client_options: Any) -> None:
        self.target, self.options = target, client_options

    def __enter__(self) -> "Connection":
        self._stack = ExitStack()
        try:
            self.portal = self._stack.enter_context(start_blocking_portal())
            self.client = self._stack.enter_context(
                self.portal.wrap_async_context_manager(Client(self.target, **self.options)))
        except BaseException:
            self._stack.close()
            raise
        return self

    def __exit__(self, *exc: object) -> None:
        self._stack.close()

    @property
    def server_info(self):
        return self.client.server_info

    @property
    def protocol_version(self) -> str:
        return self.client.protocol_version

    def list_tools(self):
        return self.portal.call(self.client.list_tools).tools

    def call_tool(self, name: str, arguments: dict[str, Any], timeout: float | None = None):
        return self.portal.call(partial(self.client.call_tool, name, arguments, read_timeout_seconds=timeout))

    def read_resource(self, uri: str):
        return self.portal.call(self.client.read_resource, uri)

    def list_resources(self):
        return self.portal.call(self.client.list_resources).resources

    def list_resource_templates(self):
        return self.portal.call(self.client.list_resource_templates).resource_templates

    def list_prompts(self):
        return self.portal.call(self.client.list_prompts).prompts

    def get_prompt(self, name: str, arguments: dict[str, str]):
        return self.portal.call(self.client.get_prompt, name, arguments)


def server_env(extra: dict[str, str] | None = None, pkg_dir: Path = config.PKG_DIR) -> dict[str, str]:
    """What a stdio or HTTP server process gets: its package on the path, the lab's settings and `extra`."""
    env = {"PYTHONPATH": str(pkg_dir), **{k: os.environ[k] for k in PASS_THROUGH if k in os.environ}}
    return {**env, **(extra or {})}


def stdio_server(token: str, db: Path | None = None, pkg_dir: Path = config.PKG_DIR) -> StdioServerParameters:
    """The host starts one server process per user and passes that user's API token in its environment."""
    extra = {"PRAVAH_TOKEN": token, **({"PRAVAH_API_DB": str(db)} if db else {})}
    return StdioServerParameters(command=sys.executable, args=["-m", "pravah_mcp"], env=server_env(extra, pkg_dir),
                                 cwd=str(pkg_dir))


def http_target(url: str, token: str | None) -> dict[str, Any]:
    """Keyword arguments for Connection: the server's URL and, if there is one, the bearer token."""
    return {"target": url, **({"auth": BearerAuth(token)} if token else {})}


def free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


class HttpServer:
    """`python -m pravah_mcp.serve_http` in a child process on a free port, for the tests and the scripts."""

    def __init__(self, public_key: Path, db: Path | None = None, port: int | None = None,
                 pkg_dir: Path = config.PKG_DIR) -> None:
        self.public_key, self.db, self.pkg_dir = public_key, db, pkg_dir
        self.port = port or free_port()
        self.url = config.resource_url("127.0.0.1", self.port)

    def __enter__(self) -> "HttpServer":
        cmd = [sys.executable, "-m", "pravah_mcp.serve_http", "--port", str(self.port),
               "--public-key", str(self.public_key)] + (["--db", str(self.db)] if self.db else [])
        self.log = tempfile.TemporaryFile(mode="w+", encoding="utf-8")     # the server's stderr, read on failure
        self.process = subprocess.Popen(cmd, cwd=self.pkg_dir, env={**os.environ, **server_env(pkg_dir=self.pkg_dir)},
                                        stdout=subprocess.DEVNULL, stderr=self.log, text=True)
        deadline = time.monotonic() + 30
        while time.monotonic() < deadline:
            if self.process.poll() is not None:
                raise RuntimeError(f"the HTTP server exited: {self.log_text()[-2000:]}")
            try:
                socket.create_connection(("127.0.0.1", self.port), timeout=0.2).close()
                return self
            except OSError:
                time.sleep(0.1)
        self.process.kill()
        raise RuntimeError(f"the HTTP server did not listen on port {self.port} within 30 s")

    def log_text(self) -> str:
        self.log.seek(0)
        return self.log.read()

    def __exit__(self, *exc: object) -> None:
        self.process.terminate()
        try:
            self.process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            self.process.kill()
        self.log.close()
