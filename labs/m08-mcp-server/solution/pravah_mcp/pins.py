"""Pinned tool definitions: what a person reviewed, as SHA-256 fingerprints in mcp-tools.lock.json (lesson 8.4).

A tool definition is a prompt and a contract written by whoever runs the server: its description goes to the model,
its schemas decide what the model sends and what the host's code reads, and its annotations tell hosts how careful
to be. A rug pull changes one of them after approval. So the host fingerprints every complete definition it lists
and compares the fingerprint with the reviewed lock file before it shows the tool to a model; the tests do the
same, so a changed description fails CI. A pin sees the contract, not the code behind it: that is why
pyproject.toml pins the SDK and you pin the server's version (or image digest) as well.

    python -m pravah_mcp.pins            compare the server's tools/list with the lock (exit 1 on any difference)
    python -m pravah_mcp.pins --write    after a person has reviewed the change: write the lock again
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
import time
from typing import Any

from . import config


def definition(tool: Any) -> dict[str, Any]:
    """The complete definition as `tools/list` sends it: name, title, description, schemas, annotations, _meta."""
    if isinstance(tool, dict):
        return dict(tool)
    return tool.model_dump(by_alias=True, exclude_none=True, mode="json")


def fingerprint(tool: Any) -> str:
    """SHA-256 over the definition as sorted-key JSON, so the same definition always has the same fingerprint."""
    canonical = json.dumps(definition(tool), sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


# ----------------------------------------------------------------------------------------------- step 4

def check_pins(lock: dict[str, str], tools: list[Any]) -> tuple[list[str], dict[str, str]]:
    """Step 4: compare a server's tool list with the reviewed fingerprints; return (allowed names, verdicts).

    `lock` maps each reviewed tool name to its fingerprint; `tools` is the list from tools/list (SDK Tool objects
    or dicts). For every listed tool, in list order, the verdict is "ok" when its fingerprint(tool) equals the
    pinned one, "changed" when the name is pinned with another fingerprint and "new" when the name is not in the
    lock; a pinned name that the server no longer lists is "removed". Only "ok" tools are allowed, in list order.
    Fail closed: a host shows the model nothing that a person has not reviewed.
    """
    allowed, verdicts = [], {}
    for tool in tools:
        name = definition(tool)["name"]
        pinned = lock.get(name)
        if pinned is None:
            verdicts[name] = "new"
        elif pinned != fingerprint(tool):
            verdicts[name] = "changed"
        else:
            verdicts[name] = "ok"
            allowed.append(name)
    for name in lock:
        verdicts.setdefault(name, "removed")
    return allowed, verdicts


# ----------------------------------------------------------------------------------------------- the lock file

def read_lock() -> dict[str, Any]:
    return json.loads(config.LOCK.read_text(encoding="utf-8"))


def lock_fingerprints(lock: dict[str, Any] | None = None) -> dict[str, str]:
    lock = lock if lock is not None else read_lock()
    return {name: entry["sha256"] for name, entry in lock["tools"].items()}


def write_lock(tools: list[Any], server_name: str, server_version: str, sdk: str) -> None:
    config.LOCK.write_text(json.dumps({
        "what": "Reviewed tool definitions of the Pravah MCP server: lab 7's host and tests/test_snapshot.py refuse "
                "any tool whose definition no longer matches its sha256 (python -m pravah_mcp.pins --write after a "
                "review)",
        "server": server_name, "version": server_version, "sdk": sdk, "reviewed": time.strftime("%Y-%m-%d"),
        "tools": {definition(t)["name"]: {"sha256": fingerprint(t), "definition": definition(t)} for t in tools}},
        indent=1, ensure_ascii=False) + "\n", encoding="utf-8")


def what_changed(old: dict[str, Any], new: dict[str, Any]) -> str:
    """A short, readable reason for a 'changed' verdict, for logs and test failures."""
    parts = []
    old_props, new_props = (set((d.get("inputSchema") or {}).get("properties", {})) for d in (old, new))
    if new_props - old_props:
        parts.append(f"new arguments {sorted(new_props - old_props)}")
    if old_props - new_props:
        parts.append(f"arguments removed {sorted(old_props - new_props)}")
    if old.get("description") != new.get("description"):
        parts.append(f"description {len(new.get('description') or '') - len(old.get('description') or ''):+d} "
                     "characters")
    if old.get("inputSchema") != new.get("inputSchema") and old_props == new_props:
        parts.append("inputSchema differs")
    parts += [f"{key} differs" for key in ("title", "outputSchema", "annotations", "_meta") if old.get(key) != new.get(key)]
    return ", ".join(parts) or "the definition differs"


def main() -> int:
    import importlib.metadata

    import anyio

    from mcp import Client
    from pravah_api import PravahClient, Store, demo_token

    from .server import Caller, build_server

    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--write", action="store_true", help="write the lock from the current definitions (after review)")
    a = ap.parse_args()
    api = PravahClient(Store.memory(), token=demo_token("CUS-0001"))
    server = build_server(lambda: Caller(api=api))

    async def listed():
        async with Client(server) as client:
            return client.server_info, (await client.list_tools()).tools

    info, tools = anyio.run(listed)
    if a.write:
        write_lock(tools, info.name, info.version, f"mcp {importlib.metadata.version('mcp')}")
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
