"""Settings for Pravah Mitra on LangGraph: paths, the earlier labs this lab builds on, the model, budgets and names.

Everything can be overridden in `.env` (copy `.env.example`) or the environment. The model, its parameters, the
prompts and the tool definitions are part of every recorded model request in fixtures/, so changing any of them
means the recordings no longer replay: record again with `--live` (README).
"""
from __future__ import annotations

import os
from pathlib import Path

LAB = Path(__file__).resolve().parents[2]            # labs/m09-langgraph-agent
PKG_DIR = Path(__file__).resolve().parents[1]        # solution/ or starter/: the folder that holds pravah_graph


def load_dotenv(path: Path) -> None:
    """Read KEY=VALUE lines from .env without overriding variables that are already set."""
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            key, sep, value = line.strip().partition("=")
            if sep and key and not key.startswith("#"):
                os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


load_dotenv(LAB / ".env")

DATA = Path(os.environ.get("PRAVAH_DATA") or LAB.parent / "data" / "pravah")
SCENARIOS = DATA / "agent-scenarios" / "m09-scenarios.jsonl"
PROMPTS = LAB / "prompts"
FIXTURES = LAB / "fixtures"
MODEL_CALLS = FIXTURES / "model-calls.jsonl"          # every model call of the 30 conversations, recorded
QUERY_VECTORS = FIXTURES / "query-embeddings.npz"     # the manual expert's search texts that labs 5 and 6 lack
LOCK = LAB / "mcp-tools.lock.json"                    # the reviewed definitions of the nine MCP tools
OUT = Path(os.environ.get("GRAPH_OUT") or LAB / "out")    # traces, stores, report (GRAPH_OUT for parallel runs)
CACHE = LAB / ".cache"

# The earlier labs this one imports (README, "What comes from where"). Each is found as <lab>/solution in a clone of
# the repository, else <lab>/starter (your own version); the variables point somewhere else.
M05 = Path(os.environ.get("MITRA_V0_DIR") or LAB.parent / "m05-pravah-mitra-v0")       # chunks, vectors, answers
M06 = Path(os.environ.get("MITRA_V1_DIR") or LAB.parent / "m06-pravah-mitra-v1")       # hybrid search, rewrites
M07 = Path(os.environ.get("BOOKING_AGENT_DIR") or LAB.parent / "m07-booking-agent")    # model client, traces, policy
M08 = Path(os.environ.get("PRAVAH_MCP_DIR") or LAB.parent / "m08-mcp-server")          # the MCP server

OLLAMA_HOST = os.environ.get("OLLAMA_HOST", "http://127.0.0.1:11434")
if "://" not in OLLAMA_HOST:
    OLLAMA_HOST = "http://" + OLLAMA_HOST
os.environ["OLLAMA_HOST"] = OLLAMA_HOST               # labs 5, 6 and 7 read the same variable

# Postgres holds the checkpoints (compose.yaml starts one on 127.0.0.1:5432). The tests use SQLite or memory.
DATABASE_URL = os.environ.get("DATABASE_URL", "postgresql://pravah:pravah@127.0.0.1:5432/pravah")

# The course's local.small model for every agent, through Ollama's native /api/chat (lab 7's client).
MODEL = os.environ.get("GRAPH_MODEL", "qwen3.5:4b")
THINK = False                                         # qwen3.5 thinks by default; none of the agents needs it
OPTIONS = {"temperature": 0, "seed": 7, "num_predict": 600, "num_ctx": 8192}
SUPERVISOR_OPTIONS = {"temperature": 0, "seed": 7, "num_predict": 200, "num_ctx": 4096}
MODEL_TIMEOUT_S = 900                                 # one model call on a busy laptop CPU

AGENT_NAME = "Pravah Mitra"                           # the team, as the customer sees it
SUPERVISOR, MANUAL, BOOKING = "supervisor", "manual_expert", "booking_agent"
SPECIALISTS = (MANUAL, BOOKING)                       # the supervisor's enum, in the order replies are assembled
SUPERVISOR_PROMPT = "supervisor.v1"
BOOKING_PROMPT = "booking-agent.v2"                   # lab 7's booking-agent.v1, ported (README)
REPAIR_PROMPT = "booking-repair.v1"                   # lab 7's file, unchanged
ANSWER_PROMPT = "mitra-answer.v2"                     # the manual expert: lab 5's mitra-answer.v1 plus three rules

# Budgets per customer turn. The scenarios allow 12 model calls in a turn, supervisor included.
MAX_BOOKING_STEPS = 8                                 # booking agent model calls, a repair turn included
MAX_TOOL_CALLS = 8                                    # MCP calls by the booking agent, retries by code included
MAX_TOKENS = 60_000                                   # booking agent input plus output tokens
MAX_FAILURES_PER_TOOL = 3                             # one tool failing this often in a turn is a loop
MAX_RETRY_WAIT_S = 10                                 # never wait longer for a retry_after_s
RECURSION_LIMIT = 40                                  # a fuse behind the budgets, never the budget itself
TOOL_TIMEOUT_S = 60                                   # every MCP call has a deadline (lesson 8.3)

# The MCP server that the booking agent calls: lab 8's server with three booking tools added by this lab.
SERVER_NAME = "pravah-booking"
SERVER_VERSION = "1.1.0"                              # lab 8's 1.0.0 plus list_bookings, get_booking, cancel_booking
BOOKING_ROUTE = ("lookup_vehicle", "check_warranty", "find_slots", "book_slot", "create_ticket", "list_bookings",
                 "get_booking", "cancel_booking")    # the booking agent's allow-list; search_manual is not on it
APPROVAL_REQUIRED = frozenset({"book_slot", "cancel_booking"})
WRITE_TOOLS = frozenset({"book_slot", "cancel_booking", "create_ticket"})
HOST_FILLED = ("idempotency_key",)                    # code fills it in; the model never sees it

# The manual expert: lab 6's shipped retrieval (hybrid 0.8, condense, translate) over an in-memory index.
MANUAL_K = 5
EMBED_MODEL = "embeddinggemma:300m"                   # the course's local.embed: lab 5 recorded the chunk vectors
