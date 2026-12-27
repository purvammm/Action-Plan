"""Settings for the booking agent: paths, the model and its parameters, and the budgets of one customer turn.

Everything can be overridden in `.env` (copy `.env.example`) or the environment. The model, its parameters and the
prompt files are part of every request, so changing them means the recorded model calls in fixtures/ no longer
replay: record new ones with `--live`.
"""
from __future__ import annotations

import os
from pathlib import Path

LAB = Path(__file__).resolve().parents[2]            # labs/m07-booking-agent


def load_dotenv(path: Path) -> None:
    """Read KEY=VALUE lines from .env without overriding variables that are already set."""
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            key, sep, value = line.strip().partition("=")
            if sep and key and not key.startswith("#"):
                os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


load_dotenv(LAB / ".env")

DATA = Path(os.environ.get("PRAVAH_DATA") or LAB.parent / "data" / "pravah")
SCENARIOS = DATA / "agent-scenarios" / "m07-scenarios.jsonl"
PROMPTS = LAB / "prompts"
FIXTURES = LAB / "fixtures" / "model-calls.jsonl"
OUT = LAB / "out"

OLLAMA_HOST = os.environ.get("OLLAMA_HOST", "http://127.0.0.1:11434")
if "://" not in OLLAMA_HOST:
    OLLAMA_HOST = "http://" + OLLAMA_HOST

# The course's local.small model, used for every recording. Ollama's native /api/chat takes tools, `think` and the
# context size per request; its OpenAI-compatible endpoint ignores tool_choice (lesson 7.1) and has no num_ctx.
MODEL = os.environ.get("BOOKING_MODEL", "qwen3.5:4b")
THINK = False                                        # qwen3.5 thinks by default; the agent loop does not need it
OPTIONS = {
    "temperature": 0,                                # greedy decoding: the same request gives the same reply
    "seed": 7,
    "num_predict": 600,                              # a Hindi booking confirmation takes about 150 tokens
    "num_ctx": 8192,                                 # Ollama's 4,096-token default would cut long turns silently
}
MODEL_TIMEOUT_S = 900                                # one model call on a busy laptop CPU

SYSTEM_PROMPT = "booking-agent.v1"
TOOLS_PROMPT = "booking-tools.v1"
REPAIR_PROMPT = "booking-repair.v1"                  # the app's note when a reply fails the checks in code
AGENT_NAME = "Pravah Mitra"

# Budgets for one customer turn, set from the recorded runs (README): healthy turns needed one to four model calls
# and at most four tool calls, so the caps leave room for a retry and a clarifying step and stop runaway turns.
MAX_STEPS = 8                                        # model calls per turn
MAX_TOOL_CALLS = 6                                   # tool calls per turn, retries by code included
MAX_TOKENS = 40_000                                  # input plus output tokens per turn
DEADLINE_S = 900                                     # wall-clock seconds per turn (CPU); hosted models need far less
MAX_FAILURES_PER_TOOL = 3                            # loop detection: failures of one tool in a turn
MAX_RETRY_WAIT_S = 10                                # never wait longer than this for a retry_after_s
