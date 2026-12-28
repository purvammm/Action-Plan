"""The booking agent's tools, from the MCP server: discovered, pinned, shown to the model, called.

    python -m pravah_graph.mcp_tools            compare the server's tools/list with mcp-tools.lock.json
    python -m pravah_graph.mcp_tools --write    after a person has reviewed a change: write the lock again

The host side is lab 8's: one stdio server process per customer with that customer's API token
(`pravah_graph.mcp_server`), lab 8's client connection for synchronous code, lab 8's pin check against this lab's
lock file, and lab 8's `model_tools()`, which keeps the allowed tools and removes the idempotency key from what the
model sees. A failed call comes back as lab 7's `ApiError` (lab 8's `api_error_from`), so the retry plan and the
loop checks work on status codes and error codes, not on text.
"""
from __future__ import annotations

import argparse
import importlib.metadata
import json
import os
import sys
import time
from pathlib import Path
from typing import Any

from . import config, deps  # noqa: F401  (labs 7 and 8 on the path)

from mcp import StdioServerParameters  # noqa: E402
from pravah_api import ApiError  # noqa: E402
from pravah_mcp.client import Connection, server_env  # noqa: E402
from pravah_mcp.host import api_error_from, model_tools  # noqa: E402
from pravah_mcp.pins import check_pins, definition, fingerprint, what_changed  # noqa: E402

from booking_agent.tools import ollama_tools  # noqa: E402  (lab 7)

__all__ = ["BookingTools", "Connection", "stdio_server", "ApiError", "read_lock", "lock_fingerprints"]


def stdio_server(token: str, db: Path | None = None) -> StdioServerParameters:
    """One server process per customer: lab 9's server module, with that customer's token in its environment."""
    pythonpath = ":".join(str(p) for p in (config.PKG_DIR, deps.FOUND["pravah_mcp"]))
    extra = {"PRAVAH_TOKEN": token, "PYTHONPATH": pythonpath, **({"PRAVAH_API_DB": str(db)} if db else {})}
    env = {**server_env(extra, deps.FOUND["pravah_mcp"]), "PYTHONPATH": pythonpath}
    for key in ("MITRA_V0_DIR", "MITRA_V1_DIR", "BOOKING_AGENT_DIR", "PRAVAH_MCP_DIR"):
        if key in os.environ:
            env[key] = os.environ[key]
    return StdioServerParameters(command=sys.executable, args=["-m", "pravah_graph.mcp_server"], env=env,
                                 cwd=str(config.PKG_DIR))


def read_lock(path: Path = config.LOCK) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def lock_fingerprints(lock: dict[str, Any] | None = None) -> dict[str, str]:
    lock = lock if lock is not None else read_lock()
    return {name: entry["sha256"] for name, entry in lock["tools"].items()}


class BookingTools:
    """The booking route's tools on one MCP connection: definitions for the model, and calls by name."""

    def __init__(self, connection: Any, lock: dict[str, str] | None = None,
                 route: tuple[str, ...] = config.BOOKING_ROUTE) -> None:
        self.connection = connection
        self.server = f"{connection.server_info.name} {connection.server_info.version}"
        listed = connection.list_tools()
        defs, self.pins = model_tools(listed, route, lock if lock is not None else lock_fingerprints())
        defs.sort(key=lambda d: route.index(d["name"]))   # the route's order, whatever order the server lists them in
        self.defs = {d["name"]: d for d in defs}
        self.ollama = ollama_tools(defs)              # what the model is shown, in the server's order
        self.blocked = {n: v for n, v in self.pins.items() if v != "ok"}

    def call(self, name: str, args: dict[str, Any]) -> dict[str, Any]:
        """One tools/call: the structured result, or ApiError with the server's status, code and hint."""
        result = self.connection.call_tool(name, {k: v for k, v in args.items() if v is not None},
                                           timeout=config.TOOL_TIMEOUT_S)
        if result.is_error:
            error = api_error_from(result)
            alternatives = alternatives_in(result)
            if alternatives:                          # lab 9's server adds them to a full slot's error
                error.details = {"alternatives": alternatives}
            raise error
        return result.structured_content


def alternatives_in(result: Any) -> list[dict[str, Any]]:
    """The `alternatives` of an error result's JSON, as lab 9's server writes them, or []."""
    text = " ".join(b.text for b in result.content if getattr(b, "type", "") == "text")
    _, sep, body = text.partition(": ")
    try:
        data = json.loads(body) if sep else {}
    except ValueError:
        return []
    return data.get("alternatives") or [] if isinstance(data, dict) else []


def write_lock(tools: list[Any], server_name: str, server_version: str) -> None:
    config.LOCK.write_text(json.dumps({
        "what": "Reviewed tool definitions of the booking agent's MCP server (lab 8's six tools and lab 9's three): "
                "the host refuses any tool whose definition no longer matches its sha256 (python -m "
                "pravah_graph.mcp_tools --write after a review)",
        "server": server_name, "version": server_version, "sdk": f"mcp {importlib.metadata.version('mcp')}",
        "reviewed": time.strftime("%Y-%m-%d"),
        "tools": {definition(t)["name"]: {"sha256": fingerprint(t), "definition": definition(t)} for t in tools}},
        indent=1, ensure_ascii=False) + "\n", encoding="utf-8")


def main() -> int:
    import anyio

    from mcp import Client
    from pravah_api import PravahClient, Store, demo_token
    from pravah_mcp.server import Caller

    from .mcp_server import build

    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--write", action="store_true", help="write the lock from the current definitions (after review)")
    a = ap.parse_args()
    api = PravahClient(Store.memory(), token=demo_token("CUS-0001"))
    server = build(lambda: Caller(api=api))

    async def listed():
        async with Client(server) as client:
            return client.server_info, (await client.list_tools()).tools

    info, tools = anyio.run(listed)
    if a.write:
        write_lock(tools, info.name, info.version)
        print(f"wrote {config.LOCK.name}: {len(tools)} tools of {info.name} {info.version}")
        return 0
    lock = read_lock()
    allowed, verdicts = check_pins(lock_fingerprints(lock), tools)
    by_name = {definition(t)["name"]: definition(t) for t in tools}
    for name, verdict in verdicts.items():
        why = f" ({what_changed(lock['tools'][name]['definition'], by_name[name])})" if verdict == "changed" else ""
        print(f"  {name:<15} {verdict}{why}")
    return 0 if len(allowed) == len(verdicts) else 1


if __name__ == "__main__":
    sys.exit(main())
