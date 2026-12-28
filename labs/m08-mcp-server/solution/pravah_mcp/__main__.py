"""The stdio server: `PRAVAH_TOKEN=<the user's Pravah API token> python -m pravah_mcp`.

A host (lab 7's agent, MCP Inspector, a desktop or IDE host) starts one process per user and speaks JSON-RPC on
its stdin and stdout, one message per line. Logs go to stderr, because stdout carries the protocol. Set
PRAVAH_API_DB to a SQLite file to share the fake API's state with another process (the test harness, a second
Inspector call); without it every process starts from the seeded world, clock Monday 11 January 2027, 10:00 IST.
"""
from __future__ import annotations

from .server import api_from_environment, build_server


def main() -> None:
    api_from_environment()          # fail at start-up, not on the first call, when PRAVAH_TOKEN is missing
    build_server(api_from_environment).run()


if __name__ == "__main__":
    main()
