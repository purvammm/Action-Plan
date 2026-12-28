"""Settings for the Pravah MCP server and its host: paths, names, scopes and the models.

Everything can be overridden in `.env` (copy `.env.example`) or the environment. The server's name, version and
tool definitions are part of the pinned contract in mcp-tools.lock.json, and the definitions are part of every
recorded model request in fixtures/, so changing them means reviewing the pins and recording again (README).
"""
from __future__ import annotations

import os
from pathlib import Path

LAB = Path(__file__).resolve().parents[2]            # labs/m08-mcp-server
PKG_DIR = Path(__file__).resolve().parents[1]        # solution/ or starter/: the folder that holds pravah_mcp


def load_dotenv(path: Path) -> None:
    """Read KEY=VALUE lines from .env without overriding variables that are already set."""
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            key, sep, value = line.strip().partition("=")
            if sep and key and not key.startswith("#"):
                os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


load_dotenv(LAB / ".env")

DATA = Path(os.environ.get("PRAVAH_DATA") or LAB.parent / "data" / "pravah")
M05 = Path(os.environ.get("MITRA_V0_DIR") or LAB.parent / "m05-pravah-mitra-v0")     # lab 5: chunks and vectors
M07 = Path(os.environ.get("BOOKING_AGENT_DIR") or LAB.parent / "m07-booking-agent")  # lab 7: the agent
LOCK = LAB / "mcp-tools.lock.json"                   # the reviewed tool definitions (lesson 8.4)
PROMPTS = LAB / "prompts"
FIXTURES = LAB / "fixtures"
MODEL_CALLS = FIXTURES / "model-calls.jsonl"         # lab 7's agent through this server, recorded
OUT = LAB / "out"
CACHE = LAB / ".cache"

SERVER_NAME = "pravah-booking"
VERSION = "1.0.0"                                    # this server's own version, sent in serverInfo
INSTRUCTIONS = ("Tools for Pravah Electric scooter owners, acting for the signed-in customer only: look up their "
                "scooters, check warranty cover, find and book service slots, raise tickets for a service adviser "
                "and search the owner's manuals and policies. Centre codes look like PNQ-BNR; dates are YYYY-MM-DD "
                "in IST. The host app asks the customer to approve every booking before it calls book_slot.")
BOOK_PROMPT = "book-service.v1"                      # prompts/book-service.v1.md, the server's prompt template

OLLAMA_HOST = os.environ.get("OLLAMA_HOST", "http://127.0.0.1:11434")
if "://" not in OLLAMA_HOST:
    OLLAMA_HOST = "http://" + OLLAMA_HOST
EMBED_MODEL = "embeddinggemma:300m"                  # the course's local.embed: lab 5 recorded its vectors with it
MANUAL_K, MANUAL_K_MAX = 3, 5                        # passages per search_manual call: about 300 tokens each

# Streamable HTTP: the canonical URI of the server is the audience every access token must name (RFC 8707).
HTTP_HOST = os.environ.get("PRAVAH_MCP_HOST", "127.0.0.1")
HTTP_PORT = int(os.environ.get("PRAVAH_MCP_PORT", "8765"))
ISSUER = "https://login.pravah.example"              # Pravah's (fictional) authorisation server
SCOPE_READ, SCOPE_BOOK, SCOPE_TICKET = "pravah.read", "pravah.book", "pravah.ticket"
TOOL_SCOPES = {"book_slot": SCOPE_BOOK, "create_ticket": SCOPE_TICKET}   # every tool also needs pravah.read
TOOLS_TTL_MS = 300_000                               # tools/list is the same for every caller: cache it 5 minutes


def resource_url(host: str = HTTP_HOST, port: int = HTTP_PORT) -> str:
    return f"http://{host}:{port}/mcp"
