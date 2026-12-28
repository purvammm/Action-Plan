"""Print traces as trees of spans with lab 7's viewer: python -m pravah_mcp.trace ../out/traces/M7-14-stdio.jsonl

The traces of lab 8 have lab 7's shape, with two additions: the root span names the MCP server and its transport
(`pravah.mcp.server`, `pravah.mcp.transport`) and every `execute_tool` span says which server ran the call. The
`pravah.api <tool>` spans under it are the attempts that went out as tools/call, retries by code included.
"""
from __future__ import annotations

import sys
from pathlib import Path

from . import host  # noqa: F401  (puts lab 7's booking_agent package on the path)

from booking_agent.trace import load_spans, tree  # noqa: E402


def main(argv: list[str] | None = None) -> int:
    paths = argv if argv is not None else sys.argv[1:]
    if not paths:
        print(__doc__)
        return 2
    for arg in paths:
        spans = load_spans(Path(arg))
        root = spans[0]["attributes"] if spans else {}
        print(f"{arg}: {root.get('pravah.mcp.server')} over {root.get('pravah.mcp.transport')}")
        print(tree(spans))
    return 0


if __name__ == "__main__":
    sys.exit(main())
