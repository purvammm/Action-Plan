"""Paths and settings of the Phase 3 checkpoint, and lab 7 on the import path.

The harness uses three pieces of lab 7 (`labs/m07-booking-agent`): the raw Ollama client and request builder
(`booking_agent.model`), request fingerprints (`booking_agent.recording`) and the OpenTelemetry-shaped span records
(`booking_agent.trace`), so a checkpoint trace has the same shape as the lab 7 and lab 9 traces and opens in the same
viewer. Lab 7 is found as `solution/`, else your `starter/`; BOOKING_AGENT_DIR points somewhere else.
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

LAB = Path(__file__).resolve().parents[1]                 # labs/m09-checkpoint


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
FIXTURES = LAB / "fixtures"
MODEL_CALLS = FIXTURES / "model-calls.jsonl"              # the broken agent's and the reference fix's calls
FAILING = FIXTURES / "failing-trace"                      # the recorded failing M9-27 run, as events and as spans
OUT = Path(os.environ.get("CHECKPOINT_OUT") or LAB / "out")
LIVE_CALLS = OUT / "model-calls.jsonl"                    # what --live recorded on your machine
M07 = Path(os.environ.get("BOOKING_AGENT_DIR") or LAB.parent / "m07-booking-agent")

OLLAMA_HOST = os.environ.get("OLLAMA_HOST", "http://127.0.0.1:11434")
if "://" not in OLLAMA_HOST:
    OLLAMA_HOST = "http://" + OLLAMA_HOST
os.environ["OLLAMA_HOST"] = OLLAMA_HOST                   # lab 7's client reads the same variable

# The model and its settings: the course's local.small, as in lab 9's booking agent.
MODEL = os.environ.get("CHECKPOINT_MODEL", "qwen3.5:4b")
THINK = False
OPTIONS = {"temperature": 0, "seed": 7, "num_predict": 600, "num_ctx": 8192}
MODEL_TIMEOUT_S = 900

# The harness's runaway cap: it ends any turn at this many model calls (the scenarios allow 12 per turn).
RUNAWAY_CAP = 15

CHECKED = ("M9-27", "M9-30")                              # the M9 scenarios the verify script runs
REGRESSION_FILE = "scenarios/M9-27R.jsonl"                # the regression scenario, in your package folder
PACKAGES = ("starter", "solution")


def package_dir(pkg: str) -> Path:
    """Where an agent lives: checkpoint/broken (the commit that produced the trace), starter/ or solution/."""
    return LAB / "checkpoint" / "broken" if pkg == "broken" else LAB / pkg


def lab7() -> Path:
    for sub in ("solution", "starter"):
        if (M07 / sub / "booking_agent" / "__init__.py").exists():
            folder = M07 / sub
            if str(folder) not in sys.path:
                sys.path.append(str(folder))
            return folder
    raise SystemExit(f"lab 7's package booking_agent was not found under {M07}: keep this folder next to "
                     "m07-booking-agent, as in the repository, or set BOOKING_AGENT_DIR")


LAB7 = lab7()
