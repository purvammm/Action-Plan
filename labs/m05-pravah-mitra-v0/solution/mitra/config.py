"""Settings for Pravah Mitra v0: paths, the request date, k, the models and the service URLs.

Everything can be overridden in `.env` (copy `.env.example`) or the environment. Changing TODAY, K, the models or
the prompt changes the requests, so the recorded answers in fixtures/ no longer replay: regenerate with --live.
"""
from __future__ import annotations

import os
from pathlib import Path

LAB = Path(__file__).resolve().parents[2]            # labs/m05-pravah-mitra-v0


def load_dotenv(path: Path) -> None:
    """Read KEY=VALUE lines from .env without overriding variables that are already set."""
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            key, sep, value = line.strip().partition("=")
            if sep and key and not key.startswith("#"):
                os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


load_dotenv(LAB / ".env")

DATA = Path(os.environ.get("PRAVAH_DATA") or LAB.parent / "data" / "pravah")
DATABASE_URL = os.environ.get("DATABASE_URL", "postgresql://pravah:pravah@localhost:5432/pravah")
OLLAMA_HOST = os.environ.get("OLLAMA_HOST", "http://127.0.0.1:11434")
if "://" not in OLLAMA_HOST:
    OLLAMA_HOST = "http://" + OLLAMA_HOST
os.environ["OLLAMA_HOST"] = OLLAMA_HOST              # llmkit reads the same variable

# The date of every request. A service passes the date it received the question; the lab pins it so that the
# recorded answers replay (the prompt says "Today is ..."). Any date from 2026-10-05 to the next document change
# gives the same filters.
TODAY = os.environ.get("MITRA_TODAY", "2026-12-25")
K = 5                                                # chunks per question: about 1,200 to 1,700 tokens of context

EMBED_MODEL = "embeddinggemma:300m"                  # the course's local.embed, 768 dimensions
CHAT_MODEL = "qwen3.5:4b"                            # the course's local.small, used for every recording
LIVE_MODEL = os.environ.get("LIVE_MODEL", f"ollama:{CHAT_MODEL}")
ANSWER_PROMPT, REPAIR_PROMPT = "mitra-answer.v1", "mitra-repair.v1"
# Cost guardrails for live runs (lab 2's llmkit enforces them): a daily token budget and a JSONL cost log. A full
# live run of the 81 questions needs about 300,000 tokens; hosted calls are priced from lab 2's dated price table.
DAILY_TOKENS = int(os.environ.get("MITRA_DAILY_TOKENS", "500000"))

PROMPTS = LAB / "prompts"
FIXTURES = LAB / "fixtures"
CACHE = LAB / ".cache"
OUT = LAB / "out"
PRICES = LAB.parent / "m02-llmkit" / "prices.json"
TABLE = "mitra_chunks"
